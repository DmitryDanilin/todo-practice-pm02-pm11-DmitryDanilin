const test = require('tape');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'));
require('jsdom-global')(html);

const app = require('../lib/todo-app.js');
const id = 'test-app';

test('todo `model` (Object) has desired keys', function (t) {
  const keys = Object.keys(app.model);

  t.deepEqual(keys, ['todos', 'hash'], '`todos` and `hash` keys are present.');
  t.true(Array.isArray(app.model.todos), 'model.todos is an Array');

  t.end();
});
// Раздел update: неизвестное действие не меняет модель.
test('todo update default case returns model unmodified', function (t) {
  const model = JSON.parse(JSON.stringify(app.model));
  const result = app.update('UNKNOWN_ACTION', model);
  t.deepEqual(result, model, 'unknown action keeps the state');
  t.end();
});

test('ADD creates tasks without mutating the source model', function (t) {
  const original = JSON.parse(JSON.stringify(app.model));
  const result = app.update('ADD', original, '  Первая задача  ');
  t.equal(result.todos.length, 1, 'one task added');
  t.equal(result.todos[0].title, 'Первая задача', 'title trimmed');
  t.equal(result.todos[0].done, false, 'new task is active');
  t.equal(result.todos[0].id, 0, 'first identifier is zero');
  t.equal(original.todos.length, 0, 'source model unchanged');
  t.equal(app.update('ADD', result, 'Вторая').todos[1].id, 1, 'next identifier is unique');
  t.deepEqual(app.update('ADD', original, '   '), original, 'blank task rejected');
  t.end();
});
test('TOGGLE changes one task and TOGGLE_ALL changes the full list', function (t) {
  const source = { todos: [{ id: 0, title: 'Одна', done: false }, { id: 1, title: 'Две', done: true }], hash: '#/' };
  const toggled = app.update('TOGGLE', source, 0);
  t.equal(toggled.todos[0].done, true, 'task completed');
  t.equal(source.todos[0].done, false, 'source unchanged');
  t.equal(app.update('TOGGLE', toggled, 0).todos[0].done, false, 'toggle works both ways');
  t.deepEqual(app.update('TOGGLE', source, 99), source, 'unknown id ignored');
  const all = app.update('TOGGLE_ALL', source);
  t.ok(all.todos.every(function (todo) { return todo.done; }), 'all completed');
  t.ok(app.update('TOGGLE_ALL', all).todos.every(function (todo) { return !todo.done; }), 'all returned to active');
  t.deepEqual(app.update('TOGGLE_ALL', app.model), app.model, 'empty model is valid');
  t.end();
});
test('view renders tasks, safe text and completion state', function (t) {
  const model = { todos: [{ id: 0, title: '<img src=x>', done: true }, { id: 1, title: 'Вторая', done: false }], hash: '#/' };
  const list = app.render_main(model);
  t.equal(list.querySelectorAll('li').length, 2, 'two rows');
  t.equal(list.querySelectorAll('img').length, 0, 'title rendered as text');
  t.equal(list.querySelector('input').checked, true, 'completed checkbox checked');
  t.equal(list.querySelectorAll('input')[1].checked, false, 'active checkbox clear');
  t.equal(app.render_footer(model).querySelector('.todo-count').textContent, 'Осталось: 1', 'counter computed');
  t.equal(app.view(app.model).querySelector('#main').hidden, true, 'empty main hidden');
  t.equal(app.view(app.model).querySelector('footer').hidden, true, 'empty footer hidden');
  t.end();
});
test('DELETE, EDIT, SAVE and CANCEL implement editing lifecycle', function (t) {
  const source = app.update('ADD', app.model, 'Черновик');
  const editing = app.update('EDIT', source, 0);
  t.equal(editing.editing, 0, 'edit selected');
  t.equal(source.editing, undefined, 'source unchanged');
  const saved = app.update('SAVE', editing, { id: 0, title: '  Готово  ' });
  t.equal(saved.todos[0].title, 'Готово', 'trimmed edit saved');
  t.equal(saved.editing, undefined, 'editing finished');
  t.equal(app.update('CANCEL', editing).editing, undefined, 'edit cancelled');
  t.equal(app.update('SAVE', editing, { id: 0, title: ' ' }).todos.length, 0, 'blank edit deletes task');
  t.equal(app.update('DELETE', source, 0).todos.length, 0, 'task removed');
  t.deepEqual(app.update('EDIT', source, 99), source, 'unknown edit ignored');
  t.end();
});
test('filtering, clearing and browser storage preserve expected data', function (t) {
  const source = { todos: [{ id: 0, title: 'A', done: true }, { id: 1, title: 'B', done: false }], hash: '#/' };
  const active = app.update('ROUTE', source, '#/active');
  t.equal(active.hash, '#/active', 'route changed');
  t.equal(app.getVisibleTodos(active)[0].id, 1, 'active filter');
  t.equal(app.getVisibleTodos(app.update('ROUTE', source, '#/completed'))[0].id, 0, 'completed filter');
  t.equal(app.update('CLEAR_COMPLETED', source).todos.length, 1, 'completed removed');
  t.equal(source.todos.length, 2, 'source preserved');
  t.equal(app.update('ROUTE', source, '#/unknown').hash, '#/', 'invalid route normalised');
  const storage = { value: null, setItem: function (key, value) { this.value = value; }, getItem: function () { return this.value; } };
  app.saveModel(active, storage);
  t.deepEqual(app.loadModel(storage), active, 'storage roundtrip');
  storage.value = '{broken';
  t.deepEqual(app.loadModel(storage), app.model, 'broken JSON recovered');
  t.end();
});