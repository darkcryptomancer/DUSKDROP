// IA du bot : détection des ennemis, navigation et tir
import * as THREE from 'three';
import { BotAgent } from './BotAgent.js';
import { DROP_CONFIG, GAME_CONFIG, WEAPONS } from '../../core/config.js';

// Coéquipier Duo au sol : distance de confort (visible dans le champ de vision
// sans coller le joueur), zone morte anti-tremblement et laisse des initiatives.
const MATE_FOLLOW = {
  slotRight: 2.8,
  slotForward: 4.4,
  minPlayerDist: 2.8, // recule doucement si le joueur s'approche plus près
  deadZone: 0.9,      // aucun micro-déplacement dans cette zone autour de la place
  gain: 4.8,          // poursuite proportionnelle : vitesse = (écart - zone morte) * gain
  maxSpeed: 14.8,
  lootRadius: 15,       // rayon d'initiative autour du coéquipier
  lootPlayerRadius: 17, // le butin choisi reste proche du joueur
  lootLeash: 20,        // le joueur doit rester à portée pour que l'initiative continue
  lootMaxTime: 8,
  lootCooldown: 2.2,
  rescueRange: 1.4,
};

// Butin vraiment utile au coéquipier Duo (meilleure arme, munitions basses, plaque).
BotAgent.prototype._isUsefulLoot = function (l) {
  if (!l || l.opened || !l.mesh || l.type === 'crate') return false;
  if (l.type === 'weapon') {
    const w = WEAPONS[l.weaponId];
    return !!(w && this._wantsWeapon(w));
  }
  if (l.type === 'ammo') {
    const w = WEAPONS[this.weaponId];
    if (!w || w.magSize <= 0 || this.reserve >= w.reserveAmmo * 0.6) return false;
    if (l.ammoType && w.ammoType && l.ammoType !== w.ammoType) return false;
    return true;
  }
  if (l.type === 'plate') {
    // Tous les bots transportent leurs plaques (max 3) et les posent eux-mêmes.
    return (this.plates || 0) < 3;
  }
  return false;
};

// Nœud de navigation le plus proche d'un site C4 de la carte courante
BotAgent.prototype._siteNavNode = function (siteId) {
    const sites = this.map?.bombSites || [];
    const site = sites.find((s) => s.id === siteId) || sites[0];
    if (!site) return this.map?.getNearestNavNode?.(this.pos) || null;
    return this.map.getNearestNavNode(site.center);
};

// Nœuds de navigation proches d'un site C4 (pour disperser les bots autour)
BotAgent.prototype._nearSiteNavNodes = function (siteId, radius = 30) {
    const sites = this.map?.bombSites || [];
    const site = sites.find((s) => s.id === siteId) || sites[0];
    if (!site) return [];
    const ids = (this.map.navNodes || [])
      .filter((n) => Math.hypot(n.x - site.center.x, n.z - site.center.z) <= radius)
      .map((n) => n.id);
    if (!ids.length) {
      const nearest = this.map.getNearestNavNode(site.center);
      if (nearest) ids.push(nearest);
    }
    return ids;
};

BotAgent.prototype._chooseObjectiveNode = function (ctx) {
    const pickFrom = (list) => list[Math.floor(Math.random() * list.length)];
    if (ctx.bombState.planted) {
      return this._siteNavNode(ctx.bombState.siteId);
    }
    // POI de la carte courante, filtrés sur le graphe de navigation réel
    const mapPois = (ctx.poiNodes || []).filter((id) => this.map.navMap?.has(id));
    const roamPool = mapPois.length ? mapPois : (this.map.navNodes || []).map((n) => n.id);
    // Battle Royale : les bots se dispersent sur toute la carte (villes, plage, aéroport, collines)
    if (ctx.mode === 'br' || ctx.mode === 'duo' || this.team === 'BR') {
      if (!roamPool.length) return this.map.getNearestNavNode(this.pos);
      let pick = pickFrom(roamPool);
      if (pick === this.targetNodeId && roamPool.length > 1) {
        pick = roamPool[(roamPool.indexOf(pick) + 1) % roamPool.length];
      }
      return pick;
    }
    if (ctx.mode === 'tac') {
      // Antiterroriste : sites C4 résolus via le graphe de navigation de la carte
      // courante (les ids diffèrent entre Sable II et les cartes personnalisées).
      const targetSite = ctx.roundSiteTarget === 'A' ? 'A' : 'B';
      if (this.team === 'T') {
        if (this.hasBomb) return this._siteNavNode(targetSite);
        const pool = this._nearSiteNavNodes(targetSite);
        return pickFrom(pool.length ? pool : [this._siteNavNode(targetSite)]);
      }
      // CT : répartit la défense sur les deux sites
      const slot = this.id % 3;
      const site = slot === 1 ? (targetSite === 'A' ? 'B' : 'A') : targetSite;
      const pool = this._nearSiteNavNodes(site);
      return pickFrom(pool.length ? pool : [this._siteNavNode(site)]);
    }
    // Match à mort / Capture de drapeau : patrouille sur les POI de la carte
    if (!roamPool.length) return this.map.getNearestNavNode(this.pos);
    let pick = pickFrom(roamPool);
    if (pick === this.targetNodeId && roamPool.length > 1) {
      pick = roamPool[(roamPool.indexOf(pick) + 1) % roamPool.length];
    }
    return pick;
  };

