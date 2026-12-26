// Presets de cartes : Sable II (désert côtier), Alpes de Givre (neige),
// Métropole (urbain nocturne) et Atoll Perdu (île tropicale).
// Chaque preset applique une ambiance (ciel, brouillard, lumières, teintes des
// matériaux, noms de zones) et ajoute des structures spécifiques.
import * as THREE from 'three';
import { TacticalMap } from './TacticalMap.js';
import { door, win } from './openings.js';

export const MAP_PRESETS = {
  sable: {
    id: 'sable', name: 'Sable II',
    sky: ['#2a5f9e', '#5f9ed0', '#d8c7a3', '#e6b87f', '#a68964'],
    fog: 0xdcc8a4, fogDensity: 0.0019,
    sun: 0xfff0d0, sunInt: 1.55, hemiSky: 0xcce4ff, hemiGround: 0xa88a62, hemiInt: 0.88,
    ambient: 0xfff1dc, ambientInt: 0.52, fill: 0x9bc2ea, fillInt: 0.35,
    groundTint: null, water: 0x2f7392, waterDeep: 0x1f5875,
    zoneNames: {},
  },
  neige: {
    id: 'neige', name: 'Alpes de Givre',
    sky: ['#1e3a5f', '#6fa3d6', '#dbe9f5', '#f2f7fb', '#c9d8e6'],
    fog: 0xdbe7f2, fogDensity: 0.0024,
    sun: 0xeaf2ff, sunInt: 1.35, hemiSky: 0xdcecff, hemiGround: 0x9fb0c0, hemiInt: 0.95,
    ambient: 0xeaf2ff, ambientInt: 0.6, fill: 0x9bc2ea, fillInt: 0.4,
    groundTint: 0xdfe8f0, water: 0x6fa8c8, waterDeep: 0x3f7fa0,
    zoneNames: {
      'Plage': 'Lac Gelé', 'Mer': 'Glacier', 'Désert': 'Toundra', 'Sable II': 'Alpes de Givre',
      'Collines': 'Station', 'Sommet': 'Pic Blanc', 'Dunes Nord': 'Crêtes Nord',
    },
  },
  metropole: {
    id: 'metropole', name: 'Métropole',
    sky: ['#0a1020', '#1c2a4a', '#3a4a6a', '#5a4a6a', '#2a2a3a'],
    fog: 0x1a2238, fogDensity: 0.0026,
    sun: 0xbfd4ff, sunInt: 1.0, hemiSky: 0x8fa8d8, hemiGround: 0x2a2a3a, hemiInt: 0.7,
    ambient: 0x9aa8c8, ambientInt: 0.45, fill: 0x6f8fd8, fillInt: 0.5,
    groundTint: 0x6a6f78, water: 0x1f3a5a, waterDeep: 0x102a44,
    zoneNames: {
      'Plage': 'Front de Seine', 'Mer': 'Fleuve', 'Désert': 'Banlieue', 'Sable II': 'Métropole',
      'Collines': 'Belleville', 'Dunes Nord': 'Quartier Nord',
    },
  },
  atoll: {
    id: 'atoll', name: 'Atoll Perdu',
    sky: ['#1a7fc4', '#5fc0e8', '#c8f0f0', '#ffe8b0', '#7fd0c0'],
    fog: 0xc8f0e8, fogDensity: 0.0016,
    sun: 0xfff8e0, sunInt: 1.7, hemiSky: 0xd8f8ff, hemiGround: 0x6fa87a, hemiInt: 0.95,
    ambient: 0xfff8e8, ambientInt: 0.55, fill: 0x8fe0d8, fillInt: 0.4,
    groundTint: 0xe8d8a8, water: 0x2fb8c8, waterDeep: 0x1a7f9a,
    zoneNames: {
      'Plage': 'Lagon', 'Mer': 'Océan', 'Désert': 'Jungle', 'Sable II': 'Atoll Perdu',
      'Collines': 'Volcan', 'Dunes Nord': 'Récifs Nord',
    },
  },
};

