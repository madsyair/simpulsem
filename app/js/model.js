// Operasi pada model. Semua fungsi murni: menerima model, mengembalikan model baru.

export const emptyModel = () => ({ constructs: [], paths: [] });

export const findConstruct = (model, name) => model.constructs.find((c) => c.name === name);

export const usedIndicators = (model) => new Set(model.constructs.flatMap((c) => c.indicators));

export function uniqueName(model, base) {
  let name = base;
  for (let k = 2; findConstruct(model, name); k += 1) name = `${base} ${k}`;
  return name;
}

export function addConstruct(model, indicators, position, name = 'Konstruk') {
  const construct = { name: uniqueName(model, name), mode: 'reflective', indicators: [...indicators], ...position };
  return { ...model, constructs: [...model.constructs, construct] };
}

export function updateConstruct(model, name, changes) {
  return { ...model, constructs: model.constructs.map((c) => (c.name === name ? { ...c, ...changes } : c)) };
}

export function renameConstruct(model, name, newName) {
  const clean = newName.trim();
  if (!clean) throw new Error('Nama konstruk tidak boleh kosong.');
  if (clean !== name && findConstruct(model, clean)) throw new Error(`Nama "${clean}" sudah dipakai.`);
  const swap = (n) => (n === name ? clean : n);
  return { ...updateConstruct(model, name, { name: clean }), paths: model.paths.map((p) => p.map(swap)) };
}

export function removeConstruct(model, name) {
  return {
    constructs: model.constructs.filter((c) => c.name !== name),
    paths: model.paths.filter((p) => !p.includes(name)),
  };
}

function canReach(model, start, goal, seen = new Set()) {
  if (start === goal) return true;
  if (seen.has(start)) return false;
  seen.add(start);
  return model.paths.some(([from, to]) => from === start && canReach(model, to, goal, seen));
}

export function addPath(model, from, to) {
  if (from === to) throw new Error('Konstruk tidak bisa dihubungkan ke dirinya sendiri.');
  if (model.paths.some((p) => p[0] === from && p[1] === to)) throw new Error('Jalur ini sudah ada.');
  if (canReach(model, to, from)) throw new Error('Jalur ini membentuk putaran, yang tidak didukung PLS-SEM.');
  return { ...model, paths: [...model.paths, [from, to]] };
}

export const removePath = (model, from, to) =>
  ({ ...model, paths: model.paths.filter((p) => !(p[0] === from && p[1] === to)) });

/** Mengelompokkan indikator bernama KUA1, KUA2, ... menjadi konstruk KUA. */
export function constructsFromPrefixes(model, indicators) {
  const groups = new Map();
  for (const indicator of indicators) {
    const prefix = /^(.*?\D)[\s_.-]*\d+$/.exec(indicator)?.[1].replace(/[\s_.-]+$/, '');
    if (prefix) groups.set(prefix, [...(groups.get(prefix) ?? []), indicator]);
  }
  let next = model;
  for (const [prefix, items] of groups) {
    if (items.length > 1) next = addConstruct(next, items, { x: 0, y: 0 }, prefix);
  }
  return next;
}

/** Kolom konstruk: jarak terjauh dari konstruk eksogen. */
export function layers(model) {
  const depth = new Map();
  const visit = (name) => {
    if (!depth.has(name)) {
      const parents = model.paths.filter((p) => p[1] === name).map((p) => p[0]);
      depth.set(name, parents.length ? 1 + Math.max(...parents.map(visit)) : 0);
    }
    return depth.get(name);
  };
  model.constructs.forEach((c) => visit(c.name));
  return depth;
}

export function arrange(model, columnGap = 300, rowGap = 210) {
  const depth = layers(model);
  const columns = new Map();
  for (const c of model.constructs) columns.set(depth.get(c.name), [...(columns.get(depth.get(c.name)) ?? []), c.name]);
  const place = (c) => {
    const column = columns.get(depth.get(c.name));
    return { x: depth.get(c.name) * columnGap, y: (column.indexOf(c.name) - (column.length - 1) / 2) * rowGap };
  };
  return { ...model, constructs: model.constructs.map((c) => ({ ...c, ...place(c) })) };
}

/** Alasan model belum bisa dihitung, atau null bila sudah siap. */
export function problem(model) {
  if (model.constructs.length < 2) return 'Buat paling sedikit dua konstruk.';
  const empty = model.constructs.find((c) => !c.indicators.length);
  if (empty) return `Konstruk "${empty.name}" belum punya indikator.`;
  const isolated = model.constructs.find((c) => !model.paths.some((p) => p.includes(c.name)));
  if (isolated) return `Hubungkan konstruk "${isolated.name}" dengan jalur.`;
  return null;
}

/** Bagian model yang memengaruhi hasil; letak di kanvas tidak termasuk. */
export const structure = (model) => ({
  constructs: model.constructs.map(({ name, mode, indicators }) => ({ name, mode, indicators })),
  paths: model.paths,
});