BotAgent.prototype.update = function (dt, ctx) {
    if (this.mixer) {
      // LOD d'animation : à plus de 50 m du joueur, on anime à ~10 Hz au lieu de chaque frame
      if (ctx.playerPos && this.pos.distanceToSquared(ctx.playerPos) > 2500) {
        this._animAcc = (this._animAcc || 0) + dt;
        if (this._animAcc >= 0.1) {
          this.mixer.update(this._animAcc);
          this._animAcc = 0;
        }
      } else {
        this.mixer.update(dt);
      }
    }

    if (!this.alive) {
      if (!this.neonDisintegration && !this.actions.Death && this.deathTimer > 0 && this.deathTimer < 0.6) {
        this.deathTimer += dt;
        const p = Math.min(1, this.deathTimer / 0.38);
        this.group.rotation.x = -p * (Math.PI / 2);
        this.group.position.y = Math.max(0.18, this.pos.y * (1 - p));
      }
      return;
    }

    if (this.c4Pack) this.c4Pack.visible = this.hasBomb;
    this._loadoutTarget = null;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        if (this.matUniform) this.matUniform.emissive.setHex(0x000000);
        for (const m of this.tintMaterials) m.emissive.setHex(0x000000);
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0 && this.muzzleFlash) this.muzzleFlash.material.opacity = 0;
    }

    if (this.blindTimer > 0) this.blindTimer -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.burstPause > 0) this.burstPause -= dt;
    if (this.suppressed > 0) this.suppressed -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.ladderCooldown > 0) this.ladderCooldown -= dt;
    if (this._botLadderRepath > 0) this._botLadderRepath -= dt;
    if (this._ladderExploreTimer > 0) this._ladderExploreTimer -= dt;
    // Endurance de course tactique : recharge dès qu'elle n'est pas utilisée
    if (!this.tacSprintActive) {
      const tsCfg = GAME_CONFIG;
      this.tacSprintStamina = Math.min(
        tsCfg.tacSprintDuration,
        (this.tacSprintStamina ?? tsCfg.tacSprintDuration) + tsCfg.tacSprintRecharge * dt
      );
      if (this.tacSprintExhausted && this.tacSprintStamina >= tsCfg.tacSprintBotRestart) {
        this.tacSprintExhausted = false;
      }
    }
    if (this.coverCooldown > 0) this.coverCooldown -= dt;
    if (this.reviveCooldown > 0) this.reviveCooldown -= dt;
    if (this._mateLootCooldown > 0) this._mateLootCooldown -= dt;

    // Duo : coéquipier du joueur (même escouade) tant que le joueur est en vie
    const followPlayer = ctx.mode === 'duo' && this.squadId != null
      && this.squadId === ctx.playerSquadId && ctx.playerAlive !== false;
    const isMateActor = ctx.mode === 'duo' && this.squadId != null
      && this.squadId === ctx.playerSquadId;

    // Duo : si le coéquipier de binôme est mort (hors agonie), le survivant
    // peut le racheter à la boutique la plus proche dès qu'il a assez d'argent
    // (coéquipier du joueur, joueur lui-même, ou binômes de bots ennemis).
    let duoDeadMate = null;
    if (ctx.mode === 'duo' && this.squadId != null && this.alive && !this.downed
      && ctx.downedAllies?.length) {
      duoDeadMate = ctx.downedAllies.find((a) => a && a !== this
        && a.squadId === this.squadId && !a.alive && !a.downed) || null;
    }
    const buybackCost = GAME_CONFIG.buybackCost || 2000;
    let buybackStation = null;
    if (duoDeadMate && this.onGround && (this.money || 0) >= buybackCost
      && this.map?.buyStations?.length) {
      let bestBuyD = Infinity;
      for (const s of this.map.buyStations) {
        if (ctx.zone && Math.hypot(s.x - ctx.zone.center.x, s.z - ctx.zone.center.z) > Math.max(0, ctx.zone.radius - 4)) continue;
        const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
        if (d < bestBuyD) { bestBuyD = d; buybackStation = s; }
      }
    }

    // === À TERRE (agonie 10 s) : rampe lentement, peut être réanimé ===
    if (this.downed) {
      this.downedTimer -= dt;
      this.tacSprintActive = false;
      this.slideTimer = 0;
      this.enemyTarget = null;
      // Un coéquipier vivant à proximité tente de le réanimer
      let reviver = null;
      if (ctx.mode === 'duo' && this.squadId != null) {
        for (const a of ctx.downedAllies || []) {
          if (a === this || !a.alive || a.downed) continue;
          if (a.squadId !== this.squadId) continue;
          if (a.isPlayer) continue; // le joueur réanime manuellement (touche E/X)
          if (Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) < 2.2) { reviver = a; break; }
        }
      }
      if (reviver) {
        this.reviveProgress += dt / 3.0;
        if (this.reviveProgress >= 1) {
          this.revive(50);
          ctx.onBotRevived?.(this, reviver);
          return;
        }
      } else {
        this.reviveProgress = Math.max(0, this.reviveProgress - dt * 0.5);
      }
      // Rampe vers un allié ou s'éloigne du danger
      let mx = 0, mz = 0;
      const ally = (ctx.downedAllies || []).find((a) => a !== this && a.alive && !a.downed && a.squadId != null && a.squadId === this.squadId);
      if (ally) {
        const dx = ally.pos.x - this.pos.x, dz = ally.pos.z - this.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > 1.5) { mx = dx / d; mz = dz / d; }
      }
      if (mx || mz) {
        this.pos.x += mx * 1.35 * dt;
        this.pos.z += mz * 1.35 * dt;
        this.yaw = this._lerpAngle(this.yaw, Math.atan2(mx, mz), Math.min(1, dt * 5));
      }
      this.velY -= GAME_CONFIG.gravity * dt;
      this.pos.y += this.velY * dt;
      const colD = this.map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
      this.onGround = colD.onGround;
      if (colD.onGround) this.velY = 0;
      this.group.position.set(this.pos.x, this.pos.y - 0.55, this.pos.z);
      this.group.rotation.set(-0.35, this.yaw, 0);
      if (this.blobShadow) this.blobShadow.visible = false;
      // Le marqueur reste affiché pour permettre au joueur de retrouver son coéquipier à terre
      if (this.allyMarker) this.allyMarker.visible = this.alive;
      if (this.downedTimer <= 0) {
        this.die();
        ctx.onBotBleedOut?.(this);
      }
      return;
    }

    // Duo : le coéquipier saute à son tour de l'avion, chute librement en
    // formation souple devant-droite du joueur (allongé, tête vers la
    // trajectoire), ouvre sa propre voile puis atterrit près de lui.
    if (followPlayer && ctx.playerPos && !this._mateDropDone) {
      const ds = ctx.playerDropState;
      if (ds === 'plane') {
        if (this._mateDropPhase !== 'plane') {
          this._mateDrop = true;
          this._mateDropPhase = 'plane';
          this._mateDropCanopy = false;
          this._mateDropOpenTimer = -1;
          this._mateDropVX = 0;
          this._mateDropVZ = 0;
          this.parachuting = false;
          this.onGround = false;
          this.velY = 0;
          this.path = [];
          this.targetNodeId = null;
          this.enemyTarget = null;
          this._detectedEnemy = null;
          this.lastKnownEnemyPos = null;
          this.chaseTimer = 0;
          this.coverTimer = 0;
          this.coverPos = null;
          this.coverPath = null;
          this.slideTimer = 0;
          this.tacSprintActive = false;
          this.walkPhase = 0;
        }
        // Avion : le coéquipier est à bord avec le joueur
        this.group.visible = false;
        this.pos.set(ctx.playerPos.x, ctx.playerPos.y, ctx.playerPos.z);
        this.lastPos.copy(this.pos);
        this.lastLastPos.copy(this.pos);
        if (this.canopy) this.canopy.visible = false;
        if (this.blobShadow) this.blobShadow.visible = false;
        if (this.allyMarker) this.allyMarker.visible = false;
        this._playAnim?.('Idle');
        return;
      }
      if (!this._mateDropPhase || this._mateDropPhase === 'plane') {
        if (ds) {
          // Le joueur vient de sauter : le coéquipier est sorti juste avant
          // lui du fait de la vitesse de l'avion, donc un peu devant-droite
          // et légèrement en dessous, sans être collé à lui.
          this._mateDrop = true;
          this._mateDropPhase = 'freefall';
          this._mateDropCanopy = false;
          this._mateDropOpenTimer = -1;
          this.parachuting = false;
          this.onGround = false;
          this.path = [];
          this.targetNodeId = null;
          this.enemyTarget = null;
          this._detectedEnemy = null;
          this.lastKnownEnemyPos = null;
          this.chaseTimer = 0;
          this.coverTimer = 0;
          this.coverPos = null;
          this.coverPath = null;
          this.slideTimer = 0;
          this.tacSprintActive = false;
          this.walkPhase = 0;
          this.group.visible = true;
          const pyaw = ctx.playerYaw || 0;
          const fx = -Math.sin(pyaw), fz = -Math.cos(pyaw);
          const rx = Math.cos(pyaw), rz = -Math.sin(pyaw);
          const lead = 10 + Math.random() * 4;
          const side = 4.5 + Math.random() * 1.5;
          this.pos.set(
            ctx.playerPos.x + fx * lead + rx * side,
            ctx.playerPos.y - 1.2 - Math.random() * 1.2,
            ctx.playerPos.z + fz * lead + rz * side
          );
          this.velY = Number.isFinite(ctx.playerVelY) ? ctx.playerVelY : -DROP_CONFIG.freefallMinSpeed;
          this._mateDropVX = ctx.playerDropVX || 0;
          this._mateDropVZ = ctx.playerDropVZ || 0;
          this.yaw = Math.atan2(this._mateDropVX, this._mateDropVZ);
          this.lastPos.copy(this.pos);
          this.lastLastPos.copy(this.pos);
          if (this.canopy) this.canopy.visible = false;
          if (this.blobShadow) this.blobShadow.visible = false;
          if (this.allyMarker) {
            this.allyMarker.visible = this.alive;
            this.allyMarker.position.y = 2.75;
          }
        } else {
          // Le joueur est déjà au sol (pas de largage en cours)
          this._mateDrop = false;
          this._mateDropDone = true;
          this._mateDropPhase = null;
          this.group.visible = true;
          if (this.canopy) this.canopy.visible = false;
          if (this.allyMarker) this.allyMarker.visible = this.alive;
        }
      }
      if (this._mateDropPhase === 'freefall' || this._mateDropPhase === 'canopy') {
        this._updateMateDrop(dt, ctx);
        return;
      }
      if (this._mateDropPhase === 'landed') {
        if (ds) {
          // Coéquipier posé avant le joueur : il reste sur place et le regarde descendre
          this.parachuting = false;
          this.onGround = true;
          this.velY = 0;
          this._playAnim?.('Idle');
          if (this.blobShadow) this.blobShadow.visible = true;
          if (this.allyMarker) this.allyMarker.visible = this.alive;
          const dxp = ctx.playerPos.x - this.pos.x;
          const dzp = ctx.playerPos.z - this.pos.z;
          if (Math.hypot(dxp, dzp) > 0.2) {
            this.yaw = this._lerpAngle(this.yaw, Math.atan2(dxp, dzp), Math.min(1, dt * 6));
            this.group.rotation.set(0, this.yaw, 0);
          }
          this.group.position.copy(this.pos);
          return;
        }
        this._mateDrop = false;
        this._mateDropDone = true;
        this._mateDropPhase = null;
      }
    }

    // Largage en parachute : descente verticale verrouillée jusqu'au sol.
    // Tant que le bot est en l'air, il garde son pistolet de base : aucune
    // détection, aucun tir, aucun ramassage de butin ni changement d'arme.
    if (this.parachuting) {
      const fall = Math.abs(this.velY) * dt;
      const steps = Math.max(1, Math.min(24, Math.ceil(fall / 0.2)));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        this.pos.y += this.velY * sdt;
        const col = this.map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
        if (col.hitCeiling && this.velY > 0) this.velY = 0;
        if (col.onGround) {
          this.pos.y = col.groundY;
          this.parachuting = false;
          this.onGround = true;
          this.velY = 0;
          break;
        }
      }
      if (this.canopy) {
        if (this.parachuting && !this.canopy.visible) ctx.playParachuteOpened?.(this);
        this.canopy.visible = this.parachuting;
      }
      if (this.blobShadow) this.blobShadow.visible = false;
      this.group.position.copy(this.pos);
      this.group.rotation.set(0, this.yaw, 0);
      this.walkPhase = 0;
      this._playAnim('Idle');
      return;
    }

    // Un bot accroché à une échelle est verrouillé sur la montée/descente
    if (this.climbLadder) {
      this._updateBotLadder(dt, ctx);
      return;
    }

    // Régénération lente de la vie (style Warzone) après un délai sans dégât ; l'armure ne régénère pas
    this.timeSinceDamage += dt;
    if (this.hp < this.maxHp && this.timeSinceDamage >= GAME_CONFIG.healthRegenDelay) {
      this.hp = Math.min(this.maxHp, this.hp + GAME_CONFIG.healthRegenRate * dt);
    }
    // Blessé (< 40 % PV) : le bot fuit et cherche un couvert, même sans ennemi en vue
    const hurt = this.hp < this.maxHp * 0.4;
    this.fleeing = hurt;
    if (this.coverTimer > 0) {
      this.coverTimer -= dt;
      // Couvert terminé et plus blessé : on oublie l'ancien abri
      if (this.coverTimer <= 0 && !hurt) { this.coverPos = null; this.coverPath = null; }
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const w = WEAPONS[this.weaponId];
        const needed = w.magSize - this.mag;
        const take = Math.min(needed, this.reserve);
        this.mag += take;
        this.reserve -= take;
      }
    }

    // Pendant la phase d'achat et la fin de manche, les bots restent sur place
    if (ctx.phase === 'buy' || ctx.phase === 'post') {
      this.tacSprintActive = false;
      return;
    }

    // 1. Détection d'ennemis (ligne de vue + champ de vision / proximité)
    // Le test de ligne de vue est limité à ~6-8 Hz par bot pour épargner le CPU.
    // Un bot encore en l'air (largage parachute) ne détecte pas et ne tire pas.
    const eye = this.getEyePos(this._eyeTmp || (this._eyeTmp = new THREE.Vector3()));
    const eEyeTmp = this._eEyeTmp || (this._eEyeTmp = new THREE.Vector3());
    let bestEnemy = null;

    if (this.onGround && this.blindTimer <= 0.15) {
      this._detectTimer -= dt;
      const cached = this._detectedEnemy;
      if (this._detectTimer <= 0 || (cached && (!cached.alive || cached.downed))) {
        let bestDist = Infinity;
        this._detectedEnemy = null;
        for (const e of ctx.getEnemies(this.team, this)) {
          if (e.downed) continue;
          if (e.isPlayer) eEyeTmp.set(e.pos.x, e.pos.y + 1.45, e.pos.z);
          else e.getEyePos(eEyeTmp);
          const dist = eye.distanceTo(eEyeTmp);
          if (dist > 64) continue;
          if (!this.map.hasLineOfSight(eye, eEyeTmp)) continue;
          if (dist < bestDist) {
            bestDist = dist;
            this._detectedEnemy = e;
          }
        }
        this._detectTimer = 0.12 + Math.random() * 0.08;
      }
      if (this._detectedEnemy && this._detectedEnemy.alive && !this._detectedEnemy.downed) {
        const e = this._detectedEnemy;
        if (e.isPlayer) eEyeTmp.set(e.pos.x, e.pos.y + 1.45, e.pos.z);
        else e.getEyePos(eEyeTmp);
        const dist = eye.distanceTo(eEyeTmp);
        if (dist <= 64) {
          if (!this._bestEnemy) this._bestEnemy = { entity: null, eye: new THREE.Vector3(), dist: 0 };
          this._bestEnemy.entity = e;
          this._bestEnemy.eye.copy(eEyeTmp);
          this._bestEnemy.dist = dist;
          bestEnemy = this._bestEnemy;
        }
      }
    }

    if (bestEnemy) {
      if (this.enemyTarget !== bestEnemy.entity) {
        this.seeEnemyTimer = 0;
      }
      this.holdTimer = 0; // une cible visible interrompt la pause
      this.enemyTarget = bestEnemy.entity;
      this.lastKnownEnemyPos = bestEnemy.entity.pos.clone();
      this.seeEnemyTimer += dt;
      this.chaseTimer = 4; // continue la poursuite quelques secondes après perte de vue
    } else {
      this.enemyTarget = null;
      this.seeEnemyTimer = Math.max(0, this.seeEnemyTimer - dt * 1.5);
      this.chaseTimer = Math.max(0, (this.chaseTimer || 0) - dt);
    }

    // Tous les bots (y compris ennemis) posent leurs plaques d'armure comme
    // le joueur : 1 s par plaque, +50 armure jusqu'à 100, au calme.
    if (this.plateTimer > 0) {
      this.plateTimer -= dt;
      if (this.plateTimer <= 0) {
        this.plateTimer = 0;
        if (this.plates > 0 && this.armor < 100) {
          this.plates--;
          this.armor = Math.min(100, this.armor + 50);
          ctx.playBotPlate?.(this);
        }
      }
    } else if (!buybackStation && this.onGround && this.plates > 0 && this.armor < 100
      && this.timeSinceDamage >= 1.2 && this.reloadTimer <= 0
      && this.suppressed <= 0
      && this.plantProgress <= 0 && this.defuseProgress <= 0
      && (!bestEnemy || bestEnemy.dist > 30)) {
      this.plateTimer = GAME_CONFIG.plateTime;
      ctx.playBotPlateStart?.(this);
    }

    // 1bis. Ramassage de la C4 tombée (équipe T)
    if (this.team === 'T' && !this.hasBomb && ctx.bombState.dropped && !ctx.bombState.planted) {
      const dBomb = Math.hypot(ctx.bombState.pos.x - this.pos.x, ctx.bombState.pos.z - this.pos.z);
      if (dBomb < 1.8) {
        ctx.pickupBomb(this);
      }
    }

    // 1ter. Ramassage du butin à portée : meilleure arme ou munitions si réserve basse.
    // Pendant la trêve de largage, les bots ouvrent aussi les caisses pour changer d'arme.
    if (ctx.lootPickups && this.onGround) {
      for (const l of [...ctx.lootPickups]) {
        if (l.opened || !l.mesh) continue;
        const dx = l.mesh.position.x - this.pos.x;
        const dz = l.mesh.position.z - this.pos.z;
        const d2 = dx * dx + dz * dz;
        // Même hauteur que le butin (un bot en parachute ne ramasse pas en passant au-dessus)
        if (Math.abs((l.mesh.position.y || 0) - this.pos.y) > 1.2) continue;
        if (l.type === 'crate') {
          if (ctx.calmActive && d2 < 4.0) ctx.openCrate?.(this, l); // ~2 m
          continue;
        }
        if (d2 > 1.7) continue; // ~1.3 m
        if (l.type === 'plate') {
          // Tous les bots (coéquipier Duo et ennemis) prennent les plaques
          // dans leur stock (max 3) puis les posent une par une (1 s chacune).
          if ((this.plates || 0) >= 3) continue;
          this.plates = Math.min(3, (this.plates || 0) + (l.count || 1));
        } else if (l.type === 'weapon') {
          const w = WEAPONS[l.weaponId];
          if (!w || !this._wantsWeapon(w)) continue;
          this.weaponId = w.id;
          this.mag = Math.max(1, Math.min(w.magSize, l.mag ?? w.magSize));
          this.reserve = Math.max(0, l.reserve ?? w.reserveAmmo);
          this.reloadTimer = 0;
          // Le bot récupère aussi le skin de l'arme ramassée (et le rendra à sa mort)
          this.weaponSkin = l.skin || null;
          this.setWeaponSkin?.(this.weaponSkin);
          this._syncModelWeapon();
        } else if (l.type === 'ammo') {
          const w = WEAPONS[this.weaponId];
          if (!w || w.magSize <= 0 || this.reserve >= w.reserveAmmo * 0.6) continue;
          if (l.ammoType && w.ammoType && l.ammoType !== w.ammoType) continue;
          this.reserve = Math.min(w.reserveAmmo, this.reserve + Math.ceil(w.reserveAmmo * 0.5));
        } else {
          continue;
        }
        ctx.consumeLoot(l);
      }
    }

    // 1quater. Simulation du loadout (Battle Royale / Duo) : le bot se rend
    // à une boutique, appelle son largage de loadout puis ouvre la caisse
    // pour récupérer son arme principale et son skin éventuel.
    // Coéquipier Duo : il attend d'avoir assez d'argent puis demande son
    // propre largage (caisse partagée) et va la récupérer.
    const loadoutActive = !buybackStation && (ctx.mode === 'br' || ctx.mode === 'duo') && this.onGround
      && this.loadoutState && this.loadoutState !== 'done' && this.loadoutState !== 'none';
    if (loadoutActive) {
      if (this.loadoutState === 'wait') {
        if (isMateActor) {
          this.loadoutDelay -= dt;
          const cost = GAME_CONFIG.loadoutDropCost || 2500;
          if (this.loadoutDelay <= 0 && (this.money || 0) >= cost
            && !this.loadoutDrop && !this.loadoutDropPending) {
            if (ctx.requestMateLoadoutDrop?.(this)) {
              this.loadoutState = 'called';
              this.loadoutCallTimer = 0;
              this.loadoutStation = null;
            } else {
              this.loadoutDelay = 1.0;
            }
          }
        }
      } else if (this.loadoutDelay > 0) {
        this.loadoutDelay -= dt;
      } else if (this.loadoutState === 'seek') {
        this.loadoutSeekTimer += dt;
        const stations = (this.map.buyStations || []).filter((s) => {
          if (!ctx.zone) return true;
          return Math.hypot(s.x - ctx.zone.center.x, s.z - ctx.zone.center.z) <= Math.max(0, ctx.zone.radius - 4);
        });
        let station = null;
        let bestD = Infinity;
        for (const s of stations) {
          const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
          if (d < bestD) { bestD = d; station = s; }
        }
        // Au bout de ~10 à 17 s sans atteindre la boutique (chemin bloqué,
        // spawn éloigné), le bot simule l'appel radio de son largage depuis sa position.
        const forceCall = this.loadoutSeekTimer >= 10 + (this.id % 7) * 1.1;
        if (!station && !forceCall) {
          this.loadoutState = 'done';
        } else if (station && bestD <= 3.4 || forceCall) {
          if (ctx.requestBotLoadoutDrop?.(this, station)) {
            // Loadout ennemi appliqué directement (pas de caisse visible)
            this.loadoutState = 'done';
            this.loadoutCallTimer = 0;
            this.loadoutStation = null;
            this._loadoutTarget = null;
          } else {
            this.loadoutDelay = 0.4;
            this.loadoutSeekTimer = 10;
          }
        } else {
          this._loadoutTarget = station;
        }
      } else if (this.loadoutState === 'called') {
        this.loadoutCallTimer += dt;
        const drop = this.loadoutDrop;
        if (drop && drop.landed) {
          this.loadoutState = 'claim';
          this._loadoutTarget = drop.pos;
        } else if (drop) {
          this._loadoutTarget = drop.pos;
        } else if (this.loadoutCallTimer > 20) {
          if (isMateActor) {
            // Le largage n'a pas abouti : on récupère le budget et on retente
            this.loadoutState = 'wait';
            this.loadoutDelay = 2.0;
            this.money = Math.min(GAME_CONFIG.maxMoney,
              (this.money || 0) + (GAME_CONFIG.loadoutDropCost || 2500));
          } else {
            this.loadoutState = 'seek';
          }
          this.loadoutDropPending = false;
          this.loadoutStation = null;
          this.loadoutSeekTimer = 10;
        } else if (this.loadoutStation) {
          this._loadoutTarget = this.loadoutStation;
        }
      } else if (this.loadoutState === 'claim') {
        const drop = this.loadoutDrop;
        if (!drop) {
          this.loadoutState = isMateActor ? 'done' : 'seek';
        } else if (drop.landed) {
          this.loadoutClaimTimer += dt;
          const d = Math.hypot(drop.pos.x - this.pos.x, drop.pos.z - this.pos.z);
          if (d <= 2.6 || this.loadoutClaimTimer >= 10) {
            if (ctx.claimBotLoadoutDrop?.(this, drop)) this._loadoutTarget = null;
          } else {
            this._loadoutTarget = drop.pos;
          }
        } else {
          this.loadoutState = 'called';
          this._loadoutTarget = drop.pos;
        }
      }
    }

    // 2. Comportement bombe (planter / désamorcer)
    const siteAt = this.map.getBombSiteAt(this.pos);
    let busyWithBomb = false;

    if (this.team === 'T' && this.hasBomb && !ctx.bombState.planted && siteAt && (!bestEnemy || bestEnemy.dist > 14)) {
      busyWithBomb = true;
      this.plantProgress += dt / GAME_CONFIG.plantTime;
      if (this.plantProgress >= 1) {
        this.plantProgress = 0;
        ctx.plantBomb(this, siteAt.id);
      }
    } else {
      this.plantProgress = 0;
    }

    if (this.team === 'CT' && ctx.bombState.planted && !ctx.bombState.defused && (!bestEnemy || bestEnemy.dist > 12)) {
      const distBomb = this.pos.distanceTo(ctx.bombState.pos);
      if (distBomb < 3.0) {
        busyWithBomb = true;
        this.defuseProgress += dt / GAME_CONFIG.defuseTime;
        if (this.defuseProgress >= 1) {
          this.defuseProgress = 0;
          ctx.defuseBomb(this);
        }
      } else {
        this.defuseProgress = 0;
      }
    } else {
      this.defuseProgress = 0;
    }

    // 3. Mouvement tactique
    let moveX = 0;
    let moveZ = 0;
    let followingMove = false;
    let tacSprintWanted = false;
    const frameStartX = this.pos.x;
    const frameStartZ = this.pos.z;
    // Normales murales accumulées pendant le déplacement horizontal par
    // petits pas (conservées pour l'anti-blocage même si la résolution
    // verticale ne retrouve plus le contact une fois le bot repoussé).
    let preWallHit = false;
    let preWallNX = 0;
    let preWallNZ = 0;
    // Échelles : approche / descente d'un toit ; l'accroche est immédiate.
    let botLadderMove = null;
    if (!busyWithBomb) {
      const ladderCmd = this._updateBotLadderIntent(dt, ctx, bestEnemy, followPlayer);
      if (ladderCmd?.attach) {
        this._startBotLadder(ladderCmd.ladder, ladderCmd.dir);
        this._updateBotLadder(dt, ctx);
        return;
      }
      if (ladderCmd && (ladderCmd.mx || ladderCmd.mz)) botLadderMove = ladderCmd;
      else if (ladderCmd) botLadderMove = { mx: 0, mz: 0 };
    }

    // Duo : le coéquipier du joueur le suit en permanence (même en combat),
    // avec une distance de confort, un suivi souple (sans tremblement) et des
    // initiatives personnelles qu'il ne lâche pas au premier pas du joueur.
    let playerDist = followPlayer && ctx.playerPos
      ? Math.hypot(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z)
      : Infinity;
    // Trop loin (bloqué, téléporté par le gaz…) : réapparaît près du joueur
    if (followPlayer && !ctx.playerDropState && ctx.playerPos && playerDist > 55) {
      const ang = Math.random() * Math.PI * 2;
      this.pos.set(ctx.playerPos.x + Math.cos(ang) * 2.4, ctx.playerPos.y, ctx.playerPos.z + Math.sin(ang) * 2.4);
      this.velY = 0;
      this.path = [];
      this.targetNodeId = null;
      playerDist = 2.4;
    }
    // Place de formation : épaule avant-droite du joueur, plus éloignée pour ne
    // pas lui coller aux basques tout en restant dans son champ de vision (ou
    // sa position exacte s'il est à terre pour le réanimer).
    let followX = ctx.playerPos ? ctx.playerPos.x : 0;
    let followZ = ctx.playerPos ? ctx.playerPos.z : 0;
    if (followPlayer && ctx.playerPos && !ctx.playerDropState && !ctx.playerDowned) {
      const pyaw = ctx.playerYaw || 0;
      const pfx = -Math.sin(pyaw), pfz = -Math.cos(pyaw);
      const prx = Math.cos(pyaw), prz = -Math.sin(pyaw);
      const py = ctx.playerPos.y + 0.9;
      const slot = (rightOff, fwdOff) => {
        const sx = ctx.playerPos.x + prx * rightOff + pfx * fwdOff;
        const sz = ctx.playerPos.z + prz * rightOff + pfz * fwdOff;
        return this.map.pointBlocked(sx, py, sz) ? null : { x: sx, z: sz };
      };
      const pt = slot(MATE_FOLLOW.slotRight, MATE_FOLLOW.slotForward)
        || slot(3.2, 1.6) || slot(2.4, -1.0) || slot(2.0, 3.2) || slot(2.0, 0)
        || { x: ctx.playerPos.x, z: ctx.playerPos.z };
      followX = pt.x;
      followZ = pt.z;
    }
    const followDist = followPlayer && ctx.playerPos && !ctx.playerDropState
      ? Math.hypot(followX - this.pos.x, followZ - this.pos.z)
      : Infinity;

    // Initiative butin du coéquipier Duo : une fois lancé sur un butin utile
    // (meilleure arme, munitions, plaque), il termine tant que le joueur reste
    // dans sa laisse ; il ne change de cible ni ne s'interrompt à chaque pas.
    const mateLootAllowed = followPlayer && !ctx.playerDropState && ctx.playerPos
      && !ctx.playerDowned && this.onGround && ctx.lootPickups;
    let mateLoot = null;
    if (mateLootAllowed) {
      let target = this._mateLootTarget;
      if (target) {
        const lx = target.mesh ? target.mesh.position.x : this.pos.x;
        const lz = target.mesh ? target.mesh.position.z : this.pos.z;
        const valid = !target.opened && target.mesh && ctx.lootPickups.includes(target)
          && this._isUsefulLoot(target);
        const playerToLoot = Math.hypot(lx - ctx.playerPos.x, lz - ctx.playerPos.z);
        const selfToLoot = Math.hypot(lx - this.pos.x, lz - this.pos.z);
        if (!valid || playerToLoot > MATE_FOLLOW.lootLeash
          || playerDist > MATE_FOLLOW.lootLeash + 2 || selfToLoot > 26) {
          // Terminé (ramassé) : petite pause avant une nouvelle initiative ;
          // abandonné parce que le joueur s'éloigne : retour prioritaire.
          this._mateLootCooldown = Math.max(this._mateLootCooldown,
            target.opened ? 1.2 : MATE_FOLLOW.lootCooldown);
          this._mateLootTarget = null;
          target = null;
        }
      }
      if (target) {
        mateLoot = target;
      } else if (this._mateLootCooldown <= 0 && !bestEnemy && playerDist <= 12) {
        // Cherche une initiative utile proche, sans s'éloigner du joueur.
        let best = null;
        let bestScore = Infinity;
        for (const l of ctx.lootPickups) {
          if (!this._isUsefulLoot(l)) continue;
          const mx = l.mesh.position.x, mz = l.mesh.position.z;
          if (Math.abs((l.mesh.position.y || 0) - this.pos.y) > 1.2) continue;
          const dSelf = Math.hypot(mx - this.pos.x, mz - this.pos.z);
          if (dSelf > MATE_FOLLOW.lootRadius) continue;
          const dPlayer = Math.hypot(mx - ctx.playerPos.x, mz - ctx.playerPos.z);
          if (dPlayer > MATE_FOLLOW.lootPlayerRadius) continue;
          const score = dSelf + dPlayer * 0.25;
          if (score < bestScore) { bestScore = score; best = l; }
        }
        if (best) {
          this._mateLootTarget = best;
          this._mateLootTime = MATE_FOLLOW.lootMaxTime;
          mateLoot = best;
        }
      }
    } else {
      this._mateLootTarget = null;
    }
    const lootingMate = !!mateLoot && !ctx.playerDowned;
    // Coéquipier Duo : caisse de son propre loadout au sol à récupérer.
    const claimingMateDrop = !!(isMateActor && this.loadoutState === 'claim'
      && this.loadoutDrop && this.loadoutDrop.landed);
    // Course prioritaire (réanimation du joueur à terre, ou rattrapage > 28 m) :
    // navigation sans combat ni détour.
    const mateCatchUpOnly = followPlayer && !ctx.playerDropState && !!ctx.playerPos
      && (ctx.playerDowned ? playerDist > MATE_FOLLOW.rescueRange : playerDist >= 28);

    // Poursuite souple de la place de formation : vitesse proportionnelle à
    // l'écart avec une zone morte (plus de vitesse plancher ni d'aller-retour),
    // et petit recul si le joueur s'approche trop près. Désactivée pendant une
    // initiative butin (hors combat) ou une course prioritaire. Si sa caisse de
    // loadout est au sol, il va l'ouvrir en priorité (même en combat).
    let mateMoveX = 0;
    let mateMoveZ = 0;
    let mateDesiredSpeed = 0;
    let mateFollowSpeed = -1;
    if (followPlayer && !ctx.playerDropState && ctx.playerPos && !ctx.playerDowned
      && playerDist < 28 && (claimingMateDrop || !(lootingMate && !bestEnemy))) {
      if (claimingMateDrop) {
        const dx = this.loadoutDrop.pos.x - this.pos.x;
        const dz = this.loadoutDrop.pos.z - this.pos.z;
        const dd = Math.hypot(dx, dz);
        if (dd > 0.5) {
          const sp = Math.min(MATE_FOLLOW.maxSpeed, Math.max(1.8, dd * 3.4));
          mateMoveX = dx / dd;
          mateMoveZ = dz / dd;
          mateDesiredSpeed = sp;
          mateFollowSpeed = sp;
        }
      } else {
        let vx = 0;
        let vz = 0;
        const pdx = this.pos.x - ctx.playerPos.x;
        const pdz = this.pos.z - ctx.playerPos.z;
        const pd = Math.hypot(pdx, pdz) || 1;
        if (playerDist < MATE_FOLLOW.minPlayerDist) {
          const push = Math.min(6, (MATE_FOLLOW.minPlayerDist - playerDist) * 4.5);
          vx += (pdx / pd) * push;
          vz += (pdz / pd) * push;
        }
        const sdx = followX - this.pos.x;
        const sdz = followZ - this.pos.z;
        const sd = Math.hypot(sdx, sdz);
        if (sd > MATE_FOLLOW.deadZone) {
          const pull = Math.min(MATE_FOLLOW.maxSpeed,
            (sd - MATE_FOLLOW.deadZone) * MATE_FOLLOW.gain);
          vx += (sdx / sd) * pull;
          vz += (sdz / sd) * pull;
        }
        const sp = Math.hypot(vx, vz);
        if (sp > 0.08) {
          const capped = Math.min(MATE_FOLLOW.maxSpeed, sp);
          const scale = Math.min(1, capped / Math.max(0.5, this.speed));
          mateMoveX = (vx / sp) * scale;
          mateMoveZ = (vz / sp) * scale;
          mateDesiredSpeed = capped;
          mateFollowSpeed = capped;
        }
      }
    }

    if (!busyWithBomb) {
      if (buybackStation && duoDeadMate) {
        const bd = Math.hypot(buybackStation.x - this.pos.x, buybackStation.z - this.pos.z);
        if (bd <= 3.4 && ctx.buybackSquadmate?.(this, duoDeadMate, buybackStation)) {
          buybackStation = null;
          duoDeadMate = null;
        }
      }
      const rushingToRevive = ctx.mode === 'duo' && this.squadId != null &&
        this.squadId === ctx.playerSquadId && ctx.playerDowned;
      if (bestEnemy && this.blindTimer <= 0.2 && !rushingToRevive && !mateCatchUpOnly && !buybackStation) {
        // Oriente vers l'ennemi + léger strafe tactique
        const dx = bestEnemy.eye.x - this.pos.x;
        const dz = bestEnemy.eye.z - this.pos.z;
        const targetYaw = Math.atan2(dx, dz);
        this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 10));
        const targetPitch = Math.atan2(bestEnemy.eye.y - eye.y, Math.max(0.01, Math.hypot(dx, dz)));
        this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);

        if (followPlayer) {
          // Coéquipier Duo : garde sa place de formation en douceur tout en
          // visant et tirant (pas de strafe/radial ni de couverture, qui le
          // faisaient alterner sans cesse entre deux directions).
          if (mateDesiredSpeed > 0.08) {
            moveX = mateMoveX;
            moveZ = mateMoveZ;
            followingMove = true;
          }
        } else {
          // Gestion de la distance + strafe : garde une distance de combat,
          // recule quand il est blessé ou en rechargement, et cherche une couverture.
          const dist = bestEnemy.dist;
          const preferred = 14;
          let radial = 0;
          if (dist < preferred - 5) radial = -1;        // trop près : recule
          else if (dist > preferred + 10) radial = 1;   // trop loin : avance
          const needCover = hurt || this.reloadTimer > 0 || this.suppressed > 0;
          if (needCover && this.coverTimer <= 0 && this.coverCooldown <= 0 && !followPlayer) {
            // Blessé : privilégie un bâtiment proche (plus sûr qu'une caisse) ;
            // sinon couvert local (mur/caisse), puis repli dans un bâtiment.
            let cp = null;
            let cpPath = null;
            if (hurt) {
              const bcp = this._findBuildingCoverPoint(bestEnemy.entity.pos, bestEnemy.eye);
              if (bcp) { cp = bcp; cpPath = bcp.path; }
            }
            if (!cp) cp = this._findCoverPoint(bestEnemy.entity.pos, bestEnemy.eye);
            if (!cp) {
              const bcp = this._findBuildingCoverPoint(bestEnemy.entity.pos, bestEnemy.eye);
              if (bcp) { cp = bcp; cpPath = bcp.path; }
            }
            if (cp) {
              this.coverPos = cp;
              this.coverPath = cpPath;
              this.coverTimer = hurt ? 4.0 : 2.6;
              this.coverCooldown = 4.5;
            } else {
              this.coverCooldown = 1.2;
            }
          }

          const fwdX = Math.sin(this.yaw);
          const fwdZ = Math.cos(this.yaw);
          const rightX = Math.cos(this.yaw);
          const rightZ = -Math.sin(this.yaw);

          if (this.coverPos && this.coverTimer > 0 && !followPlayer) {
            // File vers la couverture (mur / caisse / intérieur de bâtiment)
            const dir = this._coverMoveDir();
            if (dir) {
              moveX = dir.x;
              moveZ = dir.z;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 9));
              if (hurt || this.suppressed > 0) tacSprintWanted = true;
            } else {
              // À couvert : recharge / reprend son souffle en restant plaqué
              moveX = rightX * this.strafeDir * 0.15;
              moveZ = rightZ * this.strafeDir * 0.15;
            }
          } else {
            if (needCover) radial = -1;
            this.strafeTimer -= dt;
            if (this.strafeTimer <= 0 || (this.suppressed > 0 && this.strafeTimer < 0.4)) {
              this.strafeDir = -this.strafeDir;
              this.strafeTimer = (this.suppressed > 0 ? 0.35 : 0.9) + Math.random() * 0.8;
            }
            const strafeScale = dist < 18 ? 0.6 : 0.45;
            moveX += fwdX * radial * 0.8 + rightX * this.strafeDir * strafeScale;
            moveZ += fwdZ * radial * 0.8 + rightZ * this.strafeDir * strafeScale;
          }
        }

        // Tir par rafales si délai de réaction écoulé (pas de tir pendant la
        // pose d'une plaque d'armure, comme le joueur)
        if (
          this.plateTimer <= 0 &&
          this.seeEnemyTimer >= this.diff.reactionTime &&
          this.fireCooldown <= 0 &&
          this.reloadTimer <= 0 &&
          this.burstPause <= 0
        ) {
          if (this.mag <= 0) {
            if (this.reserve > 0) {
              const rw = WEAPONS[this.weaponId];
              this.reloadTimer = rw.reloadTime;
              ctx.playBotReload?.(this, rw);
            }
          } else {
            if (this.burstLeft <= 0) this.burstLeft = this.diff.burstLen;
            this._shootAt(bestEnemy, ctx);
            this.burstLeft--;
            if (this.burstLeft <= 0) {
              this.burstPause = this.diff.burstPause * (0.7 + Math.random() * 0.6);
            }
          }
        }
      } else {
        // Navigation par waypoints
        this.burstLeft = 0;
        this.pathRecalcTimer -= dt;
        this.pitch += (0 - this.pitch) * Math.min(1, dt * 5);

        // Butin utile le plus proche (meilleure arme ou munitions si réserve basse).
        // Pendant la trêve de largage, les caisses deviennent l'objectif prioritaire.
        let lootTarget = null;
        if (ctx.lootPickups) {
          let bestD2 = 22 * 22;
          let bestCrateD2 = 45 * 45;
          for (const l of ctx.lootPickups) {
            if (l.opened || !l.mesh) continue;
            const d2 = (l.mesh.position.x - this.pos.x) ** 2 + (l.mesh.position.z - this.pos.z) ** 2;
            if (l.type === 'crate') {
              if (ctx.calmActive && d2 < bestCrateD2) {
                bestCrateD2 = d2;
                lootTarget = l;
              }
              continue;
            }
            if (d2 >= bestD2) continue;
            if (l.type === 'weapon') {
              const w = WEAPONS[l.weaponId];
              if (!w || !this._wantsWeapon(w)) continue;
            } else if (l.type === 'ammo') {
              const w = WEAPONS[this.weaponId];
              if (!w || w.magSize <= 0 || this.reserve >= w.reserveAmmo * 0.6) continue;
              if (l.ammoType && w.ammoType && l.ammoType !== w.ammoType) continue;
            } else if (l.type === 'plate') {
              if ((this.plates || 0) >= 3) continue;
            } else {
              continue;
            }
            bestD2 = d2;
            lootTarget = l;
          }
        }

        const bombDroppedForT = this.team === 'T' && !this.hasBomb && ctx.bombState.dropped && !ctx.bombState.planted;
        const distDropped = bombDroppedForT
          ? Math.hypot(ctx.bombState.pos.x - this.pos.x, ctx.bombState.pos.z - this.pos.z)
          : Infinity;

        // Le coéquipier Duo ignore la recherche de butin générique : il gère
        // ses propres initiatives encadrées par la laisse autour du joueur.
        if (followPlayer) lootTarget = null;

        const ctf = ctx.mode === 'ctf' ? ctx.ctf : null;
        if (buybackStation) {
          // Duo : file à la boutique la plus proche pour racheter son
          // coéquipier mort (joueur, coéquipier ou binôme adverse).
          followingMove = true;
          mateFollowSpeed = Math.min(11, Math.max(7.5, this.speed * 1.8));
          const bdx = buybackStation.x - this.pos.x;
          const bdz = buybackStation.z - this.pos.z;
          const bd = Math.hypot(bdx, bdz) || 1;
          if (bd < 28) {
            moveX = bdx / bd;
            moveZ = bdz / bd;
            this.yaw = this._lerpAngle(this.yaw, Math.atan2(bdx, bdz), Math.min(1, dt * 8));
            this.path = [];
            this.targetNodeId = null;
          } else {
            const stationNode = this.map.getNearestNavNode(buybackStation);
            if (this.targetNodeId !== stationNode || !this.path.length) {
              this.targetNodeId = stationNode;
              this.path = this.map.findPath(this.pos, stationNode);
            }
            if (this.path.length <= 1) {
              this.path = [new THREE.Vector3(buybackStation.x, 0, buybackStation.z)];
            }
          }
        } else if (followPlayer && !ctx.playerDropState && ctx.playerPos) {
          if (ctx.playerDowned && playerDist > MATE_FOLLOW.rescueRange) {
            // Réanimation : fonce sur le joueur, sans initiative ni combat.
            followingMove = true;
            if (playerDist < 28) {
              const dx = ctx.playerPos.x - this.pos.x;
              const dz = ctx.playerPos.z - this.pos.z;
              const d = Math.hypot(dx, dz) || 1;
              moveX = dx / d;
              moveZ = dz / d;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
              this.path = [];
              this.targetNodeId = null;
            } else {
              const followNode = this.map.getNearestNavNode(ctx.playerPos);
              if (this.targetNodeId !== followNode || !this.path.length) {
                this.targetNodeId = followNode;
                this.path = this.map.findPath(this.pos, followNode);
              }
              if (this.path.length <= 1) {
                this.path = [new THREE.Vector3(ctx.playerPos.x, 0, ctx.playerPos.z)];
              }
            }
          } else if (ctx.playerDowned) {
            // À portée de réanimation : reste auprès de lui et le regarde.
            this.path = [];
            this.targetNodeId = null;
            const dxp = ctx.playerPos.x - this.pos.x;
            const dzp = ctx.playerPos.z - this.pos.z;
            if (Math.hypot(dxp, dzp) > 0.05) {
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dxp, dzp), Math.min(1, dt * 6));
            }
          } else if (playerDist >= 28) {
            // Rattrapage : navigation prioritaire pour contourner les bâtiments.
            followingMove = true;
            const followNode = this.map.getNearestNavNode(ctx.playerPos);
            if (this.targetNodeId !== followNode || !this.path.length) {
              this.targetNodeId = followNode;
              this.path = this.map.findPath(this.pos, followNode);
            }
            if (this.path.length <= 1) {
              this.path = [new THREE.Vector3(followX, 0, followZ)];
            }
          } else if (claimingMateDrop) {
            // Va ouvrir sa caisse de loadout personnel au sol.
            this.path = [];
            this.targetNodeId = null;
            if (mateDesiredSpeed > 0.08) {
              moveX = mateMoveX;
              moveZ = mateMoveZ;
              followingMove = true;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(mateMoveX, mateMoveZ), Math.min(1, dt * 8));
            }
          } else if (lootingMate && mateLoot) {
            // Initiative : ramasse le butin engagé (meilleure arme, munitions,
            // plaque) puis revient en formation ; il continue même si le joueur
            // se déplace tant que celui-ci reste dans la laisse.
            this._mateLootTime -= dt;
            if (this._mateLootTime <= 0) {
              this._mateLootTarget = null;
              this._mateLootCooldown = MATE_FOLLOW.lootCooldown;
              this.path = [];
              this.targetNodeId = null;
            } else {
              const lp = mateLoot.mesh.position;
              const lootNode = this.map.getNearestNavNode(lp);
              if (this.targetNodeId !== lootNode || !this.path.length) {
                this.targetNodeId = lootNode;
                this.path = this.map.findPath(this.pos, lootNode);
              }
              if (this.path.length <= 1) {
                this.path = [new THREE.Vector3(lp.x, 0, lp.z)];
              }
            }
          } else {
            // Suivi souple de la place de formation (zone morte + vitesse
            // proportionnelle), ou repos tourné dans la direction du joueur.
            this.path = [];
            this.targetNodeId = null;
            if (mateDesiredSpeed > 0.08) {
              moveX = mateMoveX;
              moveZ = mateMoveZ;
              followingMove = true;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(mateMoveX, mateMoveZ), Math.min(1, dt * 6));
            } else {
              const faceYaw = ctx.playerYaw ?? this.yaw;
              this.yaw = this._lerpAngle(this.yaw, faceYaw, Math.min(1, dt * 3));
              this.walkPhase = 0;
            }
          }
        } else if (ctf) {
          // Capture de drapeau : fonce sur le drapeau adverse, puis rapporte-le
          const own = this.team === 'CT' ? ctf.ct : ctf.t;
          const enemy = this.team === 'CT' ? ctf.t : ctf.ct;
          if (this.carryingFlag) {
            const dx = own.home.x - this.pos.x;
            const dz = own.home.z - this.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            if (d < 3.0) ctx.captureFlag?.(this);
            tacSprintWanted = true;
            const directDist = this.map?.arena ? 10 : 28;
            if (d < directDist) {
              moveX = dx / d;
              moveZ = dz / d;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
              this.path = [];
              this.targetNodeId = null;
            } else {
              // Loin de la base : passe par le graphe de navigation pour
              // contourner les bâtiments au lieu de foncer en ligne droite.
              const homeNode = this.map.getNearestNavNode({ x: own.home.x, z: own.home.z });
              if (this.targetNodeId !== homeNode || !this.path.length) {
                this.targetNodeId = homeNode;
                this.path = this.map.findPath(this.pos, homeNode);
              }
              if (this.path.length <= 1) this.path = [new THREE.Vector3(own.home.x, 0, own.home.z)];
            }
          } else {
            const tx = enemy.pos.x;
            const tz = enemy.pos.z;
            const dx = tx - this.pos.x;
            const dz = tz - this.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            if (d < 2.0) ctx.pickupFlag?.(this);
            const approachDist = this.map?.arena ? 12 : 32;
            if (d < approachDist) {
              moveX = dx / d;
              moveZ = dz / d;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
              this.path = [];
              this.targetNodeId = null;
            } else {
              const flagNode = this.map.getNearestNavNode({ x: tx, z: tz });
              if (this.targetNodeId !== flagNode || !this.path.length) {
                this.targetNodeId = flagNode;
                this.path = this.map.findPath(this.pos, flagNode);
              }
              if (this.path.length <= 1) this.path = [new THREE.Vector3(tx, 0, tz)];
            }
          }
        } else if (bombDroppedForT && distDropped < 12) {
          // Fonce directement sur la C4 tombée pour la récupérer
          if (distDropped > 0.05) {
            moveX = (ctx.bombState.pos.x - this.pos.x) / distDropped;
            moveZ = (ctx.bombState.pos.z - this.pos.z) / distDropped;
            this.yaw = this._lerpAngle(this.yaw, Math.atan2(moveX, moveZ), Math.min(1, dt * 8));
          }
          this.path = [];
          this.targetNodeId = null;
        } else if (ctx.zone && Math.hypot(this.pos.x - ctx.zone.center.x, this.pos.z - ctx.zone.center.z) > ctx.zone.radius - 5) {
          // Battle Royale : le gaz se referme, on file vers le cercle sûr. Chaque bot
          // vise un point proche de lui à l'intérieur du cercle (pas le centre exact)
          // pour éviter que tout le monde se regroupe au même endroit.
          tacSprintWanted = true;
          const dxEdge = this.pos.x - ctx.zone.center.x;
          const dzEdge = this.pos.z - ctx.zone.center.z;
          const dEdge = Math.hypot(dxEdge, dzEdge) || 1;
          const innerRadius = Math.max(0, ctx.zone.radius - 14);
          const targetX = ctx.zone.center.x + (dxEdge / dEdge) * innerRadius;
          const targetZ = ctx.zone.center.z + (dzEdge / dEdge) * innerRadius;
          const zoneNode = this.map.getNearestNavNode({ x: targetX, z: targetZ });
          if (this.targetNodeId !== zoneNode || !this.path.length) {
            this.targetNodeId = zoneNode;
            this.path = this.map.findPath(this.pos, zoneNode);
          }
          if (!this.path.length) {
            // Graphe de navigation coupé : cap direct vers l'intérieur du cercle
            const dx = targetX - this.pos.x;
            const dz = targetZ - this.pos.z;
            const dist = Math.hypot(dx, dz) || 1;
            moveX = dx / dist;
            moveZ = dz / dist;
            this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
          }
        } else if (this.coverPos && (this.coverTimer > 0 || hurt)) {
          // Repli / couvert sans ennemi en vue : termine sa course vers l'abri
          // (y compris en entrant dans un bâtiment) et y reste.
          const dir = this._coverMoveDir();
          if (dir) {
            moveX = dir.x;
            moveZ = dir.z;
            this.yaw = this._lerpAngle(this.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 9));
            if (hurt) tacSprintWanted = true;
          } else {
            // À couvert : reste plaqué et surveille la dernière position ennemie
            if (this.lastKnownEnemyPos) {
              const lx = this.lastKnownEnemyPos.x - this.pos.x;
              const lz = this.lastKnownEnemyPos.z - this.pos.z;
              if (Math.hypot(lx, lz) > 0.1) {
                this.yaw = this._lerpAngle(this.yaw, Math.atan2(lx, lz), Math.min(1, dt * 4));
              }
            }
            this.walkPhase = 0;
          }
          this.path = [];
          this.targetNodeId = null;
        } else if (hurt && this.lastKnownEnemyPos && this.coverCooldown <= 0) {
          // Blessé sans couvert actif : cherche un abri (bâtiment proche en
          // priorité, sinon mur/caisse) par rapport à la dernière position
          // connue de l'ennemi, puis y file en course tactique.
          const threatEye = this._threatEyeTmp || (this._threatEyeTmp = new THREE.Vector3());
          threatEye.set(this.lastKnownEnemyPos.x, this.lastKnownEnemyPos.y + 1.4, this.lastKnownEnemyPos.z);
          let cp = this._findBuildingCoverPoint(this.lastKnownEnemyPos, threatEye);
          let cpPath = cp ? cp.path : null;
          if (!cp) cp = this._findCoverPoint(this.lastKnownEnemyPos, threatEye);
          if (cp) {
            this.coverPos = cp;
            this.coverPath = cpPath;
            this.coverTimer = 4.0;
            this.coverCooldown = 5.0;
            const dir = this._coverMoveDir();
            if (dir) {
              moveX = dir.x;
              moveZ = dir.z;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 9));
            }
            tacSprintWanted = true;
            this.path = [];
            this.targetNodeId = null;
          } else {
            this.coverCooldown = 1.2;
          }
        } else if (this.chaseTimer > 0 && this.lastKnownEnemyPos) {
          // Poursuite : rejoint la dernière position connue de l'ennemi
          if (Math.hypot(this.lastKnownEnemyPos.x - this.pos.x, this.lastKnownEnemyPos.z - this.pos.z) > 5) {
            tacSprintWanted = true;
          }
          const chaseNode = this.map.getNearestNavNode(this.lastKnownEnemyPos);
          if (this.targetNodeId !== chaseNode || !this.path.length) {
            this.targetNodeId = chaseNode;
            this.path = this.map.findPath(this.pos, chaseNode);
          }
          if (this.path.length <= 1) {
            // Déjà sur le nœud visé : cap direct sur la position exacte
            this.path = [new THREE.Vector3(this.lastKnownEnemyPos.x, 0, this.lastKnownEnemyPos.z)];
          }
        } else if (this._loadoutTarget) {
          // Objectif loadout : boutique (appel du largage) ou caisse à ouvrir
          const tgt = this._loadoutTarget;
          const dx = tgt.x - this.pos.x;
          const dz = tgt.z - this.pos.z;
          const dist = Math.hypot(dx, dz) || 1;
          if (dist < 12) {
            if (dist > 0.6) {
              moveX = dx / dist;
              moveZ = dz / dist;
              this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
            }
            this.path = [];
            this.targetNodeId = null;
          } else {
            const loadoutNode = this.map.getNearestNavNode(tgt);
            if (this.targetNodeId !== loadoutNode || !this.path.length) {
              this.targetNodeId = loadoutNode;
              this.path = this.map.findPath(this.pos, loadoutNode);
            }
            if (this.path.length <= 1) {
              this.path = [new THREE.Vector3(tgt.x, 0, tgt.z)];
            }
          }
        } else if (lootTarget) {
          // Va chercher le butin utile repéré
          const lootNode = this.map.getNearestNavNode(lootTarget.mesh.position);
          if (this.targetNodeId !== lootNode || !this.path.length) {
            this.targetNodeId = lootNode;
            this.path = this.map.findPath(this.pos, lootNode);
          }
          if (this.path.length <= 1) {
            this.path = [new THREE.Vector3(lootTarget.mesh.position.x, 0, lootTarget.mesh.position.z)];
          }
        } else {
          if (bombDroppedForT) {
            tacSprintWanted = true;
            const bombNode = this.map.getNearestNavNode(ctx.bombState.pos);
            if (this.targetNodeId !== bombNode || !this.path.length) {
              this.targetNodeId = bombNode;
              this.path = this.map.findPath(this.pos, bombNode);
            }
          } else if (ctx.bombState.planted) {
            tacSprintWanted = true;
            const bombNode = this._siteNavNode(ctx.bombState.siteId);
            if (this.targetNodeId !== bombNode || !this.path.length) {
              this.targetNodeId = bombNode;
              this.path = this.map.findPath(this.pos, bombNode);
            }
          } else if (this.holdTimer > 0) {
            // Pause sur place : le bot observe les environs avant de repartir
            this.holdTimer = Math.max(0, this.holdTimer - dt);
            this.yaw = this._lerpAngle(this.yaw, this.holdYaw, Math.min(1, dt * 1.6));
            this.walkPhase = 0;
          } else if (followPlayer) {
            // Près du joueur : reste dans les parages au lieu de repartir vers un POI
            this.path = [];
            this.targetNodeId = null;
          } else {
            // Navigation vers un objectif / patrouille : course tactique possible
            tacSprintWanted = true;
            if (!this.path.length || this.pathRecalcTimer <= 0) {
              this.targetNodeId = this._chooseObjectiveNode(ctx);
              this.path = this.map.findPath(this.pos, this.targetNodeId);
              this.pathRecalcTimer = 6 + Math.random() * 5;
            }
          }
        }

        // Suivi du chemin courant (objectif, bombe ou repli dans la zone)
        if (this.path.length > 0) {
          const wp = this.path[0];
          const dx = wp.x - this.pos.x;
          const dz = wp.z - this.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.8) {
            this.path.shift();
            // Arrivé à destination : pause d'observation avant de repartir
            if (!this.path.length && this.holdTimer <= 0) {
              this.holdTimer = 1.2 + Math.random() * 2.2;
              this.holdYaw = this.yaw + (Math.random() - 0.5) * 2.2;
            }
          } else {
            moveX = dx / dist;
            moveZ = dz / dist;
            const targetYaw = Math.atan2(dx, dz);
            this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 6.5));
          }
        }
      }

      if (botLadderMove) {
        moveX = botLadderMove.mx;
        moveZ = botLadderMove.mz;
        this.slideTimer = 0;
      }

      // Anti-blocage : sauter par-dessus un muret bas, sinon glisser le long de
      // l'obstacle (côté tenu) tant que le passage n'est pas réellement libéré.
      const movedDist = Math.hypot(this.pos.x - this.lastLastPos.x, this.pos.z - this.lastLastPos.z);
      const wantLen = Math.hypot(moveX, moveZ);
      const movedSpeed = movedDist / Math.max(dt, 1e-4);
      const expectedSpeed = this.speed * Math.max(0.12, Math.min(1, wantLen)) * (this.blindTimer > 0 ? 0.55 : 1);
      const blockedNow = wantLen > 0.25 && movedSpeed < expectedSpeed * 0.22;
      const fx = wantLen > 0.05 ? moveX / wantLen : 0;
      const fz = wantLen > 0.05 ? moveZ / wantLen : 0;
      const hitWall = !!(this._wallHit && (this._wallNX || this._wallNZ));
      const pushingWall = hitWall && wantLen > 0.25 && fx * this._wallNX + fz * this._wallNZ < -0.06;
      const WALL_SLIDE_GRACE = 0.14;
      this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
      this.wallMemoryTimer = Math.max(0, (this.wallMemoryTimer || 0) - dt);

      let gliding = false;
      let gx = 0;
      let gz = 0;

      if (this.avoidTimer > 0) {
        // Glissement en cours : contact mural retrouvé → on prolonge et on
        // épouse la nouvelle face (angle de mur, coin) en gardant le sens de
        // marche ; plus de contact pendant la grâce → l'obstacle est passé.
        if (hitWall) {
          if (this.wallNX * this._wallNX + this.wallNZ * this._wallNZ < 0.88) {
            const oldTx = -this.wallNZ * this.wallSide;
            const oldTz = this.wallNX * this.wallSide;
            const newTx = -this._wallNZ;
            const newTz = this._wallNX;
            if (oldTx * newTx + oldTz * newTz < 0) this.wallSide = -this.wallSide;
            this.wallNX = this._wallNX;
            this.wallNZ = this._wallNZ;
          }
          this.avoidTimer = WALL_SLIDE_GRACE;
          this.wallMemoryTimer = 0.9;
        } else {
          this.avoidTimer -= dt;
        }
        const pushDot = fx * this.wallNX + fz * this.wallNZ;
        if (wantLen <= 0.25 || (this.enemyTarget && pushDot > 0.12)) {
          this.avoidTimer = 0; // cap libéré : reprise de la marche normale
        } else {
          if (this.avoidTimer <= 0) {
            // Plus de contact depuis la grâce : on ne reprend le cap que si la
            // suite du trajet est réellement praticable ; sinon on finit de
            // longer le mur / d'arrondir le coin (évite de re-foncer dedans).
            this.avoidTimer = this._glideExitClear(fx, fz) ? 0 : 0.1;
          }
          if (this.avoidTimer > 0) {
            const tx = -this.wallNZ * this.wallSide;
            const tz = this.wallNX * this.wallSide;
            // Contact : légère pression vers la face pour rester plaqué.
            // Sans contact (bout de mur / coin convexe) : on recourbe franchement
            // vers l'obstacle pour épouser le contour au lieu de filer tout droit.
            const inward = hitWall ? 0.05 : 0.6;
            gx = tx - this.wallNX * inward;
            gz = tz - this.wallNZ * inward;
            const gl = Math.hypot(gx, gz) || 1;
            gx /= gl;
            gz /= gl;
            this.avoidDirX = tx;
            this.avoidDirZ = tz;
            gliding = true;
          }
        }
      }

      const memSameWall = hitWall && this.wallMemoryTimer > 0 &&
        this.wallNX * this._wallNX + this.wallNZ * this._wallNZ > 0.6;

      if (!gliding && this.avoidTimer <= 0 && this.onGround && wantLen > 0.25 && (pushingWall || blockedNow)) {
        // Obstacle devant : laisse une fraction de seconde pour sauter un
        // muret bas, sinon démarre le contournement le long de la face.
        this.stuckTimer += dt;
        // Recontact du même mur juste après l'avoir quitté (angle) : on
        // enchaîne le contournement sans à-coup ni changement de côté.
        if (memSameWall && this.stuckTimer < 0.2) this.stuckTimer = 0.2;
        let hopped = false;
        if (this.jumpCooldown <= 0 && this.stuckTimer > 0.08) {
          const lowHit = this.map.raycastColliders({ x: this.pos.x, y: this.pos.y + 0.35, z: this.pos.z }, { x: fx, y: 0, z: fz }, 1.0) < 1.0;
          const highHit = lowHit && this.map.raycastColliders({ x: this.pos.x, y: this.pos.y + 1.5, z: this.pos.z }, { x: fx, y: 0, z: fz }, 0.95) < 0.95;
          if (lowHit && !highHit) {
            this.velY = GAME_CONFIG.jumpVelocity;
            this.onGround = false;
            this.jumpCooldown = 1.1;
            this.stuckTimer = 0;
            hopped = true;
          }
        }
        if (!hopped && this.stuckTimer > 0.1) {
          this.stuckTimer = 0;
          let nx = hitWall ? this._wallNX : -fx;
          let nz = hitWall ? this._wallNZ : -fz;
          const nl = Math.hypot(nx, nz) || 1;
          nx /= nl;
          nz /= nl;
          const tx = -nz;
          const tz = nx; // tangente côté +1
          const along = fx * tx + fz * tz;
          let side;
          if (memSameWall) {
            side = this.wallSide || 1;
          } else if (Math.abs(along) > 0.2) {
            // Approche oblique : on continue dans le sens naturel du cap
            side = along > 0 ? 1 : -1;
          } else {
            // Face à face : côté le plus court pour trouver le bout du mur
            // (ou une ouverture), sinon le plus dégagé, sinon le côté tenu.
            const probe = (sx, sz) => this.map.raycastColliders(
              { x: this.pos.x, y: this.pos.y + 0.9, z: this.pos.z }, { x: sx, y: 0, z: sz }, 2.6
            );
            const freePlus = probe(tx * 0.85 + fx * 0.5, tz * 0.85 + fz * 0.5);
            const freeMinus = probe(-tx * 0.85 + fx * 0.5, -tz * 0.85 + fz * 0.5);
            const sampleY = this.pos.y + 0.9;
            const wallEnd = (sx, sz) => {
              for (let d = 0.8; d <= 8; d += 0.8) {
                if (!this.map.pointBlocked(this.pos.x + sx * d - nx * 0.55, sampleY, this.pos.z + sz * d - nz * 0.55)) return d;
              }
              return 8;
            };
            const endPlus = wallEnd(tx, tz);
            const endMinus = wallEnd(-tx, -tz);
            if (endPlus < endMinus - 0.4) side = 1;
            else if (endMinus < endPlus - 0.4) side = -1;
            else if (Math.abs(freePlus - freeMinus) > 0.3) side = freePlus > freeMinus ? 1 : -1;
            else side = this.wallSide || this.strafeDir || 1;
          }
          this.wallNX = nx;
          this.wallNZ = nz;
          this.wallSide = side;
          this.avoidDirX = tx * side;
          this.avoidDirZ = tz * side;
          this.avoidTimer = WALL_SLIDE_GRACE;
          this.wallMemoryTimer = 0.9;
          gx = tx * side - nx * 0.05;
          gz = tz * side - nz * 0.05;
          const gl = Math.hypot(gx, gz) || 1;
          gx /= gl;
          gz /= gl;
          gliding = true;
        }
      } else if (!gliding) {
        this.stuckTimer = Math.max(0, this.stuckTimer - dt * 3);
      }

      if (gliding) {
        const scale = Math.min(1, wantLen);
        moveX = gx * scale;
        moveZ = gz * scale;
        if (!this.enemyTarget) {
          this.yaw = this._lerpAngle(this.yaw, Math.atan2(gx, gz), Math.min(1, dt * 9));
        }
      }
      this.lastLastPos.copy(this.pos);

      // Anti-blocage lourd : toujours bloqué après plus d'une seconde de
      // contournement → on inverse le sens et on recalcule le chemin.
      if (blockedNow) this.longStuck = (this.longStuck || 0) + dt;
      else this.longStuck = Math.max(0, (this.longStuck || 0) - dt * 2.5);
      if (this.longStuck > 1.4) {
        this.longStuck = 0;
        this.avoidTimer = 0;
        this.stuckTimer = 0;
        this.wallSide = -(this.wallSide || this.strafeDir || 1);
        if (!this.enemyTarget) {
          // Navigation : oublie le chemin courant pour repartir sur une nouvelle route
          this.path = [];
          this.targetNodeId = null;
          this.coverPath = null;
        }
      }

      // Glissade (slide) : déclenchée sous le feu, pendant la course tactique
      // ou parfois en combat, comme le joueur (même durée/impulsion/décélération).
      if (this.slideTimer > 0) {
        const cfg = GAME_CONFIG;
        this.slideTimer = Math.max(0, this.slideTimer - dt);
        const k = Math.max(0, this.slideTimer / cfg.slideDuration);
        const dx = this.slideVX * (0.35 + 0.65 * k) * dt;
        const dz = this.slideVZ * (0.35 + 0.65 * k) * dt;
        // Déplacement horizontal par petits pas (évite de traverser les murs fins)
        const hSteps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.22));
        const startX = this.pos.x;
        const startZ = this.pos.z;
        for (let s = 0; s < hSteps; s++) {
          this.pos.x += dx / hSteps;
          this.pos.z += dz / hSteps;
          const col = this.map.resolvePosition(this.pos, 0.42, 1.26, this.velY);
          if (col.hitCeiling && this.velY > 0) this.velY = 0;
          if (col.onGround) this.onGround = col.onGround;
        }
        const moved = Math.hypot(this.pos.x - startX, this.pos.z - startZ);
        // Contre un mur : la glissade s'arrête au lieu de glisser sur place
        if (moved < Math.hypot(dx, dz) * 0.25) this.slideTimer = 0;
        if (this.slideTimer <= 0) {
          this.slideVX = 0;
          this.slideVZ = 0;
        }
        this.walkPhase += dt * 6;
      } else {
        // Déplacement physique
        const cfg = GAME_CONFIG;
        const movingFinal = Math.hypot(moveX, moveZ) > 0.05;
        if (movingFinal) {
          const len = Math.hypot(moveX, moveZ);
          // Course tactique temporaire (comme le joueur) : déclenchée
          // uniquement dans les situations utiles, avec endurance limitée,
          // recharge progressive et épuisement (pas de spam permanent).
          const canTacSprint = this.onGround && len > 0.5 && this.slideTimer <= 0
            && this.plateTimer <= 0 && this.plantProgress <= 0 && this.defuseProgress <= 0;
          if (this.tacSprintActive) {
            if (!tacSprintWanted || !canTacSprint) {
              this.tacSprintActive = false;
            } else {
              this.tacSprintStamina = Math.max(0, this.tacSprintStamina - dt);
              if (this.tacSprintStamina <= 0) {
                this.tacSprintActive = false;
                this.tacSprintExhausted = true;
              }
            }
          } else if (tacSprintWanted && canTacSprint && !this.tacSprintExhausted
            && this.tacSprintStamina >= cfg.tacSprintBotRestart) {
            this.tacSprintActive = true;
          }
          const tacMult = this.tacSprintActive ? cfg.tacSprintBotSpeedMult : 1;
          // Objectif loadout : petit sprint pour rejoindre la boutique / la caisse
          const loadoutRun = this._loadoutTarget && !this.enemyTarget ? 1.55 : 1;
          // La vitesse suit l'amplitude du vecteur : un strafe léger reste lent
          let speedNow = this.speed * Math.min(1, len) * (this.blindTimer > 0 ? 0.55 : 1) * tacMult * loadoutRun;
          // Coéquipier Duo : poursuite souple (vitesse proportionnelle calculée
          // pour la place de formation, sans plancher → pas de tremblement),
          // ou accélération de rattrapage / réanimation.
          if (followingMove) {
            if (mateFollowSpeed >= 0) {
              speedNow = mateFollowSpeed;
            } else {
              const followSpeed = Math.min(14.8, 10.6 + Math.max(0, followDist - 0.7) * 0.6);
              speedNow = Math.max(speedNow, followSpeed * Math.min(1, len));
            }
          }
          const dirX = moveX / len;
          const dirZ = moveZ / len;
          // Glissade seulement quand c'est utile : sous le feu (vient d'être
          // touché / supprimé) ou en retraite blessé vers un abri en course
          // tactique. Jamais en simple navigation, ni en suivi Duo tranquille.
          // Cooldown long (slideBotCooldown) pour éviter tout spam de glissade.
          const underFire = this.suppressed > 0;
          const retreating = hurt && this.tacSprintActive && !followPlayer;
          const canSlide = !botLadderMove && this.slideCooldown <= 0 && this.onGround && len > 0.5
            && speedNow >= cfg.slideMinSpeed && (underFire || retreating);
          const slideChance = underFire ? 2.6 : retreating ? 1.2 : 0;
          if (canSlide && Math.random() < dt * slideChance) {
            this.slideTimer = cfg.slideDuration;
            const slideSpeed = Math.max(speedNow, cfg.slideMinSpeed) * cfg.slideSpeedMult * 1.15;
            this.slideVX = dirX * slideSpeed;
            this.slideVZ = dirZ * slideSpeed;
            this.slideCooldown = cfg.slideDuration + cfg.slideBotCooldown + Math.random() * 3;
            this.tacSprintActive = false;
            this.stepTimer = 0.42;
            ctx.playBotSlide?.(this);
          } else {
            // Déplacement horizontal par petits pas (≤ 0,22 m) : aux vitesses
            // de poursuite Duo / course tactique, un pas unique pouvait couper
            // les angles des murs et des objets fins.
            const moveDx = dirX * speedNow * dt;
            const moveDz = dirZ * speedNow * dt;
            const hSteps = Math.max(1, Math.ceil(Math.hypot(moveDx, moveDz) / 0.22));
            for (let s = 0; s < hSteps; s++) {
              this.pos.x += moveDx / hSteps;
              this.pos.z += moveDz / hSteps;
              const colH = this.map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
              if (colH.hit) {
                preWallHit = true;
                preWallNX += colH.hitNX;
                preWallNZ += colH.hitNZ;
              }
              if (colH.hitCeiling && this.velY > 0) this.velY = 0;
            }
          }

          this.walkPhase += dt * (this.tacSprintActive ? 14 : 9);
          this.stepTimer -= dt;
          if (this.stepTimer <= 0) {
            this.stepTimer = this.tacSprintActive ? 0.27 : 0.42;
            // Pas de bruit de pas si le bot pousse contre un mur sans avancer
            if (this.onGround && movedSpeed > 0.35) ctx.playBotFootstep(this);
          }
        } else {
          this.tacSprintActive = false;
          this.walkPhase = 0;
        }
      }

    } else {
      // Immobile pendant la pose / le désamorçage : pas d'animation de course
      this.tacSprintActive = false;
      this.walkPhase = 0;
    }

    // Gravité & collisions par petits pas (évite de traverser les toits/planchers)
    if (!this.onGround && this.velY < -DROP_CONFIG.botDescentSpeed) {
      this.velY = -DROP_CONFIG.botDescentSpeed;
    }
    this.velY -= GAME_CONFIG.gravity * dt;
    const fall = Math.abs(this.velY) * dt;
    const steps = Math.max(1, Math.min(12, Math.ceil(fall / 0.2)));
    const sdt = dt / steps;
    const bodyH = this.slideTimer > 0 ? 1.26 : 1.8;
    let wallHit = preWallHit;
    let wallNX = preWallNX;
    let wallNZ = preWallNZ;
    for (let s = 0; s < steps; s++) {
      this.pos.y += this.velY * sdt;
      const col = this.map.resolvePosition(this.pos, 0.42, bodyH, this.velY);
      if (col.hit) {
        wallHit = true;
        wallNX += col.hitNX;
        wallNZ += col.hitNZ;
      }
      if (col.hitCeiling && this.velY > 0) {
        this.velY = 0;
        break;
      }
      this.onGround = col.onGround;
      if (col.onGround) { this.velY = 0; break; }
    }
    this._wallHit = wallHit;
    const wallLen = Math.hypot(wallNX, wallNZ);
    if (wallHit && wallLen > 1e-6) {
      this._wallNX = wallNX / wallLen;
      this._wallNZ = wallNZ / wallLen;
    }
    // Vitesse réellement parcourue après collisions (évite l'animation de course
    // sur place quand le bot est plaqué contre un obstacle)
    const actualSpeed = Math.hypot(this.pos.x - frameStartX, this.pos.z - frameStartZ) / Math.max(dt, 1e-4);
    if (actualSpeed < 0.06 && this.slideTimer <= 0) this.walkPhase = 0;
    if (this.canopy) {
      const showCanopy = !this.onGround && this.pos.y > 1.0;
      if (showCanopy && !this.canopy.visible && this.velY < 0) ctx.playParachuteOpened?.(this);
      this.canopy.visible = showCanopy;
    }

    // Animation jambes (fallback) ou clips GLB + position visuelle
    if (this.leftLeg && this.rightLeg) {
      const swing = Math.sin(this.walkPhase) * 0.45;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else if (this.mixer) {
      const isMoving = this.walkPhase !== 0;
      if (!this.onGround) this._playAnim('Idle');
      else if (this.tacSprintActive && this.actions.Run_Gun && isMoving) this._playAnim('Run_Gun');
      else if (this.enemyTarget && this.actions.Walk_Shoot && isMoving) this._playAnim('Walk_Shoot');
      else if (this.enemyTarget && this.actions.Idle_Shoot) this._playAnim('Idle_Shoot');
      else if (isMoving && this.actions.Run_Gun) this._playAnim('Run_Gun');
      else if (isMoving && this.actions.Walk) this._playAnim('Walk');
      else this._playAnim('Idle');
      // Course tactique : animation de course plus rapide
      if (this.actions.Run_Gun) this.actions.Run_Gun.timeScale = this.tacSprintActive ? 1.3 : 1;
    }
    if (this.slideTimer > 0) {
      // Glissade : le bot se baisse, recule le buste et garde son élan
      const k = Math.min(1, this.slideTimer / GAME_CONFIG.slideDuration);
      const roll = Math.sin(Math.min(1, k) * Math.PI) * 0.04;
      this._sprintLean = 0;
      this.group.position.set(this.pos.x, this.pos.y - 0.38 * k, this.pos.z);
      this.group.rotation.set(-0.62 * k, this.yaw, roll);
    } else {
      // Course tactique : léger buste penché vers l'avant (transition douce)
      const leanTarget = this.tacSprintActive ? 0.11 : 0;
      this._sprintLean = THREE.MathUtils.lerp(this._sprintLean || 0, leanTarget, Math.min(1, dt * 10));
      this.group.position.copy(this.pos);
      this.group.rotation.set(this._sprintLean, this.yaw, 0);
    }
    if (this.blobShadow) {
      this.blobShadow.visible = this.onGround && !this.downed;
      // Le blob reste plaqué au sol sous le bot
      this.blobShadow.position.y = 0.025 - (this.onGround ? 0 : 0);
    }
    if (this.allyMarker) {
      this.allyMarker.visible = this.alive;
      this.allyMarker.position.y = 2.75 + Math.sin(performance.now() * 0.004) * 0.08;
      // Taille constante à l'écran (sizeAttenuation: false) + léger battement
      const s = 0.055 * (1 + Math.sin(performance.now() * 0.006) * 0.12);
      this.allyMarker.scale.set(s, s, 1);
    }
  };

