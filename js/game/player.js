// Joueur : entrées, déplacement, armes et rafraîchissement
import * as THREE from 'three';
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { $ } from '../ui/dom.js';
import { GAME_CONFIG, WEAPONS, AMMO_TYPES } from '../core/config.js';
import { GP } from '../core/gamepad.js';
import { WEAPON_VOICE_LINES } from '../entities/weapons/weapon-skins.js';

StrikeArenaGame.prototype._respawnPlayer = function (spawnPos) {
    const p = this.player;
    p.alive = true;
    p.hp = 100;
    p.armor = 0;
    p.pos.copy(spawnPos);
    p.velY = 0;
    p.onGround = true;
    if (this.playerShadow) {
      this.playerShadow.visible = true;
      this.playerShadow.position.set(p.pos.x, p.pos.y, p.pos.z);
      this.playerShadow.scale.y = 1;
    }
    p.climbLadder = null;
    p.climbDist = 0;
    p.ladderCooldown = 0;
    p.ladderClimbDir = 0;
    p.mantleTimer = 0;
    p.mantleLadder = null;
    // Fin d'un éventuel largage en parachute / vol en avion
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
    p.yaw = Number.isFinite(spawnPos.x) && Number.isFinite(spawnPos.z)
      ? Math.atan2(spawnPos.x, spawnPos.z) // Face au centre de la carte
      : Math.PI;
    p.pitch = 0;
    p.recoilPitch = 0;
    p.recoilYaw = 0;
    p.scoped = false;
    p.ads = false;
    this.aimHeld = false;
    p.sprinting = false;
    p.tacticalSprint = false;
    p.tacSprintActive = false;
    p.tacSprintStamina = GAME_CONFIG.tacSprintDuration;
    p.tacSprintSource = null;
    p.tacSprintExhausted = false;
    p.slideTimer = 0;
    p.slideVX = 0;
    p.slideVZ = 0;
    p.slideCooldown = 0;
    p.downed = false;
    p.downedTimer = 0;
    p.suicideHold = 0;
    p.reviveProgress = 0;
    p.downedBy = null;
    $('downed-hud')?.classList.add('hidden');
    this._lastSprintTap = -1e9;
    this.gpScopedByPad = false;
    this.gpCrouchToggle = false;
    this.gpWalkToggle = false;
    p.reloadTimer = 0;
    p.fireCooldown = 0.25;
    p.plateTimer = 0;
    p.plates = 0;
    p.plantProgress = 0;
    p.defuseProgress = 0;
    p.timeSinceDamage = 0;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    $('scope-overlay').classList.add('hidden');
    if (this.screen === 'playing') $('crosshair').classList.remove('hidden');

    // Recharge munitions (capacités améliorées du loadout si présentes)
    for (const [wid, st] of Object.entries(p.ammo)) {
      const w = WEAPONS[wid];
      if (w) {
        st.mag = st.maxMag ?? w.magSize;
        st.res = st.maxRes ?? w.reserveAmmo;
      }
    }
    this._equipWeapon(p.primaryId || p.pistolId);
    this.viewModel.setVisible(true);
  };

StrikeArenaGame.prototype._startMantle = function (ledge, ladder = null) {
    const p = this.player;
    p.mantleTimer = 0.32;
    p.mantleDuration = 0.32;
    p.mantleFrom = p.pos.clone();
    p.mantleTo = new THREE.Vector3(ledge.x, ledge.y + 0.02, ledge.z);
    p.mantleLadder = ladder || null;
    p.velY = 0;
    p.onGround = false;
    p.ads = false;
    this.audio.playFootstep('stone', null, 0.5);
  };

// Quitte volontairement l'échelle (saut vers l'extérieur avec Espace / A).
StrikeArenaGame.prototype._detachFromLadder = function (jump = false) {
    const p = this.player;
    const l = p?.climbLadder;
    if (!l) return false;
    p.climbLadder = null;
    p.mantleLadder = null;
    p.ladderCooldown = 0.35;
    p.ladderClimbDir = 0;
    if (jump) {
      p.pos.x -= l.inX * 0.42;
      p.pos.z -= l.inZ * 0.42;
      p.velY = GAME_CONFIG.jumpVelocity * 0.62;
      p.onGround = false;
      this.audio.playJump();
    }
    return true;
  };

// Plafonne la hauteur du joueur sous le linteau quand il saute à travers une
// fenêtre : sans ça, la tête tape le mur au-dessus et le mouvement est ralenti.
StrikeArenaGame.prototype._clampWindowHeight = function (p) {
    const panes = this.map?.glassPanes;
    if (!panes) return;
    const r = GAME_CONFIG.playerRadius + 0.2;
    const h = p.crouching ? 1.26 : GAME_CONFIG.playerHeight;
    for (const mesh of panes) {
      const hx = mesh.scale.x * 0.5;
      const hy = mesh.scale.y * 0.5;
      const hz = mesh.scale.z * 0.5;
      const x = mesh.position.x;
      const y = mesh.position.y;
      const z = mesh.position.z;
      if (p.pos.x + r < x - hx || p.pos.x - r > x + hx) continue;
      if (p.pos.z + r < z - hz || p.pos.z - r > z + hz) continue;
      if (p.pos.y + h <= y - hy) continue; // sous la fenêtre
      const top = y + hy;
      if (p.pos.y > top + 0.3) continue; // au-dessus (toit)
      const allowed = top - h - 0.06;
      // On ne rabat le joueur que s'il est proche du plafond de l'ouverture
      // (évite de le téléporter vers le bas s'il tombe depuis le toit).
      if (p.pos.y > allowed && p.pos.y - allowed < 0.7) {
        p.pos.y = allowed;
        if (p.velY > 0) p.velY = 0;
      }
    }
  };

// Skin effectif d'une arme portée par le joueur : le skin récupéré avec une
// arme prise à un bot / au sol (p.lootSkins) prime tant que l'arme est portée ;
// sinon skin boutique du loadout actif ou camouflage XP de collection.
StrikeArenaGame.prototype._skinForPlayerWeapon = function (weaponId, player = this.player) {
    if (!weaponId) return null;
    const picked = player?.lootSkins?.[weaponId];
    if (picked) return picked;
    const inLoadout = !!player?.loadoutWeaponIds?.has(weaponId);
    return this.profile?.weaponSkinFor?.(weaponId, { loadout: inLoadout }) ?? null;
  };

// Skin d'arme parlant : joue la réplique FR/EN adaptée à la langue en cours
// (canal vocal dédié, sans couper l'annonceur de partie).
StrikeArenaGame.prototype._playTalkingWeaponLine = function (event, weaponId = this.player?.activeId, opts = {}) {
    const text = WEAPON_VOICE_LINES[event];
    if (!text || !weaponId || !this.player || this.screen !== 'playing') return false;
    const skin = this._skinForPlayerWeapon(weaponId) ?? null;
    if (!skin?.voice) return false;
    if (!this.announcer?.enabled || typeof this.announcer.sayWeapon !== 'function') return false;
    const defaults = {
      equip: { cooldown: 2600, delay: 90 },
      reload: { cooldown: 1600 },
      kill: { cooldown: 1400, delay: 420 },
      empty: { cooldown: 2200 },
    }[event] || {};
    this.announcer.sayWeapon(text, {
      key: `weapon_${event}`,
      rate: 1.0,
      volume: 0.95,
      ...defaults,
      ...opts,
    });
    return true;
  };

