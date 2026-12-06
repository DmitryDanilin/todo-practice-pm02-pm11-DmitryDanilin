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
    case 'CLEAR_COMPLETED':
      return clearCompleted(model);
    case 'ROUTE':
      return changeRoute(model, data);
    case 'DELETE':
      return deleteTodo(model, data);
    case 'EDIT':
      return editTodo(model, data);
    case 'SAVE':
      return saveTodo(model, data);
    case 'CANCEL':
      return cancelEdit(model);
    case 'TOGGLE':
      return toggleTodo(model, data);
    case 'TOGGLE_ALL':
      return toggleAll(model);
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

/** Переключает выполнение одной задачи. */
function toggleTodo(model, id) {
  const result = copyModel(model);
  const todo = result.todos.find(function (item) { return item.id === id; });
  if (todo) todo.done = !todo.done;
  return result;
}

/** Завершает все задачи либо возвращает все в работу. */
function toggleAll(model) {
  if (!model.todos.length) return model;
  const result = copyModel(model);
  const done = !result.todos.every(function (todo) { return todo.done; });
  result.todos.forEach(function (todo) { todo.done = done; });
  return result;
}

/** DOM-функции Elmish используются из учебника dwyl (см. LICENSE и NOTICE). */
function getDom() {
  return typeof module !== 'undefined' && module.exports ? require('./elmish.js') : window;
}

/** Возвращает количество всех, выполненных и активных задач. */
function getCounts(model) {
  const completed = model.todos.filter(function (todo) { return todo.done; }).length;
  return { total: model.todos.length, completed: completed, active: model.todos.length - completed };
}

/** Выбирает видимые задачи, не удаляя остальные из модели. */
function getVisibleTodos(model) {
  return model.todos.filter(function (todo) {
    if (model.hash === '#/active') return !todo.done;
    if (model.hash === '#/completed') return todo.done;
    return true;
  });
}

/** Создаёт строку задачи с безопасным текстом и элементами управления. */
function render_item(item, model, signal) {
  const el = getDom();
  const checkbox = el.input(['type=checkbox', 'class=task-checkbox'], []);
  checkbox.checked = Boolean(item.done);
  checkbox.setAttribute('aria-label', (item.done ? 'Вернуть в работу: ' : 'Выполнить: ') + item.title);
  const title = el.label(['class=task-title'], [el.text(item.title)]);
  const category = el.span(['class=category-tag'], [el.text(item.categoryName || 'Без категории')]);
  category.dataset.category = item.categoryName || '';
  const edit = el.button(['type=button', 'class=task-action edit-button'], [el.text('Изменить')]);
  edit.dataset.action = 'edit';
  edit.setAttribute('aria-label', 'Изменить: ' + item.title);
  const remove = el.button(['type=button', 'class=task-action delete-button'], [el.text('×')]);
  remove.dataset.action = 'delete';
  remove.setAttribute('aria-label', 'Удалить: ' + item.title);
  const row = el.li(['class=todo-item' + (item.done ? ' completed' : ''), 'data-id=' + item.id], [
    el.label(['class=checkbox-label'], [checkbox]),
    el.div(['class=task-content'], [title, category]),
    el.div(['class=task-actions'], [edit, remove])
  ]);
  if (typeof signal === 'function') {
    checkbox.onchange = signal('TOGGLE', item.id);
    remove.onclick = signal('DELETE', item.id);
    edit.onclick = signal('EDIT', item.id);
    title.ondblclick = signal('EDIT', item.id);
  }
  if (model.editing === item.id) {
    const input = el.input(['class=edit', 'type=text'], []);
    input.value = item.title;
    input.dataset.id = item.id;
    input.setAttribute('aria-label', 'Новое название');
    row.classList.add('editing');
    row.appendChild(input);
  }
  return row;
}

/** Рендерит выбранную часть списка. */
function render_main(model, signal) {
  const el = getDom();
  return el.ul(['class=todo-list'], getVisibleTodos(model).map(function (item) {
    return render_item(item, model, signal);
  }));
}

/** Рендерит счётчик, фильтры и очистку выполненных задач. */
function render_footer(model, signal) {
  const el = getDom();
  const counts = getCounts(model);
  const active = el.span(['class=todo-count'], [el.text('Осталось: ' + counts.active)]);
  const filters = el.div(['class=tutorial-filters'], ['#/', '#/active', '#/completed'].map(function (hash, index) {
    return el.a(['href=' + hash, 'class=' + (model.hash === hash ? 'selected' : '')],
      [el.text(['Все', 'В работе', 'Готово'][index])]);
  }));
  const clear = el.button(['type=button', 'class=clear-completed'], [el.text('Удалить выполненные (' + counts.completed + ')')]);
  clear.hidden = counts.completed === 0;
  if (typeof signal === 'function') clear.onclick = signal('CLEAR_COMPLETED');
  const footer = el.footer(['class=tutorial-footer'], [active, filters, clear]);
  footer.hidden = counts.total === 0;
  return footer;
}

