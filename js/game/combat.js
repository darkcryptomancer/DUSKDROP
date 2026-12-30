// Tir, grenades, dégâts, effets visuels et contexte des bots
import * as THREE from 'three';
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { $ } from '../ui/dom.js';
import { GAME_CONFIG, WEAPONS } from '../core/config.js';
import { tr } from '../core/i18n.js';
import { mat } from '../entities/weapons/helpers.js';
import { characterVoiceKind } from '../entities/bots/constants.js';
import { BotAgent } from '../entities/bots/index.js';
import { ITEM_BY_ID, WEAPON_SHOP_SKINS } from '../core/profile.js';
import { triggerWeaponSkinKillFx, triggerWeaponSkinKillSmiley, setWeaponSkinKillCount, drawRetroPacmanScene } from '../entities/weapons/weapon-skins.js';

// ---------------------------------------------------------------------------
// Loadout et skin d'arme des bots
//   - Distribution : ~72 % sans skin, ~20 % skin commun, ~8 % skin rare.
//   - En Battle Royale / Duo, les bots simulent un passage en boutique pour
//     appeler leur largage de loadout, puis ouvrent la caisse pour récupérer
//     leur arme principale (et son skin éventuel).
// ---------------------------------------------------------------------------
StrikeArenaGame.prototype._rollBotLoadoutSkin = function () {
  const roll = Math.random();
  let rarity = null;
  if (roll < 0.08) rarity = 'rare';
  else if (roll < 0.28) rarity = 'common';
  if (!rarity) return null;
  const pool = WEAPON_SHOP_SKINS.filter((s) => s.rarity === rarity);
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
};

StrikeArenaGame.prototype._setupBotLoadout = function (bot, simulateDrop = false) {
  if (!bot) return;
  const primaries = Object.values(WEAPONS).filter((w) => w.slot === 1 && w.magSize > 0);
  const w = primaries[Math.floor(Math.random() * primaries.length)] || WEAPONS.ak47;
  bot.loadoutWeaponId = w.id;
  bot.loadoutSkin = this._rollBotLoadoutSkin();
  bot.loadoutDrop = null;
  bot.loadoutDropPending = false;
  bot.loadoutCallTimer = 0;
  bot.loadoutStation = null;
  bot.loadoutSeekTimer = 0;
  bot.loadoutClaimTimer = 0;
  if (simulateDrop) {
    const isMate = this.mode === 'duo' && bot.squadId === 0;
    bot.loadoutClaimed = false;
    bot.plates = 0;
    bot.plateTimer = 0;
    // En BR/Duo, tous les bots (ennemis compris, coéquipier Duo inclus)
    // démarrent avec 0 $ en poche : ils gagnent leur argent avec les
    // éliminations. Le joueur garde son budget de départ brStartMoney.
    bot.money = 0;
    if (isMate) {
      // Loadout personnel complet du coéquipier Duo : il l'obtiendra en
      // demandant son propre largage dès qu'il aura assez d'argent. Le joueur
      // pourra aussi ouvrir sa caisse partagée pour prendre le meilleur.
      const secondaries = Object.values(WEAPONS).filter((s) => s.slot === 2 && s.magSize > 0);
      const sec = secondaries[Math.floor(Math.random() * secondaries.length)] || WEAPONS.usp;
      const perks = ['none', 'vitality', 'ammo', 'stealth'];
      bot.loadout = {
        name: bot.name,
        primary: w.id,
        secondary: sec.id,
        lethal: Math.random() < 0.5 ? 'he' : 'mine',
        tactical: 'flash',
        plates: 2 + Math.floor(Math.random() * 2), // 2 ou 3 plaques
        perk: perks[Math.floor(Math.random() * perks.length)],
        skin: bot.loadoutSkin || null,
      };
      bot.loadoutState = 'wait';
      bot.loadoutDelay = 2.5 + Math.random() * 2.5; // court délai après l'atterrissage
    } else {
      bot.loadout = null;
      bot.loadoutState = 'seek';
      bot.loadoutDelay = 0.15 + Math.random() * 1.4;
    }
    bot.weaponSkin = null;
    bot.setWeaponSkin?.(null);
  } else {
    bot.loadout = null;
    bot.loadoutClaimed = true;
    bot.loadoutState = 'done';
    bot.plates = 0;
    bot.plateTimer = 0;
    bot.weaponSkin = bot.loadoutSkin;
    bot.setWeaponSkin?.(bot.loadoutSkin);
  }
};

StrikeArenaGame.prototype._grantBotLoadout = function (bot) {
  if (!bot || !bot.alive) return false;
  const w = WEAPONS[bot.loadoutWeaponId];
  if (!w) return false;
  bot.weaponId = w.id;
  bot.mag = w.magSize;
  bot.reserve = w.reserveAmmo;
  bot.reloadTimer = 0;
  bot.burstLeft = 0;
  bot.burstPause = 0;
  bot.loadoutClaimed = true;
  bot.loadoutState = 'done';
  bot.loadoutDrop = null;
  bot.loadoutDropPending = false;
  bot.loadoutStation = null;
  bot.loadoutSeekTimer = 0;
  bot.loadoutClaimTimer = 0;
  bot.weaponSkin = bot.loadoutSkin || null;
  bot.setWeaponSkin?.(bot.weaponSkin);
  // Coéquipier Duo : son loadout personnel lui donne aussi ses plaques d'armure
  // (il les posera lui-même, 1 s par plaque, +50 armure jusqu'à 100).
  if (bot.loadout && Number.isFinite(bot.loadout.plates)) {
    bot.plates = Math.min(3, Math.max(0, bot.loadout.plates | 0));
    bot.plateTimer = 0;
  }
  bot._syncModelWeapon?.();
  return true;
};

StrikeArenaGame.prototype._tryPlayerFire = function () {
    if (this.phase !== 'live') return;
    const p = this.player;
    if (p.dropState || p.downed) return; // pas de tir pendant le largage / à terre
    if (p.plateTimer > 0) return; // pas de tir pendant la pose d'une plaque
    const w = WEAPONS[p.activeId];
    if (!w || p.fireCooldown > 0 || p.reloadTimer > 0) return;
    // Tirer interrompt le sprint (tactique)
    p.tacSprintActive = false;
    p.tacticalSprint = false;
    p.sprinting = false;

    if (w.category === 'melee') {
      p.fireCooldown = w.fireRate;
      this.viewModel.triggerFire(true);
      this.audio.playGunshot('knife', null, w.category);
      this._performRaycastShot(w, true);
      return;
    }

    const st = p.ammo[w.id];
    if (!st || st.mag <= 0) {
      this.audio.playEmptyClick();
      p.fireCooldown = 0.25;
      if (st && st.res > 0) this._startReload();
      else this._playTalkingWeaponLine?.('empty', w.id);
      return;
    }

    st.mag--;
    p.fireCooldown = w.fireRate;
    this.audio.playGunshot(w.sound, null, w.category);
    this.viewModel.triggerFire(false);
    this._spawnShellCasing(w);
    if (this.gamepad.isRecentlyActive()) {
      const heavy = w.category === 'sniper' ? 0.9 : w.id === 'deagle' ? 0.68 : w.category === 'rifle' ? 0.42 : 0.25;
      this.gamepad.rumble(w.category === 'sniper' ? 140 : 65, heavy * 0.6, heavy);
    }

    if (w.projectile) {
      this._fireRocket(w);
    } else {
      // Chevrotine : plusieurs rayons avec dispersion pour le fusil à pompe
      const pellets = w.pellets || 1;
      for (let i = 0; i < pellets; i++) {
        this._performRaycastShot(w, false, pellets > 1 ? (w.pelletSpread || 0.05) : 0);
      }
    }

    // Recul progressif
    p.recoilPitch = Math.min(0.18, p.recoilPitch + w.recoilPitch);
    p.recoilYaw += (Math.random() - 0.5) * w.recoilYaw * 2;
    p.spreadExtra = Math.min(0.04, p.spreadExtra + w.recoilPitch * 0.3);

    if (st.mag === 0 && st.res > 0) {
      this._startReload();
    }
    this._updateHUD();
  };

