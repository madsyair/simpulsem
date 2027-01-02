// Mencetak manual dua bahasa menjadi PDF: node harness/alat/manual-pdf.mjs [folder keluaran]
// Jalankan sesudah `npm run manual`.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const keluaran = process.argv[2] ?? 'keluaran';
mkdirSync(keluaran, { recursive: true });
const browser = await chromium.launch(process.env.SIMPULSEM_CHROME ? { executablePath: process.env.SIMPULSEM_CHROME } : {});
for (const [bahasa, nama] of [['id', 'Manual SimpulSEM'], ['en', 'SimpulSEM manual']]) {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.resolve(`app/manual/${bahasa}.html`)).href);
  await page.evaluate(async () => { for (const gambar of document.images) { gambar.loading = 'eager'; await gambar.decode(); } });
  await page.pdf({ path: path.join(keluaran, `${nama}.pdf`), preferCSSPageSize: true, printBackground: true });
}
await browser.close();
