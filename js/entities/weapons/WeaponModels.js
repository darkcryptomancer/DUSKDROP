// Construction des modèles 3D des armes et des mains
import * as THREE from 'three';
import { WeaponViewModel } from './WeaponViewModel.js';
import { ENEMY_GLB_WEAPONS } from '../bots/constants.js';
import { WEAPONS, ATTACHMENTS } from '../../core/config.js';
import { addPart, mat } from './helpers.js';
import { markWeaponSkinTargets } from './weapon-skins.js';

// Armes Quaternius Guns50 : les maquettes ont déjà leurs couleurs de matériaux
// (bois, acier...), mais très sombres et métalliques. On les éclaircit et on
// baisse la métallicité pour qu'elles restent lisibles sans environment map.
function styleGun50(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const srcMats = Array.isArray(o.material) ? o.material : [o.material];
    const styled = srcMats.map((m) => {
      const c = m.clone();
      if (c.color) {
        const hsl = {};
        c.color.getHSL(hsl);
        // Teinte d'origine conservée, sans éclaircir : les armes gardent leur
        // couleur réelle (acier sombre, bois brun). Seules les teintes bleutées
        // des métaux sont neutralisées.
        const blueHue = hsl.h > 0.5 && hsl.h < 0.75;
        const sat = blueHue ? Math.min(hsl.s, 0.05) : hsl.s;
        c.color.setHSL(hsl.h, sat, Math.min(0.42, hsl.l + 0.04));
      }
      c.metalness = 0.08;
      c.roughness = 0.55;
      if (c.emissive) {
        c.emissive.copy(c.color);
        c.emissiveIntensity = 0.06;
      }
      return c;
    });
    o.material = Array.isArray(o.material) ? styled : styled[0];
  });
}

WeaponViewModel.prototype.applyLoadedModels = function (models) {
    if (!models) return;

    // Armes Quaternius Guns50 (maquettes low-poly) pour la vue à la première personne
    const appliedGuns = this._applyGuns50WeaponModels(models);

    // Fallback : les armes du GLB personnage ennemi
    const appliedEnemy = !appliedGuns && models.enemy ? this._applyEnemyWeaponModels(models.enemy) : false;

    // Fallback : ancien fusil GLB si rien d'autre n'a fourni les armes
    if (!appliedGuns && !appliedEnemy && models.weapon_rifle) {
      for (const id of ['ak47']) {
        const rifleGroup = this.models[id];
        if (!rifleGroup) continue;
        rifleGroup.clear();

        const rifleModel = models.weapon_rifle.clone(true);
        rifleModel.traverse((child) => {
          if (child.isMesh && child.material) {
            const m = child.material.clone();
            m.metalness = 0.05; // le GLB est prévu pour metallic=1 → noir sans environment map
            m.roughness = 0.55;
            child.material = m;
          }
        });
        rifleModel.scale.setScalar(0.115);
        rifleModel.rotation.set(0, 1.66, 0);
        rifleModel.position.set(0.04, -0.05, -0.14);
        rifleGroup.add(rifleModel);
        this.muzzleOffsets[id] = new THREE.Vector3(0, 0.02, -0.58);
      }
    }

    // Détermine les composants ciblés par les skins d'arme (jamais les mains)
    for (const group of Object.values(this.models)) markWeaponSkinTargets(group);

    // Réapplique l'arme active pour positionner le flash sur la nouvelle bouche
    if (this.activeId) this.setWeapon(this.activeId);
  };

// Position/taille du modèle dans la main, par famille d'arme.
// Armes agrandies et rapprochées du corps (style FPS moderne).
const GUN50_VIEW_PRESETS = {
  melee: { length: 0.48, pos: [0.18, -0.18, -0.30] },
  pistol: { length: 0.52, pos: [0.15, -0.13, -0.27] },
  smg: { length: 0.70, pos: [0.14, -0.15, -0.31] },
  rifle: { length: 0.86, pos: [0.14, -0.15, -0.34] },
  shotgun: { length: 0.82, pos: [0.14, -0.15, -0.34] },
  sniper: { length: 0.98, pos: [0.14, -0.15, -0.36] },
};

