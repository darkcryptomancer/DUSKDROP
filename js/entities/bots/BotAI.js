// IA du bot : détection des ennemis, navigation et tir
import * as THREE from 'three';
import { BotAgent } from './BotAgent.js';
import { DROP_CONFIG, GAME_CONFIG, WEAPONS } from '../../core/config.js';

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
    if (this.tacSprintCooldown > 0) this.tacSprintCooldown -= dt;
    if (this.coverCooldown > 0) this.coverCooldown -= dt;
    if (this.reviveCooldown > 0) this.reviveCooldown -= dt;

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
      if (this.allyMarker) this.allyMarker.visible = false;
      if (this.downedTimer <= 0) {
        this.die();
        ctx.onBotBleedOut?.(this);
      }
      return;
    }

    // Largage en parachute : descente verticale verrouillée jusqu'au sol.
    // Tant que le bot est en l'air, il garde son pistolet de base : aucune
    // détection, aucun tir, aucun ramassage de butin ni changement d'arme.
    if (this.parachuting) {
      const fall = Math.abs(this.velY) * dt;
      const steps = Math.max(1, Math.min(24, Math.ceil(fall / 0.45)));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        this.pos.y += this.velY * sdt;
        const col = this.map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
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
          // Les bots se servent aussi des plaques d'armure
          if (this.armor >= 100) continue;
          this.armor = Math.min(100, this.armor + 50);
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
    const loadoutActive = (ctx.mode === 'br' || ctx.mode === 'duo') && this.onGround
      && this.loadoutState && this.loadoutState !== 'done' && this.loadoutState !== 'none' && this.loadoutState !== 'mate';
    if (loadoutActive) {
      if (this.loadoutDelay > 0) {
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
            this.loadoutState = 'called';
            this.loadoutCallTimer = 0;
            this.loadoutStation = station && bestD <= 3.4 ? station : null;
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
          this.loadoutState = 'seek';
          this.loadoutDropPending = false;
          this.loadoutStation = null;
          this.loadoutSeekTimer = 10;
        } else if (this.loadoutStation) {
          this._loadoutTarget = this.loadoutStation;
        }
      } else if (this.loadoutState === 'claim') {
        const drop = this.loadoutDrop;
        if (!drop) {
          this.loadoutState = 'seek';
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
    const frameStartX = this.pos.x;
    const frameStartZ = this.pos.z;

    if (!busyWithBomb) {
      const rushingToRevive = ctx.mode === 'duo' && this.squadId != null &&
        this.squadId === ctx.playerSquadId && ctx.playerDowned;
      if (bestEnemy && this.blindTimer <= 0.2 && !rushingToRevive) {
        // Oriente vers l'ennemi + léger strafe tactique
        const dx = bestEnemy.eye.x - this.pos.x;
        const dz = bestEnemy.eye.z - this.pos.z;
        const targetYaw = Math.atan2(dx, dz);
        this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 10));
        const targetPitch = Math.atan2(bestEnemy.eye.y - eye.y, Math.max(0.01, Math.hypot(dx, dz)));
        this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);

        // Gestion de la distance + strafe : garde une distance de combat,
        // recule quand il est blessé ou en rechargement, et cherche une couverture.
        const dist = bestEnemy.dist;
        const preferred = 14;
        let radial = 0;
        if (dist < preferred - 5) radial = -1;        // trop près : recule
        else if (dist > preferred + 10) radial = 1;   // trop loin : avance
        const needCover = hurt || this.reloadTimer > 0 || this.suppressed > 0;
        if (needCover && this.coverTimer <= 0 && this.coverCooldown <= 0) {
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

        if (this.coverPos && this.coverTimer > 0) {
          // File vers la couverture (mur / caisse / intérieur de bâtiment)
          const dir = this._coverMoveDir();
          if (dir) {
            moveX = dir.x;
            moveZ = dir.z;
            this.yaw = this._lerpAngle(this.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 9));
            if (hurt) this.tacSprintActive = true;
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
          if (hurt) this.tacSprintActive = true;
        }

        // Tir par rafales si délai de réaction écoulé
        if (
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
              if (this.armor >= 100) continue;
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

        // Duo : le coéquipier du joueur reste dans son escouade et le suit en permanence
        const followPlayer = ctx.mode === 'duo' && this.squadId != null && this.squadId === ctx.playerSquadId;
        const playerDist = followPlayer && ctx.playerPos
          ? Math.hypot(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z)
          : Infinity;
        // Ne s'éloigne jamais pour du butin quand il doit rester près du joueur
        if (followPlayer && playerDist > 7) lootTarget = null;
        const shouldFollow = followPlayer && (playerDist > 3.5 || ctx.playerDowned);
        // Trop loin (bloqué, téléporté par le gaz…) : réapparaît près du joueur
        if (followPlayer && playerDist > 55 && ctx.playerPos) {
          const ang = Math.random() * Math.PI * 2;
          this.pos.set(ctx.playerPos.x + Math.cos(ang) * 2.4, ctx.playerPos.y, ctx.playerPos.z + Math.sin(ang) * 2.4);
          this.velY = 0;
          this.path = [];
          this.targetNodeId = null;
        }

        const ctf = ctx.mode === 'ctf' ? ctx.ctf : null;
        if (ctf) {
          // Capture de drapeau : fonce sur le drapeau adverse, puis rapporte-le
          const own = this.team === 'CT' ? ctf.ct : ctf.t;
          const enemy = this.team === 'CT' ? ctf.t : ctf.ct;
          if (this.carryingFlag) {
            const dx = own.home.x - this.pos.x;
            const dz = own.home.z - this.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            if (d < 3.0) ctx.captureFlag?.(this);
            this.tacSprintActive = true;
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
            if (hurt) this.tacSprintActive = true;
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
            this.tacSprintActive = true;
            this.path = [];
            this.targetNodeId = null;
          } else {
            this.coverCooldown = 1.2;
          }
        } else if (this.chaseTimer > 0 && this.lastKnownEnemyPos) {
          // Poursuite : rejoint la dernière position connue de l'ennemi
          const chaseNode = this.map.getNearestNavNode(this.lastKnownEnemyPos);
          if (this.targetNodeId !== chaseNode || !this.path.length) {
            this.targetNodeId = chaseNode;
            this.path = this.map.findPath(this.pos, chaseNode);
          }
          if (this.path.length <= 1) {
            // Déjà sur le nœud visé : cap direct sur la position exacte
            this.path = [new THREE.Vector3(this.lastKnownEnemyPos.x, 0, this.lastKnownEnemyPos.z)];
          }
        } else if (shouldFollow) {
          // Rejoint le joueur (son coéquipier) : cap direct quand il est proche,
          // sinon graphe de navigation pour contourner les bâtiments.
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
            const bombNode = this.map.getNearestNavNode(ctx.bombState.pos);
            if (this.targetNodeId !== bombNode || !this.path.length) {
              this.targetNodeId = bombNode;
              this.path = this.map.findPath(this.pos, bombNode);
            }
          } else if (ctx.bombState.planted) {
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
          } else if (!this.path.length || this.pathRecalcTimer <= 0) {
            this.targetNodeId = this._chooseObjectiveNode(ctx);
            this.path = this.map.findPath(this.pos, this.targetNodeId);
            this.pathRecalcTimer = 6 + Math.random() * 5;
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

      // Glissade (slide) : déclenchée sous le feu ou en course, comme le joueur
      if (this.slideTimer > 0) {
        this.slideTimer = Math.max(0, this.slideTimer - dt);
        const k = Math.max(0, this.slideTimer / 0.65);
        this.pos.x += this.slideVX * (0.35 + 0.65 * k) * dt;
        this.pos.z += this.slideVZ * (0.35 + 0.65 * k) * dt;
        this.walkPhase += dt * 4;
      } else {
        // Déplacement physique
        const movingFinal = Math.hypot(moveX, moveZ) > 0.05;
        if (movingFinal) {
          const len = Math.hypot(moveX, moveZ);
          // Course tactique temporaire (comme Warzone) : bonus de vitesse limité
          if (!this.tacSprintActive && this.tacSprintCooldown <= 0 && !this.enemyTarget && len > 0.5 && this.onGround) {
            if (Math.random() < dt * 0.55) {
              this.tacSprintActive = true;
              this.tacSprintTimer = 3.6;
            }
          }
          if (this.tacSprintActive) {
            this.tacSprintTimer -= dt;
            if (this.tacSprintTimer <= 0 || this.enemyTarget) {
              this.tacSprintActive = false;
              this.tacSprintCooldown = 5.5 + Math.random() * 3;
            }
          }
          const tacMult = this.tacSprintActive ? 1.34 : 1;
          // Objectif loadout : petit sprint pour rejoindre la boutique / la caisse
          const loadoutRun = this._loadoutTarget && !this.enemyTarget ? 1.55 : 1;
          // La vitesse suit l'amplitude du vecteur : un strafe léger reste lent
          const speedNow = this.speed * Math.min(1, len) * (this.blindTimer > 0 ? 0.55 : 1) * tacMult * loadoutRun;
          const dirX = moveX / len;
          const dirZ = moveZ / len;
          // Déclenche une glissade si le bot sprinte et est sous le feu / au hasard
          if (this.slideCooldown <= 0 && this.onGround && speedNow > 4.6 && (this.suppressed > 0 || Math.random() < dt * 0.35)) {
            this.slideTimer = 0.65;
            this.slideVX = dirX * speedNow * 1.42;
            this.slideVZ = dirZ * speedNow * 1.42;
            this.slideCooldown = 4.5 + Math.random() * 3;
            this.tacSprintActive = false;
          } else {
            this.pos.x += dirX * speedNow * dt;
            this.pos.z += dirZ * speedNow * dt;
          }

          this.walkPhase += dt * (this.tacSprintActive ? 12 : 9);
          this.stepTimer -= dt;
          if (this.stepTimer <= 0) {
            this.stepTimer = this.tacSprintActive ? 0.3 : 0.42;
            // Pas de bruit de pas si le bot pousse contre un mur sans avancer
            if (this.onGround && movedSpeed > 0.35) ctx.playBotFootstep(this);
          }
        } else {
          this.walkPhase = 0;
        }
      }

    } else {
      // Immobile pendant la pose / le désamorçage : pas d'animation de course
      this.walkPhase = 0;
    }

    // Gravité & collisions par petits pas (évite de traverser les toits/planchers)
    if (!this.onGround && this.velY < -DROP_CONFIG.botDescentSpeed) {
      this.velY = -DROP_CONFIG.botDescentSpeed;
    }
    this.velY -= GAME_CONFIG.gravity * dt;
    const fall = Math.abs(this.velY) * dt;
    const steps = Math.max(1, Math.min(8, Math.ceil(fall / 0.45)));
    const sdt = dt / steps;
    let wallHit = false;
    let wallNX = 0;
    let wallNZ = 0;
    for (let s = 0; s < steps; s++) {
      this.pos.y += this.velY * sdt;
      const col = this.map.resolvePosition(this.pos, 0.42, 1.8, this.velY);
      if (col.hit) {
        wallHit = true;
        wallNX += col.hitNX;
        wallNZ += col.hitNZ;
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
      else if (this.enemyTarget && this.actions.Walk_Shoot && isMoving) this._playAnim('Walk_Shoot');
      else if (this.enemyTarget && this.actions.Idle_Shoot) this._playAnim('Idle_Shoot');
      else if (isMoving && this.actions.Run_Gun) this._playAnim('Run_Gun');
      else if (isMoving && this.actions.Walk) this._playAnim('Walk');
      else this._playAnim('Idle');
    }
    if (this.slideTimer > 0) {
      // Glissade : le bot se baisse et se penche en arrière
      const k = Math.min(1, this.slideTimer / 0.65);
      this.group.position.set(this.pos.x, this.pos.y - 0.32 * k, this.pos.z);
      this.group.rotation.set(-0.32 * k, this.yaw, 0);
    } else {
      this.group.position.copy(this.pos);
      this.group.rotation.set(0, this.yaw, 0);
    }
    if (this.blobShadow) {
      this.blobShadow.visible = this.onGround && !this.downed;
      // Le blob reste plaqué au sol sous le bot
      this.blobShadow.position.y = 0.025 - (this.onGround ? 0 : 0);
    }
    if (this.allyMarker) {
      this.allyMarker.visible = this.alive && !this.downed;
      this.allyMarker.position.y = 2.75 + Math.sin(performance.now() * 0.004) * 0.08;
    }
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
