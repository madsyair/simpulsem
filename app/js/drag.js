// Seretan bersama (ADR-011). Sumber menyebut yang dibawanya, sasaran menyebut
// yang diterimanya; tindakannya memanggil fungsi yang sama dengan tombol dan
// formulir, jadi pemeriksaan dan undo tidak ditulis dua kali.
import { element } from './dom.js';

const THRESHOLD = 5;
const HOLD = 400; // tekan lama di layar sentuh, supaya guliran tetap bekerja
const HOLD_SLACK = 10;
const EDGE = 56;
const SPEED = 14;

const zones = [];
/**
 * Mendaftarkan sasaran.
 * @param {{nodes: (load) => Element[], accepts: (load, node) => true|string|null, drop: (load, node, event) => void, over?: (load, node, event) => void}} zone
 *   nodes: sasaran yang mungkin; accepts: true, kalimat alasan bila ditolak, atau null bila tidak berkaitan
 */
export const addZone = (zone) => zones.push(zone);

let active = false;
export const isDragging = () => active;

// Harus terpasang sejak sebelum sentuhan dimulai; hanya menahan guliran selama menyeret.
if (typeof document !== 'undefined') document.addEventListener('touchmove', (event) => { if (active && event.cancelable) event.preventDefault(); }, { passive: false });

/** Sasaran terdalam di bawah penunjuk beserta jawabannya. */
function zoneAt(load, candidates, { clientX, clientY }) {
  for (let node = document.elementFromPoint(clientX, clientY); node; node = node.parentElement) {
    const found = candidates.find((c) => c.node === node);
    if (found) return { ...found, answer: found.zone.accepts(load, node) };
  }
  return null;
}

function scrollNear({ clientX, clientY }) {
  const near = (at, size) => (at < EDGE ? -SPEED : at > size - EDGE ? SPEED : 0);
  const down = near(clientY, innerHeight);
  if (down) scrollBy(0, down);
  for (let node = document.elementFromPoint(clientX, clientY); node && node !== document.body; node = node.parentElement) {
    if (!(node instanceof HTMLElement) || (node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth) || !/auto|scroll/.test(getComputedStyle(node).overflow)) continue;
    const box = node.getBoundingClientRect();
    node.scrollTop += near(clientY - box.top, box.height);
    node.scrollLeft += near(clientX - box.left, box.width);
    return;
  }
}

/**
 * Memulai seretan dari pointerdown. Di layar sentuh seretan baru dimulai setelah
 * tekan lama, kecuali `now` (permukaan yang memang tidak digulir, misalnya kanvas).
 * @param {PointerEvent} start
 * @param {object} load yang dibawa, misalnya { kind: 'indicators', names }
 */
export function beginDrag(start, load, { text, now = false } = {}) {
  if (start.button !== 0 || active) return;
  const ghost = element('div', { className: 'ghost' }, element('b', {}, text), element('span', {}));
  const mustHold = start.pointerType === 'touch' && !now;
  let candidates = null;
  let last = start;
  let current = null;
  let timer = null;
  let frame = null;

  const mark = (node, name, on) => node.classList.toggle(name, on);
  const clear = () => { if (current) { mark(current.node, 'drop-here', false); current = null; } };
  function begin() {
    active = true;
    candidates = zones.flatMap((zone) => zone.nodes(load).map((node) => ({ zone, node })));
    for (const { zone, node } of candidates) mark(node, 'can-drop', zone.accepts(load, node) === true);
    document.body.classList.add('dragging');
    document.body.append(ghost);
    if (mustHold) navigator.vibrate?.(15);
    follow();
    const tick = () => { scrollNear(last); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
  }
  function follow() {
    ghost.style.left = `${Math.min(last.clientX + 12, innerWidth - ghost.offsetWidth - 4)}px`;
    ghost.style.top = `${last.clientY + 10}px`;
    // Sasaran bisa baru muncul, misalnya isi menu yang terbuka saat ditunjuk.
    const fresh = zones.flatMap((zone) => zone.nodes(load).filter((node) => !candidates.some((c) => c.node === node)).map((node) => ({ zone, node })));
    for (const { zone, node } of fresh) mark(node, 'can-drop', zone.accepts(load, node) === true);
    candidates.push(...fresh);
    const found = zoneAt(load, candidates, last);
    if (found?.node !== current?.node) { clear(); current = found; if (found?.answer === true) mark(found.node, 'drop-here', true); }
    found?.zone.over?.(load, found.node, last);
    ghost.lastChild.textContent = typeof found?.answer === 'string' ? found.answer : '';
    ghost.classList.toggle('refused', typeof found?.answer === 'string');
  }
  const far = (event) => Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY);
  function move(event) {
    if (event.pointerId !== start.pointerId) return;
    last = event;
    if (active) follow();
    else if (mustHold ? far(event) > HOLD_SLACK : false) stop(event);
    else if (!mustHold && far(event) > THRESHOLD) begin();
  }
  function stop(event) {
    if (event.type === 'keydown' ? event.key !== 'Escape' : event.pointerId !== start.pointerId) return;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    for (const [name, listener] of Object.entries(listeners)) removeEventListener(name, listener, true);
    const wasActive = active && candidates;
    if (!wasActive) return;
    if (event.type === 'keydown') event.stopPropagation();
    const target = event.type === 'pointerup' ? zoneAt(load, candidates, event) : null;
    for (const { node } of candidates) { mark(node, 'can-drop', false); mark(node, 'drop-here', false); }
    ghost.remove();
    document.body.classList.remove('dragging');
    // Klik yang menyusul pelepasan tidak boleh menekan tombol atau centang yang diseret.
    const swallow = (click) => { click.preventDefault(); click.stopPropagation(); };
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => { removeEventListener('click', swallow, true); active = false; });
    if (target?.answer === true) target.zone.drop(load, target.node, event);
  }
  const listeners = { pointermove: move, pointerup: stop, pointercancel: stop, keydown: stop, contextmenu: (event) => { if (mustHold) event.preventDefault(); } };
  for (const [name, listener] of Object.entries(listeners)) addEventListener(name, listener, true);
  if (mustHold) timer = setTimeout(begin, HOLD);
}
