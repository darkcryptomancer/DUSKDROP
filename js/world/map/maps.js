// Cartes jouables : Sable II (carte historique) + trois cartes réellement
// distinctes (Alpes de Givre, Métropole, Atoll Perdu) avec leur propre plan :
// sol, rues, bâtiments, points d'intérêt, spawns, sites et graphe de navigation.
import * as THREE from 'three';
import { TacticalMap } from './TacticalMap.js';
import { door, win, lockedDoor } from './openings.js';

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
    zoneNames: {},
  },
  metropole: {
    id: 'metropole', name: 'Métropole',
    sky: ['#0a1020', '#1c2a4a', '#3a4a6a', '#5a4a6a', '#2a2a3a'],
    fog: 0x1a2238, fogDensity: 0.0026,
    sun: 0xbfd4ff, sunInt: 1.0, hemiSky: 0x8fa8d8, hemiGround: 0x2a2a3a, hemiInt: 0.7,
    ambient: 0x9aa8c8, ambientInt: 0.45, fill: 0x6f8fd8, fillInt: 0.5,
    groundTint: 0x6a6f78, water: 0x1f3a5a, waterDeep: 0x102a44,
    zoneNames: {},
  },
  atoll: {
    id: 'atoll', name: 'Atoll Perdu',
    sky: ['#1a7fc4', '#5fc0e8', '#c8f0f0', '#ffe8b0', '#7fd0c0'],
    fog: 0xc8f0e8, fogDensity: 0.0016,
    sun: 0xfff8e0, sunInt: 1.7, hemiSky: 0xd8f8ff, hemiGround: 0x6fa87a, hemiInt: 0.95,
    ambient: 0xfff8e8, ambientInt: 0.55, fill: 0x8fe0d8, fillInt: 0.4,
    groundTint: 0xe8d8a8, water: 0x2fb8c8, waterDeep: 0x1a7f9a,
    zoneNames: {},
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

// Applique uniquement l'ambiance (ciel, brouillard, lumières, teintes) :
// le plan de chaque carte est construit par _buildCustomMap.
TacticalMap.prototype._applyMapTheme = function () {
  const preset = MAP_PRESETS[this.mapId] || MAP_PRESETS.sable;
  this.mapPreset = preset;
  if (preset.id === 'sable') return;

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
};

// ---------------------------------------------------------------------------
// Briques communes aux cartes personnalisées
// ---------------------------------------------------------------------------
TacticalMap.prototype._buildCustomGround = function (size, matKey = 'sandGround', wallMat = 'wallSandstone', wallH = 6) {
  const groundGeo = new THREE.PlaneGeometry(size * 1.25, size * 1.25);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, this.matCache[matKey]);
  ground.receiveShadow = true;
  ground.userData.surface = 'sand';
  ground.material.polygonOffset = true;
  ground.material.polygonOffsetFactor = 0;
  ground.material.polygonOffsetUnits = 8;
  this.group.add(ground);
  this.shootMeshes.push(ground);
  const half = size / 2 + 1;
  const span = size + 4;
  this._addBox(-half, 0, 0, 2, wallH, span, wallMat, { radar: false });
  this._addBox(half, 0, 0, 2, wallH, span, wallMat, { radar: false });
  this._addBox(0, 0, -half, span, wallH, 2, wallMat, { radar: false });
  this._addBox(0, 0, half, span, wallH, 2, wallMat, { radar: false });
};

TacticalMap.prototype._addRoad = function (x, z, w, d, mat = 'asphalt') {
  this._addBox(x, 0.01, z, w, 0.02, d, mat, { collide: false, castShadow: false, radar: false });
};

TacticalMap.prototype._addWalk = function (x, z, w, d) {
  this._addBox(x, 0.02, z, w, 0.07, d, 'sidewalk', { collide: false, castShadow: false, radar: false });
};

TacticalMap.prototype._addWater = function (x, z, w, d) {
  this._addBox(x, 0.04, z, w, 0.05, d, 'water', { collide: false, castShadow: false, radar: false, shootable: false });
};

// Boutique en jeu (buy station) : petit comptoir avec écran vert et auvent.
TacticalMap.prototype._addBuyStation = function (x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.9), this.matCache.woodDark);
  counter.position.y = 0.5;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.06), this.matCache.metalDark);
  frame.position.set(0, 1.45, -0.14);
  g.add(frame);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.08), new THREE.MeshBasicMaterial({ color: 0x7ee787 }));
  screen.position.set(0, 1.45, -0.1);
  g.add(screen);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.4), this.matCache.awningBlue);
  roof.position.set(0, 2.25, 0);
  roof.castShadow = true;
  g.add(roof);
  for (const sx of [-1.05, 1.05]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), this.matCache.metalDark);
    post.position.set(sx, 1.1, 0.45);
    g.add(post);
  }
  this.group.add(g);
  this.colliders.push({
    minX: x - 1.1, maxX: x + 1.1, minY: 0, maxY: 1.1,
    minZ: z - 0.45, maxZ: z + 0.45, tag: 'shop', isCrate: false,
  });
  // Auvent du comptoir : on passe dessous, mais un saut ne le traverse plus.
  this.colliders.push({
    minX: x - 1.3, maxX: x + 1.3, minY: 2.25, maxY: 2.37,
    minZ: z - 0.7, maxZ: z + 0.7, tag: 'shop_roof', isCrate: false,
  });
  this._addSign('SHOP', x, 2.75, z - 0.55, Math.PI, 'rgba(20,60,40,0.94)', '#eafff2', '#7ee787', 0.35);
  this.buyStations.push({ x, z, y: 0, pos: new THREE.Vector3(x, 0, z), mesh: g });
};

TacticalMap.prototype._buildBuyStations = function () {
  const spots = this.buyStationSpots || {
    sable: [[10, -14], [-60, 54], [104, 4], [-42, -118]],
    neige: [[10, 50], [-70, 40], [70, 40], [10, -80]],
    metropole: [[10, 10], [-70, 10], [70, -10], [10, 70]],
    atoll: [[10, 50], [-60, 10], [60, 10], [10, -50]],
  }[this.mapId] || [];
  for (const s of spots) this._addBuyStation(s[0], s[1], s[2] || 0);
};

TacticalMap.prototype._buildCustomMap = function (mapId) {
  if (mapId === 'neige') this._buildMapNeige();
  else if (mapId === 'metropole') this._buildMapMetropole();
  else if (mapId === 'atoll') this._buildMapAtoll();
  else this._buildMapNeige();
};

