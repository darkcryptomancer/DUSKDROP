// Habillage des bâtiments avec les packs Quaternius (Ultimate Buildings,
// Buildings Pack, Farm Buildings) + mobilier intérieur (Ultimate Home Interior).
// Les bâtiments restent visitables : la coque texturée remplace l'aspect
// extérieur, les ouvertures de portes sont découpées dans la coque et les
// intérieurs/colliders/navigation existants sont conservés.
import * as THREE from 'three';
import { TacticalMap } from './TacticalMap.js';
import { ENV_BUILDING_METRICS } from '../../core/env-building-metrics.js';

const URBAN_BASES = [
  '1story', '1story_sign', '2story', '2story_2', '2story_balcony', '2story_center',
  '2story_columns', '2story_double', '2story_sign', '2story_slim', '2story_stairs',
  '2story_wide', '2story_wide_2doors', '3story_balcony', '3story_slim', '3story_small',
  '4story', '4story_center', '4story_wide_2doors', '4story_wide_2doors_roof', '6story_stack',
];
const RURAL_BASES = [
  '1story', '1story_gableroof', '1story_roundroof', '1story_sign', '2story',
  '2story_2', '2story_balcony', '2story_center', '2story_columns', '2story_double',
  '2story_gableroof', '2story_roundroof', '2story_sidehouse', '2story_sign', '2story_slim',
  '2story_stairs', '2story_wide', '2story_wide_2doors', '3story_balcony', '3story_slim',
  '3story_small', '4story_center',
];
const ALPINE_BASES = [
  '1story_gableroof', '1story_roundroof', '1story', '2story_gableroof', '2story_roundroof',
  '2story_sidehouse', '2story', '2story_2', '2story_balcony', '2story_center', '2story_sign',
  '2story_slim', '2story_double', '3story_slim', '3story_small', '3story_balcony',
];
const MODERN_BASES = [
  '2story_center', '2story_columns', '2story_double', '2story_slim', '2story_sidehouse',
  '2story_wide', '2story_wide_2doors', '3story_balcony', '3story_slim', '3story_small',
  '4story', '4story_center', '4story_wide_2doors', '4story_wide_2doors_roof', '6story_stack',
];
const TROPICAL_BASES = [
  '1story', '1story_roundroof', '1story_gableroof', '1story_sign', '2story', '2story_2',
  '2story_roundroof', '2story_balcony', '2story_sign', '2story_slim', '2story_center',
  '2story_sidehouse', '3story_small', '3story_slim',
];
const FARM_BASES = ['env_farm_barn', 'env_farm_big_barn', 'env_farm_small_barn', 'env_farm_silo_house'];

const FURNITURE_GROUPS = [
  { kind: 'couch', keys: ['env_int_couch_large1', 'env_int_couch_large2'], len: 2.25, wall: true, minArea: 28 },
  { kind: 'couch', keys: ['env_int_couch_medium1', 'env_int_couch_small1'], len: 1.6, wall: true, minArea: 20 },
  { kind: 'table', keys: ['env_int_table_roundlarge'], h: 0.78 },
  { kind: 'table', keys: ['env_int_table_roundsmall', 'env_int_table_roundsmall2'], h: 0.56 },
  { kind: 'chair', keys: ['env_int_chair_1', 'env_int_chair_2', 'env_int_chair_3', 'env_int_chair_4', 'env_int_stool'], h: 0.9 },
  { kind: 'shelf', keys: ['env_int_bookshelf', 'env_int_shelf_large', 'env_int_shelf_1', 'env_int_shelf_2'], h: 1.9, wall: true },
  { kind: 'kitchen', keys: ['env_int_kitchen_cabinet1', 'env_int_kitchen_cabinet2'], h: 1.75, wall: true, minArea: 26 },
  { kind: 'kitchen', keys: ['env_int_kitchen_fridge'], h: 1.9, wall: true, minArea: 24 },
  { kind: 'kitchen', keys: ['env_int_kitchen_oven', 'env_int_kitchen_sink'], h: 0.92, wall: true, minArea: 24 },
  { kind: 'bed', keys: ['env_int_bed_single', 'env_int_bed_bunk', 'env_int_bed_king'], len: 2.05, wall: true, minArea: 26 },
  { kind: 'nightstand', keys: ['env_int_nightstand_1'], h: 0.62, wall: true, minArea: 24 },
  { kind: 'bath', keys: ['env_int_bathroom_sink', 'env_int_bathroom_toilet'], h: 0.85, wall: true, minArea: 28 },
  { kind: 'bath', keys: ['env_int_bathroom_bathtub'], len: 1.7, wall: true, minArea: 34 },
  { kind: 'bath', keys: ['env_int_bathroom_washingmachine'], h: 0.92, wall: true, minArea: 34 },
  { kind: 'plant', keys: ['env_int_houseplant_1', 'env_int_houseplant_2', 'env_int_houseplant_3', 'env_int_houseplant_5'], h: 1.15, decor: true },
  { kind: 'light', keys: ['env_int_light_floor1'], h: 1.55, wall: true, decor: true, minArea: 24 },
  { kind: 'trash', keys: ['env_int_trashcan_cylindric'], h: 0.8, wall: true, minArea: 24 },
  { kind: 'carpet', keys: ['env_int_carpet_round', 'env_int_carpet_1', 'env_int_carpet_2'], len: 2.3, flat: true, decor: true, minArea: 30 },
];

function hashCoords(a, b, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0);
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

TacticalMap.prototype._envKitInfo = function () {
  if (this._envKitCache) return this._envKitCache;
  const bases = new Map();
  const classics = [];
  const farms = [];
  const parts = {};
  for (const key of Object.keys(this.models || {})) {
    let m = /^env_bld_(.+?)__([a-z])$/.exec(key);
    if (m) {
      const list = bases.get(m[1]) || [];
      list.push({ key, tag: m[2] });
      bases.set(m[1], list);
      continue;
    }
    if (key.startsWith('env_classic_')) classics.push(key);
    else if (key.startsWith('env_farm_')) farms.push(key);
    else if (key.startsWith('env_part_')) parts[key] = true;
  }
  this._envKitCache = { bases, classics, farms, parts };
  return this._envKitCache;
};