// Échelle du toit sur laquelle se trouve le bot (d'après l'emprise du toit),
// ou null s'il est au sol.
BotAgent.prototype._findBotRoofLadder = function (pos) {
    let best = null;
    let bestD = Infinity;
    for (const l of this.map?.ladders || []) {
      if (Math.abs(pos.y - l.roofY) > 1.05 && Math.abs(pos.y - l.exitY) > 1.05) continue;
      if (pos.x < l.roofMinX - 0.5 || pos.x > l.roofMaxX + 0.5
        || pos.z < l.roofMinZ - 0.5 || pos.z > l.roofMaxZ + 0.5) continue;
      const d = Math.hypot(pos.x - l.exitX, pos.z - l.exitZ);
      if (d < bestD) { bestD = d; best = l; }
    }
    return best;
  };

// Choisit l'échelle qui mène au toit où se trouve la cible (position au-dessus).
BotAgent.prototype._pickBotLadderForRoof = function (targetY, targetPos) {
    const ladders = this.map?.ladders || [];
    let best = null;
    let bestScore = Infinity;
    for (const l of ladders) {
      if (Math.abs(l.roofY - targetY) > 2.5) continue;
      if (Math.abs(this.pos.y - l.baseY) > 1.8) continue;
      if (targetPos && (targetPos.x < l.roofMinX - 1.6 || targetPos.x > l.roofMaxX + 1.6
        || targetPos.z < l.roofMinZ - 1.6 || targetPos.z > l.roofMaxZ + 1.6)) continue;
      const dBase = Math.hypot(this.pos.x - l.x, this.pos.z - l.z);
      const dExit = targetPos ? Math.hypot(l.exitX - targetPos.x, l.exitZ - targetPos.z) : 0;
      const score = dBase + dExit * 0.35;
      if (score < bestScore) { bestScore = score; best = l; }
    }
    return best;
  };

