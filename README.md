# Мои задачи — практика ПМ.02 и ПМ.11

[![Maintainability](https://qlty.sh/gh/DmitryDanilin/projects/todo-practice-pm02-pm11-DmitryDanilin/maintainability.svg)](https://qlty.sh/gh/DmitryDanilin/projects/todo-practice-pm02-pm11-DmitryDanilin)
[![Tests](https://github.com/DmitryDanilin/todo-practice-pm02-pm11-DmitryDanilin/actions/workflows/tests.yml/badge.svg)](https://github.com/DmitryDanilin/todo-practice-pm02-pm11-DmitryDanilin/actions/workflows/tests.yml)

Список дел на JavaScript для одного пользователя: добавить задачу, выбрать категорию, изменить название, отметить выполнение, отфильтровать список и удалить запись. В основном приложении данные сохраняются в SQLite. Отдельный учебный экран показывает архитектуру model → update → view из руководства dwyl и хранит свой список в LocalStorage.

## Выбранное задание

- [Каталог Project Based Learning](https://github.com/practical-tutorials/project-based-learning#javascript).
- [Build a Todo List App in JavaScript — dwyl](https://github.com/dwyl/javascript-todo-list-tutorial).
- Разработка выполнялась с нуля в этом репозитории: модель, update, ADD, TOGGLE, view, DELETE, EDIT/SAVE/CANCEL, CLEAR_COMPLETED, фильтры, счётчики, подписки и сохранение. Затем добавлены сервер и SQLite для единого проекта по двум модулям.
- Сторонний lib/elmish.js используется с исходной лицензией; см. [NOTICE](NOTICE.md) и [LICENSE](LICENSE).

## Запуск

Требуются Node.js 20+ (проверено на 20.14.0), npm и современный браузер. Отдельный сервер SQLite устанавливать не нужно.

```cmd
git clone git@github.com:DmitryDanilin/todo-practice-pm02-pm11-DmitryDanilin.git
cd todo-practice-pm02-pm11-DmitryDanilin
npm ci
npm test
npm start
```

Открыть **http://127.0.0.1:3000**. Для остановки — Ctrl+C. В Windows после установки зависимостей можно запускать start-todo.cmd. База data/todo.sqlite создаётся при первом запуске. Категории: Учёба, Работа, Личное; категория необязательна. Авторизации нет.

Учебный экран: **http://127.0.0.1:3000/tutorial.html**. Enter добавляет/сохраняет, Escape отменяет редактирование; доступны все три фильтра, завершение всех и очистка выполненных. Его данные хранятся отдельно в браузере.

Публичный деплой не выполнялся по выбранному объёму практики. Адреса выше работают только на компьютере с запущенным сервером.

## Демонстрация

![GIF: создание, редактирование, выполнение, фильтр, перезагрузка и удаление](docs/demo.gif)

GIF — 21 секунда реальных кадров браузерной проверки; [скриншоты](docs/screenshots). Для просмотра достаточно GitHub, запуск приложения не требуется.

## Стек и структура

Frontend: HTML5, CSS3, JavaScript, DOM-функции Elmish. Backend: Node.js, Express. БД: SQLite через sql.js. Тесты: Tape, JSDOM, node:test. Сборщик и внешние API не используются.

| Путь | Назначение |
| --- | --- |
| lib/todo-app.js | Модель, чистые update-обработчики, DOM-рендеринг, LocalStorage |
| lib/elmish.js | Сторонние функции DOM и mount из dwyl |
| public/ | Основной интерфейс и учебный экран |
| server/app.mjs | HTTP API, проверка данных, статические файлы |
| server/database.mjs | Запросы, сохранение, блокировка, backup/restore |
| server/schema.sql | Таблицы, ограничения и индексы |
| scripts/database-tools.mjs | Команды обслуживания БД |
| test/, tests/ | Тесты ядра, API, БД и ошибок |

## Архитектура и данные

![UI → API → БД](docs/architecture.png)

Основной UI обращается к API через fetch и JSON. Сервер проверяет данные и выполняет параметризованные SQL-запросы. После изменения БД записывается во временный файл и атомарно заменяет рабочий файл; при ошибке состояние откатывается. После экспорта повторно включаются внешние ключи. Одна блокировка исключает параллельную запись разных процессов.

![ERD](docs/erd.png)

categories: уникальные категории. tasks: задачи; category_id допускает NULL, связь 1:N, ON DELETE SET NULL. Ограничения проверяют длину текста и completed ∈ {0,1}. created_at и updated_at содержат UTC. Индексы по категории и выполнению. Нет таблицы пользователей: это локальное приложение без учётных записей.

![Сценарии](docs/use-cases.png)

## API

| Метод | URL | Действие / пример |
| --- | --- | --- |
| GET | /api/categories | Список категорий |
| GET | /api/tasks | Задачи с названием категории |
| POST | /api/tasks | Создать: {"title":"Отчёт","categoryId":1} → 201 |
| PATCH | /api/tasks/:id | Изменить: {"completed":true} или title/categoryId → 200 |
| DELETE | /api/tasks/:id | Удалить → 204 |

Ошибки: 400 — неправильные поля/JSON, 404 — неизвестный ID/путь, 413 — размер, 415 — Content-Type, 403 — чужой Origin. Название: 1–200 символов после trim. ID — положительное целое, completed — boolean. Параметры SQL не склеиваются со строкой запроса; названия выводятся как текст. Это базовые меры для локального приложения, а не аудит безопасности публичного сервиса.

## Соответствие функций исходникам

| Функция | Реализация | Подтверждение |
| --- | --- | --- |
| Создать / изменить / удалить | [API](server/app.mjs), [UI](public/script.js) | [Кадры 02–03 и 07](docs/screenshots) |
| Выполнение и фильтры | [ядро](lib/todo-app.js), [UI](public/script.js) | [Кадры 04–05](docs/screenshots) |
| Сохранение и категории | [БД](server/database.mjs), [схема](server/schema.sql) | [Кадр 06](docs/screenshots/06-reload.png), интеграционные тесты |
| Учебные TodoMVC-действия | [ядро](lib/todo-app.js), [подписки](public/tutorial.js) | /tutorial.html локально; [тесты](test/todo-app.test.js) |
| Резервное копирование | [CLI](scripts/database-tools.mjs) | [Тесты восстановления](tests/application.test.mjs) |

## Резервная копия и восстановление

Остановить сервер перед обеими командами. Они используют ту же блокировку БД.

```cmd
npm run backup
npm run restore -- "backups/имя-копии.sqlite"
```

Копии создаются в backups/. Перед восстановлением проверяются integrity_check, схема и foreign_key_check. Предыдущее состояние сохраняется в дополнительную копию. Затем снова выполнить npm start. Для отдельной тестовой БД можно задать TODO_DB_PATH; стандартные пользовательские данные не включены в Git.

## Проверки и качество

- npm test: **40 проверок Tape и 7 интеграционных тестов node:test**, включая CRUD, неправильные данные, SQL/HTML-строки, повторное открытие SQLite, ограничения, backup/restore, блокировку и скрытие служебных файлов.
- Chrome: **12 успешных сценариев**, включая мобильную ширину 390 px, Enter/Escape и LocalStorage учебного экрана. [Протокол](docs/browser-qa.json).
- Qlty (преемник Code Climate Quality): живой бейдж в начале README; на 06.12.2026 наблюдалась оценка **A**. [Сохранённое подтверждение](docs/screenshots/09-qlty-A.png). Оценка облака может обновляться после коммитов.
- npm audit: production-зависимости — 0 найденных уязвимостей; в dev-зависимостях есть 2 moderate, связанные с glob внутри Tape. Понижение Tape по npm audit fix --force не применялось: оно ломает совместимость учебных тестов. Это ограничение зафиксировано, а не скрыто.
- CI запускает npm ci, тесты и аудит production-зависимостей. Проверки не доказывают отсутствие всех возможных ошибок.

## История

Начальные пользовательские коммиты сохранены. Каждый учебный этап завершён отдельным коммитом и обновлением README. [Журнал этапов](docs/development-log.md), [история коммитов](https://github.com/DmitryDanilin/todo-practice-pm02-pm11-DmitryDanilin/commits/master/).
