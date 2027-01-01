// Penyimpanan otomatis di browser ini (IndexedDB). Isi asli data disimpan
// terpisah dan hanya ditulis ulang bila datanya diganti, karena ukurannya besar.
const DATABASE = 'simpulsem';
const TABLE = 'project';
const KEY = 'current';
const ORIGINAL = 'original';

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
      const requests = action(transaction.objectStore(TABLE));
      transaction.oncomplete = () => resolve(requests.map((request) => request.result));
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

let storedCells = null;

export async function saveProject({ dataset, ...project }) {
  const { steps, ...original } = dataset;
  const isNew = storedCells !== original.cells;
  await transact('readwrite', (table) => [table.put({ ...project, steps }, KEY), ...(isNew ? [table.put(original, ORIGINAL)] : [])]);
  storedCells = original.cells;
}

export async function loadProject() {
  const [project, original] = await transact('readonly', (table) => [table.get(KEY), table.get(ORIGINAL)]);
  if (!project || !original || !project.steps) return project;
  const { steps, ...rest } = project;
  return { ...rest, dataset: { ...original, steps } };
}

export async function deleteProject() {
  await transact('readwrite', (table) => [table.delete(KEY), table.delete(ORIGINAL)]);
  storedCells = null;
}
