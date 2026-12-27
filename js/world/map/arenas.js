// Arènes 4v4 compactes : une mini-carte dédiée par thème (Sable II, Alpes de
// Givre, Métropole, Atoll Perdu), avec un réseau de ruelles serrées et sans
// grandes places ouvertes. Utilisées par les modes dm, ctf et tac.
import * as THREE from 'three';
import { TacticalMap } from './TacticalMap.js';
import { door, win } from './openings.js';

const ARENA_SIZE = 96;
const ARENA_RING_W = 6; // rue périphérique étroite entre les îlots et la limite

// Configuration de chaque arène : axes de ruelles, sites C4, pièces traversantes
// (portes), stations d'achat et palette de matériaux.
const ARENA_CONFIGS = {
  sable: {
    name: 'Sable II — Arène 4v4',
    size: ARENA_SIZE,
    seed: 11,
    ground: 'sandGround',
    roadMat: 'asphalt',
    wallMat: 'wallSandstone',
    wallH: 6,
    lanesX: [-30, -10, 10, 30],
    lanesZ: [-30, -10, 10, 30],
    streetW: 3.6,
    doorW: 2.2,
    walls: ['wallSandstone', 'wallPlaster', 'wallAccent'],
    heights: [4.0, 4.6, 5.2],
    siteA: [3, 2],
    siteB: [1, 2],
    siteNames: ['Site A — Souk', 'Site B — Atelier'],
    siteWall: 'wallAccent',
    siteH: 4.4,
    siteDoorW: 2.8,
    siteRadius: 4.8,
    crateMat: 'crate',
    doors: {
      '1,1': 'ns', '2,1': 'ew', '2,3': 'ew', '1,3': 'ns',
      '2,2': 'ns', '0,2': 'e', '4,2': 'w',
      '0,0': 'ne', '4,4': 'sw', '2,0': 'n', '2,4': 's',
    },
    buyStations: [[-20, 46.8, 0], [20, -46.8, Math.PI]],
  },
  neige: {
    name: 'Alpes de Givre — Arène 4v4',
    size: ARENA_SIZE,
    seed: 23,
    ground: 'sandGround',
    roadMat: 'asphalt',
    wallMat: 'wallSandstone',
    wallH: 5.5,
    lanesX: [-28, -9.5, 9.5, 28],
    lanesZ: [-27, -9, 9, 27],
    streetW: 3.4,
    doorW: 2.2,
    walls: ['wallSandstone', 'wallPlaster', 'wallAccent'],
    heights: [4.0, 4.4, 5.0],
    siteA: [3, 3],
    siteB: [1, 1],
    siteNames: ['Site A — Refuge', 'Site B — Téléphérique'],
    siteWall: 'wallPlaster',
    siteH: 4.3,
    siteDoorW: 2.8,
    siteRadius: 4.8,
    crateMat: 'crateDark',
    doors: {
      '2,2': 'ns', '2,1': 'ew', '2,3': 'ew', '1,2': 'ns', '3,2': 'ns',
      '0,2': 'e', '4,2': 'w', '0,1': 'ne', '4,3': 'sw', '2,0': 'n', '2,4': 's',
    },
    buyStations: [[-20, 46.8, 0], [20, -46.8, Math.PI]],
  },
  metropole: {
    name: 'Métropole — Arène 4v4',
    size: ARENA_SIZE,
    seed: 37,
    ground: 'concreteFlat',
    roadMat: 'asphalt',
    wallMat: 'wallPlaster',
    wallH: 6,
    lanesX: [-32, -16, 0, 16, 32],
    lanesZ: [-32, -16, 0, 16, 32],
    streetW: 3.2,
    doorW: 2.2,
    walls: ['wallPlaster', 'wallAccent', 'wallSandstone'],
    heights: [5.2, 6.2, 7.4],
    siteA: [1, 3],
    siteB: [4, 2],
    siteNames: ['Site A — Banque', 'Site B — Métro'],
    siteWall: 'wallPlaster',
    siteH: 4.6,
    siteDoorW: 2.8,
    siteRadius: 4.6,
    crateMat: 'crateDark',
    doors: {
      '2,2': 'ns', '3,2': 'ns', '2,3': 'ew', '3,3': 'ew',
      '2,1': 'ew', '2,4': 'ew', '1,1': 'ns', '4,4': 'ns',
      '0,2': 'e', '5,3': 'w', '0,3': 'e', '5,2': 'w',
      '2,0': 'n', '3,0': 'n', '2,5': 's', '3,5': 's',
    },
    buyStations: [[-24, 46.8, 0], [24, -46.8, Math.PI]],
  },
  atoll: {
    name: 'Atoll Perdu — Arène 4v4',
    size: ARENA_SIZE,
    seed: 53,
    ground: 'sandGround',
    roadMat: 'concreteFlat',
    wallMat: 'wallSandstone',
    wallH: 5.5,
    lanesX: [-27, -9, 9, 27],
    lanesZ: [-29, -9.5, 9.5, 29],
    streetW: 3.3,
    doorW: 2.2,
    walls: ['wallSandstone', 'wallAccent', 'wallPlaster'],
    heights: [3.4, 3.8, 4.4],
    siteA: [3, 1],
    siteB: [1, 3],
    siteNames: ['Site A — Village', 'Site B — Temple'],
    siteWall: 'wallAccent',
    siteH: 4.0,
    siteDoorW: 2.8,
    siteRadius: 4.6,
    crateMat: 'crate',
    doors: {
      '2,2': 'ew', '2,1': 'ns', '2,3': 'ns', '1,2': 'ns', '3,2': 'ns',
      '0,2': 'e', '4,2': 'w', '0,1': 'ne', '4,3': 'sw', '2,0': 'n', '2,4': 's',
    },
    buyStations: [[-20, 46.8, 0], [20, -46.8, Math.PI]],
  },
};

