// Operasi pada model. Semua fungsi murni: menerima model, mengembalikan model baru.

import { t } from './language.js';

export const emptyModel = () => ({ constructs: [], paths: [] });

export const findConstruct = (model, name) => model.constructs.find((c) => c.name === name);

export const usedIndicators = (model) => new Set(model.constructs.flatMap((c) => c.indicators));

export function uniqueName(model, base) {
  let name = base;
  for (let k = 2; findConstruct(model, name); k += 1) name = `${base} ${k}`;
  return name;
}

export function addConstruct(model, indicators, position, name) {
  const construct = { name: uniqueName(model, name), mode: 'reflective', indicators: [...indicators], ...position };
  return { ...model, constructs: [...model.constructs, construct] };
}

export function updateConstruct(model, name, changes) {
  return { ...model, constructs: model.constructs.map((c) => (c.name === name ? { ...c, ...changes } : c)) };
}

export function renameConstruct(model, name, newName) {
  const clean = newName.trim();
  if (!clean) throw new Error(t('The construct needs a name.', 'Nama konstruk tidak boleh kosong.'));
  if (clean !== name && findConstruct(model, clean)) throw new Error(t(`The name "${clean}" is already used.`, `Nama "${clean}" sudah dipakai.`));
  const swap = (n) => (n === name ? clean : n);
  return { ...updateConstruct(model, name, { name: clean }), paths: model.paths.map((p) => p.map(swap)) };
}

export function removeConstruct(model, name) {
  return {
    ...model,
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

/** Alasan jalur tidak boleh dibuat, atau null. */
export function pathProblem(model, from, to) {
  const missing = [from, to].find((name) => !findConstruct(model, name));
  if (missing !== undefined) return t(`Construct "${missing}" no longer exists.`, `Konstruk "${missing}" sudah tidak ada.`);
  if (from === to) return t('A construct cannot point to itself.', 'Konstruk tidak bisa dihubungkan ke dirinya sendiri.');
  if (model.paths.some((p) => p[0] === from && p[1] === to)) return t(`The path ${from} → ${to} already exists.`, `Jalur ${from} → ${to} sudah ada.`);
  if (canReach(model, to, from)) {
    return t(`${to} already affects ${from}. A path back would form a loop, which PLS-SEM does not allow.`,
      `${to} sudah memengaruhi ${from}. Jalur balik akan membentuk loop, yang tidak didukung PLS-SEM.`);
  }
  return null;
}

export function addPath(model, from, to) {
  const problem = pathProblem(model, from, to);
  if (problem) throw new Error(problem);
  return { ...model, paths: [...model.paths, [from, to]] };
}

/** Memindahkan indikator ke konstruk; indikator dilepas dari pemilik lamanya. */
export function assignIndicators(model, name, indicators) {
  const moving = new Set(indicators);
  return {
    ...model,
    constructs: model.constructs.map((c) => {
      const kept = c.indicators.filter((i) => !moving.has(i));
      return { ...c, indicators: c.name === name ? [...kept, ...indicators] : kept };
    }),
  };
}

export const releaseIndicator = (model, indicator) => assignIndicators(model, null, [indicator]);

/** Membuang indikator yang tidak ada di data baru. */
export const keepIndicators = (model, available) => ({
  ...model, constructs: model.constructs.map((c) => ({ ...c, indicators: c.indicators.filter((i) => available.has(i)) })),
});

/** Memeriksa bentuk proyek dari berkas. Mengembalikan model bersih atau null. */
export function validModel(model, data) {
  const text = (v) => typeof v === 'string' && v.length > 0;
  if (!Array.isArray(model?.constructs) || !Array.isArray(model.paths)) return null;
  const sound = model.constructs.every((c) => text(c?.name) && ['reflective', 'formative'].includes(c.mode)
    && Array.isArray(c.indicators) && c.indicators.every((i) => text(i) && Object.hasOwn(data, i)));
  if (!sound || new Set(model.constructs.map((c) => c.name)).size !== model.constructs.length) return null;
  const items = model.constructs.flatMap((c) => c.indicators);
  if (new Set(items).size !== items.length) return null;
  let clean = {
    constructs: model.constructs.map(({ name, mode, indicators, x, y }) =>
      ({ name, mode, indicators, x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 })),
    paths: [],
  };
  for (const path of model.paths) {
    const known = Array.isArray(path) && path.length === 2 && path.every((n) => findConstruct(clean, n));
    if (!known || pathProblem(clean, ...path)) return null;
    clean = addPath(clean, ...path);
  }
  return clean;
}

export const removePath = (model, from, to) =>
  ({ ...model, paths: model.paths.filter((p) => !(p[0] === from && p[1] === to)) });

/** Kelompok butir bernama KUA1, KUA2, ...; kunci peta adalah awalannya. */
export function prefixGroups(indicators) {
  const groups = new Map();
  for (const indicator of indicators) {
    const prefix = /^(.*?\D)[\s_.-]*\d+$/.exec(indicator)?.[1].replace(/[\s_.-]+$/, '');
    if (prefix) groups.set(prefix, [...(groups.get(prefix) ?? []), indicator]);
  }
  return new Map([...groups].filter(([, items]) => items.length > 1));
}

export function constructsFromPrefixes(model, indicators) {
  return [...prefixGroups(indicators)].reduce((next, [prefix, items]) => addConstruct(next, items, { x: 0, y: 0 }, prefix), model);
}

/** Yang belum lengkap: { message, construct, kind }, atau null bila siap dihitung. */
export function problem(model) {
  if (model.constructs.length < 2) {
    const message = model.constructs.length
      ? t('Create one more construct from the unused indicators.', 'Buat satu konstruk lagi dari indikator yang belum dipakai.')
      : t('Tick the indicators that measure the same concept, then create a construct.', 'Centang indikator yang mengukur konsep yang sama, lalu buat konstruk.');
    return { kind: 'few', message };
  }
  const empty = model.constructs.find((c) => !c.indicators.length);
  if (empty) return { kind: 'empty', construct: empty.name, message: t(`"${empty.name}" has no indicators. Drag indicators onto it.`, `"${empty.name}" belum punya indikator. Drag indikator ke sana.`) };
  const isolated = model.constructs.find((c) => !model.paths.some((p) => p.includes(c.name)));
  if (isolated) return { kind: 'isolated', construct: isolated.name, message: t(`Connect "${isolated.name}" to another construct.`, `Hubungkan "${isolated.name}" dengan konstruk lain.`) };
  return null;
}

/** Bagian model yang memengaruhi hasil; letak di kanvas tidak termasuk. */
export const structure = (model) => ({
  constructs: model.constructs.map(({ name, mode, indicators }) => ({ name, mode, indicators })),
  paths: model.paths,
});

export function reversePath(model, from, to) {
  return addPath(removePath(model, from, to), to, from);
}