StrikeArenaGame.prototype._equipWeapon = function (id) {
    const prevId = this.player.activeId;
    if (id === 'he' && this.player.heCount <= 0) return;
    if (id === 'flash' && this.player.flashCount <= 0) return;
    if (id === 'mine' && this.player.mineCount <= 0) return;
    if (id !== this.player.activeId) this.player.lastId = this.player.activeId;
    this.player.activeId = id;
    // Réticule du composant de visée équipé sur cette arme (sinon réticule global)
    this._applyReticleForWeapon?.(id);
    this.player.reloadTimer = 0;
    this.player.scoped = false;
    this.player.ads = false;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    $('scope-overlay').classList.add('hidden');
    if (this.screen === 'playing') $('crosshair').classList.remove('hidden');
    this.viewModel.setWeapon(id);
    this.viewModel.setVisible(true);
    // Skin récupéré avec une arme prise à un bot / au sol, sinon skin boutique
    // du loadout actif, sinon camouflage XP de collection propre à l'arme.
    const skin = this._skinForPlayerWeapon(id) ?? null;
    this.viewModel.applyWeaponSkin?.(id, skin);
    if (prevId && prevId !== id) {
      this.audio.playEquip?.();
      this._playTalkingWeaponLine?.('equip', id);
    }
    this._updateHUD();
  };

StrikeArenaGame.prototype._cycleWeapon = function (dir) {
    const slots = this._getAvailableSlots();
    const idx = slots.indexOf(this.player.activeId);
    const next = (idx + dir + slots.length) % slots.length;
    this._equipWeapon(slots[next]);
  };

StrikeArenaGame.prototype._getAvailableSlots = function () {
    const list = [];
    if (this.player.primaryId) list.push(this.player.primaryId);
    list.push(this.player.pistolId, 'knife');
    if (this.player.heCount > 0) list.push('he');
    if (this.player.flashCount > 0) list.push('flash');
    if (this.player.mineCount > 0) list.push('mine');
    return list;
  };

StrikeArenaGame.prototype._onKeyDown = function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'AltLeft', 'AltRight'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    // Musique : N (M est réservé à la carte tactique)
    if (e.code === 'KeyN') {
      const muted = this.audio.toggleMusicMute();
      this._showBanner(muted ? 'MUSIQUE COUPÉE' : 'MUSIQUE ACTIVE', '', 1.0);
      return;
    }

    // Carte tactique ouverte : M / Échap la referme, le reste est ignoré
    if (this.mapOpen) {
      if (e.code === 'KeyM' || e.code === 'Escape') this._toggleTacMap(false);
      return;
    }

    if (this.screen === 'buy') {
      if (e.code === 'KeyB' || e.code === 'Escape') this._closeBuyMenu();
      return;
    }

    if (this.screen === 'paused') {
      // Ignore l'écho de la touche Échap qui vient d'ouvrir la pause (et les
      // répétitions de touche) : sinon le jeu reprend aussitôt.
      if (e.code === 'Escape' && !e.repeat && performance.now() - (this._pauseOpenedAt || 0) > 280) {
        this._resumePlay();
      }
      return;
    }

    if (this.screen === 'station') {
      if (e.code === 'Escape' || e.code === 'KeyB') this._closeStationMenu();
      return;
    }

    if (this.screen !== 'playing') return;

    // Carte tactique (M)
    if (e.code === 'KeyM' && !e.repeat) {
      this._toggleTacMap(true);
      return;
    }

    // Double appui sur Shift : sprint tactique (style Warzone)
    if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
      const now = performance.now();
      if (now - this._lastSprintTap < 340) this._tryStartTacticalSprint('key');
      this._lastSprintTap = now;
    }

    if (e.code === 'Escape') {
      this._openPause();
      return;
    }

    if (e.code === 'Tab') {
      this._renderScoreboard();
      $('scoreboard-overlay').classList.remove('hidden');
      return;
    }

    if (e.code === 'KeyB') {
      this._openBuyMenu();
      return;
    }

    if (!this.player.alive) return;

    // Pendant le largage : Espace ouvre / largue le parachute, le reste est ignoré
    if (this.player.dropState) {
      if (e.code === 'Space' && !e.repeat) this._toggleParachute();
      return;
    }

    if (e.code === 'Digit1' && this.player.primaryId) this._equipWeapon(this.player.primaryId);
    else if (e.code === 'Digit2') this._equipWeapon(this.player.pistolId);
    else if (e.code === 'Digit3') this._equipWeapon('knife');
    else if (e.code === 'Digit4' && this.player.heCount > 0) this._equipWeapon('he');
    else if (e.code === 'Digit5' && this.player.flashCount > 0) this._equipWeapon('flash');
    else if (e.code === 'Digit6' && this.player.mineCount > 0) this._equipWeapon('mine');
    if (e.code === 'KeyF') {
      if (this._getAvailableSlots().includes(this.player.lastId)) {
        this._equipWeapon(this.player.lastId);
      }
    } else if (e.code === 'KeyR') {
      this._startReload();
    } else if (e.code === 'KeyE' && !e.repeat) {
      if (this._tryWorldInteract()) return;
    } else if (e.code === 'KeyV' && !e.repeat) {
      this._startPlate();
    } else if ((e.code === 'KeyC' || e.code === 'ControlLeft') && !e.repeat) {
      this._tryStartSlide();
    } else if (e.code === 'Space' && !e.repeat && this.phase !== 'buy') {
      if (this.player.climbLadder) {
        this._detachFromLadder(true);
      } else if (this.player.onGround) {
        this.player.velY = GAME_CONFIG.jumpVelocity;
        this.player.onGround = false;
        this.audio.playJump();
      } else {
        // En l'air hors largage initial : ouvrir la voile depuis un toit / une tour
        this._tryDeployChute();
      }
    }
  };

// Interaction monde : boutique (buy station) ou caisse de loadout larguée
StrikeArenaGame.prototype._tryWorldInteract = function () {
    const p = this.player;
    if (!p || !p.alive || this.screen !== 'playing' || p.dropState || p.downed) return false;
    for (const s of this.map?.buyStations || []) {
      if (Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 2.8 && Math.abs(p.pos.y - (s.y || 0)) < 2.5) {
        this._openStationMenu(s);
        return true;
      }
    }
    for (const d of this.loadoutDrops || []) {
      if (!d.landed || d.botDrop) continue;
      if (Math.hypot(p.pos.x - d.pos.x, p.pos.z - d.pos.z) < 2.8) {
        this._openLoadoutDrop(d);
        return true;
      }
    }
    return false;
};

// Glissade (slide) : déclenchée en s'accroupissant pendant un sprint
StrikeArenaGame.prototype._tryStartSlide = function () {
    const p = this.player;
    if (!p || !p.alive || p.dropState || p.downed || this.screen !== 'playing') return false;
    if (p.slideTimer > 0 || p.slideCooldown > 0 || !p.onGround || p.crouching) return false;
    if (!(p.sprinting || p.tacticalSprint || p.tacSprintActive)) return false;
    const cfg = GAME_CONFIG;
    const w = WEAPONS[p.activeId];
    const baseSpeed = p.tacticalSprint ? cfg.tacticalSprintSpeed : cfg.sprintSpeed;
    const speed = baseSpeed * (w ? w.moveSpeedMult : 1);
    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    // Direction du regard (le sprint se fait vers l'avant)
    p.slideVX = -sin * speed * cfg.slideSpeedMult;
    p.slideVZ = -cos * speed * cfg.slideSpeedMult;
    p.slideTimer = cfg.slideDuration;
    p.slideCooldown = cfg.slideDuration + cfg.slideCooldown;
    p.sprinting = false;
    p.tacticalSprint = false;
    p.tacSprintActive = false;
    p.ads = false;
    p.plantProgress = 0;
    p.defuseProgress = 0;
    this.audio.playSlide?.();
    return true;
};

// La manette prend le dessus sur la souris en jeu (le clavier reste actif),
// mais la souris reste disponible dans les menus (pause, achat, caserne).
StrikeArenaGame.prototype._mouseDisabled = function () {
    // La souris reste utilisable tant que le stick droit de la manette n'est
    // pas réellement en train de bouger (évite qu'une manette simplement
    // branchée bloque la visée souris).
    return this.screen === 'playing' && !!(this.gamepad && this.gamepad.connected && this.gamepad.look.mag > 0.05);
  };