// Découpe un axe en îlots entre les ruelles et les limites de la zone bâtie.
function splitBlocks(lanes, streetW, extent) {
  const sorted = [...lanes].sort((a, b) => a - b);
  const blocks = [];
  let cursor = -extent;
  for (const center of sorted) {
    const a = center - streetW / 2;
    const b = center + streetW / 2;
    if (a > cursor + 0.05) blocks.push({ min: cursor, max: a });
    cursor = b;
  }
  if (cursor < extent - 0.05) blocks.push({ min: cursor, max: extent });
  return blocks;
}

TacticalMap.prototype._buildArena4v4 = function (mapId) {
  const cfg = ARENA_CONFIGS[mapId] || ARENA_CONFIGS.sable;
  this.arena = true;
  this.arenaConfig = cfg;
  const size = cfg.size || ARENA_SIZE;
  const half = size / 2;
  const ringCenter = half - ARENA_RING_W / 2;
  const buildExtent = half - ARENA_RING_W;
  this.bounds = { minX: -half, maxX: half, minZ: -half, maxZ: half };

  const colBlocks = splitBlocks(cfg.lanesX, cfg.streetW, buildExtent);
  const rowBlocks = splitBlocks(cfg.lanesZ, cfg.streetW, buildExtent);
  const cells = colBlocks.map((bx, col) => rowBlocks.map((bz, row) => ({
    col,
    row,
    x0: bx.min,
    x1: bx.max,
    z0: bz.min,
    z1: bz.max,
    cx: (bx.min + bx.max) / 2,
    cz: (bz.min + bz.max) / 2,
    w: bx.max - bx.min,
    d: bz.max - bz.min,
  })));
  const cellAt = (pair) => {
    const c = Math.max(0, Math.min(cells.length - 1, pair[0]));
    const r = Math.max(0, Math.min(rowBlocks.length - 1, pair[1]));
    return cells[c][r];
  };
  const siteACell = cellAt(cfg.siteA);
  const siteBCell = cellAt(cfg.siteB);

  this.spawns = {
    CT: cfg.lanesX.map((x) => new THREE.Vector3(x, 0, -ringCenter)),
    T: cfg.lanesX.map((x) => new THREE.Vector3(x, 0, ringCenter)),
    BR: [],
  };
  const siteRadius = cfg.siteRadius || 4.8;
  this.bombSites = [
    { id: 'A', label: cfg.siteNames[0], center: new THREE.Vector3(siteACell.cx, 0, siteACell.cz), radius: siteRadius },
    { id: 'B', label: cfg.siteNames[1], center: new THREE.Vector3(siteBCell.cx, 0, siteBCell.cz), radius: siteRadius },
  ];

  this._buildCustomGround(size, cfg.ground, cfg.wallMat, cfg.wallH);
  this._arenaDrawStreets(cfg, half, ringCenter);
  for (const col of cells) {
    for (const cell of col) {
      if (cell === siteACell || cell === siteBCell) continue;
      this._arenaBuildBlock(cfg, cell);
    }
  }
  this._arenaBuildSiteRoom(cfg, siteACell, 'A');
  this._arenaBuildSiteRoom(cfg, siteBCell, 'B');
  this._arenaBuildNav(cfg, ringCenter, siteACell, siteBCell);
  this._arenaAddThemeProps(cfg, half, ringCenter);
  this.buyStationSpots = cfg.buyStations || [];
  this.zones = [
    { name: 'Site A', minX: siteACell.cx - siteRadius, maxX: siteACell.cx + siteRadius, minZ: siteACell.cz - siteRadius, maxZ: siteACell.cz + siteRadius },
    { name: 'Site B', minX: siteBCell.cx - siteRadius, maxX: siteBCell.cx + siteRadius, minZ: siteBCell.cz - siteRadius, maxZ: siteBCell.cz + siteRadius },
    { name: cfg.name, minX: -half, maxX: half, minZ: -half, maxZ: half },
  ];
};

