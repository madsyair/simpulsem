// Menggambar model sebagai SVG dan meneruskan tindakan pengguna lewat callback.
import { formatNumber } from './format.js';

const RADIUS = 44;
const BOX = { width: 84, height: 24, gap: 30, distance: 118 };
const SVG = 'http://www.w3.org/2000/svg';

// Gaya ditulis langsung supaya gambar yang diekspor tetap sama.
const STYLE = `
text{font:13px system-ui,"Segoe UI",sans-serif;fill:#17242d;text-anchor:middle;dominant-baseline:central}
.construct circle.body{fill:#14506b;stroke:#14506b;stroke-width:2}
.construct.formative circle.body{fill:#6b4a14;stroke:#6b4a14}
.construct .name{fill:#fff;font-weight:600}.construct .r2{fill:#fff;font-size:12px}
.construct.selected circle.body{stroke:#e09a1f;stroke-width:5}
.indicator rect{fill:#fff;stroke:#52636e}.link{stroke:#52636e;stroke-width:1.2;fill:none}
.path line{stroke:#17242d;stroke-width:2}.path.selected line.shown{stroke:#e09a1f;stroke-width:4}
.path line.hit{stroke:transparent;stroke-width:16}
.path.uncertain line.shown{stroke-dasharray:7 5}
.label{paint-order:stroke;stroke:#eef3f5;stroke-width:5px;stroke-linejoin:round;font-weight:600}
.small{font-size:12px;font-weight:400}
.handle{fill:#e09a1f;stroke:#fff;stroke-width:2;cursor:crosshair}`;

function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

const shorten = (text, length) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

/** Sisi indikator yang paling jauh dari jalur konstruk itu. */
function indicatorSide(model, construct) {
  const load = { left: 0, right: 0 };
  for (const [from, to] of model.paths) {
    if (from === construct.name) load.right += 1;
    if (to === construct.name) load.left += 1;
  }
  return load.left <= load.right && load.left === 0 ? 'left' : load.right === 0 ? 'right' : 'bottom';
}

function indicatorPosition(construct, side, index) {
  const offset = index - (construct.indicators.length - 1) / 2;
  if (side === 'bottom') return { x: construct.x + offset * (BOX.width + 6), y: construct.y + BOX.distance - 14 };
  const direction = side === 'left' ? -1 : 1;
  return { x: construct.x + direction * (BOX.distance + 24), y: construct.y + offset * BOX.gap };
}

function edgePoint(from, to, radius) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: from.x + ((to.x - from.x) / length) * radius, y: from.y + ((to.y - from.y) / length) * radius };
}

/** Titik di tepi kotak indikator yang menghadap ke konstruk. */
function boxPoint(box, towards) {
  const dx = towards.x - box.x;
  const dy = towards.y - box.y;
  const scale = Math.min((BOX.width / 2 + 2) / Math.abs(dx || 1e-9), (BOX.height / 2 + 2) / Math.abs(dy || 1e-9));
  return { x: box.x + dx * scale, y: box.y + dy * scale };
}

export class Canvas {
  /**
   * @param {SVGElement} board
   * @param {{select: Function, move: Function, connect: Function, remove: Function}} actions
   */
  constructor(board, actions) {
    this.board = board;
    this.actions = actions;
    this.view = { x: 0, y: 0, zoom: 1 };
    this.scene = svg('g');
    board.append(this.defs(), this.scene);
    board.addEventListener('pointerdown', (event) => this.pointerDown(event));
    board.addEventListener('wheel', (event) => this.wheel(event), { passive: false });
  }