StrikeArenaGame.prototype._performRaycastShot = function (w, isMelee, extraSpread = 0) {
    const p = this.player;
    // Origine et direction calculées depuis l'état de visée courant (et non depuis
    // la caméra, mise à jour en fin de frame) : le tir part exactement là où pointe
    // le réticule au moment du clic / de la gâchette, même en flick rapide.
    const eyeH = p.crouching ? GAME_CONFIG.playerCrouchEyeHeight : GAME_CONFIG.playerEyeHeight;
    const origin = new THREE.Vector3(p.pos.x, p.pos.y + eyeH, p.pos.z);
    const aimEuler = new THREE.Euler(
      Math.max(-1.45, Math.min(1.45, p.pitch + p.recoilPitch)),
      p.yaw + p.recoilYaw,
      0,
      'YXZ'
    );
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(aimEuler).normalize();

    if (!isMelee) {
      const moving = this.keys.has('KeyW') || this.keys.has('KeyZ') || this.keys.has('KeyS')
        || this.keys.has('KeyA') || this.keys.has('KeyQ') || this.keys.has('KeyD')
        || this.keys.has('ArrowUp') || this.keys.has('ArrowDown') || this.keys.has('ArrowLeft') || this.keys.has('ArrowRight')
        || (this.gamepad.connected && this.gamepad.move.mag > 0.05);
      let spread = w.baseSpread + p.spreadExtra;
      if (moving && !p.crouching) {
        let movePenalty = w.moveSpread;
        if (p.walking) movePenalty *= 0.35;
        else if (p.tacticalSprint) movePenalty *= 1.9;
        else if (p.sprinting) movePenalty *= 1.35;
        // La lunette stabilise le tir : pénalité de déplacement fortement réduite
        if (p.scoped) movePenalty *= w.category === 'sniper' ? 0.08 : 0.3;
        spread += movePenalty;
      }
      if (w.hasScope && !p.scoped) spread += w.unscopedSpread;
      if (!p.onGround) spread += p.scoped ? (w.category === 'sniper' ? 0.008 : 0.02) : 0.055;
      // Visée (ADS) : précision accrue (la lunette AWP a déjà son propre réglage)
      if (p.ads && !p.scoped) spread *= 0.45;
      spread += extraSpread;
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();
    }

    if (!isMelee && this.matchStats) this.matchStats.shots++;
    this.raycaster.set(origin, dir);
    this.raycaster.far = w.range;

    const enemyMeshes = [];
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (this._isAllyActor(b, p)) continue;
      enemyMeshes.push(...b.hitMeshes);
    }

    // En mêlée comme au tir, les murs bloquent le projectile
    const targets = [...this.map.shootMeshes, ...enemyMeshes];
    const hits = this.raycaster.intersectObjects(targets, false);

    let endPt = origin.clone().addScaledVector(dir, isMelee ? 2.4 : 95);

    if (hits.length > 0) {
      const hit = hits[0];
      endPt = hit.point;
      const botId = hit.object.userData?.botId;
      if (botId !== undefined) {
        const bot = this.bots.find((b) => b.id === botId);
        if (bot && bot.alive) {
          const isHead = !!hit.object.userData.isHead;
          const dmg = Math.round(w.damage * (isHead ? w.headshotMult : 1));
          if (this.matchStats) { this.matchStats.hits++; this.matchStats.damage += dmg; }
          const killed = bot.takeDamage(dmg, isHead);
          if (!killed && bot.downed && !bot.downedBy) bot.downedBy = { attacker: p, weapon: w };
          if (!killed) {
            // Le bot touché connaît la position de son attaquant (même sur un toit)
            bot.lastKnownEnemyPos = p.pos.clone();
            bot.chaseTimer = Math.max(bot.chaseTimer || 0, 4);
          }
          this.audio.playBotBulletHit?.({ pos: hit.point, ...this._getListenerInfo() });
          this._spawnParticles(hit.point, 0xc93030, 7, 3.2);
          this._spawnFloatingText(hit.point, `${dmg}`, isHead ? '#ff5a4a' : '#ffffff', { yOffset: 0.5, life: 0.65, scale: isHead ? 1.1 : 0.85 });
          this.audio.playHit(isHead);
          this._triggerHitmarker(isHead);
          if (this.gamepad.isRecentlyActive()) {
            this.gamepad.rumble(isHead ? 105 : 45, isHead ? 0.45 : 0.15, isHead ? 0.72 : 0.22);
          }
          if (killed) {
            this._onKill(p, bot, w, isHead);
          }
        }
      } else if (hit.object.userData?.breakable === 'glass') {
        this._breakGlass(hit.object, hit.point, hit.instanceId);
      } else if (hit.object.userData?.breakable === 'crate' || hit.object.userData?.breakable === 'barrel') {
        this._breakObject(hit.object, hit.point);
      } else if (!isMelee) {
        this._spawnBulletHole(hit.point, hit.face?.normal);
        const surface = hit.object.userData?.surface;
        if (surface === 'metal') {
          this.audio.playMetalImpact({ pos: hit.point, ...this._getListenerInfo() });
          this._spawnParticles(hit.point, 0xffd27a, 6, 3.4);
        } else {
          this._spawnParticles(hit.point, surface === 'wood' ? 0xb0844f : 0xdccaa4, 5, 2.6);
        }
      }
    }

    if (!isMelee) {
      const muzzleWorld = new THREE.Vector3();
      this.viewModel.muzzleFlash.getWorldPosition(muzzleWorld);
      this._spawnTracer(muzzleWorld, endPt, 0xffe49e);
    }
  };

// Pose d'une mine de proximité au sol devant le joueur
StrikeArenaGame.prototype._placeMine = function () {
    const p = this.player;
    if (p.mineCount <= 0) return;
    p.mineCount--;
    const dir = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const pos = new THREE.Vector3(p.pos.x + dir.x * 1.1, p.pos.y + 0.06, p.pos.z + dir.z * 1.1);
    // Ne pose pas la mine dans un mur
    this.map.resolvePosition(pos, 0.2, 0.2, 0);
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b4e32, roughness: 0.55, metalness: 0.45 })
    );
    body.position.y = 0.04;
    body.castShadow = true;
    mesh.add(body);
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    led.position.set(0, 0.1, 0);
    mesh.add(led);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.mines.push({
      mesh, led, pos: pos.clone(), armTimer: 1.4, owner: p,
      triggerRadius: 2.4, blastRadius: 6.5, blastDamage: 115, beepTimer: 0,
    });
    this.audio.playMineArm?.();
    this._showBanner('MINE POSÉE', 'Armement en cours…', 1.1);
    this._equipWeapon(p.primaryId || p.pistolId);
};

StrikeArenaGame.prototype._detonateMine = function (m) {
    const pos = m.pos.clone();
    this.scene.remove(m.mesh);
    m.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    const listener = this._getListenerInfo();
    this.audio.playExplosion({ pos, ...listener });
    if (this.gamepad.isRecentlyActive() && pos.distanceTo(this.camera.position) < 22) {
      this.gamepad.rumble(240, 0.7, 0.9);
    }
    this._spawnParticles(pos, 0xff8c2b, 22, 9.5);
    this._spawnParticles(pos, 0x444444, 14, 5.0);
    const radius = m.blastRadius;
    for (const a of this.allActors) {
      if (!a.alive) continue;
      const dist = pos.distanceTo(a.pos.clone().add(new THREE.Vector3(0, 1.0, 0)));
      if (dist >= radius) continue;
      const dmg = Math.round(m.blastDamage * (1 - dist / radius));
      if (a.isPlayer) {
        if (a === m.owner || this._isAllyActor(a, m.owner)) continue;
        this._damagePlayer(dmg, m.owner, { name: 'Mine de proximité', killReward: 300 }, false, pos);
      } else if (a !== m.owner && !this._isAllyActor(a, m.owner)) {
        const killed = a.takeDamage(dmg, false);
        if (killed) this._onKill(m.owner, a, { name: 'Mine de proximité', killReward: 300 }, false);
      }
    }
};

StrikeArenaGame.prototype._throwGrenade = function (type) {
    if (this.phase !== 'live') return;
    const p = this.player;
    if (p.dropState || p.downed) return; // pas de grenade pendant le largage / à terre
    if (type === 'mine') {
      this._placeMine();
      return;
    }
    if (type === 'he' && p.heCount <= 0) return;
    if (type === 'flash' && p.flashCount <= 0) return;
    if (type === 'he') p.heCount--;
    else p.flashCount--;
    this.audio.playGrenadeThrow?.();

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshStandardMaterial({ color: type === 'he' ? 0x3b4e32 : 0xc0c8d0, roughness: 0.4, metalness: 0.4 })
    );
    const start = this.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    start.addScaledVector(dir, 0.7);
    mesh.position.copy(start);
    this.scene.add(mesh);

    const vel = dir.multiplyScalar(17.5);
    vel.y += 4.2;

    this.grenades.push({ type, mesh, vel, timer: 1.55, owner: p });
    this._equipWeapon(p.primaryId || p.pistolId);
  };

// Roquette : projectile rapide qui explose à l'impact
StrikeArenaGame.prototype._fireRocket = function (w) {
    const p = this.player;
    const euler = new THREE.Euler(
      Math.max(-1.45, Math.min(1.45, p.pitch + p.recoilPitch)),
      p.yaw + p.recoilYaw, 0, 'YXZ'
    );
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(euler).normalize();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.5, metalness: 0.4 })
    );
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    mesh.position.copy(this.camera.position).addScaledVector(dir, 0.9);
    this.scene.add(mesh);
    this.grenades.push({
      type: 'he', rocket: true, weaponName: 'Roquette', mesh,
      vel: dir.clone().multiplyScalar(w.projectileSpeed || 55),
      timer: 4, owner: p, blastRadius: 8, blastDamage: 130,
    });
  };

StrikeArenaGame.prototype._detonateGrenade = function (g) {
    const pos = g.mesh.position.clone();
    this.scene.remove(g.mesh);
    g.mesh.geometry?.dispose();
    g.mesh.material?.dispose();
    const listener = this._getListenerInfo();

    if (g.type === 'he') {
      this.audio.playExplosion({ pos, ...listener });
      if (this.gamepad.isRecentlyActive() && pos.distanceTo(this.camera.position) < 26) {
        this.gamepad.rumble(260, 0.75, 0.95);
      }
      this._spawnParticles(pos, 0xff8c2b, 26, 10.5);
      this._spawnParticles(pos, 0x444444, 18, 5.5);

      const radius = g.blastRadius || 9.5;
      // Casse les objets destructibles dans le rayon de l'explosion
      for (const mesh of [...this.map.shootMeshes]) {
        if (mesh.userData?.breakable !== 'crate' && mesh.userData?.breakable !== 'barrel') continue;
        const mp = mesh.getWorldPosition(new THREE.Vector3());
        if (mp.distanceTo(pos) < radius * 0.75) this._breakObject(mesh, mp);
      }
      for (const a of this.allActors) {
        if (!a.alive) continue;
        const dist = pos.distanceTo(a.pos.clone().add(new THREE.Vector3(0, 1.0, 0)));
        if (dist < radius) {
          const dmg = Math.round((g.blastDamage || 98) * (1 - dist / radius));
          if (a.isPlayer) {
            if (a !== g.owner && this._isAllyActor(a, g.owner)) continue;
            this._damagePlayer(dmg, g.owner, { name: 'Grenade HE', killReward: 300 }, false, pos);
          } else if (a !== g.owner && !this._isAllyActor(a, g.owner)) {
            const killed = a.takeDamage(dmg, false);
            if (killed) this._onKill(g.owner, a, { name: 'Grenade HE', killReward: 300 }, false);
          }
        }
      }
    } else {
      // Flashbang
      const distPlayer = pos.distanceTo(this.camera.position);
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const toFlash = pos.clone().sub(this.camera.position).normalize();
      const facing = Math.max(0, lookDir.dot(toFlash));
      const los = this.map.hasLineOfSight(this.camera.position, pos);
      const intensity = los && distPlayer < 32 ? Math.min(1, (1 - distPlayer / 32) * (0.45 + facing * 0.9)) : 0;
      if (intensity > 0.1) {
        this.flashIntensity = Math.max(this.flashIntensity, intensity * 1.15);
      }
      this.audio.playFlashbang(intensity);
      this._spawnParticles(pos, 0xffffff, 18, 6.0);

      for (const b of this.bots) {
        if (!b.alive) continue;
        const d = pos.distanceTo(b.getEyePos());
        if (d < 22 && this.map.hasLineOfSight(b.getEyePos(), pos)) {
          b.blindTimer = Math.max(b.blindTimer, 2.8 * (1 - d / 24));
        }
      }
    }
  };

