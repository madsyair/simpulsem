/** Membuat elemen HTML. Teks selalu dimasukkan sebagai teks, bukan HTML. */
export function element(tag, properties = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(properties)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== 'list') node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

export const byId = (id) => document.getElementById(id);

export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  element('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let toastTimer;
export function toast(message, isError = false) {
  const box = byId('toast');
  box.textContent = message;
  box.className = isError ? 'error' : '';
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, isError ? 9000 : 4000);
}

/** Membungkus tindakan agar setiap kegagalan sampai ke pengguna. */
export const guarded = (action) => async (...values) => {
  try {
    await action(...values);
  } catch (error) {
    console.warn(error);
    toast(error.message, true);
  }
};
