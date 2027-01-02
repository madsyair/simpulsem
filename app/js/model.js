// Operasi pada model. Semua fungsi murni: menerima model, mengembalikan model baru.

import { t } from './language.js';

// Konstruk punya `indicators`, atau `components` bila higher-order construct.
// Konstruk formatif boleh punya `global`: kolom pertanyaan keseluruhan (F-23).
// Interaksi ditulis [prediktor, moderator, tujuan]; prediktor = moderator
// berarti quadratic effect.
export const emptyModel = () => ({ constructs: [], paths: [], interactions: [] });

export const isHigher = (construct) => Array.isArray(construct?.components);
export const isComponent = (model, name) => model.constructs.some((c) => c.components?.includes(name));
/** Konstruk yang boleh punya jalur: semua kecuali komponen higher-order construct. */
export const mainConstructs = (model) => model.constructs.filter((c) => !isComponent(model, c.name));

export const findConstruct = (model, name) => model.constructs.find((c) => c.name === name);

export const usedIndicators = (model) => new Set(model.constructs.flatMap((c) => c.indicators));
/** Semua kolom yang dipakai model: indikator dan pertanyaan global. */
export const usedColumns = (model) => new Set([...usedIndicators(model), ...model.constructs.flatMap((c) => c.global ?? [])]);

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
  const renamed = updateConstruct(model, name, { name: clean });
  return {
    ...renamed,
    constructs: renamed.constructs.map((c) => (isHigher(c) ? { ...c, components: c.components.map(swap) } : c)),
    paths: model.paths.map((p) => p.map(swap)), interactions: model.interactions.map((i) => i.map(swap)),
  };
}

/** Nama baru dipakai juga di model pembanding, kecuali nama itu sudah dipakai konstruk lain di sana. */
export function renameInRivals(rivals, name, newName) {
  return rivals.map((rival) => (findConstruct(rival.model, name) && !findConstruct(rival.model, newName.trim())
    ? { ...rival, model: renameConstruct(rival.model, name, newName) } : rival));
}

/** Interaksi yang ada sebelum suatu perubahan dan hilang sesudahnya, sebagai teks. */
export function lostInteractions(before, model) {
  const kept = new Set(model.interactions.map(interactionKey));
  return before.filter((i) => !kept.has(interactionKey(i))).map((i) => `${i[0] === i[1] ? `${i[0]}²` : factors(i).join(' × ')} → ${i[2]}`);
}

