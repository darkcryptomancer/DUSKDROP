// Caisses de butin et ramassage d’armes
import * as THREE from 'three';
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { WEAPONS, WEAPON_IDS, AMMO_TYPES, GAME_CONFIG } from '../core/config.js';
import { addPart, mat } from '../entities/weapons/helpers.js';
import { createSkinnedWeaponDisplay } from '../entities/weapons/weapon-skins.js';

  // -------------------------------------------------------------------------
  // Butin : caisses d'armes (style Warzone) + armes lâchées par les ennemis
  // -------------------------------------------------------------------------

StrikeArenaGame.prototype._getLootAssets = function () {
    if (this._lootAssets) return this._lootAssets;
    this._lootAssets = {
      crateBodyMat: new THREE.MeshStandardMaterial({ color: 0x4d5a3b, roughness: 0.7, metalness: 0.15 }),
      crateLidMat: new THREE.MeshStandardMaterial({ color: 0x3d4830, roughness: 0.65, metalness: 0.2 }),
      crateTrimMat: new THREE.MeshStandardMaterial({ color: 0x20251a, roughness: 0.8, metalness: 0.1 }),
      crateLatchMat: new THREE.MeshStandardMaterial({ color: 0xd9b24a, roughness: 0.35, metalness: 0.6, emissive: 0x2e2308 }),
      hitMat: new THREE.MeshBasicMaterial(),
      ringGeo: new THREE.TorusGeometry(0.62, 0.032, 6, 26),
      ringGold: new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      ringCyan: new THREE.MeshBasicMaterial({ color: 0x6fd3ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      ammoBoxMat: new THREE.MeshStandardMaterial({ color: 0x4d5a34, roughness: 0.65, metalness: 0.25 }),
      ammoBandMat: new THREE.MeshStandardMaterial({ color: 0xd9b24a, roughness: 0.4, metalness: 0.5, emissive: 0x2e2308 }),
      plateMat: new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.35, metalness: 0.55 }),
    };
    return this._lootAssets;
  };

StrikeArenaGame.prototype._spawnLootCrate = function (x, z, weaponId, baseY = 0) {
    const w = WEAPONS[weaponId];
    if (!w) return;
    const A = this._getLootAssets();
    const pickup = {
      type: 'crate',
      weaponId,
      mag: w.magSize,
      reserve: w.reserveAmmo,
      opened: false,
      phase: Math.random() * 6,
    };

    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    const addPart = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.lootRef = pickup;
      g.add(m);
      return m;
    };
    const body = addPart(new THREE.BoxGeometry(0.95, 0.5, 0.62), A.crateBodyMat, 0, 0.3, 0);
    const lid = addPart(new THREE.BoxGeometry(1.0, 0.14, 0.67), A.crateLidMat, 0, 0.62, 0);
    const stripL = addPart(new THREE.BoxGeometry(0.07, 0.52, 0.64), A.crateTrimMat, -0.29, 0.3, 0);
    const stripR = addPart(new THREE.BoxGeometry(0.07, 0.52, 0.64), A.crateTrimMat, 0.29, 0.3, 0);
    const latch = addPart(new THREE.BoxGeometry(0.2, 0.13, 0.06), A.crateLatchMat, 0, 0.56, 0.34);
    pickup.lid = lid;

    const ring = new THREE.Mesh(A.ringGeo, A.ringGold.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    g.add(ring);
    pickup.ring = ring;
    pickup.ringMat = ring.material;

    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 1.2), A.hitMat);
    hitbox.position.y = 0.55;
    hitbox.visible = false;
    hitbox.userData.lootRef = pickup;
    g.add(hitbox);
    pickup.hitbox = hitbox;
    pickup.mesh = g;

    this.scene.add(g);
    g.updateMatrixWorld(true);
    this.lootPickups.push(pickup);
    this.lootHitMeshes.push(hitbox);

    // Collision + balistique de la caisse
    this.map.colliders.push({
      minX: x - 0.55, maxX: x + 0.55, minY: baseY, maxY: baseY + 0.7,
      minZ: z - 0.45, maxZ: z + 0.45, tag: 'lootcrate', isCrate: false, loot: true,
    });
    for (const m of [body, lid, stripL, stripR, latch]) {
      m.userData.lootCrate = true;
      this.map.shootMeshes.push(m);
    }
  };

// Emplacements des caisses de butin par carte : [x, z, hauteur du support (0 par défaut)]
const LOOT_CRATE_SPOTS = {
  sable: [
    // Ville
    [41, -22, 0], [21, 27, 0], [-42, -21.5, 0], [54, 36, 0], [-42, 22, 0],
    [62.5, -43, 0], [68, 64, 0], [60, -70, 0], [-54, -70, 0], [-58, 60, 0],
    // Plage / promenade
    [-48, -140.5, 0], [10, -128.5, 0], [108, -140, 0], [-118, -140, 0], [-146, -20, 0],
    // Aéroport
    [124.5, 35.5, 0], [110, -79, 0], [156, -50, 0], [178, 58, 0],
    // Collines (terrasses)
    [8, 132, 2.2], [-105, 180, 4.4], [-55, 181, 6.6],
  ],
  neige: [
    [0, 58, 0], [8, 70, 0], [-85, 50, 0], [85, 50, 0], [-80, -44, 0], [80, -44, 0],
    [0, -88, 0], [-100, -94, 0], [8, 8, 0], [-40, 0, 0], [40, 0, 0], [0, 40, 0],
    [0, -50, 0], [-110, 110, 0], [110, 110, 0], [-110, -110, 0], [110, -110, 0],
    [0, 130, 0], [0, -130, 0], [130, 0, 0], [-130, 0, 0], [60, 33, 4.3],
  ],
  metropole: [
    [-45, 28, 0], [45, 28, 0], [-45, -28, 0], [45, -28, 0], [-118, 45, 0], [118, 45, 0],
    [-118, -45, 0], [118, -45, 0], [45, 108, 0], [-45, -108, 0], [0, 58, 0], [0, -58, 0],
    [58, 0, 0], [-58, 0, 0], [0, 120, 0], [0, -120, 0], [120, 0, 0], [-120, 0, 0],
    [100, 100, 0], [-100, 100, 0], [100, -100, 0], [-100, -100, 0],
  ],
  atoll: [
    [0, 50, 0], [0, 88, 0], [-18, 58, 0], [18, 58, 0], [-85, -70, 0], [85, -55, 0],
    [0, -105, 0.26], [0, -140, 0.26], [-70, -90, 0], [70, -90, 0], [70, 66, 0], [-80, 40, 0],
    [0, 0, 0], [50, 0, 0], [-50, 0, 0], [0, 30, 0], [0, -60, 0], [120, 0, 0],
    [-120, 0, 0], [0, 120, 0], [110, 110, 0], [-110, 110, 0], [110, -110, 0], [-110, -110, 0],
  ],
};