StrikeArenaGame.prototype._spawnTracer = function (start, end, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.78 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ mesh: line, life: 0.065 });
  };

StrikeArenaGame.prototype._spawnBulletHole = function (pos, normal) {
    if (!normal) return;
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(0.06, 6),
      new THREE.MeshBasicMaterial({ color: 0x1a1714, depthWrite: false })
    );
    hole.position.copy(pos).addScaledVector(normal, 0.015);
    hole.lookAt(pos.clone().add(normal));
    this.scene.add(hole);
    this.bulletHoles.push(hole);
    if (this.bulletHoles.length > 55) {
      const old = this.bulletHoles.shift();
      this.scene.remove(old);
      old.geometry?.dispose();
      old.material?.dispose();
    }
  };

// Pool de particules / débris : les maillages et matériaux sont réutilisés
// (aucune allocation ni ajout/retrait de scène pendant les tirs et explosions).
StrikeArenaGame.prototype._getParticlePool = function () {
    if (this._particlePool) return this._particlePool;
    this._particlePool = [];
    this._particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this._particleGeoSmall = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    return this._particlePool;
};

StrikeArenaGame.prototype._acquireParticle = function (color, small = false) {
    const pool = this._getParticlePool();
    let slot = pool.find((p) => !p.active);
    if (!slot) {
      if (pool.length < 180) {
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
        const mesh = new THREE.Mesh(this._particleGeo, mat);
        mesh.frustumCulled = false;
        slot = { mesh, active: false };
        pool.push(slot);
      } else {
        // Pool saturé : recycle la plus ancienne particule active
        const oldest = this.particles.shift();
        if (oldest) {
          slot = oldest.slot;
          if (slot.mesh.parent) this.scene.remove(slot.mesh);
          slot.active = false;
        } else {
          slot = pool[0];
        }
      }
    }
    slot.active = true;
    slot.mesh.geometry = small ? this._particleGeoSmall : this._particleGeo;
    slot.mesh.material.color.setHex(color);
    slot.mesh.material.opacity = 0.95;
    slot.mesh.scale.set(1, 1, 1);
    slot.mesh.rotation.set(0, 0, 0);
    slot.mesh.visible = true;
    if (!slot.mesh.parent) this.scene.add(slot.mesh);
    return slot;
  };

StrikeArenaGame.prototype._spawnParticles = function (pos, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const slot = this._acquireParticle(color, count > 20);
      const mesh = slot.mesh;
      mesh.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * speed * 2,
        Math.random() * speed * 1.1 + 0.8,
        (Math.random() - 0.5) * speed * 2
      );
      const life = 0.35 + Math.random() * 0.35;
      this.particles.push({ mesh, vel, life, maxLife: 0.7, pooled: true, slot });
    }
  };

// Casse un objet destructible (caisse en bois, baril…) : débris du pool,
// retrait du collider et du raycast, butin éventuel.
StrikeArenaGame.prototype._breakObject = function (mesh, point) {
    if (!mesh || mesh.userData.broken) return false;
    mesh.userData.broken = true;
    const pos = point ? point.clone() : mesh.getWorldPosition(new THREE.Vector3());
    const kind = mesh.userData.breakable;
    const color = kind === 'barrel' ? 0x9e3226 : 0x9c7244;
    this._spawnParticles(pos, color, 16, 5.2);
    this._spawnParticles(pos, 0x3a2a18, 8, 3.0);
    if (mesh.parent) mesh.parent.remove(mesh);
    const idx = this.map.shootMeshes.indexOf(mesh);
    if (idx >= 0) this.map.shootMeshes.splice(idx, 1);
    const col = mesh.userData.collider;
    if (col) {
      const ci = this.map.colliders.indexOf(col);
      if (ci >= 0) this.map.colliders.splice(ci, 1);
      this.map.rebuildColliderGrid();
    }
    if (kind === 'crate' && Math.random() < 0.55) {
      this._spawnAmmoLoot(pos.clone());
    }
    if (kind === 'barrel') this.audio.playMetalImpact?.({ pos, ...this._getListenerInfo() });
    else this.audio.playWoodBreak?.({ pos, ...this._getListenerInfo() });
    return true;
  };

// Vitre cassée : retirée du décor et du raycast, avec éclats animés + son
StrikeArenaGame.prototype._breakGlass = function (mesh, point, instanceId) {
  // Cas instancié : mesh = InstancedMesh (tir) ou descripteur de vitre (contact)
  let pane = null;
  if (mesh.isInstancedMesh) pane = this.map?.glassPanes?.[instanceId];
  else if (mesh.instanceIndex !== undefined && mesh.instanceIndex >= 0) pane = mesh;
  if (pane) {
    if (pane.userData.broken) return;
    pane.userData.broken = true;
    this.map._writeGlassInstance?.(pane);
    this.audio.playGlassBreak({ pos: point, ...this._getListenerInfo() });
    this._alertBotsNear(point);
    this._spawnGlassShards(point);
    return;
  }
  // Repli : maillage de verre individuel
  if (mesh.userData.broken) return;
  mesh.userData.broken = true;
  const idx = this.map.shootMeshes.indexOf(mesh);
  if (idx >= 0) this.map.shootMeshes.splice(idx, 1);
  this.map.group.remove(mesh);
  this.audio.playGlassBreak({ pos: point, ...this._getListenerInfo() });
  this._alertBotsNear(point);
  this._spawnGlassShards(point);
};

// Le bruit d'une vitre cassée alerte les bots proches : ils viennent voir.
StrikeArenaGame.prototype._alertBotsNear = function (point, radius = 30) {
  for (const b of this.bots) {
    if (!b.alive) continue;
    if (b.pos.distanceTo(point) > radius) continue;
    // Ne perturbe pas un bot qui a déjà une cible visible
    if (b.enemyTarget) continue;
    b.lastKnownEnemyPos = point.clone();
    b.chaseTimer = Math.max(b.chaseTimer || 0, 5);
    b.holdTimer = 0;
  }
};

// Traversée d'une vitre (marche, saut, mantle) : le verre se casse au contact.
StrikeArenaGame.prototype._checkGlassCollision = function () {
  const p = this.player;
  const panes = this.map?.glassPanes;
  if (!p.alive || !panes) return;
  const r = GAME_CONFIG.playerRadius;
  const h = p.crouching ? 1.26 : GAME_CONFIG.playerHeight;
  for (const mesh of panes) {
    if (mesh.userData.broken) continue;
    const hx = mesh.scale.x * 0.5;
    const hy = mesh.scale.y * 0.5;
    const hz = mesh.scale.z * 0.5;
    const x = mesh.position.x;
    const y = mesh.position.y;
    const z = mesh.position.z;
    if (p.pos.x + r < x - hx || p.pos.x - r > x + hx) continue;
    if (p.pos.z + r < z - hz || p.pos.z - r > z + hz) continue;
    if (p.pos.y + h < y - hy || p.pos.y > y + hy) continue;
    // Point d'impact approximatif sur la vitre (pour le son)
    const point = new THREE.Vector3(
      Math.max(x - hx, Math.min(p.pos.x, x + hx)),
      Math.max(y - hy, Math.min(p.pos.y + h * 0.5, y + hy)),
      Math.max(z - hz, Math.min(p.pos.z, z + hz))
    );
    this._breakGlass(mesh, point);
  }
};

// Éclats de verre : petits morceaux projetés qui tournent et retombent
StrikeArenaGame.prototype._spawnGlassShards = function (point) {
  this._glassShardGeo ||= new THREE.BoxGeometry(0.1, 0.015, 0.14);
  for (let i = 0; i < 16; i++) {
    const material = new THREE.MeshBasicMaterial({
      color: 0xcdeef5,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const shard = new THREE.Mesh(this._glassShardGeo, material);
    shard.position.copy(point).add(new THREE.Vector3(
      (Math.random() - 0.5) * 0.6,
      (Math.random() - 0.5) * 0.7,
      (Math.random() - 0.5) * 0.6
    ));
    shard.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    this.scene.add(shard);
    this.particles.push({
      mesh: shard,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 3.6,
        Math.random() * 2.6 + 0.6,
        (Math.random() - 0.5) * 3.6
      ),
      spin: new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      ),
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.2,
    });
  }
};

// Douille éjectée à chaque tir : petite animation physique, retirée après
// quelques secondes (et les plus anciennes au-delà d'un plafond).
StrikeArenaGame.prototype._spawnShellCasing = function (weapon) {
  if (!this.viewModel?.ejectPort) return;
  const cat = weapon?.category;
  if (cat === 'launcher' || cat === 'melee') return;

  const pos = new THREE.Vector3();
  this.viewModel.ejectPort.getWorldPosition(pos);

  this._shellGeo ||= new THREE.CylinderGeometry(0.011, 0.013, 0.034, 6);
  this._shellMat ||= new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.85 });

  const shell = new THREE.Mesh(this._shellGeo, this._shellMat);
  const big = cat === 'sniper' ? 1.5 : cat === 'shotgun' ? 1.35 : cat === 'pistol' ? 0.85 : 1;
  shell.scale.setScalar(big);
  shell.position.copy(pos);
  shell.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  this.scene.add(shell);

  // Éjection vers la droite et le haut, dans le repère de la caméra
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
  const back = new THREE.Vector3(0, 0, 1).applyQuaternion(this.camera.quaternion);
  const vel = right.multiplyScalar(1.5 + Math.random() * 1.2)
    .add(up.multiplyScalar(1.0 + Math.random() * 0.8))
    .add(back.multiplyScalar(0.25 + Math.random() * 0.35));

  this.shellCasings.push({
    mesh: shell,
    vel,
    spin: new THREE.Vector3(
      (Math.random() - 0.5) * 26,
      (Math.random() - 0.5) * 26,
      (Math.random() - 0.5) * 26
    ),
    life: 1.2 + Math.random() * 0.4,
  });

  while (this.shellCasings.length > 36) {
    const old = this.shellCasings.shift();
    this.scene.remove(old.mesh);
  }
};

