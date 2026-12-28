// Bâtiments civiques visitables à étage : caserne, commissariat, banque.
// Chacun possède un escalier praticable (rampe + marches visuelles), des portes
// battantes automatiques et des panneaux traduits.
import { TacticalMap } from '../TacticalMap.js';
import { door, win, lockedDoor } from '../openings.js';

// Escalier droit praticable : rampe de collision + marches décoratives +
// parois latérales pleine hauteur (collision) pour rester canaliser sur la
// volée. h0 = hauteur au bord z0, h1 = hauteur au bord z1 (montée ou descente).
TacticalMap.prototype._addStairs = function (x0, x1, z0, z1, h0, h1, opts = {}) {
  this._addRamp(x0, x1, z0, z1, 'z', h0, h1, 'floorInterior');
  const steps = opts.steps || 14;
  const depth = (z1 - z0) / steps;
  const vis = { collide: false, shootable: false, radar: false, castShadow: false };
  for (let i = 0; i < steps; i++) {
    const z = z0 + depth * (i + 0.5);
    const top = h0 + ((h1 - h0) * (i + 1)) / steps;
    this._addBox((x0 + x1) / 2, top - 0.12, z, x1 - x0, 0.12, depth + 0.02, 'floorInterior', vis);
  }
  if (opts.walls !== false) {
    const wallTh = opts.wallTh || 0.14;
    const wallMat = opts.wallMat || 'wallPlaster';
    const minY = opts.minWallY ?? Math.min(h0, h1) - 0.02;
    const maxY = opts.maxWallY ?? Math.max(h0, h1) + 0.02;
    for (const sx of [x0 - wallTh / 2, x1 + wallTh / 2]) {
      this._addBox(sx, minY, (z0 + z1) / 2, wallTh, Math.max(0.2, maxY - minY), z1 - z0, wallMat, {
        tag: 'wall', radar: false,
      });
    }
  }
};

// Cloisons intérieures et pièces d'un étage : blocs de pièces à l'ouest,
// couloir/salle ouvert à l'est vers l'escalier et les portes extérieures.
// Chaque pièce a une porte battante automatique vers le couloir.
TacticalMap.prototype._addInteriorRooms = function (cx, cz, w, d, baseY, fh, matKey, opts = {}) {
  const t = 0.35;
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  const roomBlockW = Math.min(9.0, Math.max(6.2, w * 0.28));
  const roomWallX = x0 + roomBlockW;
  // Trois pièces par étage : les cloisons transversales tombent aux tiers et
  // ne bouchent jamais les fenêtres latérales centrées au milieu du mur ouest.
  const nRooms = 3;
  const innerZ0 = z0 + t / 2;
  const innerZ1 = z1 - t / 2;
  const wallTh = 0.2;
  const partTh = 0.18;
  const bounds = [innerZ0];
  for (let i = 1; i < nRooms; i++) bounds.push(innerZ0 + ((innerZ1 - innerZ0) * i) / nRooms);
  bounds.push(innerZ1);
  // Cloisons transversales entre pièces (de l'ouest jusqu'au mur des pièces)
  for (let i = 1; i < nRooms; i++) {
    this._addWallX(bounds[i], (x0 + roomWallX) / 2, roomWallX - x0, fh, partTh, matKey, [], {
      baseY, tag: 'partition', radar: false, door: false,
    });
  }
  // Mur des pièces le long de Z, percé d'une porte par pièce
  const doors = [];
  const rooms = [];
  for (let i = 0; i < nRooms; i++) {
    const za = bounds[i];
    const zb = bounds[i + 1];
    const mid = (za + zb) / 2;
    doors.push(door(mid, 1.4));
    rooms.push({
      x0: x0 + t / 2, x1: roomWallX - wallTh / 2,
      z0: za, z1: zb, doorX: roomWallX, doorZ: mid, baseY,
    });
  }
  this._addWallZ(roomWallX, cz, innerZ1 - innerZ0, fh, wallTh, matKey, doors, {
    baseY, tag: 'partition', radar: false,
  });
  // Éclairages de plafond au centre de chaque pièce
  for (const r of rooms) {
    this._addCeilingLamp((r.x0 + r.x1) / 2, r.doorZ, baseY + fh - 0.25);
  }
  // Zones tenues libres pour le mobilier généré : couloir, bande le long des
  // cloisons (les modèles de meubles débordent parfois de leur boîte) et
  // abords des portes.
  const keepClear = [
    { minX: roomWallX - 0.55, maxX: x1, minZ: z0, maxZ: z1 },
  ];
  for (let i = 1; i < nRooms; i++) {
    keepClear.push({
      minX: x0, maxX: roomWallX,
      minZ: bounds[i] - 0.35, maxZ: bounds[i] + 0.35,
    });
  }
  for (const r of rooms) {
    keepClear.push({
      minX: roomWallX - 1.55, maxX: roomWallX,
      minZ: r.doorZ - 0.95, maxZ: r.doorZ + 0.95,
    });
  }
  return { roomWallX, rooms, keepClear };
};