TacticalMap.prototype._envMetric = function (key) {
  this._envMetrics ||= new Map();
  if (this._envMetrics.has(key)) return this._envMetrics.get(key);
  const src = this.models?.[key];
  if (!src) {
    this._envMetrics.set(key, null);
    return null;
  }
  const m = ENV_BUILDING_METRICS[key];
  if (m) {
    const [x0, x1, z0, z1, y0, y1] = m;
    const metric = {
      size: new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0),
      center: new THREE.Vector3((x0 + x1) / 2, y0, (z0 + z1) / 2),
      minY: y0, maxY: y1, x0, x1, z0, z1,
    };
    this._envMetrics.set(key, metric);
    return metric;
  }
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  if (box.isEmpty()) {
    this._envMetrics.set(key, null);
    return null;
  }
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const metric = {
    size, center, minY: box.min.y, maxY: box.max.y,
    x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z,
  };
  this._envMetrics.set(key, metric);
  return metric;
};

TacticalMap.prototype._envPickTag = function (base, mapId, seed) {
  const info = this._envKitInfo();
  const list = info.bases.get(base);
  if (!list || !list.length) return null;
  const pref = mapId === 'metropole' ? ['b', 'd', 'a', 'c']
    : mapId === 'neige' ? ['a', 'd', 'b', 'c']
    : mapId === 'atoll' ? ['a', 'c', 'b', 'd']
    : ['a', 'c', 'b', 'd'];
  const tags = new Set(list.map((e) => e.tag));
  const ordered = [];
  for (const t of pref) if (tags.has(t)) ordered.push(t);
  for (const t of tags) if (!ordered.includes(t)) ordered.push(t);
  // Évite les palettes trop sombres (noir/bleu nuit) hors métropole : on
  // privilégie les variantes claires/colorées a/c quand elles existent.
  const bright = ordered.filter((t) => t === 'a' || t === 'c');
  const pool = mapId === 'metropole' ? ordered : (bright.length ? bright : ordered);
  let tag = pool[0];
  if (pool.length > 1 && (seed % 10) >= 7) tag = pool[1];
  return list.find((e) => e.tag === tag)?.key || list[0].key;
};

TacticalMap.prototype._envSableRegion = function (cx, cz) {
  if (cz < -118) return 'beach';
  if (cx > 90 && cz > -125 && cz < 130) return 'airport';
  if (cz > 150) return 'hills';
  if (Math.abs(cx) > 200) return 'outer';
  if (cx < -130 && cz < 40) return 'outskirts';
  return 'city';
};

TacticalMap.prototype._pickEnvShellKey = function (cx, cz, w, d, topY, opts = {}) {
  const info = this._envKitInfo();
  if (!info.bases.size && !info.classics.length && !info.farms.length) return null;
  const mapId = this.mapId || 'sable';
  const seed = hashCoords(cx * 7, cz * 13, (w * 31 + d * 17 + topY * 5) | 0);
  const totalH = topY - (opts.baseY || 0);
  const area = w * d;
  const longSide = Math.max(w, d);
  const tag = opts.tag || '';

  // Bâtiments civiques et commerces emblématiques : pack Buildings (texturé)
  const classicPick = (name) => info.classics.find((k) => k.includes('classic_' + name));
  if (tag === 'bank' && classicPick('bank')) return classicPick('bank');
  if (tag === 'police' && info.bases.has('2story_center')) return this._envPickTag('2story_center', mapId, seed);
  if (tag === 'barracks' && info.bases.has('2story_columns')) return this._envPickTag('2story_columns', mapId, seed);
  if ((tag === 'shop' || tag === 'cafe') && classicPick('shop') && !this.arena) return classicPick('shop');

  const region = mapId === 'sable' ? this._envSableRegion(cx, cz) : mapId;
  let candidates = [];
  let allowFarm = false;
  let allowGable = false;

  if (opts.tag === 'arena_block' || opts.tag === 'arena_site') {
    const small = ['1story', '1story_roundroof', '1story_sign', '2story', '2story_2', '2story_slim', '2story_sign', '2story_balcony', '2story_center'];
    candidates = small.filter((b) => info.bases.has(b));
    if (!candidates.length) candidates = [...info.bases.keys()];
  } else if (region === 'alpine' || region === 'neige') {
    candidates = ALPINE_BASES.filter((b) => info.bases.has(b));
    allowFarm = true;
    allowGable = true;
    if (tag === 'refuge') candidates = ['2story_gableroof', '1story_gableroof', '2story_sidehouse', '1story_roundroof'].filter((b) => info.bases.has(b));
  } else if (region === 'modern' || region === 'metropole') {
    candidates = MODERN_BASES.filter((b) => info.bases.has(b));
    if (tag === 'bank' && classicPick('bank')) return classicPick('bank');
  } else if (region === 'tropical' || region === 'atoll') {
    candidates = TROPICAL_BASES.filter((b) => info.bases.has(b));
    allowFarm = true;
    allowGable = true;
  } else if (region === 'beach') {
    candidates = ['1story_sign', '1story_roundroof', '1story_gableroof', '1story', '2story_roundroof', '2story_sign'].filter((b) => info.bases.has(b));
    allowFarm = area < 60;
    allowGable = true;
  } else if (region === 'airport') {
    candidates = ['2story_wide', '2story_wide_2doors', '2story_sidehouse', '2story_stairs', '4story_wide_2doors'].filter((b) => info.bases.has(b));
  } else if (region === 'hills' || region === 'outer' || region === 'outskirts') {
    candidates = ['1story_gableroof', '1story_roundroof', '1story', '2story_gableroof', '2story_roundroof', '2story_sidehouse', '2story'].filter((b) => info.bases.has(b));
    allowFarm = true;
    allowGable = true;
  } else {
    // Ville de Sable II
    candidates = URBAN_BASES.filter((b) => info.bases.has(b));
    if (totalH > 7.2) {
      candidates = candidates.concat(['3story_balcony', '3story_small', '4story_center', '2story_double'].filter((b) => info.bases.has(b)));
    }
  }
  if (!candidates.length) candidates = [...info.bases.keys()];

  // Bâtiments ruraux : ferme Quaternius pour une partie des petites structures
  // (uniquement en coque complète : leurs pignons ne se prêtent pas aux façades tuilées)
  if (!opts.facadeRatio && allowFarm && info.farms.length && (area < 220 || region === 'beach' || region === 'outer' || region === 'outskirts') && tag !== 'arena_block') {
    const farmChoices = FARM_BASES.filter((k) => info.farms.includes(k));
    const farmDiv = (region === 'beach' || region === 'hills' || region === 'outer' || region === 'outskirts') ? 2 : 3;
    if (farmChoices.length && (seed % farmDiv) === 0) {
      return farmChoices[seed % farmChoices.length];
    }
  }

  const facadeMode = !!opts.facadeRatio;
  const panelHeight = opts.facadeHeight || totalH;
  const targetStories = facadeMode
    ? Math.max(1, Math.min(4, Math.round(panelHeight / 2.9)))
    : Math.max(1, Math.min(4, Math.round(totalH / 2.7)));
  const buildingRatio = facadeMode ? opts.facadeRatio : Math.max(w / d, d / w);
  let best = null;
  let bestScore = Infinity;
  const FACADE_SKIP = new Set(['2story_sidehouse', '2story_wide_2doors', '4story_wide_2doors', '4story_wide_2doors_roof']);
  for (const base of candidates) {
    if (!info.bases.has(base)) continue;
    const isGable = /gable|roundroof/.test(base);
    if (isGable && !allowGable) continue;
    if (!facadeMode && base.includes('wide') && longSide < 10) continue;
    if (facadeMode && (/gable|roundroof/.test(base) || FACADE_SKIP.has(base))) continue;
    const variantKey = info.bases.get(base)[0].key;
    const met = this._envMetric(variantKey);
    if (!met) continue;
    const sx = Math.max(0.01, met.size.x), sy = Math.max(0.01, met.size.y), sz = Math.max(0.01, met.size.z);
    const modelRatio = facadeMode ? (sx / sy) : Math.max(sx / sz, sz / sx);
    const storyMatch = /^(\d)story/.exec(base);
    const stories = storyMatch ? parseInt(storyMatch[1], 10) : 1;
    let score = Math.abs(Math.log(modelRatio / buildingRatio)) + Math.abs(stories - targetStories) * 0.42;
    if (base === '6story_stack' && targetStories < 3) score += 0.8;
    if (!facadeMode && base.includes('slim') && longSide > 16) score += 0.4;
    if (facadeMode && base.includes('slim') && buildingRatio > 1.15) score += 0.35;
    // Jitter déterministe pour varier les modèles entre bâtiments voisins
    score += ((hashCoords(seed, base.length * 97 + base.charCodeAt(0)) % 1000) / 1000) * 0.35;
    if (score < bestScore) {
      bestScore = score;
      best = base;
    }
  }
  if (!best) return this._envPickTag(candidates[0], mapId, seed);
  return this._envPickTag(best, mapId, seed);
};