StrikeArenaGame.prototype._onMouseMove = function (e) {
    if (this._mouseDisabled()) return;
    if (this.screen !== 'playing' || this.mapOpen || !this.pointerLocked || !this.player.alive) return;
    this.lastStartedWithGamepad = false;
    // Sensibilité réduite proportionnellement au zoom (ADS / lunette)
    const adsFactor = this.player.ads ? Math.max(0.4, this.camera.fov / 72) : 1;
    const sens = 0.0021 * adsFactor;
    this.player.yaw -= e.movementX * sens;
    this.player.pitch -= e.movementY * sens;
    this.player.pitch = Math.max(-1.42, Math.min(1.42, this.player.pitch));
    this.viewModel.addSway(e.movementX, e.movementY);
  };

StrikeArenaGame.prototype._onMouseDown = function (e) {
    if (this._mouseDisabled()) return;
    if (this.screen !== 'playing' || this.mapOpen || !this.player.alive) return;
    if (!this.pointerLocked) {
      this._requestLock();
      return;
    }
    if (this.player.dropState) return; // pas de combat pendant le largage
    this.audio.ensureContext();
    if (e.button === 0) {
      // Clic sur une caisse / une arme au sol = ramasser (avant de tirer)
      if (this._tryLootInteraction()) return;
      if (this.player.activeId === 'he' || this.player.activeId === 'flash' || this.player.activeId === 'mine') {
        this._throwGrenade(this.player.activeId);
        return;
      }
      this.mouseDown = true;
      this._tryPlayerFire();
    } else if (e.button === 2) {
      // Visée (ADS) : maintenir clic droit pour toutes les armes (lunette pour l'AWP)
      this.aimHeld = true;
    }
  };

StrikeArenaGame.prototype._startPlate = function () {
  const p = this.player;
  if (!p.alive || p.dropState || p.downed || p.plateTimer > 0) return;
  if (p.plates <= 0 || p.armor >= 100) return;
  p.plateTimer = GAME_CONFIG.plateTime;
  p.reloadTimer = 0;
  this.audio.playPlateStart();
};

StrikeArenaGame.prototype._startReload = function () {
    const w = WEAPONS[this.player.activeId];
    if (!w || w.magSize <= 0 || this.player.reloadTimer > 0 || this.player.downed) return;
    const st = this.player.ammo[w.id];
    const maxMag = st?.maxMag ?? w.magSize;
    if (!st || st.mag >= maxMag || st.res <= 0) return;
    this.player.reloadTimer = w.reloadTime;
    this.player.scoped = false;
    this.player.ads = false;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    $('scope-overlay').classList.add('hidden');
    $('crosshair').classList.remove('hidden');
    this.viewModel.setVisible(true);
    this.viewModel.triggerReload(w.reloadTime);
    this.audio.playReload(w.category);
    this._playTalkingWeaponLine?.('reload', w.id);
  };

StrikeArenaGame.prototype._tryStartTacticalSprint = function (source = 'key') {
    const p = this.player;
    if (!p || !p.alive || this.screen !== 'playing' || this.phase === 'buy') return;
    const cfg = GAME_CONFIG;
    if (p.tacSprintActive || p.tacSprintExhausted
      || p.tacSprintStamina < (cfg.tacSprintMin ?? 1.0)
      || p.crouching || p.walking || p.scoped || p.ads) return;
    if (source === 'pad') {
      if (!this.gamepad.connected || this.gamepad.move.mag < 0.3 || -this.gamepad.move.y < 0.15) return;
    } else {
      const fwdKey = this.keys.has('KeyW') || this.keys.has('KeyZ') || this.keys.has('ArrowUp');
      if (!fwdKey) return;
    }
    p.tacSprintActive = true;
    p.tacSprintSource = source;
  };