// Décide si le bot doit approcher une échelle, monter vers une cible sur un
// toit, redescendre d'un toit ou explorer une échelle proche.
// Retourne { attach, ladder, dir } pour s'accrocher, { mx, mz } pour diriger,
// ou null pour laisser l'IA normale agir.
BotAgent.prototype._updateBotLadderIntent = function (dt, ctx, bestEnemy, followPlayer) {
    const map = this.map;
    const ladders = map?.ladders;
    if (!ladders || !ladders.length) return null;

    // 1) Déjà sur un toit desservi par une échelle : combattre/suivre sur le
    // toit si la cible y est, sinon rejoindre le haut de l'échelle et descendre.
    const roofLadder = this._findBotRoofLadder(this.pos);
    if (roofLadder) {
      if (!this.onGround) return null;
      this._roofTime = (this._roofTime || 0) + dt;
      const roofY = roofLadder.roofY;
      const sameEnemy = !!(bestEnemy && bestEnemy.entity.pos.y > roofY - 1.2);
      const samePlayer = !!(followPlayer && ctx.playerPos && ctx.playerPos.y > roofY - 1.2);
      const chaseSame = !!(this.chaseTimer > 0 && this.lastKnownEnemyPos
        && this.lastKnownEnemyPos.y > roofY - 1.2);
      if (sameEnemy || samePlayer || chaseSame) return null;
      const enemyBelow = !!(bestEnemy && bestEnemy.entity.pos.y < roofY - 1.2);
      const playerBelow = !!(followPlayer && ctx.playerPos && ctx.playerPos.y < roofY - 1.2);
      const chaseBelow = !!(this.chaseTimer > 0 && this.lastKnownEnemyPos
        && this.lastKnownEnemyPos.y < roofY - 1.2);
      if (!(enemyBelow || playerBelow || chaseBelow || this._roofTime > (this._roofStay || 1.8))) {
        return { mx: 0, mz: 0 };
      }
      if (this.ladderCooldown > 0) return { mx: 0, mz: 0 };
      const dx = roofLadder.exitX - this.pos.x;
      const dz = roofLadder.exitZ - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.95) return { attach: true, ladder: roofLadder, dir: -1 };
      this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
      return { mx: dx / dist, mz: dz / dist };
    }
    this._roofTime = 0;
    if (!this.onGround) return null;

    // 2) Une cible est au-dessus (joueur/ennemi/dernière position connue sur un toit)
    let targetPos = null;
    if (bestEnemy && bestEnemy.entity.pos.y > this.pos.y + 1.4) targetPos = bestEnemy.entity.pos;
    else if (followPlayer && ctx.playerPos && ctx.playerPos.y > this.pos.y + 1.4) targetPos = ctx.playerPos;
    else if (!followPlayer && this.chaseTimer > 0 && this.lastKnownEnemyPos
      && this.lastKnownEnemyPos.y > this.pos.y + 1.4) targetPos = this.lastKnownEnemyPos;

    let ladder = null;
    let exploring = false;
    if (targetPos) {
      ladder = this._pickBotLadderForRoof(targetPos.y, targetPos);
      if (!ladder) return null;
      this._exploreLadder = null;
    } else {
      // 3) Exploration occasionnelle d'une échelle proche (hors suivi Duo)
      if (this._exploreLadder) {
        const l = this._exploreLadder;
        const near = Math.hypot(this.pos.x - l.x, this.pos.z - l.z) < 6
          && Math.abs(this.pos.y - l.baseY) < 1.6;
        if (!followPlayer && near && this.ladderCooldown <= 0 && this.hp >= this.maxHp * 0.4) {
          ladder = l;
          exploring = true;
        } else {
          this._exploreLadder = null;
        }
      }
      if (!ladder && !followPlayer && this._ladderExploreTimer <= 0 && this.ladderCooldown <= 0
        && this.hp >= this.maxHp * 0.4 && this.plateTimer <= 0
        && this.plantProgress <= 0 && this.defuseProgress <= 0 && !bestEnemy) {
        let best = null;
        let bestD = 5.5;
        for (const l of ladders) {
          if (Math.abs(this.pos.y - l.baseY) > 1.6) continue;
          const d = Math.hypot(this.pos.x - l.x, this.pos.z - l.z);
          if (d < bestD) { bestD = d; best = l; }
        }
        if (best) {
          ladder = best;
          exploring = true;
          this._exploreLadder = best;
          this._ladderExploreTimer = 16 + Math.random() * 22;
        } else {
          this._ladderExploreTimer = 2 + Math.random() * 3;
        }
      }
    }
    if (!ladder) return null;

    // 4) Approche du pied de l'échelle
    const dCenter = Math.hypot(this.pos.x - ladder.x, this.pos.z - ladder.z);
    if (dCenter < 1.15 && Math.abs(this.pos.y - ladder.baseY) < 1.5) {
      if (exploring) this._roofStay = 1.4 + Math.random() * 2.4;
      return { attach: true, ladder, dir: 1 };
    }
    if (this._ladderGoalLadder !== ladder) {
      this._ladderGoalLadder = ladder;
      this._botLadderPath = null;
      this._botLadderRepath = 0;
      this._botLadderApproachTime = 0;
    }
    this._botLadderApproachTime += dt;
    if (this._botLadderApproachTime > 12) {
      this._exploreLadder = null;
      this._ladderGoalLadder = null;
      this._botLadderPath = null;
      return null;
    }
    const ax = ladder.x - ladder.inX * 0.25;
    const az = ladder.z - ladder.inZ * 0.25;
    if ((!this._botLadderPath || !this._botLadderPath.length)
      && Math.hypot(this.pos.x - ax, this.pos.z - az) < 4
      && map.isWalkClear(this.pos, ax, az, 0.42, 0.3)) {
      const dx = ax - this.pos.x;
      const dz = az - this.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
      return { mx: dx / d, mz: dz / d };
    }
    if (!this._botLadderPath || !this._botLadderPath.length || this._botLadderRepath <= 0) {
      let path;
      if (map.isWalkClear(this.pos, ax, az, 0.42, 0.3)) {
        path = [new THREE.Vector3(ax, ladder.baseY, az)];
      } else {
        const approachPos = { x: ax, y: ladder.baseY, z: az };
        let node = map.getNearestNavNode(approachPos);
        const nd = node && map.navMap?.get(node);
        if (nd && !map.isWalkClear(approachPos, nd.x, nd.z, 0.42, 0.3)) {
          let bestD = Infinity;
          for (const n of map.navNodes || []) {
            const d2 = (n.x - ax) ** 2 + (n.z - az) ** 2;
            if (d2 >= bestD) continue;
            if (!map.isWalkClear(approachPos, n.x, n.z, 0.42, 0.3)) continue;
            bestD = d2;
            node = n.id;
          }
        }
        path = map.findPath(this.pos, node) || [];
        path.push(new THREE.Vector3(ax, ladder.baseY, az));
      }
      this._botLadderPath = path;
      this._botLadderRepath = 2.5;
    }
    const path = this._botLadderPath;
    while (path.length > 1) {
      const wp = path[0];
      if (Math.hypot(wp.x - this.pos.x, wp.z - this.pos.z) < 0.85) path.shift();
      else break;
    }
    let tx = ax, tz = az;
    if (path.length) {
      const wp = path[0];
      if (path.length === 1 && Math.hypot(wp.x - ladder.x, wp.z - ladder.z) < 1.5) {
        tx = ladder.x; tz = ladder.z;
      } else {
        tx = wp.x; tz = wp.z;
      }
    }
    if (dCenter < 2.4) { tx = ladder.x; tz = ladder.z; }
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    this.yaw = this._lerpAngle(this.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
    return { mx: dx / d, mz: dz / d };
  };

