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