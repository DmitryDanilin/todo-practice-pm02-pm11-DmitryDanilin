/**
 * Начальное состояние приложения.
 * todos — список задач.
 * hash — выбранный режим просмотра.
 */
var initial_model = {
  todos: [],
  hash: '#/'
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    model: initial_model
  };
}