BotAgent.prototype._startBotLadder = function (ladder, dir) {
    this.climbLadder = ladder;
    this.climbDir = dir;
    this.onGround = false;
    this.velY = 0;
    this.slideTimer = 0;
    this.slideVX = 0;
    this.slideVZ = 0;
    this._botLadderPath = null;
    this._ladderGoalLadder = null;
    this._exploreLadder = null;
    this._roofTime = 0;
    this._ladderSoundDir = 0;
    this._ladderSoundDist = 0;
    if (dir < 0) this.pos.y = ladder.topY - 0.06;
    this.walkPhase = 0;
  };

BotAgent.prototype._updateBotLadder = function (dt, ctx = null) {
    const l = this.climbLadder;
    if (!l) return;
    const dir = this.climbDir || 1;
    this.velY = 0;
    this.onGround = false;
    this.pos.x += (l.x - this.pos.x) * Math.min(1, dt * 14);
    this.pos.z += (l.z - this.pos.z) * Math.min(1, dt * 14);
    const prevY = this.pos.y;
    this.pos.y += dir * GAME_CONFIG.ladderSpeed * 0.88 * dt;
    // Son métallique d'échelle spatialisé (seulement près du joueur) :
    // premier appui / changement de sens puis tous les 1,7 m.
    const movedY = Math.abs(this.pos.y - prevY);
    if (movedY > 0.0005) {
      if (this._ladderSoundDir !== dir) {
        this._ladderSoundDir = dir;
        this._ladderSoundDist = 0;
        ctx?.playBotLadder?.(this, dir < 0);
      } else {
        this._ladderSoundDist = (this._ladderSoundDist || 0) + movedY;
        if (this._ladderSoundDist > 1.7) {
          this._ladderSoundDist = 0;
          ctx?.playBotLadder?.(this, dir < 0);
        }
      }
    }
    this.walkPhase += dt * 8;
    this.yaw = this._lerpAngle(this.yaw, Math.atan2(l.inX, l.inZ), Math.min(1, dt * 10));
    if (dir > 0 && this.pos.y >= l.topY - 0.05) {
      // Haut de l'échelle : passage sur le toit
      this.pos.set(l.exitX, l.exitY, l.exitZ);
      this.onGround = true;
      this.climbLadder = null;
      this.climbDir = 0;
      this.ladderCooldown = 2.0;
      this._roofTime = 0;
      this._roofStay = 1.5 + Math.random() * 2.4;
      this._ladderExploreTimer = Math.max(this._ladderExploreTimer || 0, 8);
      this.path = [];
      this.targetNodeId = null;
      this._botLadderPath = null;
      this._ladderGoalLadder = null;
      this.velY = 0;
    } else if (dir < 0 && this.pos.y <= l.baseY + 0.01) {
      // Bas de l'échelle : pose au sol
      this.pos.x = l.x;
      this.pos.z = l.z;
      this.pos.y = l.baseY;
      this.onGround = true;
      this.climbLadder = null;
      this.climbDir = 0;
      this.ladderCooldown = 2.0;
      this._roofTime = 0;
      this.path = [];
      this.targetNodeId = null;
      this._botLadderPath = null;
      this._ladderGoalLadder = null;
      this.velY = 0;
    }
    // Animation et position visuelle
    if (this.leftLeg && this.rightLeg) {
      const swing = Math.sin(this.walkPhase) * 0.45;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else if (this.mixer) {
      if (!this.onGround) this._playAnim('Walk');
      else this._playAnim('Idle');
    }
    this._sprintLean = 0;
    this.group.position.copy(this.pos);
    this.group.rotation.set(0, this.yaw, 0);
    if (this.blobShadow) this.blobShadow.visible = false;
    if (this.allyMarker) this.allyMarker.visible = this.alive;
    this.lastPos.copy(this.pos);
    this.lastLastPos.copy(this.pos);
  };

// Largage Duo : physique propre du coéquipier (chute libre allongée en
// formation souple, ouverture de sa voile, glisse vers le point de poser
// estimé du joueur puis atterrissage près de lui).
BotAgent.prototype._updateMateDrop = function (dt, ctx) {
    const cfg = DROP_CONFIG;
    const map = this.map;
    const ds = ctx.playerDropState;
    const ppos = ctx.playerPos;
    const pyaw = ctx.playerYaw || 0;
    const pfx = -Math.sin(pyaw), pfz = -Math.cos(pyaw);
    const prx = Math.cos(pyaw), prz = -Math.sin(pyaw);
    const ground = Math.max(0, map.surfaceHeightAt(this.pos.x, this.pos.z, this.pos.y + 0.2, 0.42));
    const alt = Math.max(0, this.pos.y - ground);

    if (this._mateDropPhase === 'freefall') {
      // Ouverture de la voile : altitude de déploiement automatique, ou peu
      // après celle du joueur s'il a ouvert la sienne plus tôt.
      if (ds === 'canopy' && this._mateDropOpenTimer < 0) this._mateDropOpenTimer = 0.65;
      if (this._mateDropOpenTimer >= 0) this._mateDropOpenTimer -= dt;
      if (alt <= cfg.autoDeployAltitude * 0.9
        || (this._mateDropOpenTimer >= 0 && this._mateDropOpenTimer <= 0)) {
        this._mateDropPhase = 'canopy';
        this._mateDropCanopy = true;
        this.velY = Math.max(this.velY, -cfg.chuteFallSpeed);
        if (this.canopy) this.canopy.visible = true;
        ctx.playParachuteOpened?.(this);
      }
    }

    if (this._mateDropPhase === 'freefall') {
      // Formation souple devant-droite et un peu sous le joueur, en suivant sa
      // vitesse de glissement pour rester naturellement dans son champ de vision.
      const tx = ppos.x + pfx * 10 + prx * 5;
      const tz = ppos.z + pfz * 10 + prz * 5;
      const cx = Math.max(-7, Math.min(7, (tx - this.pos.x) * 0.55));
      const cz = Math.max(-7, Math.min(7, (tz - this.pos.z) * 0.55));
      let desVX = (ctx.playerDropVX || 0) + cx;
      let desVZ = (ctx.playerDropVZ || 0) + cz;
      const hs = Math.hypot(desVX, desVZ);
      if (hs > 25) { desVX *= 25 / hs; desVZ *= 25 / hs; }
      const kh = Math.min(1, dt * 2.4);
      this._mateDropVX += (desVX - this._mateDropVX) * kh;
      this._mateDropVZ += (desVZ - this._mateDropVZ) * kh;
      const pv = Number.isFinite(ctx.playerVelY) ? ctx.playerVelY : -cfg.freefallMinSpeed;
      const dyCorr = Math.max(-8, Math.min(8, ((ppos.y - 2.5) - this.pos.y) * 0.8));
      const desVY = Math.max(-cfg.freefallMaxSpeed, Math.min(-8, pv + dyCorr));
      this.velY += (desVY - this.velY) * Math.min(1, dt * 2.4);
    } else if (this._mateDropPhase === 'canopy') {
      // Voile : vise le point de poser estimé du joueur, décalé sur sa droite.
      const pGround = Math.max(0, map.surfaceHeightAt(ppos.x, ppos.z, ppos.y + 0.2, 0.42));
      const pAlt = Math.max(0, ppos.y - pGround);
      let tRemain = 0;
      if (ds === 'canopy') tRemain = pAlt / cfg.chuteFallSpeed;
      else if (ds === 'freefall') {
        const ffTime = Math.max(0, pAlt - cfg.autoDeployAltitude)
          / Math.max(18, Math.abs(ctx.playerVelY || 20));
        tRemain = ffTime + cfg.autoDeployAltitude / cfg.chuteFallSpeed;
      }
      const landX = ppos.x + (ctx.playerDropVX || 0) * tRemain + prx * 3.2 + pfx * 1.5;
      const landZ = ppos.z + (ctx.playerDropVZ || 0) * tRemain + prz * 3.2 + pfz * 1.5;
      const dx = landX - this.pos.x, dz = landZ - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const spd = Math.max(2.5, Math.min(16, dist * 0.5));
      const desVX = dist > 0.05 ? (dx / dist) * spd : 0;
      const desVZ = dist > 0.05 ? (dz / dist) * spd : 0;
      const kc = Math.min(1, dt * 2.0);
      this._mateDropVX += (desVX - this._mateDropVX) * kc;
      this._mateDropVZ += (desVZ - this._mateDropVZ) * kc;
      this.velY += (-cfg.chuteFallSpeed - this.velY) * Math.min(1, dt * 3.5);
    }

    // Intégration horizontale puis verticale par petits pas (toits compris)
    const hDx = this._mateDropVX * dt;
    const hDz = this._mateDropVZ * dt;
    const hSteps = Math.max(1, Math.ceil(Math.hypot(hDx, hDz) / 0.22));
    let landed = false;
    for (let s = 0; s < hSteps; s++) {
      this.pos.x += hDx / hSteps;
      this.pos.z += hDz / hSteps;
      const colH = map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
      if (colH.hitCeiling && this.velY > 0) this.velY = 0;
      if (colH.onGround) { landed = true; break; }
    }
    if (!landed) {
      const fallDist = Math.abs(this.velY) * dt;
      const steps = Math.max(1, Math.min(24, Math.ceil(fallDist / 0.2)));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        this.pos.y += this.velY * sdt;
        const col = map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
        if (col.hitCeiling && this.velY > 0) this.velY = 0;
        if (col.onGround) { landed = true; break; }
      }
    }

    this.onGround = landed;
    if (landed) {
      this.velY = 0;
      this._mateDropVX = 0;
      this._mateDropVZ = 0;
      this.parachuting = false;
      this._mateDropCanopy = false;
      if (this.canopy) this.canopy.visible = false;
      if (this.blobShadow) this.blobShadow.visible = true;
      if (this.allyMarker) this.allyMarker.visible = this.alive;
      this.group.position.copy(this.pos);
      this.group.rotation.set(0, this.yaw, 0);
      this.lastPos.copy(this.pos);
      this.lastLastPos.copy(this.pos);
      this.walkPhase = 0;
      this._playAnim?.('Idle');
      if (ctx.playerDropState) {
        this._mateDropPhase = 'landed';
      } else {
        this._mateDrop = false;
        this._mateDropDone = true;
        this._mateDropPhase = null;
      }
      return;
    }

    // Orientation : tête vers la trajectoire sous voile, corps allongé à plat
    // ventre vers le sol en chute libre.
    const hsNow = Math.hypot(this._mateDropVX, this._mateDropVZ);
    if (hsNow > 0.4) {
      const targetYaw = Math.atan2(this._mateDropVX, this._mateDropVZ);
      this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 2.8));
    }
    this.parachuting = false;
    if (this.canopy) this.canopy.visible = this._mateDropPhase === 'canopy';
    if (this.blobShadow) this.blobShadow.visible = false;
    if (this.allyMarker) this.allyMarker.visible = this.alive;
    const now = performance.now();
    const dropEuler = this._dropEuler || (this._dropEuler = new THREE.Euler(0, 0, 0, 'YXZ'));
    if (this._mateDropPhase === 'freefall') {
      const divePitch = 1.38 + Math.sin(now * 0.0016) * 0.05;
      const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
      const lateral = this._mateDropVX * rightX + this._mateDropVZ * rightZ;
      const bank = Math.max(-0.32, Math.min(0.32, lateral * 0.025))
        + Math.sin(now * 0.0013) * 0.06;
      dropEuler.set(divePitch, this.yaw, bank, 'YXZ');
      this.group.quaternion.setFromEuler(dropEuler);
      // Recentre le corps allongé autour de la position du bot
      this.group.position.set(
        this.pos.x - Math.sin(this.yaw) * 0.85,
        this.pos.y + 0.35,
        this.pos.z - Math.cos(this.yaw) * 0.85
      );
    } else {
      dropEuler.set(0.05, this.yaw, Math.sin(now * 0.0012) * 0.035, 'YXZ');
      this.group.quaternion.setFromEuler(dropEuler);
      this.group.position.copy(this.pos);
    }
    this.walkPhase = 0;
    this._playAnim?.('Idle');
  };