StrikeArenaGame.prototype._spawnLootCrates = function () {
    // Arènes 4v4 compactes : loadout/achat fournis, pas de caisses ni butin au sol.
    if (this.map?.arena) return;
    const spots = LOOT_CRATE_SPOTS[this.mapId] || LOOT_CRATE_SPOTS.sable;
    const pool = [...WEAPON_IDS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    spots.forEach((s, i) => this._spawnLootCrate(s[0], s[1], pool[i % pool.length], s[2] || 0));
    this._spawnFloorLoot();
    this.map.rebuildColliderGrid();
  };

// Armes, munitions et plaques posées à même le sol à l'intérieur des bâtiments.
// Chaque carte a ses propres emplacements : [x, z, hauteur du sol (0 par défaut)].
const FLOOR_LOOT_SPOTS = {
  sable: [
    // Entrepôt A / B
    [30, -24], [42, -30], [25, -36], [48, -24],
    [-46, 26], [-34, 30], [-48, 38], [-30, 42],
    // Appartements Les Palmiers
    [-46, -24], [-32, -38], [-44, -40], [-28, -26],
    // Café Le Sable / Résidence Est / Kiosque
    [20, 22], [30, 28], [22, 34], [34, 24],
    [54, 22], [66, 24], [56, 38], [68, 36],
    [64, -38], [69, -42],
    // Bar Le Lagon / cabanes de plage
    [-46, -134], [-38, -140], [54, -136], [94, -137],
    // Terminal / Hangar / Avant-poste
    [106, 22], [120, 30], [110, 36], [124, 18],
    [108, -84], [124, -94], [112, -96],
    [-170, -26], [-163, -30],
    // Boutiques habitables du front de mer
    [-52, -100], [46, -100],
    // Maisons visitables du faubourg nord
    [-140, 115], [-96, 115], [-52, 115],
    // Caserne (RDC, étage 1 y=4,45, étage 2 y=8,9)
    [-115, 241], [-115, 247], [-115, 252],
    [-118, 240, 4.45], [-118, 247, 4.45],
    [-115, 243, 8.9], [-115, 249, 8.9],
    // Commissariat
    [144, 241], [144, 247], [144, 252],
    [142, 241, 4.45], [142, 247, 4.45],
    [144, 244, 8.9], [144, 251, 8.9],
    // Banque
    [-22, 242], [-22, 247.5], [-22, 251.5],
    [-21, 244, 4.45], [-21, 247, 4.45],
    [-21, 243, 8.9], [-21, 250, 8.9],
    // Entrepôt A / Palmiers / Café / Résidence Est / Entrepôt B (étages 1 et 2)
    [32, -24, 4.45], [36, -42, 4.45],
    [32, -42, 8.9], [40, -24, 8.9],
    [-38, -22, 4.45], [-34, -42, 4.45],
    [-38, -22, 8.9], [-34, -42, 8.9],
    [23, 18, 4.45], [28, 35, 4.45],
    [24, 34, 8.9], [23, 18, 8.9],
    [58, 24, 4.45], [62, 34, 4.45],
    [58, 24, 8.9], [62, 34, 8.9],
    [-36, 30, 4.45], [-34, 44, 4.45],
    [-40, 26, 8.9], [-38, 44, 8.9],
  ],
  neige: [
    // Station (0, 75) : RDC, étage 1 (y=4,45), étage 2 (y=8,9)
    [4, 69], [8, 77], [3, 81], [-4, 79], [-3, 71],
    [6, 69, 4.45], [8, 78, 4.45], [1, 80, 4.45],
    [5, 70, 8.9], [7, 78, 8.9], [2, 81, 8.9], [-3, 74, 8.9],
    // Refuges Ouest / Est (±85, 65)
    [-80, 62], [-78, 65], [-88, 64.5],
    [82, 64], [78, 65], [88, 64.5],
    // Location de skis (-80, -60)
    [-74, -62], [-74, -58], [-83, -56], [-83, -61],
    // Café de la station (80, -60)
    [73, -60], [78, -61], [82, -64], [80, -57],
    // Gare du téléphérique (0, -105)
    [0, -106], [-4, -112], [4, -112], [10, -101],
    // Bunker (-100, -110)
    [-96, -108], [-104, -112], [-96, -113],
  ],
  metropole: [
    // Hôtel (-45, 45) : RDC, étage 1 (4,45), étage 2 (8,9)
    [-40, 36], [-40, 45], [-40, 54], [-47, 38],
    [-40, 46, 4.45], [-47, 54, 4.45],
    [-41, 38, 8.9], [-46, 49, 8.9],
    // Banque (45, 45)
    [41, 37], [48, 36], [41, 46], [48, 53],
    [48, 46, 4.45], [41, 53, 4.45],
    [48, 38, 8.9], [42, 47, 8.9],
    // Commissariat (-45, -45)
    [-41, -37], [-40, -45], [-41, -53], [-48, -39],
    [-40, -46, 4.45], [-47, -37, 4.45],
    [-41, -38, 8.9], [-46, -51, 8.9],
    // Marché (45, -45)
    [48, -37], [49, -45], [48, -53], [40, -47],
    [50, -46, 4.45], [42, -36, 4.45],
    [48, -39, 8.9], [42, -52, 8.9],
    // Tour de bureaux (-135, 45)
    [-130, 38], [-136, 44], [-130, 48], [-142, 52],
    // Résidence (135, 45)
    [137, 36], [138, 44], [138, 52], [132, 38],
    [138, 46, 4.45], [132, 53, 4.45],
    [137, 38, 8.9], [132, 46, 8.9],
    // Gare (-135, -45)
    [-130, -40], [-126, -44], [-134, -52], [-144, -52],
    // Pharmacie (135, -45)
    [138, -38], [138, -46], [138, -53], [132, -41],
    [138, -45, 4.45], [132, -53, 4.45],
    [137, -38, 8.9], [132, -45, 8.9],
    // École (45, 125)
    [46, 120], [50, 126], [44, 132], [58, 122],
  ],
  atoll: [
    // Cases du village (-18, 65) et (18, 65)
    [-14, 66], [-22, 63], [-14, 68],
    [14, 66], [22, 63], [20, 68],
    // Bar tiki (0, 78)
    [0, 80], [-2, 76], [7, 75], [7, 81],
    // Phare (-85, -85)
    [-82, -88], [-88, -88], [-82, -82],
    // Épave / Cargo (85, -70)
    [84, -72], [88, -74], [86, -64], [92, -74],
    // Cabanes sur pilotis (±70, -100), sol surélevé à y=0.3
    [-67, -98, 0.3], [-74, -102, 0.3], [-67, -97.5, 0.3],
    [69, -97.5, 0.3], [74, -102, 0.3], [68, -100, 0.3],
    // Bunker du volcan (80, 90), sol surélevé à y=4.0
    [80, 88, 4.0], [84, 92, 4.0], [74, 88, 4.0], [85, 90, 4.0],
  ],
};

// Un point de dépôt de butin est libre s'il n'est ni dans un mur/meuble au
// niveau y, ni dans le vide (dalle/plancher absent sous les pieds).
StrikeArenaGame.prototype._lootSpotClear = function (x, y, z, radius = 0.42) {
    const map = this.map;
    if (!map) return true;
    for (const c of map.colliders) {
      if (c.maxY <= y + 0.08 || c.minY >= y + 1.65) continue;
      const cx = Math.max(c.minX, Math.min(x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < radius * radius) return false;
    }
    if (map.surfaceHeightAt) {
      const ground = Math.max(0, map.surfaceHeightAt(x, z, y + 0.35, 0.1));
      if (Math.abs(ground - y) > 0.4) return false;
    }
    return true;
  };

  // Décale légèrement un point de butin bloqué (mobilier, cloison) vers le
  // premier emplacement libre du même étage.
  StrikeArenaGame.prototype._findFreeLootSpot = function (pos) {
    const y = pos.y || 0;
    if (this._lootSpotClear(pos.x, y, pos.z)) return pos;
    const radii = [0.55, 0.9, 1.3, 1.8, 2.4, 3.2];
    for (const r of radii) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = pos.x + Math.cos(a) * r;
        const z = pos.z + Math.sin(a) * r;
        if (this._lootSpotClear(x, y, z)) return new THREE.Vector3(x, y, z);
      }
    }
    return pos;
  };

  StrikeArenaGame.prototype._spawnFloorLoot = function () {
    const interiorSpots = FLOOR_LOOT_SPOTS[this.mapId] || FLOOR_LOOT_SPOTS.sable;
    const weapons = [...WEAPON_IDS];
    for (let i = weapons.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [weapons[i], weapons[j]] = [weapons[j], weapons[i]];
    }
    const types = Object.keys(AMMO_TYPES);
    let wi = 0;
    interiorSpots.forEach(([x, z, y = 0], i) => {
      const pos = this._findFreeLootSpot(new THREE.Vector3(x, y, z));
      const roll = i % 3;
      if (roll === 0) {
        const id = weapons[wi++ % weapons.length];
        const w = WEAPONS[id];
        if (w) this._spawnWeaponLoot(id, w.magSize, w.reserveAmmo, pos);
      } else if (roll === 1) {
        this._spawnAmmoLoot(pos, types[i % types.length]);
      } else {
        this._spawnPlateLoot(pos, 1);
      }
    });
  };

