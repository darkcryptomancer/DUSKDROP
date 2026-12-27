// Déroulement des manches, C4 et fin de partie
import * as THREE from 'three';
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { $ } from '../ui/dom.js';
import { BOT_NAMES, BOT_PSEUDOS, GAME_CONFIG, WEAPONS, applyAttachmentLoadout, magUpgradeMult } from '../core/config.js';
import { BotAgent } from '../entities/bots/index.js';
import { t } from '../core/i18n.js';
import { ITEM_BY_ID, WEAPON_SKINS } from '../core/profile.js';

// Écran de fin de match injecté au chargement (index.html reste minimal).
const MATCH_END_MARKUP = `
  <div id="match-end" class="overlay hidden">
    <div class="pause-card match-end-card">
      <div id="me-top1" class="me-top1 hidden">🏆 TOP 1</div>
      <div id="me-kicker" class="brand-kicker">FIN DE MATCH</div>
      <h2 id="me-title">VICTOIRE</h2>
      <div id="me-score" class="me-score">5 — 2</div>
      <div id="me-stats" class="me-stats"></div>
      <div id="me-rewards" class="me-rewards"></div>
      <div id="me-progress" class="me-progress"></div>
      <div class="pause-actions">
        <button id="btn-rematch" class="btn-primary">REJOUER</button>
        <button id="btn-end-menu" class="btn-secondary">Menu principal</button>
      </div>
    </div>
  </div>
`;
document.body.insertAdjacentHTML('beforeend', MATCH_END_MARKUP);