  defs() {
    const arrow = svg('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' },
      svg('path', { d: 'M0 0L10 5L0 10z', fill: '#17242d' }));
    return svg('defs', {}, svg('style', {}, STYLE), arrow);
  }

  render(model, selection, results) {
    this.model = model;
    const paths = model.paths.map((path) => this.drawPath(path, selection, results));
    const constructs = model.constructs.map((construct) => this.drawConstruct(construct, selection, results));
    this.scene.replaceChildren(...paths, ...constructs);
    this.applyView();
  }

  drawPath([from, to], selection, results) {
    const source = this.model.constructs.find((c) => c.name === from);
    const target = this.model.constructs.find((c) => c.name === to);
    const start = edgePoint(source, target, RADIUS);
    const end = edgePoint(target, source, RADIUS + 3);
    const line = { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
    const row = results?.tables.paths.find((r) => r.from === from && r.to === to);
    const uncertain = row?.lower <= 0 && row?.upper >= 0;
    const chosen = selection?.type === 'path' && selection.from === from && selection.to === to;
    const group = svg('g', {
      class: `path${chosen ? ' selected' : ''}${uncertain ? ' uncertain' : ''}`,
      'data-from': from, 'data-to': to, tabindex: 0, role: 'button', 'aria-label': `Jalur dari ${from} ke ${to}`,
    }, svg('line', { ...line, class: 'shown', 'marker-end': 'url(#arrow)' }), svg('line', { ...line, class: 'hit' }));
    if (row) {
      const label = { x: start.x + (end.x - start.x) * 0.42, y: start.y + (end.y - start.y) * 0.42, class: 'label' };
      group.append(svg('text', label, formatNumber(row.estimate)));
    }
    this.focusable(group, { type: 'path', from, to });
    return group;
  }

  drawConstruct(construct, selection, results) {
    const side = indicatorSide(this.model, construct);
    const chosen = selection?.type === 'construct' && selection.name === construct.name;
    const group = svg('g', {
      class: `construct ${construct.mode}${chosen ? ' selected' : ''}`,
      'data-name': construct.name, tabindex: 0, role: 'button', 'aria-label': `Konstruk ${construct.name}`,
    });
    construct.indicators.forEach((indicator, index) => {
      group.append(this.drawIndicator(construct, indicator, indicatorPosition(construct, side, index), results));
    });
    const r2 = results?.tables.r2.find((r) => r.construct === construct.name);
    group.append(svg('circle', { class: 'body', cx: construct.x, cy: construct.y, r: RADIUS }));
    group.append(svg('text', { class: 'name', x: construct.x, y: construct.y - (r2 ? 8 : 0) }, shorten(construct.name, 11)));
    if (r2) group.append(svg('text', { class: 'r2', x: construct.x, y: construct.y + 12 }, `R² ${formatNumber(r2.r2)}`));
    group.append(svg('title', {}, construct.name));
    const handleX = construct.x + RADIUS * Math.SQRT1_2;
    group.append(svg('circle', { class: 'handle', cx: handleX, cy: construct.y - RADIUS * Math.SQRT1_2, r: 8 }));
    this.focusable(group, { type: 'construct', name: construct.name });
    return group;
  }

  drawIndicator(construct, indicator, at, results) {
    const reflective = construct.mode === 'reflective';
    const box = boxPoint(at, construct);
    const rim = edgePoint(construct, at, RADIUS + 2);
    const [start, end] = reflective ? [rim, box] : [box, rim];
    const group = svg('g', { class: 'indicator' },
      svg('line', { class: 'link', x1: start.x, y1: start.y, x2: end.x, y2: end.y, 'marker-end': 'url(#arrow)' }),
      svg('rect', { x: at.x - BOX.width / 2, y: at.y - BOX.height / 2, width: BOX.width, height: BOX.height, rx: 3 }),
      svg('text', { x: at.x, y: at.y }, shorten(indicator, 11)), svg('title', {}, indicator));
    const row = results?.tables.indicators.find((r) => r.indicator === indicator);
    if (row) {
      const middle = { x: (rim.x + box.x) / 2, y: (rim.y + box.y) / 2, class: 'label small' };
      group.append(svg('text', middle, formatNumber(reflective ? row.loading : row.weight, 2)));
    }
    return group;
  }

  focusable(group, selection) {
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.actions.select(selection); }
      if (event.key === 'Delete') this.actions.remove(selection);
    });
  }

  // ---- Penunjuk ----
  toScene(event) {
    const box = this.board.getBoundingClientRect();
    return { x: (event.clientX - box.left - this.view.x) / this.view.zoom, y: (event.clientY - box.top - this.view.y) / this.view.zoom };
  }

  pointerDown(event) {
    if (event.button !== 0) return;
    const construct = event.target.closest('.construct');
    const path = event.target.closest('.path');
    if (event.target.closest('.handle')) this.dragPath(construct.dataset.name);
    else if (construct) this.dragConstruct(event, construct.dataset.name);
    else if (path) this.actions.select({ type: 'path', from: path.dataset.from, to: path.dataset.to });
    else this.dragBoard(event);
  }

  track(onMove, onEnd) {
    const move = (event) => onMove(event);
    const end = (event) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      onEnd?.(event);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  dragConstruct(event, name) {
    const start = this.toScene(event);
    const origin = this.model.constructs.find((c) => c.name === name);
    let moved = null;
    this.actions.select({ type: 'construct', name });
    this.track((next) => {
      const now = this.toScene(next);
      moved = { x: origin.x + now.x - start.x, y: origin.y + now.y - start.y };
      this.actions.move(name, moved, false);
    }, () => moved && this.actions.move(name, moved, true, { x: origin.x, y: origin.y }));
  }

  dragPath(name) {
    const from = this.model.constructs.find((c) => c.name === name);
    const line = svg('line', { x1: from.x, y1: from.y, x2: from.x, y2: from.y, stroke: '#e09a1f', 'stroke-width': 3, 'pointer-events': 'none' });
    this.scene.append(line);
    this.track((event) => {
      const now = this.toScene(event);
      line.setAttribute('x2', now.x);
      line.setAttribute('y2', now.y);
    }, (event) => {
      line.remove();
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.construct');
      if (target && target.dataset.name !== name) this.actions.connect(name, target.dataset.name);
    });
  }

  dragBoard(event) {
    const start = { x: event.clientX - this.view.x, y: event.clientY - this.view.y };
    this.actions.select(null);
    this.track((next) => {
      this.view = { ...this.view, x: next.clientX - start.x, y: next.clientY - start.y };
      this.applyView();
    });
  }

  wheel(event) {
    event.preventDefault();
    const box = this.board.getBoundingClientRect();
    const pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    const zoom = Math.min(3, Math.max(0.2, this.view.zoom * Math.exp(-event.deltaY / 600)));
    const ratio = zoom / this.view.zoom;
    this.view = { zoom, x: pointer.x - (pointer.x - this.view.x) * ratio, y: pointer.y - (pointer.y - this.view.y) * ratio };
    this.applyView();
  }

  applyView() {
    this.scene.setAttribute('transform', `translate(${this.view.x} ${this.view.y}) scale(${this.view.zoom})`);
  }

  fit() {
    const size = this.board.getBoundingClientRect();
    const box = this.scene.getBBox();
    if (!box.width || !size.width) return;
    const margin = 60;
    const zoom = Math.min(1.3, (size.width - margin) / box.width, (size.height - 2 * margin) / box.height);
    this.view = {
      zoom: Math.max(0.2, zoom),
      x: size.width / 2 - (box.x + box.width / 2) * zoom,
      y: size.height / 2 - (box.y + box.height / 2) * zoom,
    };
    this.applyView();
  }

  /** Gambar mandiri untuk laporan dan ekspor. */
  toSvgText() {
    const box = this.scene.getBBox();
    const margin = 20;
    const copy = svg('svg', {
      xmlns: SVG, width: box.width + 2 * margin, height: box.height + 2 * margin,
      viewBox: `${box.x - margin} ${box.y - margin} ${box.width + 2 * margin} ${box.height + 2 * margin}`,
    }, this.defs());
    const scene = this.scene.cloneNode(true);
    scene.removeAttribute('transform');
    scene.querySelectorAll('.handle').forEach((handle) => handle.remove());
    scene.querySelectorAll('.selected').forEach((node) => node.classList.remove('selected'));
    copy.append(scene);
    return new XMLSerializer().serializeToString(copy);
  }
}