function makeThemedSky(colors) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, colors[0]);
  grad.addColorStop(0.38, colors[1]);
  grad.addColorStop(0.55, colors[2]);
  grad.addColorStop(0.62, colors[3]);
  grad.addColorStop(1.0, colors[4]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const sun = ctx.createRadialGradient(360, 78, 8, 360, 78, 95);
  sun.addColorStop(0, 'rgba(255,250,225,0.95)');
  sun.addColorStop(0.25, 'rgba(255,232,175,0.45)');
  sun.addColorStop(1, 'rgba(255,232,175,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(255, 248, 232, 0.18)';
  for (let i = 0; i < 14; i++) {
    const x = (i * 61) % 512;
    const y = 34 + (i % 5) * 16;
    ctx.beginPath();
    ctx.ellipse(x, y, 36 + (i % 3) * 18, 6 + (i % 2) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

TacticalMap.prototype._applyMapTheme = function () {
  const preset = MAP_PRESETS[this.mapId] || MAP_PRESETS.sable;
  this.mapPreset = preset;
  if (preset.id === 'sable') return;

  // Ciel, brouillard et éclairage
  if (this.skyMesh) {
    const old = this.skyMesh.material.map;
    this.skyMesh.material.map = makeThemedSky(preset.sky);
    this.skyMesh.material.needsUpdate = true;
    old?.dispose?.();
  }
  if (this.scene.fog) {
    this.scene.fog.color.setHex(preset.fog);
    this.scene.fog.density = preset.fogDensity;
  }
  if (this.sun) {
    this.sun.color.setHex(preset.sun);
    this.sun.intensity = preset.sunInt;
  }
  if (this.hemiLight) {
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiInt;
  }
  if (this.ambientLight) {
    this.ambientLight.color.setHex(preset.ambient);
    this.ambientLight.intensity = preset.ambientInt;
  }
  if (this.fillLight) {
    this.fillLight.color.setHex(preset.fill);
    this.fillLight.intensity = preset.fillInt;
  }

  // Teintes des matériaux du monde
  const mc = this.matCache;
  if (preset.groundTint != null) {
    for (const key of ['sandGround', 'hillTop', 'sidewalk', 'concreteFlat', 'groundGravel', 'groundRock']) {
      if (mc[key]?.color) mc[key].color.setHex(preset.groundTint);
    }
    if (mc.groundGrass?.color) mc.groundGrass.color.setHex(preset.id === 'neige' ? 0xa8bcc8 : preset.id === 'atoll' ? 0x5fa85a : 0x5a6a5a);
    if (mc.groundDirt?.color) mc.groundDirt.color.setHex(preset.id === 'neige' ? 0xc8d4dc : preset.id === 'atoll' ? 0xb8a878 : 0x5a5f68);
    if (mc.cliff?.color) mc.cliff.color.setHex(preset.id === 'neige' ? 0xb8c8d8 : preset.id === 'atoll' ? 0x8a8a78 : 0x5a6070);
    if (mc.roof?.color) mc.roof.color.setHex(preset.id === 'neige' ? 0xd8e2ea : preset.id === 'atoll' ? 0xb89a78 : 0x4a5058);
    if (mc.asphalt?.color) mc.asphalt.color.setHex(preset.id === 'metropole' ? 0x2a2e36 : 0x565a60);
  }
  if (mc.water?.color) mc.water.color.setHex(preset.water);
  if (mc.waterDeep?.color) mc.waterDeep.color.setHex(preset.waterDeep);

  // Noms de zones thématiques
  for (const z of this.zones) {
    if (preset.zoneNames[z.name]) z.name = preset.zoneNames[z.name];
  }

  // Structures spécifiques à chaque carte
  if (preset.id === 'neige') this._buildSnowExtras();
  else if (preset.id === 'metropole') this._buildMetropoleExtras();
  else if (preset.id === 'atoll') this._buildAtollExtras();
};

// Alpes de Givre : lacs gelés, refuges, sapins enneigés
TacticalMap.prototype._buildSnowExtras = function () {
  // Lac gelé
  this._addBox(-70, 0.05, 248, 24, 0.04, 10, 'water', { collide: false, castShadow: false, radar: false, shootable: false });
  // Refuges de montagne
  for (const [cx, cz, w, d] of [[-180, 246, 12, 9], [188, 246, 12, 9], [0, 240, 9, 7]]) {
    this._roomShell(cx, cz, w, d, 3.4, 'wallSandstone', {
      s: [door(cx, 1.8), win(cx - 3, 1.4, 1.0, 2.2)],
      n: [win(cx, 1.4, 1.0, 2.2)],
      w: [win(cz, 1.4, 1.0, 2.2)],
      e: [win(cz, 1.4, 1.0, 2.2)],
    }, { tag: 'cabin' });
    this._addBox(cx - 2, 0, cz + 1.5, 1.4, 0.8, 1.0, 'woodDark', { radar: false });
    this._addBreakableCrate(cx + 2, cz - 1, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 3.2);
  }
  // Sapins et congères
  for (const [x, z, h] of [
    [-200, 250, 6.5], [-160, 252, 5.8], [-90, 240, 6.2], [-40, 252, 6.8], [30, 252, 6.0],
    [80, 248, 6.4], [120, 252, 5.8], [160, 252, 6.6], [210, 250, 6.0], [-210, 200, 6.2],
    [200, 200, 6.4], [-190, 160, 5.8], [190, 150, 6.0],
  ]) {
    this._addTree(x, z, 'q_pine_1', h);
  }
  for (const [x, z, w, d] of [[-150, 250, 8, 3], [60, 252, 10, 3], [-10, 238, 6, 2.5], [140, 252, 7, 2.5]]) {
    this._addBox(x, 0, z, w, 0.5, d, 'sandbag', { collide: false, shootable: false, radar: false, castShadow: false });
  }
};

// Métropole : tours supplémentaires, enseignes lumineuses, lampadaires
TacticalMap.prototype._buildMetropoleExtras = function () {
  const towers = [
    ['bld_tower_a', 200, 180, 26], ['bld_tower_b', -200, 180, 24],
    ['bld_tower_c', 200, -180, 22], ['bld_tower_d', -200, -180, 25],
    ['bld_tower_e', 0, 180, 20], ['bld_tower_a', 200, 0, 18],
  ];
  for (const [key, x, z, h] of towers) {
    this._addProp(key, x, z, { targetH: h, rotY: 0, tag: 'tower', surface: 'stone' });
  }
  // Enseignes néon
  const neon = [
    ['HÔTEL', 200, 12, 180, 0, 'rgba(200,40,120,0.92)', '#ffe6f4', '#ff5aa8'],
    ['BANQUE', -200, 12, 180, Math.PI, 'rgba(40,120,200,0.92)', '#e6f4ff', '#5ca9e6'],
    ['MARCHÉ', 0, 12, 180, Math.PI, 'rgba(200,160,40,0.92)', '#fff6d6', '#ffd75e'],
    ['HÔTEL', 200, 12, -180, 0, 'rgba(200,40,120,0.92)', '#ffe6f4', '#ff5aa8'],
    ['BANQUE', -200, 12, -180, Math.PI, 'rgba(40,120,200,0.92)', '#e6f4ff', '#5ca9e6'],
  ];
  for (const [text, x, y, z, ry, bg, fg, border] of neon) {
    this._addSign(text, x, y, z, ry, bg, fg, border, 1.4);
  }
  for (const [x, z] of [[-180, 230], [180, 230], [-180, -230], [180, -230], [0, 230]]) {
    this._addToonLamp(x, z, 0);
  }
};

// Atoll Perdu : paillotes, pontons, palmiers et lagons
TacticalMap.prototype._buildAtollExtras = function () {
  // Paillotes supplémentaires sur la plage
  for (const [cx, cz] of [[-180, -138], [130, -138], [-90, -138]]) {
    this._roomShell(cx, cz, 7, 6, 3.0, 'wallAccent', {
      n: [door(cx, 1.7)],
      s: [win(cx, 1.4, 1.2, 2.1)],
      w: [],
      e: [],
    }, { tag: 'hut' });
    this._addBox(cx + 2, 0, cz - 1.2, 0.9, 0.5, 1.6, 'crateDark', { radar: false });
    this._addCeilingLamp(cx, cz, 2.8);
  }
  // Pontons en bois vers le lagon
  for (const [x, z, w, d] of [[-180, -155, 3.2, 22], [130, -155, 3.2, 22], [-90, -153, 3.0, 16]]) {
    this._addBox(x, 0, z, w, 0.26, d, 'deckWood', { tag: 'pier', radar: false });
  }
  // Palmiers et rochers tropicaux
  for (const [x, z, h] of [
    [-210, -140, 5.0], [-160, -142, 4.8], [-110, -140, 5.2], [-60, -142, 4.6], [20, -140, 5.0],
    [70, -142, 4.8], [115, -140, 5.2], [160, -142, 4.8], [200, -140, 5.0],
  ]) {
    this._addTree(x, z, 'palm_tall', h);
  }
  for (const [x, z, len] of [[-200, -150, 4.0], [170, -150, 3.6], [-40, -150, 3.2]]) {
    this._addProp('q_rock_1', x, z, { targetLen: len, rotY: 0.4, baseY: 0.05, tag: 'rock', surface: 'stone' });
  }
};