// Le bot peut-il quitter le contournement d'obstacle ? Vrai si le trajet
// reprend vers la cible sans obstacle plein devant ; les petits obstacles
// sautables sont ignorés (ils seront sautés au contact).
BotAgent.prototype._glideExitClear = function (fx, fz) {
    const RADIUS = 0.42;
    const HOP_CLEARANCE = 1.35;
    if (this.enemyTarget) {
      return this.map.isWalkClear(this.pos, this.pos.x + fx * 2.2, this.pos.z + fz * 2.2, RADIUS, HOP_CLEARANCE);
    }
    let tx = null;
    let tz = null;
    if (this.path.length > 0) {
      tx = this.path[0].x;
      tz = this.path[0].z;
    } else if (this.coverPath && this.coverPath.length) {
      tx = this.coverPath[0].x;
      tz = this.coverPath[0].z;
    } else if (this.coverPos) {
      tx = this.coverPos.x;
      tz = this.coverPos.z;
    } else if (this.chaseTimer > 0 && this.lastKnownEnemyPos) {
      tx = this.lastKnownEnemyPos.x;
      tz = this.lastKnownEnemyPos.z;
    }
    if (tx === null) {
      // Suivi / repli direct sans waypoint : contrôle court devant soi.
      tx = this.pos.x + fx * 3.0;
      tz = this.pos.z + fz * 3.0;
    }
    return this.map.isWalkClear(this.pos, tx, tz, RADIUS, HOP_CLEARANCE);
  };