StrikeArenaGame.prototype.startNewMatch = function (fromGamepad = false) {
    this.lastStartedWithGamepad = fromGamepad;
    // Les modes 4v4 utilisent l'arène compacte du thème sélectionné.
    const wantArena = !this._isBRMode();
    if (this.map && !!this.map.arena !== wantArena && this.textures && this.models) {
      this._setMap(this.mapId || this.map.mapId, { refreshLobby: false });
    }
    this._disposeVictoryScene?.();
    this._pendingEndInfo = null;
    this.audio.ensureContext();
    this.audio.setMusicMode('game');

    // Nettoyage anciens bots
    this._clearBots();
    this._clearTempFX();

    this.score = { CT: 0, T: 0 };
    this.lossStreak = { CT: 0, T: 0 };
    this.roundNumber = 1;
    this.matchTarget = this.mode === 'dm' ? 30 : this.mode === 'ctf' ? 3 : 0;
    this._clearCtfFlags?.();
    this.matchStats = { damage: 0, headshots: 0, shots: 0, hits: 0, startTime: performance.now() };
    this._startProfileLevel = this.profile?.level || 1;
    this._startWeaponLevels = {};
    if (this.profile) {
      for (const id of Object.keys(WEAPONS)) this._startWeaponLevels[id] = this.profile.weaponLevel(id);
    }

    const isBR = this._isBRMode();
    const isDuo = this.mode === 'duo';

    // Reset joueur : pistolet de base + couteau (le loadout s'obtient via les
    // boutiques en BR/Duo ; en 4v4 il est appliqué au début de la manche).
    this.player = this._createPlayerState();
    this.player.team = isBR ? 'BR' : 'CT';
    this.player.squadId = isDuo ? 0 : null;
    const prof = this.profile;
    // Applique les accessoires/camouflages de la collection aux stats des armes
    // (le chargeur amélioré est appliqué uniquement aux armes du loadout)
    applyAttachmentLoadout(prof?.data?.attachments || {});
    this.player.pistolId = 'usp';
    this.player.primaryId = null;
    this.player.activeId = 'usp';
    this.player.lastId = 'knife';
    this.player.ammo = { usp: { mag: WEAPONS.usp.magSize, res: WEAPONS.usp.reserveAmmo } };
    this.player.perk = 'none';
    // En BR/Duo, argent de départ suffisant pour tester/acheter un largage
    this.player.money = isBR ? GAME_CONFIG.brStartMoney : GAME_CONFIG.startMoney;
    // Boosts consommables achetés en boutique (2X XP / seconde vie)
    this.activeBoosts = {
      xp2: !!prof?.consumeBoost?.('xp2'),
      // La seconde vie n'est consommée qu'au moment où elle sauve le joueur
      secondLife: !!prof?.hasBoost?.('secondLife'),
    };
    if (this.activeBoosts.xp2 || this.activeBoosts.secondLife) {
      const parts = [];
      if (this.activeBoosts.xp2) parts.push('2X XP');
      if (this.activeBoosts.secondLife) parts.push('SECONDE VIE');
      this._showBanner('BOOSTS ACTIFS', parts.join(' • '), 2.4);
    }

    // Création des bots
    let idCounter = 1;

    if (isDuo) {
      // Battle Royale Duo : un coéquipier bot (binôme 0) et des binômes adverses de 2 bots
      const addBot = (squadId) => {
        this.bots.push(
          new BotAgent(
            idCounter,
            BOT_PSEUDOS[(idCounter - 1) % BOT_PSEUDOS.length] || `Bot_${idCounter}`,
            'BR',
            this.scene,
            this.map,
            this.difficulty,
            this.textures,
            this.models,
            this.modelAnimations,
            squadId
          )
        );
        idCounter++;
      };
      addBot(0); // coéquipier du joueur
      for (let squad = 1; squad < GAME_CONFIG.duoTeams; squad++) {
        addBot(squad);
        addBot(squad);
      }
    } else if (isBR) {
      // Battle Royale : 30 bots en free-for-all (équipe 'BR')
      for (let i = 0; i < GAME_CONFIG.brBotCount; i++) {
        const botId = idCounter++;
        this.bots.push(
          new BotAgent(
            botId,
            BOT_PSEUDOS[(botId - 1) % BOT_PSEUDOS.length] || `Bot_${botId}`,
            'BR',
            this.scene,
            this.map,
            this.difficulty,
            this.textures,
            this.models,
            this.modelAnimations
          )
        );
      }
    } else {
      // 3 coéquipiers CT (puisque le joueur est CT)
      for (let i = 0; i < GAME_CONFIG.teamSize - 1; i++) {
        const botName = BOT_NAMES.CT[i % BOT_NAMES.CT.length] || `CT_Bot_${idCounter}`;
        this.bots.push(
          new BotAgent(
            idCounter++,
            botName,
            'CT',
            this.scene,
            this.map,
            this.difficulty,
            this.textures,
            this.models,
            this.modelAnimations
          )
        );
      }

      // 4 ennemis T
      for (let i = 0; i < GAME_CONFIG.teamSize; i++) {
        const botName = BOT_NAMES.T[i % BOT_NAMES.T.length] || `T_Bot_${idCounter}`;
        this.bots.push(
          new BotAgent(
            idCounter++,
            botName,
            'T',
            this.scene,
            this.map,
            this.difficulty,
            this.textures,
            this.models,
            this.modelAnimations
          )
        );
      }
    }

    this.allActors = [this.player, ...this.bots];

    // Ajustements HUD selon le mode
    const tagCt = document.querySelector('.sb-ct .sb-tag');
    const tagT = document.querySelector('.sb-t .sb-tag');
    if (tagCt) tagCt.textContent = isBR ? 'VOUS' : 'CT';
    if (tagT) tagT.textContent = isBR ? 'BOTS' : 'T';
    const moneyBlock = document.querySelector('.money-block');
    if (moneyBlock) moneyBlock.style.display = '';

    $('main-menu').classList.add('hidden');
    $('pause-menu').classList.add('hidden');
    $('match-end').classList.add('hidden');
    $('buy-menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('crosshair').classList.remove('hidden');
    $('killfeed').innerHTML = '';

    this.viewModel.setVisible(true);
    this.screen = 'playing';
    this._startRound();
    if (!fromGamepad) this._requestLock();
  };

StrikeArenaGame.prototype._clearBots = function () {
    for (const b of this.bots) b.dispose();
    this.bots = [];
    this.spectateBot = null;
  };

StrikeArenaGame.prototype._clearTempFX = function () {
    for (const h of this.bulletHoles) {
      this.scene.remove(h);
      h.geometry?.dispose();
      h.material?.dispose();
    }
    this.bulletHoles = [];
    for (const t of this.tracers) {
      this.scene.remove(t.mesh);
      t.mesh.geometry?.dispose();
      t.mesh.material?.dispose();
    }
    this.tracers = [];
    for (const p of this.particles) {
      if (p.pooled) {
        p.mesh.visible = false;
        if (p.slot) p.slot.active = false;
      } else {
        this.scene.remove(p.mesh);
        p.mesh.material?.dispose();
      }
    }
    this.particles = [];
    for (const t of this.floatingTexts || []) {
      this.scene.remove(t.sprite);
      t.sprite.material?.dispose();
    }
    this.floatingTexts = [];
    for (const g of this.grenades) {
      this.scene.remove(g.mesh);
      g.mesh.geometry?.dispose();
      g.mesh.material?.dispose();
    }
    this.grenades = [];
    for (const m of this.mines || []) {
      this.scene.remove(m.mesh);
      m.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    }
    this.mines = [];
    for (const s of this.shellCasings || []) this.scene.remove(s.mesh);
    this.shellCasings = [];
    this._clearCtfFlags?.();
    this._clearLoadoutDrops?.();
    this._respawnQueue = [];
  };

StrikeArenaGame.prototype._startRound = function () {
    this._clearTempFX();
    this._clearLoot();
    this._spawnLootCrates();
    this.map?.restoreGlass?.();
    this.spectateBot = null;
    this.killCamMode = false;
    this.killCamTimer = 0;
    this._disposeKillCamCorpse();
    this.flashIntensity = 0;
    this.damageVignette = 0;

    // Reset bombe
    this.bombState.planted = false;
    this.bombState.defused = false;
    this.bombState.exploded = false;
    this.bombState.dropped = false;
    this.bombState.siteId = null;
    this.bombState.timer = GAME_CONFIG.bombTimer;
    this.bombState.beepAcc = 0;
    this.bombState.mesh.visible = false;

    // Reset flags for all actors
    this.allActors.forEach((a) => { a.hasBomb = false; });

    if (this._isBRMode()) {
      const isDuo = this.mode === 'duo';
      // === BATTLE ROYALE : un seul round, spawns répartis sur toute la carte ===
      this.phase = 'live';
      this.phaseTimer = 0;
      this.roundNumber = 1;

      // Répartit tous les combattants sur la carte (spirale à angle d'or + distance
      // minimale) pour éviter les atterrissages en grappe.
      const used = [];
      const b = this.map?.bounds || { minX: -230, maxX: 230, minZ: -230, maxZ: 230 };
      const maxR = Math.max(40, Math.min(230, Math.min(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 - 22));
      const spreadSpawn = () => {
        const idx = used.length;
        for (let attempt = 0; attempt < 140; attempt++) {
          const ang = idx * 2.399 + attempt * 0.9;
          const rad = Math.min(maxR, 25 + Math.sqrt((idx + attempt * 0.5) / 32) * (maxR - 25));
          const candidate = new THREE.Vector3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
          if (used.every((u) => u.distanceTo(candidate) > 30)) return candidate;
        }
        return new THREE.Vector3((Math.random() - 0.5) * maxR * 2, 0, (Math.random() - 0.5) * maxR * 2);
      };

      const playerSpawn = spreadSpawn();
      used.push(playerSpawn);
      this._respawnPlayer(playerSpawn);
      // Arrivée en parachute façon Warzone : largage en altitude
      this._startDrop(playerSpawn);
      // Zone de gaz qui se referme pendant la partie
      this._startGasZone();
      this.announcer.say('Opération Sable II, éliminez tous les hostiles de la zone.', { interrupt: true });

      // En Duo, les membres d'un même binôme sont largués côte à côte.
      const squadSpawns = isDuo ? new Map([[this.player.squadId ?? 0, playerSpawn]]) : null;
      const memberIdx = new Map();
      for (const a of this.allActors) {
        if (a.isPlayer) continue;
        let sp;
        if (isDuo) {
          const sid = a.squadId ?? 0;
          let base = squadSpawns.get(sid);
          if (!base) {
            base = spreadSpawn();
            used.push(base);
            squadSpawns.set(sid, base);
          }
          const m = memberIdx.get(sid) || 0;
          memberIdx.set(sid, m + 1);
          const ang = sid * 1.7 + m * Math.PI;
          sp = base.clone();
          sp.x += Math.cos(ang) * 3.5;
          sp.z += Math.sin(ang) * 3.5;
        } else {
          sp = spreadSpawn();
          used.push(sp);
        }
        a.respawn(sp);
        // Largage en altitude : les bots n'ont que le pistolet de base (Glock)
        // et descendent sous parachute sans pouvoir s'équiper avant le sol.
        a.prepareParachuteDrop();
      }

      if (isDuo) {
        this._showBanner(
          'BATTLE ROYALE DUO',
          `${GAME_CONFIG.duoTeams} binômes — le dernier binôme survivant l'emporte !`,
          3.0
        );
      } else {
        this._showBanner('BATTLE ROYALE', `${GAME_CONFIG.brBotCount + 1} combattants — le dernier survivant l'emporte !`, 3.0);
      }
      // Trêve après le largage : les bots se dispersent et s'équipent avant de s'affronter
      this.brCalmTimer = GAME_CONFIG.brCalmTime;
      this._updateHUD();
      return;
    }

    // === MODES 4v4 (avec minimap) : tactique C4, match à mort, capture de drapeau ===
    this._hideGasZone();
    const isRoundMode = this.mode === 'tac';
    const isDm = this.mode === 'dm';
    const isCtf = this.mode === 'ctf';
    if (isRoundMode) {
      this.phase = 'buy';
      this.phaseTimer = GAME_CONFIG.buyTime;
      // Site C4 visé par les terroristes, alterné à chaque manche
      this.roundSiteTarget = Math.random() < 0.5 ? 'A' : 'B';
      this.announcer.say('Nouvelle manche. Phase d’achat.', { interrupt: true });
    } else {
      this.phase = 'live';
      this.phaseTimer = 300;
      this.announcer.say(isCtf ? 'Capturez le drapeau adverse.' : 'Match à mort. Éliminez l’équipe adverse.', { interrupt: true });
    }

    // Attribution spawns: Joueur en spawn CT, ennemis en spawn T
    const ctSpawns = [...this.map.spawns.CT];
    const tSpawns = [...this.map.spawns.T];

    // 1. Spawn Player randomly in CT spawn if available
    let playerSpawn;
    if (ctSpawns.length > 0) {
      const spIndex = Math.floor(Math.random() * ctSpawns.length);
      playerSpawn = ctSpawns[spIndex].clone();
      this._respawnPlayer(playerSpawn);
    } else {
      console.error('No CT spawns found on map');
      this._respawnPlayer(new THREE.Vector3(0, 0, -78)); // Fallback
    }
    // En 4v4 (dm/ctf/tac), le joueur démarre avec son loadout actif
    this._applyLoadoutToPlayer(this.profile?.getActiveLoadout?.());

    // 2. Spawn bots
    let EnemyTIndex = 0;
    this.allActors.forEach((a) => {
      if (a.isPlayer) return; // Already spawned

      let sp;
      if (a.team === 'CT') {
        // Teammates -> close to player
        sp = this.player.pos.clone();
        sp.x += (Math.random() - 0.5) * 5;
        sp.z += (Math.random() - 0.5) * 5;
      } else {
        // Enemies -> T spawn
        if (tSpawns.length > 0) {
          sp = tSpawns[EnemyTIndex % tSpawns.length].clone();
          EnemyTIndex++;
        } else {
          sp = new THREE.Vector3(0, 0, 78);
        }
      }

      if (isDm || isCtf) {
        // Armes de départ équilibrées pour les bots (achat automatique)
        a.money = 6000;
        a.weaponId = a.team === 'CT' ? 'usp' : 'glock';
        a.buyForRound();
        a.respawn(sp);
      } else {
        // Achat des bots à partir de la 2e manche (manche 1 = pistolet de base pour tous)
        if (this.roundNumber > 1) a.buyForRound();
        a.respawn(sp);
      }
    });

    if (isCtf) this._setupCtf();

    // 3. Attribution de la bombe C4 à un Terroriste (bot) — mode tactique uniquement
    if (isRoundMode) {
      const tCarriers = this.allActors.filter((a) => a.team === 'T' && !a.isPlayer);
      if (tCarriers.length > 0) {
        const carrier = tCarriers[Math.floor(Math.random() * tCarriers.length)];
        carrier.hasBomb = true;
        if (carrier.c4Pack) carrier.c4Pack.visible = true;
      }
      this._showBanner(
        'PHASE DE PRÉPARATION',
        'Achetez votre équipement avec [B] avant le début de la manche',
        2.8
      );
    } else if (isDm) {
      this._showBanner('MATCH À MORT 4v4', `Première équipe à ${this.matchTarget} éliminations`, 3.0);
    } else if (isCtf) {
      this._showBanner('CAPTURE DE DRAPEAU 4v4', `Première équipe à ${this.matchTarget} captures`, 3.0);
    }
    this._updateHUD();
  };

// ---------------------------------------------------------------------------
// Capture de drapeau (4v4) : drapeaux CT / T, porteur, retour et captures
// ---------------------------------------------------------------------------
StrikeArenaGame.prototype._makeFlagMesh = function (color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.4, metalness: 0.6 })
  );
  pole.position.y = 1.6;
  pole.castShadow = true;
  g.add(pole);
  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.75, 0.06),
    new THREE.MeshStandardMaterial({ color, roughness: 0.75, emissive: color, emissiveIntensity: 0.25 })
  );
  cloth.position.set(0.65, 2.65, 0);
  cloth.castShadow = true;
  g.add(cloth);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.42, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.7, metalness: 0.3 })
  );
  base.position.y = 0.08;
  g.add(base);
  return g;
};

