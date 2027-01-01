// Kanvas model: menggambar SVG dan menerjemahkan tindakan pengguna menjadi
// perintah. Kanvas tidak mengubah model sendiri.
import { plural, t } from './language.js';
import { indicatorBoxes, pointAt, routeInteractions, routePaths, SIZE, wrapText } from './layout.js';
import { interactionKey, isComponent, isHigher, termName } from './model.js';

const NS = 'http://www.w3.org/2000/svg';
const DRAG_THRESHOLD = 5;

// Gaya ditulis di dalam SVG supaya gambar yang diunduh sama dengan di layar.
const STYLE = `
text{font:13px system-ui,"Segoe UI",sans-serif;fill:#17242d;text-anchor:middle;dominant-baseline:central}
.construct ellipse{fill:#e2eef5;stroke:#14506b;stroke-width:2}
.construct.formative ellipse{fill:#fbf1de;stroke:#7a4f0c}.construct ellipse.inner{fill:none;stroke-width:1.2}
.construct.higher ellipse.outer{stroke-width:4}
.component{stroke:#14506b;stroke-width:1.6;fill:none}
.interaction .shown{stroke:#6b3fa0;stroke-width:2;fill:none}.interaction .hit{stroke:transparent;stroke-width:18;fill:none}
.interaction.uncertain .shown{stroke-dasharray:7 5}.interaction.uncertain rect{stroke-dasharray:4 3}.interaction rect{fill:#efe8f8;stroke:#6b3fa0}.interaction text{fill:#4b2a74}
.construct .name{font-weight:600}.construct .value{font-size:12px}
.indicator rect{fill:#fff;stroke:#52636e}.indicator text{font-size:12px}
.link{stroke:#52636e;stroke-width:1.2;fill:none}
.path .shown{stroke:#17242d;stroke-width:2;fill:none}.path .hit{stroke:transparent;stroke-width:18;fill:none}
.path.uncertain .shown{stroke-dasharray:7 5}
.label{paint-order:stroke;stroke:#f4f7f8;stroke-width:6px;stroke-linejoin:round;font-weight:600}
.small{font-size:12px;font-weight:400}
.selected ellipse.outer,.highlight ellipse.outer{stroke:#b04a00;stroke-width:4}
.selected .shown,.highlight .shown{stroke:#b04a00;stroke-width:4}.selected rect{stroke:#b04a00;stroke-width:3}
.handle{fill:#b04a00;stroke:#fff;stroke-width:2;cursor:crosshair}
.dimmed{opacity:.35}.labels{pointer-events:none}
.construct,.indicator,.interaction,.path .hit{cursor:pointer}`;

function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export const sameTarget = (a, b) => a?.type === b?.type && a?.name === b?.name && a?.from === b?.from && a?.to === b?.to;

const targetOf = (node) => {
  const group = node?.closest?.('[data-type]');
  if (!group) return null;
  const { type, name, from, to } = group.dataset;
  return type === 'path' ? { type, from, to } : { type, name };
};

export class Canvas {
  /**
   * @param {SVGElement} board
   * @param {object} actions select, move, connect, open, remove, dropIndicators, reason
   */
  constructor(board, actions) {
    this.board = board;
    this.actions = actions;
    this.view = { x: 0, y: 0, zoom: 1 };
    this.connecting = null;
    this.scene = svg('g');
    this.board.append(this.definitions(), this.scene);
    board.addEventListener('pointerdown', (event) => this.pointerDown(event));
    board.addEventListener('dblclick', (event) => { const target = targetOf(event.target); if (target) actions.open(target); });
    board.addEventListener('wheel', (event) => this.wheel(event), { passive: false });
    board.addEventListener('keydown', (event) => this.keyDown(event));
    // Kanvas digambar ulang saat diklik, jadi fokus dipasang sendiri.
    board.addEventListener('mousedown', (event) => {
      event.preventDefault();
      const { selection } = this.current;
      if (selection) this.focusTarget(selection); else document.activeElement?.blur?.();
    });
    this.watchPinch();
  }

  definitions() {
    const arrow = (id, color) => svg('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 10, markerHeight: 10, markerUnits: 'userSpaceOnUse', orient: 'auto' },
      svg('path', { d: 'M0 0L10 5L0 10z', fill: color }));
    return svg('defs', {}, svg('style', {}, STYLE), arrow('arrow', '#17242d'), arrow('arrow-thin', '#52636e'), arrow('arrow-term', '#6b3fa0'));
  }