// Décale un point de dépôt pour garder une distance minimale avec le butin déjà
// au sol (caisses, armes, munitions, plaques) : chaque item reste séparé et ciblable.
StrikeArenaGame.prototype._spreadLootPos = function (pos, minDist = 1.7) {
    const out = pos.clone();
    for (let iter = 0; iter < 10; iter++) {
      let moved = false;
      for (const l of this.lootPickups) {
        const b = l.mesh?.position;
        if (!b) continue;
        // Les étages d'un même bâtiment sont indépendants : ne pas écarter un
        // butin d'étage à cause d'un autre situé à un autre niveau.
        if (Math.abs((b.y || 0) - out.y) > 2.4) continue;
        let dx = out.x - b.x;
        let dz = out.z - b.z;
        let d = Math.hypot(dx, dz);
        if (d >= minDist) continue;
        if (d < 1e-4) {
          const ang = (iter + 1) * 2.1;
          dx = Math.cos(ang);
          dz = Math.sin(ang);
          d = 0;
        } else {
          dx /= d;
          dz /= d;
        }
        const push = minDist - d + 0.02;
        out.x += dx * push;
        out.z += dz * push;
        moved = true;
      }
      if (!moved) break;
    }
    return out;
};

StrikeArenaGame.prototype._spawnWeaponLoot = function (weaponId, mag, reserve, pos, skin = null) {
    const w = WEAPONS[weaponId];
    if (!w || (w.slot !== 1 && w.slot !== 2)) return null;
    if (!this.viewModel || !this.viewModel.models[weaponId]) return null;
    const A = this._getLootAssets();
    const pickup = {
      type: 'weapon',
      weaponId,
      mag: mag ?? w.magSize,
      reserve: reserve ?? w.reserveAmmo,
      skin: skin || null,
      opened: false,
      phase: Math.random() * 6,
      baseY: 0.82,
    };

    const g = new THREE.Group();
    const ox = (Math.random() - 0.5) * 0.35;
    const oz = (Math.random() - 0.5) * 0.35;
    const spread = this._spreadLootPos(new THREE.Vector3(pos.x + ox, pos.y || 0, pos.z + oz));
    const spot = this._findFreeLootSpot(spread);
    g.position.set(spot.x, pos.y || 0, spot.z);

    // Modèle 3D de l'arme (clone autonome avec le skin éventuel de l'arme
    // ramassée, recentré) — sans les bras/mains du joueur : une arme au sol ne
    // doit pas être accompagnée de ses mains.
    const display = createSkinnedWeaponDisplay(this.viewModel.models[weaponId], pickup.skin, { fx: false });
    if (!display) return null;
    const clone = display.object;
    clone.visible = true;
    const handParts = [];
    clone.traverse((c) => { if (c.userData?.handPart) handParts.push(c); });
    for (const c of handParts) c.parent?.remove(c);
    clone.traverse((c) => { if (c.isMesh) c.visible = true; });
    pickup.display = display;
    const holder = new THREE.Group();
    holder.add(clone);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      clone.position.sub(c);
    }
    holder.position.y = pickup.baseY;
    holder.rotation.y = Math.random() * Math.PI * 2;
    holder.rotation.z = 0.2;
    g.add(holder);
    pickup.visual = holder;

    const ring = new THREE.Mesh(A.ringGeo, A.ringCyan.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    g.add(ring);
    pickup.ring = ring;
    pickup.ringMat = ring.material;

    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 1.0), A.hitMat);
    hitbox.position.y = 0.82;
    hitbox.visible = false;
    hitbox.userData.lootRef = pickup;
    g.add(hitbox);
    pickup.hitbox = hitbox;
    pickup.mesh = g;

    this.scene.add(g);
    g.updateMatrixWorld(true);
    this.lootPickups.push(pickup);
    this.lootHitMeshes.push(hitbox);
    return pickup;
  };