StrikeArenaGame.prototype._clearCtfFlags = function () {
  if (!this.ctf) return;
  for (const f of [this.ctf.ct, this.ctf.t]) {
    if (f?.mesh) {
      this.scene.remove(f.mesh);
      f.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    }
  }
  this.ctf = null;
};

StrikeArenaGame.prototype._setupCtf = function () {
  this._clearCtfFlags();
  // Bases des drapeaux centrées sur les spawns CT / T de la carte courante
  // (Sable II ≈ (0,-79) / (0,81), mais aussi valable sur les 3 cartes custom).
  const avgSpawn = (points, fx, fz) => {
    if (!points || !points.length) return new THREE.Vector3(fx, 0, fz);
    let x = 0;
    let z = 0;
    for (const p of points) { x += p.x; z += p.z; }
    return new THREE.Vector3(x / points.length, 0, z / points.length);
  };
  const ctHome = avgSpawn(this.map?.spawns?.CT, 0, -79);
  const tHome = avgSpawn(this.map?.spawns?.T, 0, 81);
  const ctMesh = this._makeFlagMesh(0x3b7ec2);
  const tMesh = this._makeFlagMesh(0xc44b32);
  ctMesh.position.copy(ctHome);
  tMesh.position.copy(tHome);
  this.scene.add(ctMesh, tMesh);
  this.ctf = {
    ct: { team: 'CT', home: ctHome, pos: ctHome.clone(), carrier: null, mesh: ctMesh, dropTimer: 0 },
    t: { team: 'T', home: tHome, pos: tHome.clone(), carrier: null, mesh: tMesh, dropTimer: 0 },
  };
  for (const a of this.allActors) a.carryingFlag = null;
};