  /** @param {{model, selection, labels, showIndicators}} scene labels berisi teks hasil siap pakai */
  render(scene) {
    this.current = scene;
    const { model, showIndicators } = scene;
    this.routes = routePaths(model, showIndicators);
    this.terms = routeInteractions(model, this.routes);
    this.draw();
  }

  draw() {
    const { model } = this.current;
    const focused = targetOf(document.activeElement);
    this.scene.replaceChildren(
      ...this.routes.map((route) => (route.component ? this.drawComponentLink(route) : this.drawPath(route))),
      ...this.terms.map((term) => this.drawInteraction(term)),
      ...model.constructs.map((construct) => this.drawConstruct(construct)),
      svg('g', { class: 'labels' }, ...[...this.routes.map((route) => this.drawLabel(route)), ...this.terms.map((term) => this.drawTermLabel(term))].filter(Boolean)),
    );
    this.updateTabStop(focused);
    if (focused) this.restoreFocus(focused);
    this.applyView();
  }

  // Setelah objek terfokus dihapus, fokus pindah ke objek lain di kanvas.
  restoreFocus(target) {
    const node = this.nodeOf(target) ?? this.scene.querySelector('[tabindex="0"]') ?? this.board;
    node.focus({ preventScroll: true });
  }

  className(target, ...extra) {
    const { selection, highlight } = this.current;
    return [target.type, ...extra, sameTarget(target, selection) && 'selected', sameTarget(target, highlight) && 'highlight'].filter(Boolean).join(' ');
  }

  drawPath(route) {
    const { from, to, start, bend, end } = route;
    const target = { type: 'path', from, to };
    const result = this.current.labels?.path(from, to);
    const curve = `M${start.x} ${start.y}Q${bend.x} ${bend.y} ${end.x} ${end.y}`;
    return svg('g', {
      class: this.className(target, result?.uncertain && 'uncertain'), 'data-type': 'path', 'data-from': from, 'data-to': to,
      role: 'button', tabindex: -1, 'aria-label': t(`Path from ${from} to ${to}`, `Jalur dari ${from} ke ${to}`) + (result?.text ? `, ${result.text}` : ''),
    }, svg('path', { d: curve, class: 'shown', 'marker-end': 'url(#arrow)' }), svg('path', { d: curve, class: 'hit' }));
  }

  drawComponentLink({ start, bend, end }) {
    return svg('path', { d: `M${start.x} ${start.y}Q${bend.x} ${bend.y} ${end.x} ${end.y}`, class: 'component', 'marker-end': 'url(#arrow-thin)' });
  }

  termResult([predictor, moderator, target]) {
    return this.current.labels?.path(termName(this.current.model, [predictor, moderator]), target);
  }

  /** Moderasi: panah ke tengah jalur. Quadratic effect: tanda kecil di jalurnya. */
  drawInteraction({ interaction, start, at, quadratic }) {
    const target = { type: 'interaction', name: interactionKey(interaction) };
    const result = this.termResult(interaction);
    const term = termName(this.current.model, interaction);
    const group = svg('g', {
      class: this.className(target, result?.uncertain && 'uncertain'), 'data-type': 'interaction', 'data-name': target.name, 'data-from': term, 'data-to': interaction[2],
      role: 'button', tabindex: -1, 'aria-label': t(`Interaction ${term} on ${interaction[2]}`, `Interaksi ${term} terhadap ${interaction[2]}`) + (result?.text ? `, ${result.text}` : ''),
    });
    if (quadratic) {
      const text = `x²${result?.text ? ` ${result.text}` : ''}`;
      const width = 14 + text.length * 7;
      group.append(svg('rect', { x: at.x - width / 2, y: at.y - 11, width, height: 22, rx: 8 }), svg('text', { x: at.x, y: at.y, class: 'small' }, text));
    } else {
      const line = `M${start.x} ${start.y}L${at.x} ${at.y}`;
      group.append(svg('path', { d: line, class: 'shown', 'marker-end': 'url(#arrow-term)' }), svg('path', { d: line, class: 'hit' }));
    }
    return group;
  }

  drawTermLabel({ interaction, label, quadratic }) {
    const text = !quadratic && this.termResult(interaction)?.text;
    return text && svg('text', { x: label.x, y: label.y, class: 'label' }, text);
  }