TacticalMap.prototype._envKeepTrianglesByVerts = function (mesh, keepFn) {
  const geo = mesh.geometry;
  if (!geo) return;
  const pos = geo.attributes.position;
  if (!pos) return;
  const index = geo.index;
  const triCount = Math.floor(index ? index.count / 3 : pos.count / 3);
  if (!triCount) return;
  const m = mesh.matrixWorld;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const kept = [];
  let removed = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0).applyMatrix4(m);
    b.fromBufferAttribute(pos, i1).applyMatrix4(m);
    c.fromBufferAttribute(pos, i2).applyMatrix4(m);
    if (keepFn(a, b, c)) { kept.push(i0, i1, i2); continue; }
    removed++;
  }
  if (!removed) return;
  const newGeo = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) newGeo.setAttribute(name, geo.attributes[name]);
  newGeo.setIndex(kept);
  newGeo.groups = geo.groups || [];
  newGeo.boundingBox = null;
  newGeo.boundingSphere = null;
  mesh.geometry = newGeo;
};

function envLerpVert(a, b, t) {
  const p = a.p.clone().lerp(b.p, t);
  const n = a.n ? a.n.clone().lerp(b.n, t) : null;
  if (n) n.normalize();
  const uv = a.uv ? [a.uv[0] + (b.uv[0] - a.uv[0]) * t, a.uv[1] + (b.uv[1] - a.uv[1]) * t] : null;
  return { p, n, uv };
}

function envClipPoly(poly, coord, value, keepLo) {
  const n = poly.length;
  if (!n) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const da = coord(a) - value, db = coord(b) - value;
    if (keepLo ? da <= 0 : da >= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      out.push(envLerpVert(a, b, da / (da - db)));
    }
  }
  return out;
}

