// Tata letak dan perutean jalur. Fungsi murni, tanpa DOM.
export const SIZE = { rx: 66, ry: 38, boxWidth: 92, boxHeight: 24, pitch: 30, side: 190, column: 290, gap: 44 };
const CLEARANCE = 14;
const BEND_STEP = 40;
const MAX_BEND = 1200;

/**
 * Garis dari higher-order construct ke komponennya. Arah panah mengikuti jenis
 * pengukurannya; `from` dan `to` pada `order` hanya untuk menata kolom.
 */
export function componentLinks(model) {
  return model.constructs.filter((c) => c.components).flatMap((higher) => {
    const isTarget = model.paths.some((p) => p[1] === higher.name);
    const isSource = model.paths.some((p) => p[0] === higher.name);
    const after = isTarget && !isSource;
    return higher.components.map((name) => ({
      order: after ? [higher.name, name] : [name, higher.name],
      arrow: higher.mode === 'reflective' ? [higher.name, name] : [name, higher.name], component: name, higher: higher.name,
    }));
  });
}
const orderedPaths = (model) => [...model.paths, ...componentLinks(model).map((link) => link.order)];

/** Sisi butir: kiri untuk konstruk awal, kanan untuk konstruk akhir, bawah untuk konstruk tengah. */
export function indicatorSide(model, name) {
  const paths = orderedPaths(model);
  if (!paths.some((p) => p[1] === name)) return 'left';
  return paths.some((p) => p[0] === name) ? 'bottom' : 'right';
}

export function indicatorBoxes(model, construct) {
  const side = indicatorSide(model, construct.name);
  const middle = (construct.indicators.length - 1) / 2;
  return construct.indicators.map((name, i) => (side === 'bottom'
    ? { name, side, x: construct.x + 26, y: construct.y + SIZE.ry + 30 + i * SIZE.pitch }
    : { name, side, x: construct.x + (side === 'left' ? -SIZE.side : SIZE.side), y: construct.y + (i - middle) * SIZE.pitch }));
}

function verticalExtent(model, construct, showIndicators) {
  const count = construct.indicators.length;
  if (!showIndicators || !count) return [SIZE.ry, SIZE.ry];
  if (indicatorSide(model, construct.name) === 'bottom') {
    return [SIZE.ry, SIZE.ry + 30 + (count - 1) * SIZE.pitch + SIZE.boxHeight / 2];
  }
  const half = Math.max(SIZE.ry, ((count - 1) * SIZE.pitch + SIZE.boxHeight) / 2);
  return [half, half];
}

/** Batas bawah seluruh gambar, untuk menaruh konstruk baru di bawahnya. */
export const bottomOf = (model, showIndicators) =>
  Math.max(-100, ...model.constructs.map((c) => c.y + verticalExtent(model, c, showIndicators)[1]));

function columnDepths(model) {
  const paths = orderedPaths(model);
  const depth = new Map();
  const visit = (name) => {
    if (!depth.has(name)) {
      const sources = paths.filter((p) => p[1] === name).map((p) => p[0]);
      depth.set(name, sources.length ? 1 + Math.max(...sources.map(visit)) : 0);
    }
    return depth.get(name);
  };
  model.constructs.forEach((c) => visit(c.name));
  const last = Math.max(0, ...depth.values());
  for (const c of model.constructs) if (indicatorSide(model, c.name) === 'right') depth.set(c.name, last);
  // Komponen selalu tepat di sebelah higher-order construct-nya.
  for (const { order: [first, second], component } of componentLinks(model)) depth.set(component, component === second ? depth.get(first) + 1 : depth.get(second) - 1);
  return depth;
}

