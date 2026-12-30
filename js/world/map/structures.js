// Briques de construction : murs, pièces, ouvertures et panneaux
import * as THREE from 'three';
import { TacticalMap } from './TacticalMap.js';
import { createDecalTexture } from './textures.js';
import { door } from './openings.js';
import { mat } from '../../entities/weapons/helpers.js';
import { tr } from '../../core/i18n.js';

// Temporaires réutilisés pour les matrices des portes et vitres instanciées
const _instMatrix = new THREE.Matrix4();
const _instBase = new THREE.Matrix4();
const _instFace = new THREE.Matrix4();
const _instPart = new THREE.Matrix4();
const _instPos = new THREE.Vector3();
const _instScale = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instOne = new THREE.Vector3(1, 1, 1);
const _instYAxis = new THREE.Vector3(0, 1, 0);

TacticalMap.prototype._addBox = function (x, y, z, w, h, d, matKey, opts = {}) {
    let mat;
    if (matKey === 'wallPlaster' || matKey === 'wallSandstone' || matKey === 'wallAccent') {
      const tile = matKey === 'wallSandstone' ? 3.2 : 4.2;
      const rx = Math.max(1, Math.round(Math.max(w, d) / tile));
      const ry = Math.max(1, Math.round(h / tile));
      const baseKey = matKey === 'wallPlaster' ? 'wall_plaster' : matKey === 'wallSandstone' ? 'wall_sandstone' : 'wall_accent';
      mat = this._cachedMat(baseKey, rx, ry, { roughness: 0.9, normalScale: 0.65 });
    } else if (matKey === 'floorConcrete') {
      mat = this.matCache.concreteFlat;
    } else if (matKey === 'door') {
      mat = this._cachedMat('door_metal', Math.max(1, Math.round(Math.max(w, d) / 2.2)), Math.max(1, Math.round(h / 2.8)), { roughness: 0.62, metalness: 0.45, normalScale: 0.85 });
    } else {
      mat = this.matCache[matKey] || this.matCache.metal;
    }

    const mesh = new THREE.Mesh(this._unitBox, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y + h * 0.5, z);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = true;
    mesh.userData.surface = opts.surface || (matKey === 'crate' || matKey === 'crateDark' ? 'wood' : (matKey === 'door' || matKey === 'metal' || matKey === 'metalDark' || matKey === 'lampPole' ? 'metal' : 'stone'));
    this.group.add(mesh);

    if (opts.shootable !== false) {
      this.shootMeshes.push(mesh);
    }

    if (opts.collide !== false) {
      const box = {
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: y,
        maxY: y + h,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
        tag: opts.tag || matKey,
        isCrate: matKey === 'crate' || matKey === 'crateDark',
      };
      this.colliders.push(box);

      if (opts.radar !== false && y < 2.2) {
        this.radarWalls.push({
          x: box.minX,
          z: box.minZ,
          w,
          d,
          kind: box.isCrate ? 'crate' : matKey === 'door' ? 'door' : 'wall',
        });
      }
    }
    return mesh;
  };

  // Caisse destructible (pool de destruction) : casse au tir / à l'explosion
  TacticalMap.prototype._addBreakableCrate = function (x, z, w = 1.1, h = 1.1, d = 1.1, matKey = 'crate', baseY = 0) {
    const mesh = this._addBox(x, baseY, z, w, h, d, matKey, { tag: 'breakable', radar: false });
    mesh.userData.breakable = 'crate';
    mesh.userData.surface = 'wood';
    const col = this.colliders[this.colliders.length - 1];
    mesh.userData.collider = col;
    return mesh;
  };

  // Vitre cassable dans une ouverture de fenêtre : fine paroi de verre
  // raycastable (les balles du joueur la brisent). Pas de collider : elle ne
  // bloque ni les déplacements, ni la ligne de vue des bots.
  // Les vitres sont stockées comme descripteurs (position/scale) puis rendues
  // par un seul InstancedMesh : 1 draw call au lieu d'une centaine.
  TacticalMap.prototype._addWindowGlass = function (x, y, z, w, h, d) {
    if (h <= 0.05 || Math.max(w, d) <= 0.05) return;
    const pane = {
      position: new THREE.Vector3(x, y + h * 0.5, z),
      scale: new THREE.Vector3(w, h, d),
      userData: {},
      instanceIndex: -1,
    };
    (this.glassPanes ||= []).push(pane);
    return pane;
  };

  TacticalMap.prototype._writeGlassInstance = function (pane) {
    const inst = this.glassInstanced;
    if (!inst || pane.instanceIndex < 0) return;
    if (pane.userData.broken) _instScale.set(0.0001, 0.0001, 0.0001);
    else _instScale.copy(pane.scale);
    _instQuat.identity();
    _instMatrix.compose(pane.position, _instQuat, _instScale);
    inst.setMatrixAt(pane.instanceIndex, _instMatrix);
    inst.instanceMatrix.needsUpdate = true;
  };

  TacticalMap.prototype._finalizeWindowGlass = function () {
    const panes = this.glassPanes || [];
    if (!panes.length) return;
    const inst = new THREE.InstancedMesh(this._unitBox, this.matCache.windowGlass, panes.length);
    inst.name = 'windowGlassInstances';
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.matrixAutoUpdate = false;
    inst.frustumCulled = false;
    inst.userData.breakable = 'glass';
    inst.userData.surface = 'glass';
    this.glassInstanced = inst;
    for (let i = 0; i < panes.length; i++) {
      panes[i].instanceIndex = i;
      this._writeGlassInstance(panes[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
    this.shootMeshes.push(inst);
  };

  // Remet toutes les vitres en place (nouvelle partie / nouveau round)
  TacticalMap.prototype.restoreGlass = function () {
    const panes = this.glassPanes || [];
    const inst = this.glassInstanced;
    for (const pane of panes) {
      pane.userData.broken = false;
      if (inst) this._writeGlassInstance(pane);
      else if (!pane.parent) this.group.add(pane);
    }
    if (inst) {
      inst.instanceMatrix.needsUpdate = true;
      if (!inst.parent) this.group.add(inst);
      if (!this.shootMeshes.includes(inst)) this.shootMeshes.push(inst);
    } else {
      for (const pane of panes) if (!this.shootMeshes.includes(pane)) this.shootMeshes.push(pane);
    }
  };

  // Porte battante automatique : s'ouvre quand le joueur s'en approche.
  // Visuel distinctif : hublot vitré, poignée et voyant vert fixe au-dessus
  // de l'embrasure (les portes non ouvrables ont un voyant rouge et des
  // planches croisées, cf. _addLockedDoor). alongX = mur orienté le long de X.
TacticalMap.prototype._addDoorPanel = function (hingeX, hingeZ, width, height, alongX, opts = {}) {
    const baseY = opts.baseY || 0;
    // Voyant vert fixe au-dessus de l'embrasure (visible des deux côtés)
    const ledMat = this._doorLedOpenMat ||= new THREE.MeshBasicMaterial({ color: 0x35ff7a });
    const led = new THREE.Mesh(this._unitBox, ledMat);
    const cx = hingeX + (alongX ? width / 2 : 0);
    const cz = hingeZ + (alongX ? 0 : width / 2);
    led.scale.set(alongX ? width * 0.72 : 0.42, 0.07, alongX ? 0.42 : width * 0.72);
    led.position.set(cx, baseY + height + 0.075, cz);
    this.group.add(led);
    // Le panneau, le hublot et la poignée sont rendus par des InstancedMesh
    // (3 draw calls pour toutes les portes de la carte, cf. _finalizeDoors).
    const door = {
      hingeX,
      hingeZ,
      baseY,
      alongX,
      width,
      height,
      open: 0,
      target: 0,
      want: 0,
      sign: 1,
      cx,
      cz,
      index: -1,
      _lastAngle: NaN,
    };
    (this.doors ||= []).push(door);
    return door;
  };

  TacticalMap.prototype._updateDoorInstance = function (d, force = false) {
    if (!this.doorPanels) return;
    const angle = d.open * d.sign * (d.alongX ? -Math.PI * 0.55 : Math.PI * 0.55);
    if (!force && angle === d._lastAngle) return;
    d._lastAngle = angle;
    // Matrice de base : position de la charnière + ouverture + orientation du mur
    _instQuat.setFromAxisAngle(_instYAxis, angle);
    _instBase.compose(_instPos.set(d.hingeX, d.baseY, d.hingeZ), _instQuat, _instOne);
    if (!d.alongX) {
      _instQuat.setFromAxisAngle(_instYAxis, -Math.PI / 2);
      _instFace.compose(_instPos.set(0, 0, 0), _instQuat, _instOne);
      _instBase.multiply(_instFace);
    }
    const idx = d.index;
    // Panneau métallique
    _instPart.compose(
      _instPos.set(d.width / 2, (d.height - 0.04) / 2, 0),
      _instQuat.identity(),
      _instScale.set(d.width, d.height - 0.04, 0.08)
    );
    _instMatrix.multiplyMatrices(_instBase, _instPart);
    this.doorPanels.setMatrixAt(idx, _instMatrix);
    // Hublot vitré
    const gw = Math.max(0.34, Math.min(0.62, d.width * 0.34));
    _instPart.compose(
      _instPos.set(d.width / 2, d.height * 0.68, 0),
      _instQuat.identity(),
      _instScale.set(gw, 0.44, 0.11)
    );
    _instMatrix.multiplyMatrices(_instBase, _instPart);
    this.doorGlass.setMatrixAt(idx, _instMatrix);
    // Poignée
    _instPart.compose(
      _instPos.set(d.width - 0.16, d.height * 0.48, 0.09),
      _instQuat.identity(),
      _instScale.set(0.08, 0.06, 0.14)
    );
    _instMatrix.multiplyMatrices(_instBase, _instPart);
    this.doorHandles.setMatrixAt(idx, _instMatrix);
    this.doorPanels.instanceMatrix.needsUpdate = true;
    this.doorGlass.instanceMatrix.needsUpdate = true;
    this.doorHandles.instanceMatrix.needsUpdate = true;
  };

  TacticalMap.prototype._finalizeDoors = function () {
    const doors = this.doors || [];
    if (!doors.length) return;
    const panelMat = this._cachedMat('door_metal', 1, 1, { roughness: 0.62, metalness: 0.45, normalScale: 0.85 });
    const glassMat = this.matCache.windowGlass || this.matCache.metalDark;
    const handleMat = this.matCache.metalDark;
    const make = (mat, castShadow) => {
      const im = new THREE.InstancedMesh(this._unitBox, mat, doors.length);
      im.castShadow = castShadow;
      im.receiveShadow = castShadow;
      im.matrixAutoUpdate = false;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return im;
    };
    this.doorPanels = make(panelMat, true);
    this.doorGlass = make(glassMat, false);
    this.doorHandles = make(handleMat, false);
    this.group.add(this.doorPanels, this.doorGlass, this.doorHandles);
    for (let i = 0; i < doors.length; i++) {
      doors[i].index = i;
      this._updateDoorInstance(doors[i], true);
    }
  };

  // Porte non ouvrable / condamnée : panneau fixe sombre, planches croisées,
  // voyant rouge et collision pleine (aucune ouverture automatique).
TacticalMap.prototype._addLockedDoor = function (hingeX, hingeZ, width, height, alongX, opts = {}) {
    const baseY = opts.baseY || 0;
    const group = new THREE.Group();
    group.position.set(hingeX, baseY, hingeZ);
    const mat = this._cachedMat('door_metal', 1, 1, { roughness: 0.82, metalness: 0.35, normalScale: 0.9 });
    const face = new THREE.Group();
    if (!alongX) face.rotation.y = -Math.PI / 2;
    group.add(face);
    const panel = new THREE.Mesh(this._unitBox, mat);
    panel.scale.set(width, height - 0.04, 0.1);
    panel.position.set(width / 2, (height - 0.04) / 2, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    panel.userData.door = true;
    panel.userData.surface = 'metal';
    panel.userData.lockedDoor = true;
    face.add(panel);
    this.shootMeshes.push(panel);
    // Planches croisées clouées sur les deux faces
    const wood = this.matCache.woodDark || this.matCache.metalDark;
    const plankLen = Math.hypot(width, height) * 0.94;
    for (const zoff of [0.085, -0.085]) {
      for (const ang of [Math.PI / 4, -Math.PI / 4]) {
        const plank = new THREE.Mesh(this._unitBox, wood);
        plank.scale.set(plankLen, 0.16, 0.05);
        plank.position.set(width / 2, height / 2, zoff);
        plank.rotation.z = ang;
        plank.castShadow = true;
        plank.receiveShadow = true;
        plank.userData.door = true;
        plank.userData.surface = 'wood';
        face.add(plank);
        this.shootMeshes.push(plank);
      }
    }
    // Voyant rouge fixe au-dessus de l'embrasure
    const ledMat = this._doorLedLockedMat ||= new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const led = new THREE.Mesh(this._unitBox, ledMat);
    const cx = hingeX + (alongX ? width / 2 : 0);
    const cz = hingeZ + (alongX ? 0 : width / 2);
    led.scale.set(alongX ? width * 0.72 : 0.42, 0.07, alongX ? 0.42 : width * 0.72);
    led.position.set(cx, baseY + height + 0.075, cz);
    this.group.add(led);
    this.group.add(group);
    // Collision : la porte condamnée bloque le passage
    const minX = alongX ? Math.min(hingeX, hingeX + width) : hingeX - 0.09;
    const maxX = alongX ? Math.max(hingeX, hingeX + width) : hingeX + 0.09;
    const minZ = alongX ? hingeZ - 0.09 : Math.min(hingeZ, hingeZ + width);
    const maxZ = alongX ? hingeZ + 0.09 : Math.max(hingeZ, hingeZ + width);
    const box = {
      minX, maxX, minY: baseY, maxY: baseY + height,
      minZ, maxZ, tag: 'door', isCrate: false, locked: true,
    };
    this.colliders.push(box);
    if (baseY < 2.2) {
      this.radarWalls.push({ x: minX, z: minZ, w: maxX - minX, d: maxZ - minZ, kind: 'door' });
    }
    return group;
  };

  // Ouvre / ferme les portes proches d'une position (joueur ou bot).
// Les portes superposées d'un bâtiment à étages sont indépendantes : chaque
// porte ne réagit qu'au passage au même niveau (baseY).
TacticalMap.prototype.updateDoors = function (pos, dt = 0.016, onStateChange = null) {
    if (!this.doors || !this.doors.length || !pos) return;
    for (const d of this.doors) {
      const dx = pos.x - d.cx;
      const dz = pos.z - d.cz;
      const dy = (pos.y || 0) - (d.baseY || 0);
      const nearY = dy >= -1.4 && dy <= 3.2;
      const dist = nearY ? Math.hypot(dx, dz) : Infinity;
      const want = dist < 2.6 ? 1 : 0;
      if (want && dist < 2.6) {
        // Sens d'ouverture : pousser la porte du côté opposé au joueur
        d.sign = d.alongX ? (dz >= 0 ? 1 : -1) : (dx >= 0 ? -1 : 1);
      }
      if (want !== d.want) {
        d.want = want;
        if (typeof onStateChange === 'function') onStateChange(d, want === 1);
      }
      d.target = want;
      if (d.open !== d.target) {
        d.open += Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt * 5.5);
        this._updateDoorInstance(d);
      }
    }
  };

  // Mur le long de X (centré en z), avec ouvertures de portes / fenêtres
TacticalMap.prototype._addWallX = function (z, xCenter, length, height, thickness, matKey, openings = [], opts = {}) {
    const baseY = opts.baseY || 0;
    const x0 = xCenter - length / 2;
    const x1 = xCenter + length / 2;
    const ops = [...openings].sort((a, b) => a.at - b.at);
    let cursor = x0;
    for (const op of ops) {
      const a = Math.max(x0, op.at - op.width / 2);
      const b = Math.min(x1, op.at + op.width / 2);
      if (a > cursor + 0.04) {
        this._addBox((cursor + a) / 2, baseY, z, a - cursor, height, thickness, matKey, opts);
      }
      const bottom = op.bottom ?? 0;
      const top = op.top ?? height;
      if (bottom > 0.04) {
        this._addBox(op.at, baseY, z, b - a, bottom, thickness, matKey, opts);
        // Appui de fenêtre décoratif
        if (bottom > 0.3) {
          this._addBox(op.at, baseY + bottom - 0.07, z, b - a + 0.26, 0.1, thickness + 0.18, 'trim', { collide: false, shootable: false, radar: false, castShadow: false });
          this._addWindowGlass((a + b) / 2, baseY + bottom, z, b - a, top - bottom, 0.05);
        }
      }
      if (top < height - 0.04) {
        this._addBox(op.at, baseY + top, z, b - a, height - top, thickness, matKey, opts);
      }
      // Porte battante automatique, ou porte condamnée (voyant rouge + planches)
      if (op.locked) {
        this._addLockedDoor(a, z, b - a, top, true, { baseY });
      } else if (bottom <= 0.04 && top <= 2.7 && b - a >= 1.2 && b - a <= 2.8 && opts.door !== false) {
        this._addDoorPanel(a, z, b - a, top, true, { baseY });
      }
      cursor = b;
    }
    if (cursor < x1 - 0.04) {
      this._addBox((cursor + x1) / 2, baseY, z, x1 - cursor, height, thickness, matKey, opts);
    }
  };

  // Mur le long de Z (centré en x), avec ouvertures de portes / fenêtres
TacticalMap.prototype._addWallZ = function (x, zCenter, length, height, thickness, matKey, openings = [], opts = {}) {
    const baseY = opts.baseY || 0;
    const z0 = zCenter - length / 2;
    const z1 = zCenter + length / 2;
    const ops = [...openings].sort((a, b) => a.at - b.at);
    let cursor = z0;
    for (const op of ops) {
      const a = Math.max(z0, op.at - op.width / 2);
      const b = Math.min(z1, op.at + op.width / 2);
      if (a > cursor + 0.04) {
        this._addBox(x, baseY, (cursor + a) / 2, thickness, height, a - cursor, matKey, opts);
      }
      const bottom = op.bottom ?? 0;
      const top = op.top ?? height;
      if (bottom > 0.04) {
        this._addBox(x, baseY, op.at, thickness, bottom, b - a, matKey, opts);
        if (bottom > 0.3) {
          this._addBox(x, baseY + bottom - 0.07, op.at, thickness + 0.18, 0.1, b - a + 0.26, 'trim', { collide: false, shootable: false, radar: false, castShadow: false });
          this._addWindowGlass(x, baseY + bottom, (a + b) / 2, 0.05, top - bottom, b - a);
        }
      }
      if (top < height - 0.04) {
        this._addBox(x, baseY + top, op.at, thickness, height - top, b - a, matKey, opts);
      }
      if (op.locked) {
        this._addLockedDoor(x, a, b - a, top, false, { baseY });
      } else if (bottom <= 0.04 && top <= 2.7 && b - a >= 1.2 && b - a <= 2.8 && opts.door !== false) {
        this._addDoorPanel(x, a, b - a, top, false, { baseY });
      }
      cursor = b;
    }
    if (cursor < z1 - 0.04) {
      this._addBox(x, baseY, (cursor + z1) / 2, thickness, height, z1 - cursor, matKey, opts);
    }
  };

  // Dalle / plafond / toit rectangulaire percé d'une trémie (escalier).
  // hole = { minX, maxX, minZ, maxZ } ; sans trou valide, pose une boîte pleine.
  TacticalMap.prototype._addBoxHole = function (cx, cz, w, d, y, h, matKey, hole, opts = {}) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    if (!hole) return this._addBox(cx, y, cz, w, h, d, matKey, opts);
    const hx0 = Math.max(x0, hole.minX);
    const hx1 = Math.min(x1, hole.maxX);
    const hz0 = Math.max(z0, hole.minZ);
    const hz1 = Math.min(z1, hole.maxZ);
    if (hx0 <= x0 + 0.02 || hx1 >= x1 - 0.02 || hz0 <= z0 + 0.02 || hz1 >= z1 - 0.02) {
      return this._addBox(cx, y, cz, w, h, d, matKey, opts);
    }
    if (hx0 > x0 + 0.02) this._addBox((x0 + hx0) / 2, y, cz, hx0 - x0, h, d, matKey, opts);
    if (hx1 < x1 - 0.02) this._addBox((hx1 + x1) / 2, y, cz, x1 - hx1, h, d, matKey, opts);
    if (hz0 > z0 + 0.02) this._addBox((hx0 + hx1) / 2, y, (z0 + hz0) / 2, hx1 - hx0, h, hz0 - z0, matKey, opts);
    if (hz1 < z1 - 0.02) this._addBox((hx0 + hx1) / 2, y, (hz1 + z1) / 2, hx1 - hx0, h, z1 - hz1, matKey, opts);
    return null;
  };

  // Coque de bâtiment : 4 murs avec ouvertures + dalle intérieure + toit + acrotère
TacticalMap.prototype._roomShell = function (cx, cz, w, d, h, matKey, openings = {}, opts = {}) {
    const t = opts.thickness ?? 0.35;
    const baseY = opts.baseY || 0;
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const wallOpts = { tag: opts.tag || 'wall', baseY };
    this._addWallX(z0, cx, w, h, t, matKey, openings.s || [], wallOpts);
    this._addWallX(z1, cx, w, h, t, matKey, openings.n || [], wallOpts);
    this._addWallZ(x0, cz, d, h, t, matKey, openings.w || [], wallOpts);
    this._addWallZ(x1, cz, d, h, t, matKey, openings.e || [], wallOpts);

    // Dalle de sol intérieure + plafond clair
    if (opts.floor !== false) {
      this._addBox(cx, baseY + 0.03, cz, w - t, 0.05, d - t, 'floorInterior', { collide: false, castShadow: false, radar: false });
    }
    if (opts.ceiling !== false) {
      const ceilOpts = { collide: false, shootable: false, radar: false, castShadow: false };
      if (opts.ceilingHole) {
        this._addBoxHole(cx, cz, w - t, d - t, baseY + h - 0.07, 0.06, 'ceiling', opts.ceilingHole, ceilOpts);
      } else {
        this._addBox(cx, baseY + h - 0.07, cz, w - t, 0.06, d - t, 'ceiling', ceilOpts);
      }
    }

    // Bandes décoratives de façade (corniche + plinthe)
    const vis = { collide: false, shootable: false, radar: false, castShadow: false };
    const fw = 0.12;
    const fo = 0.09;
    this._addBox(cx, baseY + h - 0.3, z0 - fo, w + 0.3, 0.3, fw, 'trim', vis);
    this._addBox(cx, baseY + h - 0.3, z1 + fo, w + 0.3, 0.3, fw, 'trim', vis);
    this._addBox(x0 - fo, baseY + h - 0.3, cz, fw, 0.3, d + 0.3, 'trim', vis);
    this._addBox(x1 + fo, baseY + h - 0.3, cz, fw, 0.3, d + 0.3, 'trim', vis);
    this._addBox(cx, baseY, z0 - fo * 0.7, w + 0.26, 0.35, 0.1, 'roof', vis);
    this._addBox(cx, baseY, z1 + fo * 0.7, w + 0.26, 0.35, 0.1, 'roof', vis);
    this._addBox(x0 - fo * 0.7, baseY, cz, 0.1, 0.35, d + 0.26, 'roof', vis);
    this._addBox(x1 + fo * 0.7, baseY, cz, 0.1, 0.35, d + 0.26, 'roof', vis);

    // Toit + acrotère
    if (opts.roof !== false) {
      const roofMat = opts.roofMat || 'roof';
      if (opts.roofHole) {
        this._addBoxHole(cx, cz, w + 0.5, d + 0.5, baseY + h, 0.3, roofMat, opts.roofHole, { tag: 'roof' });
      } else {
        this._addBox(cx, baseY + h, cz, w + 0.5, 0.3, d + 0.5, roofMat, { tag: 'roof' });
      }
      const py = baseY + h + 0.3;
      const ph = 0.42;
      const pt = 0.3;
      const oh = 0.25;
      this._addBox(cx, py, z0 - oh + pt / 2, w + 0.5, ph, pt, roofMat, { radar: false });
      this._addBox(cx, py, z1 + oh - pt / 2, w + 0.5, ph, pt, roofMat, { radar: false });
      this._addBox(x0 - oh + pt / 2, py, cz, pt, ph, d + 0.5, roofMat, { radar: false });
      this._addBox(x1 + oh - pt / 2, py, cz, pt, ph, d + 0.5, roofMat, { radar: false });
    }
    // Coque extérieure Quaternius (le volume intérieur/visite reste inchangé)
    if (!opts.noKitShell) {
      this._addEnvBuildingShell?.(cx, cz, w, d, baseY + h + 0.3, openings, { ...opts, baseY, matKey });
    }
    // Mobilier Quaternius à l'intérieur (hors arènes pour ne pas gêner les couloirs)
    if (opts.noFurnish !== true) {
      this._envFurnishRoom?.(cx, cz, w, d, baseY, openings, opts);
    }
    return { x0, x1, z0, z1 };
  };

  // Échelle murale grimpable automatiquement : marcher vers elle suffit (aucun bouton).
  // (x, z) : point sur l'axe du mur ; (nx, nz) : normale extérieure ; roofY : dessus du toit praticable (h + 0.3).
  TacticalMap.prototype._addLadder = function (x, z, nx, nz, roofY, opts = {}) {
    const width = opts.width ?? 0.78;
    const rail = 0.06;
    const wallHalf = 0.175; // demi-épaisseur standard des murs de _roomShell
    const standoff = opts.standoff ?? 0.55; // distance mur / joueur pendant la montée
    const visOff = wallHalf + (opts.visGap ?? 0.42); // plan visuel de l'échelle contre la façade
    const baseY = opts.baseY ?? 0;
    // Acrotère de 0,42 m sur les bâtiments visitables (_roomShell) : l'échelle
    // doit monter jusqu'au-dessus pour basculer sur le toit. Les bâtiments GLB
    // non visitables n'ont pas cet acrotère : les rails s'arrêtent au niveau
    // du toit et se terminent par un retour à angle droit vers le toit.
    const roofClear = opts.parapet === false ? 0 : 0.42;
    const railTop = roofY + roofClear + 0.05;
    const topY = railTop;

    const vx = x + nx * visOff;
    const vz = z + nz * visOff;
    const alongX = Math.abs(nx) < 0.5; // mur orienté en Z → barreaux le long de X

    // Rails verticaux + barreaux + retours à angle droit : purement visuels
    // (aucune collision, les balles passent)
    const vis = { collide: false, shootable: false, radar: false };
    const topArmLen = opts.topArmLen ?? (opts.parapet === false ? 0.58 : 0.85);
    for (const side of [-1, 1]) {
      const ox = alongX ? (side * width) / 2 : 0;
      const oz = alongX ? 0 : (side * width) / 2;
      this._addBox(vx + ox, baseY, vz + oz, rail, railTop - baseY, rail, 'metalDark', vis);
      // Retour horizontal de 90° vers l'intérieur du toit (crochet d'échelle)
      const ax = vx + ox - nx * (topArmLen / 2);
      const az = vz + oz - nz * (topArmLen / 2);
      this._addBox(ax, railTop - rail, az,
        alongX ? rail : topArmLen, rail, alongX ? topArmLen : rail, 'metalDark', vis);
    }
    for (let y = baseY + 0.26; y < railTop - 0.1; y += 0.34) {
      this._addBox(vx, y, vz, alongX ? width : rail, 0.05, alongX ? rail : width, 'metal', vis);
    }

    // Zone de détection (centre du joueur) devant le mur
    const halfW = width / 2 + 0.3;
    const near = 0.25;
    const far = 1.05;
    let minX, maxX, minZ, maxZ;
    if (alongX) {
      minX = x - halfW;
      maxX = x + halfW;
      minZ = nz > 0 ? z + wallHalf + near : z - wallHalf - far;
      maxZ = nz > 0 ? z + wallHalf + far : z - wallHalf - near;
    } else {
      minZ = z - halfW;
      maxZ = z + halfW;
      minX = nx > 0 ? x + wallHalf + near : x - wallHalf - far;
      maxX = nx > 0 ? x + wallHalf + far : x - wallHalf - near;
    }

    const exitX = x - nx * 1.0;
    const exitZ = z - nz * 1.0;
    // Emprise du toit desservi (pour que les bots sachent s'ils sont sur ce toit)
    let rb = null;
    let rbArea = Infinity;
    for (const c of this.colliders) {
      if (exitX < c.minX || exitX > c.maxX || exitZ < c.minZ || exitZ > c.maxZ) continue;
      if (Math.abs(c.maxY - roofY) > 0.35) continue;
      const area = (c.maxX - c.minX) * (c.maxZ - c.minZ);
      if (area < 4 || area >= rbArea) continue;
      rb = c;
      rbArea = area;
    }
    this.ladders.push({
      x: x + nx * (wallHalf + standoff),
      z: z + nz * (wallHalf + standoff),
      minX, maxX, minZ, maxZ,
      minY: (opts.baseY ?? 0) - 0.8,
      maxY: topY + 0.6,
      baseY,
      roofY,
      topY,
      inX: -nx, // direction vers le mur (pour grimper)
      inZ: -nz,
      // Point d'atterrissage : sur le toit, à l'intérieur de l'acrotère
      exitX,
      exitZ,
      exitY: roofY + 0.05,
      roofMinX: rb ? rb.minX : exitX - 3,
      roofMaxX: rb ? rb.maxX : exitX + 3,
      roofMinZ: rb ? rb.minZ : exitZ - 3,
      roofMaxZ: rb ? rb.maxZ : exitZ + 3,
    });
  };

// Échelles automatiques sur les grands bâtiments non visitables (modèles GLB
// tagués building/shop/house/factory/tower, hauteur >= 8 m) : choisit une
// façade dégagée parmi les quatre côtés et plusieurs positions le long du mur.
TacticalMap.prototype._addAutoLadders = function () {
  const targets = this._autoLadderTargets;
  if (!targets || !targets.length || this.arena) return 0;
  const WH = 0.175;
  const colliders = this.colliders;
  const hits = (minX, maxX, minY, maxY, minZ, maxZ, ignore) => {
    for (const c of colliders) {
      if (c === ignore) continue;
      if (c.maxX <= minX || c.minX >= maxX || c.maxZ <= minZ || c.minZ >= maxZ
        || c.maxY <= minY || c.minY >= maxY) continue;
      return true;
    }
    return false;
  };
  const sides = [
    { nx: 1, nz: 0 },
    { nx: -1, nz: 0 },
    { nx: 0, nz: 1 },
    { nx: 0, nz: -1 },
  ];
  // Les tout derniers pourcents correspondent souvent aux toits/pignons en
  // retrait : on sonde le mur praticable jusqu'à ~86 % de la hauteur.
  const probeFracs = [0.15, 0.3, 0.45, 0.6, 0.75, 0.86];
  const ray = new THREE.Raycaster();
  const probeDir = new THREE.Vector3();
  const probeOrigin = new THREE.Vector3();
  let added = 0;
  for (const c of targets) {
    const h = c.maxY - c.minY;
    const spanX = c.maxX - c.minX;
    const spanZ = c.maxZ - c.minZ;
    if (h < 8.0 || spanX < 3.2 || spanZ < 3.2) continue;
    const cx = (c.minX + c.maxX) / 2;
    const cz = (c.minZ + c.maxZ) / 2;
    const meshes = [];
    const wrapper = c._propWrapper;
    if (wrapper) {
      wrapper.updateMatrixWorld(true);
      wrapper.traverse((o) => { if (o.isMesh && o.geometry) meshes.push(o); });
    }
    let best = null;
    for (const side of sides) {
      const alongIsX = side.nz !== 0;
      const along = alongIsX ? spanX : spanZ;
      if (along < 2.8) continue;
      if (alongIsX && spanZ < 2.5) continue;
      if (!alongIsX && spanX < 2.5) continue;
      const faceX = side.nx > 0 ? c.maxX : side.nx < 0 ? c.minX : cx;
      const faceZ = side.nz > 0 ? c.maxZ : side.nz < 0 ? c.minZ : cz;
      const spread = Math.min(Math.max(0, along / 2 - 1.25), along * 0.28);
      const offsets = spread > 0.55 ? [0, -spread, spread] : [0];
      for (const off of offsets) {
        const alongPos = (alongIsX ? cx : cz) + off;
        const wallX = alongIsX ? alongPos : faceX - side.nx * WH;
        const wallZ = alongIsX ? faceZ - side.nz * WH : alongPos;
        const exitX = wallX - side.nx * 1.0;
        const exitZ = wallZ - side.nz * 1.0;
        // Le point de sortie doit tomber sur le toit du bâtiment.
        if (exitX < c.minX + 0.35 || exitX > c.maxX - 0.35
          || exitZ < c.minZ + 0.35 || exitZ > c.maxZ - 0.35) continue;
        const lx = wallX + side.nx * (WH + 0.48);
        const lz = wallZ + side.nz * (WH + 0.48);
        const b = this.bounds;
        if (b && (lx < b.minX + 0.5 || lx > b.maxX - 0.5 || lz < b.minZ + 0.5 || lz > b.maxZ - 0.5)) continue;
        if (this.ladders.some((l) => Math.hypot(l.x - lx, l.z - lz) < 2.2
          && l.minY < c.maxY && l.maxY > c.minY)) continue;
        if ((this.buyStations || []).some((s) => Math.hypot(s.x - lx, s.z - lz) < 2.6)) continue;
        // Dégagement de l'approche au pied de l'échelle (1,65 m devant, 1,1 m de large)
        let ax0, ax1, az0, az1;
        if (side.nx === 1) {
          ax0 = c.maxX + 0.06; ax1 = c.maxX + 1.65; az0 = wallZ - 1.1; az1 = wallZ + 1.1;
        } else if (side.nx === -1) {
          ax0 = c.minX - 1.65; ax1 = c.minX - 0.06; az0 = wallZ - 1.1; az1 = wallZ + 1.1;
        } else if (side.nz === 1) {
          az0 = c.maxZ + 0.06; az1 = c.maxZ + 1.65; ax0 = wallX - 1.1; ax1 = wallX + 1.1;
        } else {
          az0 = c.minZ - 1.65; az1 = c.minZ - 0.06; ax0 = wallX - 1.1; ax1 = wallX + 1.1;
        }
        if (hits(ax0, ax1, c.minY + 0.08, c.maxY + 0.65, az0, az1, c)) continue;
        if (hits(exitX - 0.45, exitX + 0.45, c.maxY + 0.08, c.maxY + 2.0,
          exitZ - 0.45, exitZ + 0.45, c)) continue;
        // Mesure l'écart entre la façade réelle du modèle et la face de son
        // collider AABB : on choisit le côté/la position où l'échelle colle le
        // mieux au mur visible (évite les échelles flottant dans le vide sur
        // les bâtiments à ailes, balcons ou gradins).
        let score = 0.9;
        if (meshes.length) {
          const faceCoord = side.nx > 0 ? c.maxX : side.nx < 0 ? c.minX
            : side.nz > 0 ? c.maxZ : c.minZ;
          const outSign = side.nx !== 0 ? side.nx : side.nz;
          let hitCount = 0;
          let maxR = 0;
          let minR = 99;
          for (const frac of probeFracs) {
            const y = c.minY + h * frac;
            if (side.nx !== 0) {
              probeOrigin.set(faceCoord + side.nx * 50, y, alongPos);
              probeDir.set(-side.nx, 0, 0);
            } else {
              probeOrigin.set(alongPos, y, faceCoord + side.nz * 50);
              probeDir.set(0, 0, -side.nz);
            }
            ray.set(probeOrigin, probeDir);
            ray.far = 60;
            const rh = ray.intersectObjects(meshes, true);
            if (!rh.length) continue;
            const p = rh[0].point;
            const coord = side.nx !== 0 ? p.x : p.z;
            const recess = Math.max(0, (faceCoord - coord) * outSign);
            hitCount++;
            if (recess > maxR) maxR = recess;
            if (recess < minR) minR = recess;
          }
          const missing = probeFracs.length - hitCount;
          if (hitCount >= 4) {
            score = maxR + Math.max(0, maxR - minR) * 0.35 + missing * 1.4;
          } else {
            score = 99;
          }
        }
        if (!best || score < best.score) {
          best = {
            score, side, wallX, wallZ, lx, lz, alongPos,
          };
        }
      }
    }
    if (best && best.score <= 1.7) {
      const exitX = best.wallX - best.side.nx * 1.0;
      const exitZ = best.wallZ - best.side.nz * 1.0;
      // Hauteur réelle du toit au point de sortie (le haut de l'AABB inclut
      // souvent un acrotère/corniche ou une superstructure : l'échelle doit
      // s'arrêter au niveau du toit et pas dépasser dans le vide).
      let roofY = c.maxY;
      if (meshes.length) {
        probeOrigin.set(exitX, c.maxY + 3, exitZ);
        probeDir.set(0, -1, 0);
        ray.set(probeOrigin, probeDir);
        ray.far = h + 8;
        const roofHits = ray.intersectObjects(meshes, true);
        if (roofHits.length) {
          const hy = roofHits[0].point.y;
          if (hy > c.minY + h * 0.45 && hy <= c.maxY + 0.05) roofY = hy;
        }
      }
      if (roofY < c.maxY - 0.02) c.maxY = roofY;
      this._addLadder(best.wallX, best.wallZ, best.side.nx, best.side.nz, roofY, {
        baseY: c.minY,
        standoff: 0.48,
        visGap: 0.06,
        parapet: false,
      });
      added++;
    }
  }
  return added;
};

TacticalMap.prototype._addSign = function (text, x, y, z, rotY, bg, fg, border, scale = 1) {
    const tex = createDecalTexture(tr(text), bg, fg, border);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4 * scale, 1.7 * scale),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    );
    // Décalé vers l'extérieur pour rester visible devant la coque Quaternius.
    mesh.position.set(x + Math.sin(rotY) * 0.56, y, z + Math.cos(rotY) * 0.56);
    mesh.rotation.y = rotY;
    mesh.userData.sign = true;
    this.group.add(mesh);
    (this.signs ||= []).push({ mesh, text, bg, fg, border });
    return mesh;
  };

  // Régénère les panneaux des bâtiments dans la langue courante (appelé au
  // changement de langue). Les panneaux ne sont pas fusionnés par le bake.
TacticalMap.prototype.refreshSigns = function () {
    if (!this.signs) return;
    for (const s of this.signs) {
      const old = s.mesh.material?.map;
      const tex = createDecalTexture(tr(s.text), s.bg, s.fg, s.border);
      s.mesh.material.map = tex;
      s.mesh.material.needsUpdate = true;
      old?.dispose?.();
    }
  };

TacticalMap.prototype._addCeilingLamp = function (x, z, y) {
    this._addBox(x, y, z, 0.55, 0.08, 0.55, 'lampGlow', { collide: false, shootable: false, radar: false, castShadow: false });
  };