TacticalMap.prototype._envClipMeshGeometry = function (mesh, holes, uAxis) {
  const geo = mesh.geometry;
  if (!geo) return null;
  const pos = geo.attributes.position;
  if (!pos) return null;
  const nor = geo.attributes.normal || null;
  const uvA = geo.attributes.uv || null;
  const index = geo.index;
  const triCount = Math.floor(index ? index.count / 3 : pos.count / 3);
  if (!triCount) return null;
  const m = mesh.matrixWorld;
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const outPos = [], outNor = [], outUv = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const na = new THREE.Vector3(), nb = new THREE.Vector3(), nc = new THREE.Vector3();
  const uCoord = uAxis === 0 ? (v) => v.p.x : (v) => v.p.z;
  const yCoord = (v) => v.p.y;
  let v0 = null, v1 = null, v2 = null;
  const readVert = (idx, pOut, nOut) => {
    pOut.fromBufferAttribute(pos, idx).applyMatrix4(m);
    if (nor) nOut.fromBufferAttribute(nor, idx).applyMatrix3(nm).normalize();
    return {
      p: pOut.clone(),
      n: nor ? nOut.clone() : null,
      uv: uvA ? [uvA.getX(idx), uvA.getY(idx)] : null,
    };
  };
  const pushTri = (p0, p1, p2) => {
    outPos.push(p0.p.x, p0.p.y, p0.p.z, p1.p.x, p1.p.y, p1.p.z, p2.p.x, p2.p.y, p2.p.z);
    const n0 = p0.n || null, n1 = p1.n || null, n2 = p2.n || null;
    if (n0) outNor.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z);
    else outNor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    if (uvA) outUv.push(p0.uv[0], p0.uv[1], p1.uv[0], p1.uv[1], p2.uv[0], p2.uv[1]);
  };
  const triArea = (p0, p1, p2) => {
    const ux = p1.p.x - p0.p.x, uy = p1.p.y - p0.p.y, uz = p1.p.z - p0.p.z;
    const vx = p2.p.x - p0.p.x, vy = p2.p.y - p0.p.y, vz = p2.p.z - p0.p.z;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    return cx * cx + cy * cy + cz * cz;
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    v0 = readVert(i0, a, na);
    v1 = readVert(i1, b, nb);
    v2 = readVert(i2, c, nc);
    if (!nor) {
      // Normale de face si absente
      const e1 = new THREE.Vector3().subVectors(v1.p, v0.p);
      const e2 = new THREE.Vector3().subVectors(v2.p, v0.p);
      const fn = new THREE.Vector3().crossVectors(e1, e2).normalize();
      v0.n = fn; v1.n = fn.clone(); v2.n = fn.clone();
    }
    if (!holes.length) { pushTri(v0, v1, v2); continue; }
    const minU = Math.min(uCoord(v0), uCoord(v1), uCoord(v2));
    const maxU = Math.max(uCoord(v0), uCoord(v1), uCoord(v2));
    const minY = Math.min(v0.p.y, v1.p.y, v2.p.y);
    const maxY = Math.max(v0.p.y, v1.p.y, v2.p.y);
    let affected = false;
    for (const h of holes) {
      if (maxU > h.u0 && minU < h.u1 && maxY > h.y0 && minY < h.y1) { affected = true; break; }
    }
    if (!affected) { pushTri(v0, v1, v2); continue; }
    let pieces = [[v0, v1, v2]];
    for (const h of holes) {
      const next = [];
      for (const poly of pieces) {
        let puMin = Infinity, puMax = -Infinity, pyMin = Infinity, pyMax = -Infinity;
        for (const v of poly) {
          const uu = uCoord(v); puMin = Math.min(puMin, uu); puMax = Math.max(puMax, uu);
          pyMin = Math.min(pyMin, v.p.y); pyMax = Math.max(pyMax, v.p.y);
        }
        if (puMax <= h.u0 || puMin >= h.u1 || pyMax <= h.y0 || pyMin >= h.y1) { next.push(poly); continue; }
        const left = envClipPoly(poly, uCoord, h.u0, true);
        const r1 = envClipPoly(poly, uCoord, h.u0, false);
        const mid = envClipPoly(r1, uCoord, h.u1, true);
        const right = envClipPoly(r1, uCoord, h.u1, false);
        const belowY0 = envClipPoly(mid, yCoord, h.y0, true);
        const aboveY0 = envClipPoly(mid, yCoord, h.y0, false);
        const aboveY1 = envClipPoly(aboveY0, yCoord, h.y1, false);
        // left/right : hors de la colonne ; belowY0/aboveY1 : hors de la hauteur
        for (const pc of [left, right, belowY0, aboveY1]) if (pc && pc.length >= 3) next.push(pc);
      }
      pieces = next;
      if (!pieces.length) break;
    }
    for (const poly of pieces) {
      for (let k = 1; k + 1 < poly.length; k++) {
        if (triArea(poly[0], poly[k], poly[k + 1]) > 1e-10) pushTri(poly[0], poly[k], poly[k + 1]);
      }
    }
  }
  if (!outPos.length) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(outNor, 3));
  if (uvA) out.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  return out;
};

