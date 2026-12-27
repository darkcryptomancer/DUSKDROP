// Skins d'armes : camouflages couleur (XP) et skins texturés achetables en
// boutique. Les skins ne s'appliquent qu'à certains composants de l'arme
// (crosse, garde-main, poignée, chargeur...) pour ne pas repeindre toute l'arme.
import * as THREE from 'three';

const SKIN_TEXTURE_URLS = {
  sand: 'assets/textures/weapon_skin_sand.webp',
  forest: 'assets/textures/weapon_skin_forest.webp',
  jungle: 'assets/textures/weapon_skin_jungle.webp',
  snow: 'assets/textures/weapon_skin_snow.webp',
  manga: 'assets/textures/weapon_skin_manga.webp',
  cyberpunk: 'assets/textures/weapon_skin_cyberpunk.webp',
  sakura: 'assets/textures/weapon_skin_sakura.webp',
  gold: 'assets/textures/weapon_gold_skin.webp',
  diamond: 'assets/textures/weapon_skin_diamond.webp',
  elite_commando: 'assets/textures/weapon_skin_elite_commando.webp',
  elite_sniper: 'assets/textures/weapon_skin_elite_sniper.webp',
};

const loadedTextures = {};
const proceduralCache = {};
const animatedMaterials = new Set();
const baseMaps = new WeakMap();
let animTime = 0;

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(key, size, draw) {
  if (proceduralCache[key]) return proceduralCache[key];
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  proceduralCache[key] = tex;
  return tex;
}