StrikeArenaGame.prototype._updateShellCasings = function (dt) {
  for (let i = this.shellCasings.length - 1; i >= 0; i--) {
    const s = this.shellCasings[i];
    s.life -= dt;
    s.vel.y -= 12 * dt;
    s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.rotation.x += s.spin.x * dt;
    s.mesh.rotation.y += s.spin.y * dt;
    s.mesh.rotation.z += s.spin.z * dt;
    // Rebond au sol
    if (s.mesh.position.y < 0.02) {
      s.mesh.position.y = 0.02;
      s.vel.y *= -0.35;
      s.vel.x *= 0.6;
      s.vel.z *= 0.6;
      s.spin.multiplyScalar(0.6);
    }
    if (s.life <= 0) {
      this.scene.remove(s.mesh);
      this.shellCasings.splice(i, 1);
    }
  }
};

StrikeArenaGame.prototype._triggerHitmarker = function (isHead) {
    const el = $('hitmarker');
    el.classList.remove('hidden');
    el.classList.toggle('headshot', isHead);
    this.hitmarkerTimer = 0.16;
  };

StrikeArenaGame.prototype._showBanner = function (title, sub, duration = 2.6) {
    $('round-banner-title').textContent = tr(title);
    $('round-banner-sub').textContent = sub ? tr(sub) : '';
    $('round-banner').classList.remove('hidden');
    this.bannerTimer = duration;
  };

// Confirmation d'élimination bien visible au centre de l'écran (style Warzone)
StrikeArenaGame.prototype._showKillConfirm = function (victim, weapon, isHead, xp) {
    const el = $('kill-confirm');
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.toggle('headshot', !!isHead);
    const title = $('kc-title');
    if (title) title.textContent = isHead ? tr('ÉLIMINATION — TÊTE') : tr('ENNEMI ÉLIMINÉ');
    const sub = $('kc-sub');
    if (sub) sub.textContent = `${victim?.name || 'Adversaire'} • ${weapon?.name || 'Arme'}`;
    const xpEl = $('kc-xp');
    if (xpEl) xpEl.textContent = xp ? `+${xp} XP` : '';
    // Relance l'animation d'apparition
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    this.killConfirmTimer = 2.1;
};

// Overlay HUD arcade du skin Rétro Gaming : Pac-Man mange les pastilles
// pendant quelques secondes à chaque élimination au fusil équipé du skin.
StrikeArenaGame.prototype._triggerRetroPacmanHud = function (duration = 2.4) {
    const canvas = $('retro-pacman-kill');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dur = Math.max(0.6, Number(duration) || 2.4);
    canvas.classList.remove('hidden');
    canvas.style.opacity = '1';
    canvas.style.animation = 'none';
    void canvas.offsetWidth;
    canvas.style.animation = '';
    this._retroPacmanHud = { canvas, ctx, t: 0, dur };
    drawRetroPacmanScene(ctx, canvas.width, canvas.height, 0, dur, true);
  };

StrikeArenaGame.prototype._updateRetroPacmanHud = function (dt) {
    const hud = this._retroPacmanHud;
    if (!hud) return;
    const { canvas, ctx } = hud;
    if (!canvas || !ctx) {
      this._retroPacmanHud = null;
      return;
    }
    hud.t += dt;
    if (hud.t >= hud.dur) {
      canvas.classList.add('hidden');
      canvas.style.opacity = '';
      this._retroPacmanHud = null;
      return;
    }
    const k = hud.t / hud.dur;
    canvas.style.opacity = k > 0.86 ? String(Math.max(0, (1 - k) / 0.14)) : '1';
    drawRetroPacmanScene(ctx, canvas.width, canvas.height, hud.t, hud.dur, true);
  };

// GIF de mort du skin Manga : affiché une seule fois au-dessus de l'arme.
// Le GIF dure 3 s (30 frames × 100 ms) ; on le masque juste avant 3 s et on
// recharge la source à chaque kill pour repartir de la première frame.
StrikeArenaGame.prototype._triggerMangaKillGif = function (durationMs = 2980) {
    const img = $('manga-kill-gif');
    if (!img) return;
    const ms = Math.max(500, Number(durationMs) || 2980);
    if (this._mangaKillGif) this._hideMangaKillGif();
    this._mangaGifSeq = (this._mangaGifSeq || 0) + 1;
    const seq = this._mangaGifSeq;
    img.classList.add('hidden');
    img.src = `assets/video/bot_death_manga_skin.gif?k=${seq}`;
    img.classList.remove('hidden');
    img.style.animation = 'none';
    void img.offsetWidth;
    img.style.animation = '';
    this._mangaKillGif = { img, t: 0, dur: ms / 1000 };
    // Masquage en temps réel pour garantir une seule lecture du GIF (qui
    // boucle sinon) même si la boucle de jeu tourne au ralenti.
    this._mangaGifTimeout = setTimeout(() => {
      if (this._mangaGifSeq !== seq) return;
      this._hideMangaKillGif();
    }, ms);
  };

StrikeArenaGame.prototype._hideMangaKillGif = function () {
    if (this._mangaGifTimeout) {
      clearTimeout(this._mangaGifTimeout);
      this._mangaGifTimeout = null;
    }
    const gif = this._mangaKillGif;
    const img = gif?.img || $('manga-kill-gif');
    if (img) {
      img.classList.add('hidden');
      img.removeAttribute('src');
    }
    this._mangaKillGif = null;
  };

StrikeArenaGame.prototype._updateMangaKillGif = function (dt) {
    const gif = this._mangaKillGif;
    if (!gif) return;
    gif.t += dt;
    if (gif.t >= gif.dur) this._hideMangaKillGif();
  };

StrikeArenaGame.prototype._addKillFeed = function (killer, victim, weaponName, isHead) {
    const kf = $('killfeed');
    const div = document.createElement('div');
    const isPlayerInvolved = killer?.isPlayer || victim?.isPlayer;
    div.className = `kf-item${isPlayerInvolved ? ' player-kill' : ''}`;
    const kCls = killer?.team === 'CT' ? 'kf-ct' : 'kf-t';
    const vCls = victim?.team === 'CT' ? 'kf-ct' : 'kf-t';
    const killerLabel = killer ? killer.name : (weaponName === 'Bombe C4' ? 'C4' : tr('Environnement'));
    div.innerHTML = `<span class="${kCls}">${killerLabel}</span><span class="kf-wpn">[${weaponName}]</span>${isHead ? '<span class="kf-hs">✦HS</span>' : ''}<span class="${vCls}">${victim.name}</span>`;
    kf.prepend(div);
    setTimeout(() => div.remove(), 6500);
    while (kf.children.length > 5) kf.lastChild.remove();
  };

// Événement HUD (killfeed) : un acteur revient dans la partie (rappel boutique,
// réanimation...) — affiché à chaque fois, pour le joueur comme pour les bots.
StrikeArenaGame.prototype._addReturnFeed = function (actor, action = null) {
    if (!actor) return;
    const kf = $('killfeed');
    if (!kf) return;
    const div = document.createElement('div');
    div.className = 'kf-item kf-return';
    const isAlly = actor.isPlayer || this._isAllyActor?.(actor, this.player);
    const cls = actor.team === 'CT' || isAlly ? 'kf-ct' : 'kf-t';
    const label = actor.isPlayer ? 'Vous' : actor.name;
    const verb = action || (actor.isPlayer ? 'êtes revenu dans la partie' : 'est revenu dans la partie');
    div.innerHTML = `<span class="${cls}">${label}</span><span class="kf-wpn">${verb}</span>`;
    kf.prepend(div);
    setTimeout(() => div.remove(), 6500);
    while (kf.children.length > 5) kf.lastChild.remove();
  };