StrikeArenaGame.prototype._spawnAmmoLoot = function (pos, ammoType = null) {
    const A = this._getLootAssets();
    const types = Object.keys(AMMO_TYPES);
    const type = ammoType && AMMO_TYPES[ammoType] ? ammoType : types[Math.floor(Math.random() * types.length)];
    const pickup = { type: 'ammo', ammoType: type, opened: false, phase: Math.random() * 6 };

    const g = new THREE.Group();
    const spread = this._spreadLootPos(new THREE.Vector3(pos.x, pos.y || 0, pos.z));
    const spot = this._findFreeLootSpot(spread);
    g.position.set(spot.x, pos.y || 0, spot.z);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.26), A.ammoBoxMat);
    box.position.y = 0.14;
    box.castShadow = true;
    box.receiveShadow = true;
    box.userData.lootRef = pickup;
    g.add(box);
    // Bande colorée selon le type de munition (pistolet, PM, fusil, pompe, sniper)
    const bandMat = A.ammoBandMat.clone();
    bandMat.color.set(AMMO_TYPES[type].color);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.28), bandMat);
    band.position.y = 0.19;
    g.add(band);
    pickup.bandMat = bandMat;

    const ring = new THREE.Mesh(A.ringGeo, A.ringGold.clone());
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    g.add(ring);
    pickup.ring = ring;
    pickup.ringMat = ring.material;

    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), A.hitMat);
    hitbox.position.y = 0.35;
    hitbox.visible = false;
    hitbox.userData.lootRef = pickup;
    g.add(hitbox);
    pickup.hitbox = hitbox;
    pickup.mesh = g;

    this.scene.add(g);
    g.updateMatrixWorld(true);
    this.lootPickups.push(pickup);
    this.lootHitMeshes.push(hitbox);
    return pickup;
  };

// Plaques d'armure au sol (style Warzone)
StrikeArenaGame.prototype._spawnPlateLoot = function (pos, count = 1) {
  const A = this._getLootAssets();
  const pickup = { type: 'plate', count, opened: false, phase: Math.random() * 6 };

  const g = new THREE.Group();
  const spread = this._spreadLootPos(new THREE.Vector3(pos.x, pos.y || 0, pos.z));
  const spot = this._findFreeLootSpot(spread);
  g.position.set(spot.x, pos.y || 0, spot.z);

  for (let i = 0; i < Math.min(3, count); i++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.26), A.plateMat);
    plate.position.set(0, 0.12 + i * 0.06, 0);
    plate.rotation.y = i * 0.3;
    plate.castShadow = true;
    plate.receiveShadow = true;
    g.add(plate);
  }

  const ring = new THREE.Mesh(A.ringGeo, A.ringCyan.clone());
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  g.add(ring);
  pickup.ring = ring;
  pickup.ringMat = ring.material;

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), A.hitMat);
  hitbox.position.y = 0.35;
  hitbox.visible = false;
  hitbox.userData.lootRef = pickup;
  g.add(hitbox);
  pickup.hitbox = hitbox;
  pickup.mesh = g;

  this.scene.add(g);
  g.updateMatrixWorld(true);
  this.lootPickups.push(pickup);
  this.lootHitMeshes.push(hitbox);
  return pickup;
};

StrikeArenaGame.prototype._clearLoot = function () {    for (const l of this.lootPickups) {
      if (l.mesh) this.scene.remove(l.mesh);
      if (l.ringMat) l.ringMat.dispose();
      if (l.bandMat) l.bandMat.dispose();
      l.display?.dispose?.();
    }
    this.lootPickups = [];
    this.lootHitMeshes = [];
    if (this.map) {
      this.map.colliders = this.map.colliders.filter((c) => !c.loot);
      this.map.shootMeshes = this.map.shootMeshes.filter((m) => !m.userData.lootCrate);
      this.map.rebuildColliderGrid();
    }
  };

// ---------------------------------------------------------------------------
// Largage de loadout (acheté en boutique) : fusée éclairante puis caisse
// parachutée sur un point dégagé, à ouvrir avec E / X.
// ---------------------------------------------------------------------------

