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
function update(action, model) {
  switch (action) {
    default:
      return model;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    model: initial_model,
    update: update
  };
}