TacticalMap.prototype._addEnvBuildingShell = function (cx, cz, w, d, topY, openings = {}, opts = {}) {
  if (opts.noKitShell) return null;
  const baseY = opts.baseY || 0;
  const mapId = this.mapId || 'sable';
  const panelH = Math.max(2.2, topY - baseY + 0.42); // couvre aussi l'acrotère
  const kit = this._envKitInfo();
  if (!kit.bases.size && !kit.classics.length && !kit.farms.length) return null;

  let key = opts.kitKey;
  if (!key) {
    // Largeur de tuile idéale pour les façades (ratio largeur/hauteur proche du modèle)
    const probeSpan = (w + 0.64 + d + 0.64) / 2;
    const probes = Math.max(1, Math.min(4, Math.round(probeSpan / Math.max(1.2, panelH * 1.15))));
    const probeW = Math.max(4, sideSpanForRatio(w, d, probes));
    key = this._pickEnvShellKey(cx, cz, probeW, probeW, topY, {
      ...opts, baseY, facadeRatio: probeW / panelH, facadeHeight: panelH,
    });
  }
  const template = key ? this.models?.[key] : null;
  const met = key ? this._envMetric(key) : null;
  if (!template || !met) return null;

  const holes = [];
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  // Toutes les ouvertures réelles (portes ET fenêtres franchissables) sont
  // découpées dans les façades : traverser une fenêtre ne fait plus passer
  // à travers une texture opaque de façade. Les bâtiments à étages passent
  // leurs ouvertures par niveau (opts.openingsByFloor) pour découper aussi
  // les fenêtres des étages supérieurs.
  const openingGroups = opts.openingsByFloor || [{ openings, baseY }];
  for (const grp of openingGroups) {
    const floorY = grp.baseY || 0;
    for (const side of ['s', 'n', 'w', 'e']) {
      for (const o of grp.openings?.[side] || []) {
        const bottom = (o.bottom ?? 0) <= 0.05 ? floorY - 1.5 : floorY + (o.bottom ?? 0) + 0.015;
        const top = floorY + Math.max(0.8, (o.top ?? 2.35) - 0.02);
        const halfW = Math.max(0.35, (o.width || 1.8) / 2 - 0.015);
        holes.push({
          side,
          u0: o.at - halfW, u1: o.at + halfW, y0: bottom, y1: top,
        });
      }
    }
  }

  // Tranche de façade dans le repère du modèle (plan de façade à z = zFront)
  const zFront = met.z1;
  const bx0 = met.x0 - 0.035, bx1 = met.x1 + 0.035;
  const bz0 = zFront - 0.30, bz1 = zFront + 0.28;
  const by0 = met.minY - 0.05, by1 = met.maxY + 0.05;
  // Pas de coupe en X : on garde toute la largeur de la façade (les murs
  // latéraux sont éliminés par la tranche en Z), ce qui supprime les jours
  // entre tuiles sur les grands bâtiments.
  const keepSlice = (a, b, c) => [a, b, c].every((p) =>
    p.z >= bz0 && p.z <= bz1 && p.y >= by0 && p.y <= by1);

  const wrappers = [];
  const spanX = w + 0.64, spanZ = d + 0.64;
  const tilesFor = (span) => Math.max(1, Math.min(4, Math.round(span / Math.max(1.2, panelH * 1.15))));
  const sides = [
    { side: 'n', span: spanX, count: tilesFor(spanX), alongX: true, sign: 1 },
    { side: 's', span: spanX, count: tilesFor(spanX), alongX: true, sign: -1 },
    { side: 'e', span: spanZ, count: tilesFor(spanZ), alongX: false, sign: 1 },
    { side: 'w', span: spanZ, count: tilesFor(spanZ), alongX: false, sign: -1 },
  ];
  for (const side of sides) {
    const n = side.count;
    const tileW = side.span / n;
    // Leger recouvrement (4.5 %) entre tuiles pour masquer les joints de façade
    const sx = (tileW * 1.045) / Math.max(0.01, met.size.x);
    const sy = panelH / Math.max(0.01, met.size.y);
    const sz = 0.9;
    for (let ti = 0; ti < n; ti++) {
      const inner = template.clone(true);
      inner.updateMatrixWorld(true);
      inner.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.geometry || mesh.isSkinnedMesh) return;
        this._envKeepTrianglesByVerts(mesh, keepSlice);
      });
      // Le mur principal (souvent en retrait de ~0.26 derrière les huisseries)
      // est ramené au plan de la façade pour rester devant les murs d'origine.
      inner.position.set(-(met.x0 + met.x1) / 2, -met.minY, -zFront + 0.26);
      inner.traverse((mesh) => {
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          m.side = THREE.FrontSide;
          m.roughness = Math.max(m.roughness ?? 0.8, 0.78);
          m.metalness = Math.min(m.metalness ?? 0, 0.05);
        }
      });
      const wrapper = new THREE.Group();
      wrapper.add(inner);
      wrapper.scale.set(sx, sy, sz);
      const along = -side.span / 2 + (ti + 0.5) * tileW;
      const micro = (ti % 2) ? 0.014 : 0; // évite le z-fighting dans la zone de recouvrement
      let rotY, px, pz;
      if (side.alongX) {
        rotY = side.sign > 0 ? 0 : Math.PI;
        px = cx + (side.sign > 0 ? along : -along);
        pz = cz + side.sign * (d / 2 + 0.32 + micro);
      } else {
        rotY = side.sign > 0 ? Math.PI / 2 : -Math.PI / 2;
        pz = cz + (side.sign > 0 ? -along : along);
        px = cx + side.sign * (w / 2 + 0.32 + micro);
      }
      wrapper.rotation.y = rotY;
      wrapper.position.set(px, baseY, pz);
      wrapper.updateMatrixWorld(true);
      // Découpe géométrique propre des portes (au lieu de supprimer des
      // triangles entiers qui laissaient des fragments en dents de scie).
      const holder = new THREE.Group();
      const sideHoles = holes.filter((h) => h.side === side.side);
      const uAxis = side.alongX ? 0 : 2;
      inner.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.geometry) return;
        const geo = this._envClipMeshGeometry(mesh, sideHoles, uAxis);
        if (!geo) return;
        const out = new THREE.Mesh(geo, mesh.material);
        out.castShadow = true;
        out.receiveShadow = true;
        holder.add(out);
      });
      this.group.add(holder);
      wrappers.push(holder);
    }
  }
  (this.envBuildings ||= []).push({ wrapper: wrappers[0], wrappers, key, cx, cz, w, d, topY, baseY });

  // Détails de toit : unités de climatisation (pack Ultimate) sur toits plats
  const baseName = key.includes('env_bld_') ? (key.split('env_bld_')[1] || '').split('__')[0] : '';
  const flatRoof = baseName && !/gable|roundroof|sidehouse/.test(baseName) && !key.startsWith('env_farm_') && !key.startsWith('env_classic_');
  if (flatRoof && this.models?.env_part_ac_unit && Math.max(w, d) >= 8 && topY - baseY >= 3.2) {
    const r = rng(hashCoords(cx, cz, 991));
    const count = w * d > 350 ? 2 : 1;
    const hole = opts.roofHole;
    for (let i = 0; i < count; i++) {
      const ox = (r() - 0.5) * Math.max(0, w - 3.2);
      const oz = (r() - 0.5) * Math.max(0, d - 3.2);
      const acX = cx + ox;
      const acZ = cz + oz;
      // Ne pose pas de clim au-dessus de la trémie d'escalier du toit.
      if (hole && acX > hole.minX - 1.5 && acX < hole.maxX + 1.5
        && acZ > hole.minZ - 1.5 && acZ < hole.maxZ + 1.5) continue;
      // Unité de clim de toit : collider réel pour ne plus la traverser en
      // marchant sur le toit.
      this._addProp('env_part_ac_unit', acX, acZ, {
        baseY: topY, targetH: 1.05, rotY: r() * Math.PI * 2,
        tag: 'ac_unit', shootable: false, castShadow: true,
      });
    }
  }
  return wrappers[0];
};

// Largeur de tuile approx pour le choix du modèle (moyenne des côtés)
function sideSpanForRatio(w, d, probes) {
  const avg = (w + d) / 2 + 0.64;
  return avg / Math.max(1, probes);
}

TacticalMap.prototype._envPropMetric = function (key) {
  this._envPropMetrics ||= new Map();
  if (this._envPropMetrics.has(key)) return this._envPropMetrics.get(key);
  const src = this.models?.[key];
  if (!src) { this._envPropMetrics.set(key, null); return null; }
  const bm = this._envMetric(key);
  const size = bm ? bm.size : null;
  this._envPropMetrics.set(key, size ? { size } : null);
  return this._envPropMetrics.get(key);
};

