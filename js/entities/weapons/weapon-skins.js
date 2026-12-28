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
  horror: 'assets/textures/weapon_skin_horror.webp',
  retro_gaming: 'assets/textures/weapon_skin_retro-gaming.webp',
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

// Pièces de l'arme qui reçoivent le skin : tout le corps (métal, polymère,
// boîtier, crosse, garde-main, poignée, chargeur...). Restent intacts : le bois
// (Wood/DarkWood), le verre (Glass), les mains et les accessoires.
const SKINNABLE_MATERIALS = new Set([
  'Metal', 'DarkMetal', 'LightMetal', 'LightMetal2', 'Grey', 'MainLight',
  'Main', 'MainDark', 'Black', 'Black2', 'Green',
  // Matières des armes du pack personnages (bots)
  'Grey2', 'DarkGrey', 'LightGrey',
]);
const NON_SKIN_MATERIALS = new Set(['Wood', 'DarkWood', 'Glass']);

function meshSkinMatch(mesh) {
  const names = [];
  if (mesh.name) names.push(mesh.name);
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) if (m?.name) names.push(m.name);
  if (names.some((n) => NON_SKIN_MATERIALS.has(n))) return false;
  return names.some((n) => SKINNABLE_MATERIALS.has(n));
}

export function markWeaponSkinTargets(root) {
  if (!root) return;
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.skinEvaluated) return;
    mesh.userData.skinEvaluated = true;
    mesh.userData.skinTarget = !isSkinExcluded(mesh)
      && meshSkinMatch(mesh)
      && !!mesh.geometry?.attributes?.position;
  });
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
  // Toujours régénérer des UV de box mapping : certains modèles (M16/Mk18/
  // XM177) embarquent des UV inutilisables qui empêchaient la texture de
  // s'afficher sur le corps de l'arme.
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
      vertexColors: !!m.vertexColors,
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
  if (m.vertexColors != null) m.vertexColors = !!base.vertexColors;
}

