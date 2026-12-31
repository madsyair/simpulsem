// Mengubah gambar SVG menjadi PNG yang cukup tajam untuk dokumen.
import { t } from './language.js';

const SCALE = 3;
const MAX_SIDE = 8000; // batas aman ukuran canvas di browser

/** @param {string} source SVG mandiri dengan atribut width dan height */
export async function pngFromSvg(source) {
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error(t('The image could not be created. Try SVG.', 'Gambar tidak dapat dibuat. Coba SVG.')); });
    const scale = Math.min(SCALE, MAX_SIDE / image.width, MAX_SIDE / image.height);
    const sheet = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    const pen = sheet.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.drawImage(image, 0, 0, sheet.width, sheet.height);
    const png = await new Promise((resolve) => { sheet.toBlob(resolve, 'image/png'); });
    if (!png) throw new Error(t('The image could not be created. Try SVG.', 'Gambar tidak dapat dibuat. Coba SVG.'));
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}