// Bâtiment visitable à plusieurs étages (RDC + étages + toit) :
// - escalier à volées alternées (deux colonnes, paliers nord/sud) praticable
//   par rampes de collision, dalles/plafond/toit percés de trémies ;
// - la dernière volée mène directement au toit (accès toit intérieur), en plus
//   de l'échelle extérieure posée par l'appelant ;
// - chaque étage possède des pièces cloisonnées avec portes vers le couloir ;
// - une seule coque Quaternius pour toute la hauteur.
TacticalMap.prototype._buildTwoStory = function (cx, cz, w, d, matKey, groundOpenings, upperOpenings, opts = {}) {
  const fh = opts.floorHeight || 4.2;
  const slabT = 0.25;
  const storyRise = fh + slabT;
  const levels = Math.max(2, opts.levels || 3);
  const t = 0.35;
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  // Deux colonnes d'escalier le long du mur est
  const wallTh = 0.14;
  const cols = [
    { x0: x1 - 4.9, x1: x1 - 3.1 },
    { x0: x1 - 2.9, x1: x1 - 1.1 },
  ];
  // Décalage éventuel de la cage d'escalier le long de Z (pour dégager une
  // grande porte latérale est, ex. entrepôt B de Sable II).
  const stairCz = cz + (opts.stairOffsetZ || 0);
  const sz0 = stairCz - 4.8;
  const sz1 = stairCz + 4.8;
  const holeFor = (col) => ({
    minX: col.x0 - wallTh, maxX: col.x1 + wallTh,
    minZ: sz0, maxZ: sz1,
  });
  const roofTop = (levels - 1) * storyRise + fh + 0.3;
  const roofCol = cols[(levels - 1) % 2];
  const roofHole = holeFor(roofCol);
  const baseOpts = { tag: opts.tag, noKitShell: true, noFurnish: true };
  const openForFloor = (k) => {
    if (k === 0) return groundOpenings || {};
    if (Array.isArray(upperOpenings)) return upperOpenings[k - 1] || {};
    return upperOpenings || {};
  };

  // Rez-de-chaussée
  this._roomShell(cx, cz, w, d, fh, matKey, openForFloor(0), {
    ...baseOpts, roof: false, ceiling: false, floor: true,
  });

  // Étages supérieurs (+ toit et trémie sur le dernier)
  for (let k = 1; k < levels; k++) {
    const isTop = k === levels - 1;
    const shellOpts = {
      ...baseOpts, baseY: k * storyRise, roof: isTop, floor: false, ceiling: true,
    };
    if (isTop) {
      shellOpts.roofHole = roofHole;
      shellOpts.ceilingHole = roofHole;
    }
    this._roomShell(cx, cz, w, d, fh, matKey, openForFloor(k), shellOpts);
  }

  // Dalles d'étage (0.25 m) percées au-dessus de la volée qui arrive
  for (let k = 1; k < levels; k++) {
    const arrCol = cols[(k - 1) % 2];
    this._addBoxHole(cx, cz, w, d, k * storyRise - slabT, slabT, 'floorInterior', holeFor(arrCol), {
      tag: 'floor', radar: false,
    });
  }

  // Volées d'escalier : une par niveau + la volée finale vers le toit
  for (let i = 0; i < levels; i++) {
    const col = cols[i % 2];
    const bottomY = i * storyRise;
    const topY = i === levels - 1 ? roofTop : (i + 1) * storyRise;
    const even = i % 2 === 0;
    const hMin = even ? bottomY : topY;
    const hMax = even ? topY : bottomY;
    const isRoof = i === levels - 1;
    this._addStairs(col.x0, col.x1, sz0, sz1, hMin, hMax, {
      wallMat: matKey,
      minWallY: bottomY - 0.02,
      maxWallY: topY + (isRoof ? 1.05 : 0.02),
    });
    if (isRoof) {
      // Garde-corps du bord de trémie opposé à la sortie sur le toit
      const railZ = even ? sz0 - wallTh / 2 : sz1 + wallTh / 2;
      this._addBox((col.x0 + col.x1) / 2, roofTop, railZ, (col.x1 - col.x0) + wallTh * 2, 1.05, wallTh, matKey, {
        tag: 'wall', radar: false,
      });
    }
  }

  // Pièces intérieures, mobilier Quaternius et éclairage de chaque étage
  const roomsByFloor = [];
  for (let k = 0; k < levels; k++) {
    const baseY = k * storyRise;
    const layout = this._addInteriorRooms(cx, cz, w, d, baseY, fh, matKey, { tag: opts.tag });
    roomsByFloor.push(layout);
    const keepClear = [...(opts.keepClear || []), ...layout.keepClear];
    this._envFurnishRoom?.(cx, cz, w, d, baseY, openForFloor(k), { ...opts, keepClear });
    if (k >= 2) {
      // Éclairage du couloir aux étages supérieurs (pièces déjà éclairées)
      const lampX = Math.min(cx + 2, x1 - 7.5);
      const lampX2 = Math.min(cx - 6, x1 - 9.5);
      this._addCeilingLamp(lampX, cz, baseY + fh - 0.25);
      this._addCeilingLamp(lampX2, cz, baseY + fh - 0.25);
    }
  }

  // Une seule coque Quaternius pour tout le bâtiment à étages (hauteur totale)
  const openingsByFloor = [];
  for (let k = 0; k < levels; k++) {
    openingsByFloor.push({ openings: openForFloor(k), baseY: k * storyRise });
  }
  this._addEnvBuildingShell?.(cx, cz, w, d, roofTop, groundOpenings, {
    ...opts, baseY: 0, twoStory: true, levels, roofHole, openingsByFloor,
  });

  return {
    x0, x1, z0, z1, fh, t,
    slabTop: storyRise,
    storyRise,
    levels,
    slabTops: Array.from({ length: levels }, (_, k) => k * storyRise),
    roofY: roofTop,
    roomsByFloor,
    stairwell: { a: cols[0], b: cols[1], z0: sz0, z1: sz1, wallTh },
  };
};

