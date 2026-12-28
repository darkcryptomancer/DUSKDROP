// Bâtiments civiques visitables à étage : caserne, commissariat, banque.
// Chacun possède un escalier praticable (rampe + marches visuelles), des portes
// battantes automatiques et des panneaux traduits.
import { TacticalMap } from '../TacticalMap.js';
import { door, win } from '../openings.js';

// Escalier droit praticable : rampe de collision + marches décoratives + garde-corps
TacticalMap.prototype._addStairs = function (x0, x1, z0, z1, h0, h1) {
  this._addRamp(x0, x1, z0, z1, 'z', h0, h1, 'floorInterior');
  const steps = 14;
  const depth = (z1 - z0) / steps;
  const rise = (h1 - h0) / steps;
  const vis = { collide: false, shootable: false, radar: false, castShadow: false };
  for (let i = 0; i < steps; i++) {
    const z = z0 + depth * (i + 0.5);
    const y = h0 + rise * (i + 1) - 0.12;
    this._addBox((x0 + x1) / 2, y, z, x1 - x0, 0.12, depth + 0.02, 'floorInterior', vis);
  }
  // Garde-corps latéraux
  for (const sx of [x0 + 0.06, x1 - 0.06]) {
    this._addBox(sx, h0 + 0.9, (z0 + z1) / 2, 0.06, 0.08, z1 - z0, 'metalDark', vis);
    for (let i = 0; i <= 4; i++) {
      const z = z0 + ((z1 - z0) * i) / 4;
      const y = h0 + (rise * steps * i) / 4;
      this._addBox(sx, y, z, 0.06, 0.95, 0.06, 'metalDark', vis);
    }
  }
};

// Bâtiment à deux étages : rez-de-chaussée + dalle + étage + toit.
// L'escalier longe le mur est ; la dalle est percée au-dessus de la volée.
TacticalMap.prototype._buildTwoStory = function (cx, cz, w, d, matKey, groundOpenings, upperOpenings, opts = {}) {
  const fh = opts.floorHeight || 4.2;
  const t = 0.35;
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;
  const slabTop = fh + 0.25;

  // Rez-de-chaussée (pas de plafond ni de toit : la dalle fait office de plafond)
  this._roomShell(cx, cz, w, d, fh, matKey, groundOpenings, { roof: false, ceiling: false, floor: true, tag: opts.tag, noKitShell: true });

  // Escalier le long du mur est
  const sx0 = x1 - 4.2;
  const sx1 = x1 - 1.2;
  const sz0 = cz - 5.2;
  const sz1 = cz + 5.2;
  this._addStairs(sx0, sx1, sz0, sz1, 0, slabTop);

  // Dalle d'étage (épaisseur 0.25) percée au-dessus de l'escalier
  const holeMinX = sx0 - 0.1;
  const holeMaxX = x1 - 0.2;
  const holeMinZ = sz0 - 0.1;
  const holeMaxZ = sz1 + 0.1;
  const slabOpts = { tag: 'floor', radar: false };
  this._addBox((x0 + holeMinX) / 2, fh, cz, holeMinX - x0, 0.25, d, 'floorInterior', slabOpts);
  this._addBox((holeMaxX + x1) / 2, fh, cz, x1 - holeMaxX, 0.25, d, 'floorInterior', slabOpts);
  this._addBox((holeMinX + holeMaxX) / 2, fh, (z0 + holeMinZ) / 2, holeMaxX - holeMinX, 0.25, holeMinZ - z0, 'floorInterior', slabOpts);
  this._addBox((holeMinX + holeMaxX) / 2, fh, (holeMaxZ + z1) / 2, holeMaxX - holeMinX, 0.25, z1 - holeMaxZ, 'floorInterior', slabOpts);

  // Étage supérieur + toit
  this._roomShell(cx, cz, w, d, fh, matKey, upperOpenings, {
    baseY: slabTop, roof: true, floor: false, ceiling: true, tag: opts.tag, noKitShell: true,
  });

  const roofTop = slabTop + fh + 0.3;
  // Une seule coque Quaternius pour tout le bâtiment à étage (hauteur totale)
  this._addEnvBuildingShell?.(cx, cz, w, d, roofTop, groundOpenings, { ...opts, baseY: 0, twoStory: true });

  return { x0, x1, z0, z1, fh, slabTop, roofY: roofTop, t };
};