// Cherche un point de largage dégagé autour de origin : sol plat, hors
// colliders (bâtiments, toits, caisses, boutique) et à distance des boutiques.
StrikeArenaGame.prototype._findDropSpot = function (origin) {
  const map = this.map;
  const ox = origin?.x ?? this.player?.pos?.x ?? 0;
  const oz = origin?.z ?? this.player?.pos?.z ?? 0;
  const bounds = map?.bounds || { minX: -260, maxX: 260, minZ: -260, maxZ: 260 };
  const stations = map?.buyStations || [];
  const drops = this.loadoutDrops || [];
  const isClear = (x, z) => {
    if (x < bounds.minX + 4 || x > bounds.maxX - 4 || z < bounds.minZ + 4 || z > bounds.maxZ - 4) return false;
    if ((map?.rampHeightAt?.(x, z) || 0) > 0.35) return false;
    // Aucun collider (mur, toit, caisse, comptoir de boutique…) dans l'emprise
    // de la caisse + une marge pour que le joueur puisse s'en approcher.
    const cands = map?._collectCandidates?.(x - 1.4, x + 1.4, z - 1.4, z + 1.4, []) || [];
    for (const c of cands) {
      if (c.maxY <= 0.35) continue; // bordure basse franchissable
      if (c.minX < x + 1.3 && c.maxX > x - 1.3 && c.minZ < z + 1.3 && c.maxZ > z - 1.3) return false;
    }
    for (const s of stations) {
      if (Math.hypot(x - s.x, z - s.z) < 3.6) return false;
    }
    for (const d of drops) {
      if (Math.hypot(x - d.pos.x, z - d.pos.z) < 3.0) return false;
    }
    return true;
  };
  // Direction préférée : à l'opposé de la boutique la plus proche, sinon
  // devant le joueur, pour que la caisse tombe de son côté accessible.
  let pref = this.player ? Math.atan2(-Math.cos(this.player.yaw), -Math.sin(this.player.yaw)) : 0;
  let nearestStation = null;
  let nearestD = Infinity;
  for (const s of stations) {
    const d = Math.hypot(ox - s.x, oz - s.z);
    if (d < nearestD) { nearestD = d; nearestStation = s; }
  }
  if (nearestStation && nearestD < 8) {
    pref = Math.atan2(oz - nearestStation.z, ox - nearestStation.x);
  }
  const radii = [3.5, 5, 6.5, 8, 10, 12, 15, 18, 22, 26];
  const n = 16;
  const angles = [];
  for (let i = 0; i < n; i++) {
    const off = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI * 2 / n);
    angles.push(pref + off);
  }
  for (const r of radii) {
    for (const a of angles) {
      const x = ox + Math.cos(a) * r;
      const z = oz + Math.sin(a) * r;
      if (isClear(x, z)) return { x, z, ground: 0 };
    }
  }
  return { x: ox + Math.cos(pref) * 4, z: oz + Math.sin(pref) * 4, ground: 0 };
};

// Fusée éclairante (style Warzone) : lancée depuis le joueur, monte dans le
// ciel puis déclenche le largage sur un point dégagé.
StrikeArenaGame.prototype._launchFlare = function (loadout = null, opts = {}) {
  const p = this.player;
  const chosenLoadout = loadout ? JSON.parse(JSON.stringify(loadout)) : null;
  const origin = opts.origin ? opts.origin.clone() : (p?.pos ? p.pos.clone() : new THREE.Vector3());
  const start = new THREE.Vector3(origin.x, (origin.y || 0) + 1.2, origin.z);
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  g.add(core);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff6b5e, transparent: true, opacity: 0.45, depthWrite: false })
  );
  g.add(halo);
  let light = null;
  const shared = !!opts.shared;
  if (!opts.botOwner || shared) {
    light = new THREE.PointLight(0xff3b30, 6, 38, 2);
    g.add(light);
  }
  g.position.copy(start);
  this.scene.add(g);
  const yaw = opts.yaw ?? p?.yaw ?? 0;
  const flare = {
    mesh: g,
    halo,
    light,
    pos: start,
    vel: new THREE.Vector3(-Math.sin(yaw) * 2.2, 17, -Math.cos(yaw) * 2.2),
    origin: new THREE.Vector3(origin.x, 0, origin.z),
    timer: 1.7,
    trailAcc: 0,
    loadout: chosenLoadout,
    botOwner: opts.botOwner || null,
    shared,
  };
  (this.flares ||= []).push(flare);
  if (!opts.silent) {
    this.audio.playRocketLaunch?.(0);
    const loName = chosenLoadout?.name ? ` « ${chosenLoadout.name} »` : '';
    this._showBanner('FUSÉE ÉCLAIRANTE', `Loadout${loName} en approche…`, 1.8);
  }
};

StrikeArenaGame.prototype._updateFlares = function (dt) {
  if (!this.flares || !this.flares.length) return;
  for (let i = this.flares.length - 1; i >= 0; i--) {
    const f = this.flares[i];
    if (f.botOwner && !f.botOwner.alive) {
      f.botOwner.loadoutDropPending = false;
      if (f.shared) {
        f.botOwner = null; // caisse partagée : le largage continue pour le joueur
      } else {
        this.scene.remove(f.mesh);
        f.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
        this.flares.splice(i, 1);
        continue;
      }
    }
    f.timer -= dt;
    f.vel.y -= 9.8 * dt;
    f.pos.addScaledVector(f.vel, dt);
    f.mesh.position.copy(f.pos);
    const pulse = 0.85 + Math.sin(this._lootTime * 30 + i) * 0.15;
    f.halo.scale.setScalar(pulse);
    if (f.light) f.light.intensity = 5 + Math.sin(this._lootTime * 24 + i) * 2;
    f.trailAcc += dt;
    if (f.trailAcc >= 0.05) {
      f.trailAcc = 0;
      if (!f.botOwner || f.shared) this._spawnParticles(f.pos, 0xff4b3e, 1, 0.7);
    }
    if (f.timer <= 0) {
      this.scene.remove(f.mesh);
      f.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      this.flares.splice(i, 1);
      if (f.botOwner && !f.botOwner.alive) {
        f.botOwner.loadoutDropPending = false;
        if (!f.shared) continue;
        f.botOwner = null;
      }
      this._spawnLoadoutDrop(this._findDropSpot(f.origin), f.loadout || null, {
        botOwner: f.botOwner || null,
        shared: !!f.shared,
      });
    }
  }
};