StrikeArenaGame.prototype._flagOfTeam = function (team) {
  if (!this.ctf) return null;
  return team === 'CT' ? this.ctf.ct : this.ctf.t;
};

StrikeArenaGame.prototype._pickupFlag = function (actor) {
  if (!this.ctf || !actor || !actor.alive || actor.carryingFlag) return false;
  const enemyFlag = this._flagOfTeam(actor.team === 'CT' ? 'T' : 'CT');
  if (!enemyFlag || enemyFlag.carrier) return false;
  const d = Math.hypot(actor.pos.x - enemyFlag.pos.x, actor.pos.z - enemyFlag.pos.z);
  if (d > 2.0 || Math.abs(actor.pos.y - enemyFlag.pos.y) > 2.5) return false;
  enemyFlag.carrier = actor;
  enemyFlag.dropTimer = 0;
  actor.carryingFlag = enemyFlag.team;
  if (actor.isPlayer) {
    this._showBanner('DRAPEAU ADVERSE', 'Rapportez-le à votre base !', 1.8);
    this.audio.playPickup?.();
  }
  return true;
};

StrikeArenaGame.prototype._dropFlag = function (actor) {
  if (!this.ctf || !actor || !actor.carryingFlag) return;
  const flag = this._flagOfTeam(actor.carryingFlag);
  actor.carryingFlag = null;
  if (!flag) return;
  flag.carrier = null;
  flag.pos.set(actor.pos.x, 0, actor.pos.z);
  flag.dropTimer = 8;
};

StrikeArenaGame.prototype._returnFlag = function (flag) {
  if (!flag) return;
  if (flag.carrier) flag.carrier.carryingFlag = null;
  flag.carrier = null;
  flag.pos.copy(flag.home);
  flag.dropTimer = 0;
};

StrikeArenaGame.prototype._captureFlag = function (actor) {
  if (!this.ctf || !actor || !actor.carryingFlag) return false;
  const own = this._flagOfTeam(actor.team);
  if (!own) return false;
  const d = Math.hypot(actor.pos.x - own.home.x, actor.pos.z - own.home.z);
  if (d > 3.2) return false;
  const enemyFlag = this._flagOfTeam(actor.carryingFlag);
  this._returnFlag(enemyFlag);
  actor.carryingFlag = null;
  this.score[actor.team] = (this.score[actor.team] || 0) + 1;
  this.audio.playRoundResult?.(actor.team === this.player.team);
  this._showBanner(
    actor.team === 'CT' ? 'DRAPEAU CAPTURÉ — CT' : 'DRAPEAU CAPTURÉ — T',
    `${this.score.CT} — ${this.score.T}`,
    2.4
  );
  this._updateHUD();
  if (this.score[actor.team] >= this.matchTarget) {
    this._finishMatch();
  }
  return true;
};

StrikeArenaGame.prototype._updateCtf = function (dt) {
  if (!this.ctf || this.mode !== 'ctf') return;
  for (const flag of [this.ctf.ct, this.ctf.t]) {
    if (flag.carrier) {
      const c = flag.carrier;
      if (!c.alive) {
        this._dropFlag(c);
      } else {
        flag.pos.set(c.pos.x, c.pos.y, c.pos.z);
        flag.mesh.position.set(c.pos.x, c.pos.y + 0.4, c.pos.z);
      }
    } else {
      flag.mesh.position.copy(flag.pos);
      if (flag.dropTimer > 0) {
        flag.dropTimer -= dt;
        if (flag.dropTimer <= 0) this._returnFlag(flag);
      }
    }
    flag.mesh.visible = true;
  }
  // Ramassage / capture par le joueur
  const p = this.player;
  if (p.alive) {
    if (!p.carryingFlag) this._pickupFlag(p);
    else this._captureFlag(p);
  }
};