TacticalMap.prototype._buildCivicZone = function () {
  // ===== CASERNE (Dunes Nord, ouest) : x[-133,-107], z[238,254] =====
  {
    const cx = -120, cz = 246, w = 26, d = 16;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallSandstone', {
      s: [door(cx, 2.2), win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      n: [win(cx - 8, 1.8), win(cx + 8, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'barracks' });
    // Rez-de-chaussée : râteliers, bancs, caisses
    this._addBox(cx - 10.5, 0, cz - 2, 0.9, 1.9, 6.0, 'metal', { radar: false });
    this._addBox(cx - 10.5, 0, cz + 4, 0.9, 1.9, 3.0, 'metal', { radar: false });
    this._addBox(cx - 4, 0, cz - 5.5, 3.0, 0.5, 0.8, 'woodDark', { radar: false });
    this._addBox(cx - 4, 0, cz + 5.5, 3.0, 0.5, 0.8, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 6, cz + 2, 1.1, 1.1, 1.1, 'crate');
    this._addBreakableCrate(cx - 6, cz + 3.2, 1.0, 0.9, 1.0, 'crateDark');
    this._addSandbags(cx - 2, cz - 2.5, 2.4, true);
    this._addCeilingLamp(cx - 6, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage : lits superposés, casiers, table de briefing
    const uy = b.slabTop;
    for (let i = 0; i < 4; i++) {
      const bx = cx - 10 + i * 3.2;
      this._addBox(bx, uy, cz - 6.2, 2.0, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx, uy + 1.0, cz - 6.2, 2.0, 0.45, 1.0, 'woodDark', { radar: false });
      this._addBox(bx - 0.9, uy, cz - 6.2, 0.12, 1.5, 1.0, 'metalDark', { radar: false });
      this._addBox(bx + 0.9, uy, cz - 6.2, 0.12, 1.5, 1.0, 'metalDark', { radar: false });
    }
    this._addBox(cx - 8, uy, cz + 5.6, 6.0, 1.8, 0.8, 'metal', { radar: false });
    this._addBox(cx - 2, uy, cz + 1, 3.0, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 1, cz - 3, 1.0, 1.0, 1.0, 'crate', uy);
    this._addCeilingLamp(cx - 6, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    // Échelle extérieure (mur est) → toit
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('CASERNE', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(60,70,40,0.94)', '#eef3d8', '#c3d94e', 0.8);
  }

  // ===== COMMISSARIAT (Dunes Nord, est) : x[128,152], z[238,254] =====
  {
    const cx = 140, cz = 246, w = 24, d = 16;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallPlaster', {
      s: [door(cx, 2.2), win(cx - 7, 1.8), win(cx + 7, 1.8)],
      n: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      n: [win(cx - 7, 1.8), win(cx + 7, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'police' });
    // Rez-de-chaussée : comptoir d'accueil, cellules avec barreaux
    this._addBox(cx - 6, 0, cz - 4.5, 5.0, 1.05, 1.0, 'woodDark', { radar: false });
    this._addBox(cx - 6, 0, cz + 4.5, 5.0, 1.05, 1.0, 'woodDark', { radar: false });
    // Cellules (mur ouest)
    this._addWallZ(cx - 7, cz, 12, 3.2, 0.18, 'metalDark', [door(cz, 1.4)], { tag: 'bars', radar: false });
    for (let i = -5; i <= 5; i += 0.55) {
      // Laisse l'embrasure de la porte (largeur 1,4 m) libre de barreaux
      // visuels : on ne traverse plus une grille en passant la porte.
      if (Math.abs(i) < 0.75) continue;
      this._addBox(cx - 7, 0, cz + i, 0.07, 3.0, 0.07, 'metalDark', { collide: false, shootable: false, radar: false });
    }
    this._addBox(cx - 10.5, 0, cz - 3, 1.4, 0.5, 2.0, 'metal', { radar: false });
    this._addBox(cx - 10.5, 0, cz + 3, 1.4, 0.5, 2.0, 'metal', { radar: false });
    this._addBreakableCrate(cx - 2, cz + 2, 1.0, 1.0, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 4, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage : bureaux, casiers, salle de briefing
    const uy = b.slabTop;
    for (let i = 0; i < 3; i++) {
      const bx = cx - 9 + i * 4.2;
      this._addBox(bx, uy, cz - 5.5, 2.4, 0.8, 1.1, 'woodDark', { radar: false });
      this._addBox(bx, uy, cz - 4.6, 0.9, 0.5, 0.9, 'crateDark', { radar: false });
    }
    this._addBox(cx - 9, uy, cz + 5.8, 5.0, 1.9, 0.8, 'metal', { radar: false });
    this._addBox(cx - 1, uy, cz + 1, 3.2, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 2, cz - 2.5, 1.0, 1.0, 1.0, 'crate', uy);
    this._addCeilingLamp(cx - 4, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('COMMISSARIAT', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(20,45,80,0.94)', '#e6f4ff', '#5ca9e6', 0.8);
  }

  // ===== BANQUE (Dunes Nord, centre-ouest) : x[-31,-9], z[241,255] =====
  {
    const cx = -20, cz = 248, w = 22, d = 14;
    const b = this._buildTwoStory(cx, cz, w, d, 'wallAccent', {
      s: [door(cx, 2.4), win(cx - 6, 1.8), win(cx + 6, 1.8)],
      n: [win(cx - 6, 1.8), win(cx + 6, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, {
      s: [win(cx - 6, 1.8), win(cx + 6, 1.8)],
      n: [win(cx - 6, 1.8), win(cx + 6, 1.8)],
      w: [win(cz, 1.8)],
      e: [win(cz, 1.8)],
    }, { tag: 'bank' });
    // Rez-de-chaussée : guichets, coffre-fort blindé
    this._addBox(cx - 5, 0, cz - 4.5, 6.0, 1.1, 1.0, 'woodDark', { radar: false });
    this._addBox(cx - 5, 0, cz + 4.5, 6.0, 1.1, 1.0, 'woodDark', { radar: false });
    this._addBox(cx + 5, 0, cz - 4.5, 3.0, 2.4, 2.4, 'metal', { radar: false });
    this._addBox(cx + 5, 0, cz + 4.5, 3.0, 2.4, 2.4, 'metal', { radar: false });
    this._addBreakableCrate(cx - 7, cz + 1, 1.0, 1.0, 1.0, 'crateDark');
    this._addBreakableCrate(cx - 7, cz - 1, 1.0, 1.0, 1.0, 'crateDark');
    this._addCeilingLamp(cx - 4, cz, b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, b.fh - 0.25);
    // Étage : salle des coffres, bureaux
    const uy = b.slabTop;
    for (let i = 0; i < 4; i++) {
      this._addBox(cx - 9 + i * 2.4, uy, cz - 5.6, 1.6, 1.6, 1.4, 'metal', { radar: false });
    }
    this._addBox(cx - 8, uy, cz + 5.6, 5.0, 1.0, 0.9, 'woodDark', { radar: false });
    this._addBox(cx - 1, uy, cz + 1, 3.0, 0.8, 1.4, 'woodDark', { radar: false });
    this._addBreakableCrate(cx - 2, cz - 2.5, 1.0, 1.0, 1.0, 'crate', uy);
    this._addCeilingLamp(cx - 4, cz, uy + b.fh - 0.25);
    this._addCeilingLamp(cx + 2, cz, uy + b.fh - 0.25);
    this._addLadder(b.x1, cz, 1, 0, b.roofY);
    this._addSign('BANQUE', cx, 3.5, b.z0 - 0.22, Math.PI, 'rgba(70,55,20,0.94)', '#fff2d6', '#e5a93c', 0.8);
  }
};
