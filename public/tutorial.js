/* global TodoApp, mount */
const stored = TodoApp.loadModel(localStorage);
stored.hash = location.hash || '#/';
function updateAndStore(action, model, data) {
  const result = TodoApp.update(action, model, data);
  TodoApp.saveModel(result, localStorage);
  return result;
}
mount(stored, updateAndStore, TodoApp.view, 'tutorial-root', TodoApp.subscriptions);