// Trace les bandes de chaussée sans chevauchement (évite tout z-fighting).
TacticalMap.prototype._arenaDrawStreets = function (cfg, half, ringCenter) {
  const roadMat = cfg.roadMat || 'asphalt';
  const sw = cfg.streetW;
  const lanesX = [...cfg.lanesX].sort((a, b) => a - b);
  const lanesZ = [...cfg.lanesZ].sort((a, b) => a - b);
  const edge = half - ARENA_RING_W;
  const drawHorizontal = (centerZ, depth) => {
    let cursor = -edge;
    for (const x of lanesX) {
      const a = x - sw / 2;
      const b = x + sw / 2;
      if (a > cursor + 0.05) this._addRoad((cursor + a) / 2, centerZ, a - cursor, depth, roadMat);
      cursor = Math.max(cursor, b);
    }
    if (cursor < edge - 0.05) this._addRoad((cursor + edge) / 2, centerZ, edge - cursor, depth, roadMat);
  };
  // Ruelles verticales + côtés de la rue périphérique (pleine longueur)
  for (const x of lanesX) this._addRoad(x, 0, sw, half * 2, roadMat);
  this._addRoad(-ringCenter, 0, ARENA_RING_W, half * 2, roadMat);
  this._addRoad(ringCenter, 0, ARENA_RING_W, half * 2, roadMat);
  // Ruelles horizontales et haut/bas de la rue périphérique (découpés entre les verticales)
  for (const z of lanesZ) drawHorizontal(z, sw);
  drawHorizontal(-ringCenter, ARENA_RING_W);
  drawHorizontal(ringCenter, ARENA_RING_W);
};