// Cherche un point de couverture proche : un endroit accessible d'où la ligne
// de vue vers l'ennemi est bloquée par un mur / une caisse.
BotAgent.prototype._findCoverPoint = function (threatPos, threatEye) {
    const eyeY = this.pos.y + 1.4;
    const from = { x: this.pos.x, y: eyeY, z: this.pos.z };
    let best = null;
    let bestScore = Infinity;
    for (let ring = 0; ring < 3; ring++) {
      const radius = 3.2 + ring * 2.4;
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + ring * 0.4;
        const cx = this.pos.x + Math.cos(ang) * radius;
        const cz = this.pos.z + Math.sin(ang) * radius;
        // Accessible ? (pas dans un collider, pas de mur ni d'obstacle bas sur le trajet)
        const dirX = cx - this.pos.x;
        const dirZ = cz - this.pos.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        const dir = { x: dirX / len, y: 0, z: dirZ / len };
        const freeEye = this.map.raycastColliders(from, dir, len + 0.4);
        if (freeEye < len - 0.3) continue;
        const fromWaist = { x: this.pos.x, y: this.pos.y + 0.55, z: this.pos.z };
        const freeWaist = this.map.raycastColliders(fromWaist, dir, len + 0.4);
        if (freeWaist < len - 0.3) continue;
        // Point d'arrivée dégagé (marge du rayon du bot)
        const nearCols = this.map._collectCandidates(cx - 0.5, cx + 0.5, cz - 0.5, cz + 0.5, []);
        let blocked = false;
        for (const c of nearCols) {
          if (c.maxY <= this.pos.y + 0.35 || c.minY >= this.pos.y + 1.7) continue;
          if (c.minX < cx + 0.45 && c.maxX > cx - 0.45 && c.minZ < cz + 0.45 && c.maxZ > cz - 0.45) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        // Ligne de vue bloquée depuis ce point vers l'ennemi ?
        const candEye = { x: cx, y: eyeY, z: cz };
        if (this.map.hasLineOfSight(candEye, threatEye)) continue;
        // Évite de se coller à l'ennemi
        const dThreat = Math.hypot(cx - threatPos.x, cz - threatPos.z);
        if (dThreat < 5) continue;
        const score = radius + Math.abs(dThreat - 16) * 0.15;
        if (score < bestScore) {
          bestScore = score;
          best = { x: cx, z: cz };
        }
      }
      if (best) break;
    }
    return best;
  };