// Bras et mains simulés pour les armes GLB (la vue première personne ne
// montrait que l'arme flottante). Placés dans le repère du root.
// Formes arrondies : paume sphérique, doigts en capsules enroulés autour de la
// poignée, pouce, poignet, manchette de gant, avant-bras fuselé et coude.
WeaponViewModel.prototype._buildGunArms = function (group, category, preset) {
  const [px, py, pz] = preset.pos;
  const gloveMat = mat(0x24282d, 0.78, 0.06);
  const glovePadMat = mat(0x15181b, 0.85, 0.08);
  const skinMat = mat(0xd2a885, 0.72, 0.02);
  const sleeveMat = mat(0x2f4354, 0.86, 0.04);
  const sleeveDarkMat = mat(0x263746, 0.88, 0.04);
  const cuffMat = mat(0x1b222a, 0.9, 0.03);
  const strapMat = mat(0x3b4a5a, 0.8, 0.1);
  const arms = new THREE.Group();

  const addLimb = (parent, from, to, r0, r1, material) => {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < 1e-4) return null;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 10, 1), material);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(mesh);
    return mesh;
  };

  const makeHand = (side) => {
    const hand = new THREE.Group();
    // Paume arrondie (gant)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), gloveMat);
    palm.scale.set(0.95, 1.0, 1.12);
    hand.add(palm);
    // Dos de la main : renfort de gant côté extérieur
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.062, 0.072), glovePadMat);
    back.position.set(side * 0.032, 0.004, 0.0);
    hand.add(back);
    // Articulations / protège-phalanges
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.052, 0.022), glovePadMat);
    knuckle.position.set(side * 0.038, 0.008, -0.024);
    hand.add(knuckle);
    // Quatre doigts serrés, enroulés autour de l'avant de la poignée
    // (capsules fines empilées verticalement, pas étalées sur le côté).
    for (let i = 0; i < 4; i++) {
      const y = -0.026 + i * 0.0175;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.026, 4, 8), gloveMat);
      finger.rotation.z = Math.PI / 2;
      finger.rotation.y = side * 0.35;
      finger.position.set(side * -0.018, y, -0.036);
      hand.add(finger);
    }
    // Pouce replié sur le côté de la poignée
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.03, 4, 8), gloveMat);
    thumb.rotation.z = side * 0.55;
    thumb.rotation.y = side * 0.45;
    thumb.position.set(side * -0.03, 0.022, -0.008);
    hand.add(thumb);
    // Poignet (peau) + manchette de gant
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.036, 0.065, 10), skinMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(side * 0.012, -0.016, 0.055);
    hand.add(wrist);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.043, 0.045, 10), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.014, -0.02, 0.092);
    hand.add(cuff);
    hand.rotation.set(-0.12, side * 0.2, side * -0.12);
    hand.scale.setScalar(1.04);
    return hand;
  };

  const addArm = (handX, handY, handZ, side, long = true) => {
    const arm = new THREE.Group();
    arm.add(makeHand(side));
    // Avant-bras fuselé : du poignet vers le coude (bas + extérieur + caméra)
    const wristPos = new THREE.Vector3(side * 0.014, -0.024, 0.10);
    const elbowPos = new THREE.Vector3(
      side * (long ? 0.18 : 0.14),
      long ? -0.28 : -0.22,
      long ? 0.42 : 0.32
    );
    addLimb(arm, wristPos, elbowPos, 0.042, 0.056, side > 0 ? sleeveMat : sleeveDarkMat);
    // Bande de manche
    const strapPos = wristPos.clone().lerp(elbowPos, 0.22);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.028, 10), strapMat);
    strap.position.copy(strapPos);
    strap.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      elbowPos.clone().sub(wristPos).normalize()
    );
    arm.add(strap);
    // Haut du bras (court, sort de l'écran)
    const upperEnd = elbowPos.clone().add(new THREE.Vector3(side * 0.07, -0.14, 0.18));
    addLimb(arm, elbowPos, upperEnd, 0.056, 0.062, side > 0 ? sleeveMat : sleeveDarkMat);
    arm.position.set(handX, handY, handZ);
    arm.traverse((o) => {
      if (o.isMesh) {
        o.userData.handPart = true;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    return arm;
  };

  // Position des mains par famille d'arme (relatives au centre de l'arme) :
  // main droite sur la poignée (arrière), main gauche sur le garde-main (avant).
  const HAND_LAYOUT = {
    melee: { right: [0.0, -0.04, 0.07], left: [-0.025, -0.055, 0.01], long: false },
    pistol: { right: [0.0, -0.045, 0.06], left: [-0.035, -0.055, 0.02], long: false },
    smg: { right: [0.0, -0.04, 0.08], left: [-0.01, -0.035, -0.14], long: true },
    rifle: { right: [0.0, -0.04, 0.10], left: [-0.01, -0.035, -0.18], long: true },
    shotgun: { right: [0.0, -0.04, 0.10], left: [-0.01, -0.035, -0.18], long: true },
    sniper: { right: [0.0, -0.04, 0.12], left: [-0.01, -0.035, -0.22], long: true },
  };
  const layout = HAND_LAYOUT[category] || HAND_LAYOUT.rifle;
  const [rx, ry, rz] = layout.right;
  const [lx, ly, lz] = layout.left;
  arms.add(addArm(px + rx, py + ry, pz + rz, 1, layout.long));
  arms.add(addArm(px + lx, py + ly, pz + lz, -1, layout.long));
  arms.userData.handPart = true;
  group.add(arms);
  return arms;
};

// Placement des accessoires sous le canon : longueur relative à l'arme,
// profondeur (négatif = vers l'avant) et descente sous l'arme.
const UNDERBARREL_PLACEMENT = {
  grip: { size: 0.13, z: -0.16, y: 0.65 },
  bipod: { size: 0.24, z: -0.34, y: 0.8 },
  tripod: { size: 0.26, z: -0.34, y: 0.85 },
  flashlight: { size: 0.09, z: -0.36, y: 0.6, rotY: Math.PI / 2 },
  bayonet: { size: 0.3, z: -0.46, y: 0.2, rotY: Math.PI / 2 },
};

// Pointe du canon : moyenne des sommets situés à l'extrémité avant (+X) du modèle
function findMuzzleLocal(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const maxX = box.max.x;
  const tol = Math.max(0.01, (box.max.x - box.min.x) * 0.01);
  const v = new THREE.Vector3();
  let sx = 0, sy = 0, sz = 0, n = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.x >= maxX - tol) { sx += v.x; sy += v.y; sz += v.z; n++; }
    }
  });
  return n ? new THREE.Vector3(sx / n, sy / n, sz / n) : new THREE.Vector3(maxX, 0, 0);
}