TacticalMap.prototype._arenaBuildBlock = function (cfg, cell) {
  const key = `${cell.col},${cell.row}`;
  const doorsSpec = (cfg.doors && cfg.doors[key]) || '';
  const margin = 0.35;
  const w = Math.max(4, cell.w - margin * 2);
  const d = Math.max(4, cell.d - margin * 2);
  const cx = cell.cx;
  const cz = cell.cz;
  const hash = ((((cell.col + 1) * 73856093) ^ ((cell.row + 1) * 19349663) ^ ((cfg.seed || 1) * 83492791)) >>> 0);
  const wallKey = cfg.walls[hash % cfg.walls.length];
  const h = cfg.heights[(hash >>> 5) % cfg.heights.length];
  const openings = { s: [], n: [], w: [], e: [] };
  const sides = ['s', 'n', 'w', 'e'];
  for (let si = 0; si < 4; si++) {
    const side = sides[si];
    const alongX = side === 's' || side === 'n';
    const dim = alongX ? w : d;
    const at = alongX ? cx : cz;
    if (doorsSpec.includes(side)) {
      openings[side].push(door(at, cfg.doorW || 2.2));
    } else if (dim >= 5.4) {
      const wantWindow = doorsSpec.length > 0 ? true : ((hash >> (si + 8)) & 1) === 0;
      if (wantWindow) openings[side].push(win(at, 2.0));
    }
  }
  this._roomShell(cx, cz, w, d, h, wallKey, openings, { tag: 'arena_block' });
  if (doorsSpec) {
    this._addCeilingLamp(cx, cz, h - 0.2);
    this._addBreakableCrate(cx - w / 2 + 1.6, cz - d / 2 + 1.6, 1.0, 1.0, 1.0, cfg.crateMat || 'crate');
  }
};

TacticalMap.prototype._arenaBuildSiteRoom = function (cfg, cell, siteId) {
  const margin = 0.35;
  const w = cell.w - margin * 2;
  const d = cell.d - margin * 2;
  const cx = cell.cx;
  const cz = cell.cz;
  const h = cfg.siteH || 4.4;
  const dw = cfg.siteDoorW || 2.8;
  const openings = {
    w: [door(cz, dw)],
    e: [door(cz, dw)],
    s: w >= 5.4 ? [win(cx, 2.0)] : [],
    n: w >= 5.4 ? [win(cx, 2.0)] : [],
  };
  this._roomShell(cx, cz, w, d, h, cfg.siteWall || 'wallAccent', openings, { tag: 'arena_site' });
  this._addCeilingLamp(cx - Math.min(3.2, w * 0.25), cz, h - 0.2);
  this._addCeilingLamp(cx + Math.min(3.2, w * 0.25), cz, h - 0.2);
  // Caisses de couverture dans les angles : le centre et l'axe des portes restent dégagés.
  const ox = Math.max(2.4, w / 2 - 1.8);
  const oz = Math.max(2.4, d / 2 - 1.8);
  this._addBreakableCrate(cx - ox, cz - oz, 1.05, 1.05, 1.05, cfg.crateMat || 'crate');
  this._addBreakableCrate(cx + ox, cz + oz, 1.05, 1.05, 1.05, 'crateDark');
  this._addBreakableCrate(cx - Math.max(1.4, ox - 1.15), cz + oz, 0.95, 0.95, 0.95, cfg.crateMat || 'crate');
};