/** Menyusun konstruk dari kiri ke kanan menurut arah jalur, tanpa bertumpuk. */
export function arrange(model, showIndicators = true) {
  const depth = columnDepths(model);
  const last = Math.max(0, ...depth.values());
  const columns = Array.from({ length: last + 1 }, (_, d) => model.constructs.filter((c) => depth.get(c.name) === d));
  const position = new Map();
  const place = () => columns.forEach((column, d) => {
    let y = 0;
    const centres = column.map((c) => {
      const [above, below] = verticalExtent(model, c, showIndicators);
      const centre = y + above;
      y = centre + below + SIZE.gap;
      return centre;
    });
    const mean = centres.reduce((a, b) => a + b, 0) / (centres.length || 1);
    column.forEach((c, i) => position.set(c.name, { x: d * SIZE.column, y: centres[i] - mean }));
  });
  const paths = orderedPaths(model);
  const neighbourHeight = (name) => {
    const heights = paths.filter((p) => p.includes(name)).map((p) => position.get(p[0] === name ? p[1] : p[0]).y);
    return heights.length ? heights.reduce((a, b) => a + b, 0) / heights.length : 0;
  };
  place();
  // Mengurutkan kolom menurut tetangganya beberapa kali mengurangi persilangan.
  for (let sweep = 0; sweep < 6; sweep += 1) {
    for (const column of columns) {
      const key = new Map(column.map((c) => [c.name, neighbourHeight(c.name)]));
      column.sort((a, b) => key.get(a.name) - key.get(b.name));
    }
    place();
  }
  return { ...model, constructs: model.constructs.map((c) => ({ ...c, ...position.get(c.name) })) };
}

function rimPoint(construct, towards, margin = 0) {
  const dx = towards.x - construct.x;
  const dy = towards.y - construct.y;
  const scale = 1 / (Math.hypot(dx / (SIZE.rx + margin), dy / (SIZE.ry + margin)) || 1);
  return { x: construct.x + dx * scale, y: construct.y + dy * scale };
}

/** Titik pada kurva Bezier kuadratik. */
export const pointAt = ({ start, bend, end }, t) => ({
  x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * bend.x + t * t * end.x,
  y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * bend.y + t * t * end.y,
});

export function collisions(curve, obstacles, from, to) {
  let count = 0;
  for (let i = 1; i < 60; i += 1) {
    const p = pointAt(curve, i / 60);
    for (const { construct, boxes } of obstacles) {
      const other = construct.name !== from && construct.name !== to;
      if (other && ((p.x - construct.x) / (SIZE.rx + CLEARANCE)) ** 2 + ((p.y - construct.y) / (SIZE.ry + CLEARANCE)) ** 2 < 1) count += 1;
      count += boxes.filter((b) => Math.abs(p.x - b.x) < SIZE.boxWidth / 2 + CLEARANCE && Math.abs(p.y - b.y) < SIZE.boxHeight / 2 + CLEARANCE).length;
    }
  }
  return count;
}

export const obstaclesOf = (model, showIndicators) =>
  model.constructs.map((construct) => ({ construct, boxes: showIndicators ? indicatorBoxes(model, construct) : [] }));

/** Jalur lurus bila bebas; bila menembus objek lain, dilengkungkan secukupnya. */
export function routePaths(model, showIndicators = true) {
  const find = (name) => model.constructs.find((c) => c.name === name);
  const obstacles = obstaclesOf(model, showIndicators);
  const span = ([from, to]) => Math.hypot(find(from).x - find(to).x, find(from).y - find(to).y);
  const routed = [];
  const links = [...model.paths.map((path) => ({ path })), ...componentLinks(model).map((link) => ({ path: link.arrow, component: link.component, higher: link.higher }))];
  for (const { path: [from, to], component, higher } of links.sort((p, q) => span(p.path) - span(q.path))) {
    const source = find(from);
    const target = find(to);
    const length = span([from, to]) || 1;
    const normal = { x: (target.y - source.y) / length, y: -(target.x - source.x) / length };
    let best = null;
    for (let offset = 0; offset <= MAX_BEND && best?.hits !== 0; offset += BEND_STEP) {
      for (const direction of offset ? [1, -1] : [1]) {
        const bend = {
          x: (source.x + target.x) / 2 + direction * offset * normal.x,
          y: (source.y + target.y) / 2 + direction * offset * normal.y,
        };
        const curve = { from, to, start: rimPoint(source, bend), bend, end: rimPoint(target, bend, 3) };
        const hits = collisions(curve, obstacles, from, to);
        if (!best || hits < best.hits) best = { ...curve, hits };
      }
    }
    routed.push({ ...best, component, higher });
  }
  const labelled = [];
  for (const curve of routed) labelled.push({ ...curve, label: labelPoint(curve, labelled, routed) });
  return labelled;
}