// Armes Quaternius Guns50 : une maquette par arme du catalogue (WEAPONS[*].model).
WeaponViewModel.prototype._applyGuns50WeaponModels = function (models) {
    let applied = 0;
    for (const w of Object.values(WEAPONS)) {
      if (!w.model || !w.model.startsWith('g50_')) continue;
      const src = models[w.model];
      if (!src) continue;

      let group = this.models[w.id];
      if (!group) {
        group = new THREE.Group();
        this.models[w.id] = group;
        this.root.add(group);
      }

      const preset = GUN50_VIEW_PRESETS[w.category] || GUN50_VIEW_PRESETS.rifle;
      const clone = src.clone(true);
      clone.traverse((o) => { o.visible = true; });
      styleGun50(clone);

      const muzzleRaw = findMuzzleLocal(clone);
      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      clone.position.sub(center);

      const orient = new THREE.Group();
      orient.add(clone);
      orient.rotation.y = Math.PI / 2; // canon +X → -Z (devant la caméra)

      const wrap = new THREE.Group();
      wrap.add(orient);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = preset.length / maxDim;
      wrap.scale.setScalar(scale);
      wrap.position.set(...preset.pos);

      group.rotation.set(0, 0, 0);
      group.position.set(0, 0, 0);
      group.clear();
      group.add(wrap);
      // Bras et mains simulés (sauf armes sans main)
      if (w.category !== 'launcher') this._buildGunArms(group, w.category, preset);

      // Bouche du canon après centrage, rotation et mise à l'échelle
      const muzzleRel = new THREE.Vector3(
        muzzleRaw.z - center.z,
        muzzleRaw.y - center.y,
        -(muzzleRaw.x - center.x)
      ).multiplyScalar(scale).add(new THREE.Vector3(...preset.pos));
      this.muzzleOffsets[w.id] = muzzleRel;
      (this._gunLayouts ||= {})[w.id] = {
        preset,
        halfHeight: (size.y * scale) / 2,
        muzzle: muzzleRel.clone(),
      };
      applied++;
    }
    this._weaponModels = models;
    this._mountAllAttachments();
    return applied > 0;
  };