StrikeArenaGame.prototype._onKill = function (killer, victim, weapon, isHead) {
    if (killer && killer !== victim) {
      killer.kills++;
      killer.money = Math.min(GAME_CONFIG.maxMoney, killer.money + (weapon.killReward || 300));
    }
    if (killer && killer.isPlayer && victim !== killer && this.matchStats) {
      const wid = this.player.activeId || 'usp';
      this.matchStats.weaponKills[wid] = (this.matchStats.weaponKills[wid] || 0) + 1;
    }
    this._addKillFeed(killer, victim, weapon.name, isHead);

    // Carrière : éliminations du joueur et morts
    let cyberpunkKill = false;
    let horrorKill = false;
    let retroKill = false;
    if (this.profile) {
      if (killer && killer.isPlayer && victim !== killer) {
        if (this.matchStats && isHead) this.matchStats.headshots++;
        this.profile.recordKill(!!isHead);
        setWeaponSkinKillCount(this.profile.stats.kills || 0);
        const baseXpGain = isHead ? 40 : 25;
        // Boost 2X XP : le multiplicateur s'applique au profil (dans _awardProgress),
        // à l'XP d'arme et aux retours visuels de la partie.
        const xpMult = this.activeBoosts?.xp2 ? 2 : 1;
        const xpGain = baseXpGain * xpMult;
        this._awardProgress(isHead ? 18 : 12, baseXpGain, isHead ? 'Éliminations à la tête' : 'Éliminations');
        // XP d'arme : fait monter le niveau de l'arme utilisée (débloque les accessoires)
        if (WEAPONS[this.player.activeId]) this.profile.addWeaponXp(this.player.activeId, xpGain);
        // Retour visuel au-dessus de la victime, façon Warzone
        this._spawnFloatingText(victim.pos, `+${xpGain} XP`, '#ffd75e', { yOffset: 2.5, life: 1.25, scale: 1.15 });
        this._showKillConfirm(victim, weapon, isHead, xpGain);
        // Skin d'arme parlant : réplique d'élimination si l'arme active parle
        const activeW = WEAPONS[this.player.activeId];
        if (activeW && (weapon === activeW || weapon?.id === activeW.id)) {
          this._playTalkingWeaponLine?.('kill', activeW.id);
          // Effets de kill du skin (démon néon sur la culasse + désintégration laser)
          const activeSkin = this._skinForPlayerWeapon(activeW.id) ?? null;
          if (activeSkin) triggerWeaponSkinKillFx(this.viewModel?.models?.[activeW.id], activeSkin);
          if (activeSkin?.style === 'elite_sniper') triggerWeaponSkinKillSmiley?.(1.7);
          if (activeSkin?.style === 'retro_gaming') {
            this._triggerRetroPacmanHud?.(2.4);
            if (!victim.isPlayer) retroKill = this._playRetroPixelBotDeath(victim) || retroKill;
          }
          if (activeSkin?.style === 'manga' && !victim.isPlayer) {
            this._triggerMangaKillGif?.(2980);
          }
          if (activeSkin?.style === 'cyberpunk' && !victim.isPlayer) {
            cyberpunkKill = this._playCyberpunkBotDeath(victim) || cyberpunkKill;
          }
          if (activeSkin?.style === 'horror' && !victim.isPlayer) {
            this.audio.playDemonLaughBotDeath?.({ pos: victim.pos, ...this._getListenerInfo() });
            horrorKill = true;
          }
        }
      }
      if (victim.isPlayer) this.profile.recordDeath();
    }
    // En Battle Royale/Duo, un bot mis à terre par le joueur puis qui meurt
    // de ses blessures (killer = null) déclenche les effets de kill du skin
    // qui l'a mis à terre (rire Horreur, smiley Élite Sniper, mort laser Cyberpunk).
    if (this.profile && !victim.isPlayer && !killer && victim.downedBy?.attacker?.isPlayer) {
      const srcW = victim.downedBy.weapon;
      const wid = srcW?.id;
      if (wid && WEAPONS[wid]) {
        const skin = this._skinForPlayerWeapon(wid) ?? null;
        if (skin?.style === 'horror') {
          this.audio.playDemonLaughBotDeath?.({ pos: victim.pos, ...this._getListenerInfo() });
          horrorKill = true;
        }
        if (skin?.style === 'elite_sniper') triggerWeaponSkinKillSmiley?.(1.7);
        if (skin?.style === 'retro_gaming') {
          this._triggerRetroPacmanHud?.(2.4);
          retroKill = this._playRetroPixelBotDeath(victim) || retroKill;
        }
        if (skin?.style === 'manga') {
          this._triggerMangaKillGif?.(2980);
        }
        if (skin?.style === 'cyberpunk') {
          cyberpunkKill = this._playCyberpunkBotDeath(victim) || cyberpunkKill;
        }
      }
    }

    // Cri de mort des bots (voix féminine / masculine / monstre selon le personnage)
    // Remplacé par le son laser du skin Cyberpunk lors d'une désintégration néon.
    if (!victim.isPlayer && victim.modelVariant && !cyberpunkKill && !horrorKill && !retroKill) {
      this.audio.playBotDeath(characterVoiceKind(victim.modelVariant), {
        pos: victim.pos,
        ...this._getListenerInfo(),
      });
    }

    if (victim.isPlayer) {
      this.announcer.say('Vous êtes éliminé.', { interrupt: true });
    } else if (killer === this.player) {
      this.announcer.say('Ennemi éliminé.', { key: 'kill', cooldown: 1200 });
    }

    // Capture de drapeau : le porteur lâche le drapeau à sa mort
    if (this.mode === 'ctf' && victim.carryingFlag) this._dropFlag(victim);

    // Match à mort 4v4 : score d'équipe + réapparition
    if (this.mode === 'dm' && killer && killer !== victim && (killer.team === 'CT' || killer.team === 'T')) {
      this.score[killer.team] = (this.score[killer.team] || 0) + 1;
      if (this.score[killer.team] >= this.matchTarget) {
        this._finishMatch();
        return;
      }
    }
    if ((this.mode === 'dm' || this.mode === 'ctf') && !victim.isPlayer) {
      this._respawnQueue ||= [];
      this._respawnQueue.push({ actor: victim, timer: 3.0 });
    }

    // Si le porteur de C4 meurt avant la pose, la bombe tombe au sol ! (mode tactique legacy uniquement)
    if (!this._isBRMode() && this.mode === 'tac' && victim.team === 'T' && !this.bombState.planted) {
      const anyTHasBomb = this.allActors.some((a) => a.team === 'T' && a.alive && a.hasBomb);
      if (!anyTHasBomb && !this.bombState.dropped) {
        this.bombState.dropped = true;
        this.bombState.pos.set(victim.pos.x, victim.pos.y, victim.pos.z);
        this.bombState.mesh.position.copy(this.bombState.pos);
        this.bombState.mesh.visible = true;
      }
    }

    // L'arme et les munitions de l'ennemi mort tombent au sol et peuvent être ramassées
    if (!victim.isPlayer) {
      const vw = WEAPONS[victim.weaponId];
      if (vw && (vw.slot === 1 || vw.slot === 2)) {
        this._spawnWeaponLoot(victim.weaponId, victim.mag, victim.reserve, victim.pos.clone(), victim.weaponSkin || null);
      }
      this._spawnAmmoLoot(victim.pos.clone().add(new THREE.Vector3(
        (Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6
      )), vw?.ammoType || null);
    }

    if (victim.isPlayer) {
      this.player.downed = false;
      this.player.downedTimer = 0;
      $('downed-hud')?.classList.add('hidden');
      this.audio.playPlayerDeath();
      this.viewModel.setVisible(false);
      this.player.scoped = false;
      this.player.ads = false;
      this.aimHeld = false;
      this.damageVignette = 0; // Reset visual damage effect
      $('scope-overlay').classList.add('hidden');
      $('crosshair').classList.add('hidden');

      // Match à mort / Capture de drapeau : réapparition après 3 secondes
      if (this.mode === 'dm' || this.mode === 'ctf') {
        this._respawnQueue ||= [];
        this._respawnQueue.push({ actor: this.player, timer: 3.0 });
        this._showBanner('ÉLIMINÉ', 'Réapparition dans 3 secondes…', 2.2);
        this._updateHUD();
        return;
      }

      // Killcam (Battle Royale) : bref point de vue du tueur. En Duo, comme
      // dans Warzone, le joueur mort suit directement son coéquipier en vue
      // spectateur (sans killcam du tueur) en attendant un rappel en boutique.
      const killerBot = this._isBRMode() && killer && !killer.isPlayer && killer.alive ? killer : null;
      const isDuo = this.mode === 'duo';
      if (this._isBRMode()) {
        this.killCamMode = !isDuo && !!killerBot;
        this.killCamTimer = this.killCamMode ? GAME_CONFIG.killCamTime : 0;
        // On a pu mourir en visée ou à la lunette : la killcam repart en FOV normal
        this.camera.fov = 72;
        this.camera.updateProjectionMatrix();
      }

      if (isDuo) {
        const mate = this.bots.find((b) => b.alive && !b.downed && b.squadId === this.player.squadId)
          || this.bots.find((b) => b.alive && b.squadId === this.player.squadId);
        this.spectateBot = mate || null;
        this._disposeKillCamCorpse?.();
        if (mate) {
          this._showBanner(
            'ÉLIMINÉ',
            `Éliminé par ${killer ? killer.name : 'la zone'} — vous suivez ${mate.name} (rappel possible en boutique)`,
            3.0
          );
        } else {
          this._showBanner('ÉLIMINÉ', `Éliminé par ${killer ? killer.name : 'la zone'} — ${this.player.kills} élimination(s)`, 2.6);
        }
      } else if (killerBot) {
        this._spawnKillCamCorpse();
        this.spectateBot = killerBot;
        this._showBanner('KILLCAM', `Éliminé par ${killer.name}`, 2.4);
      } else if (this.mode === 'br') {
        this._showBanner('ÉLIMINÉ', `Éliminé par ${killer ? killer.name : 'la zone'} — ${this.player.kills} élimination(s)`, 2.6);
      } else if (killer && killer !== this.player && killer.alive) {
        this.spectateBot = killer;
        this.killCamMode = true;
        this._showBanner('VICTIME DE', `${killer.name}`, 3.0);
      } else {
        this.spectateBot = this.bots.find((b) => b.team === this.player.team && b.alive)
          || this.bots.find((b) => b.alive) || null;
        this._showBanner('ÉLIMINÉ', this.spectateBot ? `Observation : ${this.spectateBot.name}` : 'En attente de la prochaine manche...', 2.6);
        this.killCamMode = false;
      }
    }

    this._checkRoundEnd();
  };

// Cadavre du joueur visible pendant la killcam : un personnage animé (chute /
// clip Death) placé à l'endroit de la mort, avec l'apparence de l'opérateur équipé.
StrikeArenaGame.prototype._spawnKillCamCorpse = function () {
    this._disposeKillCamCorpse();
    const p = this.player;
    const opId = this.profile?.equippedOf?.('operator');
    const variant = opId ? ITEM_BY_ID.get(opId)?.variant : null;
    try {
      const corpse = new BotAgent(
        9999,
        this.profile?.data?.name || 'Opérateur',
        'BR',
        this.scene,
        this.map,
        this.difficulty,
        this.textures,
        this.models,
        this.modelAnimations,
        null,
        variant || null
      );
      corpse.pos.set(p.pos.x, p.pos.y, p.pos.z);
      // Le modèle bot regarde vers +Z ; la caméra du joueur regarde vers -Z
      corpse.yaw = p.yaw + Math.PI;
      corpse.group.position.copy(corpse.pos);
      corpse.group.rotation.set(0, corpse.yaw, 0);
      corpse.die();
      this.killCamCorpse = corpse;
    } catch {
      this.killCamCorpse = null;
    }
  };

StrikeArenaGame.prototype._disposeKillCamCorpse = function () {
    const corpse = this.killCamCorpse;
    if (!corpse) return;
    this.killCamCorpse = null;
    try {
      corpse.mixer?.stopAllAction();
      corpse.dispose();
    } catch {
      // déjà retiré de la scène
    }
  };

// Récompenses de carrière : crédits et XP du profil persistant
StrikeArenaGame.prototype._awardProgress = function (coins, xp, source = 'Divers') {
    if (!this.profile) return;
    const mult = this.activeBoosts?.xp2 ? 2 : 1;
    const xpFinal = Math.round((xp || 0) * mult);
    this.profile.addCoins(coins || 0);
    this.profile.addXp(xpFinal);
    if (this.matchStats?.trackGains) {
      this.matchStats.gains.push({ label: source, coins: coins || 0, xp: xpFinal });
    }
    if (this._refreshLobbyHeader) this._refreshLobbyHeader();
};

// Dégâts de chute communs (chute en cours de partie et largage non freiné).
// impact = vitesse verticale d'impact en m/s. Retourne les dégâts appliqués.
StrikeArenaGame.prototype._applyFallDamage = function (impact, opts = {}) {
    const p = this.player;
    if (!p || !p.alive || p.downed) return 0;
    const cfg = GAME_CONFIG;
    if (!(impact > cfg.fallSafeSpeed)) return 0;
    const lethal = impact > cfg.fallLethalSpeed;
    const weaponName = lethal
      ? (opts.lethalName || 'Chute mortelle')
      : (opts.weaponName || 'Chute');
    const amount = lethal
      ? 999
      : Math.max(1, Math.round((impact - cfg.fallSafeSpeed) * cfg.fallDamagePerSpeed));
    if (opts.dust !== false) {
      this._spawnParticles(
        new THREE.Vector3(p.pos.x, p.pos.y + 0.12, p.pos.z),
        0xc2ab84,
        lethal ? 14 : 7,
        lethal ? 4.2 : 2.6
      );
    }
    // Chute mortelle : élimination directe (isHead = false pour ne pas afficher
    // de mention tête, forceLethal = true pour court-circuiter l'agonie BR).
    this._damagePlayer(amount, null, { name: weaponName, killReward: 0 }, false, null, lethal);
    return amount;
  };

StrikeArenaGame.prototype._damagePlayer = function (amount, attacker, weapon, isHead, sourcePos = null, forceLethal = false) {
    const p = this.player;
    if (!p.alive) return;
    p.timeSinceDamage = 0;
    // Indicateur directionnel : d'où vient le tir
    if (attacker && attacker !== p) this._showDamageDirection(sourcePos || attacker.pos);
    let dmg = amount;
    // Style Warzone : l'armure encaisse tout tant qu'elle n'est pas à 0
    if (p.armor > 0) {
      const absorbed = Math.min(p.armor, dmg);
      p.armor -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) p.hp = Math.max(0, p.hp - dmg);
    if (p.hp > 0 && p.hp < 30) {
      this.announcer.say('Santé critique.', { key: 'lowhp', cooldown: 8000 });
    }
    this.damageVignette = Math.min(1, this.damageVignette + 0.65);
    this.audio.playBodyHit();
    if (this.gamepad.isRecentlyActive()) {
      this.gamepad.rumble(135, 0.35, 0.78);
    }

    if (p.hp <= 0 && this.activeBoosts?.secondLife && !p.secondLifeUsed) {
      // Boost « seconde vie » : le joueur se relève une fois avec 50 PV
      p.secondLifeUsed = true;
      this.profile?.consumeBoost?.('secondLife');
      this.activeBoosts.secondLife = false;
      p.hp = 50;
      p.armor = 0;
      p.timeSinceDamage = 0;
      this._showBanner('SECONDE VIE', 'Boost consommé — vous vous relevez !', 2.2);
      this.audio.playRevive?.();
      this._updateHUD();
      return;
    }
    // Battle Royale / Duo : le joueur tombe à terre (agonie 10 s) avant d'être éliminé.
    // Une élimination à la tête ou une chute mortelle est immédiate.
    if (p.hp <= 0 && this._isBRMode() && !p.downed && !isHead && !forceLethal) {
      p.downed = true;
      p.downedTimer = 10;
      p.downedBy = { attacker, weapon };
      p.hp = 0;
      p.armor = 0;
      p.ads = false;
      p.scoped = false;
      p.reloadTimer = 0;
      p.slideTimer = 0;
      p.tacSprintActive = false;
      p.tacticalSprint = false;
      p.sprinting = false;
      p.climbLadder = null;
      p.mantleLadder = null;
      p.ladderCooldown = 0;
      p.ladderClimbDir = 0;
      p.suicideHold = 0;
      this.aimHeld = false;
      this.mouseDown = false;
      $('scope-overlay').classList.add('hidden');
      $('crosshair').classList.add('hidden');
      this.viewModel.setVisible(false);
      this.audio.playDowned?.();
      this._showBanner('À TERRE', '10 secondes avant l’élimination — rampez vers un allié', 2.4);
      this._updateHUD();
      return;
    }
    if (p.hp <= 0) {
      p.alive = false;
      p.downed = false;
      p.deaths++;
      p.hasBomb = false;
      p.armor = 0;
      p.hasHelmet = false;
      // Mort en plein largage : on coupe le parachute / l'avion et on masque l'interface dédiée
      if (p.dropState) {
        this._clearPlaneRide();
        p.dropState = null;
        p.dropGameplay = false;
        p.dropAlt = 0;
        p.dropCutCooldown = 0;
        p.dropCutBoost = 0;
        p.dropVX = 0;
        p.dropVZ = 0;
        if (this.canopyMesh) this.canopyMesh.visible = false;
        $('drop-hud').classList.add('hidden');
        $('weapon-strip').classList.remove('hidden');
        $('ammo-panel').classList.remove('hidden');
      }
      this._onKill(attacker, p, weapon, isHead);
    }
    this._updateHUD();
  };

// Fin de l'agonie du joueur (hémorragie ou suicide volontaire)
StrikeArenaGame.prototype._finishDowned = function (suicide = false) {
    const p = this.player;
    if (!p.alive || !p.downed) return;
    p.downed = false;
    p.downedTimer = 0;
    p.alive = false;
    p.deaths++;
    p.hasBomb = false;
    p.armor = 0;
    p.hasHelmet = false;
    const by = p.downedBy || {};
    const weapon = suicide ? { name: 'Abandon', killReward: 0 } : (by.weapon || { name: 'Hémorragie', killReward: 0 });
    const attacker = suicide ? null : (by.attacker || null);
    this._onKill(attacker, p, weapon, false);
};

// ---------------------------------------------------------------------------
// Rappel d'un coéquipier en boutique (Duo, façon Warzone) : le survivant
// paie GAME_CONFIG.buybackCost pour faire revenir son coéquipier mort près
// de la boutique. Fonctionne pour le joueur (coéquipier bot), le coéquipier
// bot (joueur mort) et les binômes de bots ennemis.
// ---------------------------------------------------------------------------
StrikeArenaGame.prototype._buybackSpawnPos = function (origin) {
    const spot = this._findDropSpot(origin || this.player?.pos || { x: 0, z: 0 });
    const y = this.map?.surfaceHeightAt
      ? Math.max(0, this.map.surfaceHeightAt(spot.x, spot.z, 2.0, 0.42))
      : 0;
    return new THREE.Vector3(spot.x, y, spot.z);
};

StrikeArenaGame.prototype._respawnTeammateAtStation = function (actor, station, buyer) {
    if (!actor) return false;
    const spawnPos = this._buybackSpawnPos(station || buyer?.pos || this.player?.pos);
    if (actor.isPlayer) {
      this._respawnPlayer(spawnPos);
      this.spectateBot = null;
      this.killCamMode = false;
      this.killCamTimer = 0;
      this._disposeKillCamCorpse?.();
      this.player.reviveProgress = 0;
      this.player.downedBy = null;
      $('downed-hud')?.classList.add('hidden');
      $('scope-overlay')?.classList.add('hidden');
      $('crosshair')?.classList.remove('hidden');
      this._showBanner('RAPPELÉ', `${buyer?.name || 'Votre coéquipier'} vous a ramené dans la partie !`, 2.4);
      this.audio.playRevive?.();
    } else {
      const savedLoadout = actor.loadout;
      const savedState = actor.loadoutState;
      const savedPlates = actor.plates || 0;
      actor.respawn(spawnPos);
      actor.loadout = savedLoadout;
      actor.plates = Math.min(3, savedPlates);
      actor.plateTimer = 0;
      actor.loadoutDropPending = false;
      actor.armor = 0;
      if (actor.loadoutState !== savedState) actor.loadoutState = savedState;
      if ((actor.loadoutState === 'called' || actor.loadoutState === 'claim') && !actor.loadoutDrop) {
        actor.loadoutState = actor.loadout ? 'wait' : 'seek';
        actor.loadoutDelay = 1.0;
      }
      if (actor.squadId === this.player?.squadId && this._isBRMode()) {
        actor._mateDrop = false;
        actor._mateDropDone = true;
        actor._mateDropPhase = null;
        this._showBanner('COÉQUIPIER RAPPELÉ', `${actor.name} est de retour dans la partie !`, 2.4);
        this.audio.playRevive?.();
      }
    }
    this._addReturnFeed(actor);
    this._updateHUD?.();
    return true;
};

// Bot (coéquipier Duo ou bot ennemi en binôme) : tente de racheter son
// coéquipier mort à la boutique.
StrikeArenaGame.prototype._buybackSquadmate = function (bot, mate, station) {
    if (this.mode !== 'duo' || !bot || !bot.alive || !mate || mate.alive) return false;
    if (bot.squadId == null || bot.squadId !== mate.squadId) return false;
    const cost = GAME_CONFIG.buybackCost || 2000;
    if ((bot.money || 0) < cost) return false;
    bot.money -= cost;
    return this._respawnTeammateAtStation(mate, station, bot);
};

// Joueur : rachète son coéquipier bot mort depuis le menu de la boutique.
StrikeArenaGame.prototype._buyBackMateAtStation = function (station) {
    const p = this.player;
    if (this.mode !== 'duo' || !p || !p.alive) return false;
    const mate = this.bots.find((b) => b && !b.isPlayer && b.squadId === p.squadId);
    if (!mate || mate.alive) return false;
    const cost = GAME_CONFIG.buybackCost || 2000;
    if ((p.money || 0) < cost) return false;
    const st = station || this.activeStation;
    p.money -= cost;
    this._closeStationMenu?.(this.gamepad?.isRecentlyActive?.(), true);
    this._respawnTeammateAtStation(mate, st, p);
    return true;
  };

// Son des portes battantes (ouverture / fermeture) près du joueur
StrikeArenaGame.prototype._playDoorSound = function (door, opening) {
    if (!door || !this.audio?.playDoor) return;
    const listener = this._getListenerInfo();
    this.audio.playDoor({
      pos: { x: door.cx, y: (door.baseY || 0) + 1.15, z: door.cz },
      ...listener,
    }, !opening);
  };

StrikeArenaGame.prototype._getListenerInfo = function () {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    right.y = 0;
    if (right.lengthSq() < 1e-6) {
      right.set(1, 0, 0); // Fallback si la caméra regarde au zénith/nadir
    } else {
      right.normalize();
    }
    return { listenerPos: this.camera.position, listenerRight: right };
  };

  // Contexte exposé aux bots (créé une seule fois puis rafraîchi : zéro
  // allocation par frame dans la boucle de jeu).
StrikeArenaGame.prototype._botContext = function () {
    if (this._botCtx) {
      const c = this._botCtx;
      c.phase = this.phase;
      c.mode = this.mode;
      c.playerPos = this.player.pos;
      c.playerSquadId = this.player.squadId;
      c.playerAlive = this.player.alive;
      c.playerDowned = !!this.player.downed;
      c.playerDropState = this.player.dropState;
      c.playerYaw = this.player.yaw;
      c.playerDropVX = this.player.dropVX || 0;
      c.playerDropVZ = this.player.dropVZ || 0;
      c.playerVelY = this.player.velY || 0;
      c.poiNodes = this.map.poiNodes;
      c.bombState = this.bombState;
      c.roundSiteTarget = this.roundSiteTarget;
      c.zone = this.zone;
      c.lootPickups = this.lootPickups;
      c.calmActive = (this.mode === 'br' || this.mode === 'duo') && this.brCalmTimer > 0;
      c.downedAllies = this.allActors;
      c.ctf = this.ctf;
      return c;
    }
    const ctx = {
      phase: this.phase,
      mode: this.mode,
      playerPos: this.player.pos,
      playerSquadId: this.player.squadId,
      playerAlive: this.player.alive,
      playerDropState: this.player.dropState,
      playerYaw: this.player.yaw,
      playerDropVX: this.player.dropVX || 0,
      playerDropVZ: this.player.dropVZ || 0,
      playerVelY: this.player.velY || 0,
      poiNodes: this.map.poiNodes,
      bombState: this.bombState,
      roundSiteTarget: this.roundSiteTarget,
      zone: this.zone,
      lootPickups: this.lootPickups,
      downedAllies: this.allActors,
      ctf: this.ctf,
      playerDowned: !!this.player.downed,
      // Trêve de largage en Battle Royale : les bots en profitent pour s'équiper
      calmActive: (this.mode === 'br' || this.mode === 'duo') && this.brCalmTimer > 0,
      pickupFlag: (bot) => this._pickupFlag(bot),
      captureFlag: (bot) => this._captureFlag(bot),
      consumeLoot: (l) => this._consumeLootPickup(l),
      openCrate: (bot, crate) => this._openLootCrate(crate, bot.pos),
      requestBotLoadoutDrop: (bot, station) => this._requestBotLoadoutDrop(bot, station),
      claimBotLoadoutDrop: (bot, drop) => this._claimBotLoadoutDrop(bot, drop),
      grantBotLoadout: (bot) => this._grantBotLoadout(bot),
      requestMateLoadoutDrop: (bot) => this._requestMateLoadoutDrop(bot),
      buybackSquadmate: (bot, mate, station) => this._buybackSquadmate(bot, mate, station),
      playBotPlate: (bot) => {
        if (!bot) return;
        const listener = this._getListenerInfo();
        this.audio.playPlate?.({ pos: bot.pos, ...listener });
      },
      playBotPlateStart: (bot) => {
        if (!bot) return;
        const listener = this._getListenerInfo();
        this.audio.playPlateStart?.({ pos: bot.pos, ...listener });
      },
      playBotLadder: (bot, descending = false) => {
        if (!bot) return;
        const listener = this._getListenerInfo();
        this.audio.playLadderClimb?.({ pos: bot.pos, ...listener }, descending);
      },
      // Pass calling bot as second argument to getEnemies, allowing self-exclusion
      getEnemies: (team, caller) => this.getEnemies(team, caller),
      plantBomb: (bot, siteId) => this._plantBomb(bot, siteId),
      defuseBomb: (bot) => this._defuseBomb(bot),
      pickupBomb: (bot) => {
        if (this.mode === 'br' || this.mode === 'duo' || this.bombState.planted || !this.bombState.dropped) return;
        this.bombState.dropped = false;
        this.bombState.mesh.visible = false;
        bot.hasBomb = true;
        if (bot.c4Pack) bot.c4Pack.visible = true;
      },
      playBotFootstep: (bot) => {
        const listener = this._getListenerInfo();
        const zone = this.map.getZoneName(bot.pos);
        const surf = zone !== 'Sable II' ? 'stone' : 'sand';
        this.audio.playFootstep(surf, { pos: bot.pos, ...listener });
      },
      playBotReload: (bot, w) => {
        const listener = this._getListenerInfo();
        this.audio.playReload(w.category, { pos: bot.pos, ...listener });
      },
      playBotSlide: (bot) => {
        const listener = this._getListenerInfo();
        this.audio.playSlide({ pos: bot.pos, ...listener });
      },
      playParachuteOpened: (bot) => {
        const listener = this._getListenerInfo();
        this.audio.playParachuteOpened({ pos: bot.pos, ...listener });
      },
      onBotBleedOut: (bot) => {
        this._onKill(null, bot, { name: 'Hémorragie', killReward: 0 }, false);
      },
      onBotRevived: (bot, reviver) => {
        if (bot?.pos) {
          const listener = this._getListenerInfo();
          this.audio.playRevive?.({ pos: bot.pos, ...listener });
        }
        if (reviver?.isPlayer) this._showBanner('COÉQUIPIER RÉANIMÉ', `${bot.name} est de retour !`, 1.8);
        this._addReturnFeed(bot, 'a été réanimé');
      },
      handleBotShot: (bot, w, origin, dir) => {
        const listener = this._getListenerInfo();
        this.audio.playGunshot(w.sound, { pos: origin, ...listener }, w.category);

        const maxDist = this.map.raycastColliders(origin, dir, 110);

        let closestActor = null;
        let closestDist = maxDist;
        let isHeadHit = false;

        for (const a of this.allActors) {
          if (!a.alive || a.downed) continue;
          if (a.id === bot.id) continue; // Not self
          if (this._isAllyActor(a, bot)) continue; // Not ally / squadmate
          const toA = this._tmpShotA.set(a.pos.x - origin.x, a.pos.y + 1.05 - origin.y, a.pos.z - origin.z);
          const proj = toA.dot(dir);
          if (proj < 0 || proj > closestDist) continue;
          const perp = toA.addScaledVector(dir, -proj).length();
          // Un joueur qui se déplace est plus dur à toucher (les bots ne mènent pas leur tir)
          const evade = a.isPlayer ? Math.max(0.55, 1 - (this._playerSpeed || 0) * 0.055) : 1;
          if (perp < 0.48 * evade) {
            closestDist = proj;
            closestActor = a;
            const hTo = this._tmpShotB.set(a.pos.x - origin.x, a.pos.y + 1.54 - origin.y, a.pos.z - origin.z);
            const hProj = hTo.dot(dir);
            isHeadHit = hTo.addScaledVector(dir, -hProj).length() < 0.24;
          }
        }

        const endPt = this._tmpShotC.copy(origin).addScaledVector(dir, closestDist);
        this._spawnTracer(this._tmpShotD.copy(origin).add(this._tracerOffset), endPt, 0xffd07a);

        if (closestActor) {
          // Les bots s'entretuent moins vite qu'ils ne blessent le joueur
          const victimMult = closestActor.isPlayer ? 1 : 0.55;
          const dmg = Math.round(w.damage * (isHeadHit ? 2.1 : 1) * victimMult * (bot.difficultyKey === 'easy' ? 0.58 : bot.difficultyKey === 'normal' ? 0.72 : 0.9));
          if (closestActor.isPlayer) {
            this._damagePlayer(dmg, bot, w, isHeadHit);
          } else {
            const killed = closestActor.takeDamage(dmg, isHeadHit);
            if (killed) this._onKill(bot, closestActor, w, isHeadHit);
          }
        }
      },
    };
    this._tmpShotA = new THREE.Vector3();
    this._tmpShotB = new THREE.Vector3();
    this._tmpShotC = new THREE.Vector3();
    this._tmpShotD = new THREE.Vector3();
    this._tracerOffset = new THREE.Vector3(0, -0.18, 0);
    this._botCtx = ctx;
    return ctx;
  };

// Texte flottant au-dessus des ennemis (dégâts, XP) façon Warzone
StrikeArenaGame.prototype._floatTextTexture = function (text, color) {
  this._floatTextCache ||= new Map();
  const key = `${text}|${color}`;
  const cached = this._floatTextCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 62px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, 128, 50);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (this._floatTextCache.size > 220) this._floatTextCache.clear();
  this._floatTextCache.set(key, tex);
  return tex;
};