  // Angka digambar terakhir supaya tidak tercoret jalur lain.
  drawLabel({ from, to, label, component, higher }) {
    const { labels, model } = this.current;
    const text = component ? labels?.indicator(component, model.constructs.find((c) => c.name === higher).mode) : labels?.path(from, to)?.text;
    return text && svg('text', { x: label.x, y: label.y, class: 'label' }, text);
  }

  drawConstruct(construct) {
    const { model, labels, showIndicators } = this.current;
    const target = { type: 'construct', name: construct.name };
    const value = labels?.construct(construct.name);
    const blocked = this.connecting && this.actions.reason(this.connecting, construct.name);
    const group = svg('g', {
      class: this.className(target, construct.mode, isHigher(construct) && 'higher', blocked && 'dimmed'), 'data-type': 'construct', 'data-name': construct.name,
      role: 'button', tabindex: -1,
      'aria-label': [construct.name, construct.mode === 'formative' ? t('formative construct', 'konstruk formatif') : t('reflective construct', 'konstruk reflektif'),
        isHigher(construct) ? t(`higher-order, ${plural(construct.components.length, 'component')}`, `higher-order, ${construct.components.length} komponen`)
          : t(plural(construct.indicators.length, 'indicator'), `${construct.indicators.length} indikator`), value].filter(Boolean).join(', '),
    });
    if (showIndicators) group.append(...indicatorBoxes(model, construct).map((box) => this.drawIndicator(construct, box)));
    const at = { cx: construct.x, cy: construct.y };
    group.append(svg('ellipse', { ...at, rx: SIZE.rx, ry: SIZE.ry, class: 'outer' }));
    if (construct.mode === 'formative') group.append(svg('ellipse', { ...at, rx: SIZE.rx - 5, ry: SIZE.ry - 5, class: 'inner' }));
    const lines = wrapText(construct.name);
    const rows = lines.length + (value ? 1 : 0);
    const rowY = (row) => construct.y + (row - (rows - 1) / 2) * 16;
    lines.forEach((line, row) => group.append(svg('text', { class: 'name', x: construct.x, y: rowY(row) }, line)));
    if (value) group.append(svg('text', { class: 'value', x: construct.x, y: rowY(rows - 1) }, value));
    group.append(svg('title', {}, construct.name));
    if (this.current.editable) {
      // Komponen tidak punya jalur sendiri.
      if (!isComponent(model, construct.name)) group.append(svg('circle', { class: 'handle', cx: construct.x + SIZE.rx * 0.72, cy: construct.y - SIZE.ry * 0.72, r: 11 }));
    }
    return group;
  }

  drawIndicator(construct, box) {
    const { labels, label } = this.current;
    const result = labels?.indicator(box.name, construct.mode);
    const reflective = construct.mode === 'reflective';
    const inner = box.side === 'right' ? box.x - SIZE.boxWidth / 2 : box.x + SIZE.boxWidth / 2;
    const near = { x: box.side === 'bottom' ? box.x - SIZE.boxWidth / 2 : inner, y: box.y };
    const rim = box.side === 'bottom'
      ? { x: construct.x - 40, y: construct.y + SIZE.ry * 0.8 }
      : { x: construct.x + (box.side === 'left' ? -SIZE.rx : SIZE.rx), y: construct.y };
    const line = box.side === 'bottom'
      ? (reflective ? `M${rim.x} ${rim.y}V${near.y}H${near.x}` : `M${near.x} ${near.y}H${rim.x}V${rim.y}`)
      : (reflective ? `M${rim.x} ${rim.y}L${near.x} ${near.y}` : `M${near.x} ${near.y}L${rim.x} ${rim.y}`);
    const target = { type: 'indicator', name: box.name };
    const group = svg('g', { class: this.className(target), 'data-type': 'indicator', 'data-name': box.name },
      svg('path', { class: 'link', d: line, 'marker-end': 'url(#arrow-thin)' }),
      svg('rect', { x: box.x - SIZE.boxWidth / 2, y: box.y - SIZE.boxHeight / 2, width: SIZE.boxWidth, height: SIZE.boxHeight, rx: 3 }),
      svg('text', { x: box.x, y: box.y }, label(box.name)), svg('title', {}, box.name));
    if (result) {
      const at = box.side === 'bottom' ? { x: box.x + SIZE.boxWidth / 2 + 20, y: box.y } : { x: (rim.x + near.x) / 2, y: (rim.y + near.y * 2) / 3 };
      if (box.side !== 'bottom') at.x = near.x + (rim.x - near.x) * 0.33;
      group.append(svg('text', { ...at, class: 'label small' }, result));
    }
    return group;
  }