// Graphe de navigation : grille complète des ruelles + nœuds d'accès aux sites C4
// placés au centre des salles (traversée par les portes ouest/est).
TacticalMap.prototype._arenaBuildNav = function (cfg, ringCenter, siteACell, siteBCell) {
  const nodes = [];
  const edges = [];
  const posToId = new Map();
  const keyOf = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`;
  const addNode = (id, x, z) => {
    const key = keyOf(x, z);
    if (posToId.has(key)) return posToId.get(key);
    nodes.push({ id, x, z });
    posToId.set(key, id);
    return id;
  };
  const addEdge = (a, b) => {
    if (a && b && a !== b) edges.push([a, b]);
  };
  const xs = [...new Set([-ringCenter, ...cfg.lanesX, ringCenter])].sort((a, b) => a - b);
  const zs = [...new Set([-ringCenter, ...cfg.lanesZ, ringCenter])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length; i++) {
    for (let j = 0; j < zs.length; j++) {
      addNode(`n_${i}_${j}`, xs[i], zs[j]);
    }
  }
  for (let i = 0; i < xs.length; i++) {
    for (let j = 0; j < zs.length; j++) {
      if (i + 1 < xs.length) addEdge(`n_${i}_${j}`, `n_${i + 1}_${j}`);
      if (j + 1 < zs.length) addEdge(`n_${i}_${j}`, `n_${i}_${j + 1}`);
    }
  }
  const linkSite = (letter, cell) => {
    const lower = letter.toLowerCase();
    const siteNode = addNode(`site_${lower}`, cell.cx, cell.cz);
    const leftLane = [...cfg.lanesX].filter((x) => x < cell.x0).sort((a, b) => b - a)[0];
    const rightLane = [...cfg.lanesX].filter((x) => x > cell.x1).sort((a, b) => a - b)[0];
    for (const laneX of [leftLane, rightLane]) {
      if (laneX == null) continue;
      const accessId = addNode(`access_${lower}_${Math.round(laneX * 10)}`, laneX, cell.cz);
      addEdge(siteNode, accessId);
      const zBelow = zs.filter((z) => z < cell.cz - 0.01).sort((a, b) => b - a)[0];
      const zAbove = zs.filter((z) => z > cell.cz + 0.01).sort((a, b) => a - b)[0];
      for (const z of [zBelow, zAbove]) {
        if (z == null) continue;
        const ix = xs.findIndex((x) => Math.abs(x - laneX) < 0.01);
        const iz = zs.findIndex((v) => Math.abs(v - z) < 0.01);
        if (ix >= 0 && iz >= 0) addEdge(accessId, `n_${ix}_${iz}`);
      }
    }
  };
  linkSite('A', siteACell);
  linkSite('B', siteBCell);
  this.navNodeDefs = nodes;
  this.navEdgeDefs = edges;

  // Points d'intérêt pour la patrouille des bots en Match à mort / Capture de drapeau.
  const poi = ['site_a', 'site_b'];
  for (let i = 1; i < xs.length - 1; i++) {
    for (let j = 1; j < zs.length - 1; j++) poi.push(`n_${i}_${j}`);
  }
  this.poiNodes = poi;
};

// Accessoires de rue : couvertures aux coins des intersections et décor propre au thème.
TacticalMap.prototype._arenaAddThemeProps = function (cfg, half, ringCenter) {
  const sw = cfg.streetW;
  const lanesX = [...cfg.lanesX].sort((a, b) => a - b);
  const lanesZ = [...cfg.lanesZ].sort((a, b) => a - b);
  const addCorner = (xi, zi, sx, sz, kind, mat) => {
    if (xi < 0 || xi >= lanesX.length || zi < 0 || zi >= lanesZ.length) return;
    const off = sw / 2 - 0.48;
    const x = lanesX[xi] + sx * off;
    const z = lanesZ[zi] + sz * off;
    if (kind === 'barrel') this._addBarrel(x, z, mat || 'barrelRed');
    else this._addBreakableCrate(x, z, 0.82, 0.9, 0.82, mat || 'crate');
  };
  if (cfg.seed === 11) {
    // Sable II : ruelles du souk, caisses, voitures et palmiers.
    [
      [0, 0, 1, 1, 'crate', 'crate'], [1, 1, -1, -1, 'crate', 'crateDark'],
      [2, 1, 1, -1, 'crate', 'crate'], [3, 2, -1, 1, 'crate', 'crateDark'],
      [1, 3, 1, 1, 'crate', 'crateDark'], [2, 3, -1, -1, 'crate', 'crate'],
      [0, 2, 1, -1, 'barrel', 'barrelRed'], [3, 1, -1, 1, 'barrel', 'barrelBlue'],
    ].forEach((s) => addCorner(...s));
    this._addModelCar('car_taxi', -37, -46.8, true);
    this._addModelCar('car_suv', 37, 46.8, true);
    this._addTree(-46.4, 0, 'palm', 4.6);
    this._addTree(46.4, 0, 'palm', 4.6);
  } else if (cfg.seed === 23) {
    // Alpes de Givre : ruelles enneigées, sapins, caisses et barils.
    [
      [0, 1, 1, -1, 'crate', 'crateDark'], [1, 0, -1, 1, 'crate', 'crate'],
      [2, 2, 1, 1, 'crate', 'crateDark'], [3, 1, -1, -1, 'crate', 'crate'],
      [1, 3, 1, 1, 'barrel', 'barrelBlue'], [2, 0, -1, 1, 'crate', 'crateDark'],
      [0, 2, 1, 1, 'crate', 'crate'], [3, 3, -1, -1, 'barrel', 'barrelRed'],
    ].forEach((s) => addCorner(...s));
    this._addModelCar('car_suv', -37, -46.8, true);
    this._addSandbags(36, 46.9, 2.4, true);
    this._addTree(-46.4, 0, 'q_pine_1', 5.8);
    this._addTree(46.4, 0, 'q_pine_1', 5.8);
    this._addTree(-46.4, -19, 'q_pine_1', 5.2);
    this._addTree(46.4, 19, 'q_pine_1', 5.2);
  } else if (cfg.seed === 37) {
    // Métropole : ruelles étroites, voitures, benne et lampadaires.
    [
      [1, 1, 1, 1, 'crate', 'crateDark'], [2, 2, -1, -1, 'barrel', 'barrelBlue'],
      [3, 1, 1, -1, 'crate', 'crate'], [4, 2, -1, 1, 'crate', 'crateDark'],
      [2, 3, 1, 1, 'barrel', 'barrelRed'], [3, 4, -1, -1, 'crate', 'crate'],
      [1, 3, -1, 1, 'crate', 'crateDark'], [4, 1, 1, -1, 'barrel', 'barrelBlue'],
    ].forEach((s) => addCorner(...s));
    this._addModelCar('car_police', 37, -46.8, true);
    this._addModelCar('car_taxi', -37, 46.8, true);
    this._addDumpster(-37, -46.9, true);
    for (const [x, z] of [[-46.6, -20], [46.6, -20], [-46.6, 20], [46.6, 20]]) {
      this._addLamp(x, z, x < 0 ? 1 : -1, 0);
    }
  } else {
    // Atoll Perdu : village tropical, étals, palmiers et parasols.
    [
      [0, 1, 1, 1, 'crate', 'crate'], [1, 0, -1, -1, 'barrel', 'barrelGreen'],
      [2, 1, 1, -1, 'crate', 'crateDark'], [3, 2, -1, 1, 'crate', 'crate'],
      [1, 3, 1, -1, 'crate', 'crateDark'], [2, 3, -1, 1, 'barrel', 'barrelRed'],
      [0, 2, 1, -1, 'crate', 'crate'], [3, 1, -1, 1, 'barrel', 'barrelBlue'],
    ].forEach((s) => addCorner(...s));
    this._addStall(-36, 46.9, true, 'awningOchre');
    this._addStall(36, -46.9, true, 'awningBlue');
    this._addParasol(-41, 46.7, 'awningRed');
    this._addParasol(41, -46.7, 'awningBlue');
    this._addTree(-46.4, 0, 'palm_tall', 5.2);
    this._addTree(46.4, 0, 'palm_tall', 5.2);
    this._addSandbags(8, 46.9, 1.8, true);
  }
  // Petits amas de caisses aux coins de la rue périphérique (hors passage central).
  const cornerMat = cfg.crateMat || 'crate';
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (half - 1.55);
      const z = sz * (half - 1.55);
      this._addBreakableCrate(x, z, 0.85, 0.9, 0.85, cornerMat);
    }
  }
};
