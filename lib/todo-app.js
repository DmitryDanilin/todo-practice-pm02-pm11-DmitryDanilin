/**
 * Начальное состояние приложения.
 * todos — список задач.
 * hash — выбранный режим просмотра.
 */
var initial_model = {
  todos: [],
  hash: '#/'
};

/**
 * Возвращает состояние после действия. Неизвестное действие ничего не меняет.
 * @param {string} action Название действия.
 * @param {Object} model Текущее состояние приложения.
 * @returns {Object} Состояние после обработки действия.
 */
function update(action, model, data) {
  switch (action) {
    case 'ADD':
      return addTodo(model, data);
    default:
      return model;
  }
}

/** Создаёт отдельную копию простых данных модели. */
function copyModel(model) {
  return JSON.parse(JSON.stringify(model));
}

/** Добавляет непустую задачу с новым идентификатором. */
function addTodo(model, title) {
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) return model;
  const result = copyModel(model);
  const id = result.todos.reduce(function (maximum, todo) { return Math.max(maximum, todo.id); }, -1) + 1;
  result.todos.push({ id: id, title: title.trim(), done: false });
  return result;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    model: initial_model,
    update: update
  };
}