StrikeArenaGame.prototype._updatePlayer = function (dt) {
    const p = this.player;
    this._playerSpeed = 0;
    if (p.ladderCooldown > 0) p.ladderCooldown = Math.max(0, p.ladderCooldown - dt);
    if (this.gamepad.connected && !p.alive) {
      if (this.gamepad.pressed(GP.START)) {
        this._openPause();
        return;
      }
      if (this.gamepad.held(GP.SELECT)) {
        this._renderScoreboard();
        $('scoreboard-overlay').classList.remove('hidden');
      } else if (!this.keys.has('Tab')) {
        $('scoreboard-overlay').classList.add('hidden');
      }
    }
    if (!p.alive) {
      this.audio.stopTacSprintLoop();
      if (this.playerShadow) this.playerShadow.visible = false;
      // Match à mort / Capture de drapeau : en attente de réapparition
      if (this.mode === 'dm' || this.mode === 'ctf') return;
      // Killcam : point de vue du tueur pendant quelques secondes, puis fin
      // de partie (BR) ou passage au coéquipier / autre bot (Duo).
      if (this.killCamTimer > 0) {
        this.killCamTimer = Math.max(0, this.killCamTimer - dt);
        if (this.killCamTimer === 0) {
          this.killCamMode = false;
          this._disposeKillCamCorpse();
          if (this.mode === 'duo') {
            const mate = this.bots.find((b) => b.alive && !b.downed && b.squadId === p.squadId);
            if (mate) this.spectateBot = mate;
          }
          this._checkRoundEnd();
        }
      }
      // Cadavre du joueur : chute animée pendant la killcam
      const corpse = this.killCamCorpse;
      if (corpse) {
        if (corpse.mixer) corpse.mixer.update(dt);
        if (!corpse.actions.Death) {
          corpse.deathTimer += dt;
          const k = Math.min(1, corpse.deathTimer / 0.5);
          corpse.group.rotation.x = -k * (Math.PI / 2);
          corpse.group.position.y = corpse.pos.y + Math.sin(k * Math.PI) * 0.12;
        }
      }
      // Caméra spectateur / Killcam
      if (!this.spectateBot || !this.spectateBot.alive) {
        this.spectateBot = this.bots.find((b) => this._isAllyActor(b, p) && b.alive) || this.bots.find((b) => b.alive) || null;
        this.killCamMode = false;
      }
      if (this.spectateBot) {
        if (this.killCamMode) {
          // Killcam façon Warzone : caméra épaule à l'extérieur du tueur (jamais
          // dans le modèle), orientée le long de sa visée.
          const eyePos = this.spectateBot.getEyePos();
          const pitch = this.spectateBot.pitch ?? 0;
          const yaw = this.spectateBot.yaw;

          if (Number.isFinite(eyePos.x) && Number.isFinite(eyePos.y) && Number.isFinite(eyePos.z) &&
            Number.isFinite(pitch) && Number.isFinite(yaw)) {
            const fx = Math.sin(yaw);
            const fz = Math.cos(yaw);
            const rx = Math.cos(yaw);
            const rz = -Math.sin(yaw);
            // Recul derrière le tueur, sans traverser un mur
            const backDir = new THREE.Vector3(-fx, 0, -fz);
            const free = this.map.raycastColliders(eyePos, backDir, 3.4);
            const back = Math.max(1.1, Math.min(3.4, free - 0.3));
            this.camera.position.set(
              eyePos.x - fx * back + rx * 0.6,
              eyePos.y + 0.55,
              eyePos.z - fz * back + rz * 0.6
            );
            // Regarde le long de la visée du tueur (pitch inclus)
            const look = new THREE.Vector3(
              fx * Math.cos(pitch),
              Math.sin(pitch),
              fz * Math.cos(pitch)
            ).multiplyScalar(14).add(eyePos);
            this.camera.lookAt(look);
          } else {
            // Données du tueur invalides, fallback spectateur 3ème personne
            this.killCamMode = false;
          }
        }

        if (!this.killCamMode) {
          // Troisième personne spectateur
          const back = new THREE.Vector3(-Math.sin(this.spectateBot.yaw), 0.45, -Math.cos(this.spectateBot.yaw));
          this.camera.position.copy(this.spectateBot.pos).addScaledVector(back, 3.6).add(new THREE.Vector3(0, 2.0, 0));
          this.camera.lookAt(this.spectateBot.pos.x, this.spectateBot.pos.y + 1.4, this.spectateBot.pos.z);
        }
      }
      return;
    }

    // === À TERRE (agonie 10 s) : ramper, attendre un coéquipier ou abandonner ===
    if (p.downed) {
      p.downedTimer = Math.max(0, p.downedTimer - dt);
      this.audio.stopTacSprintLoop();
      if (this.playerShadow) this.playerShadow.visible = false;
      if (p.downedTimer <= 0) {
        this._finishDowned(false);
        return;
      }
      // Regard (souris / stick droit)
      if (this.gamepad.connected && this.gamepad.look.mag > 0) {
        p.yaw -= this.gamepad.look.x * this.gpSens * 0.6 * dt;
        p.pitch -= this.gamepad.look.y * this.gpSens * 0.5 * dt;
        p.pitch = Math.max(-1.2, Math.min(1.2, p.pitch));
      }
      // Rampe lentement avec ZQSD / stick gauche
      let fwd = 0, strafe = 0;
      if (this.keys.has('KeyW') || this.keys.has('KeyZ') || this.keys.has('ArrowUp')) fwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      if (this.keys.has('KeyA') || this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) strafe -= 1;
      if (this.gamepad.connected) {
        fwd += -this.gamepad.move.y;
        strafe += this.gamepad.move.x;
      }
      const len = Math.hypot(fwd, strafe);
      if (len > 0.05) {
        const k = Math.min(1, len);
        const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
        const dx = (-sin * (fwd / len) + cos * (strafe / len)) * 1.7 * k * dt;
        const dz = (-cos * (fwd / len) - sin * (strafe / len)) * 1.7 * k * dt;
        p.pos.x += dx;
        p.pos.z += dz;
        p.velY -= GAME_CONFIG.gravity * dt;
        p.pos.y += p.velY * dt;
        const col = this.map.resolvePosition(p.pos, GAME_CONFIG.playerRadius, 0.8, p.velY);
        if (col.hitCeiling && p.velY > 0) p.velY = 0;
        if (col.onGround) { p.velY = 0; p.onGround = true; }
      }
      // Abandon volontaire : maintenir G (clavier) ou B (manette) 1.5 s
      const holdSuicide = this.keys.has('KeyG') || (this.gamepad.connected && this.gamepad.held(GP.B));
      if (holdSuicide) {
        p.suicideHold += dt;
        if (p.suicideHold >= 1.5) {
          this._finishDowned(true);
          return;
        }
      } else {
        p.suicideHold = Math.max(0, p.suicideHold - dt * 2);
      }
      // Duo : un coéquipier bot proche tente de nous réanimer
      let revivingMate = null;
      if (this.mode === 'duo') {
        const mate = this.bots.find((b) => b.alive && !b.downed && b.squadId === p.squadId);
        if (mate && Math.hypot(mate.pos.x - p.pos.x, mate.pos.z - p.pos.z) < 2.6) {
          revivingMate = mate;
          p.reviveProgress = Math.min(1, (p.reviveProgress || 0) + dt / 3.0);
          if (p.reviveProgress >= 1) {
            p.downed = false;
            p.downedTimer = 0;
            p.reviveProgress = 0;
            p.hp = 50;
            p.armor = 0;
            p.timeSinceDamage = 0;
            this.audio.playRevive?.();
            this._showBanner('RÉANIMÉ', `${mate.name} vous a remis sur pied !`, 1.8);
            this._addReturnFeed(p, 'avez été réanimé');
            this.viewModel.setVisible(true);
            $('crosshair').classList.remove('hidden');
            $('downed-hud')?.classList.add('hidden');
            return;
          }
        } else {
          p.reviveProgress = Math.max(0, (p.reviveProgress || 0) - dt * 0.6);
        }
      }
      // HUD d'agonie
      const dh = $('downed-hud');
      if (dh) {
        dh.classList.remove('hidden');
        this._setHudText('downed-timer', p.downedTimer.toFixed(1));
        const hint = $('downed-hint');
        if (hint) {
          const mate = revivingMate || (this.mode === 'duo'
            ? this.bots.find((b) => b.alive && !b.downed && b.squadId === p.squadId)
            : null);
          hint.textContent = revivingMate
            ? `Réanimation par ${revivingMate.name}… ${Math.round(p.reviveProgress * 100)}%`
            : mate
              ? `Attendez ${mate.name} ou maintenez [G] / [B] pour abandonner`
              : 'Maintenez [G] / [B] pour abandonner';
        }
      }
      // Caméra au sol
      this.camera.position.set(p.pos.x, p.pos.y + 0.55, p.pos.z);
      this.camera.quaternion.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0.18, 'YXZ'));
      this.camera.fov = 72;
      this.camera.updateProjectionMatrix();
      $('crosshair').classList.add('hidden');
      $('action-prompt').classList.add('hidden');
      return;
    }
    $('downed-hud')?.classList.add('hidden');

    // Ombre portée du joueur (masquée pendant le largage en parachute)
    if (this.playerShadow) {
      this.playerShadow.visible = !p.dropState;
      if (!p.dropState) {
        this.playerShadow.position.set(p.pos.x, p.pos.y, p.pos.z);
        this.playerShadow.scale.y = p.crouching ? 0.72 : 1;
      }
    }

    // Largage en parachute : physique dédiée, pas de combat tant qu'on est en l'air
    if (p.dropState) {
      this._updateDrop(dt);
      return;
    }

    // Régénération lente de la vie (style Warzone) après un délai sans dégât
    // (perk Vitalité : délai réduit de moitié et régénération +50 %)
    p.timeSinceDamage += dt;
    const regenDelay = p.perk === 'vitality' ? GAME_CONFIG.healthRegenDelay * 0.5 : GAME_CONFIG.healthRegenDelay;
    const regenRate = p.perk === 'vitality' ? GAME_CONFIG.healthRegenRate * 1.5 : GAME_CONFIG.healthRegenRate;
    if (p.hp < 100 && p.timeSinceDamage >= regenDelay) {
      p.hp = Math.min(100, p.hp + regenRate * dt);
    }

    // Rechargement / cadences
    if (p.fireCooldown > 0) p.fireCooldown -= dt;
    if (p.slideCooldown > 0) p.slideCooldown = Math.max(0, p.slideCooldown - dt);
    // Pose d'une plaque d'armure (style Warzone)
    if (p.plateTimer > 0) {
      p.plateTimer -= dt;
      if (p.plateTimer <= 0) {
        p.plateTimer = 0;
        if (p.plates > 0 && p.armor < 100) {
          p.plates--;
          p.armor = Math.min(100, p.armor + 50);
          this.audio.playPlate();
          this._updateHUD();
        }
      }
    }
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        const w = WEAPONS[p.activeId];
        const st = w ? p.ammo[w.id] : null;
        if (w && st) {
          const maxMag = st.maxMag ?? w.magSize;
          const take = Math.min(maxMag - st.mag, st.res);
          st.mag += take;
          st.res -= take;
        }
        this._updateHUD();
      }
    }

    // Tir automatique (souris verrouillée ou gâchette droite manette)
    if (this.mouseDown && this.pointerLocked) {
      const w = WEAPONS[p.activeId];
      if (w && w.auto && p.fireCooldown <= 0 && p.reloadTimer <= 0) {
        this._tryPlayerFire();
      }
    }

    // === ENTRÉES MANETTE EN JEU ===
    const gpConnected = this.gamepad.connected;
    let gpMoveFwd = 0;
    let gpMoveStrafe = 0;
    let gpPlantHold = false;

    if (gpConnected) {
      // Aim-assist léger (ralentissement + attraction douce vers ennemi proche du centre)
      let aimSlow = 1.0;
      const _look = this._tmpLook || (this._tmpLook = new THREE.Vector3());
      const _bPos = this._tmpBotPos || (this._tmpBotPos = new THREE.Vector3());
      const _toB = this._tmpToBot || (this._tmpToBot = new THREE.Vector3());
      _look.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      if (this.gpAimAssist && this.gamepad.isRecentlyActive()) {
        let bestDot = 0.965; // ~15° cône
        let bestTarget = null;
        for (const b of this.bots) {
          if (!b.alive || b.downed) continue;
          if (this._isAllyActor(b, p)) continue;
          _bPos.set(b.pos.x, b.pos.y + 1.32, b.pos.z);
          _toB.copy(_bPos).sub(this.camera.position);
          const dist = _toB.length();
          if (dist > 55) continue;
          _toB.divideScalar(dist);
          const dot = _look.dot(_toB);
          if (dot > bestDot && this.map.hasLineOfSight(this.camera.position, _bPos)) {
            bestDot = dot;
            bestTarget = _bPos;
          }
        }
        if (bestTarget) {
          // Aide à la visée = simple ralentissement du stick quand un ennemi
          // est proche du réticule. Aucune rotation automatique : elle forçait
          // la visée vers l'ennemi « en face » dès qu'on bougeait ou visait.
          aimSlow = 0.56;
        }
      }

      // Stick droit : visée
      if (this.gamepad.look.mag > 0) {
        const scopeMult = p.scoped ? 0.38 : p.ads ? Math.max(0.5, (WEAPONS[p.activeId]?.adsFov || 72) / 72) : 1.0;
        const speedRad = this.gpSens * scopeMult * aimSlow;
        p.yaw -= this.gamepad.look.x * speedRad * dt;
        p.pitch -= this.gamepad.look.y * speedRad * 0.78 * dt;
        p.pitch = Math.max(-1.42, Math.min(1.42, p.pitch));
        this.viewModel.addSway(this.gamepad.look.x * 16, this.gamepad.look.y * 16);
      }

      // Stick gauche : déplacement analogique
      gpMoveStrafe = this.gamepad.move.x;
      gpMoveFwd = -this.gamepad.move.y;

      // Gâchette RT (R2) : tirer / lancer grenade / couteau.
      // Appui mémorisé (consumeBufferedPress) pour ne jamais rater un tir bref.
      if (this.gamepad.consumeBufferedPress(GP.RT, 200)) {
        this.audio.ensureContext();
        if (p.activeId === 'he' || p.activeId === 'flash' || p.activeId === 'mine') {
          this._throwGrenade(p.activeId);
        } else {
          this._tryPlayerFire();
        }
      } else if (this.gamepad.held(GP.RT)) {
        const wNow = WEAPONS[p.activeId];
        if (wNow && wNow.auto && p.fireCooldown <= 0 && p.reloadTimer <= 0) {
          this._tryPlayerFire();
        }
      }

      // RB / LB : changer d'arme
      if (this.gamepad.consumeBufferedPress(GP.RB, 200)) this._cycleWeapon(1);
      if (this.gamepad.consumeBufferedPress(GP.LB, 200)) this._cycleWeapon(-1);

      // Croix directionnelle : accès rapide armes
      if (this.gamepad.consumeBufferedPress(GP.DPAD_UP, 200) && p.primaryId) this._equipWeapon(p.primaryId);
      if (this.gamepad.consumeBufferedPress(GP.DPAD_RIGHT, 200)) this._equipWeapon(p.pistolId);
      if (this.gamepad.consumeBufferedPress(GP.DPAD_DOWN, 200)) this._equipWeapon('knife');
      if (this.gamepad.consumeBufferedPress(GP.DPAD_LEFT, 200)) {
        if (p.activeId !== 'he' && p.heCount > 0) this._equipWeapon('he');
        else if (p.flashCount > 0) this._equipWeapon('flash');
        else if (p.mineCount > 0) this._equipWeapon('mine');
      }

      // A : saut au sol, ouverture de la voile en l'air (toits / tours) | B : accroupi / glissade | L3 : sprint tactique
      if (this.gamepad.consumeBufferedPress(GP.A, 200) && this.phase !== 'buy') {
        if (p.climbLadder) {
          this._detachFromLadder(true);
        } else if (p.onGround) {
          p.velY = GAME_CONFIG.jumpVelocity;
          p.onGround = false;
          this.audio.playJump();
        } else {
          this._tryDeployChute();
        }
      }
      if (this.gamepad.consumeBufferedPress(GP.B, 200)) {
        if (p.sprinting || p.tacticalSprint || p.tacSprintActive) {
          if (this._tryStartSlide()) this.gpCrouchToggle = false;
          else this.gpCrouchToggle = !this.gpCrouchToggle;
        } else {
          this.gpCrouchToggle = !this.gpCrouchToggle;
        }
      }
      if (this.gamepad.consumeBufferedPress(GP.L3, 200)) {
        this._tryStartTacticalSprint('pad');
      }

      // X : contextuel — maintenir pour planter/désamorcer la C4, sinon recharger / ramasser
      const canPlant = p.team === 'T' && p.hasBomb && !this.bombState.planted && !!this.map.getBombSiteAt(p.pos) && this.phase === 'live';
      const canDefuse = p.team === 'CT' && this.bombState.planted && !this.bombState.defused && p.pos.distanceTo(this.bombState.pos) < 3.0;
      if (canPlant || canDefuse) {
        gpPlantHold = this.gamepad.held(GP.X);
      } else if (this.gamepad.consumeBufferedPress(GP.X, 220)) {
        if (!this._tryWorldInteract() && !this._tryLootInteraction()) this._startReload();
      }

      // Y : Menu d'achat (4v4) ou pose d'une plaque d'armure (Battle Royale)
      if (this.gamepad.consumeBufferedPress(GP.Y, 220)) {
        if (this._isBRMode() && this.player.plates > 0 && this.player.armor < 100) this._startPlate();
        else this._openBuyMenu(true);
      }

      // Select / Share : tableau des scores
      if (this.gamepad.held(GP.SELECT)) {
        this._renderScoreboard();
        $('scoreboard-overlay').classList.remove('hidden');
      } else if (!this.keys.has('Tab')) {
        $('scoreboard-overlay').classList.add('hidden');
      }

      // R3 : carte tactique
      if (this.gamepad.consumeBufferedPress(GP.R3, 220)) {
        this._toggleTacMap(true);
        return;
      }

      // Start / Options : Pause
      if (this.gamepad.consumeBufferedPress(GP.START, 220)) {
        this._openPause();
        return;
      }
    }

    // Récupération recul
    p.recoilPitch = THREE.MathUtils.lerp(p.recoilPitch, 0, Math.min(1, dt * 8.5));
    p.recoilYaw = THREE.MathUtils.lerp(p.recoilYaw, 0, Math.min(1, dt * 8.5));
    p.spreadExtra = THREE.MathUtils.lerp(p.spreadExtra, 0, Math.min(1, dt * 5.2));

    // Mouvement physique ZQSD (AZERTY) + WASD (QWERTY) + Flèches + Stick gauche
    // Course par défaut, Shift = sprint, double-Shift = sprint tactique, Alt = marche tactique silencieuse
    let kbFwd = 0;
    let kbStrafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('KeyZ') || this.keys.has('ArrowUp')) kbFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbFwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbStrafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) kbStrafe -= 1;
    const kbMoving = Math.abs(kbFwd) + Math.abs(kbStrafe) > 0;

    let fwd = gpMoveFwd + kbFwd;
    let strafe = gpMoveStrafe + kbStrafe;

    const padMag = Math.hypot(gpMoveFwd, gpMoveStrafe);
    const padMoving = padMag > 0.04;
    const padSilentWalk = padMoving && !kbMoving && padMag < 0.48;
    const padSprint = padMoving && !kbMoving && padMag >= 0.72;
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const altHeld = this.keys.has('AltLeft') || this.keys.has('AltRight');

    // Figé pendant la phase d'achat (on peut viser/acheter, pas se déplacer)
    if (this.phase === 'buy') {
      fwd = 0;
      strafe = 0;
    }

    p.crouching = this.keys.has('ControlLeft') || this.keys.has('KeyC') || this.gpCrouchToggle || p.slideTimer > 0;
    p.walking = altHeld || padSilentWalk;

    // Visée (ADS) : maintien clic droit / LT pour toutes les armes (lunette complète pour l'AWP)
    const w = WEAPONS[p.activeId];
    const ltHeld = this.gamepad.connected && (this.gamepad.held(GP.LT) || this.gamepad.trigger(GP.LT) > 0.2);
    const adsInput = this.aimHeld || ltHeld;
    const adsWanted = !!(w && w.adsFov) && adsInput && p.reloadTimer <= 0 && p.slideTimer <= 0;
    p.ads = adsWanted;
    if (p.ads) p.tacSprintActive = false;
    const wantScoped = p.ads && !!w && !!w.hasScope;
    if (wantScoped !== p.scoped) {
      p.scoped = wantScoped;
      $('scope-overlay').classList.toggle('hidden', !p.scoped);
      $('crosshair').classList.toggle('hidden', p.scoped);
      this.viewModel.setVisible(!p.scoped);
    }

    const rawLen = Math.hypot(fwd, strafe);
    const isMoving = rawLen > 0.04;
    const forwardInput = fwd > 0.15;

    // Gestion du sprint tactique (double-Shift / L3) : durée limitée + recharge progressive
    if (p.tacSprintActive) {
      if (p.crouching || p.walking || p.scoped || !forwardInput) {
        p.tacSprintActive = false;
      } else if (p.tacSprintSource === 'key' && !shiftHeld) {
        p.tacSprintActive = false;
      } else if (p.tacSprintSource === 'pad' && padMag < 0.3) {
        p.tacSprintActive = false;
      }
    }
    if (p.tacSprintActive) {
      p.tacSprintStamina = Math.max(0, p.tacSprintStamina - dt);
      if (p.tacSprintStamina <= 0) {
        p.tacSprintActive = false;
        p.tacSprintExhausted = true; // épuisé : il faut recharger avant de relancer
      }
    } else {
      p.tacSprintStamina = Math.min(
        GAME_CONFIG.tacSprintDuration,
        p.tacSprintStamina + GAME_CONFIG.tacSprintRecharge * dt
      );
      const restartAt = GAME_CONFIG.tacSprintPlayerRestart ?? 1.2;
      if (p.tacSprintExhausted && p.tacSprintStamina >= restartAt) p.tacSprintExhausted = false;
    }
    p.tacticalSprint = p.tacSprintActive && isMoving && forwardInput && !p.crouching && !p.walking && !p.ads;
    p.sprinting = !p.tacticalSprint && isMoving && forwardInput && !p.crouching && !p.walking && !p.ads && (shiftHeld || padSprint);

    // Souffle de course pendant le sprint tactique
    if (p.tacticalSprint) this.audio.startTacSprintLoop(0.7);
    else this.audio.stopTacSprintLoop();

    // Jauge de course tactique (temporaire, se recharge quand on ne l'utilise pas)
    const tsEl = $('tac-stamina');
    if (tsEl) {
      const ratio = p.tacSprintStamina / GAME_CONFIG.tacSprintDuration;
      const show = p.tacSprintActive || p.tacSprintExhausted || ratio < 0.999;
      tsEl.classList.toggle('hidden', !show);
      tsEl.classList.toggle('exhausted', !!p.tacSprintExhausted);
      const label = $('tac-stamina-label');
      if (label) {
        const text = p.tacSprintExhausted
          ? 'ÉPUISÉE — RECHARGE'
          : (p.tacSprintActive ? 'COURSE TACTIQUE' : 'RECHARGE…');
        if (label.textContent !== text) label.textContent = text;
      }
      const fill = $('tac-stamina-fill');
      if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
    }

    let speed;
    if (p.crouching) speed = GAME_CONFIG.crouchSpeed;
    else if (p.walking) speed = GAME_CONFIG.tacticalWalkSpeed;
    else if (p.tacticalSprint) speed = GAME_CONFIG.tacticalSprintSpeed;
    else if (p.sprinting) speed = GAME_CONFIG.sprintSpeed;
    else speed = GAME_CONFIG.runSpeed;
    speed *= w ? w.moveSpeedMult : 1;
    if (p.scoped) speed *= 0.55;
    else if (p.ads) speed *= 0.68;

    let moveNorm = 0;
    if (p.slideTimer > 0) {
      // Glissade : élan conservé qui décroît, direction verrouillée
      p.slideTimer = Math.max(0, p.slideTimer - dt);
      const k = Math.max(0, p.slideTimer / GAME_CONFIG.slideDuration);
      const dx = p.slideVX * (0.35 + 0.65 * k) * dt;
      const dz = p.slideVZ * (0.35 + 0.65 * k) * dt;
      // Déplacement horizontal par petits pas (évite de traverser les murs fins)
      const hSteps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.22));
      const startX = p.pos.x;
      const startZ = p.pos.z;
      for (let s = 0; s < hSteps; s++) {
        p.pos.x += dx / hSteps;
        p.pos.z += dz / hSteps;
        const col = this.map.resolvePosition(p.pos, GAME_CONFIG.playerRadius, p.crouching ? 1.26 : GAME_CONFIG.playerHeight, p.velY);
        if (col.hitCeiling && p.velY > 0) p.velY = 0;
      }
      const moved = Math.hypot(p.pos.x - startX, p.pos.z - startZ);
      // Contre un mur : la glissade s'arrête au lieu de glisser sur place
      if (moved < Math.hypot(dx, dz) * 0.25) p.slideTimer = 0;
      this._playerSpeed = moved / Math.max(dt, 1e-4);
      moveNorm = 1.2;
      if (p.slideTimer <= 0) {
        p.slideVX = 0;
        p.slideVZ = 0;
      }
    } else if (rawLen > 0.04) {
      const clampedLen = Math.min(1, rawLen);
      fwd /= rawLen;
      strafe /= rawLen;
      if (!p.climbLadder) {
        const sin = Math.sin(p.yaw);
        const cos = Math.cos(p.yaw);
        const dx = (-sin * fwd + cos * strafe) * speed * clampedLen * dt;
        const dz = (-cos * fwd - sin * strafe) * speed * clampedLen * dt;
        const hSteps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.22));
        for (let s = 0; s < hSteps; s++) {
          p.pos.x += dx / hSteps;
          p.pos.z += dz / hSteps;
          const col = this.map.resolvePosition(p.pos, GAME_CONFIG.playerRadius, p.crouching ? 1.26 : GAME_CONFIG.playerHeight, p.velY);
          if (col.hitCeiling && p.velY > 0) p.velY = 0;
        }
        this._playerSpeed = Math.hypot(dx, dz) / dt;
        moveNorm = (speed * clampedLen) / GAME_CONFIG.runSpeed;

        if (p.onGround && !p.walking && !p.crouching && clampedLen > 0.55) {
          this.stepDist += Math.hypot(dx, dz);
          const stepThreshold = p.tacticalSprint ? 2.9 : p.sprinting ? 2.6 : 2.3;
          if (this.stepDist > stepThreshold) {
            this.stepDist = 0;
            const zone = this.map.getZoneName(p.pos);
            const surf = zone !== 'Sable II' ? 'stone' : 'sand';
            const vol = (p.tacticalSprint ? 1.25 : p.sprinting ? 1.1 : 1.0) * (p.perk === 'stealth' ? 0.45 : 1);
            this.audio.playFootstep(surf, null, vol);
          }
        }
      }
    }

    // Hissage (mantle) façon Warzone : saut contre un rebord → on se hisse dessus
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const moveDirX = -sinY * fwd + cosY * strafe;
    const moveDirZ = -cosY * fwd - sinY * strafe;

    // === Échelles : montée / descente fluides, accroche extérieure ou depuis le toit ===
    let onLadder = false;
    let ladderHere = this.map.getLadderAt(p.pos);
    if (!ladderHere && p.mantleTimer <= 0 && p.ladderCooldown <= 0 && rawLen > 0.2) {
      // Rattrapage : approche de biais près d'une échelle (côté extérieur uniquement)
      const near = this.map.getLadderNear(p.pos, 1.45);
      if (near && moveDirX * near.inX + moveDirZ * near.inZ > 0.35) ladderHere = near;
    }
    if (ladderHere && p.mantleTimer <= 0 && p.ladderCooldown <= 0) {
      const l = ladderHere;
      const toward = moveDirX * l.inX + moveDirZ * l.inZ;
      const onRoofLevel = Math.abs(p.pos.y - l.exitY) < 0.55;
      if (p.climbLadder === l) {
        // Déjà accroché : la logique de montée ci-dessous prend le relais.
      } else if (onRoofLevel) {
        // Zone du toit : ne jamais s'accrocher en montée depuis le point de
        // sortie. Marcher vers la façade (sens inverse de inX/inZ) déclenche
        // un court mantle par-dessus l'acrotère jusqu'au haut de l'échelle.
        if (p.onGround && rawLen > 0.2 && toward < -0.25) {
          this._startMantle({ x: l.x, z: l.z, y: l.topY - 0.06 }, l);
        }
      } else if (rawLen > 0.2 && toward > 0.25 && p.pos.y < l.topY - 0.15) {
        p.climbLadder = l;
      }
    }
    if (p.climbLadder) {
      const l = p.climbLadder;
      if (ladderHere === l && p.mantleTimer <= 0) {
        const toward = moveDirX * l.inX + moveDirZ * l.inZ;
        const onRoof = p.onGround && Math.abs(p.pos.y - l.exitY) < 0.55;
        if (onRoof) {
          p.climbLadder = null;
          p.ladderClimbDir = 0;
        } else {
          onLadder = true;
          // Se coller au plan de l'échelle et rester centré : verrouille la
          // composante normale et supprime les oscillations latérales.
          const k = Math.min(1, dt * 16);
          p.pos.x += (l.x - p.pos.x) * k;
          p.pos.z += (l.z - p.pos.z) * k;
          // Monter / descendre selon la direction de déplacement (avant / arrière)
          const climb = toward > 0.2 ? 1 : toward < -0.2 ? -1 : 0;
          if (climb !== 0) {
            const prevY = p.pos.y;
            p.pos.y = Math.max(l.baseY, Math.min(l.topY, p.pos.y + climb * GAME_CONFIG.ladderSpeed * dt));
            const movedY = Math.abs(p.pos.y - prevY);
            p.climbDist += movedY;
            if (movedY > 0.0005) {
              if (climb > 0) {
                // Montée : son métallique dédié au premier appui puis cadence régulière
                if (p.ladderClimbDir !== 1) {
                  p.ladderClimbDir = 1;
                  p.climbDist = 0;
                  this.audio.playLadderClimb?.();
                } else if (p.climbDist > 1.7) {
                  p.climbDist = 0;
                  this.audio.playLadderClimb?.();
                }
              } else {
                // Descente : même son métallique, légèrement plus grave
                if (p.ladderClimbDir !== -1) {
                  p.ladderClimbDir = -1;
                  p.climbDist = 0;
                  this.audio.playLadderClimb?.(null, true);
                } else if (p.climbDist > 1.7) {
                  p.climbDist = 0;
                  this.audio.playLadderClimb?.(null, true);
                }
              }
            }
          }
          p.velY = 0;
          p.onGround = false;
          p.sprinting = false;
          p.tacticalSprint = false;
          p.tacSprintActive = false;
          if (p.pos.y >= l.topY - 0.01 && climb > 0) {
            // Haut de l'échelle : bascule fluide sur le toit
            this._startMantle({ x: l.exitX, z: l.exitZ, y: l.exitY }, null);
            p.climbLadder = null;
            p.ladderClimbDir = 0;
            onLadder = false;
          } else if (p.pos.y <= l.baseY + 0.01 && climb < 0) {
            // Bas de l'échelle : on repose les pieds au sol
            p.pos.y = l.baseY;
            p.onGround = true;
            p.climbLadder = null;
            p.ladderCooldown = 0.2;
            p.ladderClimbDir = 0;
            onLadder = false;
          }
        }
      } else {
        p.climbLadder = null;
        p.ladderClimbDir = 0;
      }
    }

    if (p.mantleTimer > 0) {
      p.mantleTimer = Math.max(0, p.mantleTimer - dt);
      const t = 1 - p.mantleTimer / p.mantleDuration;
      const k = t * t * (3 - 2 * t); // smoothstep
      p.pos.x = p.mantleFrom.x + (p.mantleTo.x - p.mantleFrom.x) * k;
      p.pos.z = p.mantleFrom.z + (p.mantleTo.z - p.mantleFrom.z) * k;
      p.pos.y = p.mantleFrom.y + (p.mantleTo.y - p.mantleFrom.y) * Math.min(1, k * 1.35);
      p.velY = 0;
      if (p.mantleTimer <= 0) {
        p.pos.copy(p.mantleTo);
        const nextLadder = p.mantleLadder;
        p.mantleLadder = null;
        if (nextLadder) {
          // Transfert toit → échelle : accroché au haut de l'échelle, la
          // descente continue tant que le joueur pousse vers la façade.
          p.climbLadder = nextLadder;
          p.ladderCooldown = 0;
          p.onGround = false;
        } else {
          p.onGround = true;
        }
      }
    } else if (!onLadder && !p.onGround && rawLen > 0.2 && p.velY <= 2.5) {
      const ledge = this.map.findMantleLedge(
        p.pos, GAME_CONFIG.playerRadius, GAME_CONFIG.playerHeight, 1.05,
        { x: moveDirX, z: moveDirZ }
      );
      if (ledge) this._startMantle(ledge);
    }

    // Gravité & collisions (intégration verticale par petits pas : pas de
    // traversée des toits / planchers / caisses même à grande vitesse)
    if (p.mantleTimer <= 0 && !onLadder) {
      p.velY -= GAME_CONFIG.gravity * dt;
      const fall = Math.abs(p.velY) * dt;
      const vSteps = Math.max(1, Math.min(12, Math.ceil(fall / 0.35)));
      const vdt = dt / vSteps;
      const h = p.crouching ? 1.26 : GAME_CONFIG.playerHeight;
      // État sol recalculé chaque frame : indispensable en quittant un toit /
      // un rebord (sinon onGround reste true en l'air et bloque le parachute)
      p.onGround = false;
      let fallImpact = 0;
      for (let s = 0; s < vSteps; s++) {
        p.pos.y += p.velY * vdt;
        this._clampWindowHeight(p);
        const col = this.map.resolvePosition(p.pos, GAME_CONFIG.playerRadius, h, p.velY);
        if (col.hitCeiling && p.velY > 0) {
          // Tête contre un linteau / plafond : la montée s'arrête sur place.
          p.velY = 0;
          break;
        }
        if (col.onGround) {
          fallImpact = Math.max(0, -p.velY);
          p.velY = 0;
          p.onGround = true;
          break;
        }
      }
      // Dégâts de chute à l'atterrissage (sous voile, _landDrop court-circuite
      // ce chemin ; un saut normal retombe à ~7,6 m/s < fallSafeSpeed = 12).
      if (fallImpact > GAME_CONFIG.fallSafeSpeed) {
        const dealt = this._applyFallDamage(fallImpact);
        if (dealt > 0 && (!p.alive || p.downed)) return;
      }
    }

    // Ramasser bombe tombée (si T)
    if (p.team === 'T' && this.bombState.dropped && !this.bombState.planted) {
      if (p.pos.distanceTo(this.bombState.pos) < 1.8) {
        p.hasBomb = true;
        this.bombState.dropped = false;
        this.bombState.mesh.visible = false;
        this.audio.playPickup?.();
        this._showBanner('C4 RÉCUPÉRÉE', 'Direction Site A ou B', 1.5);
      }
    }

    // Interaction E / X (manette) : Planter / Désamorcer
    const holdingE = this.keys.has('KeyE') || gpPlantHold;
    const actionKeyLabel = this.gamepad.isRecentlyActive() ? '[X]' : '[E]';
    const siteAt = this.map.getBombSiteAt(p.pos);
    let promptText = '';
    let progress = -1;

    if (p.team === 'T' && p.hasBomb && !this.bombState.planted && siteAt && this.phase === 'live') {
      if (holdingE) {
        p.plantProgress += dt / GAME_CONFIG.plantTime;
        promptText = `AMORÇAGE C4 — ${siteAt.label}...`;
        progress = p.plantProgress;
        if (p.plantProgress >= 1) {
          p.plantProgress = 0;
          this._plantBomb(p, siteAt.id);
        }
      } else {
        p.plantProgress = 0;
        promptText = `Maintenez ${actionKeyLabel} pour amorcer la C4 (${siteAt.label})`;
      }
    } else if (p.team === 'CT' && this.bombState.planted && !this.bombState.defused && p.pos.distanceTo(this.bombState.pos) < 3.0) {
      if (holdingE) {
        p.defuseProgress += dt / GAME_CONFIG.defuseTime;
        promptText = 'DÉSAMORÇAGE C4...';
        progress = p.defuseProgress;
        if (p.defuseProgress >= 1) {
          p.defuseProgress = 0;
          this._defuseBomb(p);
        }
      } else {
        p.defuseProgress = 0;
        promptText = `Maintenez ${actionKeyLabel} pour désamorcer la C4`;
      }
    } else {
      p.plantProgress = 0;
      p.defuseProgress = 0;
      if (this.phase === 'buy') {
        promptText = this.gamepad.isRecentlyActive()
          ? 'Appuyez sur [Y] pour ouvrir le menu d’achat'
          : 'Appuyez sur [B] pour ouvrir le menu d’achat';
      }
    }

    // Duo : réanimer un coéquipier à terre en maintenant E / X à proximité
    if (this.mode === 'duo' && p.alive && !p.downed) {
      const downedMate = this.bots.find((b) => b.alive && b.downed && b.squadId === p.squadId);
      if (downedMate) {
        const d = Math.hypot(downedMate.pos.x - p.pos.x, downedMate.pos.z - p.pos.z);
        if (d < 2.8) {
          const reviveHeld = this.keys.has('KeyE') || (this.gamepad.connected && this.gamepad.held(GP.X));
          if (reviveHeld) {
            downedMate.reviveProgress = Math.min(1, (downedMate.reviveProgress || 0) + dt / 3.0);
            promptText = `RÉANIMATION — ${downedMate.name}...`;
            progress = downedMate.reviveProgress;
            if (downedMate.reviveProgress >= 1) {
              downedMate.revive(50);
              if (this.matchStats) this.matchStats.revives++;
              this.audio.playRevive?.();
              this._showBanner('COÉQUIPIER RÉANIMÉ', `${downedMate.name} est de retour !`, 1.8);
              this._addReturnFeed(downedMate, 'a été réanimé');
              promptText = '';
              progress = -1;
            }
          } else {
            downedMate.reviveProgress = Math.max(0, (downedMate.reviveProgress || 0) - dt * 0.6);
            promptText = `Maintenez ${this.gamepad.isRecentlyActive() ? '[X]' : '[E]'} pour réanimer ${downedMate.name}`;
          }
        }
      }
    }

    // Pose d'une plaque d'armure en cours
    if (p.plateTimer > 0) {
      promptText = 'POSE D’UNE PLAQUE D’ARMURE...';
      progress = 1 - p.plateTimer / GAME_CONFIG.plateTime;
    }

    // Invite boutique / largage de loadout à proximité
    if (!promptText && this.screen === 'playing') {
      const key = this.gamepad.isRecentlyActive() ? '[X]' : '[E]';
      const station = (this.map?.buyStations || []).find((s) =>
        Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 2.8 && Math.abs(p.pos.y - (s.y || 0)) < 2.5);
      if (station) {
        promptText = `Boutique ${key} — appeler un largage de loadout`;
      } else {
        const drop = (this.loadoutDrops || []).find((d) =>
          d.landed && !d.botDrop && Math.hypot(p.pos.x - d.pos.x, p.pos.z - d.pos.z) < 2.8);
        if (drop) {
          promptText = drop.shared
            ? `Largage du coéquipier — prendre le meilleur ${key}`
            : `Ouvrir le largage de loadout ${key}`;
        }
      }
    }

    // Invite de ramassage quand on vise une caisse, une arme ou des munitions au sol
    if (!promptText && this.screen === 'playing') {
      const tl = this._getTargetedLoot();
      if (tl) {
        const key = this.gamepad.isRecentlyActive() ? '[X]' : '[Clic G]';
        if (tl.type === 'plate') {
          promptText = `Plaques d’armure ${key}`;
        } else if (tl.type === 'ammo') {
          const at = tl.ammoType ? AMMO_TYPES[tl.ammoType] : null;
          promptText = `Munitions${at ? ` ${at.name}` : ''} ${key}`;
        } else {
          const lw = WEAPONS[tl.weaponId];
          if (lw) promptText = `${tl.type === 'crate' ? 'Ouvrir la caisse' : 'Ramasser'} — ${lw.name} ${key}`;
        }
      }
    }

    const ap = $('action-prompt');
    if (promptText) {
      ap.classList.remove('hidden');
      $('action-text').textContent = promptText;
      $('action-bar-wrap').classList.toggle('hidden', progress < 0);
      if (progress >= 0) $('action-bar').style.width = `${Math.min(100, progress * 100)}%`;
    } else {
      ap.classList.add('hidden');
    }

    // Traversée d'une vitre : elle se casse au contact
    this._checkGlassCollision();

    // Position caméra & rotation
    const eyeH = p.crouching ? GAME_CONFIG.playerCrouchEyeHeight : GAME_CONFIG.playerEyeHeight;
    this.camera.position.set(p.pos.x, p.pos.y + eyeH, p.pos.z);
    const slideK = p.slideTimer > 0 ? Math.max(0, p.slideTimer / GAME_CONFIG.slideDuration) : 0;
    const slideRoll = slideK > 0 ? Math.sin(Math.min(1, slideK) * Math.PI) * GAME_CONFIG.slideCameraRoll : 0;
    const euler = new THREE.Euler(
      Math.max(-1.45, Math.min(1.45, p.pitch + p.recoilPitch)),
      p.yaw + p.recoilYaw,
      slideRoll,
      'YXZ'
    );
    this.camera.quaternion.setFromEuler(euler);

    // Champ de vision : sprint (élargi), glissade, visée ADS (zoom), lunette AWP (22°)
    let targetFov;
    if (p.scoped) targetFov = 22;
    else if (p.ads) targetFov = (w && w.adsFov) || 50;
    else if (slideK > 0) targetFov = 72 + 5 + 5 * slideK;
    else targetFov = 72 + (p.tacticalSprint ? 6 : p.sprinting ? 3 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      const k = (targetFov === 22 || this.camera.fov === 22) ? 1 : Math.min(1, dt * 12);
      this.camera.fov += (targetFov - this.camera.fov) * k;
      if (Math.abs(this.camera.fov - targetFov) < 0.06) this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Animation arme + écartement dynamique du réticule (resserré en visée)
    this.viewModel.update(dt, p.onGround ? Math.min(1.6, moveNorm) : 0.15, p.ads && !p.scoped);
    const gapBase = 5 + moveNorm * 9 + p.spreadExtra * 260 + (p.onGround ? 0 : 12);
    const gap = p.ads && !p.scoped ? gapBase * 0.45 : gapBase;
    $('crosshair').style.setProperty('--gap', `${gap.toFixed(1)}px`);
  };