StrikeArenaGame.prototype._spawnLoadoutDrop = function (pos, loadout = null, opts = {}) {
  const ground = pos.ground ?? 0;
  const botOwner = opts.botOwner || null;
  const shared = !!opts.shared;
  const g = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x3f4a32, roughness: 0.65, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd9b24a, roughness: 0.4, metalness: 0.5, emissive: 0x2e2308 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.8, 0.95), crateMat);
  body.position.y = 0.4;
  body.castShadow = true;
  g.add(body);
  for (const sx of [-0.38, 0.38]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.84, 0.98), trimMat);
    strap.position.set(sx, 0.4, 0);
    g.add(strap);
  }
  const light = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x7ee787 })
  );
  light.position.set(0, 0.9, 0);
  g.add(light);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x5c7454, roughness: 0.9, side: THREE.DoubleSide })
  );
  canopy.scale.set(1, 0.32, 1);
  canopy.position.y = 2.6;
  g.add(canopy);
  // Balise verticale visible une fois la caisse au sol
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 14, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7ee787, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
  );
  beacon.position.y = 7.2;
  beacon.visible = false;
  g.add(beacon);
  const startY = ground + (botOwner && !shared ? 36 : 55);
  g.position.set(pos.x, startY, pos.z);
  this.scene.add(g);
  const drop = {
    mesh: g,
    canopy,
    light,
    beacon,
    pos: new THREE.Vector3(pos.x, startY, pos.z),
    ground,
    landed: false,
    speed: botOwner && !shared ? 11 : 9,
    loadout: loadout ? JSON.parse(JSON.stringify(loadout)) : null,
    botOwner,
    botDrop: !!botOwner && !shared,
    shared,
  };
  (this.loadoutDrops ||= []).push(drop);
  if (botOwner) {
    botOwner.loadoutDrop = drop;
    botOwner.loadoutDropPending = false;
    botOwner.loadoutCallTimer = 0;
  } else {
    this._showBanner('LARGAGE DE LOADOUT', loadout?.name
      ? `Loadout « ${loadout.name} » en approche — suivez le marqueur`
      : 'Caisse en approche — suivez le marqueur', 2.4);
    this.audio.playParachuteOpened?.();
  }
};

StrikeArenaGame.prototype._updateLoadoutDrops = function (dt) {
  if (!this.loadoutDrops || !this.loadoutDrops.length) return;
  for (let i = this.loadoutDrops.length - 1; i >= 0; i--) {
    const d = this.loadoutDrops[i];
    if (d.botOwner && !d.botOwner.alive) {
      if (d.shared) {
        if (d.botOwner.loadoutDrop === d) d.botOwner.loadoutDrop = null;
        d.botOwner = null; // la caisse partagée reste disponible pour le joueur
      } else {
        this._removeLoadoutDrop(d);
        continue;
      }
    }
    if (d.landed) continue;
    d.pos.y -= d.speed * dt;
    const ground = d.ground ?? 0;
    if (d.pos.y <= ground) {
      d.pos.y = ground;
      d.landed = true;
      d.canopy.visible = false;
      if (d.beacon) d.beacon.visible = true;
      d.mesh.position.copy(d.pos);
      if (!d.botDrop) {
        this._spawnParticles(new THREE.Vector3(d.pos.x, d.pos.y + 0.2, d.pos.z), 0xc2ab84, 12, 3.2);
        if (d.shared) {
          this._showBanner('LARGAGE DU COÉQUIPIER', 'Caisse partagée au sol — prenez le meilleur', 2.4);
        } else {
          this._showBanner('LOADOUT LARGUÉ', 'Ouvrez la caisse pour récupérer vos armes', 2.2);
        }
        this.audio.playParachuteLanding?.();
      }
    } else {
      d.mesh.position.copy(d.pos);
    }
  }
};

StrikeArenaGame.prototype._removeLoadoutDrop = function (drop) {
  if (!drop) return;
  const idx = this.loadoutDrops ? this.loadoutDrops.indexOf(drop) : -1;
  if (idx >= 0) this.loadoutDrops.splice(idx, 1);
  if (drop.mesh) {
    this.scene.remove(drop.mesh);
    drop.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  }
  if (drop.botOwner && drop.botOwner.loadoutDrop === drop) drop.botOwner.loadoutDrop = null;
};

StrikeArenaGame.prototype._requestBotLoadoutDrop = function (bot, station) {
  if (!this._isBRMode() || !bot || !bot.alive || bot.loadoutDrop || bot.loadoutDropPending) return false;
  // Les bots ennemis ne font apparaître ni fusée ni caisse de loadout au sol
  // (trop de caisses sur la carte) : leur loadout est appliqué silencieusement
  // après leur passage en boutique. Seule la caisse partagée du coéquipier
  // Duo du joueur reste visible au sol.
  return this._grantBotLoadout(bot);
};

StrikeArenaGame.prototype._claimBotLoadoutDrop = function (bot, drop) {
  if (!bot || !bot.alive || !drop || !drop.landed || drop.botOwner !== bot) return false;
  if (drop.shared) {
    // Caisse partagée : le coéquipier récupère son loadout, la caisse reste
    // au sol pour que le joueur puisse aussi prendre le meilleur.
    const ok = this._grantBotLoadout(bot);
    if (drop.botOwner === bot) drop.botOwner = null;
    drop.mateClaimed = true;
    return ok;
  }
  this._removeLoadoutDrop(drop);
  return this._grantBotLoadout(bot);
};