StrikeArenaGame.prototype._spawnFloatingText = function (pos, text, color = '#ffffff', opts = {}) {
  if (!this.floatingTexts || !this.scene || !pos) return;
  const map = this._floatTextTexture(text, color);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map, transparent: true, depthTest: false, depthWrite: false,
  }));
  const scale = opts.scale || 1;
  sprite.scale.set(1.5 * scale, 0.56 * scale, 1);
  sprite.position.set(
    pos.x + (Math.random() - 0.5) * 0.35,
    pos.y + (opts.yOffset ?? 2.0),
    pos.z + (Math.random() - 0.5) * 0.35
  );
  sprite.renderOrder = 30;
  this.scene.add(sprite);
  const life = opts.life || 0.85;
  this.floatingTexts.push({ sprite, life, maxLife: life, vy: opts.vy || 1.15 });
};

// ---------------------------------------------------------------------------
// Mort « néon » des bots éliminés avec le skin Cyberpunk : rayon de lumière
// vertical, anneau au sol, particules du pool de destruction et dissolution
// du bot (étiré puis effacé dans le rayon).
// ---------------------------------------------------------------------------
StrikeArenaGame.prototype._getNeonBeamAssets = function () {
    if (this._neonBeamAssets) return this._neonBeamAssets;
    const beamGeo = new THREE.CylinderGeometry(0.62, 0.95, 8.5, 18, 1, true);
    beamGeo.translate(0, 4.25, 0);
    const coreGeo = new THREE.CylinderGeometry(0.24, 0.36, 8.5, 12, 1, true);
    coreGeo.translate(0, 4.25, 0);
    const ringGeo = new THREE.RingGeometry(0.45, 1.15, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this._neonBeamAssets = { beamGeo, coreGeo, ringGeo };
    return this._neonBeamAssets;
  };

// Mort « pixel » des bots éliminés avec le skin Rétro Gaming : son dédié,
// disparition du modèle et pulvérisation en cubes colorés (pool de destruction).
StrikeArenaGame.prototype._playRetroPixelBotDeath = function (victim) {
    if (!victim || victim.isPlayer || !victim.group) return false;
    const pos = victim.pos ? victim.pos.clone() : victim.group.position.clone();
    this.audio.playRetroGamingBotDeath?.({
      pos,
      ...this._getListenerInfo(),
    });
    if (victim.nameplate) victim.nameplate.visible = false;
    if (victim.allyMarker) victim.allyMarker.visible = false;
    if (victim.canopy) victim.canopy.visible = false;
    if (victim.c4Pack) victim.c4Pack.visible = false;
    victim.pixelDisintegration = true;
    victim.group.visible = false;
    // Cubes pixelisés répartis sur la silhouette du bot (torse, tête, jambes)
    // puis éjectés vers l'extérieur avec les couleurs arcade du skin.
    const colors = [0x35e0ff, 0xff4fd8, 0xffe14a, 0x7ee787, 0xffffff, 0x4f7cff];
    const yaw = victim.yaw || 0;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const cols = 5, rows = 7;
    let idx = 0;
    for (let row = 0; row < rows; row++) {
      const y = pos.y + 0.12 + (row / (rows - 1)) * 1.62;
      for (let col = 0; col < cols; col++) {
        const lx = (col - (cols - 1) / 2) * 0.17 + (Math.random() - 0.5) * 0.05;
        const lz = (row % 2 === 0 ? 0.08 : -0.08) + (Math.random() - 0.5) * 0.12;
        const sx = pos.x + rx * lx + fx * lz;
        const sz = pos.z + rz * lx + fz * lz;
        const color = colors[(idx + row * 2 + col) % colors.length];
        idx++;
        const slot = this._acquireParticle(color, false);
        const mesh = slot.mesh;
        mesh.position.set(sx, y, sz);
        mesh.scale.setScalar(0.72 + Math.random() * 0.5);
        const outward = 2.4 + Math.random() * 2.8;
        const dirX = rx * lx * 1.2 + fx * (lz >= 0 ? 1 : -0.4) * 0.8 + (Math.random() - 0.5) * 0.8;
        const dirZ = rz * lx * 1.2 + fz * (lz >= 0 ? 1 : -0.4) * 0.8 + (Math.random() - 0.5) * 0.8;
        const dlen = Math.hypot(dirX, dirZ) || 1;
        const vel = new THREE.Vector3(
          (dirX / dlen) * outward + (Math.random() - 0.5) * 0.8,
          1.2 + Math.random() * 3.8,
          (dirZ / dlen) * outward + (Math.random() - 0.5) * 0.8
        );
        const life = 0.5 + Math.random() * 0.45;
        this.particles.push({
          mesh, vel, life, maxLife: 0.95, pooled: true, slot,
          spin: new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14
          ),
        });
      }
    }
    this._spawnParticles(new THREE.Vector3(pos.x, pos.y + 1.0, pos.z), 0xffffff, 8, 3.2);
    return true;
  };

