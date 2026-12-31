// Penyimpanan otomatis di peramban ini (IndexedDB).
const DATABASE = 'simpulsem';
const TABLE = 'project';
const KEY = 'current';

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(mode, action) {
  const database = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(TABLE, mode);
      const request = action(transaction.objectStore(TABLE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const saveProject = (project) => transact('readwrite', (table) => table.put(project, KEY));
export const loadProject = () => transact('readonly', (table) => table.get(KEY));
export const deleteProject = () => transact('readwrite', (table) => table.delete(KEY));
