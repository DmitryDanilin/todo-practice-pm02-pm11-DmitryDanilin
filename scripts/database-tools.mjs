import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../server/database.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [action, source] = process.argv.slice(2);
let store;
try {
  if (!['backup', 'restore'].includes(action) || (action === 'restore' && !source)) {
    throw new Error('Команды: npm run backup или npm run restore -- "путь-к-копии.sqlite"');
  }
  store = await openDatabase(process.env.TODO_DB_PATH);
  if (action === 'backup') {
    const name = `todo-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`;
    console.log(`Копия создана: ${store.backup(path.join(root, 'backups', name))}`);
  } else {
    const previous = store.restore(source);
    console.log(`База восстановлена. Предыдущее состояние: ${previous}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  store?.close();
}