// Applique un loadout (façon Warzone) au joueur : armes + équipement + perk.
// Utilisé au départ des modes 4v4 et à l'ouverture d'un largage de loadout.
StrikeArenaGame.prototype._applyLoadoutToPlayer = function (loadout, opts = {}) {
  const p = this.player;
  const prof = this.profile;
  if (!p || !loadout) return false;
  const primaryId = loadout.primary && WEAPONS[loadout.primary] && prof?.weaponUnlocked?.(loadout.primary)
    ? loadout.primary : null;
  const secondaryId = loadout.secondary && WEAPONS[loadout.secondary] && prof?.weaponUnlocked?.(loadout.secondary)
    ? loadout.secondary : 'usp';
  // Chargeur amélioré (boutique) : uniquement sur les armes du loadout.
  // maxMag / maxRes mémorisent les capacités améliorées pour les rechargements,
  // réapparitions et caisses de munitions ; le butin garde les stats de base.
  const magMult = magUpgradeMult(prof?.magLevel?.() || 0);
  const loadoutAmmo = (w) => {
    const mag = Math.round(w.magSize * magMult);
    const res = Math.round(w.reserveAmmo * magMult);
    return { mag, res, maxMag: mag, maxRes: res };
  };
  p.primaryId = primaryId;
  if (primaryId) {
    const w = WEAPONS[primaryId];
    p.ammo[primaryId] = loadoutAmmo(w);
  }
  p.pistolId = secondaryId;
  if (secondaryId) {
    const w = WEAPONS[secondaryId];
    p.ammo[secondaryId] = loadoutAmmo(w);
  }
  p.heCount = loadout.lethal === 'he' ? 1 : 0;
  p.mineCount = loadout.lethal === 'mine' ? 1 : 0;
  p.flashCount = loadout.tactical === 'flash' ? 1 : 0;
  p.plates = Math.max(0, Math.min(3, loadout.plates || 0));
  p.perk = loadout.perk || 'none';
  // Perk « Munitions » : +30 % de réserve sur les armes du loadout
  if (p.perk === 'ammo') {
    for (const id of [primaryId, secondaryId].filter(Boolean)) {
      const st = p.ammo[id];
      if (st) {
        st.res = Math.round(st.res * 1.3);
        st.maxRes = st.res;
      }
    }
  }
  // Camouflages de la collection
  for (const id of [primaryId, secondaryId].filter(Boolean)) {
    const camo = WEAPON_SKINS.find((s) => s.id === (prof?.data?.camos?.[id] || 'skin_standard'));
    this.viewModel?.applyWeaponFinish?.(id, camo?.color ?? null);
  }
  this._equipWeapon(primaryId || secondaryId || 'knife');
  if (opts.announce) {
    const parts = [];
    if (primaryId) parts.push(WEAPONS[primaryId].name);
    if (secondaryId) parts.push(WEAPONS[secondaryId].name);
    this._showBanner('LOADOUT RÉCUPÉRÉ', parts.join(' • ') || 'Équipement équipé', 2.2);
    this.audio.playPickup?.();
  }
  this._updateHUD();
  return true;
};

StrikeArenaGame.prototype._plantBomb = function (actor, siteId) {
    if (this.bombState.planted) return;
    actor.hasBomb = false;
    this.bombState.planted = true;
    this.bombState.dropped = false;
    this.bombState.siteId = siteId;
    this.bombState.timer = GAME_CONFIG.bombTimer;
    this.bombState.beepAcc = 0;
    this.bombState.pos.set(actor.pos.x, actor.pos.y, actor.pos.z);
    this.bombState.mesh.position.copy(this.bombState.pos);
    this.bombState.mesh.visible = true;
    actor.money = Math.min(GAME_CONFIG.maxMoney, actor.money + GAME_CONFIG.plantReward);
    this.audio.playBombPlant();
    this._showBanner(`BOMBE AMORCÉE — SITE ${siteId}`, '35 secondes avant détonation', 3.0);
    this.announcer.say('C4 amorcée.', { interrupt: true });
  };

StrikeArenaGame.prototype._defuseBomb = function (actor) {
    if (!this.bombState.planted || this.bombState.defused) return;
    this.bombState.defused = true;
    actor.money = Math.min(GAME_CONFIG.maxMoney, actor.money + GAME_CONFIG.defuseReward);
    this.audio.playBombDefuse();
    this.announcer.say('C4 désamorcée.', { interrupt: true });
    this._endRound('CT', 'La bombe C4 a été désamorcée !');
  };

StrikeArenaGame.prototype._checkRoundEnd = function () {
    if (this.phase === 'post') return;
    if (this.mode === 'dm' || this.mode === 'ctf') return;

    if (this._isBRMode()) {
      if (this.screen !== 'playing') return;
      // Killcam en cours : la fin de partie attend la fin du point de vue du tueur
      if (!this.player.alive && this.killCamTimer > 0) return;
      const aliveBots = this.bots.filter((b) => b.alive).length;
      if (this.mode === 'duo') {
        // Duo : victoire quand il ne reste plus qu'un binôme (forcément celui du joueur),
        // défaite dès que le binôme du joueur est entièrement éliminé.
        const playerSquad = this.player.squadId ?? 0;
        const playerSquadAlive = this.allActors.some((a) => a.alive && a.squadId === playerSquad);
        if (!playerSquadAlive) {
          this._finishBRMatch(false, aliveBots);
          return;
        }
        const enemySquads = new Set();
        for (const a of this.allActors) {
          if (a.alive && a.squadId != null && a.squadId !== playerSquad) enemySquads.add(a.squadId);
        }
        if (enemySquads.size === 0) this._finishBRMatch(true, 0);
        return;
      }
      if (!this.player.alive) {
        this._finishBRMatch(false, aliveBots);
      } else if (aliveBots === 0) {
        this._finishBRMatch(true, 0);
      }
      return;
    }

    const ctAlive = this.allActors.filter((a) => a.team === 'CT' && a.alive).length;
    const tAlive = this.allActors.filter((a) => a.team === 'T' && a.alive).length;

    if (ctAlive === 0) {
      this._endRound('T', 'Équipe antiterroriste éliminée');
    } else if (tAlive === 0 && !this.bombState.planted) {
      this._endRound('CT', 'Équipe terroriste éliminée');
    }
  };