TacticalMap.prototype._envTryProp = function (key, x, z, opts = {}) {
  const src = this.models?.[key];
  if (!src) return null;
  const pm = this._envPropMetric(key);
  if (!pm) return null;
  const b = this.bounds;
  if (b && (x < b.minX + 2 || x > b.maxX - 2 || z < b.minZ + 2 || z > b.maxZ - 2)) return null;
  let scale = opts.scale || 1;
  if (opts.targetH) scale = opts.targetH / Math.max(0.01, pm.size.y);
  else if (opts.targetLen) scale = opts.targetLen / Math.max(0.01, Math.max(pm.size.x, pm.size.z));
  const rotY = opts.rotY || 0;
  const swapped = Math.abs(Math.sin(rotY)) > 0.55;
  const hx = ((swapped ? pm.size.z : pm.size.x) * scale) / 2 + (opts.pad ?? 0.35);
  const hz = ((swapped ? pm.size.x : pm.size.z) * scale) / 2 + (opts.pad ?? 0.35);
  const baseY = opts.baseY || 0;
  const topY = baseY + pm.size.y * scale;
  for (const c of this.colliders) {
    if (c.maxY <= baseY + 0.05 || c.minY >= topY) continue;
    if (x + hx > c.minX && x - hx < c.maxX && z + hz > c.minZ && z - hz < c.maxZ) return null;
  }
  for (const s of this.buyStations || []) {
    if (Math.abs(x - s.x) < hx + 3.2 && Math.abs(z - s.z) < hz + 3.2) return null;
  }
  for (const team of Object.values(this.spawns || {})) {
    for (const p of team) {
      if (Math.hypot(x - p.x, z - p.z) < Math.max(hx, hz) + 3.6) return null;
    }
  }
  for (const site of this.bombSites || []) {
    if (Math.hypot(x - site.center.x, z - site.center.z) < (site.radius || 5) + Math.max(hx, hz)) return null;
  }
  return this._addProp(key, x, z, {
    baseY, rotY, targetH: opts.targetH, targetLen: opts.targetLen, scale: opts.scale,
    tag: opts.tag || 'env_decor', surface: opts.surface || 'metal',
    shootable: opts.shootable, castShadow: opts.castShadow ?? true,
  });
};

TacticalMap.prototype._envPlaceList = function (items) {
  const offsets = [[0, 0], [3.2, 0], [-3.2, 0], [0, 3.2], [0, -3.2], [3.2, 3.2], [-3.2, -3.2], [5.5, 0], [-5.5, 0]];
  let placed = 0;
  for (const it of items) {
    const [key, x, z, opts] = it;
    for (const [dx, dz] of offsets) {
      if (this._envTryProp(key, x + dx, z + dz, opts)) { placed++; break; }
    }
  }
  return placed;
};

