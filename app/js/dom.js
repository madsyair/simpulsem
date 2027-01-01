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
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  element('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

let toastTimer;
/** @param {{label: string, run: Function}} [action] tombol, misalnya Urungkan */
export function toast(message, { isError = false, action } = {}) {
  const box = byId('toast');
  const [text, button] = box.children;
  // Dialog menutupi halaman, jadi pesan harus berada di dalamnya. Kesalahan
  // isian ditulis di formulirnya supaya tidak menutupi tombol.
  const dialog = document.querySelector('dialog[open]');
  const slot = isError && dialog?.querySelector('.dialog-error');
  if (slot) {
    slot.textContent = message;
    slot.scrollIntoView({ block: 'nearest' });
    if (document.activeElement?.matches('input, select, textarea')) document.activeElement.scrollIntoView({ block: 'center' });
    dialog.addEventListener('input', () => { slot.textContent = ''; }, { once: true });
    dialog.addEventListener('close', () => { slot.textContent = ''; }, { once: true });
    return;
  }
  (dialog ?? document.body).append(box);
  text.textContent = message;
  box.className = isError ? 'error' : '';
  button.hidden = !action;
  if (action) {
    button.textContent = action.label;
    button.onclick = () => { box.hidden = true; action.run(); };
  }
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, isError || action ? 9000 : 4500);
}

/** Pesan galat lama tidak berlaku lagi setelah tindakan berikutnya berhasil. */
export function clearError() {
  if (byId('toast').className === 'error') byId('toast').hidden = true;
}

/** Membungkus tindakan agar setiap kegagalan sampai ke pengguna. */
export const guarded = (action) => async (...values) => {
  try {
    await action(...values);
  } catch (error) {
    console.warn(error);
    toast(error.message, { isError: true });
  }
};