StrikeArenaGame.prototype._finishBRMatch = function (won, aliveBots) {
    if (this.screen === 'end') return;
    this.killCamMode = false;
    this.killCamTimer = 0;
    this._disposeKillCamCorpse();
    const isDuo = this.mode === 'duo';
    this.announcer.say(won ? (isDuo ? 'Victoire. Dernier binôme survivant.' : 'Victoire. Dernier survivant.') : 'Éliminé.', { interrupt: true });
    this._exitLock();
    this.screen = 'end';
    this.phase = 'post';
    const total = isDuo ? GAME_CONFIG.duoTeams : GAME_CONFIG.brBotCount + 1;
    let aliveEnemySquads = 0;
    if (isDuo) {
      const playerSquad = this.player.squadId ?? 0;
      const squads = new Set();
      for (const a of this.allActors) {
        if (a.alive && a.squadId != null && a.squadId !== playerSquad) squads.add(a.squadId);
      }
      aliveEnemySquads = squads.size;
    }
    const rank = won ? 1 : isDuo ? Math.min(total, aliveEnemySquads + 1) : Math.min(total, aliveBots + 1);
    // Carrière : récompense selon le classement
    const reward = won ? 350 : rank <= 5 ? 120 : 40;
    const xpGain = won ? 250 : rank <= 5 ? 100 : 50;
    this._awardProgress(reward, xpGain);
    this.profile?.recordMatch(won);
    const resultText = won
      ? (isDuo ? t('end.duoWon') : t('end.lastAlive'))
      : (isDuo ? t('end.duoLeft', { n: aliveEnemySquads }) : t('end.enemiesLeft', { n: aliveBots }));
    const endInfo = {
      won, rank, total, reward, xpGain, isDuo,
      kicker: isDuo ? t('end.duo.kicker') : t('end.br.kicker'),
      scoreText: `#${rank} / ${total}`,
      resultText,
      modeLabel: isDuo ? 'BATTLE ROYALE DUO' : 'BATTLE ROYALE',
    };
    // Top 1 : animation de célébration du joueur + musique avant l'écran de fin
    if (won) {
      this._pendingEndInfo = endInfo;
      this._startVictoryScene();
      return;
    }
    this._showMatchEnd(endInfo);
  };

// Animation de victoire (top 1) : avatar du joueur qui célèbre, caméra orbitale,
// confettis et fanfare. L'écran de fin s'affiche à la fin de l'animation.
StrikeArenaGame.prototype._startVictoryScene = function () {
    const p = this.player;
    this._disposeVictoryScene();
    $('hud').classList.add('hidden');
    $('crosshair').classList.add('hidden');
    $('scope-overlay').classList.add('hidden');
    $('action-prompt').classList.add('hidden');
    $('downed-hud')?.classList.add('hidden');
    this.viewModel.setVisible(false);
    this.audio.playVictoryFanfare?.();
    this.audio.setMusicMode('menu');
    let avatar = null;
    try {
      const opId = this.profile?.equippedOf?.('operator');
      const variant = ITEM_BY_ID.get(opId)?.variant || null;
      avatar = new BotAgent(
        9998, this.profile?.data?.name || 'Opérateur', 'BR', this.scene, this.map,
        this.difficulty, this.textures, this.models, this.modelAnimations, null, variant
      );
      avatar.pos.set(p.pos.x, p.pos.y, p.pos.z);
      avatar.yaw = p.yaw + Math.PI;
      avatar.group.position.copy(avatar.pos);
      avatar.group.rotation.set(0, avatar.yaw, 0);
      // Cherche une animation de célébration dans le pack, sinon saut manuel
      const clipName = Object.keys(avatar.actions).find((n) => /dance|victory|cheer|celebrat|wave|jump/i.test(n));
      if (clipName) avatar._playAnim(clipName);
      else avatar._playAnim('Idle');
      avatar._victoryClip = clipName || null;
    } catch {
      avatar = null;
    }
    this.victoryScene = { avatar, timer: 4.4, elapsed: 0, angle: p.yaw + Math.PI, confetti: 0 };
  };

StrikeArenaGame.prototype._disposeVictoryScene = function () {
    const vs = this.victoryScene;
    if (!vs) return;
    this.victoryScene = null;
    if (vs.avatar) {
      try { vs.avatar.mixer?.stopAllAction(); vs.avatar.dispose(); } catch { /* déjà retiré */ }
    }
  };

StrikeArenaGame.prototype._updateVictoryScene = function (dt) {
    const vs = this.victoryScene;
    if (!vs) return;
    vs.elapsed += dt;
    vs.timer -= dt;
    const p = this.player;
    const center = new THREE.Vector3(p.pos.x, p.pos.y + 1.15, p.pos.z);
    if (vs.avatar) {
      if (vs.avatar.mixer) vs.avatar.mixer.update(dt);
      if (!vs.avatar._victoryClip) {
        // Saut de joie si aucune animation de danse n'est disponible
        const hop = Math.abs(Math.sin(vs.elapsed * 5.2)) * 0.42;
        vs.avatar.group.position.set(p.pos.x, p.pos.y + hop, p.pos.z);
        vs.avatar.group.rotation.set(0, vs.avatar.yaw + Math.sin(vs.elapsed * 2.6) * 0.5, 0);
      }
    }
    // Caméra orbitale autour du joueur
    vs.angle += dt * 0.85;
    const radius = 4.4;
    this.camera.position.set(
      center.x + Math.cos(vs.angle) * radius,
      center.y + 1.35 + Math.sin(vs.elapsed * 1.4) * 0.25,
      center.z + Math.sin(vs.angle) * radius
    );
    this.camera.lookAt(center);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    // Confettis colorés
    vs.confetti -= dt;
    if (vs.confetti <= 0) {
      vs.confetti = 0.16;
      const colors = [0xffd75e, 0xff5a4a, 0x5ca9e6, 0x7ee787, 0xd84fa0, 0xffffff];
      const pos = new THREE.Vector3(
        p.pos.x + (Math.random() - 0.5) * 5,
        p.pos.y + 3.2 + Math.random() * 1.2,
        p.pos.z + (Math.random() - 0.5) * 5
      );
      this._spawnParticles(pos, colors[Math.floor(Math.random() * colors.length)], 4, 2.2);
    }
    if (vs.timer <= 0) {
      this._disposeVictoryScene();
      if (this._pendingEndInfo) {
        const info = this._pendingEndInfo;
        this._pendingEndInfo = null;
        this._showMatchEnd(info);
      }
    }
  };