TacticalMap.prototype._addEnvDecorPass = function () {
  const mapId = this.mapId || 'sable';
  const cityProps = [
    // Transports publics & vélos
    ['env_pt_bus', 113, 44, { rotY: 0.15, targetH: 2.6, tag: 'bus', surface: 'metal' }],
    ['env_pt_school_bus', 105, 48, { rotY: -0.1, targetH: 2.6, tag: 'bus', surface: 'metal' }],
    ['env_pt_ambulance', 39, 6.5, { rotY: Math.PI / 2, targetH: 2.3, tag: 'van', surface: 'metal' }],
    ['env_pt_taxi', -22, 5.8, { rotY: -Math.PI / 2, targetH: 1.6, tag: 'car', surface: 'metal' }],
    ['env_pt_bicycle', 17.5, 11.5, { rotY: 0.5, targetH: 1.05, tag: 'bike', surface: 'metal', pad: 0.15 }],
    ['env_pt_square_frame_bicycle', 33, 11.2, { rotY: 0.2, targetH: 1.05, tag: 'bike', surface: 'metal', pad: 0.15 }],
    ['env_pt_bicycle', -34, -12.6, { rotY: 1.1, targetH: 1.05, tag: 'bike', surface: 'metal', pad: 0.15 }],
    ['env_pt_square_frame_bicycle', 56, -33.5, { rotY: 0.8, targetH: 1.05, tag: 'bike', surface: 'metal', pad: 0.15 }],
    // Feux & panneaux aux carrefours
    ['env_pt_traffic_light', 9.6, 9.6, { rotY: 0, targetH: 3.1, tag: 'traffic', pad: 0.2 }],
    ['env_pt_traffic_light', -9.6, 9.6, { rotY: Math.PI / 2, targetH: 3.1, tag: 'traffic', pad: 0.2 }],
    ['env_pt_traffic_light', 9.6, -9.6, { rotY: -Math.PI / 2, targetH: 3.1, tag: 'traffic', pad: 0.2 }],
    ['env_pt_traffic_light', -9.6, -9.6, { rotY: Math.PI, targetH: 3.1, tag: 'traffic', pad: 0.2 }],
    ['env_pt_traffic_sign1', 9.4, -32, { rotY: 0, targetH: 2.2, tag: 'sign', pad: 0.15 }],
    ['env_pt_traffic_sign2', -9.4, 34, { rotY: Math.PI / 2, targetH: 2.2, tag: 'sign', pad: 0.15 }],
    ['env_pt_traffic_sign3', -42, -9.5, { rotY: Math.PI, targetH: 2.2, tag: 'sign', pad: 0.15 }],
    ['env_pt_traffic_sign1', 50, 9.5, { rotY: -Math.PI / 2, targetH: 2.2, tag: 'sign', pad: 0.15 }],
    ['env_pt_traffic_cone', 131, 8.2, { rotY: 0, targetH: 0.85, tag: 'cone', pad: 0.1 }],
    ['env_pt_traffic_cone', 133, 8.6, { rotY: 0.4, targetH: 0.85, tag: 'cone', pad: 0.1 }],
    ['env_pt_traffic_cone', 135, 8.2, { rotY: 0.8, targetH: 0.85, tag: 'cone', pad: 0.1 }],
  ];
  const farmProps = [
    ['env_farm_barn', -86, 176, { rotY: 0.3, targetH: 7.4, tag: 'farm', surface: 'wood' }],
    ['env_farm_silo', -70, 181, { rotY: 0.2, targetH: 9.0, tag: 'farm', surface: 'metal' }],
    ['env_farm_small_barn', -99, 169, { rotY: -0.4, targetH: 5.8, tag: 'farm', surface: 'wood' }],
    ['env_farm_tower_windmill', 31, 229, { rotY: 0.4, targetH: 12.0, tag: 'farm', surface: 'wood' }],
    ['env_farm_water_tower', 162, 231, { rotY: 0.2, targetH: 9.0, tag: 'farm', surface: 'wood' }],
    ['env_farm_silo_house', -154, 230, { rotY: 0.5, targetH: 8.0, tag: 'farm', surface: 'wood' }],
    ['env_farm_barn', 236, 128, { rotY: 1.2, targetH: 7.4, tag: 'farm', surface: 'wood' }],
    ['env_farm_barn', 235, -82, { rotY: -1.0, targetH: 7.0, tag: 'farm', surface: 'wood' }],
    ['env_farm_small_barn', -235, -62, { rotY: 1.1, targetH: 5.6, tag: 'farm', surface: 'wood' }],
    ['env_farm_chicken_coop', -146, 4, { rotY: 0.4, targetH: 2.4, tag: 'farm', surface: 'wood' }],
    ['env_farm_well', -142, 18, { rotY: 0.5, targetH: 1.7, tag: 'farm', surface: 'stone' }],
    ['env_farm_fence', -78, 168, { rotY: 0.2, targetH: 1.4, tag: 'farm', surface: 'wood', pad: 0.1 }],
    ['env_farm_fence2', -71, 169, { rotY: 0.1, targetH: 1.4, tag: 'farm', surface: 'wood', pad: 0.1 }],
    ['env_farm_fence', 25, 220, { rotY: 0.4, targetH: 1.4, tag: 'farm', surface: 'wood', pad: 0.1 }],
    ['env_farm_silo', 170, 230, { rotY: 0.3, targetH: 9.0, tag: 'farm', surface: 'metal' }],
  ];
  if (mapId === 'sable') {
    if (this.arena) {
      // Arène 4v4 : quelques props de voirie sur la rue périphérique
      const ring = 42.5;
      this._envPlaceList([
        ['env_pt_traffic_cone', -ring, -12, { targetH: 0.85, pad: 0.1 }],
        ['env_pt_traffic_cone', -ring + 1.2, -14.2, { targetH: 0.85, pad: 0.1 }],
        ['env_pt_traffic_sign1', ring, 12, { rotY: -Math.PI / 2, targetH: 2.2, pad: 0.15 }],
        ['env_pt_traffic_light', -30, ring, { targetH: 3.0, pad: 0.2 }],
        ['env_pt_bicycle', 22, -ring + 1.2, { rotY: 0.6, targetH: 1.05, pad: 0.15 }],
        ['env_car_taxi', ring - 1.5, -22, { rotY: Math.PI / 2, targetH: 1.55, tag: 'car' }],
      ]);
      return;
    }
    this._envPlaceList(cityProps);
    // Quelques véhicules neufs supplémentaires dans les rues
    this._envPlaceList([
      ['env_car_normal_car2', -4.8, 26, { rotY: Math.PI / 2, targetH: 1.55, tag: 'car' }],
      ['env_car_suv', 4.8, -60, { rotY: -Math.PI / 2, targetH: 1.6, tag: 'car' }],
      ['env_car_sports_car2', 78, 5.2, { rotY: Math.PI / 2, targetH: 1.45, tag: 'car' }],
    ]);
    this._envPlaceList(farmProps);
    return;
  }
  if (mapId === 'metropole') {
    this._envPlaceList(cityProps.filter(([k]) => !/bus|school_bus/.test(k)).concat([
      ['env_pt_bus', -30, 12, { rotY: 0.1, targetH: 2.6, tag: 'bus' }],
      ['env_pt_school_bus', 34, -48, { rotY: 0.2, targetH: 2.6, tag: 'bus' }],
      ['env_pt_ambulance', 44, 24, { rotY: Math.PI / 2, targetH: 2.3, tag: 'van' }],
    ]));
    return;
  }
  // Cartes campagne / montagne / atoll : props fermiers en périphérie + transports
  const R = mapId === 'neige' ? 88 : 76;
  const ringItems = [];
  const farmCycle = [
    ['env_farm_barn', 7.2, 0.3], ['env_farm_silo', 9.0, 0.2], ['env_farm_small_barn', 5.8, -0.4],
    ['env_farm_chicken_coop', 2.4, 0.5], ['env_farm_well', 1.7, 0.4], ['env_farm_water_tower', 8.5, 0.2],
    ['env_farm_tower_windmill', 11.5, 0.3], ['env_farm_fence', 1.4, 0.1],
  ];
  const angles = [0.35, 0.95, 1.55, 2.2, 2.85, 3.5, 4.15, 4.8, 5.45, 6.05];
  angles.forEach((ang, i) => {
    const r = R + (i % 3) * 8;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    const [key, h, rot] = farmCycle[i % farmCycle.length];
    ringItems.push([key, x, z, { rotY: rot + ang, targetH: h, tag: 'farm', surface: key.includes('silo') || key.includes('tower') ? 'metal' : 'wood', pad: key.includes('fence') ? 0.1 : 0.35 }]);
  });
  // Un ou deux transports près du centre
  ringItems.push(['env_pt_ambulance', 24, 14, { rotY: 0.9, targetH: 2.3, tag: 'van' }]);
  ringItems.push(['env_pt_bicycle', -14, 18, { rotY: 0.4, targetH: 1.05, tag: 'bike', pad: 0.15 }]);
  ringItems.push(['env_pt_square_frame_bicycle', 16, -20, { rotY: 1.1, targetH: 1.05, tag: 'bike', pad: 0.15 }]);
  ringItems.push(['env_pt_traffic_light', 10, 10, { targetH: 3.0, pad: 0.2 }]);
  ringItems.push(['env_pt_traffic_sign2', -10, 12, { rotY: 0.5, targetH: 2.2, pad: 0.15 }]);
  if (mapId === 'neige') {
    ringItems.push(['env_pt_school_bus', -22, 42, { rotY: 0.4, targetH: 2.6, tag: 'bus' }]);
  } else if (mapId === 'atoll') {
    ringItems.push(['env_pt_taxi', 26, -24, { rotY: 1.2, targetH: 1.6, tag: 'car' }]);
    ringItems.push(['env_farm_fence2', -20, 48, { rotY: 0.3, targetH: 1.4, tag: 'farm', surface: 'wood', pad: 0.1 }]);
  }
  this._envPlaceList(ringItems);
};