StrikeArenaGame.prototype._requestMateLoadoutDrop = function (bot) {
  if (!this._isBRMode() || this.mode !== 'duo') return false;
  if (!bot || !bot.alive || bot.loadoutDrop || bot.loadoutDropPending) return false;
  const cost = GAME_CONFIG.loadoutDropCost || 2500;
  if ((bot.money || 0) < cost) return false;
  const loadout = bot.loadout ? JSON.parse(JSON.stringify(bot.loadout)) : null;
  if (!loadout) return false;
  // Le coéquipier paie son largage avec son propre argent.
  bot.money -= cost;
  bot.loadoutDropPending = true;
  this._launchFlare(loadout, {
    origin: bot.pos.clone(),
    yaw: bot.yaw || 0,
    botOwner: bot,
    shared: true,
  });
  return true;
};

StrikeArenaGame.prototype._openLoadoutDrop = function (drop) {
  if (!drop || !drop.landed || (drop.botDrop && !drop.shared)) return false;
  // La caisse contient le loadout choisi au moment de demander le largage
  // (à défaut, le loadout actif du profil).
  const loadout = drop.loadout || this.profile?.getActiveLoadout?.();
  if (drop.shared) {
    // Caisse partagée du coéquipier Duo : le joueur prend le meilleur de son
    // équipement et de celui du bot ; le coéquipier reçoit le sien s'il ne
    // l'a pas déjà récupéré.
    const owner = drop.botOwner;
    this._applyLoadoutToPlayer(loadout, { announce: true, keepBest: true, anyWeapon: true });
    if (owner && owner.alive && owner.loadoutState !== 'done') this._grantBotLoadout(owner);
    this._removeLoadoutDrop(drop);
    return true;
  }
  this._removeLoadoutDrop(drop);
  this._applyLoadoutToPlayer(loadout, { announce: true });
  return true;
};

StrikeArenaGame.prototype._clearLoadoutDrops = function () {
  for (const d of this.loadoutDrops || []) {
    this.scene.remove(d.mesh);
    d.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    if (d.botOwner && d.botOwner.loadoutDrop === d) d.botOwner.loadoutDrop = null;
  }
  this.loadoutDrops = [];
  for (const f of this.flares || []) {
    this.scene.remove(f.mesh);
    f.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    if (f.botOwner) f.botOwner.loadoutDropPending = false;
  }
  this.flares = [];
};

StrikeArenaGame.prototype._updateLoot = function (dt) {
    this._lootTime += dt;
    this._updateFlares(dt);
    this._updateLoadoutDrops(dt);
    for (const l of this.lootPickups) {
      if (!l.ring) continue;
      const t = this._lootTime + l.phase;
      const pulse = 1 + Math.sin(t * 3) * 0.07;
      l.ring.scale.set(pulse, pulse, 1);
      if (l.ringMat) l.ringMat.opacity = 0.6 + Math.sin(t * 3) * 0.22;
      if (l.type === 'weapon' && l.visual) {
        l.visual.rotation.y = t * 1.35;
        l.visual.position.y = l.baseY + Math.sin(t * 2.2) * 0.06;
      }
    }
  };

StrikeArenaGame.prototype._getTargetedLoot = function () {
    if (!this.lootHitMeshes.length) return null;
    const origin = this.camera.position;
    // Optimisation : ne lance le rayon que si un butin est à portée
    let anyNear = false;
    for (const h of this.lootHitMeshes) {
      const lp = h.parent.position;
      const dx = lp.x - origin.x;
      const dz = lp.z - origin.z;
      if (dx * dx + dz * dz < 30) { anyNear = true; break; }
    }
    if (!anyNear) return null;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const ray = this._lootRay;
    ray.set(origin, dir);
    ray.far = 4.8;
    const hits = ray.intersectObjects(this.lootHitMeshes, false);
    if (!hits.length) return null;
    // Occlusion rapide par les colliders (grille spatiale)
    const wallDist = this.map.raycastColliders(origin, dir, hits[0].distance);
    if (wallDist < hits[0].distance - 0.05) return null;
    const ref = hits[0].object.userData?.lootRef;
    return ref && !ref.opened ? ref : null;
  };

StrikeArenaGame.prototype._tryLootInteraction = function () {
    const p = this.player;
    if (!p || !p.alive || this.screen !== 'playing') return false;
    const ref = this._getTargetedLoot();
    if (!ref) return false;
    return this._lootPickup(ref);
  };

// Retire un butin de la scène et des listes de ramassage.
StrikeArenaGame.prototype._consumeLootPickup = function (pickup) {
    if (!pickup || pickup.opened) return;
    pickup.opened = true;
    if (pickup.mesh) this.scene.remove(pickup.mesh);
    if (pickup.ringMat) pickup.ringMat.dispose();
    if (pickup.bandMat) pickup.bandMat.dispose();
    pickup.display?.dispose?.();
    pickup.display = null;
    this.lootHitMeshes = this.lootHitMeshes.filter((m) => m !== pickup.hitbox);
    this.lootPickups = this.lootPickups.filter((l) => l !== pickup);
  };

// Ouvre une caisse de butin (joueur ou bot) : libère l'arme et les munitions au sol.
StrikeArenaGame.prototype._openLootCrate = function (pickup, fromPos) {
  if (!pickup || pickup.opened || pickup.type !== 'crate') return false;
  pickup.opened = true;
  if (pickup.lid) {
    pickup.lid.rotation.x = -1.05;
    pickup.lid.position.y = 0.66;
    pickup.lid.position.z = -0.26;
  }
  if (pickup.ringMat) {
    pickup.ringMat.color.setHex(0x66707a);
    pickup.ringMat.opacity = 0.22;
  }
  pickup.ring = null;

  const dir = new THREE.Vector3(fromPos.x - pickup.mesh.position.x, 0, fromPos.z - pickup.mesh.position.z);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
  dir.normalize();
  const base = pickup.mesh.position.clone();
  const perp = new THREE.Vector3(dir.z, 0, -dir.x);
  // Éventail large devant la caisse (rayon 2,2 m, écart de 60°) : arme au centre,
  // munitions et plaques sur les côtés, tous bien séparés entre eux et de la caisse.
  const radius = 2.2;
  const side = radius * Math.sin(Math.PI / 3);
  const front = radius * Math.cos(Math.PI / 3);
  const dropPos = base.clone().addScaledVector(dir, radius);
  dropPos.y = base.y;

  const crateWeapon = WEAPONS[pickup.weaponId];
  if (crateWeapon) this._spawnWeaponLoot(pickup.weaponId, pickup.mag, pickup.reserve, dropPos, pickup.skin || null);
  this._spawnAmmoLoot(base.clone().addScaledVector(dir, front).addScaledVector(perp, side), crateWeapon?.ammoType || null);
  // Plaques d'armure (style Warzone)
  this._spawnPlateLoot(base.clone().addScaledVector(dir, front).addScaledVector(perp, -side), 1 + (Math.random() < 0.4 ? 1 : 0));

  this.audio.playOpenCrate?.({ pos: pickup.mesh.position, ...this._getListenerInfo() });
  return true;
};