// Écran de fin de mission dynamique façon Warzone : classement, top 1, stats
// détaillées, récompenses (crédits / XP / boost), progression et déblocages.
StrikeArenaGame.prototype._showMatchEnd = function (info) {
    const {
      won, rank = 1, total = 1, reward = 0, xpGain = 0, isDuo = false,
      kicker = '', scoreText = '', resultText = '', modeLabel = '',
    } = info;
    const st = this.matchStats || { damage: 0, headshots: 0, shots: 0, hits: 0, startTime: performance.now() };
    const elapsed = Math.max(0, Math.round((performance.now() - st.startTime) / 1000));
    const mm = Math.floor(elapsed / 60);
    const ss = String(elapsed % 60).padStart(2, '0');
    const accuracy = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
    const xpMult = this.activeBoosts?.xp2 ? 2 : 1;
    const xpFinal = Math.round(xpGain * xpMult);

    const top1 = $('me-top1');
    if (top1) top1.classList.toggle('hidden', !(won && this._isBRMode()));
    $('me-kicker').textContent = kicker || (modeLabel ? `${modeLabel} — FIN DE MATCH` : 'FIN DE MATCH');
    $('me-title').textContent = won ? t('end.win') : t('end.lose');
    $('me-title').style.color = won ? '#7ee787' : '#ff6b6b';
    $('me-score').textContent = scoreText || `#${rank} / ${total}`;

    const statCard = (label, value, accent = '') => `
      <div class="me-stat${accent ? ` ${accent}` : ''}">
        <div class="me-stat-val">${value}</div>
        <div class="me-stat-label">${label}</div>
      </div>`;
    const statsEl = $('me-stats');
    if (statsEl) {
      statsEl.innerHTML = [
        statCard('ÉLIMINATIONS', this.player.kills, 'gold'),
        statCard('TIRS À LA TÊTE', st.headshots || 0),
        statCard('DÉGÂTS INFLIGÉS', Math.round(st.damage || 0)),
        statCard('PRÉCISION', `${accuracy}%`),
        statCard('TEMPS SURVÉCU', `${mm}:${ss}`),
        statCard('CLASSEMENT', `#${rank} / ${total}`),
      ].join('');
      if (resultText) statsEl.insertAdjacentHTML('beforeend', `<div class="me-result">${resultText}</div>`);
    }

    const rewardsEl = $('me-rewards');
    if (rewardsEl) {
      rewardsEl.innerHTML = `
        <div class="me-reward"><span class="me-reward-ico">💰</span><div><b>+${reward}</b><small>crédits gagnés</small></div></div>
        <div class="me-reward"><span class="me-reward-ico">✦</span><div><b>+${xpFinal} XP</b><small>${xpMult > 1 ? 'boost 2X XP actif' : 'expérience gagnée'}</small></div></div>
        <div class="me-reward"><span class="me-reward-ico">🎖</span><div><b>${this.profile?.level || 1}</b><small>niveau joueur</small></div></div>`;
    }

    // Progression / déblocages
    const progressEl = $('me-progress');
    if (progressEl) {
      const lines = [];
      const lvlBefore = this._startProfileLevel || this.profile?.level || 1;
      const lvlAfter = this.profile?.level || 1;
      if (lvlAfter > lvlBefore) {
        lines.push(`<div class="me-unlock">⬆ Niveau joueur ${lvlBefore} → <b>${lvlAfter}</b></div>`);
      }
      const wLevels = this._startWeaponLevels || {};
      for (const [id, before] of Object.entries(wLevels)) {
        const after = this.profile?.weaponLevel(id) || 1;
        if (after > before) {
          const w = WEAPONS[id];
          lines.push(`<div class="me-unlock">🔫 ${w ? w.name : id} : niveau d’arme ${before} → <b>${after}</b> (nouvel accessoire disponible)</div>`);
        }
      }
      const activeW = WEAPONS[this.player.activeId];
      if (activeW && this.profile) {
        const wlp = this.profile.weaponLevelProgress(activeW.id);
        lines.push(`<div class="me-weapon-xp">${activeW.name} — Niv. ${wlp.level} (${wlp.current - wlp.from} / ${wlp.to - wlp.from} XP)</div>`);
      }
      if (this.activeBoosts?.secondLife && !this.player.secondLifeUsed) {
        lines.push('<div class="me-unlock">♥ Boost seconde vie non consommé (conservé pour la prochaine partie)</div>');
      }
      progressEl.innerHTML = lines.join('');
    }

    $('hud').classList.add('hidden');
    $('crosshair').classList.add('hidden');
    $('scope-overlay').classList.add('hidden');
    $('action-prompt').classList.add('hidden');
    $('scoreboard-overlay').classList.add('hidden');
    $('downed-hud')?.classList.add('hidden');
    $('match-end').classList.remove('hidden');
  };

StrikeArenaGame.prototype._endRound = function (winner, reason) {
    if (this.phase === 'post') return;
    this.phase = 'post';
    this.phaseTimer = GAME_CONFIG.postRoundTime;
    this.score[winner]++;

    const loser = winner === 'CT' ? 'T' : 'CT';
    this.lossStreak[winner] = 0;
    this.lossStreak[loser] = Math.min(4, this.lossStreak[loser] + 1);

    for (const a of this.allActors) {
      if (a.team === winner) {
        a.money = Math.min(GAME_CONFIG.maxMoney, a.money + GAME_CONFIG.winReward);
      } else {
        const reward = GAME_CONFIG.lossRewardBase + (this.lossStreak[loser] - 1) * GAME_CONFIG.lossRewardStep;
        a.money = Math.min(GAME_CONFIG.maxMoney, a.money + reward);
      }
    }

    const playerWon = winner === this.player.team;
    if (this.profile) this._awardProgress(playerWon ? 80 : 35, playerWon ? 60 : 30);
    this.audio.playRoundResult(playerWon);
    this.announcer.say(playerWon ? 'Manche gagnée.' : 'Manche perdue.', { interrupt: true });
    this._showBanner(
      winner === 'CT' ? 'VICTOIRE ANTITERRORISTE' : 'VICTOIRE TERRORISTE',
      reason,
      3.8
    );
    this._updateHUD();
  };