// Monte les accessoires choisis sur chaque arme (visuel).
WeaponViewModel.prototype._mountAllAttachments = function () {
    if (!this._gunLayouts) return;
    for (const id of Object.keys(this._gunLayouts)) this._mountAttachments(id);
  };

WeaponViewModel.prototype.setAttachmentLoadout = function (loadout) {
    this._attachmentLoadout = loadout || {};
    this._mountAllAttachments();
  };

WeaponViewModel.prototype._mountAttachments = function (weaponId) {
    const group = this.models[weaponId];
    const layout = this._gunLayouts?.[weaponId];
    if (!group || !layout) return;
    for (const child of [...group.children]) {
      if (child.userData.attachment) group.remove(child);
    }
    const list = this._attachmentLoadout?.[weaponId] || [];
    for (const attId of list) {
      const att = ATTACHMENTS[attId];
      const src = att && this._weaponModels?.[att.model];
      if (!src) continue;

      const clone = src.clone(true);
      clone.traverse((o) => { o.visible = true; });
      styleGun50(clone);
      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      clone.position.sub(center);

      const orient = new THREE.Group();
      orient.add(clone);
      const under = UNDERBARREL_PLACEMENT[att.id];
      const isUnder = att.slot === 'underbarrel';
      // Les maquettes du pack ont leur axe long sur X : on l'aligne sur -Z.
      // Les accessoires verticaux (poignée, bipied, trépied) restent tels quels.
      orient.rotation.y = isUnder && !under?.rotY ? 0 : Math.PI / 2;

      const wrap = new THREE.Group();
      wrap.add(orient);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const gunLen = layout.preset.length;
      const sizeFactor = isUnder
        ? (under?.size ?? 0.13)
        : ({ scope: 0.22, muzzle: 0.16, stock: 0.14 }[att.slot] || 0.12);
      const targetLen = gunLen * sizeFactor;
      wrap.scale.setScalar(targetLen / maxDim);

      const [x, y, z] = layout.preset.pos;
      const hh = layout.halfHeight;
      if (att.slot === 'scope') {
        wrap.position.set(x, y + hh * 0.55, z + gunLen * 0.08);
      } else if (att.slot === 'muzzle') {
        wrap.position.copy(layout.muzzle).add(new THREE.Vector3(0, 0, -targetLen * 0.4));
      } else if (att.slot === 'stock') {
        wrap.position.set(x, y - hh * 0.05, z + gunLen * 0.36);
      } else if (att.id === 'bayonet') {
        // Baïonnette : sous la bouche du canon, lame vers l'avant
        wrap.position.set(x, layout.muzzle.y - hh * 0.25, layout.muzzle.z - targetLen * 0.35);
      } else {
        wrap.position.set(x, y - hh * (under?.y ?? 0.6), z + gunLen * (under?.z ?? -0.2));
      }
      wrap.userData.attachment = true;
      group.add(wrap);
    }
  };

