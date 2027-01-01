// Dwibahasa. Kedua teks ditulis berdampingan di tempat dipakai: t('English', 'Indonesia').
// Bawaannya Inggris; istilah teknis yang padanannya belum umum tidak diterjemahkan.
const KEY = 'simpulsem.language';

function remembered() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

let language = remembered() === 'id' ? 'id' : 'en';

export const currentLanguage = () => language;
export const locale = () => (language === 'id' ? 'id-ID' : 'en-US');
export const t = (en, id) => (language === 'id' ? id : en);

/** Angka apa adanya dengan tanda desimal bahasa yang dipakai. */
export const decimal = (value) => (language === 'id' ? String(value).replace('.', ',') : String(value));

/** Bentuk tunggal atau jamak bahasa Inggris: plural(1, 'path') → "1 path". */
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Mengganti teks statis: elemen dengan data-id (isi) atau data-id-<atribut>. */
export function translatePage(root = document) {
  document.documentElement.lang = language;
  for (const node of root.querySelectorAll('[data-id]')) {
    node.dataset.en ??= node.textContent;
    node.textContent = language === 'id' ? node.dataset.id : node.dataset.en;
  }
  for (const attribute of ['aria-label', 'placeholder']) {
    for (const node of root.querySelectorAll(`[data-id-${attribute}]`)) {
      if (!node.hasAttribute(`data-en-${attribute}`)) node.setAttribute(`data-en-${attribute}`, node.getAttribute(attribute));
      node.setAttribute(attribute, node.getAttribute(`data-${language}-${attribute}`));
    }
  }
  for (const node of root.querySelectorAll('[data-language]')) node.hidden = node.dataset.language !== language;
}

export function setLanguage(next) {
  language = next === 'id' ? 'id' : 'en';
  try { localStorage.setItem(KEY, language); } catch { /* pilihan hanya berlaku untuk sesi ini */ }
  translatePage();
}