StrikeArenaGame.prototype._finishMatch = function () {
    this._exitLock();
    this.screen = 'end';
    const isDm = this.mode === 'dm';
    const isCtf = this.mode === 'ctf';
    const winner = isDm || isCtf
      ? (this.score.CT >= this.score.T ? 'CT' : 'T')
      : (this.score.CT >= GAME_CONFIG.roundsToWin ? 'CT' : 'T');
    const won = winner === this.player.team;
    const reward = won ? 300 : 100;
    const xpGain = won ? 220 : 90;
    this._awardProgress(reward, xpGain);
    this.profile?.recordMatch(won);
    this.announcer.say(won ? 'Victoire.' : 'Défaite.', { interrupt: true });
    this._showMatchEnd({
      won, rank: won ? 1 : 2, total: 2, reward, xpGain,
      kicker: won ? 'OPÉRATION RÉUSSIE' : 'OPÉRATION ÉCHOUÉE',
      scoreText: `${this.score.CT} — ${this.score.T}`,
      resultText: t('end.stats.mp', {
        kills: this.player.kills, deaths: this.player.deaths, money: this.player.money,
        credits: reward, xp: xpGain,
      }),
      modeLabel: isDm ? 'MATCH À MORT 4v4' : isCtf ? 'CAPTURE DE DRAPEAU 4v4' : 'ANTITERRORISTE 4v4',
    });
  };

StrikeArenaGame.prototype._updateTimers = function (dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) $('round-banner').classList.add('hidden');
    }
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) $('hitmarker').classList.add('hidden');
    }
    if (this.killConfirmTimer > 0) {
      this.killConfirmTimer -= dt;
      if (this.killConfirmTimer <= 0) $('kill-confirm')?.classList.add('hidden');
    }
    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - dt * 0.42);
      $('flash-overlay').style.opacity = Math.min(1, this.flashIntensity);
    }
    if (this.damageVignette > 0) {
      this.damageVignette = Math.max(0, this.damageVignette - dt * 1.9);
      $('damage-vignette').style.opacity = this.damageVignette;
    }
    this._updateDamageDirection(dt);

    // Ombres dynamiques (bots, joueur) : rafraîchies à ~7 Hz au lieu de
    // chaque frame pour garder le rendu fluide.
    this._shadowTimer = (this._shadowTimer || 0) + dt;
    if (this._shadowTimer >= 0.15) {
      this._shadowTimer = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }

    // Match à mort / Capture de drapeau : chrono, drapeaux et réapparitions
    if (this.mode === 'dm' || this.mode === 'ctf') {
      if (this.phase === 'live' && this.screen === 'playing') {
        this.phaseTimer -= dt;
        if (this.mode === 'ctf') this._updateCtf(dt);
        if (this.phaseTimer <= 0) {
          this._finishMatch();
          return;
        }
      }
      // File de réapparition (joueur et bots)
      if (this._respawnQueue && this._respawnQueue.length) {
        for (let i = this._respawnQueue.length - 1; i >= 0; i--) {
          const r = this._respawnQueue[i];
          r.timer -= dt;
          if (r.timer > 0) continue;
          this._respawnQueue.splice(i, 1);
          const a = r.actor;
          if (!a) continue;
          const spawns = a.team === 'CT' ? this.map.spawns.CT : this.map.spawns.T;
          const sp = spawns.length ? spawns[Math.floor(Math.random() * spawns.length)].clone() : new THREE.Vector3(0, 0, a.team === 'CT' ? -79 : 81);
          if (a.isPlayer) {
            this._respawnPlayer(sp);
            this._applyLoadoutToPlayer(this.profile?.getActiveLoadout?.());
            this._showBanner('RÉAPPARITION', 'En jeu !', 1.0);
          } else {
            a.respawn(sp);
            const w = WEAPONS[a.weaponId] || WEAPONS.usp;
            a.mag = w.magSize;
            a.reserve = w.reserveAmmo;
            a._syncModelWeapon?.();
          }
        }
      }
      return;
    }

    // Phase de round (modes Battle Royale FFA / Duo uniquement — pas de manches)
    if (this._isBRMode()) {
      if (this.brCalmTimer > 0) this.brCalmTimer = Math.max(0, this.brCalmTimer - dt);
      if (this.phase === 'live') this._updateGas(dt);
    } else {
      if (this.phase === 'buy') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.phase = 'live';
          this.phaseTimer = GAME_CONFIG.roundTime;
          if (this.screen === 'buy') this._closeBuyMenu(true);
          this._showBanner('GO ! GO ! GO !', 'Manche en cours', 1.4);
          this.announcer.say('Go go go.', { interrupt: true });
        }
      } else if (this.phase === 'live') {
        if (this.bombState.planted && !this.bombState.defused && !this.bombState.exploded) {
          this.bombState.timer -= dt;
          const urgency = 1 - Math.max(0, this.bombState.timer / GAME_CONFIG.bombTimer);
          const interval = Math.max(0.14, 1.0 - urgency * 0.88);
          this.bombState.beepAcc += dt;
          if (this.bombState.beepAcc >= interval) {
            this.bombState.beepAcc = 0;
            this.bombState.led.visible = !this.bombState.led.visible;
            this.audio.playBombBeep(urgency);
          }
          if (this.bombState.timer <= 0) {
            this.bombState.exploded = true;
            this.bombState.mesh.visible = false;
            this.audio.playExplosion();
            this.announcer.say('C4 détruite.', { interrupt: true });
            this._spawnParticles(this.bombState.pos, 0xff7722, 42, 16);
            this._spawnParticles(this.bombState.pos, 0x333333, 28, 10);
            // Dégâts de zone C4
            for (const a of this.allActors) {
              if (!a.alive) continue;
              const d = a.pos.distanceTo(this.bombState.pos);
              if (d < 22) {
                const dmg = Math.round(180 * (1 - d / 24));
                if (a.isPlayer) this._damagePlayer(dmg, null, { name: 'Bombe C4' }, false);
                else {
                  const killed = a.takeDamage(dmg, false);
                  if (killed) this._onKill(null, a, { name: 'Bombe C4', killReward: 0 }, false);
                }
              }
            }
            this._endRound('T', 'La cible a été détruite !');
          }
        } else {
          this.phaseTimer -= dt;
          if (this.phaseTimer <= 0) {
            this._endRound('CT', 'Temps écoulé !');
          }
        }
      } else if (this.phase === 'post') {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          if (this.score.CT >= GAME_CONFIG.roundsToWin || this.score.T >= GAME_CONFIG.roundsToWin) {
            this._finishMatch();
          } else {
            this.roundNumber++;
            this._startRound();
          }
        }
      }
    }
  };