// Menggeser angka sepanjang jalur sampai tidak menimpa angka atau jalur lain.
const LABEL = { x: 28, y: 12 };
function labelPoint(curve, labelled, curves) {
  const samples = curves.filter((other) => other !== curve)
    .flatMap((other) => Array.from({ length: 81 }, (_, i) => pointAt(other, i / 80)));
  const conflicts = (p) => 3 * labelled.filter((r) => Math.abs(r.label.x - p.x) < 2 * LABEL.x && Math.abs(r.label.y - p.y) < 2 * LABEL.y).length
    + (samples.some((s) => Math.abs(s.x - p.x) < LABEL.x && Math.abs(s.y - p.y) < LABEL.y) ? 1 : 0);
  const points = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82].map((k) => pointAt(curve, k));
  return points.reduce((best, p) => (conflicts(p) < conflicts(best) ? p : best));
}

/** Tempat tanda quadratic effect: di samping jalur, menjauhi moderatornya bila ada, supaya panah dan angkanya terbaca. */
function besideRoute(model, route, place = 0.55) {
  const middle = pointAt(route, place);
  const [before, after] = [pointAt(route, place - 0.05), pointAt(route, place + 0.05)];
  const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
  let normal = { x: (after.y - before.y) / length, y: -(after.x - before.x) / length };
  if (normal.y > 0) normal = { x: -normal.x, y: -normal.y };
  const other = model.interactions.find(([x, m, y]) => x === route.from && y === route.to && m !== x);
  const moderator = other && model.constructs.find((c) => c.name === other[1]);
  const side = moderator && (moderator.x - middle.x) * normal.x + (moderator.y - middle.y) * normal.y > 0 ? -1 : 1;
  const gap = side * (14 + 12 * Math.abs(normal.y) + 38 * Math.abs(normal.x));
  return { x: middle.x + normal.x * gap, y: middle.y + normal.y * gap };
}

/** Garis moderator ke tengah jalur yang dimoderasi, atau tanda di jalur untuk quadratic effect dan interaksi tiga arah. */
export function routeInteractions(model, routes) {
  return model.interactions.flatMap((interaction) => {
    const [predictor, moderator, target, second] = interaction;
    const route = routes.find((r) => r.from === predictor && r.to === target);
    if (!route) return [];
    if (predictor === moderator) return [{ interaction, at: besideRoute(model, route), sign: 'x²' }];
    if (second !== undefined) return [{ interaction, at: besideRoute(model, route, 0.72), sign: 'three' }];
    const at = pointAt(route, 0.36);
    const source = model.constructs.find((c) => c.name === moderator);
    const start = rimPoint(source, at);
    return [{ interaction, start, at, label: { x: start.x + (at.x - start.x) * 0.45, y: start.y + (at.y - start.y) * 0.45 } }];
  });
}

/** Membagi nama panjang menjadi paling banyak dua baris. */
export function wrapText(text, width = 15) {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const joined = `${lines.at(-1)} ${word}`.trim();
    if (!lines.at(-1) || joined.length <= width) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  const shown = lines.slice(0, 2);
  if (lines.length > 2) shown[1] += '…';
  return shown.map((line) => (line.length > width + 1 ? `${line.slice(0, width)}…` : line));
}