/** Собирает учебный интерфейс из модели и отдельных компонентов. */
function view(model, signal) {
  const el = getDom();
  const input = el.input(['id=new-todo', 'class=new-todo', 'type=text', 'placeholder=Что нужно сделать?'], []);
  input.setAttribute('aria-label', 'Новая задача');
  const toggle = el.input(['id=toggle-all', 'type=checkbox'], []);
  toggle.checked = model.todos.length > 0 && model.todos.every(function (todo) { return todo.done; });
  toggle.setAttribute('aria-label', 'Отметить все');
  if (typeof signal === 'function') toggle.onchange = signal('TOGGLE_ALL');
  const main = el.section(['id=main'], [toggle, el.text(' Отметить все'), render_main(model, signal)]);
  main.hidden = model.todos.length === 0;
  return el.section(['class=tutorial-app'], [el.h1([], [el.text('Список задач')]), input, main, render_footer(model, signal)]);
}

/** Подписывает учебный экран на Enter, Escape и изменение URL. */
function subscriptions(signal) {
  function onKey(event) {
    if (event.key === 'Escape') signal('CANCEL')();
    if (event.key !== 'Enter') return;
    const editing = document.querySelector('.edit');
    if (editing) {
      signal('SAVE', { id: Number(editing.dataset.id), title: editing.value })();
      return;
    }
    const input = document.getElementById('new-todo');
    if (input && input.value.trim()) signal('ADD', input.value)();
  }
  function onRoute() { signal('ROUTE', window.location.hash || '#/')(); }
  document.addEventListener('keyup', onKey);
  window.addEventListener('hashchange', onRoute);
  return function unsubscribe() {
    document.removeEventListener('keyup', onKey);
    window.removeEventListener('hashchange', onRoute);
  };
}

/** Сохраняет учебное состояние в выбранное хранилище браузера. */
function saveModel(model, storage, key) {
  storage.setItem(key || 'todo-practice-model', JSON.stringify(model));
}

/** Загружает состояние и восстанавливает пустую модель при повреждении JSON. */
function loadModel(storage, key) {
  try {
    const model = JSON.parse(storage.getItem(key || 'todo-practice-model'));
    if (model && Array.isArray(model.todos) && typeof model.hash === 'string') return model;
  } catch (error) { /* Повреждённая запись не должна ломать запуск. */ }
  return copyModel(initial_model);
}

function deleteTodo(model, id) {
  const result = copyModel(model);
  result.todos = result.todos.filter(function (todo) { return todo.id !== id; });
  if (result.editing === id) delete result.editing;
  return result;
}
function editTodo(model, id) {
  if (!model.todos.some(function (todo) { return todo.id === id; })) return model;
  return Object.assign(copyModel(model), { editing: id });
}
function cancelEdit(model) {
  const result = copyModel(model);
  delete result.editing;
  return result;
}
function saveTodo(model, data) {
  if (!data || typeof data.title !== 'string' || data.title.trim().length > 200) return model;
  if (!data.title.trim()) return deleteTodo(model, data.id);
  const result = cancelEdit(model);
  const todo = result.todos.find(function (item) { return item.id === data.id; });
  if (todo) todo.title = data.title.trim();
  return result;
}

function clearCompleted(model) {
  const result = copyModel(model);
  result.todos = result.todos.filter(function (todo) { return !todo.done; });
  return result;
}
function changeRoute(model, hash) {
  return Object.assign(copyModel(model), { hash: ['#/', '#/active', '#/completed'].includes(hash) ? hash : '#/' });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    model: initial_model,
    update: update,
    render_item: render_item,
    render_main: render_main,
    render_footer: render_footer,
    view: view,
    subscriptions: subscriptions,
    getCounts: getCounts,
    getVisibleTodos: getVisibleTodos,
    saveModel: saveModel,
    loadModel: loadModel
  };
}
// Объект для использования того же ядра в браузере.
if (typeof window !== 'undefined') {
  window.TodoApp = { model: initial_model, update: update, render_item: render_item,
    render_main: render_main, render_footer: render_footer, view: view,
    subscriptions: subscriptions, getCounts: getCounts, getVisibleTodos: getVisibleTodos,
    saveModel: saveModel, loadModel: loadModel };
}