function setMaterialSkin(mesh, m, skin) {
  const base = materialBase(m);
  const prevHadMap = !!m.map;
  const prevHadEmissiveMap = !!m.emissiveMap;
  const prevVertexColors = !!m.vertexColors;
  m.userData.skinAnim = null;
  animatedMaterials.delete(m);
  if (!skin || (skin.color == null && !skin.style)) {
    restoreBase(m, base);
    m.emissiveMap = null;
    if (prevHadMap !== !!base.hasMap || prevHadEmissiveMap || prevVertexColors !== !!m.vertexColors) m.needsUpdate = true;
    return;
  }
  const style = skin.style || null;
  const tex = style ? getWeaponSkinTexture(style) : null;
  if (tex) {
    ensureWeaponUVs(mesh);
    const isDiamond = style === 'diamond';
    const isElite = style === 'elite_commando' || style === 'elite_sniper';
    const isCyberpunk = style === 'cyberpunk';
    const isHorror = style === 'horror';
    const isRetro = style === 'retro_gaming';
    const useEmissiveMap = isDiamond || isElite || isCyberpunk || isHorror || isRetro;
    m.map = tex;
    m.emissiveMap = useEmissiveMap ? tex : null;
    if (m.color) m.color.set(0xffffff);
    // Les armes des bots utilisent des couleurs par sommet (COLOR_0) :
    // on les désactive pour que la texture du skin ne soit pas assombrie.
    if (m.vertexColors) m.vertexColors = false;
    m.roughness = isDiamond ? 0.16
      : isElite ? 0.28
      : isCyberpunk ? 0.38
      : style === 'gold' ? 0.3
      : (style === 'manga' || style === 'sakura' || style === 'horror' || isRetro) ? 0.48
      : (style === 'neon' || style === 'rainbow') ? 0.34 : 0.52;
    m.metalness = (style === 'sand' || style === 'forest' || style === 'jungle' || style === 'snow' || style === 'camo') ? 0.06
      : (style === 'manga' || style === 'sakura' || style === 'horror' || style === 'retro_gaming' || isCyberpunk) ? 0.14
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
      } else if (isHorror) {
        // Lueur rouge démoniaque vacillante sur le sang et les runes
        m.emissive.setHex(0x9e1a10);
        m.emissiveIntensity = 0.18;
      } else if (isRetro) {
        // Néons cyan/magenta rétro légèrement lumineux
        m.emissive.setHex(0x6a45b8);
        m.emissiveIntensity = 0.24;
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
    if (skin.animated || isHorror) {
      const isAnimated = !!skin.animated || style === 'neon' || style === 'rainbow';
      m.userData.skinAnim = {
        style,
        speed: isAnimated ? (style === 'rainbow' ? 0.16 : 0.1) : 0,
        pulse: isAnimated ? style === 'neon' : true,
        pulseBase: isHorror ? 0.19 : 0.36,
        pulseAmp: isHorror ? 0.12 : 0.16,
        phase: isHorror ? 1.7 : 0,
      };
      animatedMaterials.add(m);
    }
    if (!prevHadMap || prevHadEmissiveMap !== useEmissiveMap || prevVertexColors !== !!m.vertexColors) m.needsUpdate = true;
    return;
  }
  // Camouflage couleur (XP) : teinte les composants ciblés seulement
  const tint = new THREE.Color(skin.color);
  m.map = null;
  m.emissiveMap = null;
  if (m.vertexColors) m.vertexColors = false;
  if (m.color) m.color.setHex(base.color).lerp(tint, 0.62);
  if (m.emissive) {
    m.emissive.copy(tint);
    m.emissiveIntensity = 0.28;
  }
  if (m.roughness != null) m.roughness = base.roughness;
  if (m.metalness != null) m.metalness = base.metalness;
  if (prevHadMap || prevHadEmissiveMap || prevVertexColors !== !!m.vertexColors) m.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Effets animés des skins d'arme : panaches de fumée noire et braises sur
// « Horreur », éclats dorés sur Or/Élite, étincelles sur Diamant/Néon/
// Cyberpunk. Sprites en pool (comme le pool de particules de destruction) :
// aucune allocation pendant les tirs, uniquement sur le modèle d'arme.
// ---------------------------------------------------------------------------
const SKIN_FX = {
  horror: {
    layers: [
      {
        texture: 'smoke', blending: THREE.NormalBlending,
        count: 13, rate: 7, life: [1.1, 1.9],
        size: [0.13, 0.42], opacity: [0.5, 0.78], fadeIn: 0.12, fadeOutStart: 0.32,
        rise: [0.12, 0.26], drift: 0.055, swirl: 0.035, spin: 0.6,
        colors: [0x0f0f0f, 0x1c1515, 0x2f1b18, 0x34100c],
      },
      {
        texture: 'ember', blending: THREE.AdditiveBlending,
        count: 6, rate: 2.2, life: [0.45, 0.9],
        size: [0.02, 0.05], opacity: [0.8, 1.0], fadeIn: 0.05, fadeOutStart: 0.45,
        rise: [0.18, 0.38], drift: 0.09, swirl: 0.06, flicker: true, spin: 1.4,
        colors: [0xff6a2a, 0xd72f18, 0xffb066],
      },
      {
        // Sceaux démoniaques rougeoyants qui flottent dans la fumée
        texture: 'demonRune', blending: THREE.AdditiveBlending,
        count: 3, rate: 0.55, life: [1.8, 2.8],
        size: [0.16, 0.28], opacity: [0.35, 0.6], fadeIn: 0.22, fadeOutStart: 0.45,
        rise: [0.015, 0.05], drift: 0.02, swirl: 0.03, spin: 0.45,
        colors: [0xff2e14, 0xff5a22, 0xd9160c],
      },
    ],
  },
  gold: {
    layers: [
      {
        texture: 'spark', blending: THREE.AdditiveBlending,
        count: 5, rate: 2.4, life: [0.3, 0.65],
        size: [0.02, 0.062], opacity: [0.45, 0.9], fadeIn: 0.08, fadeOutStart: 0.4,
        rise: [0.05, 0.14], drift: 0.06, swirl: 0.02, flicker: true, spin: 1.0,
        colors: [0xffe7a0, 0xffc857, 0xfff3cf],
      },
    ],
  },
  diamond: {
    layers: [
      {
        texture: 'spark', blending: THREE.AdditiveBlending,
        count: 6, rate: 3.0, life: [0.28, 0.55],
        size: [0.015, 0.05], opacity: [0.55, 1.0], fadeIn: 0.06, fadeOutStart: 0.42,
        rise: [0.03, 0.11], drift: 0.07, swirl: 0.02, flicker: true, spin: 1.3,
        colors: [0xffffff, 0xc4f1ff, 0x9fdcff],
      },
    ],
  },
  elite_commando: {
    layers: [
      {
        texture: 'spark', blending: THREE.AdditiveBlending,
        count: 5, rate: 2.1, life: [0.35, 0.7],
        size: [0.015, 0.046], opacity: [0.5, 0.9], fadeIn: 0.08, fadeOutStart: 0.4,
        rise: [0.05, 0.15], drift: 0.05, swirl: 0.02, flicker: true, spin: 1.0,
        colors: [0xffd36a, 0xffb43c, 0xfff0b8],
      },
    ],
  },
  elite_sniper: {
    killScreen: true,
    layers: [
      {
        texture: 'spark', blending: THREE.AdditiveBlending,
        count: 5, rate: 1.9, life: [0.4, 0.8],
        size: [0.015, 0.042], opacity: [0.45, 0.85], fadeIn: 0.08, fadeOutStart: 0.4,
        rise: [0.04, 0.13], drift: 0.045, swirl: 0.02, flicker: true, spin: 0.8,
        colors: [0xffe9b0, 0xd9b45a, 0xffffff],
      },
    ],
  },
  neon: {
    layers: [
      {
        texture: 'spark', blending: THREE.AdditiveBlending,
        count: 4, rate: 2.0, life: [0.25, 0.5],
        size: [0.012, 0.036], opacity: [0.45, 0.85], fadeIn: 0.05, fadeOutStart: 0.4,
        rise: [0.05, 0.14], drift: 0.07, swirl: 0.03, flicker: true, spin: 1.6,
        colors: [0x35e0ff, 0xff45d4, 0x7ee787],
      },
    ],
  },
  cyberpunk: {
    killDance: true,
    layers: [
      {
        texture: 'spark', blending: THREE.AdditiveBlending,
        count: 4, rate: 1.8, life: [0.25, 0.55],
        size: [0.012, 0.036], opacity: [0.45, 0.85], fadeIn: 0.05, fadeOutStart: 0.4,
        rise: [0.04, 0.12], drift: 0.06, swirl: 0.03, flicker: true, spin: 1.2,
        colors: [0xff3fa4, 0x35e0ff, 0x7ef0ff],
      },
    ],
  },
  manga: {
    layers: [
      {
        texture: 'mangaGlyph',
        // Idéogrammes positifs / neutres uniquement (aucun terme blessant)
        glyphs: ['夢', '魂', '風', '月', '花', '龍', '刃', '光', '星', '心', '空', '桜'],
        blending: THREE.NormalBlending,
        count: 8, rate: 1.5, life: [1.3, 2.4],
        size: [0.085, 0.16], opacity: [0.7, 0.95], fadeIn: 0.18, fadeOutStart: 0.55,
        rise: [0.025, 0.07], drift: 0.04, swirl: 0.05, spin: 0.35,
        colors: [0xffffff],
      },
    ],
  },
  retro_gaming: {
    layers: [
      {
        // Petits envahisseurs pixel qui montent le long de l'arme
        texture: 'pixelInvader', blending: THREE.NormalBlending,
        count: 2, rate: 0.45, life: [1.2, 1.9],
        size: [0.045, 0.068], opacity: [0.55, 0.85], fadeIn: 0.12, fadeOutStart: 0.55,
        rise: [0.045, 0.1], drift: 0.03, swirl: 0.012, spin: 0, upright: true, flicker: true,
        colors: [0x35e0ff, 0xff4fd8, 0x7ee787],
      },
      {
        // Cœurs pixelisés
        texture: 'pixelHeart', blending: THREE.NormalBlending,
        count: 3, rate: 0.7, life: [0.9, 1.5],
        size: [0.032, 0.05], opacity: [0.65, 0.9], fadeIn: 0.12, fadeOutStart: 0.58,
        rise: [0.04, 0.09], drift: 0.03, swirl: 0.015, spin: 0, upright: true, flicker: true,
        colors: [0xff4fd8, 0xff6b6b, 0xffe14a],
      },
      {
        // Étoiles pixelisées scintillantes
        texture: 'pixelStar', blending: THREE.NormalBlending,
        count: 3, rate: 0.9, life: [0.6, 1.1],
        size: [0.024, 0.038], opacity: [0.65, 1.0], fadeIn: 0.08, fadeOutStart: 0.45,
        rise: [0.05, 0.12], drift: 0.035, swirl: 0.015, spin: 0, upright: true, flicker: true,
        colors: [0xffe14a, 0x35e0ff, 0xffffff],
      },
    ],
  },
};

const fxTextureCache = new Map();
const fxControllers = new WeakMap();
const fxRootRefs = new Set();
let fxTime = 0;

function getFxSpriteTexture(kind, glyph = '') {
  const cacheKey = kind === 'mangaGlyph' ? `manga:${glyph}` : kind;
  if (fxTextureCache.has(cacheKey)) return fxTextureCache.get(cacheKey);
  if (typeof document === 'undefined') return null;
  const size = kind === 'demonRune' ? 96 : (kind === 'smoke' || kind === 'mangaGlyph' ? 64 : 32);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  if (kind === 'demonRune') {
    const c = size / 2;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(c, c, 35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(c, c, 28, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagramme démoniaque
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 4 / 5);
      const x = c + Math.cos(a) * 29;
      const y = c + Math.sin(a) * 29;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Points runiques autour du cercle
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8;
      const x = c + Math.cos(a) * 41;
      const y = c + Math.sin(a) * 41;
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  } else if (kind === 'mangaGlyph') {
    // Idéogramme style lettrage manga : contour noir épais + intérieur blanc
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 40px "Yu Gothic", "Yu Gothic UI", "MS Gothic", "Meiryo", "Noto Sans JP", "Hiragino Sans", sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0a0a0a';
    ctx.strokeText(glyph, size / 2, size / 2 + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(glyph, size / 2, size / 2 + 2);
  } else if (kind === 'pixelHeart' || kind === 'pixelStar' || kind === 'pixelInvader') {
    // Icônes pixel art rétro-gaming (8×8, blanc teinté par le sprite)
    const ICONS = {
      pixelHeart: [
        '..XX.XX.',
        '.XXXXXX.',
        'XXXXXXXX',
        'XXXXXXXX',
        '.XXXXXX.',
        '..XXXX..',
        '...XX...',
        '........',
      ],
      pixelStar: [
        '...XX...',
        '...XX...',
        '..XXXX..',
        'XXXXXXXX',
        'XXXXXXXX',
        '..XXXX..',
        '...XX...',
        '...XX...',
      ],
      pixelInvader: [
        '..X..X..',
        '...XX...',
        '.XXXXXX.',
        'XX.XX.XX',
        'XXXXXXXX',
        'X.XXXX.X',
        'X.X..X.X',
        '..X..X..',
      ],
    };
    const rows = ICONS[kind];
    const cell = size / 8;
    ctx.fillStyle = '#ffffff';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (rows[y][x] === 'X') ctx.fillRect(x * cell, y * cell, cell + 0.25, cell + 0.25);
      }
    }
  } else if (kind === 'smoke') {
    // Plusieurs bouffées douces superposées pour un panache irrégulier
    const rnd = seededRandom(909);
    for (let i = 0; i < 9; i++) {
      const cx = size * (0.32 + rnd() * 0.36);
      const cy = size * (0.32 + rnd() * 0.36);
      const r = size * (0.22 + rnd() * 0.22);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      const a = 0.24 + rnd() * 0.22;
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
  } else if (kind === 'ember') {
    const c = size / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else {
    // Éclat en croix (spark)
    const c = size / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, c); ctx.lineTo(size, c);
    ctx.moveTo(c, 0); ctx.lineTo(c, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (kind === 'pixelHeart' || kind === 'pixelStar' || kind === 'pixelInvader') {
    // Garde les pixels nets (pas de flou d'interpolation)
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  }
  fxTextureCache.set(cacheKey, tex);
  return tex;
}

function isFxVisible(root) {
  for (let o = root; o; o = o.parent) {
    if (o.visible === false) return false;
  }
  return true;
}

function removeForeignFxGroups(root) {
  for (let i = root.children.length - 1; i >= 0; i--) {
    const ch = root.children[i];
    if (ch.userData?.weaponSkinFxGroup) root.remove(ch);
  }
}

function removeFxController(root) {
  const ctrl = fxControllers.get(root);
  if (!ctrl) return;
  fxControllers.delete(root);
  if (ctrl.ref) fxRootRefs.delete(ctrl.ref);
  if (ctrl.pools) {
    for (const pool of ctrl.pools) {
      for (const p of pool.sprites) {
        try { p.mat.dispose?.(); } catch { /* ignore */ }
      }
    }
  }
  if (ctrl.dancer) {
    for (const m of ctrl.dancer.mats) {
      try { m.dispose?.(); } catch { /* ignore */ }
    }
    ctrl.dancer.group?.traverse?.((o) => { try { o.geometry?.dispose?.(); } catch { /* ignore */ } });
  }
  if (ctrl.killScreen) {
    const s = ctrl.killScreen;
    if (s.ref) killScreenRefs.delete(s.ref);
    try { s.tex?.dispose?.(); s.mat?.dispose?.(); s.backMat?.dispose?.(); s.frameMat?.dispose?.(); } catch { /* ignore */ }
    for (const g of s.geos || []) { try { g.dispose?.(); } catch { /* ignore */ } }
  }
  ctrl.group?.removeFromParent?.();
}

function syncWeaponSkinFx(root, skin) {
  const key = skin?.fx || skin?.style || null;
  const def = key && SKIN_FX[key] ? SKIN_FX[key] : null;
  const prev = fxControllers.get(root);
  if (!def) {
    if (prev) removeFxController(root);
    removeForeignFxGroups(root);
    return;
  }
  if (prev && prev.key === key) return;
  if (prev) removeFxController(root);
  removeForeignFxGroups(root);
  const group = new THREE.Group();
  group.name = 'weaponSkinFx';
  group.userData.weaponSkinFxGroup = true;
  root.add(group);
  const ctrl = {
    key, def, root, group,
    pools: null, anchors: null, extent: 1,
    ref: typeof WeakRef === 'function' ? new WeakRef(root) : null,
  };
  fxControllers.set(root, ctrl);
  if (ctrl.ref) fxRootRefs.add(ctrl.ref);
  // Écran de compteur de kills (skin Élite Sniper) créé dès l'application
  // pour apparaître aussi dans les aperçus / vignettes statiques.
  if (def.killScreen) ensureKillScreen(ctrl);
}

function computeFxAnchors(root) {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  const mat = new THREE.Matrix4();
  const invRoot = new THREE.Matrix4();
  let found = false;
  try {
    root.updateWorldMatrix(true, true);
    invRoot.copy(root.matrixWorld).invert();
    root.traverse((o) => {
      if (!o.isMesh || !o.userData?.skinTarget || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox?.();
      const bb = o.geometry.boundingBox;
      if (!bb || bb.isEmpty()) return;
      mat.multiplyMatrices(invRoot, o.matrixWorld);
      tmp.copy(bb).applyMatrix4(mat);
      box.union(tmp);
      found = true;
    });
  } catch { found = false; }
  if (!found || box.isEmpty()) {
    try { box.setFromObject(root); } catch { /* ignore */ }
  }
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.1, 0, -0.3), new THREE.Vector3(0.1, 0.15, 0.1));
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const sx = Math.max(size.x, 0.04), sy = Math.max(size.y, 0.04), sz = Math.max(size.z, 0.04);
  const extent = Math.max(sx, sy, sz, 0.2);
  return {
    extent,
    // Point sur la culasse / partie supérieure du boîtier (pour le démon néon)
    boltPoint: new THREE.Vector3(center.x, box.max.y + sy * 0.02, center.z + sz * 0.1),
    // Écran de compteur : petit boîtier plaqué sur le côté gauche du boîtier,
    // près de la culasse (le décalage latéral est ajusté dans ensureKillScreen).
    screenPoint: new THREE.Vector3(
      box.min.x - sx * 0.015 - extent * 0.03,
      box.max.y - sy * 0.36,
      center.z + sz * 0.12
    ),
    screenSize: {
      w: Math.max(0.04, extent * 0.075),
      h: Math.max(0.02, extent * 0.038),
      thick: Math.max(0.006, extent * 0.011),
    },
    anchors: [
      new THREE.Vector3(center.x + sx * 0.06, box.max.y + sy * 0.03, center.z + sz * 0.1),
      new THREE.Vector3(center.x - sx * 0.12, box.max.y + sy * 0.02, center.z - sz * 0.12),
      new THREE.Vector3(center.x + sx * 0.44, box.max.y - sy * 0.04, center.z - sz * 0.02),
    ],
  };
}

function ensureFxGeometry(ctrl) {
  if (ctrl.anchors) return;
  const geo = computeFxAnchors(ctrl.root);
  ctrl.anchors = geo.anchors;
  ctrl.extent = geo.extent;
  ctrl.boltPoint = geo.boltPoint;
  ctrl.screenPoint = geo.screenPoint;
  ctrl.screenSize = geo.screenSize;
}

// Compteur de kills affiché sur l'écran du skin Élite Sniper.
let weaponKillCount = 0;
const killScreenRefs = new Set();

export function setWeaponSkinKillCount(count) {
  const next = Math.max(0, Math.floor(Number(count) || 0));
  if (next === weaponKillCount) return;
  weaponKillCount = next;
  for (const ref of Array.from(killScreenRefs)) {
    const screen = ref.deref?.();
    if (!screen) { killScreenRefs.delete(ref); continue; }
    drawKillScreen(screen);
  }
}

// Affiche temporairement un smiley animé sur l'écran du skin Élite Sniper
// (à la place du compteur), puis l'écran revient au nombre de kills.
export function triggerWeaponSkinKillSmiley(duration = 1.7) {
  const dur = Math.max(0.4, Number(duration) || 1.7);
  let any = false;
  for (const ref of Array.from(killScreenRefs)) {
    const screen = ref.deref?.();
    if (!screen) { killScreenRefs.delete(ref); continue; }
    screen.smiley = dur;
    screen.smileyTotal = dur;
    drawKillScreen(screen);
    any = true;
  }
  return any;
}

function updateKillScreenAnimations(dt) {
  if (!killScreenRefs.size) return;
  for (const ref of Array.from(killScreenRefs)) {
    const screen = ref.deref?.();
    if (!screen) { killScreenRefs.delete(ref); continue; }
    if (!(screen.smiley > 0)) continue;
    screen.smiley = Math.max(0, screen.smiley - dt);
    drawKillScreen(screen);
  }
}

function drawKillScreen(screen) {
  const ctx = screen.ctx;
  const W = screen.w, H = screen.h;
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);
  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  rr(2, 2, W - 4, H - 4, 14);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1116');
  bg.addColorStop(1, '#04070a');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.save();
  rr(2, 2, W - 4, H - 4, 14);
  ctx.clip();
  // Halo doré + scanlines
  const glow = ctx.createRadialGradient(W / 2, H * 0.64, 4, W / 2, H * 0.64, W * 0.56);
  glow.addColorStop(0, 'rgba(255,196,80,0.2)');
  glow.addColorStop(1, 'rgba(255,196,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  // Bandeau titre
  ctx.fillStyle = 'rgba(212,175,55,0.14)';
  ctx.fillRect(10, 10, W - 20, 27);
  ctx.strokeStyle = 'rgba(232,199,106,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(28, 23.5); ctx.lineTo(84, 23.5);
  ctx.moveTo(W - 84, 23.5); ctx.lineTo(W - 28, 23.5);
  ctx.stroke();
  ctx.fillStyle = '#e8c76a';
  ctx.font = '800 17px "Bahnschrift", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KILLS', W / 2, 24);
  // Coins dorés
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 3;
  for (const [x, y, sx, sy] of [[1, 1, 1, 1], [W - 1, 1, -1, 1], [1, H - 1, 1, -1], [W - 1, H - 1, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * 24);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * 24, y);
    ctx.stroke();
  }
  ctx.restore();
  if (screen.smiley > 0) {
    const total = screen.smileyTotal || 1.7;
    drawKillScreenSmiley(ctx, W, H, Math.max(0, total - screen.smiley), total);
  } else {
    drawKillScreenNumber(ctx, W, H);
  }
  // Petit voyant actif
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(20, 23.5, 4, 0, Math.PI * 2);
  ctx.fill();
  if (screen.tex) screen.tex.needsUpdate = true;
}

function drawKillScreenNumber(ctx, W, H) {
  // Nombre de kills (or brossé lumineux)
  const txt = String(weaponKillCount);
  const size = txt.length >= 6 ? 38 : txt.length === 5 ? 46 : txt.length === 4 ? 54 : 68;
  ctx.font = `900 ${size}px "Bahnschrift", "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,70,0.85)';
  ctx.shadowBlur = 16;
  const grad = ctx.createLinearGradient(0, 46, 0, 112);
  grad.addColorStop(0, '#fff6d8');
  grad.addColorStop(0.55, '#ffd36a');
  grad.addColorStop(1, '#d3921f');
  ctx.fillStyle = grad;
  ctx.fillText(txt, W / 2, 80);
  ctx.restore();
}

function drawKillScreenSmiley(ctx, W, H, elapsed, total) {
  const fadeIn = Math.min(1, elapsed / 0.16);
  const fadeOut = Math.min(1, Math.max(0, (total - elapsed) / 0.2));
  const alpha = Math.min(fadeIn, fadeOut * 4);
  const pop = 0.72 + 0.28 * Math.min(1, elapsed / 0.16);
  const bounce = Math.abs(Math.sin(elapsed * 10)) * 5;
  const cx = W / 2;
  const cy = 79 - bounce;
  const R = 35;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(elapsed * 9) * 0.08);
  const squash = Math.sin(elapsed * 14) * 0.035;
  ctx.scale(pop * (1 + squash), pop * (1 - squash));
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  // Visage jaune/or lumineux
  ctx.shadowColor = 'rgba(255,205,90,0.95)';
  ctx.shadowBlur = 20;
  const faceGrad = ctx.createRadialGradient(-R * 0.32, -R * 0.36, 3, 0, 0, R * 1.12);
  faceGrad.addColorStop(0, '#fff7cc');
  faceGrad.addColorStop(0.42, '#ffd95a');
  faceGrad.addColorStop(1, '#e29a1a');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#2a1c06';
  ctx.stroke();
  // Yeux (clignement + clin d'œil complice)
  const blink = (elapsed % 0.95) > 0.82;
  const wink = elapsed > 0.62 && elapsed < 0.95;
  const drawEye = (ex, ey, closed) => {
    ctx.strokeStyle = '#2a1c06';
    ctx.lineCap = 'round';
    if (closed) {
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 7, Math.PI * 1.12, Math.PI * 1.88);
      ctx.lineWidth = 4;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2a1c06';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 4.6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath();
      ctx.arc(ex - 1.4, ey - 2.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawEye(-13, -7, blink);
  drawEye(13, -7, blink || wink);
  // Grand sourire
  ctx.strokeStyle = '#2a1c06';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 4, 23, Math.PI * 0.14, Math.PI * 0.86);
  ctx.stroke();
  ctx.restore();
  // Petites étincelles autour du smiley
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const tw = elapsed * 6;
  for (let i = 0; i < 5; i++) {
    const a = tw + (i / 5) * Math.PI * 2;
    const rad = 50 + Math.sin(tw * 1.7 + i) * 5;
    const sx = cx + Math.cos(a) * rad;
    const sy = cy + Math.sin(a) * rad * 0.62;
    const sr = 3.5 + Math.sin(tw * 2.3 + i * 1.7) * 1.6;
    ctx.fillStyle = i % 2 === 0 ? '#fff3b0' : '#ffd45a';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 2);
    ctx.lineTo(sx + sr * 0.55, sy - sr * 0.55);
    ctx.lineTo(sx + sr * 2, sy);
    ctx.lineTo(sx + sr * 0.55, sy + sr * 0.55);
    ctx.lineTo(sx, sy + sr * 2);
    ctx.lineTo(sx - sr * 0.55, sy + sr * 0.55);
    ctx.lineTo(sx - sr * 2, sy);
    ctx.lineTo(sx - sr * 0.55, sy - sr * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Scène arcade Pac-Man (overlay HUD au moment d'une élimination avec le skin
// Rétro Gaming) : Pac-Man mange un fantôme bleu apeuré, le score 200 s'affiche
// puis seuls les yeux du fantôme s'envolent comme dans Pac-Man.
export function drawRetroPacmanScene(ctx, W, H, elapsed = 0, total = 2.4, active = false) {
  if (!ctx || !(W > 0) || !(H > 0)) return;
  const VW = 256, VH = 128;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  ctx.scale(W / VW, H / VH);
  // Fond CRT sombre + scanlines
  const bg = ctx.createLinearGradient(0, 0, 0, VH);
  bg.addColorStop(0, '#090b20');
  bg.addColorStop(1, '#020208');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(100, 180, 255, 0.07)';
  for (let y = 0; y < VH; y += 4) ctx.fillRect(0, y, VW, 1);
  // Cadre néon cyan / bleu
  ctx.strokeStyle = '#1f6bff';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, VW - 12, VH - 12);
  ctx.strokeStyle = '#35e0ff';
  ctx.lineWidth = 1;
  ctx.strokeRect(11, 11, VW - 22, VH - 22);

  const dur = Math.max(0.6, Number(total) || 2.4);
  const el = Math.max(0, Number(elapsed) || 0);
  const t = active ? Math.min(1, el / dur) : 0;
  const eatAt = 0.34;
  const eaten = active && t >= eatAt;
  const rowY = 76;
  const pacR = 17;
  const lunge = active ? Math.min(1, t / eatAt) : 0;
  const pacX = active ? 78 + lunge * 22 : 92;
  const ghostX = 132;
  const ghostY = rowY + Math.sin(el * 10) * 2;
  const mouthOpen = active ? 0.07 + Math.abs(Math.sin(el * 17)) * 0.62 : 0.48;
  const score = eaten ? 200 : 0;

  // Score / titre arcade
  ctx.textBaseline = 'top';
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff5a5a';
  ctx.fillText('1UP', 20, 15);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(score).padStart(2, '0'), 20, 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14a';
  ctx.fillText('PAC-KILL', VW / 2, 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#35e0ff';
  ctx.fillText(active ? 'READY!' : 'HIGH 000', VW - 20, 15);

  // Murs du labyrinthe simplifié
  ctx.fillStyle = '#1f5cff';
  ctx.fillRect(22, 44, VW - 44, 3);
  ctx.fillRect(22, 106, VW - 44, 3);
  ctx.fillRect(22, 44, 3, 16);
  ctx.fillRect(22, 92, 3, 17);
  ctx.fillRect(VW - 25, 44, 3, 16);
  ctx.fillRect(VW - 25, 92, 3, 17);

  if (!eaten) {
    // Fantôme apeuré bleu (clignote en blanc juste avant d'être mangé)
    const flash = active && t > eatAt - 0.12 && Math.floor(el * 20) % 2 === 0;
    const bodyColor = flash ? '#ffffff' : '#1f4dff';
    const faceColor = flash ? '#173cff' : '#ffd9e8';
    let ghostR = 14;
    if (active && t > eatAt - 0.08) {
      ghostR *= Math.max(0.25, 1 - (t - (eatAt - 0.08)) / 0.08);
    }
    drawFrightenedGhost(ctx, ghostX, ghostY, ghostR, el, bodyColor, faceColor);
  } else {
    // Score « 200 » qui s'échappe quand le fantôme est avalé
    const sinceEat = t - eatAt;
    const popRemain = 1 - sinceEat / 0.34;
    if (popRemain > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, popRemain * 2.5);
      ctx.fillStyle = '#35e0ff';
      ctx.font = 'bold 15px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('200', 158, 46 - (1 - popRemain) * 8);
      ctx.restore();
    }
    // Seuls les yeux du fantôme s'envolent vers la droite hors de l'écran
    const et = Math.min(1, sinceEat / (1 - eatAt));
    const ease = 1 - Math.pow(1 - et, 1.8);
    const eyeX = ghostX + ease * 128;
    const eyeY = rowY - Math.sin(et * Math.PI * 0.5) * 28 + Math.sin(el * 14) * 3 * (1 - et * 0.5);
    drawPixelGhostEyes(ctx, eyeX, eyeY, 1, -1);
  }
  drawPixelPacman(ctx, pacX, rowY, pacR, mouthOpen);
  ctx.restore();
}

// Pac-Man en pixels (grille 4×4) tourné vers la droite, bouche ouverte.
function drawPixelPacman(ctx, cx, cy, radius, mouthOpen) {
  const G = 4;
  const x0 = Math.floor((cx - radius) / G);
  const x1 = Math.ceil((cx + radius) / G);
  const y0 = Math.floor((cy - radius) / G);
  const y1 = Math.ceil((cy + radius) / G);
  ctx.fillStyle = '#ffe14a';
  for (let gy = y0; gy < y1; gy++) {
    for (let gx = x0; gx < x1; gx++) {
      const px = gx * G + G / 2;
      const py = gy * G + G / 2;
      const dx = px - cx, dy = py - cy;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (dx > 0.5 && Math.abs(Math.atan2(dy, dx)) < mouthOpen) continue;
      ctx.fillRect(gx * G, gy * G, G, G);
    }
  }
  // Œil pixel sombre
  ctx.fillStyle = '#101018';
  const ex = Math.floor((cx + radius * 0.1) / G) * G;
  const ey = Math.floor((cy - radius * 0.46) / G) * G;
  ctx.fillRect(ex, ey, G, G);
}

// Fantôme apeuré pixelisé (corps bleu/blanc, jupe ondulée, yeux et bouche
// zigzag) sur le point d'être mangé par Pac-Man.
function drawFrightenedGhost(ctx, cx, cy, radius, elapsed, bodyColor, faceColor) {
  const G = 4;
  const x0 = Math.floor((cx - radius) / G);
  const x1 = Math.ceil((cx + radius) / G);
  const y0 = Math.floor((cy - radius) / G);
  const y1 = Math.ceil((cy + radius) / G);
  const wave = Math.floor(elapsed * 9) % 2;
  ctx.fillStyle = bodyColor;
  for (let gy = y0; gy < y1; gy++) {
    for (let gx = x0; gx < x1; gx++) {
      const px = gx * G + G / 2;
      const py = gy * G + G / 2;
      const dx = px - cx, dy = py - cy;
      if (dy < 0) {
        if (dx * dx + dy * dy > radius * radius) continue;
      } else {
        if (Math.abs(dx) > radius) continue;
        if (dy > radius * 0.6) {
          const tooth = ((gx - x0 + wave) % 2 + 2) % 2;
          if (tooth === 0 || dy > radius * 0.9) continue;
        }
      }
      ctx.fillRect(gx * G, gy * G, G, G);
    }
  }
  ctx.fillStyle = faceColor;
  const eyeY = Math.round((cy - radius * 0.35) / G) * G;
  const eyeLX = Math.round((cx - 6) / G) * G;
  ctx.fillRect(eyeLX, eyeY, G, G);
  ctx.fillRect(eyeLX + G * 2, eyeY, G, G);
  const m0 = Math.round((cx - 10) / G) * G;
  const mouthY = Math.round((cy + radius * 0.18) / G) * G;
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(m0 + i * G, mouthY + ((i % 2) ? -G : 0), G, G);
  }
}

// Yeux du fantôme mangé : deux yeux blancs pixelisés avec pupilles bleues
// regardant dans la direction où ils s'envolent.
function drawPixelGhostEyes(ctx, cx, cy, lookX = 1, lookY = -1) {
  const G = 3;
  const eyeY = Math.round((cy - 7) / G) * G;
  const drawOne = (x) => {
    ctx.fillStyle = '#ffffff';
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        if ((row === 0 || row === 3) && (col === 0 || col === 2)) continue;
        ctx.fillRect(x + col * G, eyeY + row * G, G, G);
      }
    }
    ctx.fillStyle = '#173cff';
    const pupCol = lookX < 0 ? 0 : 2;
    const pupRow = lookY < 0 ? 1 : 2;
    ctx.fillRect(x + pupCol * G, eyeY + pupRow * G, G, G);
  };
  const leftX = Math.round((cx - 11) / G) * G;
  const rightX = Math.round((cx + 2) / G) * G;
  drawOne(leftX);
  drawOne(rightX);
}

function ensureKillScreen(ctrl) {
  if (ctrl.killScreen) return ctrl.killScreen;
  if (typeof document === 'undefined') return null;
  ensureFxGeometry(ctrl);
  const { w, h, thick } = ctrl.screenSize;
  const sp = ctrl.screenPoint;
  const group = new THREE.Group();
  group.name = 'weaponSkinKillScreen';
  // Cadran monté sur le flanc gauche, incliné vers le joueur (vue
  // arrière-gauche de l'arme) sans traverser ni masquer le corps de l'arme.
  const normal = new THREE.Vector3(-0.78, 0.20, 0.59).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3().crossVectors(up, normal).normalize();
  const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize();
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, normal));
  group.position.copy(sp).addScaledVector(normal, thick * 0.75 + ctrl.extent * 0.005);
  // Boîtier + cadre doré (face avant sur +Z local) + patte de fixation
  const backGeo = new THREE.BoxGeometry(w * 1.06, h * 1.14, thick);
  const backMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.42, metalness: 0.75 });
  const back = new THREE.Mesh(backGeo, backMat);
  const frameGeo = new THREE.BoxGeometry(w * 1.17, h * 1.26, thick * 0.82);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.85, emissive: 0x3a2a08, emissiveIntensity: 0.4 });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.z = -thick * 0.08;
  // Patte de fixation suffisamment longue pour rejoindre le flanc de l'arme.
  const armDepth = Math.max(thick * 2.5, ctrl.extent * 0.052);
  const armGeo = new THREE.BoxGeometry(w * 0.14, h * 0.34, armDepth);
  const arm = new THREE.Mesh(armGeo, backMat);
  arm.position.set(0, 0, -armDepth * 0.55);
  group.add(frame, back, arm);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.toneMapped = false;
  const screenGeo = new THREE.PlaneGeometry(w, h);
  const plane = new THREE.Mesh(screenGeo, mat);
  plane.position.set(0, 0, thick * 0.5 + 0.0015);
  plane.renderOrder = 2;
  group.add(plane);
  ctrl.group.add(group);
  const screen = {
    group, ctx, tex, mat, backMat, frameMat,
    w: canvas.width, h: canvas.height,
    geos: [backGeo, frameGeo, armGeo, screenGeo],
  };
  screen.ref = typeof WeakRef === 'function' ? new WeakRef(screen) : null;
  drawKillScreen(screen);
  ctrl.killScreen = screen;
  if (screen.ref) killScreenRefs.add(screen.ref);
  return screen;
}

function buildFxPool(ctrl) {
  if (ctrl.pools) return;
  ensureFxGeometry(ctrl);
  ctrl.pools = ctrl.def.layers.map((layer) => {
    const sprites = [];
    for (let i = 0; i < layer.count; i++) {
      const tex = layer.glyphs
        ? getFxSpriteTexture('mangaGlyph', layer.glyphs[i % layer.glyphs.length])
        : getFxSpriteTexture(layer.texture);
      if (!tex) break;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        blending: layer.blending ?? THREE.NormalBlending,
        rotation: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.frustumCulled = false;
      sprite.renderOrder = 6;
      ctrl.group.add(sprite);
      sprites.push({
        sprite, mat, active: false, life: 0, maxLife: 1,
        vx: 0, vy: 0, vz: 0, size0: 0.04, size1: 0.1, opacity: 0.4,
        rot: 0, spin: 0, swirlAmp: 0, swirlPhase: 0,
      });
    }
    return { layer, sprites, acc: 0, cursor: 0 };
  });
}

function deactivateFxPool(ctrl) {
  if (!ctrl) return;
  if (ctrl.dancer?.group) ctrl.dancer.group.visible = false;
  if (!ctrl.pools) return;
  for (const pool of ctrl.pools) {
    pool.acc = 0;
    for (const p of pool.sprites) {
      p.active = false;
      p.sprite.visible = false;
      p.mat.opacity = 0;
    }
  }
}

// Petit démon néon (skin Cyberpunk) qui danse sur la culasse à chaque kill.
function ensureFxDancer(ctrl) {
  if (ctrl.dancer) return ctrl.dancer;
  const group = new THREE.Group();
  group.name = 'weaponSkinDancer';
  group.visible = false;
  const mats = [];
  const mkMat = (hex) => {
    const m = new THREE.MeshBasicMaterial({ color: hex });
    mats.push(m);
    return m;
  };
  const bodyMat = mkMat(0x35e0ff);
  const accentMat = mkMat(0xff3fa4);
  const legMat = mkMat(0x9d5cff);
  const hornMat = mkMat(0xffe45c);
  const eyeMat = mkMat(0xffffff);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.34, 6), bodyMat);
  body.position.y = 0.5;
  group.add(body);

  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), accentMat);
  skull.position.y = 0.82;
  head.add(skull);
  const eyeGeo = new THREE.SphereGeometry(0.028, 6, 5);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.055, 0.85, 0.135);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.055, 0.85, 0.135);
  head.add(eyeL, eyeR);
  const hornGeo = new THREE.ConeGeometry(0.045, 0.17, 6);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(-0.095, 0.98, 0);
  hornL.rotation.z = 0.35;
  const hornR = new THREE.Mesh(hornGeo, hornMat);
  hornR.position.set(0.095, 0.98, 0);
  hornR.rotation.z = -0.35;
  head.add(hornL, hornR);
  group.add(head);

  const limbGeo = new THREE.BoxGeometry(0.07, 0.26, 0.07);
  limbGeo.translate(0, -0.13, 0);
  const armL = new THREE.Group();
  armL.position.set(-0.17, 0.64, 0);
  armL.add(new THREE.Mesh(limbGeo, bodyMat));
  const armR = new THREE.Group();
  armR.position.set(0.17, 0.64, 0);
  armR.add(new THREE.Mesh(limbGeo, bodyMat));
  group.add(armL, armR);

  const legGeo = new THREE.BoxGeometry(0.085, 0.28, 0.085);
  legGeo.translate(0, -0.14, 0);
  const legL = new THREE.Group();
  legL.position.set(-0.075, 0.33, 0);
  legL.add(new THREE.Mesh(legGeo, legMat));
  const legR = new THREE.Group();
  legR.position.set(0.075, 0.33, 0);
  legR.add(new THREE.Mesh(legGeo, legMat));
  group.add(legL, legR);

  // Halo néon additif autour du personnage
  let glow = null;
  const glowTex = getFxSpriteTexture('ember');
  if (glowTex) {
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x35e0ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    mats.push(glowMat);
    glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 0.55, 0);
    glow.scale.set(1.5, 1.5, 1);
    group.add(glow);
  }
  ctrl.group.add(group);
  ctrl.dancer = {
    group, bodyMat, accentMat, legMat, hornMat, eyeMat, glow,
    armL, armR, legL, legR, head,
    time: 0, duration: 0, baseY: 0, style: 0, mats,
  };
  return ctrl.dancer;
}

function updateFxDancer(ctrl, dt, now) {
  const d = ctrl.dancer;
  if (!d || !d.group.visible) return;
  d.time += dt;
  const t = d.time / d.duration;
  if (t >= 1) {
    d.group.visible = false;
    return;
  }
  const ext = ctrl.extent;
  const intro = Math.min(1, d.time / 0.14);
  const outro = Math.min(1, (1 - t) / 0.14);
  const pop = Math.min(intro, outro);
  const beat = d.time * 11 + d.style * 1.7;
  d.group.scale.setScalar(ext * 0.26 * (0.78 + 0.22 * pop));
  d.group.position.y = d.baseY + Math.abs(Math.sin(beat)) * ext * 0.055;
  d.group.rotation.z = Math.sin(beat) * 0.22;
  d.group.rotation.y = Math.sin(d.time * 5 + d.style) * 0.45;
  d.group.rotation.x = Math.sin(beat * 0.5) * 0.1;
  // Bras levés en alternance (danse), jambes qui sautillent, tête qui dodeline
  d.armL.rotation.z = -0.4 - (0.5 + 0.5 * Math.sin(beat)) * 1.9;
  d.armR.rotation.z = 0.4 + (0.5 + 0.5 * Math.sin(beat + Math.PI)) * 1.9;
  d.armL.rotation.x = Math.sin(beat * 0.5) * 0.45;
  d.armR.rotation.x = -Math.sin(beat * 0.5) * 0.45;
  d.legL.rotation.z = Math.sin(beat) * 0.35;
  d.legR.rotation.z = -Math.sin(beat) * 0.35;
  d.legL.rotation.x = Math.cos(beat) * 0.3;
  d.legR.rotation.x = -Math.cos(beat) * 0.3;
  d.head.rotation.z = Math.sin(beat * 2) * 0.25;
  const hue = (now * 0.55 + d.style * 0.25) % 1;
  d.bodyMat.color.setHSL(hue, 1, 0.6);
  d.accentMat.color.setHSL((hue + 0.35) % 1, 1, 0.62);
  d.legMat.color.setHSL((hue + 0.68) % 1, 1, 0.6);
  d.hornMat.color.setHSL((hue + 0.12) % 1, 1, 0.68);
  if (d.glow) {
    d.glow.material.color.setHSL(hue, 1, 0.6);
    d.glow.material.opacity = 0.28 + 0.14 * Math.sin(beat);
  }
}

function spawnFxSprite(ctrl, pool) {
  const layer = pool.layer;
  const sprites = pool.sprites;
  if (!sprites.length) return;
  let chosen = null;
  for (let i = 0; i < sprites.length; i++) {
    const idx = (pool.cursor + i) % sprites.length;
    if (!sprites[idx].active) {
      chosen = sprites[idx];
      pool.cursor = (idx + 1) % sprites.length;
      break;
    }
  }
  if (!chosen) return; // pool saturé : la fumée s'éclaircit naturellement
  const anchor = ctrl.anchors[Math.floor(Math.random() * ctrl.anchors.length)];
  const ext = ctrl.extent;
  const r = (a, b) => a + Math.random() * (b - a);
  chosen.active = true;
  chosen.life = 0;
  chosen.maxLife = r(layer.life[0], layer.life[1]);
  chosen.vx = (Math.random() - 0.5) * 2 * (layer.drift || 0) * ext;
  chosen.vy = r(layer.rise[0], layer.rise[1]) * ext;
  chosen.vz = (Math.random() - 0.5) * 2 * (layer.drift || 0) * ext;
  chosen.swirlAmp = (layer.swirl || 0) * ext;
  chosen.swirlPhase = Math.random() * Math.PI * 2;
  chosen.size0 = layer.size[0] * ext;
  chosen.size1 = layer.size[1] * ext * (0.85 + Math.random() * 0.35);
  chosen.opacity = r(layer.opacity[0], layer.opacity[1]);
  chosen.rot = layer.upright ? 0 : Math.random() * Math.PI * 2;
  chosen.spin = layer.upright ? 0 : (Math.random() - 0.5) * 2 * (layer.spin || 0);
  const spr = chosen.sprite;
  spr.position.set(
    anchor.x + (Math.random() - 0.5) * ext * 0.05,
    anchor.y + (Math.random() - 0.5) * ext * 0.03,
    anchor.z + (Math.random() - 0.5) * ext * 0.05
  );
  spr.scale.set(chosen.size0, chosen.size0, 1);
  spr.visible = true;
  chosen.mat.color.setHex(layer.colors[Math.floor(Math.random() * layer.colors.length)]);
  chosen.mat.opacity = 0;
  chosen.mat.rotation = chosen.rot;
}

function updateFxController(ctrl, dt, now) {
  if (!isFxVisible(ctrl.root)) {
    deactivateFxPool(ctrl);
    return;
  }
  buildFxPool(ctrl);
  const step = Math.min(dt, 0.12);
  for (const pool of ctrl.pools) {
    const layer = pool.layer;
    if (pool.sprites.length) {
      pool.acc = Math.min(pool.acc + step * layer.rate, 3);
      let guard = 0;
      while (pool.acc >= 1 && guard++ < 5) {
        pool.acc -= 1;
        spawnFxSprite(ctrl, pool);
      }
    }
    for (const p of pool.sprites) {
      if (!p.active) continue;
      p.life += step;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.sprite.visible = false;
        p.mat.opacity = 0;
        continue;
      }
      const spr = p.sprite;
      spr.position.x += (p.vx + Math.sin(now * 2.4 + p.swirlPhase) * p.swirlAmp) * step;
      spr.position.y += p.vy * step;
      spr.position.z += (p.vz + Math.cos(now * 2.1 + p.swirlPhase) * p.swirlAmp * 0.6) * step;
      const grow = 1 - (1 - t) * (1 - t);
      const scale = p.size0 + (p.size1 - p.size0) * grow;
      spr.scale.set(scale, scale, 1);
      const fadeIn = Math.min(1, t / (layer.fadeIn || 0.1));
      const fadeStart = layer.fadeOutStart ?? 0.35;
      let fadeOut = 1;
      if (t > fadeStart) {
        const u = (t - fadeStart) / (1 - fadeStart);
        fadeOut = 1 - u * u * (3 - 2 * u);
      }
      let alpha = p.opacity * fadeIn * fadeOut;
      if (layer.flicker) alpha *= 0.72 + 0.28 * Math.sin(now * 22 + p.swirlPhase);
      p.mat.opacity = Math.max(0, Math.min(1, alpha));
      p.mat.rotation = p.rot + p.spin * p.life;
    }
  }
  if (ctrl.dancer?.group.visible) updateFxDancer(ctrl, step, now);
}

// Déclenche l'animation de kill d'un skin (démon néon qui danse sur la
// culasse pour Cyberpunk). À appeler sur le modèle d'arme équipé.
export function triggerWeaponSkinKillFx(root, skin) {
  if (!root) return false;
  const ctrl = fxControllers.get(root);
  if (!ctrl || !ctrl.def?.killDance) return false;
  buildFxPool(ctrl);
  const bolt = ctrl.boltPoint || ctrl.anchors?.[0] || new THREE.Vector3();
  const ext = ctrl.extent;
  const dancer = ensureFxDancer(ctrl);
  dancer.baseY = bolt.y + ext * 0.005;
  dancer.group.position.set(bolt.x, dancer.baseY, bolt.z);
  dancer.group.scale.setScalar(ext * 0.26);
  dancer.group.visible = true;
  dancer.time = 0;
  dancer.duration = 2.15;
  dancer.style = (dancer.style + 1) % 3;
  return true;
}

function updateWeaponSkinFx(dt) {
  if (!fxRootRefs.size) return;
  fxTime += Math.min(dt, 0.25);
  for (const ref of Array.from(fxRootRefs)) {
    const root = ref.deref?.();
    if (!root) { fxRootRefs.delete(ref); continue; }
    const ctrl = fxControllers.get(root);
    if (!ctrl) { fxRootRefs.delete(ref); continue; }
    updateFxController(ctrl, dt, fxTime);
  }
}

// Répliques des skins d'arme parlants (textes FR sources, traduits par i18n).
export const WEAPON_VOICE_LINES = {
  equip: "C'est parti !",
  reload: 'Je recharge !',
  kill: "Boum boum, t'es mort !",
  empty: 'Plus de munitions !',
};

export function applyWeaponSkinToObject(root, skin, opts = {}) {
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
  if (opts.fx === false) {
    removeForeignFxGroups(root);
  } else {
    syncWeaponSkinFx(root, skin);
  }
}

// Clone autonome d'une arme pour l'affichage au sol (butin) : les matériaux
// sont dupliqués et remis dans leur état d'origine avant d'appliquer le skin,
// pour ne jamais modifier le viewmodel du joueur ni hériter de son skin actuel.
// Retourne { object, materials, dispose } (dispose libère les matériaux clonés).
export function createSkinnedWeaponDisplay(source, skin = null, opts = {}) {
  if (!source) return null;
  const object = source.clone(true);
  const seen = new Map();
  const materials = [];
  object.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const dupMaterial = (orig) => {
      if (!orig) return orig;
      if (seen.has(orig)) return seen.get(orig);
      const dup = orig.clone();
      const base = orig.userData?.skinBase;
      if (base) {
        baseMaps.set(dup, baseMaps.get(orig) || null);
        dup.userData.skinBase = { ...base };
        restoreBase(dup, dup.userData.skinBase);
        dup.emissiveMap = null;
        dup.needsUpdate = true;
      }
      dup.userData.skinAnim = null;
      seen.set(orig, dup);
      materials.push(dup);
      return dup;
    };
    node.material = Array.isArray(node.material)
      ? node.material.map(dupMaterial)
      : dupMaterial(node.material);
  });
  object.traverse((o) => {
    if (!o.isMesh) return;
    delete o.userData.skinEvaluated;
    delete o.userData.skinTarget;
  });
  markWeaponSkinTargets(object);
  applyWeaponSkinToObject(object, skin || null, { fx: opts.fx === true });
  return {
    object,
    materials,
    dispose() {
      for (const m of materials) {
        animatedMaterials.delete(m);
        try { m.dispose?.(); } catch { /* ignore */ }
      }
    },
  };
}

export function updateWeaponSkinAnimations(dt) {
  if (!(dt > 0)) return;
  animTime += dt;
  for (const m of animatedMaterials) {
    const anim = m.userData.skinAnim;
    if (!anim || !m.map) continue;
    if (anim.speed) m.map.offset.x = (m.map.offset.x + dt * anim.speed) % 1;
    if (anim.pulse && m.emissive) {
      const base = anim.pulseBase ?? 0.36;
      const amp = anim.pulseAmp ?? 0.16;
      m.emissiveIntensity = base + Math.sin(animTime * 4 + (anim.phase || 0)) * amp;
    }
  }
  updateWeaponSkinFx(dt);
  updateKillScreenAnimations(dt);
}

export function resetWeaponSkinAnimationState() {
  animatedMaterials.clear();
  animTime = 0;
}