WeaponViewModel.prototype._applyEnemyWeaponModels = function (enemyModel) {
    const ENEMY_GLB_WEAPONS = [
      'AK', 'GrenadeLauncher', 'Knife_1', 'Knife_2', 'Pistol', 'Revolver',
      'Revolver_Small', 'RocketLauncher', 'ShortCannon', 'Shotgun', 'Shovel',
      'SMG', 'Sniper', 'Sniper_2',
    ];
    const nodes = {};
    enemyModel.traverse((o) => {
      if (o.name && ENEMY_GLB_WEAPONS.includes(o.name) && !nodes[o.name]) nodes[o.name] = o;
    });

    // ix / iy / iz = image des axes locaux bruts (X, Y, Z) du mesh dans l'espace caméra
    const STD = { ix: [0, 0, -1], iy: [0, 1, 0], iz: [1, 0, 0] };   // canon +X, haut +Y
    const FLAT = { ix: [0, 0, 1], iy: [1, 0, 0], iz: [0, 1, 0] };   // canon -X, haut +Z (mesh à plat)
    const KNIFE = { ix: [0, -1, 0], iy: [0, 0, -1], iz: [1, 0, 0] }; // lame +Y → avant

    const defs = {
      knife: { src: 'Knife_1', basis: KNIFE, scale: 0.055, rx: 0.25, ry: 0.25, pos: [0.12, -0.10, -0.18], muzzle: [0, 0, -0.2] },
      usp: { src: 'Pistol', basis: STD, scale: 0.042, ry: 0.06, pos: [0.09, -0.07, -0.20], muzzle: [0.08, 0.0, -0.35] },
      glock: { src: 'Pistol', basis: STD, scale: 0.042, ry: 0.06, pos: [0.09, -0.07, -0.20], muzzle: [0.08, 0.0, -0.35] },
      deagle: { src: 'Revolver', basis: STD, scale: 0.044, ry: 0.06, pos: [0.09, -0.07, -0.20], muzzle: [0.08, 0.04, -0.38] },
      mp5: { src: 'SMG', basis: FLAT, scale: 0.42, ry: 0.06, pos: [0.05, -0.05, -0.18], muzzle: [0.035, 0.035, -0.42] },
      ak47: { src: 'AK', basis: STD, scale: 0.18, ry: 0.089, pos: [0.04, -0.04, -0.16], muzzle: [0.01, 0.04, -0.47] },
      awp: { src: 'Sniper_2', basis: FLAT, scale: 0.42, ry: 0.06, pos: [0.05, -0.06, -0.16], muzzle: [0.03, 0.0, -0.56] },
    };

    let applied = 0;
    for (const [id, def] of Object.entries(defs)) {
      const src = nodes[def.src];
      const group = this.models[id];
      if (!src || !group) continue;

      const clone = src.clone(true);
      clone.position.set(0, 0, 0);
      clone.quaternion.identity();
      clone.scale.set(1, 1, 1);
      clone.traverse((c) => {
        if (c.isMesh && c.material) {
          c.material = c.material.clone();
          c.material.metalness = 0.05;
          c.material.roughness = 0.55;
          c.material.side = THREE.DoubleSide;
        }
      });

      // Centre le mesh brut sur l'origine
      const box = new THREE.Box3().setFromObject(clone);
      const center = box.getCenter(new THREE.Vector3());
      clone.position.set(-center.x, -center.y, -center.z);

      // Oriente les axes bruts vers l'espace caméra (canon vers -Z, haut vers +Y)
      const orientMatrix = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(...def.basis.ix),
        new THREE.Vector3(...def.basis.iy),
        new THREE.Vector3(...def.basis.iz)
      );
      const orient = new THREE.Group();
      orient.quaternion.setFromRotationMatrix(orientMatrix);
      orient.add(clone);

      const wrap = new THREE.Group();
      wrap.add(orient);
      wrap.scale.setScalar(def.scale);
      wrap.rotation.set(def.rx || 0, def.ry || 0, def.rz || 0);
      wrap.position.set(...def.pos);

      group.clear();
      group.add(wrap);
      this.muzzleOffsets[id] = new THREE.Vector3(...def.muzzle);
      applied++;
    }
    return applied > 0;
  };

WeaponViewModel.prototype._buildHand = function (g, x, y, z, sleeveColor = 0x2f4354) {
    addPart(g, new THREE.BoxGeometry(0.085, 0.08, 0.18), mat(sleeveColor, 0.85, 0.05), x, y - 0.02, z + 0.12).userData.handPart = true;
    addPart(g, new THREE.BoxGeometry(0.068, 0.062, 0.075), mat(0xd2a885, 0.72, 0.02), x, y, z).userData.handPart = true;
  };