  // ---- Penunjuk ----
  toScene(event) {
    const box = this.board.getBoundingClientRect();
    return { x: (event.clientX - box.left - this.view.x) / this.view.zoom, y: (event.clientY - box.top - this.view.y) / this.view.zoom };
  }

  constructAt(event) {
    const node = document.elementFromPoint(event.clientX, event.clientY)?.closest('#board .construct');
    return node?.dataset.name ?? null;
  }

  pointerDown(event) {
    if (event.button !== 0) return;
    const target = targetOf(event.target);
    const name = event.target.closest('.construct')?.dataset.name;
    if (this.connecting) {
      const from = this.connecting;
      this.connect(null);
      if (name) this.actions.connect(from, name);
    } else if (event.target.closest('.handle')) this.dragPath(event, name);
    else if (target?.type === 'indicator') this.dragIndicator(event, target.name);
    else if (target?.type === 'construct') this.dragConstruct(event, target.name);
    else if (target) this.actions.select(target);
    else this.dragBoard(event);
  }

  /** Mengikuti penunjuk sampai dilepas; onMove baru dipanggil setelah benar-benar bergeser. */
  track(start, onMove, onEnd) {
    let moved = false;
    const move = (event) => {
      if (event.pointerId !== start.pointerId || this.touches.size > 1) return;
      moved ||= Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > DRAG_THRESHOLD;
      if (moved) onMove(event);
    };
    const end = (event) => {
      if (event.type === 'keydown' ? event.key !== 'Escape' : event.pointerId !== start.pointerId) return;
      removeEventListener('keydown', end, true);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      onEnd?.(event, moved && event.type === 'pointerup');
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    addEventListener('keydown', end, true); // Esc membatalkan seretan
  }

  dragConstruct(event, name) {
    const start = this.toScene(event);
    const origin = this.current.model.constructs.find((c) => c.name === name);
    let position = null;
    this.actions.select({ type: 'construct', name });
    this.track(event, (next) => {
      const now = this.toScene(next);
      position = { x: origin.x + now.x - start.x, y: origin.y + now.y - start.y };
      this.actions.preview(name, position);
    }, (last, dragged) => {
      const start = { x: origin.x, y: origin.y };
      if (dragged) this.actions.move(name, position, start);
      else if (position) this.actions.preview(name, start);
    });
  }

  dragPath(event, name) {
    const from = this.current.model.constructs.find((c) => c.name === name);
    this.connect(name);
    const line = svg('line', { x1: from.x, y1: from.y, x2: from.x, y2: from.y, stroke: '#b04a00', 'stroke-width': 3, 'pointer-events': 'none' });
    this.scene.append(line);
    this.track(event, (next) => {
      const now = this.toScene(next);
      line.setAttribute('x2', now.x);
      line.setAttribute('y2', now.y);
    }, (last, dragged) => {
      line.remove();
      // Klik tanpa menyeret memulai mode dua klik.
      if (!dragged) return;
      this.connect(null);
      const to = this.constructAt(last);
      if (to && to !== name) this.actions.connect(name, to);
    });
  }

  dragIndicator(event, name) {
    this.actions.select({ type: 'indicator', name });
    this.carry(event, [name]);
  }

  /** Menyeret butir, dari kanvas atau dari daftar, lalu melepasnya di kanvas. */
  carry(event, names) {
    const ghost = document.createElement('div');
    ghost.className = 'ghost';
    ghost.textContent = names.length === 1 ? this.current.label(names[0]) : t(plural(names.length, 'indicator'), `${names.length} indikator`);
    this.track(event, (next) => {
      if (!ghost.isConnected) document.body.append(ghost);
      ghost.style.left = `${next.clientX + 12}px`;
      ghost.style.top = `${next.clientY + 8}px`;
    }, (last, dragged) => {
      ghost.remove();
      if (!dragged) return;
      const inside = document.elementFromPoint(last.clientX, last.clientY)?.closest('#board');
      if (inside) this.actions.dropIndicators(names, this.constructAt(last), this.toScene(last));
    });
  }

  dragBoard(event) {
    const start = { x: event.clientX - this.view.x, y: event.clientY - this.view.y };
    this.actions.select(null);
    this.track(event, (next) => {
      this.view = { ...this.view, x: next.clientX - start.x, y: next.clientY - start.y };
      this.applyView();
    });
  }

  /** Cubitan dua jari memperbesar dan menggeser kanvas. */
  watchPinch() {
    this.touches = new Map();
    const place = ({ clientX, clientY }) => ({ x: clientX, y: clientY });
    const measure = () => {
      const [a, b] = [...this.touches.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
    };
    this.board.addEventListener('pointerdown', (event) => { if (event.pointerType === 'touch') this.touches.set(event.pointerId, place(event)); }, true);
    addEventListener('pointermove', (event) => {
      if (!this.touches.has(event.pointerId)) return;
      const before = this.touches.size === 2 && measure();
      this.touches.set(event.pointerId, place(event));
      if (!before) return;
      const now = measure();
      const box = this.board.getBoundingClientRect();
      this.view = { ...this.view, x: this.view.x + now.x - before.x, y: this.view.y + now.y - before.y };
      this.zoomAt(now.spread / before.spread, now.x - box.left, now.y - box.top);
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (event) => this.touches.delete(event.pointerId));
  }

  wheel(event) {
    event.preventDefault();
    if (!event.ctrlKey && !event.metaKey) {
      this.view = { ...this.view, x: this.view.x - event.deltaX, y: this.view.y - event.deltaY };
      this.applyView();
      return;
    }
    const box = this.board.getBoundingClientRect();
    this.zoomAt(Math.exp(-event.deltaY / 400), event.clientX - box.left, event.clientY - box.top);
  }

  zoomAt(factor, x = this.board.clientWidth / 2, y = this.board.clientHeight / 2) {
    const zoom = Math.min(3, Math.max(0.2, this.view.zoom * factor));
    const ratio = zoom / this.view.zoom;
    this.view = { zoom, x: x - (x - this.view.x) * ratio, y: y - (y - this.view.y) * ratio };
    this.applyView();
  }

  // ---- Papan ketik ----
  targets() {
    const { model } = this.current;
    return [...model.constructs.map((c) => ({ type: 'construct', name: c.name })), ...model.paths.map(([from, to]) => ({ type: 'path', from, to })),
      ...model.interactions.map((i) => ({ type: 'interaction', name: interactionKey(i) }))];
  }

  nodeOf(target) {
    return [...this.scene.querySelectorAll('[role="button"]')].find((node) => sameTarget(targetOf(node), target));
  }

  focusTarget(target) { this.nodeOf(target)?.focus({ preventScroll: true }); }

  // Kanvas hanya satu perhentian Tab; panah berpindah antarobjek.
  updateTabStop(preferred) {
    const node = (preferred && this.nodeOf(preferred)) || this.scene.querySelector('.construct');
    node?.setAttribute('tabindex', 0);
  }

  keyDown(event) {
    const target = targetOf(event.target);
    if (!target) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step && event.altKey && target.type === 'construct') this.nudge(event.key, target.name);
    else if (step) this.focusNext(target, step);
    else if (event.key === 'Enter' || event.key === ' ') this.activate(target);
    else if (event.key === 'F2') this.actions.open(target);
    else if (event.key === 'Delete' || event.key === 'Backspace') this.actions.remove(target);
    else if (event.key.toLowerCase() === 'j' && target.type === 'construct' && !isComponent(this.current.model, target.name)) this.connect(target.name);
    else if (event.key === 'Escape') { this.connect(null); this.actions.select(null); } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  activate(target) {
    if (this.connecting && target.type === 'construct') {
      const from = this.connecting;
      this.connect(null);
      this.actions.connect(from, target.name);
    } else this.actions.select(target);
  }

  focusNext(target, step) {
    const all = this.targets();
    const next = all[(all.findIndex((t) => sameTarget(t, target)) + step + all.length) % all.length];
    const node = this.nodeOf(next);
    this.scene.querySelectorAll('[tabindex="0"]').forEach((n) => n.setAttribute('tabindex', -1));
    node.setAttribute('tabindex', 0);
    node.focus({ preventScroll: true });
    this.reveal(node);
  }

  /** Menggeser kanvas bila objek terfokus berada di luar layar. */
  reveal(node) {
    const [box, area] = [node.getBoundingClientRect(), this.board.getBoundingClientRect()];
    const shift = (low, high, start, end) => (low < start ? start - low + 20 : high > end ? end - high - 20 : 0);
    const [x, y] = [shift(box.left, box.right, area.left, area.right), shift(box.top, box.bottom, area.top + 48, area.bottom)];
    if (x || y) { this.view = { ...this.view, x: this.view.x + x, y: this.view.y + y }; this.applyView(); }
  }

  nudge(key, name) {
    const origin = this.current.model.constructs.find((c) => c.name === name);
    const delta = { ArrowRight: [20, 0], ArrowLeft: [-20, 0], ArrowDown: [0, 20], ArrowUp: [0, -20] }[key];
    this.actions.move(name, { x: origin.x + delta[0], y: origin.y + delta[1] }, { x: origin.x, y: origin.y });
  }

  /** Mode menarik jalur: konstruk yang tidak sah menjadi tujuan diredupkan. */
  connect(name) {
    this.connecting = name;
    this.board.classList.toggle('connecting', Boolean(name));
    this.actions.connecting(name);
    if (this.current) this.draw();
  }

  // ---- Pandangan ----
  applyView() {
    this.scene.setAttribute('transform', `translate(${this.view.x} ${this.view.y}) scale(${this.view.zoom})`);
    // Pegangan jalur tetap cukup besar untuk jari walau kanvas diperkecil.
    const radius = Math.min(26, Math.max(11, 12 / this.view.zoom));
    this.scene.querySelectorAll('.handle').forEach((node) => node.setAttribute('r', radius));
    this.actions.viewChanged();
  }

  /** Kotak objek terpilih di koordinat layar, untuk menempatkan bilah kecil. */
  screenBox(target) {
    if (target.type === 'path' || target.type === 'interaction') {
      const route = this.routes.find((r) => r.from === target.from && r.to === target.to);
      const p = route ? pointAt(route, 0.5) : this.terms.find((term) => interactionKey(term.interaction) === target.name)?.at;
      if (!p) return null;
      const board = this.board.getBoundingClientRect();
      const x = board.left + p.x * this.view.zoom + this.view.x;
      const y = board.top + p.y * this.view.zoom + this.view.y;
      return { left: x, right: x, top: y - 12, bottom: y + 12 };
    }
    const node = [...this.scene.querySelectorAll('[data-type]')].find((n) => sameTarget(targetOf(n), target));
    return (node?.querySelector(target.type === 'construct' ? 'ellipse.outer' : 'rect') ?? node)?.getBoundingClientRect() ?? null;
  }

  occupiedBoxes() { return [...this.scene.querySelectorAll('ellipse.outer, .labels text, .interaction rect')].map((node) => node.getBoundingClientRect()); }

  /** Menampilkan seluruh model; mengembalikan perbesarannya. */
  fit() {
    const box = this.scene.getBBox();
    const { clientWidth, clientHeight } = this.board;
    if (!box.width || !clientWidth) return 1;
    // Tombol di atas kanvas bisa menjadi dua baris di layar sempit.
    const top = (this.board.parentElement.querySelector('.canvas-tools')?.offsetHeight ?? 0) + 25;
    const bottom = 50;
    const zoom = Math.max(0.2, Math.min(1.25, (clientWidth - 60) / box.width, (clientHeight - top - bottom) / box.height));
    this.view = { zoom, x: clientWidth / 2 - (box.x + box.width / 2) * zoom, y: (top + clientHeight - bottom) / 2 - (box.y + box.height / 2) * zoom };
    this.applyView();
    return zoom;
  }

  /** Gambar mandiri untuk laporan dan unduhan. Kanvas harus sedang terlihat. */
  toSvg() {
    const box = this.scene.getBBox();
    const scene = this.scene.cloneNode(true);
    scene.removeAttribute('transform');
    scene.querySelectorAll('.handle, .hit').forEach((node) => node.remove());
    for (const node of scene.querySelectorAll('g')) {
      node.classList.remove('selected', 'highlight', 'dimmed');
      node.removeAttribute('tabindex');
      node.removeAttribute('role');
      for (const key of Object.keys(node.dataset)) delete node.dataset[key];
    }
    const [x, y, width, height] = [box.x - 20, box.y - 20, box.width + 40, box.height + 40];
    const picture = svg('svg', { xmlns: NS, width, height, viewBox: `${x} ${y} ${width} ${height}` }, this.definitions(), scene);
    // Id penanda panah harus unik karena gambar ini tampil bersama kanvas.
    return new XMLSerializer().serializeToString(picture).replaceAll(/(id="|url\(#)(arrow(?:-thin|-term)?)(?=[")])/g, '$1picture-$2');
  }
}