StrikeArenaGame.prototype._lootPickup = function (pickup) {
    if (!pickup || pickup.opened) return false;
    const p = this.player;

    // Caisse : s'ouvre et révèle l'arme proposée + des munitions au sol.
    // Le joueur choisit ensuite de les ramasser ou non.
    if (pickup.type === 'crate') {
      if (!this._openLootCrate(pickup, p.pos)) return false;
      const w = WEAPONS[pickup.weaponId];
      // Argent liquide trouvé dans la caisse (utilisable aux boutiques)
      p.money = Math.min(GAME_CONFIG.maxMoney, (p.money || 0) + 200);
      this._showBanner('CAISSE OUVERTE', `${w ? w.name + ' au sol' : ''} • +$200`, 1.5);
      this._updateHUD();
      return true;
    }

    // Plaque d'armure : stockée, puis posée avec [V]
    if (pickup.type === 'plate') {
      const maxPlates = 3;
      if (p.plates >= maxPlates) return false; // stock plein : la plaque reste au sol
      this._consumeLootPickup(pickup);
      const before = p.plates;
      p.plates = Math.min(maxPlates, p.plates + (pickup.count || 1));
      this.audio.playPickup?.();
      this._showBanner(
        'PLAQUES D’ARMURE',
        `+${p.plates - before} (${p.plates}/${maxPlates}) — [V] pour poser`,
        1.4
      );
      this._updateHUD();
      return true;
    }

    // Munitions : recharge la réserve des armes à feu possédées du même type
    if (pickup.type === 'ammo') {
      const type = pickup.ammoType || null;
      let gained = 0;
      let compatible = false;
      for (const id of [p.primaryId, p.pistolId]) {
        const w = WEAPONS[id];
        const st = p.ammo[id];
        if (!w || !st || w.magSize <= 0) continue;
        if (type && w.ammoType !== type) continue;
        compatible = true;
        const maxRes = st.maxRes ?? w.reserveAmmo;
        const add = Math.min(maxRes - st.res, Math.ceil(maxRes * 0.5));
        if (add > 0) {
          st.res += add;
          gained += add;
        }
      }
      if (!compatible && type) {
        // Aucune arme compatible : on laisse la boîte au sol
        const label = AMMO_TYPES[type]?.name || type;
        this._showBanner('MUNITIONS INCOMPATIBLES', `Aucune arme en ${label}`, 1.1);
        return false;
      }
      this._consumeLootPickup(pickup);
      this.audio.playPickup?.();
      const label = type ? (AMMO_TYPES[type]?.name || type) : '';
      this._showBanner('MUNITIONS', gained > 0 ? `+${gained} balles ${label}` : 'Réserve déjà pleine', 1.2);
      this._updateHUD();
      return true;
    }

    // Arme au sol : équipe et échange l'arme du même emplacement (un pistolet
    // remplace un pistolet, un fusil un fusil). L'ancienne arme reprend la place
    // de l'arme ramassée.
    const w = WEAPONS[pickup.weaponId];
    if (!w || (w.slot !== 1 && w.slot !== 2)) return false;
    const swapPos = pickup.mesh ? pickup.mesh.position.clone() : p.pos.clone();
    this._consumeLootPickup(pickup);

    const newAmmo = {
      mag: Math.max(1, Math.min(w.magSize, pickup.mag ?? w.magSize)),
      res: Math.max(0, Math.min(w.reserveAmmo, pickup.reserve ?? w.reserveAmmo)),
    };

    // L'arme lâchée garde son skin (skin récupéré au sol ou skin boutique du
    // loadout) ; l'arme ramassée conserve celui du butin (ex. arme d'un bot).
    const dropPlayerWeapon = (oldId) => {
      const old = p.ammo[oldId];
      const oldSkin = this._skinForPlayerWeapon(oldId);
      this._spawnWeaponLoot(oldId, old?.mag ?? 0, old?.res ?? 0, swapPos, oldSkin);
      p.loadoutWeaponIds?.delete(oldId);
      if (p.lootSkins) delete p.lootSkins[oldId];
    };
    const takePickedSkin = () => {
      p.lootSkins ||= {};
      if (pickup.skin) p.lootSkins[w.id] = pickup.skin;
      else delete p.lootSkins[w.id];
    };
    if (w.slot === 1) {
      if (p.primaryId) dropPlayerWeapon(p.primaryId);
      p.primaryId = w.id;
      p.loadoutWeaponIds?.delete(w.id); // arme ramassée = pas une arme du loadout
      takePickedSkin();
      p.ammo[w.id] = newAmmo;
    } else {
      if (p.pistolId && p.pistolId !== w.id) {
        dropPlayerWeapon(p.pistolId);
      } else if (p.pistolId) {
        p.loadoutWeaponIds?.delete(p.pistolId);
        if (p.lootSkins) delete p.lootSkins[p.pistolId];
      }
      p.pistolId = w.id;
      p.loadoutWeaponIds?.delete(w.id);
      takePickedSkin();
      p.ammo[w.id] = newAmmo;
    }

    this._equipWeapon(w.id);
    this.audio.playPickup?.();
    this._showBanner('ARME RÉCUPÉRÉE', w.name, 1.5);
    this._updateHUD();
    return true;
  };