function drawCamo(ctx, s) {
  ctx.fillStyle = '#5b6044';
  ctx.fillRect(0, 0, s, s);
  const rnd = seededRandom(1337);
  const colors = ['#343f2c', '#6e7448', '#54442f', '#8a8160', '#2b3327', '#77784b'];
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const cx = rnd() * s;
    const cy = rnd() * s;
    const rx = 14 + rnd() * 38;
    const ry = 10 + rnd() * 26;
    const rot = rnd() * Math.PI;
    for (const ox of [-s, 0, s]) {
      for (const oy of [-s, 0, s]) {
        ctx.save();
        ctx.translate(cx + ox, cy + oy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawRainbow(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, s, 0);
  const stops = ['#ff3b5c', '#ff9f1c', '#ffe14a', '#4ce06d', '#34d8ff', '#5c7cff', '#c45cff', '#ff3b5c'];
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  // Éclats diagonaux clairs pour un rendu « camo arc-en-ciel » animé
  const rnd = seededRandom(4242);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    ctx.fillRect(0, 0, 6 + rnd() * 18, 60 + rnd() * 100);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawNeon(ctx, s) {
  ctx.fillStyle = '#07101a';
  ctx.fillRect(0, 0, s, s);
  const rnd = seededRandom(808);
  // Circuits lumineux
  for (let i = 0; i < 26; i++) {
    const horiz = rnd() > 0.5;
    const p = Math.round(rnd() * 16) * (s / 16);
    ctx.strokeStyle = i % 3 === 0 ? '#ff4fd8' : (i % 3 === 1 ? '#35e0ff' : '#7ee787');
    ctx.lineWidth = 2 + rnd() * 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    if (horiz) { ctx.moveTo(0, p); ctx.lineTo(s, p); }
    else { ctx.moveTo(p, 0); ctx.lineTo(p, s); }
    ctx.stroke();
    if (rnd() > 0.5) {
      ctx.beginPath();
      const x = Math.round(rnd() * 8) * (s / 8);
      ctx.arc(x, p, 4 + rnd() * 6, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
  // Grille fine
  ctx.strokeStyle = 'rgba(53,224,255,0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * s;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke();
  }
}

function drawCarbon(ctx, s) {
  ctx.fillStyle = '#23282d';
  ctx.fillRect(0, 0, s, s);
  const cell = s / 16;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const even = (x + y) % 2 === 0;
      const g = ctx.createLinearGradient(x * cell, y * cell, (x + 1) * cell, (y + 1) * cell);
      g.addColorStop(0, even ? '#3a4047' : '#171b1f');
      g.addColorStop(0.5, even ? '#5a626b' : '#2a2f35');
      g.addColorStop(1, even ? '#262b31' : '#0f1215');
      ctx.fillStyle = g;
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
}

const PROCEDURAL = {
  camo: (ctx, s) => drawCamo(ctx, s),
  rainbow: (ctx, s) => drawRainbow(ctx, s),
  neon: (ctx, s) => drawNeon(ctx, s),
  carbon: (ctx, s) => drawCarbon(ctx, s),
};

export function preloadWeaponSkinTextures() {
  const loader = new THREE.TextureLoader();
  return Promise.all(Object.entries(SKIN_TEXTURE_URLS).map(([key, url]) => new Promise((resolve) => {
    loader.load(url, (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      loadedTextures[key] = tex;
      resolve();
    }, undefined, () => resolve());
  })));
}

function getWeaponSkinTexture(style) {
  if (!style) return null;
  if (loadedTextures[style]) return loadedTextures[style];
  if (proceduralCache[style]) return proceduralCache[style];
  const draw = PROCEDURAL[style];
  if (draw) return makeCanvasTexture(style, 256, draw);
  return null;
}

// Choisit les composants de l'arme qui reçoivent le skin (le reste garde son
// matériau d'origine : l'arme n'est jamais repeinte entièrement).
function isSkinExcluded(o) {
  for (let p = o; p; p = p.parent) {
    if (p.userData?.handPart || p.userData?.attachment) return true;
  }
  return false;
}

// Matières entièrement métalliques des maquettes Guns50 (peintes en entier) ;
// le bois (DarkWood, Wood), le plastique/polymère (Black, Black2, Green, Main,
// MainDark), le verre (Glass), les crosses, poignées et garde-mains restent
// intacts. Exception : les composants « chargeur » de Black/Main/MainDark sont
// détectés par leur géométrie (composants connexes) et détachés dans un mesh
// dédié pour recevoir le skin sans repeindre le plastique autour.
const FULL_SKIN_MATERIALS = new Set(['Metal', 'DarkMetal', 'LightMetal', 'LightMetal2', 'Grey', 'MainLight']);
const PARTIAL_SKIN_MATERIALS = new Set(['Black', 'Main', 'MainDark']);

// Règles de sélection d'un composant connexe = chargeur (boîte englobante en
// unités locales du modèle, +X vers la bouche).
function isMagazineComponent(materialName, bb) {
  const w = bb.maxX - bb.minX;
  const h = bb.maxY - bb.minY;
  const d = bb.maxZ - bb.minZ;
  const cx = (bb.minX + bb.maxX) / 2;
  if (materialName === 'Black') {
    // Chargeurs courbes/boîtes (AK, Tavor) : grands et descendants.
    const largeMag = w >= 0.6 && w <= 1.05 && h >= 0.85 && d <= 0.2 && bb.minY <= -0.4;
    // Chargeurs courts de précision (Remington, AWM, M24, SVD, M82).
    const boxMag = w >= 0.48 && w <= 0.56 && h >= 0.2 && h <= 0.3 && d <= 0.14 && bb.minY < 0.06 && bb.maxY < 0.34;
    // Embouts de chargeur des PM (UMP-45, MP5).
    const smgTip = w >= 0.27 && w <= 0.37 && h >= 0.12 && h <= 0.24 && bb.maxY <= -0.5;
    return largeMag || boxMag || smgTip;
  }
  if (materialName === 'Main') {
    // Chargeurs M16/M4/Mk18/XM177.
    return bb.minY <= -0.3 && h >= 0.5 && w <= 0.62 && d <= 0.2 && cx > 0.2;
  }
  if (materialName === 'MainDark') {
    // Embases de chargeur M16/M4/Mk18 (les poignées pistolets des bullpups,
    // hautes de 0.83, sont exclues par h <= 0.5).
    return bb.minY <= -0.4 && h <= 0.5 && w <= 0.6 && cx > 0.2;
  }
  return false;
}

function analyzeGeometryComponents(geo) {
  const pos = geo.attributes.position;
  const index = geo.index ? geo.index.array : null;
  const vertCount = pos.count;
  const triCount = index ? Math.floor(index.length / 3) : Math.floor(vertCount / 3);
  const weld = new Map();
  const weldId = new Int32Array(vertCount);
  for (let i = 0; i < vertCount; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)}|${Math.round(pos.getY(i) * 1000)}|${Math.round(pos.getZ(i) * 1000)}`;
    let id = weld.get(key);
    if (id === undefined) { id = weld.size; weld.set(key, id); }
    weldId[i] = id;
  }
  const parent = new Int32Array(weld.size);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (a) => {
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  };
  const union = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const vAt = (t, k) => (index ? index[t * 3 + k] : t * 3 + k);
  for (let t = 0; t < triCount; t++) {
    const a = weldId[vAt(t, 0)], b = weldId[vAt(t, 1)], c = weldId[vAt(t, 2)];
    union(a, b); union(b, c);
  }
  const rootToComp = new Map();
  const comps = [];
  const triComp = new Int32Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const v0 = vAt(t, 0);
    const root = find(weldId[v0]);
    let ci = rootToComp.get(root);
    if (ci === undefined) {
      ci = comps.length;
      rootToComp.set(root, ci);
      comps.push({ minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity });
    }
    triComp[t] = ci;
    const bb = comps[ci];
    for (let k = 0; k < 3; k++) {
      const v = vAt(t, k);
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      if (x < bb.minX) bb.minX = x;
      if (x > bb.maxX) bb.maxX = x;
      if (y < bb.minY) bb.minY = y;
      if (y > bb.maxY) bb.maxY = y;
      if (z < bb.minZ) bb.minZ = z;
      if (z > bb.maxZ) bb.maxZ = z;
    }
  }
  return { comps, triComp };
}

// Construit une géométrie non indexée avec UV box mapping pour un sous-ensemble
// de triangles (utilisé pour détacher un chargeur dans son propre mesh).
function buildBoxUVGeometry(geo, triList) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const index = geo.index ? geo.index.array : null;
  const vAt = (t, k) => (index ? index[t * 3 + k] : t * 3 + k);
  const n = triList.length * 3;
  const positions = new Float32Array(n * 3);
  const normals = norm ? new Float32Array(n * 3) : null;
  const uvs = new Float32Array(n * 2);
  const S = SKIN_UV_SCALE;
  let o = 0;
  for (const t of triList) {
    const va = vAt(t, 0), vb = vAt(t, 1), vc = vAt(t, 2);
    const x0 = pos.getX(va), y0 = pos.getY(va), z0 = pos.getZ(va);
    const x1 = pos.getX(vb), y1 = pos.getY(vb), z1 = pos.getZ(vb);
    const x2 = pos.getX(vc), y2 = pos.getY(vc), z2 = pos.getZ(vc);
    const nx = (y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0);
    const ny = (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0);
    const nz = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? va : k === 1 ? vb : vc;
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      const p = o * 3;
      positions[p] = x; positions[p + 1] = y; positions[p + 2] = z;
      if (normals) {
        normals[p] = norm.getX(v); normals[p + 1] = norm.getY(v); normals[p + 2] = norm.getZ(v);
      }
      let u, vv;
      if (ay >= ax && ay >= az) {
        u = x * (ny >= 0 ? 1 : -1) * S; vv = z * S;
      } else if (ax >= az) {
        u = z * (nx >= 0 ? -1 : 1) * S; vv = y * S;
      } else {
        u = x * (nz >= 0 ? 1 : -1) * S; vv = y * S;
      }
      uvs[o * 2] = u; uvs[o * 2 + 1] = vv;
      o++;
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (normals) out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export function markWeaponSkinTargets(root) {
  if (!root) return;
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh && !o.userData.skinEvaluated) meshes.push(o);
  });
  for (const mesh of meshes) {
    mesh.userData.skinEvaluated = true;
    if (isSkinExcluded(mesh) || !mesh.name) {
      mesh.userData.skinTarget = false;
      continue;
    }
    if (FULL_SKIN_MATERIALS.has(mesh.name)) {
      mesh.userData.skinTarget = true;
      continue;
    }
    if (!PARTIAL_SKIN_MATERIALS.has(mesh.name) || !mesh.geometry?.attributes?.position) {
      mesh.userData.skinTarget = false;
      continue;
    }
    const analysis = analyzeGeometryComponents(mesh.geometry);
    const selected = new Set();
    for (let ci = 0; ci < analysis.comps.length; ci++) {
      if (isMagazineComponent(mesh.name, analysis.comps[ci])) selected.add(ci);
    }
    const triCount = analysis.triComp.length;
    const selTris = [];
    const restTris = [];
    for (let t = 0; t < triCount; t++) {
      if (selected.has(analysis.triComp[t])) selTris.push(t);
      else restTris.push(t);
    }
    if (!selTris.length) {
      mesh.userData.skinTarget = false;
      continue;
    }
    if (!restTris.length) {
      mesh.userData.skinTarget = true;
      continue;
    }
    // Découpe : le mesh d'origine garde le corps (plastique/bois), un mesh
    // frère dédié reçoit uniquement le chargeur à texturer.
    const srcGeo = mesh.geometry;
    const restGeo = buildBoxUVGeometry(srcGeo, restTris);
    const skinGeo = buildBoxUVGeometry(srcGeo, selTris);
    mesh.geometry = restGeo;
    mesh.userData.skinTarget = false;
    const skinMat = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
    const skinMesh = new THREE.Mesh(skinGeo, skinMat);
    skinMesh.name = mesh.name;
    skinMesh.position.copy(mesh.position);
    skinMesh.quaternion.copy(mesh.quaternion);
    skinMesh.scale.copy(mesh.scale);
    skinMesh.castShadow = mesh.castShadow;
    skinMesh.receiveShadow = mesh.receiveShadow;
    skinMesh.frustumCulled = mesh.frustumCulled;
    skinMesh.renderOrder = mesh.renderOrder;
    skinMesh.visible = mesh.visible;
    skinMesh.userData = { ...mesh.userData, skinTarget: true, skinEvaluated: true, skinPart: 'magazine' };
    if (mesh.parent) mesh.parent.add(skinMesh);
  }
}

// Projection de texture par face (box mapping sur l'axe dominant de la normale)
// plutôt qu'une projection oblique : échelle uniforme sur tout le métal, sans
// effet étiré sur les faces supérieures/cylindriques. La géométrie non indexée
// avec UV est calculée une fois par géométrie source et partagée (cache).
const uvGeometryCache = new WeakMap();
const SKIN_UV_SCALE = 0.8;

function ensureWeaponUVs(mesh) {
  const srcGeo = mesh.geometry;
  if (!srcGeo || !srcGeo.attributes.position) return;
  const cached = uvGeometryCache.get(srcGeo);
  if (cached) {
    if (mesh.geometry !== cached) mesh.geometry = cached;
    return;
  }
  if (srcGeo.attributes.uv) return;
  const geo = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const S = SKIN_UV_SCALE;
  for (let i = 0; i < pos.count; i += 3) {
    const x0 = pos.getX(i), y0 = pos.getY(i), z0 = pos.getZ(i);
    const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
    const x2 = pos.getX(i + 2), y2 = pos.getY(i + 2), z2 = pos.getZ(i + 2);
    const nx = (y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0);
    const ny = (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0);
    const nz = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let k = 0; k < 3; k++) {
      const j = i + k;
      const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
      let u, v;
      if (ay >= ax && ay >= az) {
        // Faces horizontales (dessus/dessous) : plan XZ
        u = x * (ny >= 0 ? 1 : -1) * S;
        v = z * S;
      } else if (ax >= az) {
        // Faces avant/arrière : plan ZY
        u = z * (nx >= 0 ? -1 : 1) * S;
        v = y * S;
      } else {
        // Faces latérales : plan XY
        u = x * (nz >= 0 ? 1 : -1) * S;
        v = y * S;
      }
      uv[j * 2] = u;
      uv[j * 2 + 1] = v;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  uvGeometryCache.set(srcGeo, geo);
  mesh.geometry = geo;
}

// État d'origine du matériau, stocké en valeurs JSON-compatibles (les clones de
// matériaux Three recopient userData par JSON, un objet Texture y casserait).
function materialBase(m) {
  if (!m.userData.skinBase) {
    baseMaps.set(m, m.map || null);
    m.userData.skinBase = {
      color: m.color ? m.color.getHex() : 0xffffff,
      hasMap: !!m.map,
      emissive: m.emissive ? m.emissive.getHex() : null,
      emissiveIntensity: m.emissiveIntensity ?? 1,
      roughness: m.roughness ?? 0.5,
      metalness: m.metalness ?? 0.5,
    };
  }
  return m.userData.skinBase;
}

function restoreBase(m, base) {
  m.map = base.hasMap ? (baseMaps.get(m) || null) : null;
  if (m.color) m.color.setHex(base.color);
  if (m.emissive && base.emissive != null) m.emissive.setHex(base.emissive);
  if (m.emissiveIntensity != null) m.emissiveIntensity = base.emissiveIntensity;
  if (m.roughness != null) m.roughness = base.roughness;
  if (m.metalness != null) m.metalness = base.metalness;
}

function setMaterialSkin(mesh, m, skin) {
  const base = materialBase(m);
  const prevHadMap = !!m.map;
  const prevHadEmissiveMap = !!m.emissiveMap;
  m.userData.skinAnim = null;
  animatedMaterials.delete(m);
  if (!skin || (skin.color == null && !skin.style)) {
    restoreBase(m, base);
    m.emissiveMap = null;
    if (prevHadMap !== !!base.hasMap || prevHadEmissiveMap) m.needsUpdate = true;
    return;
  }
  const style = skin.style || null;
  const tex = style ? getWeaponSkinTexture(style) : null;
  if (tex) {
    ensureWeaponUVs(mesh);
    const isDiamond = style === 'diamond';
    const isElite = style === 'elite_commando' || style === 'elite_sniper';
    const isCyberpunk = style === 'cyberpunk';
    const useEmissiveMap = isDiamond || isElite || isCyberpunk;
    m.map = tex;
    m.emissiveMap = useEmissiveMap ? tex : null;
    if (m.color) m.color.set(0xffffff);
    m.roughness = isDiamond ? 0.16
      : isElite ? 0.28
      : isCyberpunk ? 0.38
      : style === 'gold' ? 0.3
      : (style === 'manga' || style === 'sakura') ? 0.48
      : (style === 'neon' || style === 'rainbow') ? 0.34 : 0.52;
    m.metalness = (style === 'sand' || style === 'forest' || style === 'jungle' || style === 'snow' || style === 'camo') ? 0.06
      : (style === 'manga' || style === 'sakura' || isCyberpunk) ? 0.14
      : isDiamond ? 0.55 : isElite ? 0.45 : style === 'gold' ? 0.4 : 0.22;
    if (m.emissive) {
      const glow = skin.animated || style === 'neon' || style === 'rainbow';
      if (isDiamond) {
        // Reflets étincelants : la texture sert aussi de carte d'émission
        m.emissive.setHex(0x3b4c66);
        m.emissiveIntensity = 0.45;
      } else if (isElite) {
        // Liserés or des skins Élite légèrement lumineux
        m.emissive.setHex(0x6b4a16);
        m.emissiveIntensity = 0.35;
      } else if (isCyberpunk) {
        // Néons rose/cyan lumineux
        m.emissive.setHex(0x8a5f9a);
        m.emissiveIntensity = 0.32;
      } else if (glow) {
        m.emissive.set(skin.color != null ? skin.color : 0x88aaff);
        m.emissiveIntensity = style === 'neon' ? 0.42 : 0.24;
      } else if (base.emissive != null) {
        m.emissive.setHex(base.emissive);
        m.emissiveIntensity = base.emissiveIntensity;
      } else {
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    }
    if (skin.animated) {
      m.userData.skinAnim = {
        style,
        speed: style === 'rainbow' ? 0.16 : 0.1,
        pulse: style === 'neon',
        phase: 0,
      };
      animatedMaterials.add(m);
    }
    if (!prevHadMap || prevHadEmissiveMap !== useEmissiveMap) m.needsUpdate = true;
    return;
  }
  // Camouflage couleur (collection XP) : teinte les composants ciblés seulement
  const tint = new THREE.Color(skin.color);
  m.map = null;
  m.emissiveMap = null;
  if (m.color) m.color.setHex(base.color).lerp(tint, 0.62);
  if (m.emissive) {
    m.emissive.copy(tint);
    m.emissiveIntensity = 0.28;
  }
  if (m.roughness != null) m.roughness = base.roughness;
  if (m.metalness != null) m.metalness = base.metalness;
  if (prevHadMap || prevHadEmissiveMap) m.needsUpdate = true;
}

export function applyWeaponSkinToObject(root, skin) {
  if (!root) return;
  if (typeof skin === 'number') skin = { color: skin };
  let hasMarks = false;
  root.traverse((o) => { if (o.isMesh && o.userData.skinTarget === true) hasMarks = true; });
  if (!hasMarks) markWeaponSkinTargets(root);
  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.material) return;
    if (isSkinExcluded(mesh)) return;
    if (!mesh.userData.skinTarget) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) if (m) setMaterialSkin(mesh, m, skin);
  });
}

export function updateWeaponSkinAnimations(dt) {
  if (!(dt > 0) || !animatedMaterials.size) return;
  animTime += dt;
  for (const m of animatedMaterials) {
    const anim = m.userData.skinAnim;
    if (!anim || !m.map) continue;
    m.map.offset.x = (m.map.offset.x + dt * anim.speed) % 1;
    if (anim.pulse && m.emissive) {
      m.emissiveIntensity = 0.36 + Math.sin(animTime * 4 + anim.phase) * 0.16;
    }
  }
}

export function resetWeaponSkinAnimationState() {
  animatedMaterials.clear();
  animTime = 0;
}