StrikeArenaGame.prototype._playCyberpunkBotDeath = function (victim) {
    if (!victim || victim.isPlayer || !victim.group) return false;
    const pos = victim.pos ? victim.pos.clone() : victim.group.position.clone();
    this.audio.playLaserDeathCyberpunk?.({
      pos,
      ...this._getListenerInfo(),
    });
    if (victim.nameplate) victim.nameplate.visible = false;
    if (victim.allyMarker) victim.allyMarker.visible = false;
    victim.neonDisintegration = true;
    (this._neonDeaths ||= []).push({
      bot: victim,
      t: 0,
      dur: 0.48,
      basePos: pos.clone(),
      baseYaw: victim.yaw || 0,
    });
    // Rayon de lumière néon : cylindre extérieur cyan + cœur rose + anneau sol
    const assets = this._getNeonBeamAssets();
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 0.03, pos.z);
    const matBeam = new THREE.MeshBasicMaterial({
      color: 0x35e0ff, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const matCore = new THREE.MeshBasicMaterial({
      color: 0xff4fd8, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const matRing = new THREE.MeshBasicMaterial({
      color: 0xff3fa4, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(assets.beamGeo, matBeam);
    const core = new THREE.Mesh(assets.coreGeo, matCore);
    const ring = new THREE.Mesh(assets.ringGeo, matRing);
    ring.position.y = 0.05;
    group.add(beam, core, ring);
    this.scene.add(group);
    (this._neonBeams ||= []).push({ group, matBeam, matCore, matRing, beam, core, ring, t: 0, dur: 0.95, pos });
    // Éclats néon (pool de particules partagé avec la destruction)
    this._spawnParticles(new THREE.Vector3(pos.x, pos.y + 0.9, pos.z), 0x35e0ff, 14, 3.0);
    this._spawnParticles(new THREE.Vector3(pos.x, pos.y + 1.25, pos.z), 0xff3fa4, 10, 3.4);
    this._spawnParticles(new THREE.Vector3(pos.x, pos.y + 0.45, pos.z), 0xffffff, 8, 2.6);
    return true;
  };

StrikeArenaGame.prototype._updateNeonDeathFx = function (dt) {
    if (this._neonDeaths?.length) {
      for (let i = this._neonDeaths.length - 1; i >= 0; i--) {
        const d = this._neonDeaths[i];
        const bot = d.bot;
        d.t += dt;
        const k = Math.min(1, d.t / d.dur);
        if (!bot?.group) {
          this._neonDeaths.splice(i, 1);
          continue;
        }
        bot.group.visible = true;
        const shrink = Math.max(0.02, 1 - k * 0.98);
        bot.group.position.set(d.basePos.x, d.basePos.y + k * 0.85, d.basePos.z);
        bot.group.rotation.set(0, d.baseYaw + k * k * 7.5, 0);
        bot.group.scale.set(shrink, 1 + k * 1.35, shrink);
        if (k >= 1) {
          bot.group.visible = false;
          bot.group.scale.set(1, 1, 1);
          bot.neonDisintegration = false;
          this._neonDeaths.splice(i, 1);
        }
      }
    }
    if (this._neonBeams?.length) {
      for (let i = this._neonBeams.length - 1; i >= 0; i--) {
        const b = this._neonBeams[i];
        b.t += dt;
        const k = Math.min(1, b.t / b.dur);
        const flash = Math.min(1, k / 0.12);
        const alpha = flash * Math.pow(1 - k, 1.6);
        b.matBeam.opacity = alpha * 0.55;
        b.matCore.opacity = alpha * 0.9;
        b.matRing.opacity = alpha * 0.85;
        const grow = 0.55 + flash * 0.65 + k * 0.55;
        b.beam.scale.set(grow, 1, grow);
        b.core.scale.set(0.7 + k * 0.35, 1 + Math.min(0.4, flash * 0.4), 0.7 + k * 0.35);
        b.ring.scale.setScalar(0.7 + k * 2.1);
        b.group.rotation.y += dt * 2.6;
        if (k >= 1) {
          this.scene.remove(b.group);
          b.matBeam.dispose();
          b.matCore.dispose();
          b.matRing.dispose();
          this._neonBeams.splice(i, 1);
        }
      }
    }
  };

StrikeArenaGame.prototype._updateFX = function (dt) {
    this._updateRetroPacmanHud(dt);
    this._updateMangaKillGif(dt);
    this._updateNeonDeathFx(dt);
    this._updateShellCasings(dt);
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / 0.065);
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry?.dispose();
        t.mesh.material?.dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.spin) {
        p.mesh.rotation.x += p.spin.x * dt;
        p.mesh.rotation.y += p.spin.y * dt;
        p.mesh.rotation.z += p.spin.z * dt;
      }
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.3;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        if (p.pooled) {
          p.mesh.visible = false;
          if (p.slot) p.slot.active = false;
        } else {
          this.scene.remove(p.mesh);
          p.mesh.material?.dispose();
        }
        this.particles.splice(i, 1);
      }
    }

    // Textes flottants (dégâts / XP)
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      t.sprite.position.y += t.vy * dt;
      const k = Math.max(0, t.life / t.maxLife);
      t.sprite.material.opacity = k;
      if (t.life <= 0) {
        this.scene.remove(t.sprite);
        t.sprite.material?.dispose();
        this.floatingTexts.splice(i, 1);
      }
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.timer -= dt;
      if (g.rocket) {
        // Roquette : pas de gravité, explose au premier contact
        g.mesh.position.addScaledVector(g.vel, dt);
        const px = g.mesh.position.x;
        const pz = g.mesh.position.z;
        const py = g.mesh.position.y;
        this.map.resolvePosition(g.mesh.position, 0.15, 0.25, g.vel.y);
        const touched = Math.abs(g.mesh.position.x - px) > 0.001
          || Math.abs(g.mesh.position.z - pz) > 0.001
          || g.mesh.position.y < 0.2;
        g.mesh.position.y = Math.max(0.2, g.mesh.position.y);
        if (touched || g.timer <= 0 || g.mesh.position.y < py - 0.001) {
          this._detonateGrenade(g);
          this.grenades.splice(i, 1);
        }
        continue;
      }
      g.vel.y -= 18 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      // Rebond sol
      if (g.mesh.position.y < 0.12) {
        g.mesh.position.y = 0.12;
        g.vel.y *= -0.45;
        g.vel.x *= 0.72;
        g.vel.z *= 0.72;
      }
      // Rebond murs
      const prevX = g.mesh.position.x;
      const prevZ = g.mesh.position.z;
      this.map.resolvePosition(g.mesh.position, 0.15, 0.25, g.vel.y);
      if (Math.abs(g.mesh.position.x - prevX) > 0.001) g.vel.x *= -0.5;
      if (Math.abs(g.mesh.position.z - prevZ) > 0.001) g.vel.z *= -0.5;

      if (g.timer <= 0) {
        this._detonateGrenade(g);
        this.grenades.splice(i, 1);
      }
    }

    // Mines de proximité : armement, bip de détection, déclenchement
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      if (m.armTimer > 0) {
        m.armTimer -= dt;
        m.led.material.color.setHex(Math.sin(performance.now() * 0.02) > 0 ? 0xff3b30 : 0x551111);
        continue;
      }
      m.led.material.color.setHex(0x33ff66);
      let nearest = Infinity;
      for (const a of this.allActors) {
        if (!a.alive || a.downed) continue;
        if (a === m.owner || this._isAllyActor(a, m.owner)) continue;
        const d = Math.hypot(a.pos.x - m.pos.x, a.pos.z - m.pos.z);
        if (Math.abs(a.pos.y - m.pos.y) > 2.0) continue;
        if (d < nearest) nearest = d;
      }
      if (nearest < 5.5) {
        m.beepTimer -= dt;
        if (m.beepTimer <= 0) {
          m.beepTimer = nearest < m.triggerRadius ? 0.16 : 0.55;
          this.audio.playMineBeep?.(nearest < m.triggerRadius);
        }
      }
      if (nearest < m.triggerRadius) {
        this._detonateMine(m);
        this.mines.splice(i, 1);
      }
    }
  };
