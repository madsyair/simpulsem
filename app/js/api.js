// Komunikasi dengan server R.
const POLL_MILLISECONDS = 500;

const token = () => document.querySelector('meta[name="jalurpls-token"]').content;

async function request(method, path, { body, headers } = {}) {
  let response;
  try {
    response = await fetch(path, { method, body, headers: { 'X-JalurPLS-Token': token(), ...headers } });
  } catch {
    throw new Error('Aplikasi tidak menjawab. Tutup jendela ini, lalu buka JalurPLS lagi.');
  }
  const value = await response.json();
  if (!response.ok) throw new Error(value.error);
  return value;
}

export const loadExample = () => request('GET', '/api/example');

export const importCsv = (file, missingCodes) =>
  request('POST', '/api/import', { body: file, headers: { 'X-Missing-Codes': missingCodes } });

/**
 * Menjalankan analisis dan menunggu sampai selesai.
 * @param {object} payload data, model, dan pengaturan
 * @param {(state: object) => void} onProgress dipanggil setiap ada kemajuan
 * @param {AbortSignal} signal membatalkan perhitungan di server
 */
export async function runAnalysis(payload, onProgress, signal) {
  const { id } = await request('POST', '/api/jobs', { body: JSON.stringify(payload) });
  for (;;) {
    if (signal.aborted) {
      await request('DELETE', `/api/jobs/${id}`);
      return null;
    }
    const state = await request('GET', `/api/jobs/${id}`);
    if (state.status === 'done') return state.result;
    if (state.status === 'failed') throw new Error(state.error);
    onProgress(state);
    await new Promise((resolve) => setTimeout(resolve, POLL_MILLISECONDS));
  }
}

/** Koneksi ini memberi tahu server bahwa jendela masih terbuka. */
export function keepAlive() {
  new WebSocket(`${location.origin.replace(/^http/, 'ws')}/window`);
}