WeaponViewModel.prototype._buildAll = function () {
    const steel = mat(0x2d3238, 0.35, 0.85);
    const darkMetal = mat(0x1b1e22, 0.4, 0.8);
    const polymer = mat(0x25282c, 0.75, 0.12);
    const silver = mat(0xb8bec4, 0.25, 0.92);
    const wood = mat(0x7c4824, 0.78, 0.05);
    const awpGreen = mat(0x3a4d34, 0.72, 0.12);

    // 1. Couteau tactique
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.032, 0.042, 0.14), polymer, 0, -0.02, 0.04);
      addPart(g, new THREE.BoxGeometry(0.048, 0.018, 0.02), steel, 0, -0.006, -0.03);
      addPart(g, new THREE.BoxGeometry(0.012, 0.036, 0.2), silver, 0, 0.0, -0.14);
      addPart(g, new THREE.ConeGeometry(0.018, 0.06, 4), silver, 0, 0.0, -0.26, -Math.PI / 2, 0, Math.PI / 4);
      this._buildHand(g, 0.01, -0.04, 0.07);
      g.rotation.set(0.18, 0.25, -0.15);
      this.models.knife = g;
      this.muzzleOffsets.knife = new THREE.Vector3(0, 0, -0.2);
      this.root.add(g);
    }

    // 2. USP-Tactique (avec silencieux)
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.042, 0.052, 0.22), steel, 0, 0.04, -0.06);
      addPart(g, new THREE.BoxGeometry(0.038, 0.04, 0.18), polymer, 0, 0.01, -0.03);
      addPart(g, new THREE.BoxGeometry(0.034, 0.11, 0.048), polymer, 0, -0.05, 0.05, 0.2, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.016, 0.016, 0.16, 12), darkMetal, 0, 0.045, -0.24, Math.PI / 2, 0, 0);
      // Mires
      addPart(g, new THREE.BoxGeometry(0.012, 0.014, 0.01), silver, 0, 0.072, -0.15);
      this._buildHand(g, 0, -0.045, 0.08);
      this.models.usp = g;
      this.muzzleOffsets.usp = new THREE.Vector3(0, 0.045, -0.34);
      this.root.add(g);
    }

    // 3. Glock-18
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.042, 0.048, 0.21), darkMetal, 0, 0.04, -0.05);
      addPart(g, new THREE.BoxGeometry(0.038, 0.036, 0.18), polymer, 0, 0.01, -0.02);
      addPart(g, new THREE.BoxGeometry(0.034, 0.11, 0.048), polymer, 0, -0.05, 0.05, 0.22, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.014, 0.012, 0.012), silver, 0, 0.07, -0.14);
      this._buildHand(g, 0, -0.045, 0.08, 0x453526);
      this.models.glock = g;
      this.muzzleOffsets.glock = new THREE.Vector3(0, 0.04, -0.18);
      this.root.add(g);
    }

    // 4. Desert Eagle (chromé imposant)
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.05, 0.062, 0.28), silver, 0, 0.048, -0.08);
      addPart(g, new THREE.BoxGeometry(0.044, 0.042, 0.2), steel, 0, 0.012, -0.03);
      addPart(g, new THREE.BoxGeometry(0.04, 0.12, 0.055), polymer, 0, -0.055, 0.05, 0.18, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.016, 0.016, 0.014), darkMetal, 0, 0.082, -0.2);
      this._buildHand(g, 0, -0.05, 0.09);
      this.models.deagle = g;
      this.muzzleOffsets.deagle = new THREE.Vector3(0, 0.05, -0.25);
      this.root.add(g);
    }

    // 5. MP5-SD
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.055, 0.078, 0.34), darkMetal, 0, 0.03, -0.08);
      addPart(g, new THREE.BoxGeometry(0.046, 0.058, 0.2), polymer, 0, 0.025, -0.26);
      addPart(g, new THREE.CylinderGeometry(0.024, 0.024, 0.2, 12), darkMetal, 0, 0.03, -0.34, Math.PI / 2, 0, 0);
      // Chargeur courbé
      addPart(g, new THREE.BoxGeometry(0.03, 0.14, 0.048), steel, 0, -0.075, -0.14, 0.22, 0, 0);
      // Rail haut
      addPart(g, new THREE.BoxGeometry(0.026, 0.022, 0.16), steel, 0, 0.078, -0.06);
      this._buildHand(g, 0.01, -0.05, 0.08);
      this.models.mp5 = g;
      this.muzzleOffsets.mp5 = new THREE.Vector3(0, 0.03, -0.47);
      this.root.add(g);
    }

    // 7. AK-47
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.056, 0.082, 0.34), steel, 0, 0.03, -0.05);
      // Garde-main bois
      addPart(g, new THREE.BoxGeometry(0.054, 0.068, 0.22), wood, 0, 0.026, -0.29);
      // Crosse bois
      addPart(g, new THREE.BoxGeometry(0.048, 0.095, 0.2), wood, 0, 0.005, 0.2);
      // Canon + tube gaz
      addPart(g, new THREE.CylinderGeometry(0.014, 0.014, 0.28, 10), darkMetal, 0, 0.032, -0.5, Math.PI / 2, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.011, 0.011, 0.18, 8), darkMetal, 0, 0.064, -0.34, Math.PI / 2, 0, 0);
      // Chargeur banane iconique
      addPart(g, new THREE.BoxGeometry(0.035, 0.16, 0.062), steel, 0, -0.085, -0.15, 0.32, 0, 0);
      // Guidon avant
      addPart(g, new THREE.BoxGeometry(0.014, 0.045, 0.02), darkMetal, 0, 0.068, -0.57);
      this._buildHand(g, 0.015, -0.05, 0.06, 0x4b3826);
      this.models.ak47 = g;
      this.muzzleOffsets.ak47 = new THREE.Vector3(0, 0.032, -0.66);
      this.root.add(g);
    }

    // 8. AWP (vert militaire + longue lunette)
    {
      const g = new THREE.Group();
      addPart(g, new THREE.BoxGeometry(0.058, 0.085, 0.56), awpGreen, 0, 0.015, -0.12);
      addPart(g, new THREE.BoxGeometry(0.054, 0.105, 0.22), awpGreen, 0, 0.005, 0.22);
      addPart(g, new THREE.CylinderGeometry(0.016, 0.018, 0.48, 12), darkMetal, 0, 0.04, -0.58, Math.PI / 2, 0, 0);
      // Frein de bouche
      addPart(g, new THREE.BoxGeometry(0.042, 0.042, 0.07), darkMetal, 0, 0.04, -0.82);
      // Lunette
      addPart(g, new THREE.CylinderGeometry(0.024, 0.024, 0.34, 12), darkMetal, 0, 0.105, -0.08, Math.PI / 2, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.032, 0.025, 0.09, 12), darkMetal, 0, 0.105, -0.26, Math.PI / 2, 0, 0);
      this._buildHand(g, 0.015, -0.05, 0.07);
      this.models.awp = g;
      this.muzzleOffsets.awp = new THREE.Vector3(0, 0.04, -0.88);
      this.root.add(g);
    }

    // 9. Grenades (HE / Flash)
    {
      const gHe = new THREE.Group();
      addPart(gHe, new THREE.SphereGeometry(0.062, 12, 10), mat(0x3a4a35, 0.7, 0.2), 0, 0, -0.04);
      addPart(gHe, new THREE.BoxGeometry(0.03, 0.035, 0.03), steel, 0, 0.065, -0.04);
      addPart(gHe, new THREE.TorusGeometry(0.058, 0.006, 6, 16), mat(0xe5a93c, 0.4, 0.4), 0, 0.01, -0.04, Math.PI / 2, 0, 0);
      this._buildHand(gHe, 0, -0.05, 0.04);
      this.models.he = gHe;
      this.muzzleOffsets.he = new THREE.Vector3(0, 0, -0.1);
      this.root.add(gHe);

      const gFl = new THREE.Group();
      addPart(gFl, new THREE.CylinderGeometry(0.042, 0.042, 0.13, 12), mat(0xb6bcc2, 0.4, 0.6), 0, 0, -0.04);
      addPart(gFl, new THREE.CylinderGeometry(0.044, 0.044, 0.025, 12), mat(0x5ca9e6, 0.5, 0.3), 0, 0.03, -0.04);
      this._buildHand(gFl, 0, -0.05, 0.04);
      this.models.flash = gFl;
      this.muzzleOffsets.flash = new THREE.Vector3(0, 0, -0.1);
      this.root.add(gFl);

      // Mine de proximité (disque vert avec LED rouge)
      const gMine = new THREE.Group();
      addPart(gMine, new THREE.CylinderGeometry(0.11, 0.12, 0.05, 14), mat(0x3b4e32, 0.55, 0.45), 0, 0, -0.04);
      addPart(gMine, new THREE.SphereGeometry(0.022, 8, 6), mat(0xff3b30, 0.4, 0.1), 0, 0.035, -0.04);
      addPart(gMine, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), mat(0x1b1e22, 0.5, 0.6), 0, 0.04, -0.04);
      this._buildHand(gMine, 0, -0.05, 0.04);
      this.models.mine = gMine;
      this.muzzleOffsets.mine = new THREE.Vector3(0, 0, -0.1);
      this.root.add(gMine);
    }
  };