// Direction à suivre pour rejoindre le couvert courant (chemin de navigation
// s'il faut contourner un mur / entrer dans un bâtiment, sinon cap direct).
// Retourne null quand le bot est arrivé à couvert.
BotAgent.prototype._coverMoveDir = function () {
    if (this.coverPath && this.coverPath.length) {
      let wp = this.coverPath[0];
      let dx = wp.x - this.pos.x;
      let dz = wp.z - this.pos.z;
      let d = Math.hypot(dx, dz);
      while (d < 0.8 && this.coverPath.length > 1) {
        this.coverPath.shift();
        wp = this.coverPath[0];
        dx = wp.x - this.pos.x;
        dz = wp.z - this.pos.z;
        d = Math.hypot(dx, dz);
      }
      if (this.coverPath.length === 1 && d < 0.75) {
        this.coverPath = null;
      } else if (d > 0.05) {
        return { x: dx / d, z: dz / d };
      }
    }
    if (!this.coverPos) return null;
    const cdx = this.coverPos.x - this.pos.x;
    const cdz = this.coverPos.z - this.pos.z;
    const cd = Math.hypot(cdx, cdz);
    if (cd > 0.9) return { x: cdx / cd, z: cdz / cd };
    return null;
  };

// Cherche un nœud de navigation à l'intérieur d'un bâtiment (toit/plafond
// au-dessus, sol dégagé) d'où la vue vers l'ennemi est bloquée et accessible
// par le graphe de navigation (passage par les portes). Retourne
// { x, z, path } ou null.
BotAgent.prototype._findBuildingCoverPoint = function (threatPos, threatEye) {
    const nodes = this.map.navNodes || [];
    const eyeY = this.pos.y + 1.4;
    let best = null;
    let bestScore = Infinity;
    for (const n of nodes) {
      const dist = Math.hypot(n.x - this.pos.x, n.z - this.pos.z);
      if (dist < 2.5 || dist > 34) continue;
      const cands = this.map._collectCandidates(n.x - 0.6, n.x + 0.6, n.z - 0.6, n.z + 0.6, []);
      let hasRoof = false;
      let blocked = false;
      for (const c of cands) {
        if (c.minY >= 2.0 && c.minX < n.x + 0.3 && c.maxX > n.x - 0.3 && c.minZ < n.z + 0.3 && c.maxZ > n.z - 0.3) {
          hasRoof = true;
        }
        if (c.maxY > 0.35 && c.minY < 1.7 && c.minX < n.x + 0.45 && c.maxX > n.x - 0.45 && c.minZ < n.z + 0.45 && c.maxZ > n.z - 0.45) {
          blocked = true;
          break;
        }
      }
      if (!hasRoof || blocked) continue;
      const candEye = { x: n.x, y: eyeY, z: n.z };
      if (this.map.hasLineOfSight(candEye, threatEye)) continue;
      const dThreat = Math.hypot(n.x - threatPos.x, n.z - threatPos.z);
      if (dThreat < 6) continue;
      const path = this.map.findPath(this.pos, n.id);
      if (!path.length) continue;
      let pathLen = 0;
      let px = this.pos.x;
      let pz = this.pos.z;
      for (const wp of path) {
        pathLen += Math.hypot(wp.x - px, wp.z - pz);
        px = wp.x;
        pz = wp.z;
      }
      if (pathLen > 28) continue;
      const score = pathLen + Math.abs(dThreat - 16) * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = { x: n.x, z: n.z, path };
      }
    }
    return best;
  };

BotAgent.prototype._shootAt = function (targetInfo, ctx) {
    const w = WEAPONS[this.weaponId];
    this.mag--;
    this.fireCooldown = w.fireRate * (this.difficultyKey === 'easy' ? 1.85 : this.difficultyKey === 'normal' ? 1.45 : 1.15);
    if (this.mag <= 0 && this.reserve > 0) {
      this.reloadTimer = w.reloadTime;
      ctx.playBotReload?.(this, w);
    }

    if (this.muzzleFlash) this.muzzleFlash.material.opacity = 0.95;
    this.muzzleFlashTimer = 0.05;

    const origin = this.getEyePos();
    // Vise le centre du volume de collision du corps (1.05 m), pas les yeux
    const aim = new THREE.Vector3(
      targetInfo.entity.pos.x,
      targetInfo.entity.pos.y + 1.05,
      targetInfo.entity.pos.z
    );
    const aimErr = this.diff.aimErr + targetInfo.dist * this.diff.aimErrGrowth;
    aim.x += (Math.random() - 0.5) * 2 * aimErr;
    aim.y += (Math.random() - 0.5) * 2 * aimErr * 0.8;
    aim.z += (Math.random() - 0.5) * 2 * aimErr;
    const dir = aim.sub(origin).normalize();

    ctx.handleBotShot(this, w, origin, dir, targetInfo.entity);
  };