// ===========================================================================
// ALPES DE GIVRE — station de montagne enneigée (300 × 300 m)
// ===========================================================================
TacticalMap.prototype._buildMapNeige = function () {
  this.bounds = { minX: -150, maxX: 150, minZ: -150, maxZ: 150 };
  this.spawns = {
    CT: [new THREE.Vector3(-20, 0, -120), new THREE.Vector3(-10, 0, -120), new THREE.Vector3(-30, 0, -120), new THREE.Vector3(-20, 0, -112)],
    T: [new THREE.Vector3(20, 0, 120), new THREE.Vector3(10, 0, 120), new THREE.Vector3(30, 0, 120), new THREE.Vector3(20, 0, 112)],
    BR: [
      new THREE.Vector3(-120, 0, -120), new THREE.Vector3(120, 0, -120), new THREE.Vector3(-120, 0, 120), new THREE.Vector3(120, 0, 120),
      new THREE.Vector3(0, 0, 12), new THREE.Vector3(-60, 0, 0), new THREE.Vector3(60, 0, 0), new THREE.Vector3(0, 0, -80),
      new THREE.Vector3(0, 0, 80), new THREE.Vector3(-100, 0, 0), new THREE.Vector3(100, 0, 0), new THREE.Vector3(-60, 0, 100),
      new THREE.Vector3(60, 0, 100), new THREE.Vector3(-60, 0, -100), new THREE.Vector3(60, 0, -100),
    ],
  };
  this.bombSites = [
    { id: 'A', label: 'Site A — Station', center: new THREE.Vector3(0, 0, 75), radius: 8.0 },
    { id: 'B', label: 'Site B — Téléphérique', center: new THREE.Vector3(0, 0, -105), radius: 8.0 },
  ];
  this.poiNodes = ['station', 'refuge_w', 'refuge_e', 'ski_rental', 'cafe', 'cable', 'lake', 'bunker', 'ramp', 'center', 'north_gate', 'south_gate', 'east_gate', 'west_gate'];
  this.zones = [
    { name: 'Station', minX: -20, maxX: 20, minZ: 62, maxZ: 88 },
    { name: 'Refuge Ouest', minX: -96, maxX: -74, minZ: 56, maxZ: 74 },
    { name: 'Refuge Est', minX: 74, maxX: 96, minZ: 56, maxZ: 74 },
    { name: 'Location de skis', minX: -92, maxX: -68, minZ: -70, maxZ: -50 },
    { name: 'Café de la station', minX: 68, maxX: 92, minZ: -70, maxZ: -50 },
    { name: 'Téléphérique', minX: -14, maxX: 14, minZ: -116, maxZ: -94 },
    { name: 'Lac Gelé', minX: -98, maxX: -32, minZ: -58, maxZ: -12 },
    { name: 'Bunker', minX: -108, maxX: -92, minZ: -116, maxZ: -102 },
    { name: 'Tremplin', minX: 50, maxX: 70, minZ: 4, maxZ: 36 },
    { name: 'Place Centrale', minX: -14, maxX: 14, minZ: -14, maxZ: 14 },
    { name: 'Alpes de Givre', minX: -150, maxX: 150, minZ: -150, maxZ: 150 },
  ];

  this._buildCustomGround(300, 'sandGround', 'wallSandstone', 7);
  // Routes : axe N-S (coupé par la station) et axe E-O
  this._addRoad(0, -37.5, 10, 195);   // z[-135, 60]
  this._addRoad(0, 110.5, 10, 49);    // z[86, 135]
  this._addRoad(0, 0, 270, 10);
  this._addWalk(-6.5, -37.5, 2, 195);
  this._addWalk(6.5, -37.5, 2, 195);
  this._addWalk(-6.5, 110.5, 2, 49);
  this._addWalk(6.5, 110.5, 2, 49);
  this._addWalk(0, -6.5, 270, 2);
  this._addWalk(0, 6.5, 270, 2);
  for (let z = -120; z <= 120; z += 12) {
    if (Math.abs(z) < 8 || (z > 58 && z < 90)) continue;
    this._addMark(0, z, 0.16, 2.4, 'markYellow');
  }
  for (let x = -120; x <= 120; x += 12) {
    if (Math.abs(x) < 8) continue;
    this._addMark(x, 0, 2.4, 0.16, 'markYellow');
  }

  // Lac gelé à l'ouest + ponton
  this._addWater(-65, -35, 64, 42);
  this._addBox(-65, 0.06, -35, 64, 0.02, 42, 'windowGlass', { collide: false, castShadow: false, radar: false, shootable: false });
  this._addBox(-33, 0, -35, 3.2, 0.26, 20, 'deckWood', { tag: 'pier', radar: false });
  this._addBox(-65, 0, -56, 4.0, 0.26, 8, 'deckWood', { tag: 'pier', radar: false });

  // ===== STATION (bâtiment principal à étage) =====
  {
    const cx = 0, cz = 75, w = 34, d = 22;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallSandstone', {
      s: [door(cx, 2.4), win(cx - 10, 2.0), win(cx + 10, 2.0)],
      n: [win(cx - 10, 2.0), win(cx + 10, 2.0), lockedDoor(cx, 1.6)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, {
      s: [win(cx - 10, 2.0), win(cx + 10, 2.0)],
      n: [win(cx - 10, 2.0), win(cx + 10, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'station' });
    // Rez-de-chaussée : accueil (pièce ouest), casiers, bancs et caisses (hall)
    this._addBox(cx - 12.5, 0, cz - 5, 5.0, 1.05, 1.2, 'woodDark', { radar: false });
    this._addBox(cx - 15.5, 0, cz + 7.2, 1.0, 2.0, 4.5, 'metal', { radar: false });
    this._addBox(cx - 3, 0, cz - 7.5, 4.0, 0.5, 0.9, 'woodDark', { radar: false });
    this._addBox(cx - 3, 0, cz + 7.5, 4.0, 0.5, 0.9, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 6, cz + 2, 1.1, 1.1, 1.1, 'crate');
    this._addBreakableCrate(cx - 6, cz + 3.2, 1.0, 0.9, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 4, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage 1 : dortoirs (lits dans les pièces), casiers, table
    const uy = b.slabTop;
    for (const [bx, bz] of [
      [cx - 14.6, cz - 5.2], [cx - 11.9, cz - 5.2],
      [cx - 14.6, cz + 1.5], [cx - 11.9, cz + 1.5],
    ]) {
      this._addBox(bx, uy, bz, 2.2, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx, uy + 1.0, bz, 2.2, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx - 1.0, uy, bz, 0.12, 1.5, 1.0, 'metalDark', { radar: false });
      this._addBox(bx + 1.0, uy, bz, 0.12, 1.5, 1.0, 'metalDark', { radar: false });
    }
    this._addBox(cx - 12.3, uy, cz + 6.5, 5.0, 1.9, 0.8, 'metal', { radar: false });
    this._addBox(cx + 3, uy, cz - 1, 3.2, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 4, cz - 2, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 12, cz + 5, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 4, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('STATION', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(30,55,85,0.94)', '#eaf4ff', '#8fc8ff', 0.9);
  }

  // ===== REFUGES OUEST / EST =====
  for (const [cx, cz, name] of [[-85, 65, 'REFUGE'], [85, 65, 'REFUGE']]) {
    const b = this._roomShell(cx, cz, 18, 14, 4.0, 'wallSandstone', {
      s: [door(cx, 1.9), win(cx - 5, 1.6), win(cx + 5, 1.6)],
      n: [win(cx - 5, 1.6), win(cx + 5, 1.6)],
      w: [win(cz, 1.6)],
      e: [win(cz, 1.6)],
    }, { tag: 'refuge' });
    this._addBox(cx - 5, 0, cz - 3.5, 3.0, 0.5, 0.9, 'woodDark', { radar: false });
    this._addBox(cx + 5, 0, cz + 3.5, 1.6, 1.2, 1.6, 'crate', { radar: false });
    this._addBreakableCrate(cx - 4, cz + 3, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 3.8);
    this._addLadder(b.x1, cz, 1, 0, 4.3);
    this._addSign(name, cx, 3.2, cz - 7.22, Math.PI, 'rgba(30,55,85,0.94)', '#eaf4ff', '#8fc8ff', 0.65);
  }

  // ===== LOCATION DE SKIS (ouest) =====
  {
    const cx = -80, cz = -60;
    const b = this._roomShell(cx, cz, 20, 16, 4.2, 'wallPlaster', {
      s: [win(cx - 5, 1.8), win(cx + 5, 1.8)],
      n: [win(cx - 5, 1.8), win(cx + 5, 1.8)],
      w: [win(cz, 1.8)],
      e: [door(cz, 2.0)],
    }, { tag: 'shop' });
    this._addBox(cx - 7, 0, cz - 5, 1.0, 2.0, 6.0, 'metal', { radar: false });
    this._addBox(cx - 7, 0, cz + 4, 1.0, 2.0, 4.0, 'metal', { radar: false });
    this._addBox(cx + 2, 0, cz - 5, 4.0, 1.0, 1.0, 'woodDark', { radar: false });
    this._addBreakableCrate(cx + 4, cz + 4, 1.1, 1.1, 1.1, 'crate');
    this._addCeilingLamp(cx, cz, 4.0);
    this._addLadder(b.x1, cz, 1, 0, 4.5);
    this._addSign('LOCATION', cx, 3.3, cz - 8.22, Math.PI, 'rgba(70,55,20,0.94)', '#fff2d6', '#e5a93c', 0.65);
  }

  // ===== CAFÉ DE LA STATION (est) =====
  {
    const cx = 80, cz = -60;
    const b = this._roomShell(cx, cz, 20, 16, 4.2, 'wallAccent', {
      s: [win(cx - 5, 1.8), win(cx + 5, 1.8)],
      n: [win(cx - 5, 1.8), win(cx + 5, 1.8)],
      w: [door(cz, 2.0)],
      e: [win(cz, 1.8)],
    }, { tag: 'cafe' });
    this._addBox(cx + 6, 0, cz, 1.2, 1.05, 6.0, 'woodDark', { radar: false });
    this._addBox(cx - 5, 0, cz - 4, 1.4, 0.95, 1.4, 'crateDark', { radar: false });
    this._addBox(cx - 5, 0, cz + 4, 1.4, 0.95, 1.4, 'crateDark', { radar: false });
    this._addBreakableCrate(cx + 2, cz + 5, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 4.0);
    this._addLadder(b.x1, cz, 1, 0, 4.5);
    this._addSign('CAFÉ', cx, 3.3, cz - 8.22, Math.PI, 'rgba(120,70,25,0.92)', '#fff2d6', '#e5a93c', 0.65);
  }

  // ===== GARE DU TÉLÉPHÉRIQUE =====
  {
    const cx = 0, cz = -105;
    const b = this._roomShell(cx, cz, 24, 18, 5.0, 'wallPlaster', {
      s: [win(cx - 7, 2.0), win(cx + 7, 2.0)],
      n: [door(cx, 2.4), win(cx - 7, 2.0), win(cx + 7, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'cable' });
    this._addBox(cx - 8, 0, cz - 4, 3.0, 1.6, 3.0, 'metal', { radar: false });
    this._addBox(cx + 8, 0, cz - 4, 3.0, 1.6, 3.0, 'metal', { radar: false });
    this._addBox(cx, 0, cz + 5, 5.0, 1.0, 1.2, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 6, cz + 4, 1.1, 1.1, 1.1, 'crate');
    this._addCeilingLamp(cx - 6, cz, 4.8);
    this._addCeilingLamp(cx + 6, cz, 4.8);
    this._addLadder(b.x1, cz, 1, 0, 5.3);
    this._addSign('TÉLÉPHÉRIQUE', cx, 4.0, cz - 9.22, Math.PI, 'rgba(30,55,85,0.94)', '#eaf4ff', '#8fc8ff', 0.8);
    // Pylônes et câbles du téléphérique
    for (const pz of [-125, -75, -25, 25]) {
      this._addBox(cx, 0, pz, 1.2, 12, 1.2, 'metalDark', { tag: 'pylon', radar: false });
      this._addBox(cx, 11.5, pz, 4.0, 0.35, 0.5, 'metal', { collide: false, shootable: false, radar: false });
    }
    for (const sx of [-1.6, 1.6]) {
      this._addBox(cx + sx, 11.2, -50, 0.08, 0.08, 150, 'metalDark', { collide: false, shootable: false, radar: false, castShadow: false });
    }
  }

  // ===== BUNKER / REFUGE SUD-OUEST =====
  {
    const cx = -100, cz = -110;
    this._roomShell(cx, cz, 12, 10, 3.2, 'wallSandstone', {
      s: [win(cx, 1.4, 1.0, 2.2)],
      n: [win(cx, 1.4, 1.0, 2.2)],
      w: [win(cz, 1.4, 1.0, 2.2)],
      e: [door(cz, 1.9)],
    }, { tag: 'bunker' });
    this._addBox(cx - 3, 0, cz + 2, 1.6, 0.9, 1.2, 'metal', { radar: false });
    this._addBreakableCrate(cx + 2, cz - 2, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 3.0);
    this._addSign('BUNKER', cx, 2.8, cz - 5.22, Math.PI, 'rgba(28,32,38,0.92)', '#e6f4ff', '#5ca9e6', 0.55);
  }

  // ===== TREMPLIN DE SAUT =====
  this._addRamp(55, 65, 8, 28, 'z', 0, 4.0, 'hillTop');
  this._addBox(60, 4.0, 33, 10, 0.3, 10, 'hillTop', { tag: 'platform', radar: false });
  this._addBox(55.2, 4.3, 33, 0.3, 1.0, 10, 'metalDark', { shootable: false, radar: false });
  this._addBox(64.8, 4.3, 33, 0.3, 1.0, 10, 'metalDark', { shootable: false, radar: false });
  this._addBreakableCrate(60, 4.3, 1.0, 1.0, 1.0, 'crate', 4.3);

  // ===== PLACE CENTRALE : statue, bancs, lampadaires =====
  this._addBox(0, 0, 0, 3.0, 0.6, 3.0, 'curb', { tag: 'monument', radar: false });
  this._addBox(0, 0.6, 0, 1.2, 2.6, 1.2, 'metal', { tag: 'monument', radar: false });
  this._addBox(0, 3.2, 0, 0.8, 0.8, 0.8, 'metalDark', { collide: false, shootable: false, radar: false });
  this._addBench(-10, -10, 0);
  this._addBench(10, -10, 0);
  this._addBench(-10, 10, 0);
  this._addBench(10, 10, 0);

  // Lampadaires le long des routes
  for (const z of [-110, -80, -50, 40, 100]) {
    this._addLamp(-7.5, z, 1, 0);
    this._addLamp(7.5, z, -1, 0);
  }
  for (const x of [-100, -60, 60, 100]) {
    this._addLamp(x, -7.5, 0, 1);
    // Lampadaire décalé à x=70 côté nord : celui de x=60, z=7.5 bouchait
    // l'entrée centrale du tremplin (x[55,65], z≥8).
    this._addLamp(x === 60 ? 70 : x, 7.5, 0, -1);
  }

  // Véhicules, conteneurs, barils, caisses
  this._addModelCar('car_suv', -4.5, 40, false);
  this._addModelCar('car_truck', 4.5, -70, false);
  this._addModelCar('car_van', 40, 4.5, true);
  this._addContainer(-40, 30, true, 'containerBlue');
  this._addContainer(40, -30, false, 'containerRed');
  this._addProp('toon_container_small', -30, -70, { targetLen: 3.0, rotY: 0, tag: 'container', surface: 'metal' });
  for (const [bx, bz] of [[-12, 55], [12, 55], [-12, -55], [12, -55], [-50, 60], [50, 60]]) {
    this._addBarrel(bx, bz, Math.random() < 0.5 ? 'barrelRed' : 'barrelBlue');
  }
  this._addSandbags(-14, 40, 3.0, true);
  this._addSandbags(14, -40, 3.0, true);
  this._addSandbags(-40, -10, 3.0, false);
  this._addSandbags(40, 10, 3.0, false);

  // Sapins, rochers, congères
  for (const [x, z, h] of [
    [-135, 135, 6.5], [-110, 135, 5.8], [-135, 110, 6.0], [135, 135, 6.4], [110, 135, 5.8], [135, 110, 6.2],
    [-135, -135, 6.6], [-110, -135, 5.8], [-135, -110, 6.0], [135, -135, 6.2], [110, -135, 5.8], [135, -110, 6.4],
    [-125, 30, 5.8], [125, 30, 6.0], [-125, -30, 6.2], [125, -30, 5.8], [-40, 125, 6.0], [40, 125, 6.2],
    [-40, -125, 5.8], [40, -125, 6.0], [-100, 90, 5.6], [100, 90, 5.8], [-100, -80, 6.0], [100, -80, 5.6],
  ]) {
    this._addTree(x, z, 'q_pine_1', h);
  }
  for (const [x, z, len] of [[-120, 80, 4.0], [120, 80, 3.6], [-120, -80, 4.2], [120, -80, 3.8], [-70, 120, 3.4], [70, 120, 3.6]]) {
    this._addProp('q_rock_1', x, z, { targetLen: len, rotY: 0.4, tag: 'rock', surface: 'stone' });
  }
  for (const [x, z, w, d] of [[-30, 100, 8, 3], [30, 100, 9, 3], [-30, -100, 7, 2.5], [30, -100, 8, 2.5]]) {
    this._addBox(x, 0, z, w, 0.5, d, 'sandbag', { collide: false, shootable: false, radar: false, castShadow: false });
  }

  // Graphe de navigation
  this.navNodeDefs = [
    { id: 'station', x: 0, z: 75 }, { id: 'station_front', x: 0, z: 58 },
    { id: 'refuge_w', x: -85, z: 65 }, { id: 'refuge_w_front', x: -85, z: 50 },
    { id: 'refuge_e', x: 85, z: 65 }, { id: 'refuge_e_front', x: 85, z: 50 },
    { id: 'ski_rental', x: -80, z: -60 }, { id: 'ski_front', x: -80, z: -44 },
    { id: 'cafe', x: 80, z: -60 }, { id: 'cafe_front', x: 80, z: -44 },
    { id: 'cable', x: 0, z: -105 }, { id: 'cable_front', x: 0, z: -88 },
    { id: 'lake', x: -65, z: -35 }, { id: 'lake_east', x: -30, z: -35 },
    { id: 'bunker', x: -100, z: -110 }, { id: 'bunker_front', x: -100, z: -94 },
    { id: 'ramp', x: 60, z: 20 }, { id: 'ramp_front', x: 60, z: 4 },
    { id: 'center', x: 0, z: 0 }, { id: 'mid_n', x: 0, z: 40 }, { id: 'mid_s', x: 0, z: -50 },
    { id: 'mid_e', x: 40, z: 0 }, { id: 'mid_w', x: -40, z: 0 },
    { id: 'north_gate', x: 0, z: 130 }, { id: 'south_gate', x: 0, z: -130 },
    { id: 'east_gate', x: 130, z: 0 }, { id: 'west_gate', x: -130, z: 0 },
    { id: 'nw', x: -110, z: 110 }, { id: 'ne', x: 110, z: 110 },
    { id: 'sw', x: -110, z: -110 }, { id: 'se', x: 110, z: -110 },
  ];
  this.navEdgeDefs = [
    ['station', 'station_front'], ['station_front', 'mid_n'], ['mid_n', 'center'],
    ['refuge_w', 'refuge_w_front'], ['refuge_w_front', 'mid_w'], ['refuge_e', 'refuge_e_front'], ['refuge_e_front', 'mid_e'],
    ['ski_rental', 'ski_front'], ['ski_front', 'mid_w'], ['cafe', 'cafe_front'], ['cafe_front', 'mid_e'],
    ['cable', 'cable_front'], ['cable_front', 'mid_s'], ['mid_s', 'center'],
    ['lake', 'lake_east'], ['lake_east', 'mid_w'], ['lake', 'bunker'], ['bunker', 'bunker_front'], ['bunker_front', 'sw'],
    ['ramp', 'ramp_front'], ['ramp_front', 'mid_e'], ['mid_e', 'east_gate'], ['mid_w', 'west_gate'],
    ['center', 'north_gate'], ['center', 'south_gate'],
    ['north_gate', 'nw'], ['north_gate', 'ne'], ['south_gate', 'sw'], ['south_gate', 'se'],
    ['nw', 'refuge_w'], ['ne', 'refuge_e'], ['sw', 'bunker'], ['se', 'cafe'],
    ['refuge_w', 'refuge_e'], ['refuge_w', 'nw'], ['refuge_e', 'ne'],
    ['mid_n', 'refuge_w_front'], ['mid_n', 'refuge_e_front'],
    ['mid_s', 'ski_front'], ['mid_s', 'cafe_front'],
    ['mid_w', 'lake_east'], ['mid_e', 'ramp_front'],
  ];
};

// ===========================================================================
// MÉTROPOLE — centre urbain dense (320 × 320 m)
// ===========================================================================
TacticalMap.prototype._buildMapMetropole = function () {
  this.bounds = { minX: -160, maxX: 160, minZ: -160, maxZ: 160 };
  this.spawns = {
    CT: [new THREE.Vector3(-100, 0, -130), new THREE.Vector3(-90, 0, -130), new THREE.Vector3(-110, 0, -130), new THREE.Vector3(-100, 0, -122)],
    T: [new THREE.Vector3(100, 0, 130), new THREE.Vector3(90, 0, 130), new THREE.Vector3(110, 0, 130), new THREE.Vector3(100, 0, 122)],
    BR: [
      new THREE.Vector3(-120, 0, -120), new THREE.Vector3(120, 0, -120), new THREE.Vector3(-120, 0, 120), new THREE.Vector3(120, 0, 120),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-90, 0, 0), new THREE.Vector3(90, 0, 0), new THREE.Vector3(0, 0, -90),
      new THREE.Vector3(0, 0, 90), new THREE.Vector3(-45, 0, -45), new THREE.Vector3(45, 0, -45), new THREE.Vector3(-45, 0, 45),
      new THREE.Vector3(45, 0, 45), new THREE.Vector3(-120, 0, 0), new THREE.Vector3(120, 0, 0), new THREE.Vector3(0, 0, -135),
      new THREE.Vector3(0, 0, 135), new THREE.Vector3(-100, 0, 100), new THREE.Vector3(100, 0, 100), new THREE.Vector3(-100, 0, -100),
      new THREE.Vector3(100, 0, -100),
    ],
  };
  this.bombSites = [
    { id: 'A', label: 'Site A — Place Centrale', center: new THREE.Vector3(0, 0, 0), radius: 8.0 },
    { id: 'B', label: 'Site B — Banque', center: new THREE.Vector3(45, 0, 45), radius: 8.0 },
  ];
  this.poiNodes = ['plaza', 'hotel', 'bank', 'police', 'mall', 'tower_w', 'residence', 'station', 'pharmacy', 'school', 'parking', 'north_gate', 'south_gate', 'east_gate', 'west_gate', 'nw', 'ne', 'sw', 'se'];
  this.zones = [
    { name: 'Place Centrale', minX: -12, maxX: 12, minZ: -12, maxZ: 12 },
    { name: 'Hôtel', minX: -62, maxX: -28, minZ: 30, maxZ: 60 },
    { name: 'Banque', minX: 28, maxX: 62, minZ: 30, maxZ: 60 },
    { name: 'Commissariat', minX: -62, maxX: -28, minZ: -60, maxZ: -30 },
    { name: 'Marché', minX: 28, maxX: 62, minZ: -60, maxZ: -30 },
    { name: 'Bureaux', minX: -150, maxX: -120, minZ: 30, maxZ: 60 },
    { name: 'Résidence', minX: 120, maxX: 150, minZ: 30, maxZ: 60 },
    { name: 'Gare', minX: -150, maxX: -120, minZ: -60, maxZ: -30 },
    { name: 'Pharmacie', minX: 120, maxX: 150, minZ: -60, maxZ: -30 },
    { name: 'École', minX: 30, maxX: 60, minZ: 112, maxZ: 140 },
    { name: 'Parking', minX: -65, maxX: -25, minZ: -136, maxZ: -114 },
    { name: 'Métropole', minX: -160, maxX: 160, minZ: -160, maxZ: 160 },
  ];

  this._buildCustomGround(320, 'sandGround', 'wallPlaster', 8);
  // Grille de rues : 3 axes verticaux + 3 axes horizontaux
  for (const x of [-90, 0, 90]) {
    this._addRoad(x, 0, 12, 310);
    this._addWalk(x - 7.5, 0, 2.2, 310);
    this._addWalk(x + 7.5, 0, 2.2, 310);
  }
  for (const z of [-90, 0, 90]) {
    this._addRoad(0, z, 310, 12);
    this._addWalk(0, z - 7.5, 310, 2.2);
    this._addWalk(0, z + 7.5, 310, 2.2);
  }
  // Marquages routiers
  for (const x of [-90, 0, 90]) {
    for (let z = -140; z <= 140; z += 12) {
      if (Math.abs(z) < 10 || Math.abs(Math.abs(z) - 90) < 10) continue;
      this._addMark(x, z, 0.16, 2.6, 'markYellow');
    }
  }
  for (const z of [-90, 0, 90]) {
    for (let x = -140; x <= 140; x += 12) {
      if (Math.abs(x) < 10 || Math.abs(Math.abs(x) - 90) < 10) continue;
      this._addMark(x, z, 2.6, 0.16, 'markYellow');
    }
  }

  // ===== PLACE CENTRALE : fontaine + statue + néons =====
  this._addBox(0, 0, 0, 10, 0.5, 10, 'curb', { tag: 'fountain', radar: false });
  this._addBox(0, 0.5, 0, 6, 0.8, 6, 'water', { collide: false, shootable: false, radar: false });
  this._addBox(0, 0.5, 0, 1.4, 3.2, 1.4, 'metal', { tag: 'monument', radar: false });
  this._addBox(0, 3.7, 0, 0.9, 0.9, 0.9, 'metalDark', { collide: false, shootable: false, radar: false });
  this._addBench(-9, -9, 0);
  this._addBench(9, -9, 0);
  this._addBench(-9, 9, 0);
  this._addBench(9, 9, 0);
  this._addSign('MÉTROPOLE', 0, 6.5, -10.5, 0, 'rgba(200,40,120,0.92)', '#ffe6f4', '#ff5aa8', 1.2);

  // ===== HÔTEL (nord-ouest) : 2 étages =====
  {
    const cx = -45, cz = 45, w = 30, d = 26;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallPlaster', {
      s: [door(cx, 2.4), win(cx - 8, 2.0), win(cx + 8, 2.0)],
      n: [win(cx - 8, 2.0), win(cx + 8, 2.0), lockedDoor(cx, 1.6)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, {
      s: [win(cx - 8, 2.0), win(cx + 8, 2.0)],
      n: [win(cx - 8, 2.0), win(cx + 8, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'hotel' });
    this._addBox(cx - 11.5, 0, cz - 6, 5.0, 1.1, 1.2, 'woodDark', { radar: false });
    this._addBox(cx - 11.5, 0, cz + 8.5, 1.0, 2.0, 4.5, 'metal', { radar: false });
    this._addBreakableCrate(cx - 5, cz + 3, 1.1, 1.1, 1.1, 'crate');
    this._addCeilingLamp(cx - 3, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    const uy = b.slabTop;
    for (const [bx, bz] of [
      [cx - 12.5, cz - 8], [cx - 9.8, cz - 8],
      [cx - 12.5, cz - 2], [cx - 9.8, cz - 2],
    ]) {
      this._addBox(bx, uy, bz, 2.2, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx, uy + 1.0, bz, 2.2, 0.45, 1.0, 'woodDark', { radar: false });
    }
    this._addBox(cx - 11.5, uy, cz + 6.5, 5.0, 1.9, 0.8, 'metal', { radar: false });
    this._addBreakableCrate(cx - 3, cz - 3, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 11, cz + 2, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 3, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('HÔTEL', cx, 3.6, b.z0 - 0.22, Math.PI, 'rgba(200,40,120,0.92)', '#ffe6f4', '#ff5aa8', 0.9);
  }

  // ===== BANQUE (nord-est) : étages =====
  {
    const cx = 45, cz = 45, w = 28, d = 24;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallAccent', {
      s: [door(cx, 2.4), win(cx - 9, 2.0), win(cx + 9, 2.0)],
      n: [win(cx - 9, 2.0), win(cx + 9, 2.0), lockedDoor(cx, 1.6)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, {
      s: [win(cx - 9, 2.0), win(cx + 9, 2.0)],
      n: [win(cx - 9, 2.0), win(cx + 9, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'bank' });
    this._addBox(cx - 10.2, 0, cz - 5, 5.0, 1.1, 1.0, 'woodDark', { radar: false });
    this._addBox(cx + 5, 0, cz - 5, 3.0, 2.4, 2.4, 'metal', { radar: false });
    this._addBox(cx + 5, 0, cz + 5, 3.0, 2.4, 2.4, 'metal', { radar: false });
    this._addBreakableCrate(cx - 10, cz + 2, 1.0, 1.0, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 2, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    const uy = b.slabTop;
    for (const [bx, bz] of [
      [cx - 11.8, cz - 9.5], [cx - 9.2, cz - 9.5],
      [cx - 11.8, cz - 7.7], [cx - 9.2, cz - 7.7],
    ]) this._addBox(bx, uy, bz, 1.6, 1.6, 1.4, 'metal', { radar: false });
    this._addBox(cx - 11.5, uy, cz + 7, 4.5, 1.0, 0.9, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 3.5, cz - 3, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 10, cz + 2, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 2, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('BANQUE', cx, 3.6, b.z0 - 0.22, Math.PI, 'rgba(40,120,200,0.92)', '#e6f4ff', '#5ca9e6', 0.9);
  }

  // ===== COMMISSARIAT (sud-ouest) : étages =====
  {
    const cx = -45, cz = -45, w = 28, d = 24;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallPlaster', {
      s: [win(cx - 9, 2.0), win(cx + 9, 2.0), lockedDoor(cx, 1.6)],
      n: [door(cx, 2.4), win(cx - 9, 2.0), win(cx + 9, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, {
      s: [win(cx - 9, 2.0), win(cx + 9, 2.0)],
      n: [win(cx - 9, 2.0), win(cx + 9, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'police' });
    this._addBox(cx - 11, 0, cz + 5, 4.5, 1.05, 1.0, 'woodDark', { radar: false });
    this._addBox(cx - 11, 0, cz - 5, 4.5, 1.05, 1.0, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 2, cz + 2, 1.0, 1.0, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 2, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    const uy = b.slabTop;
    for (const [dx, dz] of [
      [cx - 12, cz - 8.5], [cx - 9.3, cz - 8.5], [cx - 11, cz - 2],
    ]) {
      this._addBox(dx, uy, dz, 2.4, 0.8, 1.1, 'woodDark', { radar: false });
    }
    this._addBox(cx - 11.3, uy, cz + 7, 4.5, 1.9, 0.8, 'metal', { radar: false });
    this._addBreakableCrate(cx - 3.5, cz - 3, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 11, cz + 2, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 2, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('COMMISSARIAT', cx, 3.6, b.z0 - 0.22, Math.PI, 'rgba(20,45,80,0.94)', '#e6f4ff', '#5ca9e6', 0.9);
  }

  // ===== MARCHÉ / CENTRE COMMERCIAL (sud-est) : 2 étages =====
  {
    const cx = 45, cz = -45, w = 30, d = 26;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallAccent', {
      s: [win(cx - 8, 2.0), win(cx + 8, 2.0), lockedDoor(cx, 1.6)],
      n: [door(cx, 2.4), win(cx - 8, 2.0), win(cx + 8, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, {
      s: [win(cx - 8, 2.0), win(cx + 8, 2.0)],
      n: [win(cx - 8, 2.0), win(cx + 8, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'mall' });
    this._addBox(cx - 10, 0, cz - 6, 4.8, 1.1, 1.2, 'woodDark', { radar: false });
    this._addBox(cx - 10, 0, cz + 6, 4.8, 1.1, 1.2, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 4, cz + 3, 1.1, 1.1, 1.1, 'crate');
    this._addBreakableCrate(cx - 4, cz + 4.2, 1.0, 0.9, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 3, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    const uy = b.slabTop;
    for (let i = 0; i < 4; i++) {
      this._addBox(cx - 12.4 + (i % 2) * 2.6, uy, cz - 11.1 + Math.floor(i / 2) * 5.3, 2.0, 1.2, 1.4, 'crateDark', { radar: false });
    }
    this._addBox(cx - 12.5, uy, cz + 5.2, 4.5, 1.0, 0.9, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 3.5, cz - 3, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 10, cz + 2, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 3, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('MARCHÉ', cx, 3.6, b.z0 - 0.22, Math.PI, 'rgba(200,160,40,0.92)', '#fff6d6', '#ffd75e', 0.9);
  }

  // ===== TOUR DE BUREAUX (ouest) =====
  {
    const cx = -135, cz = 45;
    const b = this._roomShell(cx, cz, 24, 24, 10.0, 'wallPlaster', {
      s: [door(cx, 2.2), win(cx - 6, 2.0), win(cx + 6, 2.0)],
      n: [win(cx - 6, 2.0), win(cx + 6, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'tower' });
    this._addBox(cx - 8, 0, cz - 8, 3.0, 1.1, 1.2, 'woodDark', { radar: false });
    this._addBox(cx + 8, 0, cz + 8, 1.8, 1.8, 1.8, 'metal', { radar: false });
    this._addBreakableCrate(cx - 4, cz + 4, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 9.8);
    this._addLadder(b.x1, cz, 1, 0, 10.3);
    this._addSign('BUREAUX', cx, 4.0, cz - 12.22, Math.PI, 'rgba(40,60,100,0.94)', '#e6f4ff', '#8fc8ff', 0.8);
  }

  // ===== RÉSIDENCE (est) : 2 étages =====
  {
    const cx = 135, cz = 45;
    const b = this._buildTwoStory(cx, cz, 24, 22, 'wallPlaster', {
      s: [door(cx, 2.0), win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8), lockedDoor(cx, 1.6)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'residence' });
    this._addBox(cx - 9.1, 0, cz - 5.5, 3.8, 0.8, 1.0, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 4, cz + 3, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx - 3, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    const uy = b.slabTop;
    for (const bz of [cz - 7, cz + 1.5, cz + 5.5]) {
      this._addBox(cx - 9, uy, bz, 2.2, 0.45, 1.0, 'woodDark', { radar: false });
    }
    this._addBreakableCrate(cx - 9, cz + 2, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 3, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('RÉSIDENCE', cx, 3.6, b.z0 - 0.22, Math.PI, 'rgba(28,32,38,0.92)', '#eef3f8', '#9aa9b8', 0.8);
  }

  // ===== GARE (sud-ouest) =====
  {
    const cx = -135, cz = -45;
    const b = this._roomShell(cx, cz, 26, 22, 6.0, 'wallSandstone', {
      s: [win(cx - 7, 2.0), win(cx + 7, 2.0)],
      n: [door(cx, 2.4), win(cx - 7, 2.0), win(cx + 7, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'station' });
    this._addBox(cx - 8, 0, cz + 6, 6.0, 1.1, 1.2, 'woodDark', { radar: false });
    this._addBox(cx + 8, 0, cz - 6, 2.0, 1.8, 2.0, 'crate', { radar: false });
    this._addBreakableCrate(cx - 4, cz - 4, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 5.8);
    this._addLadder(b.x1, cz, 1, 0, 6.3);
    this._addSign('GARE', cx, 4.2, cz - 11.22, Math.PI, 'rgba(70,55,20,0.94)', '#fff2d6', '#e5a93c', 0.8);
  }

  // ===== PHARMACIE (sud-est) : 2 étages =====
  {
    const cx = 135, cz = -45;
    const b = this._buildTwoStory(cx, cz, 24, 22, 'wallAccent', {
      s: [win(cx - 8, 1.8), win(cx + 8, 1.8), lockedDoor(cx, 1.6)],
      n: [door(cx, 2.0), win(cx - 8, 1.8), win(cx + 8, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'pharmacy' });
    this._addBox(cx - 9.2, 0, cz + 6, 4.5, 1.1, 1.0, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 4, cz - 3, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx - 3, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    const uy = b.slabTop;
    this._addBox(cx - 9.2, uy, cz - 7, 3.8, 1.8, 0.8, 'metal', { radar: false });
    this._addBreakableCrate(cx - 9, cz + 2, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 3, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('PHARMACIE', cx, 3.6, b.z0 - 0.22, Math.PI, 'rgba(30,100,70,0.94)', '#eafff2', '#7ee787', 0.8);
  }

  // ===== ÉCOLE (nord-est) =====
  {
    const cx = 45, cz = 125;
    const b = this._roomShell(cx, cz, 30, 18, 5.0, 'wallPlaster', {
      s: [door(cx, 2.4), win(cx - 8, 2.0), win(cx + 8, 2.0)],
      n: [win(cx - 8, 2.0), win(cx + 8, 2.0)],
      w: [win(cz, 2.0)],
      e: [win(cz, 2.0)],
    }, { tag: 'school' });
    this._addBox(cx - 9, 0, cz - 5, 5.0, 1.0, 1.2, 'woodDark', { radar: false });
    this._addBox(cx + 9, 0, cz + 5, 5.0, 1.0, 1.2, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 4, cz + 4, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx - 8, cz, 4.8);
    this._addCeilingLamp(cx + 8, cz, 4.8);
    this._addLadder(b.x1, cz, 1, 0, 5.3);
    this._addSign('ÉCOLE', cx, 4.0, cz - 9.22, Math.PI, 'rgba(200,160,40,0.92)', '#fff6d6', '#ffd75e', 0.8);
  }

  // ===== PARKING (sud-ouest) =====
  this._addBox(-45, 0.012, -125, 40, 0.03, 22, 'floorConcrete', { collide: false, castShadow: false, radar: false });
  for (const [x, z, along] of [[-57, -120, false], [-45, -120, false], [-33, -120, false], [-57, -132, false], [-33, -132, false]]) {
    this._addModelCar('car_sedan', x, z, along);
  }
  this._addContainer(-62, -132, true, 'containerBlue');
  this._addContainer(-28, -132, true, 'containerRed');
  this._addProp('toon_container_small', -45, -134, { targetLen: 3.0, rotY: 0, tag: 'container', surface: 'metal' });

  // ===== TOURS GLB POUR LA SKYLINE =====
  for (const [key, x, z, h] of [
    ['bld_tower_a', -140, 140, 26], ['bld_tower_b', 140, 140, 24],
    ['bld_tower_c', -140, -140, 22], ['bld_tower_d', 140, -140, 25],
    ['bld_tower_e', -140, 0, 20], ['bld_tower_a', 140, 0, 22],
  ]) {
    this._addProp(key, x, z, { targetH: h, rotY: 0, tag: 'tower', surface: 'stone' });
  }

  // ===== MOBILIER URBAIN, VÉHICULES, NÉONS =====
  for (const x of [-90, 0, 90]) {
    for (const z of [-120, -60, 60, 120]) {
      this._addLamp(x + 8.5, z, -1, 0);
      this._addLamp(x - 8.5, z, 1, 0);
    }
  }
  for (const z of [-90, 0, 90]) {
    for (const x of [-120, -60, 60, 120]) {
      this._addLamp(x, z + 8.5, 0, -1);
      this._addLamp(x, z - 8.5, 0, 1);
    }
  }
  this._addModelCar('car_taxi', -4.5, 60, false);
  this._addModelCar('car_police', 4.5, -60, false);
  this._addModelCar('car_van', 60, 4.5, true);
  this._addModelCar('car_suv', -60, -4.5, true);
  this._addModelCar('car_truck', -120, 4.5, true);
  this._addModelCar('car_sedan', 120, -4.5, true);
  for (const [x, z] of [[-20, 20], [20, 20], [-20, -20], [20, -20], [-70, 70], [70, 70], [-70, -70], [70, -70]]) {
    this._addBarrel(x, z, Math.random() < 0.5 ? 'barrelRed' : 'barrelBlue');
  }
  this._addSandbags(-16, 30, 3.0, true);
  this._addSandbags(16, -30, 3.0, true);
  this._addSandbags(-30, -16, 3.0, false);
  this._addSandbags(30, 16, 3.0, false);
  this._addStall(-70, 20, true, 'awningRed');
  this._addStall(70, -20, true, 'awningBlue');
  this._addStall(-20, 70, false, 'awningOchre');
  this._addStall(20, -70, false, 'awningRed');
  // Enseignes néon supplémentaires
  for (const [text, x, y, z, ry, bg, fg, border] of [
    ['HÔTEL', -45, 9.2, 31.78, Math.PI, 'rgba(200,40,120,0.92)', '#ffe6f4', '#ff5aa8'],
    ['BANQUE', 45, 9.2, 31.78, Math.PI, 'rgba(40,120,200,0.92)', '#e6f4ff', '#5ca9e6'],
    ['MARCHÉ', 45, 9.2, -31.78, 0, 'rgba(200,160,40,0.92)', '#fff6d6', '#ffd75e'],
    ['GARE', -135, 6.2, -33.78, 0, 'rgba(70,55,20,0.94)', '#fff2d6', '#e5a93c'],
  ]) {
    this._addSign(text, x, y, z, ry, bg, fg, border, 1.1);
  }

  // Graphe de navigation
  this.navNodeDefs = [
    { id: 'plaza', x: 0, z: 0 }, { id: 'hotel', x: -45, z: 45 }, { id: 'hotel_front', x: -45, z: 28 },
    { id: 'bank', x: 45, z: 45 }, { id: 'bank_front', x: 45, z: 28 },
    { id: 'police', x: -45, z: -45 }, { id: 'police_front', x: -45, z: -28 },
    { id: 'mall', x: 45, z: -45 }, { id: 'mall_front', x: 45, z: -28 },
    { id: 'tower_w', x: -135, z: 45 }, { id: 'tower_w_front', x: -118, z: 45 },
    { id: 'residence', x: 135, z: 45 }, { id: 'residence_front', x: 118, z: 45 },
    { id: 'station', x: -135, z: -45 }, { id: 'station_front', x: -118, z: -45 },
    { id: 'pharmacy', x: 135, z: -45 }, { id: 'pharmacy_front', x: 118, z: -45 },
    { id: 'school', x: 45, z: 125 }, { id: 'school_front', x: 45, z: 108 },
    { id: 'parking', x: -45, z: -125 }, { id: 'parking_front', x: -45, z: -108 },
    { id: 'mid_n', x: 0, z: 60 }, { id: 'mid_s', x: 0, z: -60 },
    { id: 'mid_e', x: 60, z: 0 }, { id: 'mid_w', x: -60, z: 0 },
    { id: 'north_gate', x: 0, z: 150 }, { id: 'south_gate', x: 0, z: -150 },
    { id: 'east_gate', x: 150, z: 0 }, { id: 'west_gate', x: -150, z: 0 },
    { id: 'nw', x: -120, z: 120 }, { id: 'ne', x: 120, z: 120 },
    { id: 'sw', x: -120, z: -120 }, { id: 'se', x: 120, z: -120 },
  ];
  this.navEdgeDefs = [
    ['plaza', 'mid_n'], ['plaza', 'mid_s'], ['plaza', 'mid_e'], ['plaza', 'mid_w'],
    ['hotel', 'hotel_front'], ['hotel_front', 'mid_w'], ['hotel_front', 'mid_n'],
    ['bank', 'bank_front'], ['bank_front', 'mid_e'], ['bank_front', 'mid_n'],
    ['police', 'police_front'], ['police_front', 'mid_w'], ['police_front', 'mid_s'],
    ['mall', 'mall_front'], ['mall_front', 'mid_e'], ['mall_front', 'mid_s'],
    ['tower_w', 'tower_w_front'], ['tower_w_front', 'mid_w'], ['tower_w_front', 'nw'],
    ['residence', 'residence_front'], ['residence_front', 'mid_e'], ['residence_front', 'ne'],
    ['station', 'station_front'], ['station_front', 'mid_w'], ['station_front', 'sw'],
    ['pharmacy', 'pharmacy_front'], ['pharmacy_front', 'mid_e'], ['pharmacy_front', 'se'],
    ['school', 'school_front'], ['school_front', 'north_gate'], ['school_front', 'ne'],
    ['parking', 'parking_front'], ['parking_front', 'south_gate'], ['parking_front', 'sw'],
    ['mid_n', 'north_gate'], ['mid_s', 'south_gate'], ['mid_e', 'east_gate'], ['mid_w', 'west_gate'],
    ['north_gate', 'nw'], ['north_gate', 'ne'], ['south_gate', 'sw'], ['south_gate', 'se'],
    ['nw', 'west_gate'], ['ne', 'east_gate'], ['sw', 'west_gate'], ['se', 'east_gate'],
    ['mid_n', 'hotel_front'], ['mid_n', 'bank_front'], ['mid_s', 'police_front'], ['mid_s', 'mall_front'],
    ['mid_w', 'tower_w_front'], ['mid_w', 'station_front'], ['mid_e', 'residence_front'], ['mid_e', 'pharmacy_front'],
  ];
};

// ===========================================================================
// ATOLL PERDU — île tropicale (300 × 300 m)
// ===========================================================================
TacticalMap.prototype._buildMapAtoll = function () {
  this.bounds = { minX: -150, maxX: 150, minZ: -150, maxZ: 150 };
  this.spawns = {
    CT: [new THREE.Vector3(-90, 0, -112), new THREE.Vector3(-80, 0, -112), new THREE.Vector3(-100, 0, -112), new THREE.Vector3(-90, 0, -105)],
    T: [new THREE.Vector3(90, 0, 112), new THREE.Vector3(80, 0, 112), new THREE.Vector3(100, 0, 112), new THREE.Vector3(90, 0, 105)],
    BR: [
      new THREE.Vector3(-110, 0, -110), new THREE.Vector3(110, 0, -110), new THREE.Vector3(-110, 0, 110), new THREE.Vector3(110, 0, 110),
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(-60, 0, 0), new THREE.Vector3(60, 0, 0), new THREE.Vector3(0, 0, -60),
      new THREE.Vector3(0, 0, 60), new THREE.Vector3(-90, 0, 0), new THREE.Vector3(90, 0, 0), new THREE.Vector3(0, 0, -105),
      new THREE.Vector3(0, 0, 105), new THREE.Vector3(-60, 0, 90), new THREE.Vector3(60, 0, 90), new THREE.Vector3(-60, 0, -90),
      new THREE.Vector3(60, 0, -90), new THREE.Vector3(-105, 0, 60), new THREE.Vector3(105, 0, 60), new THREE.Vector3(-105, 0, -60),
      new THREE.Vector3(105, 0, -60),
    ],
  };
  this.bombSites = [
    { id: 'A', label: 'Site A — Village', center: new THREE.Vector3(0, 0, 65), radius: 8.0 },
    { id: 'B', label: 'Site B — Temple', center: new THREE.Vector3(0, 0, -25), radius: 8.0 },
  ];
  this.poiNodes = ['village', 'bar', 'temple', 'lighthouse', 'wreck', 'dock', 'hut_w', 'hut_e', 'volcano', 'beach', 'center', 'north_gate', 'south_gate', 'east_gate', 'west_gate'];
  this.zones = [
    { name: 'Village', minX: -30, maxX: 30, minZ: 52, maxZ: 86 },
    { name: 'Temple', minX: -18, maxX: 18, minZ: -42, maxZ: -8 },
    { name: 'Phare', minX: -96, maxX: -74, minZ: -96, maxZ: -74 },
    { name: 'Épave', minX: 75, maxX: 95, minZ: -84, maxZ: -56 },
    { name: 'Ponton', minX: -6, maxX: 6, minZ: -145, maxZ: -96 },
    { name: 'Cabane Ouest', minX: -82, maxX: -58, minZ: -112, maxZ: -88 },
    { name: 'Cabane Est', minX: 58, maxX: 82, minZ: -112, maxZ: -88 },
    { name: 'Volcan', minX: 60, maxX: 100, minZ: 70, maxZ: 110 },
    { name: 'Plage', minX: -120, maxX: -40, minZ: 20, maxZ: 60 },
    { name: 'Lagon', minX: -150, maxX: 150, minZ: -150, maxZ: -110 },
    { name: 'Atoll Perdu', minX: -150, maxX: 150, minZ: -150, maxZ: 150 },
  ];

  this._buildCustomGround(300, 'sandGround', 'wallSandstone', 4);
  // Océan autour de l'île (bandes d'eau sur les bords)
  this._addWater(0, 135, 300, 30);
  this._addWater(0, -135, 300, 30);
  this._addWater(135, 0, 30, 300);
  this._addWater(-135, 0, 30, 300);
  // Chenal / lagon au sud
  this._addWater(0, -112, 110, 16);

  // Chemins de sable damé (coupés au niveau du temple et du village)
  this._addRoad(0, -75, 6, 70, 'groundDirt');    // z[-110, -40]
  this._addRoad(0, 20, 6, 60, 'groundDirt');     // z[-10, 50]
  this._addRoad(0, 98, 6, 24, 'groundDirt');     // z[86, 110]
  this._addRoad(0, 0, 220, 6, 'groundDirt');
  this._addRoad(-70, 0, 5, 140, 'groundDirt');
  this._addRoad(70, 0, 5, 140, 'groundDirt');

  // ===== VILLAGE (nord) =====
  {
    const cx = 0, cz = 65;
    // Cases du village
    for (const [hx, hz] of [[-18, 65], [18, 65]]) {
      const b = this._roomShell(hx, hz, 11, 9, 3.2, 'wallAccent', {
        s: [door(hx, 1.8), win(hx - 3, 1.4, 1.0, 2.2)],
        n: [win(hx, 1.4, 1.0, 2.2)],
        w: [win(hz, 1.4, 1.0, 2.2)],
        e: [win(hz, 1.4, 1.0, 2.2)],
      }, { tag: 'hut' });
      this._addBox(hx - 3, 0, hz + 2.5, 1.2, 0.8, 1.0, 'woodDark', { radar: false });
      this._addBreakableCrate(hx + 2, hz - 2, 1.0, 1.0, 1.0, 'crate');
      this._addCeilingLamp(hx, hz, 3.0);
      this._addLadder(b.x1, hz, 1, 0, 3.5);
    }
    // Bar tiki
    const b = this._roomShell(cx, 78, 18, 10, 3.4, 'wallAccent', {
      s: [door(cx, 2.2), win(cx - 5, 1.6), win(cx + 5, 1.6)],
      n: [win(cx - 5, 1.6), win(cx + 5, 1.6)],
      w: [win(78, 1.6)],
      e: [win(78, 1.6)],
    }, { tag: 'bar' });
    this._addBox(cx - 5, 0, 78, 1.2, 1.05, 5.0, 'woodDark', { radar: false });
    this._addBox(cx + 5, 0, 78, 1.4, 0.95, 1.4, 'crateDark', { radar: false });
    this._addBreakableCrate(cx + 2, 74, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, 78, 3.2);
    this._addLadder(b.x1, 78, 1, 0, 3.7);
    this._addSign('BAR', cx, 3.0, 72.78, Math.PI, 'rgba(20,55,90,0.92)', '#e6f4ff', '#e5a93c', 0.7);
    // Place du village : étals, caisses, palmiers
    this._addStall(-8, 58, true, 'awningOchre');
    this._addStall(8, 58, true, 'awningBlue');
    this._addBreakableCrate(-4, 62, 1.1, 1.1, 1.1, 'crate');
    this._addBreakableCrate(4, 62, 1.0, 0.9, 1.0, 'crateDark');
    this._addTree(-12, 72, 'palm_tall', 5.2);
    this._addTree(12, 72, 'palm_tall', 5.0);
    this._addTree(0, 54, 'palm', 4.8);
  }

  // ===== TEMPLE / RUINES (centre-sud) =====
  {
    const cx = 0, cz = -25;
    // Plateforme surélevée + escalier (la rampe s'arrête au bord de la
    // plateforme, à z=-37, pour ne pas s'enfoncer sous son collider)
    this._addBox(cx, 0, cz, 30, 0.5, 24, 'cliff', { tag: 'temple', radar: false });
    this._addBox(cx, 0.5, cz, 28, 0.04, 22, 'hillTop', { collide: false, castShadow: false, radar: false });
    this._addRamp(-4, 4, -40, -37, 'z', 0, 0.5, 'hillTop');
    // Colonnes
    for (const [px, pz] of [[-11, -13], [11, -13], [-11, 13], [11, 13], [-11, 0], [11, 0]]) {
      this._addBox(cx + px, 0.5, cz + pz, 1.2, 4.2, 1.2, 'wallSandstone', { tag: 'column', radar: false });
    }
    // Autel central + offrandes
    this._addBox(cx, 0.5, cz, 4.0, 1.2, 3.0, 'wallSandstone', { tag: 'altar', radar: false });
    this._addBreakableCrate(cx - 6, cz + 5, 1.1, 1.1, 1.1, 'crate', 0.54);
    this._addBreakableCrate(cx + 6, cz - 5, 1.0, 1.0, 1.0, 'crateDark', 0.54);
    this._addSign('TEMPLE', cx, 5.2, cz - 12.22, Math.PI, 'rgba(70,55,20,0.94)', '#fff2d6', '#e5a93c', 0.8);
    // Statues / totems
    this._addBox(cx - 13, 0, cz - 10, 1.0, 2.6, 1.0, 'woodDark', { tag: 'totem', radar: false });
    this._addBox(cx + 13, 0, cz - 10, 1.0, 2.6, 1.0, 'woodDark', { tag: 'totem', radar: false });
  }

  // ===== PHARE (sud-ouest) =====
  {
    const cx = -85, cz = -85;
    const b = this._roomShell(cx, cz, 12, 12, 4.0, 'wallPlaster', {
      s: [win(cx - 3, 1.6), win(cx + 3, 1.6)],
      n: [win(cx - 3, 1.6), win(cx + 3, 1.6)],
      w: [win(cz, 1.6)],
      e: [door(cz, 2.0)],
    }, { tag: 'lighthouse' });
    this._addBox(cx, 4.0, cz, 6.0, 8.0, 6.0, 'wallPlaster', { tag: 'lighthouse', radar: false });
    this._addBox(cx, 12.0, cz, 7.0, 0.4, 7.0, 'metal', { collide: false, shootable: false, radar: false });
    this._addBox(cx, 12.4, cz, 4.0, 1.6, 4.0, 'lampGlow', { collide: false, shootable: false, radar: false, castShadow: false });
    this._addBox(cx, 14.0, cz, 5.0, 0.4, 5.0, 'roof', { radar: false });
    this._addBreakableCrate(cx - 3, cz + 3, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 3.8);
    this._addLadder(b.x1, cz, 1, 0, 4.3);
    this._addSign('PHARE', cx, 3.2, cz - 6.22, Math.PI, 'rgba(30,55,85,0.94)', '#eaf4ff', '#8fc8ff', 0.65);
  }

  // ===== ÉPAVE / CARGO (sud-est) =====
  {
    const cx = 85, cz = -70;
    const b = this._roomShell(cx, cz, 20, 16, 4.6, 'wallSandstone', {
      s: [win(cx - 5, 1.8), win(cx + 5, 1.8)],
      n: [win(cx - 5, 1.8), win(cx + 5, 1.8)],
      w: [door(cz, 2.2)],
      e: [win(cz, 1.8)],
    }, { tag: 'wreck' });
    this._addBox(cx - 6, 0, cz - 4, 2.0, 1.6, 2.0, 'crate', { radar: false });
    this._addBox(cx + 6, 0, cz + 4, 2.2, 1.8, 2.2, 'crateDark', { radar: false });
    this._addBreakableCrate(cx - 3, cz + 4, 1.0, 1.0, 1.0, 'crate');
    this._addCeilingLamp(cx, cz, 4.4);
    this._addLadder(b.x1, cz, 1, 0, 4.9);
    this._addSign('CARGO', cx, 3.6, cz - 8.22, Math.PI, 'rgba(120,70,25,0.92)', '#fff2d6', '#e5a93c', 0.7);
    // Conteneurs et épave
    this._addContainer(cx + 14, cz - 6, false, 'containerRust');
    this._addContainer(cx + 14, cz + 4, false, 'containerBlue');
    this._addProp('toon_broken_car', cx - 12, cz + 8, { targetLen: 4.8, rotY: 0.5, tag: 'car', surface: 'metal' });
    this._addProp('toon_container_small', cx - 10, cz - 8, { targetLen: 3.0, rotY: 0.3, tag: 'container', surface: 'metal' });
    this._addModelBoat('boat_sail', 128, -80, 0.6, 5.6);
    this._addModelBoat('boat_row', 40, -128, 1.2, 3.2);
  }

  // ===== PONTONS ET CABANES SUR PILOTIS (sud) =====
  this._addBox(0, 0, -118, 4.4, 0.26, 44, 'deckWood', { tag: 'pier', radar: false });
  this._addBox(0, 0, -140, 9.0, 0.26, 6.0, 'deckWood', { tag: 'pier', radar: false });
  for (const [hx, hz] of [[-70, -100], [70, -100]]) {
    this._addBox(hx, 0.0, hz, 14, 0.3, 14, 'deckWood', { tag: 'deck', radar: false });
    const b = this._roomShell(hx, hz, 10, 9, 3.0, 'wallAccent', {
      s: [door(hx, 1.8)],
      n: [win(hx, 1.4, 1.0, 2.2)],
      w: [win(hz, 1.4, 1.0, 2.2)],
      e: [win(hz, 1.4, 1.0, 2.2)],
    }, { tag: 'stilt', baseY: 0.3 });
    this._addBox(hx - 3, 0.3, hz + 2, 1.0, 0.8, 1.0, 'woodDark', { radar: false });
    this._addBreakableCrate(hx + 2, hz - 2, 1.0, 1.0, 1.0, 'crate', 0.3);
    this._addCeilingLamp(hx, hz, 3.2);
    this._addSign('CABANE', hx, 2.8, hz - 4.72, Math.PI, 'rgba(120,70,25,0.92)', '#fff2d6', '#e5a93c', 0.55);
  }
  this._addModelBoat('boat_speed', 24, -128, 0.5, 4.8);
  this._addModelBoat('boat_row', -30, -132, 1.0, 3.2);

  // ===== VOLCAN / COLLINE (nord-est) =====
  {
    const cx = 80, cz = 90;
    this._addBox(cx, 0, cz, 40, 4.0, 40, 'cliff', { tag: 'hill', radar: false });
    this._addBox(cx, 4.0, cz, 38, 0.04, 38, 'hillTop', { collide: false, castShadow: false, radar: false });
    // Rampe hors du volume de la colline : elle atteint 4 m pile au bord sud
    // (z=70) au lieu de s'enfoncer dans le collider de la colline (z≥70).
    this._addRamp(76, 84, 54, 70, 'z', 0, 4.0, 'hillTop');
    const b = this._roomShell(cx, cz, 14, 12, 3.2, 'wallSandstone', {
      s: [door(cx, 2.0), win(cx - 4, 1.4, 1.0, 2.2)],
      n: [win(cx, 1.4, 1.0, 2.2)],
      w: [win(cz, 1.4, 1.0, 2.2)],
      e: [win(cz, 1.4, 1.0, 2.2)],
    }, { tag: 'bunker', baseY: 4.0 });
    this._addBox(cx - 4, 4.0, cz + 3, 1.4, 0.9, 1.2, 'metal', { radar: false });
    this._addBreakableCrate(cx + 3, cz - 3, 1.0, 1.0, 1.0, 'crate', 4.0);
    this._addCeilingLamp(cx, cz, 7.0);
    this._addLadder(b.x1, cz, 1, 0, 7.5);
    this._addSign('VOLCAN', cx, 7.2, cz - 6.22, Math.PI, 'rgba(120,40,20,0.94)', '#ffe6d6', '#ff8a5a', 0.7);
  }

  // ===== PLAGE OUEST : parasols, palmiers, rochers =====
  for (const [x, z, col] of [[-80, 40, 'awningRed'], [-60, 45, 'awningOchre'], [-100, 35, 'awningBlue'], [-70, 30, 'awningRed']]) {
    this._addParasol(x, z, col);
  }
  this._addBench(-90, 50, 0);
  this._addBench(-60, 30, 0);
  for (const [x, z, h] of [
    [-120, 120, 5.2], [-90, 120, 4.8], [-120, 90, 5.0], [120, 120, 5.2], [90, 120, 4.8], [120, 90, 5.0],
    [-120, -120, 5.0], [-90, -120, 4.8], [120, -120, 5.2], [90, -120, 4.8],
    [-110, 20, 5.0], [-50, 20, 4.8], [-110, 70, 5.2], [-40, 80, 4.8], [40, 40, 5.0], [110, 20, 5.2],
    [-20, 100, 4.8], [20, 100, 5.0], [-20, -60, 4.8], [20, -60, 5.0], [-110, -40, 5.0], [110, -40, 4.8],
  ]) {
    this._addTree(x, z, 'palm_tall', h);
  }
  for (const [x, z, len] of [[-115, 55, 4.0], [-45, 50, 3.6], [115, 60, 4.2], [-110, -70, 3.8], [30, -95, 3.4], [-35, -95, 3.6]]) {
    this._addProp('q_rock_1', x, z, { targetLen: len, rotY: 0.4, tag: 'rock', surface: 'stone' });
  }
  for (const [x, z, rh] of [[-100, 60, 0.4], [-70, 55, 1.2], [100, 70, 2.0], [-90, -60, 0.8], [50, 100, 1.6]]) {
    this._addQuatBush('q_bush_flowers', x, z, 0.05, 1.15, rh);
  }
  for (const [x, z] of [[-50, 90], [50, 90], [-50, -50], [50, -50], [-100, 0], [100, 0]]) {
    this._addBarrel(x, z, Math.random() < 0.5 ? 'barrelRed' : 'barrelBlue');
  }
  this._addSandbags(-10, 40, 3.0, true);
  this._addSandbags(10, -60, 3.0, true);
  this._addSandbags(-40, 0, 3.0, false);
  this._addSandbags(40, 0, 3.0, false);

  // Graphe de navigation
  this.navNodeDefs = [
    { id: 'village', x: 0, z: 65 }, { id: 'bar', x: 0, z: 78 }, { id: 'village_front', x: 0, z: 50 },
    { id: 'temple', x: 0, z: -25 }, { id: 'temple_front', x: 0, z: -8 },
    { id: 'lighthouse', x: -85, z: -85 }, { id: 'lighthouse_front', x: -85, z: -70 },
    { id: 'wreck', x: 85, z: -70 }, { id: 'wreck_front', x: 85, z: -55 },
    { id: 'dock', x: 0, z: -105 }, { id: 'dock_end', x: 0, z: -140 },
    { id: 'hut_w', x: -70, z: -100 }, { id: 'hut_e', x: 70, z: -100 },
    { id: 'volcano', x: 80, z: 90 }, { id: 'volcano_front', x: 80, z: 72 },
    { id: 'beach', x: -80, z: 40 }, { id: 'center', x: 0, z: 0 },
    { id: 'mid_n', x: 0, z: 30 }, { id: 'mid_s', x: 0, z: -60 },
    { id: 'mid_e', x: 50, z: 0 }, { id: 'mid_w', x: -50, z: 0 },
    { id: 'north_gate', x: 0, z: 120 }, { id: 'south_gate', x: 0, z: -120 },
    { id: 'east_gate', x: 120, z: 0 }, { id: 'west_gate', x: -120, z: 0 },
    { id: 'nw', x: -110, z: 110 }, { id: 'ne', x: 110, z: 110 },
    { id: 'sw', x: -110, z: -110 }, { id: 'se', x: 110, z: -110 },
  ];
  this.navEdgeDefs = [
    ['village', 'bar'], ['village', 'village_front'], ['village_front', 'mid_n'], ['mid_n', 'center'],
    ['temple', 'temple_front'], ['temple_front', 'center'], ['temple', 'mid_s'], ['mid_s', 'dock'],
    ['dock', 'dock_end'], ['dock', 'hut_w'], ['dock', 'hut_e'], ['hut_w', 'lighthouse'], ['hut_e', 'wreck'],
    ['lighthouse', 'lighthouse_front'], ['lighthouse_front', 'sw'], ['wreck', 'wreck_front'], ['wreck_front', 'se'],
    ['volcano', 'volcano_front'], ['volcano_front', 'mid_e'], ['mid_e', 'east_gate'], ['mid_w', 'west_gate'],
    ['beach', 'mid_w'], ['beach', 'west_gate'], ['center', 'mid_e'], ['center', 'mid_w'],
    ['center', 'north_gate'], ['center', 'south_gate'], ['north_gate', 'nw'], ['north_gate', 'ne'],
    ['south_gate', 'sw'], ['south_gate', 'se'], ['nw', 'west_gate'], ['ne', 'east_gate'],
    ['sw', 'west_gate'], ['se', 'east_gate'], ['mid_n', 'beach'], ['mid_e', 'volcano_front'],
    ['mid_s', 'hut_w'], ['mid_s', 'hut_e'],
  ];
};
