import { createApplication } from './app.mjs';

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';

try {
  const { app, store } = await createApplication(process.env.TODO_DB_PATH);
  const server = app.listen(port, host, () => {
    console.log(`\nToDo запущен: http://${host}:${port}`);
    console.log('Откройте этот адрес в браузере. Для остановки нажмите Ctrl+C.\n');
  });
  server.on('error', (error) => {
    store.close();
    console.error(error.code === 'EADDRINUSE' ? 'Порт занят. Закройте другое окно ToDo.' : error.message);
    process.exitCode = 1;
  });
  function shutdown() {
    server.close(() => {
      store.close();
      process.exit(0);
    });
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('exit', () => store.close());
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
