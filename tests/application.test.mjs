import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import initSqlJs from 'sql.js';
import { createApplication } from '../server/app.mjs';
import { openDatabase } from '../server/database.mjs';

function removeTemporaryDirectory(directory) {
  const root = os.tmpdir();
  const relative = path.relative(root, directory);
  if (path.isAbsolute(relative) || relative.startsWith('..') || !relative.startsWith('todo-practice-test-')) {
    throw new Error('Временная папка вышла за пределы каталога тестов.');
  }
  fs.rmSync(directory, { recursive: true, force: true });
}

function temporaryDirectory(t, autoCleanup = true) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-practice-test-'));
  if (autoCleanup) t.after(() => removeTemporaryDirectory(directory));
  return directory;
}

async function fixture(t) {
  const directory = temporaryDirectory(t, false);
  const database = path.join(directory, 'todo.sqlite');
  const { app, store } = await createApplication(database);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    store.close();
    removeTemporaryDirectory(directory);
  });
  async function request(url, method = 'GET', body, headers = {}) {
    const response = await fetch(`${origin}${url}`, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  return { directory, database, server, origin, store, request };
}

test('Полный сценарий: создать, изменить, выполнить и удалить задачу', async (t) => {
  const { request } = await fixture(t);
  const categories = await request('/api/categories');
  assert.equal(categories.data.length, 3);
  const created = await request('/api/tasks', 'POST', { title: '  Подготовить отчёт  ', categoryId: categories.data[0].id });
  assert.equal(created.status, 201);
  assert.equal(created.data.title, 'Подготовить отчёт');
  assert.equal(created.data.categoryName, 'Учёба');
  const id = created.data.id;
  const edited = await request(`/api/tasks/${id}`, 'PATCH', { title: 'Проверить отчёт', categoryId: null });
  assert.equal(edited.data.title, 'Проверить отчёт');
  assert.equal(edited.data.categoryId, null);
  const done = await request(`/api/tasks/${id}`, 'PATCH', { completed: true });
  assert.equal(done.data.completed, true);
  const reopened = await request(`/api/tasks/${id}`, 'PATCH', { completed: false });
  assert.equal(reopened.data.completed, false);
  assert.equal((await request('/api/tasks')).data.length, 1);
  assert.equal((await request(`/api/tasks/${id}`, 'DELETE')).status, 204);
  assert.deepEqual((await request('/api/tasks')).data, []);
  assert.equal((await request(`/api/tasks/${id}`, 'DELETE')).status, 404);
});

test('Ошибочные поля и несуществующие задачи не изменяют БД', async (t) => {
  const { request } = await fixture(t);
  for (const body of [null, [], {}, { title: '   ' }, { title: 'a'.repeat(201) },
    { title: 42 }, { title: 'Задача', categoryId: 999 }, { title: 'Задача', categoryId: '1' },
    { title: 'Задача', completed: 'false' }, { title: 'Задача', extra: 1 }]) {
    assert.equal((await request('/api/tasks', 'POST', body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await request('/api/tasks/999', 'PATCH', { completed: true })).status, 404);
  assert.equal((await request('/api/tasks/1abc', 'DELETE')).status, 400);
  assert.equal((await request('/api/tasks/1.1', 'DELETE')).status, 400);
  assert.deepEqual((await request('/api/tasks')).data, []);
});

test('Название с SQL и HTML хранится как обычный текст', async (t) => {
  const { request } = await fixture(t);
  const title = "<img src=x onerror=alert(1)> '; DROP TABLE tasks; --";
  const created = await request('/api/tasks', 'POST', { title });
  assert.equal(created.status, 201);
  assert.equal((await request('/api/tasks')).data[0].title, title);
  assert.equal((await request('/api/tasks', 'POST', { title: 'Следующая задача' })).status, 201);
});

test('База переживает закрытие и остаётся настоящим файлом SQLite', async (t) => {
  const directory = temporaryDirectory(t);
  const file = path.join(directory, 'todo.sqlite');
  let store = await openDatabase(file);
  const task = store.createTask('Не потерять задачу', 1);
  store.updateTask(task.id, { title: task.title, completed: true, categoryId: 1 });
  store.close();
  assert.equal(fs.readFileSync(file).subarray(0, 16).toString(), 'SQLite format 3\u0000');
  store = await openDatabase(file);
  try {
    assert.equal(store.listTasks()[0].completed, true);
    assert.equal(store.listTasks()[0].categoryName, 'Учёба');
    // Проверяем FK после нескольких export/save, а не только при создании БД.
    assert.throws(() => store.createTask('Неверная связь', 999), /FOREIGN KEY/);
    assert.equal(store.listTasks().length, 1);
  } finally { store.close(); }
});

test('Резервная копия восстанавливает состояние, повреждённый файл отклоняется', async (t) => {
  const directory = temporaryDirectory(t);
  const store = await openDatabase(path.join(directory, 'todo.sqlite'));
  try {
    store.createTask('Первая задача', null);
    const copy = store.backup(path.join(directory, 'backup.sqlite'));
    store.createTask('Вторая задача', 2);
    const before = store.restore(copy);
    assert.equal(store.listTasks().length, 1);
    assert.ok(fs.existsSync(before));
    const broken = path.join(directory, 'broken.sqlite');
    fs.writeFileSync(broken, 'not a database');
    assert.throws(() => store.restore(broken));
    assert.equal(store.listTasks()[0].title, 'Первая задача');
    const SQL = await initSqlJs();
    const db = new SQL.Database(fs.readFileSync(copy));
    try { assert.equal(db.exec('PRAGMA integrity_check')[0].values[0][0], 'ok'); } finally { db.close(); }
  } finally { store.close(); }
});

test('Второй процесс не может одновременно открыть тот же файл', async (t) => {
  const directory = temporaryDirectory(t);
  const file = path.join(directory, 'todo.sqlite');
  const store = await openDatabase(file);
  try { await assert.rejects(openDatabase(file), /База уже открыта/); } finally { store.close(); }
  const reopened = await openDatabase(file);
  reopened.close();
});

test('Файлы БД закрыты для HTTP, запросы с чужого сайта запрещены', async (t) => {
  const { request, origin } = await fixture(t);
  for (const url of ['/data/todo.sqlite', '/backups/test.sqlite', '/server/schema.sql', '/package.json']) {
    assert.equal((await request(url)).status, 404);
  }
  assert.equal((await request('/api/tasks', 'POST', { title: 'Чужой запрос' }, { Origin: 'https://other.example' })).status, 403);
  const response = await fetch(`${origin}/api/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' });
  assert.equal(response.status, 400);
  assert.deepEqual((await request('/api/tasks')).data, []);
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});