export function removeConstruct(model, name) {
  return {
    ...model,
    constructs: model.constructs.filter((c) => c.name !== name).map((c) => (isHigher(c) ? { ...c, components: c.components.filter((n) => n !== name) } : c)),
    paths: model.paths.filter((p) => !p.includes(name)), interactions: model.interactions.filter((i) => !i.includes(name)),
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
  const component = [from, to].find((name) => isComponent(model, name));
  if (component !== undefined) return t(`"${component}" is a component. Draw the path to its higher-order construct instead.`, `"${component}" adalah komponen. Tarik jalurnya ke higher-order construct-nya.`);
  if (from === to) return t('A construct cannot point to itself.', 'Konstruk tidak bisa dihubungkan ke dirinya sendiri.');
  if (model.paths.some((p) => p[0] === from && p[1] === to)) return t(`The path ${from} → ${to} already exists.`, `Jalur ${from} → ${to} sudah ada.`);
  if (canReach(model, to, from)) {
    return t(`There is already a route from ${to} to ${from}. A path back would form a loop, which PLS-SEM does not allow.`,
      `Sudah ada rute dari ${to} ke ${from}. Jalur balik akan membentuk loop, yang tidak didukung PLS-SEM.`);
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

/** Memilih cara pengukuran; pertanyaan global hanya berlaku untuk konstruk formatif. */
export const setMode = (model, name, mode) => updateConstruct(model, name, { mode, ...(mode !== 'formative' && { global: undefined }) });

/** Membuang indikator dan pertanyaan global yang tidak ada di data baru. */
export const keepIndicators = (model, available) => ({
  ...model,
  constructs: model.constructs.map((c) => ({ ...c, indicators: c.indicators.filter((i) => available.has(i)), global: available.has(c.global) ? c.global : undefined })),
});

/** Memeriksa bentuk proyek dari berkas. Mengembalikan model bersih atau null. */
export function validModel(model, data) {
  const text = (v) => typeof v === 'string' && v.length > 0;
  if (!Array.isArray(model?.constructs) || !Array.isArray(model.paths)) return null;
  const names = new Set(model.constructs.map((c) => c?.name));
  const sound = model.constructs.every((c) => text(c?.name) && ['reflective', 'formative'].includes(c.mode)
    && (c.components === undefined || (Array.isArray(c.components) && c.components.every((n) => names.has(n) && n !== c.name)))
    && Array.isArray(c.indicators) && c.indicators.every((i) => text(i) && Object.hasOwn(data, i)));
  if (!sound || new Set(model.constructs.map((c) => c.name)).size !== model.constructs.length) return null;
  const items = model.constructs.flatMap((c) => c.indicators);
  if (new Set(items).size !== items.length) return null;
  if (model.constructs.some((c) => c.global !== undefined && !(c.mode === 'formative' && text(c.global) && Object.hasOwn(data, c.global) && !items.includes(c.global)))) return null;
  const components = model.constructs.flatMap((c) => c.components ?? []);
  if (new Set(components).size !== components.length || model.constructs.some((c) => c.components && components.includes(c.name))) return null;
  let clean = {
    ...emptyModel(),
    constructs: model.constructs.map(({ name, mode, indicators, components: parts, global, x, y }) =>
      ({ name, mode, indicators, ...(parts && { components: parts }), ...(global && { global }), x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 })),
  };
  for (const path of model.paths) {
    const known = Array.isArray(path) && path.length === 2 && path.every((n) => findConstruct(clean, n));
    if (!known || pathProblem(clean, ...path)) return null;
    clean = addPath(clean, ...path);
  }
  if (model.interactions !== undefined && !Array.isArray(model.interactions)) return null;
  for (const interaction of model.interactions ?? []) {
    if (!Array.isArray(interaction) || ![3, 4].includes(interaction.length)) return null;
    const [predictor, moderator, target, second] = interaction;
    if (second === undefined) {
      if (interactionProblem(clean, predictor, moderator, target)) return null;
      clean = addInteraction(clean, predictor, moderator, target);
    } else {
      if (threeWayProblem(clean, predictor, moderator, target, second)) return null;
      clean = addThreeWay(clean, predictor, moderator, target, second);
    }
  }
  return clean;
}

export const removePath = (model, from, to) =>
  ({
    ...model, paths: model.paths.filter((p) => !(p[0] === from && p[1] === to)),
    // Interaksi memerlukan main effect-nya.
    interactions: model.interactions.filter(([x, m, y, z]) => !(y === to && [x, m, z].includes(from))),
  });

// ---- Interaksi ----
export const interactionKey = (interaction) => JSON.stringify(interaction);
export const findInteraction = (model, key) => model.interactions.find((i) => interactionKey(i) === key);
const isThreeWay = (interaction) => interaction.length === 4;
/** Konstruk yang dikalikan, tanpa tujuannya. */
const factors = ([x, m, , z]) => (z === undefined ? [x, m] : [x, m, z]);
const sameFactors = (a, b) => factors(a).sort().join('\r') === factors(b).sort().join('\r');
const samePair = ([a, b], [c, d]) => (a === c && b === d) || (a === d && b === c);

/** Nama istilah, sama dengan interaction_name() di R. */
export function termName(model, [predictor, moderator, target, second]) {
  if (second !== undefined) {
    const known = model.interactions.find((i) => isThreeWay(i) && sameFactors(i, [predictor, moderator, target, second]));
    return factors(known ?? [predictor, moderator, target, second]).join(' × ');
  }
  if (predictor === moderator) return `${predictor}²`;
  const [x, m] = model.interactions.find((i) => !isThreeWay(i) && samePair(i, [predictor, moderator])) ?? [predictor, moderator];
  return `${x} × ${m}`;
}

export function interactionProblem(model, predictor, moderator, target) {
  if (!model.paths.some((p) => p[0] === predictor && p[1] === target)) return t(`Draw the path ${predictor} → ${target} first.`, `Tarik dulu jalur ${predictor} → ${target}.`);
  if (model.interactions.some((i) => !isThreeWay(i) && i[2] === target && samePair(i, [predictor, moderator]))) return t('This interaction already exists.', 'Interaksi ini sudah ada.');
  if (model.paths.some((p) => p[0] === moderator && p[1] === target)) return null;
  return pathProblem(model, moderator, target);
}

/** Konstruk yang dapat menjadi moderator jalur ini; konstruk asalnya sendiri berarti quadratic effect. */
export const moderators = (model, from, to) => mainConstructs(model).map((c) => c.name).filter((name) => name !== to && !interactionProblem(model, from, name, to));

/** Moderator harus punya main effect juga, jadi jalurnya dibuat bila belum ada. */
export function addInteraction(model, predictor, moderator, target) {
  const reason = interactionProblem(model, predictor, moderator, target);
  if (reason) throw new Error(reason);
  const ready = model.paths.some((p) => p[0] === moderator && p[1] === target) ? model : addPath(model, moderator, target);
  return { ...ready, interactions: [...ready.interactions, [predictor, moderator, target]] };
}

/** Alasan interaksi tiga arah ini tidak dapat ditambahkan, atau null. Jalur dan interaksi dua arah yang kurang akan dibuat. */
export function threeWayProblem(model, predictor, moderator, target, second) {
  if (new Set([predictor, moderator, target, second]).size < 4) return t('Choose three different constructs.', 'Pilih tiga konstruk yang berbeda.');
  if (model.interactions.some((i) => isThreeWay(i) && i[2] === target && sameFactors(i, [predictor, moderator, target, second]))) return t('This interaction already exists.', 'Interaksi ini sudah ada.');
  const missing = [predictor, moderator, second].filter((name) => !model.paths.some((p) => p[0] === name && p[1] === target));
  return missing.map((name) => pathProblem(model, name, target)).find(Boolean) ?? null;
}

/** Konstruk yang dapat menjadi moderator kedua bagi interaksi dua arah ini. */
export const secondModerators = (model, [predictor, moderator, target, second]) => (second !== undefined || predictor === moderator ? []
  : mainConstructs(model).map((c) => c.name).filter((name) => !threeWayProblem(model, predictor, moderator, target, name)));

/** Interaksi tiga arah memerlukan semua main effect dan ketiga interaksi dua arahnya. */
export function addThreeWay(model, predictor, moderator, target, second) {
  const reason = threeWayProblem(model, predictor, moderator, target, second);
  if (reason) throw new Error(reason);
  let next = model;
  for (const name of [predictor, moderator, second]) if (!next.paths.some((p) => p[0] === name && p[1] === target)) next = addPath(next, name, target);
  for (const pair of [[predictor, moderator], [predictor, second], [moderator, second]]) {
    if (!next.interactions.some((i) => !isThreeWay(i) && i[2] === target && samePair(i, pair))) next = addInteraction(next, ...pair, target);
  }
  return { ...next, interactions: [...next.interactions, [predictor, moderator, target, second]] };
}

/** Interaksi tiga arah ikut hilang bila salah satu interaksi dua arahnya dihapus. */
export function removeInteraction(model, key) {
  const gone = findInteraction(model, key);
  if (!gone) return model;
  const needs = (i) => isThreeWay(i) && !isThreeWay(gone) && gone[0] !== gone[1] && i[2] === gone[2] && factors(gone).every((name) => factors(i).includes(name));
  return { ...model, interactions: model.interactions.filter((i) => interactionKey(i) !== key && !needs(i)) };
}

/** Objek kanvas untuk satu baris hasil, yaitu jalur atau interaksi. */
export function targetOfEdge(model, from, to) {
  const interaction = model.interactions.find((i) => i[2] === to && termName(model, i) === from);
  return interaction ? { type: 'interaction', name: interactionKey(interaction) } : { type: 'path', from, to };
}

// ---- Higher-order construct ----
/**
 * Menggabungkan konstruk menjadi higher-order construct; jalur dan interaksi
 * komponennya dipindahkan ke sana. `dropped` berisi yang tidak bisa dipindahkan.
 */
export function addHigher(model, components, position, name) {
  if (components.length < 2) throw new Error(t('Tick at least two constructs to combine.', 'Centang paling sedikit dua konstruk untuk digabung.'));
  const higher = { name: uniqueName(model, name), mode: 'reflective', indicators: [], components: [...components], ...position };
  const swap = (n) => (components.includes(n) ? higher.name : n);
  let next = { ...model, constructs: [...model.constructs, higher], paths: [], interactions: [] };
  const dropped = [];
  for (const path of model.paths) {
    const [from, to] = path.map(swap);
    if (next.paths.some((p) => p[0] === from && p[1] === to)) continue; // jalur sama dari komponen lain
    if (pathProblem(next, from, to)) dropped.push(path.join(' → ')); else next = addPath(next, from, to);
  }
  // Interaksi dua arah dahulu, karena interaksi tiga arah memerlukannya.
  for (const interaction of [...model.interactions].sort((a, b) => a.length - b.length)) {
    const [x, m, y, z] = interaction.map(swap);
    if (z !== undefined) {
      const pairsKept = [[x, m], [x, z], [m, z]].every((pair) => next.interactions.some((i) => !isThreeWay(i) && i[2] === y && samePair(i, pair)));
      if (!pairsKept || threeWayProblem(next, x, m, y, z)) dropped.push(`${termName(model, interaction)} → ${interaction[2]}`); else next = addThreeWay(next, x, m, y, z);
      continue;
    }
    if (next.interactions.some((i) => i[2] === y && samePair(i, [x, m]))) continue;
    const merged = x === m && interaction[0] !== interaction[1]; // hasil kali dua komponen bukan quadratic effect
    if (merged || interactionProblem(next, x, m, y)) dropped.push(`${termName(model, interaction)} → ${interaction[2]}`); else next = addInteraction(next, x, m, y);
  }
  return { model: next, dropped };
}

export const releaseComponent = (model, higher, component) =>
  updateConstruct(model, higher, { components: findConstruct(model, higher).components.filter((n) => n !== component) });

/** Kelompok butir bernama KUA1, KUA2, ..., termasuk hasil balik skor KUA3_r; kunci peta adalah awalannya. */
export function prefixGroups(indicators) {
  const groups = new Map();
  for (const indicator of indicators) {
    const prefix = /^(.*?\D)[\s_.-]*\d+(_r\d*)?$/.exec(indicator)?.[1].replace(/[\s_.-]+$/, '');
    if (prefix) groups.set(prefix, [...(groups.get(prefix) ?? []), indicator]);
  }
  return new Map([...groups].filter(([, items]) => items.length > 1));
}

export function constructsFromPrefixes(model, indicators) {
  return [...prefixGroups(indicators)].reduce((next, [prefix, items]) => addConstruct(next, items, { x: 0, y: 0 }, prefix), model);
}

/** Yang belum lengkap: { message, construct, kind }, atau null bila siap dihitung. */
export function problem(model, method) {
  if (model.constructs.length < 2) {
    const message = model.constructs.length
      ? t('Create one more construct from the unused indicators.', 'Buat satu konstruk lagi dari indikator yang belum dipakai.')
      : t('Tick the indicators that measure the same concept, then create a construct.', 'Centang indikator yang mengukur konsep yang sama, lalu buat konstruk.');
    return { kind: 'few', message };
  }
  const thin = model.constructs.find((c) => isHigher(c) && c.components.length < 2);
  if (thin) return { kind: 'thin', construct: thin.name, message: t(`"${thin.name}" needs at least two components. Remove it or combine again.`, `"${thin.name}" memerlukan paling sedikit dua komponen. Hapus atau gabungkan lagi.`) };
  const items = new Set(model.constructs.flatMap((c) => c.indicators));
  const clash = model.constructs.find((c) => isComponent(model, c.name) && items.has(c.name));
  if (clash) return { kind: 'clash', construct: clash.name, message: t(`Rename the component "${clash.name}". An indicator has the same name.`, `Ganti nama komponen "${clash.name}". Ada indikator dengan nama yang sama.`) };
  const empty = model.constructs.find((c) => !isHigher(c) && !c.indicators.length);
  if (empty) return { kind: 'empty', construct: empty.name, message: t(`"${empty.name}" has no indicators. Drag indicators onto it.`, `"${empty.name}" belum punya indikator. Drag indikator ke sana.`) };
  if (mainConstructs(model).length < 2) return { kind: 'few', message: t('A higher-order construct must be connected to another construct. Create one more.', 'Higher-order construct harus terhubung ke konstruk lain. Buat satu konstruk lagi.') };
  const isolated = mainConstructs(model).find((c) => !model.paths.some((p) => p.includes(c.name)));
  if (isolated) return { kind: 'isolated', construct: isolated.name, message: t(`Connect "${isolated.name}" to another construct.`, `Hubungkan "${isolated.name}" dengan konstruk lain.`) };
  return method?.problem(model) ?? null;
}

/** Bagian model yang memengaruhi hasil; letak di kanvas tidak termasuk. */
export const structure = (model) => ({
  constructs: model.constructs.map(({ name, mode, indicators, components, global }) => ({ name, mode, indicators, components, global })),
  paths: model.paths, interactions: model.interactions,
});

export function reversePath(model, from, to) {
  return addPath(removePath(model, from, to), to, from);
}