TacticalMap.prototype._envFurnishRoom = function (cx, cz, w, d, baseY, openings = {}, opts = {}) {
  if (opts.noFurnish || opts.tag === 'arena_block' || opts.tag === 'arena_site' || opts.tag === 'arena_site_room') return;
  if (opts.tag && String(opts.tag).startsWith('arena')) return;
  if (w < 4.6 || d < 4.6) return;
  const area = (w - 0.7) * (d - 0.7);
  if (area < 18) return;
  const models = this.models || {};
  const seed = hashCoords(cx * 3, cz * 11, (baseY * 7 + w * 5) | 0);
  const r = rng(seed);
  const maxItems = Math.max(1, Math.min(8, Math.round(area / 26)));
  const usable = {
    x0: cx - w / 2 + 0.95, x1: cx + w / 2 - 0.95,
    z0: cz - d / 2 + 0.95, z1: cz + d / 2 - 0.95,
  };
  // Dégagements devant les portes (pas de meuble qui bloque l'entrée)
  const doorZones = [];
  for (const side of ['n', 's', 'e', 'w']) {
    for (const o of openings?.[side] || []) {
      if ((o.bottom ?? 0) > 0.06) continue;
      const hw = (o.width || 1.7) / 2 + 0.85;
      if (side === 's' || side === 'n') {
        const z = side === 's' ? cz - d / 2 : cz + d / 2;
        const zEnd = side === 's' ? z + 2.1 : z - 2.1;
        doorZones.push({ minX: o.at - hw, maxX: o.at + hw, minZ: Math.min(z, zEnd), maxZ: Math.max(z, zEnd) });
      } else {
        const x = side === 'w' ? cx - w / 2 : cx + w / 2;
        const xEnd = side === 'w' ? x + 2.1 : x - 2.1;
        doorZones.push({ minX: Math.min(x, xEnd), maxX: Math.max(x, xEnd), minZ: o.at - hw, maxZ: o.at + hw });
      }
    }
  }
  const placed = [];
  const overlaps = (b, pad = 0.12) => {
    if (b.minX < usable.x0 - 0.62 || b.maxX > usable.x1 + 0.62 || b.minZ < usable.z0 - 0.62 || b.maxZ > usable.z1 + 0.62) return true;
    for (const z of doorZones) {
      if (b.maxX > z.minX - 0.25 && b.minX < z.maxX + 0.25 && b.maxZ > z.minZ - 0.25 && b.minZ < z.maxZ + 0.25) return true;
    }
    for (const z of opts.keepClear || []) {
      if (b.maxX > z.minX && b.minX < z.maxX && b.maxZ > z.minZ && b.minZ < z.maxZ) return true;
    }
    for (const c of this.colliders) {
      if (c.maxY <= baseY + 0.08 || c.minY >= baseY + 1.25) continue;
      if (b.maxX > c.minX - pad && b.minX < c.maxX + pad && b.maxZ > c.minZ - pad && b.minZ < c.maxZ + pad) return true;
    }
    for (const p of placed) {
      if (b.maxX > p.minX - 0.28 && b.minX < p.maxX + 0.28 && b.maxZ > p.minZ - 0.28 && b.minZ < p.maxZ + 0.28) return true;
    }
    return false;
  };

  // Literie/salle de bain réservées aux logements (refuges, dortoirs, maisons) :
  // évite les toilettes ou lits dans un café ou une boutique.
  const allowPrivate = /refuge|bunker|maison|house|residence|appart|chambre|dortoir|logement/i.test(String(opts.tag || ''));
  const available = FURNITURE_GROUPS.map((g) => ({
    ...g,
    keys: g.keys.filter((k) => !!models[k]),
  })).filter((g) => g.keys.length && (g.minArea || 0) <= area
    && (allowPrivate || (g.kind !== 'bath' && g.kind !== 'bed' && g.kind !== 'nightstand')));

  let attempts = 0;
  let placedCount = 0;
  while (placedCount < maxItems && attempts < maxItems * 6 && available.length) {
    attempts++;
    // Choisit un groupe (évite de répéter trop souvent le même type)
    const g = available[Math.floor(r() * available.length)];
    const key = g.keys[Math.floor(r() * g.keys.length)];
    const isWall = g.wall;
    let x, z, rotY;
    if (isWall) {
      const side = Math.floor(r() * 4);
      if (side === 0) { x = usable.x0 + r() * (usable.x1 - usable.x0); z = usable.z1; rotY = Math.PI; }
      else if (side === 1) { x = usable.x0 + r() * (usable.x1 - usable.x0); z = usable.z0; rotY = 0; }
      else if (side === 2) { x = usable.x1; z = usable.z0 + r() * (usable.z1 - usable.z0); rotY = -Math.PI / 2; }
      else { x = usable.x0; z = usable.z0 + r() * (usable.z1 - usable.z0); rotY = Math.PI / 2; }
    } else {
      x = usable.x0 + r() * (usable.x1 - usable.x0);
      z = usable.z0 + r() * (usable.z1 - usable.z0);
      rotY = r() * Math.PI * 2;
    }
    const halfW = g.len ? Math.max(0.45, g.len * 0.5) : 0.45;
    const halfD = g.len ? 0.55 : 0.45;
    const longX = Math.abs(Math.cos(rotY)) > 0.5;
    const hx = (longX ? halfW : halfD) + 0.05;
    const hz = (longX ? halfD : halfW) + 0.05;
    const box = { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz };
    if (overlaps(box)) continue;
    placed.push(box);
    placedCount++;
    if (g.flat) {
      this._addPropModel(key, x, baseY + 0.015, z, {
        targetLen: g.len || 2.2, rotY, shootable: false, castShadow: false,
      });
    } else {
      const o = { baseY, rotY, tag: 'furniture', surface: 'wood' };
      if (g.h) o.targetH = g.h;
      else if (g.len) o.targetLen = g.len;
      if (g.decor) { o.shootable = true; }
      const added = this._addProp?.(key, x, z, o);
      if (!added) {
        // Repli : pose directe sans collider si _addProp échoue
        this._addPropModel(key, x, baseY, z, { targetH: g.h || 1, targetLen: g.len, rotY, shootable: false });
      }
    }
  }
};