TacticalMap.prototype._buildCivicZone = function () {
  // ===== CASERNE (Dunes Nord, ouest) : x[-133,-107], z[238,254] =====
  {
    const cx = -120, cz = 246, w = 26, d = 16;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallSandstone', {
      s: [door(cx, 2.2), win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8), lockedDoor(cx, 1.6)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'barracks' });
    // Rez-de-chaussée : râteliers (pièces ouest), bancs et caisses (couloir)
    this._addBox(cx - 10.5, 0, cz - 5, 0.9, 1.9, 4.0, 'metal', { radar: false });
    this._addBox(cx - 10.5, 0, cz + 5.5, 0.9, 1.9, 3.0, 'metal', { radar: false });
    this._addBox(cx - 3, 0, cz - 5.5, 3.0, 0.5, 0.8, 'woodDark', { radar: false });
    this._addBox(cx - 3, 0, cz + 5.5, 3.0, 0.5, 0.8, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 3, cz + 1, 1.1, 1.1, 1.1, 'crate');
    this._addBreakableCrate(cx - 3, cz + 2.2, 1.0, 0.9, 1.0, 'crateDark');
    this._addSandbags(cx - 2, cz - 2.5, 2.4, true);
    this._addCeilingLamp(cx - 3, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage 1 : dortoir (lits superposés dans les pièces), casiers, table
    const uy = b.slabTop;
    for (const [bx, bz] of [
      [cx - 11.5, cz - 7], [cx - 8.9, cz - 7],
      [cx - 11.5, cz - 3.5], [cx - 8.9, cz - 3.5],
    ]) {
      this._addBox(bx, uy, bz, 2.0, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx, uy + 1.0, bz, 2.0, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx - 0.9, uy, bz, 0.12, 1.5, 1.0, 'metalDark', { radar: false });
      this._addBox(bx + 0.9, uy, bz, 0.12, 1.5, 1.0, 'metalDark', { radar: false });
    }
    this._addBox(cx - 9.3, uy, cz + 6.8, 5.2, 1.8, 0.8, 'metal', { radar: false });
    this._addBox(cx - 2, uy, cz + 1, 3.0, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 2, cz - 3, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 11.5, cz, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 3, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    // Échelle extérieure (mur est) → toit (l'escalier mène aussi au toit)
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('CASERNE', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(60,70,40,0.94)', '#eef3d8', '#c3d94e', 0.8);
  }

  // ===== COMMISSARIAT (Dunes Nord, est) : x[128,152], z[238,254] =====
  {
    const cx = 140, cz = 246, w = 24, d = 16;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallPlaster', {
      s: [door(cx, 2.2), win(cx - 7, 1.8), win(cx + 7, 1.8)],
      n: [win(cx - 7, 1.8), win(cx + 7, 1.8), lockedDoor(cx, 1.6)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      n: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'police' });
    // Rez-de-chaussée : comptoirs dans les pièces ouest, bancs de cellule
    this._addBox(cx - 9.5, 0, cz - 4.5, 4.0, 1.05, 1.0, 'woodDark', { radar: false });
    this._addBox(cx - 9.5, 0, cz + 4.5, 4.0, 1.05, 1.0, 'woodDark', { radar: false });
    // Cellules / bureau (pièces ouest) : bancs métalliques
    this._addBox(cx - 10.5, 0, cz - 5.5, 1.4, 0.5, 2.0, 'metal', { radar: false });
    this._addBox(cx - 10.5, 0, cz + 5.5, 1.4, 0.5, 2.0, 'metal', { radar: false });
    this._addBreakableCrate(cx - 2, cz + 2, 1.0, 1.0, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 2, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage 1 : un bureau par pièce, casiers, table de briefing
    const uy = b.slabTop;
    for (const [dx, dz] of [
      [cx - 9, cz - 5.2], [cx - 9, cz - 0.8], [cx - 9, cz + 4.2],
    ]) {
      this._addBox(dx, uy, dz, 2.4, 0.8, 1.1, 'woodDark', { radar: false });
      this._addBox(dx, uy, dz + 0.8, 0.9, 0.5, 0.9, 'crateDark', { radar: false });
    }
    this._addBox(cx - 9.5, uy, cz + 5.8, 4.0, 1.9, 0.8, 'metal', { radar: false });
    this._addBox(cx - 3, uy, cz + 1, 3.0, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 3, cz - 2.5, 1.0, 1.0, 1.0, 'crate', uy);
    this._addBreakableCrate(cx - 9, cz, 1.0, 1.0, 1.0, 'crateDark', b.slabTops[2]);
    this._addCeilingLamp(cx - 2, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('COMMISSARIAT', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(20,45,80,0.94)', '#e6f4ff', '#5ca9e6', 0.8);
  }

  // ===== BANQUE (Dunes Nord, centre-ouest) : x[-31,-9], z[241,255] =====
  {
    const cx = -20, cz = 248, w = 22, d = 14;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallAccent', {
      s: [door(cx, 2.4), win(cx - 7, 1.8), win(cx + 7, 1.8)],
      n: [win(cx - 7, 1.8), win(cx + 7, 1.8), lockedDoor(cx, 1.6)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      n: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'bank' });
    // Rez-de-chaussée : guichets (pièces ouest), coffre-fort blindé (hall)
    this._addBox(cx - 8.35, 0, cz - 4.5, 3.8, 1.1, 1.0, 'woodDark', { radar: false });
    this._addBox(cx - 8.35, 0, cz + 4.5, 3.8, 1.1, 1.0, 'woodDark', { radar: false });
    this._addBox(cx + 3.2, 0, cz - 4.5, 3.0, 2.4, 2.4, 'metal', { radar: false });
    this._addBox(cx + 3.2, 0, cz + 4.5, 3.0, 2.4, 2.4, 'metal', { radar: false });
    this._addBreakableCrate(cx - 9, cz - 1.5, 1.0, 1.0, 1.0, 'crateDark');
    this._addBreakableCrate(cx - 6.5, cz - 1.5, 1.0, 1.0, 1.0, 'crateDark');
    this._addBreakableCrate(cx - 8, cz + 4, 1.0, 1.0, 1.0, 'crate', b.slabTops[2]);
    this._addCeilingLamp(cx - 2, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage 1 : salle des coffres (pièces 1/2), bureaux (pièce 3)
    const uy = b.slabTop;
    for (let i = 0; i < 4; i++) {
      const bz = i < 2 ? cz - 5.7 + i * 1.7 : cz - 1 + (i - 2) * 1.7;
      this._addBox(cx - 9.5, uy, bz, 1.6, 1.6, 1.4, 'metal', { radar: false });
    }
    this._addBox(cx - 8.5, uy, cz + 5.6, 4.0, 1.0, 0.9, 'woodDark', { radar: false });
    this._addBox(cx - 3, uy, cz + 1, 3.0, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 3, cz - 2.5, 1.0, 1.0, 1.0, 'crate', uy);
    this._addCeilingLamp(cx - 2, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('BANQUE', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(70,55,20,0.94)', '#fff2d6', '#e5a93c', 0.8);
  }
};
