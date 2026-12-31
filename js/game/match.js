// Déroulement des manches, C4 et fin de partie
import * as THREE from 'three';
import { DuskdropGame } from './DuskdropGame.js';
import { $ } from '../ui/dom.js';
import {
  BOT_NAMES, BOT_PSEUDOS, GAME_CONFIG, WEAPONS, ATTACHMENTS, ATTACHMENTS_BY_CATEGORY,
  applyAttachmentLoadout, magUpgradeMult,
} from '../core/config.js';
import { BotAgent } from '../entities/bots/index.js';
import { t } from '../core/i18n.js';
import {
  ITEM_BY_ID, WEAPON_SKINS, PERKS, CHALLENGES, PASS_TIERS, weaponUnlockLevel,
  xpForLevel, levelForXp, weaponXpForLevel, weaponLevelForXp,
} from '../core/profile.js';

DuskdropGame.prototype._takeProgressionSnapshot = function () {
    const prof = this.profile;
    if (!prof) return null;
    const weaponXp = {};
    const weaponLevels = {};
    for (const id of Object.keys(WEAPONS)) {
      weaponXp[id] = prof.weaponXpOf?.(id) || 0;
      weaponLevels[id] = prof.weaponLevel(id) || 1;
    }
    return {
      level: prof.level || 1,
      xpEarned: prof.xpEarned || 0,
      coins: prof.coins || 0,
      weaponXp,
      weaponLevels,
      owned: [...(prof.data?.owned || [])],
      pass: PASS_TIERS.filter((tier) => prof.passUnlocked?.(tier)).map((tier) => tier.tier),
      challenges: Object.fromEntries(CHALLENGES.map((ch) => [ch.id, prof.challengeProgress?.(ch) || 0])),
      claimedChallenges: [...(prof.data?.claimedChallenges || [])],
    };
  };

// Écran de fin de match injecté au chargement (index.html reste minimal).
const MATCH_END_MARKUP = `
  <div id="match-end" class="overlay hidden">
    <div class="me-shell">
      <div class="me-hero">
        <div id="me-top1" class="me-top1 hidden">🏆 TOP 1</div>
        <div class="me-hero-main">
          <div class="me-hero-title">
            <div id="me-kicker" class="brand-kicker">FIN DE MATCH</div>
            <h2 id="me-title">VICTOIRE</h2>
            <div id="me-subtitle" class="me-subtitle"></div>
          </div>
          <div class="me-hero-side">
            <div id="me-score" class="me-score">#1 / 31</div>
            <div id="me-mode" class="me-mode"></div>
          </div>
        </div>
      </div>
      <div class="me-grid">
        <section class="me-col me-col-left">
          <div class="me-section-title">STATISTIQUES DE LA PARTIE</div>
          <div id="me-stats" class="me-stats"></div>
          <div id="me-result" class="me-result"></div>
        </section>
        <section class="me-col me-col-right">
          <div class="me-section-title">RÉCOMPENSES</div>
          <div id="me-rewards" class="me-rewards"></div>
          <div id="me-xp-panel" class="me-xp-panel"></div>
          <div id="me-weapon-card" class="me-weapon-card"></div>
          <div class="me-section-title me-unlocks-title">DÉBLOCAGES</div>
          <div id="me-progress" class="me-progress"></div>
        </section>
      </div>
      <div class="pause-actions me-actions">
        <button id="btn-rematch" class="btn-primary">REJOUER</button>
        <button id="btn-end-menu" class="btn-secondary">Menu principal</button>
      </div>
    </div>
  </div>
  <div id="victory-overlay" class="victory-overlay hidden">
    <div id="vo-kicker" class="vo-kicker">VICTOIRE ROYALE</div>
    <div class="vo-title">TOP 1</div>
    <div id="vo-sub" class="vo-sub">DERNIER SURVIVANT</div>
  </div>
`;
document.body.insertAdjacentHTML('beforeend', MATCH_END_MARKUP);

const easeOutCubic = (v) => {
  const t = Math.max(0, Math.min(1, v));
  return 1 - Math.pow(1 - t, 3);
};

// Construit les segments de progression d'une barre d'XP horizontale :
// un segment par niveau traversé (remplissage → niveau supérieur → nouveau niveau).
function buildXpTimeline(levelFn, xpForFn, beforeXp, afterXp, opts = {}) {
  const startLevel = levelFn(beforeXp);
  const endLevel = levelFn(afterXp);
  const ratioAt = (xp, level) => {
    const from = xpForFn(level);
    const to = xpForFn(level + 1);
    return Math.max(0, Math.min(1, (xp - from) / Math.max(1, to - from)));
  };
  const segments = [];
  if (endLevel <= startLevel) {
    segments.push({
      level: startLevel,
      from: ratioAt(beforeXp, startLevel),
      to: ratioAt(afterXp, startLevel),
      xpFrom: beforeXp,
      xpTo: afterXp,
      levelUpAfter: false,
    });
  } else {
    segments.push({
      level: startLevel,
      from: ratioAt(beforeXp, startLevel),
      to: 1,
      xpFrom: beforeXp,
      xpTo: xpForFn(startLevel + 1),
      levelUpAfter: true,
    });
    for (let level = startLevel + 1; level < endLevel; level++) {
      segments.push({
        level,
        from: 0,
        to: 1,
        xpFrom: xpForFn(level),
        xpTo: xpForFn(level + 1),
        levelUpAfter: true,
      });
    }
    segments.push({
      level: endLevel,
      from: 0,
      to: ratioAt(afterXp, endLevel),
      xpFrom: xpForFn(endLevel),
      xpTo: afterXp,
      levelUpAfter: false,
    });
  }
  const baseMs = opts.baseMs || 1150;
  const levelMs = opts.levelMs || 850;
  let cursor = 0;
  for (const seg of segments) {
    const span = Math.max(0, seg.to - seg.from);
    const raw = seg.levelUpAfter ? levelMs : baseMs * Math.max(0.3, span);
    const dur = Math.max(320, raw);
    seg.start = cursor;
    seg.end = cursor + dur;
    seg.dur = dur;
    cursor += dur;
  }
  return { segments, total: cursor };
}

function evaluateTimeline(timeline, elapsed) {
  const segs = timeline.segments;
  if (!segs.length) return null;
  if (elapsed >= timeline.total) {
    const last = segs[segs.length - 1];
    return { level: last.level, ratio: last.to, xp: last.xpTo, done: true };
  }
  for (const seg of segs) {
    if (elapsed < seg.start) {
      return { level: seg.level, ratio: seg.from, xp: seg.xpFrom, done: false };
    }
    if (elapsed <= seg.end) {
      const k = easeOutCubic((elapsed - seg.start) / seg.dur);
      return {
        level: seg.level,
        ratio: seg.from + (seg.to - seg.from) * k,
        xp: seg.xpFrom + (seg.xpTo - seg.xpFrom) * k,
        done: false,
      };
    }
  }
  const last = segs[segs.length - 1];
  return { level: last.level, ratio: last.to, xp: last.xpTo, done: true };
}

// Lancement de partie avec phase de préchargement/précalcul (style Warzone) :
// la carte est construite/bakée, les shaders compilés et les ombres préchauffées
// derrière un écran de chargement avant de donner la main au joueur.
DuskdropGame.prototype.startNewMatch = function (fromGamepad = false) {
    if (this._matchPreloading) return;
    this._matchPreloading = true;
    if (!fromGamepad) this._requestLock();
    this._runMatchPreload(fromGamepad).catch((err) => {
      console.error('Préchargement de la partie :', err);
      this._hideMatchLoading?.();
      if (this.screen === 'match-loading') this.screen = 'menu';
      this._matchPreloading = false;
    });
};

DuskdropGame.prototype._nextFrame = function () {
    return new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    });
};

DuskdropGame.prototype._showMatchLoading = function () {
    const el = $('match-loading');
    if (!el) return;
    const mapNames = { sable: 'SABLE II', neige: 'ALPES DE GIVRE', metropole: 'MÉTROPOLE', atoll: 'ATOLL PERDU' };
    const modeLabels = {
      br: 'BATTLE ROYALE — SOLO', duo: 'BATTLE ROYALE — DUO',
      dm: 'MATCH À MORT 4v4', ctf: 'CAPTURE DE DRAPEAU 4v4', tac: 'ANTITERRORISTE 4v4',
    };
    const mapEl = $('match-loading-map');
    const modeEl = $('match-loading-mode');
    if (mapEl) mapEl.textContent = mapNames[this.mapId] || 'SABLE II';
    if (modeEl) modeEl.textContent = modeLabels[this.mode] || '';
    this._setMatchLoading(0, 'Initialisation…');
    el.classList.remove('hidden');
};

DuskdropGame.prototype._setMatchLoading = function (pct, text) {
    const fill = $('match-loading-fill');
    const status = $('match-loading-status');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    if (status && text) status.textContent = text;
};

DuskdropGame.prototype._hideMatchLoading = function () {
    $('match-loading')?.classList.add('hidden');
};

// Préchauffe le rendu (shaders + shadow map) une fois la scène de jeu prête.
DuskdropGame.prototype._warmupMatchRender = function () {
    if (!this.renderer) return;
    try {
      if (this.player?.pos) {
        this.camera.position.set(this.player.pos.x, this.player.pos.y + 10, this.player.pos.z + 12);
        this.camera.lookAt(this.player.pos.x, this.player.pos.y + 1.4, this.player.pos.z);
        this.camera.updateMatrixWorld();
      }
      this.renderer.compile(this.scene, this.camera);
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(this.scene, this.camera);
    } catch { /* préchauffage optionnel */ }
};

DuskdropGame.prototype._runMatchPreload = async function (fromGamepad) {
    const prevScreen = this.screen;
    this.screen = 'match-loading';
    this.lastStartedWithGamepad = fromGamepad;
    this.audio.ensureContext();
    this.audio.setMusicMode('game');
    this._showMatchLoading();
    await this._nextFrame();
    try {
      // 1. Carte : construction, fusion des maillages statiques (_bakeStatic),
      //    graphe de navigation et grille de collisions (dans TacticalMap).
      this._setMatchLoading(18, 'Génération de la carte et cuisson des maillages statiques…');
      await this._nextFrame();
      const wantArena = !this._isBRMode();
      const wantMapId = this.mapId || this.map?.mapId || 'sable';
      if (this.map && (this.map.mapId !== wantMapId || !!this.map.arena !== wantArena)
        && this.textures && this.models) {
        this._setMap(wantMapId, { refreshLobby: false });
      }
      await this._nextFrame();
      // 2. Compilation anticipée des shaders de la carte.
      this._setMatchLoading(48, 'Compilation des shaders de la carte…');
      await this._nextFrame();
      try { this.renderer.compile(this.scene, this.camera); } catch { /* optionnel */ }
      await this._nextFrame();
      // 3. Préparation du joueur, des bots et du butin puis préchauffage complet
      //    (shaders des personnages/armes + shadow map) avant de jouer.
      this._setMatchLoading(72, 'Préparation des joueurs, des bots et de l’armement…');
      await this._nextFrame();
      this._launchMatch(fromGamepad);
      this._setMatchLoading(92, 'Cuisson des ombres et préchauffage du rendu…');
      this._warmupMatchRender();
      this._setMatchLoading(100, 'Prêt !');
    } finally {
      this._hideMatchLoading();
      if (this.screen === 'match-loading') this.screen = prevScreen;
      this._matchPreloading = false;
    }
};

DuskdropGame.prototype._launchMatch = function (fromGamepad = false) {
    this._disposeMatchEndAnimations?.();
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
    this.matchStats = {
      damage: 0, headshots: 0, shots: 0, hits: 0, startTime: performance.now(),
      weaponKills: {}, plants: 0, defuses: 0, captures: 0, flagPickups: 0, revives: 0, roundsWon: 0,
      gains: [], trackGains: true,
    };
    this._startProfileLevel = this.profile?.level || 1;
    this._startWeaponLevels = {};
    if (this.profile) {
      for (const id of Object.keys(WEAPONS)) this._startWeaponLevels[id] = this.profile.weaponLevel(id);
    }
    this._matchStart = this._takeProgressionSnapshot();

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
    this._applyReticleForWeapon?.('usp');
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

    // Modes 4v4 : les bots reçoivent aussi leur skin d'arme (commun/rare)
    for (const bot of this.bots) this._setupBotLoadout(bot, false);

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
  };

DuskdropGame.prototype._clearBots = function () {
    for (const b of this.bots) b.dispose();
    this.bots = [];
    this.spectateBot = null;
  };

DuskdropGame.prototype._clearTempFX = function () {
    if (this._retroPacmanHud) {
      this._retroPacmanHud.canvas?.classList.add('hidden');
      if (this._retroPacmanHud.canvas) this._retroPacmanHud.canvas.style.opacity = '';
      this._retroPacmanHud = null;
    } else {
      const pacCanvas = $('retro-pacman-kill');
      if (pacCanvas) {
        pacCanvas.classList.add('hidden');
        pacCanvas.style.opacity = '';
      }
    }
    if (this._hideMangaKillGif) this._hideMangaKillGif();
    else {
      const mangaGif = $('manga-kill-gif');
      if (mangaGif) {
        mangaGif.classList.add('hidden');
        mangaGif.removeAttribute('src');
      }
    }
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
    for (const b of this._neonBeams || []) {
      this.scene.remove(b.group);
      b.matBeam?.dispose();
      b.matCore?.dispose();
      b.matRing?.dispose();
    }
    this._neonBeams = [];
    for (const d of this._neonDeaths || []) {
      if (d.bot) {
        d.bot.neonDisintegration = false;
        if (d.bot.group) d.bot.group.visible = false;
      }
    }
    this._neonDeaths = [];
    for (const s of this.shellCasings || []) this.scene.remove(s.mesh);
    this.shellCasings = [];
    this._clearCtfFlags?.();
    this._clearLoadoutDrops?.();
    this._respawnQueue = [];
  };

DuskdropGame.prototype._startRound = function () {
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
      const mapOperationLines = {
        sable: 'Opération Sable II, éliminez tous les hostiles de la zone.',
        neige: 'Opération Alpes de Givre, éliminez tous les hostiles de la zone.',
        metropole: 'Opération Métropole, éliminez tous les hostiles de la zone.',
        atoll: 'Opération Atoll Perdu, éliminez tous les hostiles de la zone.',
      };
      this.announcer.say(mapOperationLines[this.mapId] || mapOperationLines.sable, { interrupt: true });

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
        // Loadout simulé : chaque bot ira chercher son largage de loadout
        // (avec un skin d'arme éventuel : la plupart aucun, peu commun, rare rare).
        this._setupBotLoadout(a, true);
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
DuskdropGame.prototype._makeFlagMesh = function (color) {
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

DuskdropGame.prototype._clearCtfFlags = function () {
  if (!this.ctf) return;
  for (const f of [this.ctf.ct, this.ctf.t]) {
    if (f?.mesh) {
      this.scene.remove(f.mesh);
      f.mesh.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    }
  }
  this.ctf = null;
};

DuskdropGame.prototype._setupCtf = function () {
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

DuskdropGame.prototype._flagOfTeam = function (team) {
  if (!this.ctf) return null;
  return team === 'CT' ? this.ctf.ct : this.ctf.t;
};

DuskdropGame.prototype._pickupFlag = function (actor) {
  if (!this.ctf || !actor || !actor.alive || actor.carryingFlag) return false;
  const enemyFlag = this._flagOfTeam(actor.team === 'CT' ? 'T' : 'CT');
  if (!enemyFlag || enemyFlag.carrier) return false;
  const d = Math.hypot(actor.pos.x - enemyFlag.pos.x, actor.pos.z - enemyFlag.pos.z);
  if (d > 2.0 || Math.abs(actor.pos.y - enemyFlag.pos.y) > 2.5) return false;
  enemyFlag.carrier = actor;
  enemyFlag.dropTimer = 0;
  actor.carryingFlag = enemyFlag.team;
  if (actor.isPlayer) {
    if (this.matchStats) this.matchStats.flagPickups++;
    this._showBanner('DRAPEAU ADVERSE', 'Rapportez-le à votre base !', 1.8);
    this.audio.playPickup?.();
  }
  return true;
};

DuskdropGame.prototype._dropFlag = function (actor) {
  if (!this.ctf || !actor || !actor.carryingFlag) return;
  const flag = this._flagOfTeam(actor.carryingFlag);
  actor.carryingFlag = null;
  if (!flag) return;
  flag.carrier = null;
  flag.pos.set(actor.pos.x, 0, actor.pos.z);
  flag.dropTimer = 8;
};

DuskdropGame.prototype._returnFlag = function (flag) {
  if (!flag) return;
  if (flag.carrier) flag.carrier.carryingFlag = null;
  flag.carrier = null;
  flag.pos.copy(flag.home);
  flag.dropTimer = 0;
};

DuskdropGame.prototype._captureFlag = function (actor) {
  if (!this.ctf || !actor || !actor.carryingFlag) return false;
  const own = this._flagOfTeam(actor.team);
  if (!own) return false;
  const d = Math.hypot(actor.pos.x - own.home.x, actor.pos.z - own.home.z);
  if (d > 3.2) return false;
  const enemyFlag = this._flagOfTeam(actor.carryingFlag);
  this._returnFlag(enemyFlag);
  actor.carryingFlag = null;
  if (actor.isPlayer && this.matchStats) this.matchStats.captures++;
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

DuskdropGame.prototype._updateCtf = function (dt) {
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
DuskdropGame.prototype._applyLoadoutToPlayer = function (loadout, opts = {}) {
  const p = this.player;
  const prof = this.profile;
  if (!p || !loadout) return false;
  const canUse = (id) => !!(id && WEAPONS[id] && (opts.anyWeapon || prof?.weaponUnlocked?.(id)));
  const requestedPrimary = canUse(loadout.primary) ? loadout.primary : null;
  const requestedSecondary = canUse(loadout.secondary) ? loadout.secondary : null;
  const prevPrimary = p.primaryId;
  const prevSecondary = p.pistolId;
  const prevLootSkins = p.lootSkins || {};
  const prevLoadoutIds = p.loadoutWeaponIds instanceof Set ? p.loadoutWeaponIds : null;
  let primaryId = requestedPrimary;
  let secondaryId = requestedSecondary || 'usp';
  if (opts.keepBest) {
    // Caisse partagée du coéquipier Duo : on garde la meilleure arme entre
    // l'équipement actuel du joueur et celui contenu dans la caisse.
    const score = (id) => (id && WEAPONS[id] ? (WEAPONS[id].price || 0) : -1);
    const usableCur = (id) => !!(id && WEAPONS[id] && p.ammo?.[id]);
    const curPrimary = usableCur(prevPrimary) ? prevPrimary : null;
    if (curPrimary && score(curPrimary) >= score(primaryId)) primaryId = curPrimary;
    const curSecondary = usableCur(prevSecondary) ? prevSecondary : null;
    if (curSecondary && score(curSecondary) >= score(secondaryId)) secondaryId = curSecondary;
  }
  // Chargeur amélioré (boutique) : uniquement sur les armes du loadout.
  // maxMag / maxRes mémorisent les capacités améliorées pour les rechargements,
  // réapparitions et caisses de munitions ; le butin garde les stats de base.
  const magMult = magUpgradeMult(prof?.magLevel?.() || 0);
  const loadoutAmmo = (w) => {
    const mag = Math.round(w.magSize * magMult);
    const res = Math.round(w.reserveAmmo * magMult);
    return { mag, res, maxMag: mag, maxRes: res };
  };
  const keptPrimary = !!(opts.keepBest && primaryId && primaryId === prevPrimary && p.ammo?.[primaryId]);
  const keptSecondary = !!(opts.keepBest && secondaryId && secondaryId === prevSecondary && p.ammo?.[secondaryId]);
  p.primaryId = primaryId;
  if (primaryId && !keptPrimary) {
    const w = WEAPONS[primaryId];
    p.ammo[primaryId] = loadoutAmmo(w);
  }
  p.pistolId = secondaryId;
  if (secondaryId && !keptSecondary) {
    const w = WEAPONS[secondaryId];
    p.ammo[secondaryId] = loadoutAmmo(w);
  }
  if (opts.keepBest) {
    p.heCount = Math.max(p.heCount || 0, loadout.lethal === 'he' ? 1 : 0);
    p.mineCount = Math.max(p.mineCount || 0, loadout.lethal === 'mine' ? 1 : 0);
    p.flashCount = Math.max(p.flashCount || 0, loadout.tactical === 'flash' ? 1 : 0);
    p.plates = Math.max(0, Math.min(3, Math.max(p.plates || 0, loadout.plates || 0)));
    if (!p.perk || p.perk === 'none') p.perk = loadout.perk || 'none';
  } else {
    p.heCount = loadout.lethal === 'he' ? 1 : 0;
    p.mineCount = loadout.lethal === 'mine' ? 1 : 0;
    p.flashCount = loadout.tactical === 'flash' ? 1 : 0;
    p.plates = Math.max(0, Math.min(3, loadout.plates || 0));
    p.perk = loadout.perk || 'none';
  }
  // Perk « Munitions » : +30 % de réserve sur les armes du loadout
  if (p.perk === 'ammo') {
    for (const id of [primaryId, secondaryId].filter(Boolean)) {
      if ((id === primaryId && keptPrimary) || (id === secondaryId && keptSecondary)) continue;
      const st = p.ammo[id];
      if (st) {
        st.res = Math.round(st.res * 1.3);
        st.maxRes = st.res;
      }
    }
  }
  // Seules les armes explicitement issues du loadout peuvent porter le skin
  // boutique équipé (le pistolet de secours 'usp' non choisi reste sans skin).
  // Les skins d'armes récupérées au sol (bots) sont remplacés par le loadout,
  // sauf en mode « meilleur des deux » où ceux des armes conservées restent.
  let nextLootSkins = {};
  if (opts.keepBest) {
    for (const id of [primaryId, secondaryId].filter(Boolean)) {
      const kept = (id === prevPrimary && prevLootSkins[id]) || (id === prevSecondary && prevLootSkins[id]);
      if (kept) nextLootSkins[id] = prevLootSkins[id];
      else if (loadout.skin && (id === requestedPrimary || id === requestedSecondary)) nextLootSkins[id] = loadout.skin;
    }
  }
  p.lootSkins = nextLootSkins;
  p.loadoutWeaponIds = new Set([requestedPrimary, requestedSecondary].filter(Boolean));
  if (opts.keepBest) {
    if (prevLoadoutIds?.has(primaryId)) p.loadoutWeaponIds.add(primaryId);
    if (prevLoadoutIds?.has(secondaryId)) p.loadoutWeaponIds.add(secondaryId);
  }
  // Skins d'arme (boutique, loadout uniquement) et camouflages XP de collection
  for (const id of [primaryId, secondaryId].filter(Boolean)) {
    const inLoadout = p.loadoutWeaponIds.has(id);
    const skin = this._skinForPlayerWeapon
      ? this._skinForPlayerWeapon(id, p)
      : (prof?.weaponSkinFor?.(id, { loadout: inLoadout }) ?? null);
    this.viewModel?.applyWeaponSkin?.(id, skin);
  }
  this._equipWeapon(primaryId || secondaryId || 'knife');
  if (opts.announce) {
    const parts = [];
    if (primaryId) parts.push(WEAPONS[primaryId].name);
    if (secondaryId) parts.push(WEAPONS[secondaryId].name);
    this._showBanner(opts.keepBest ? 'LARGAGE DU COÉQUIPIER' : 'LOADOUT RÉCUPÉRÉ', parts.join(' • ') || 'Équipement équipé', 2.2);
    this.audio.playPickup?.();
  }
  this._updateHUD();
  return true;
};

DuskdropGame.prototype._plantBomb = function (actor, siteId) {
    if (this.bombState.planted) return;
    actor.hasBomb = false;
    if (actor?.isPlayer && this.matchStats) this.matchStats.plants++;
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

DuskdropGame.prototype._defuseBomb = function (actor) {
    if (!this.bombState.planted || this.bombState.defused) return;
    if (actor?.isPlayer && this.matchStats) this.matchStats.defuses++;
    this.bombState.defused = true;
    actor.money = Math.min(GAME_CONFIG.maxMoney, actor.money + GAME_CONFIG.defuseReward);
    this.audio.playBombDefuse();
    this.announcer.say('C4 désamorcée.', { interrupt: true });
    this._endRound('CT', 'La bombe C4 a été désamorcée !');
  };

DuskdropGame.prototype._checkRoundEnd = function () {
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

DuskdropGame.prototype._finishBRMatch = function (won, aliveBots) {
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
    this._awardProgress(reward, xpGain, won ? (isDuo ? 'Victoire en binôme' : 'Victoire Battle Royale') : 'Bonus de classement');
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

// Animation de victoire (top 1) : le joueur (et son coéquipier en Duo) célèbrent
// face caméra, avec musique, confettis et overlay TOP 1. L'écran de fin s'affiche
// à la fin de l'animation.
DuskdropGame.prototype._startVictoryScene = function () {
    const p = this.player;
    this._disposeVictoryScene();
    this._disposeMatchEndAnimations?.();
    $('match-end')?.classList.add('hidden');
    $('hud').classList.add('hidden');
    $('crosshair').classList.add('hidden');
    $('scope-overlay').classList.add('hidden');
    $('action-prompt').classList.add('hidden');
    $('downed-hud')?.classList.add('hidden');
    this.viewModel.setVisible(false);
    // Musique de célébration (thème relancé et remonté) + cri de foule.
    this.audio.setMusicMode('victory');
    this.audio.playVictoryFanfare?.();
    // Masque les bots réels pour éviter les doublons pendant la scène de célébration.
    const hiddenBots = [];
    for (const b of this.bots || []) {
      if (!b.group) continue;
      hiddenBots.push({ bot: b, visible: b.group.visible });
      b.group.visible = false;
    }
    const isDuo = this.mode === 'duo';
    const squadBots = isDuo && p.squadId != null
      ? (this.bots || []).filter((b) => b && !b.isPlayer && b.squadId === p.squadId)
      : [];
    // En Duo, on ne célèbre avec le coéquipier que s'il est encore debout ;
    // s'il est mort/à terre et que le joueur a gagné, le joueur célèbre seul.
    const aliveMate = squadBots.find((b) => b.alive && !b.downed) || null;
    // Si le joueur est mort mais que son coéquipier a gagné, la scène se centre
    // sur la position du coéquipier survivant au lieu de l'ancien corps du joueur.
    const anchorActor = (!p.alive && aliveMate) ? aliveMate : p;
    const anchorPos = anchorActor?.pos || p.pos;
    const anchorYaw = anchorActor?.yaw ?? p.yaw;
    const clipPriority = ['Victory', 'Dance', 'Cheer', 'Celebrate', 'Wave', 'Yes', 'Jump'];
    const pickClip = (avatar) => {
      const names = Object.keys(avatar?.actions || {});
      for (const wanted of clipPriority) {
        const found = names.find((n) => n.toLowerCase() === wanted.toLowerCase());
        if (found) return found;
      }
      return names.find((n) => /victory|dance|cheer|celebrat|party|wave|yes|jump/i.test(n)) || null;
    };
    const makeCelebrant = (id, name, variant, seed) => {
      try {
        const avatar = new BotAgent(
          id, name, 'BR', this.scene, this.map,
          this.difficulty, this.textures, this.models, this.modelAnimations, null, variant || null
        );
        if (avatar.nameplate) avatar.nameplate.visible = false;
        avatar.pos.set(anchorPos.x, anchorPos.y, anchorPos.z);
        avatar.yaw = anchorYaw + Math.PI;
        avatar.group.position.copy(avatar.pos);
        avatar.group.rotation.set(0, avatar.yaw, 0);
        const clip = pickClip(avatar);
        if (clip) avatar._playAnim(clip);
        else avatar._playAnim('Idle');
        avatar._victoryClip = clip;
        avatar._victorySeed = seed;
        return avatar;
      } catch {
        return null;
      }
    };
    const opId = this.profile?.equippedOf?.('operator');
    const playerVariant = ITEM_BY_ID.get(opId)?.variant || null;
    const playerName = this.profile?.data?.name || 'Opérateur';
    const playerAvatar = makeCelebrant(9998, playerName, playerVariant, 0);
    const mateName = aliveMate?.name || 'Coéquipier';
    const mateAvatar = aliveMate ? makeCelebrant(9997, mateName, aliveMate.modelVariant || null, 1.7) : null;
    const avatars = [];
    if (playerAvatar) avatars.push({ obj: playerAvatar, owned: true, side: mateAvatar ? -1 : 0, seed: 0 });
    if (mateAvatar) avatars.push({ obj: mateAvatar, owned: true, side: 1, seed: 1.7 });
    this.victoryScene = {
      avatars, isDuo, timer: 4.8, elapsed: 0, angle: anchorYaw + Math.PI, confetti: 0,
      origin: new THREE.Vector3(anchorPos.x, anchorPos.y, anchorPos.z),
      camDist: 0,
      hiddenBots,
    };
    const vo = $('victory-overlay');
    if (vo) {
      $('vo-kicker').textContent = isDuo ? 'VICTOIRE EN BINÔME' : 'VICTOIRE ROYALE';
      $('vo-sub').textContent = isDuo
        ? (mateAvatar ? `DERNIER BINÔME — ${playerName} & ${mateName}` : `DERNIER BINÔME — ${playerName}`)
        : `DERNIER SURVIVANT — ${playerName}`;
      vo.classList.remove('hidden');
    }
  };

DuskdropGame.prototype._disposeVictoryScene = function () {
    const vs = this.victoryScene;
    $('victory-overlay')?.classList.add('hidden');
    if (!vs) return;
    this.victoryScene = null;
    // Fin de la célébration : le thème reprend son volume normal d'écran de fin.
    this.audio.setMusicMode('menu');
    for (const h of vs.hiddenBots || []) {
      if (h.bot?.group) h.bot.group.visible = h.visible;
    }
    for (const c of vs.avatars || []) {
      if (!c?.owned || !c.obj) continue;
      try { c.obj.mixer?.stopAllAction(); c.obj.dispose(); } catch { /* déjà retiré */ }
    }
  };

DuskdropGame.prototype._updateVictoryScene = function (dt) {
    const vs = this.victoryScene;
    if (!vs) return;
    vs.elapsed += dt;
    vs.timer -= dt;
    const p = this.player;
    const origin = vs.origin || p.pos;
    const center = new THREE.Vector3(origin.x, origin.y + 1.1, origin.z);
    const two = (vs.avatars?.length || 0) > 1;
    // Caméra orbitale autour du joueur (reculée en Duo pour cadrer les deux).
    // Un rayon de collision ramène la caméra devant le premier mur/plafond/
    // obstacle pour que la célébration reste visible même dans une petite
    // pièce ou près d'une façade.
    vs.angle += dt * 0.82;
    const radius = two ? 5.6 : 4.4;
    const offX = Math.cos(vs.angle) * radius;
    const offY = 1.35 + Math.sin(vs.elapsed * 1.4) * 0.22;
    const offZ = Math.sin(vs.angle) * radius;
    const desiredDist = Math.hypot(offX, offY, offZ) || radius;
    const dirX = offX / desiredDist;
    const dirY = offY / desiredDist;
    const dirZ = offZ / desiredDist;
    let safeDist = desiredDist;
    if (this.map?.raycastColliders) {
      const free = this.map.raycastColliders(center, { x: dirX, y: dirY, z: dirZ }, desiredDist);
      if (free < desiredDist) {
        const preferred = two ? 2.0 : 1.45;
        const pulled = Math.min(desiredDist, free - 0.35);
        // Garde une distance agréable si la place le permet ; collé à un mur
        // (free très petit), se rapproche davantage plutôt que de traverser.
        safeDist = pulled >= preferred ? pulled : Math.max(0.72, Math.min(desiredDist, free - 0.2));
      }
    }
    if (!vs.camDist || safeDist < vs.camDist) vs.camDist = safeDist;
    else vs.camDist += (safeDist - vs.camDist) * Math.min(1, dt * 4);
    let camX = center.x + dirX * vs.camDist;
    let camY = center.y + dirY * vs.camDist;
    let camZ = center.z + dirZ * vs.camDist;
    if (this.map?.surfaceHeightAt) {
      // Cherche uniquement le sol/la rampe sous la caméra, pas le toit de la
      // pièce (sinon la caméra était remontée au-dessus du toit et le rayon
      // la retrouvait derrière le plafond).
      const floorY = Math.max(0, this.map.surfaceHeightAt(camX, camZ, center.y + 0.8, 0.1));
      if (camY < floorY + 0.45) camY = floorY + 0.45;
    }
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(center);
    this.camera.fov = two ? 58 : 62;
    this.camera.updateProjectionMatrix();
    // Vecteur latéral pour placer le joueur et son coéquipier côte à côte face caméra.
    const lookX = center.x - camX;
    const lookZ = center.z - camZ;
    const dlen = Math.hypot(lookX, lookZ) || 1;
    const rightX = -lookZ / dlen;
    const rightZ = lookX / dlen;
    for (const c of vs.avatars || []) {
      const av = c.obj;
      if (!av) continue;
      if (av.mixer) av.mixer.update(dt);
      const side = c.side || 0;
      const px = center.x + rightX * side * 0.78;
      const pz = center.z + rightZ * side * 0.78;
      const yaw = Math.atan2(camX - px, camZ - pz);
      if (!av._victoryClip) {
        // Saut de joie et dandinement si aucune animation de célébration n'existe
        const hop = Math.abs(Math.sin(vs.elapsed * 5.2 + (c.seed || 0))) * 0.42;
        av.group.position.set(px, origin.y + hop, pz);
        av.group.rotation.set(0, yaw + Math.sin(vs.elapsed * 3.1 + (c.seed || 0)) * 0.35, 0);
      } else {
        av.group.position.set(px, origin.y, pz);
        av.group.rotation.set(0, yaw + Math.sin(vs.elapsed * 2.4 + (c.seed || 0)) * 0.1, 0);
      }
    }
    // Confettis colorés (plus denses en Duo)
    vs.confetti -= dt;
    if (vs.confetti <= 0) {
      vs.confetti = two ? 0.1 : 0.16;
      const colors = [0xffd75e, 0xff5a4a, 0x5ca9e6, 0x7ee787, 0xd84fa0, 0xffffff];
      const spread = two ? 6.5 : 5;
      for (let i = 0; i < (two ? 2 : 1); i++) {
        const pos = new THREE.Vector3(
          origin.x + (Math.random() - 0.5) * spread,
          origin.y + 3.2 + Math.random() * 1.2,
          origin.z + (Math.random() - 0.5) * spread
        );
        this._spawnParticles(pos, colors[Math.floor(Math.random() * colors.length)], 4, 2.2);
      }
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

DuskdropGame.prototype._computeMatchUnlocks = function (before, after) {
    const unlocks = [];
    if (!before || !after) return unlocks;
    const lvlBefore = before.level || 1;
    const lvlAfter = after.level || 1;
    if (lvlAfter > lvlBefore) {
      unlocks.push({ kind: 'level', icon: '★', title: `NIVEAU JOUEUR ${lvlAfter}`, detail: `Niveau ${lvlBefore} → ${lvlAfter}` });
      for (const id of Object.keys(WEAPONS)) {
        const req = weaponUnlockLevel(id);
        if (req > lvlBefore && req <= lvlAfter) {
          unlocks.push({ kind: 'weapon', icon: '⌖', title: `ARME DÉBLOQUÉE — ${WEAPONS[id].name}`, detail: `Débloquée au niveau joueur ${req}` });
        }
      }
      for (const perk of PERKS) {
        if (perk.id === 'none') continue;
        const req = perk.unlockLevel || 1;
        if (req > lvlBefore && req <= lvlAfter) {
          unlocks.push({ kind: 'perk', icon: '◆', title: `ATOUT DÉBLOQUÉ — ${perk.name}`, detail: perk.desc || `Niveau joueur ${req}` });
        }
      }
    }
    for (const id of Object.keys(WEAPONS)) {
      const b = before.weaponLevels?.[id] ?? 1;
      const a = after.weaponLevels?.[id] ?? b;
      if (a <= b) continue;
      const w = WEAPONS[id];
      const slots = ATTACHMENTS_BY_CATEGORY[w.category] || [];
      const newAtts = Object.values(ATTACHMENTS).filter((att) => slots.includes(att.slot) && att.unlockLevel > b && att.unlockLevel <= a);
      const newCamos = WEAPON_SKINS.filter((skin) => (skin.unlockLevel || 1) > b && (skin.unlockLevel || 1) <= a);
      if (newAtts.length || newCamos.length) {
        for (const att of newAtts) {
          unlocks.push({ kind: 'attachment', icon: '⚙', title: `COMPOSANT DÉBLOQUÉ — ${att.name}`, detail: `${w.name} • niveau d'arme ${att.unlockLevel}` });
        }
        for (const camo of newCamos) {
          unlocks.push({ kind: 'camo', icon: '▣', title: `CAMOUFLAGE DÉBLOQUÉ — ${camo.name}`, detail: `${w.name} • niveau d'arme ${camo.unlockLevel}` });
        }
      } else {
        unlocks.push({ kind: 'weapon_level', icon: '▸', title: `${w.name} — NIVEAU ${a}`, detail: `Niveau d'arme ${b} → ${a}` });
      }
    }
    const passBefore = new Set(before.pass || []);
    const passAfter = new Set(after.pass || []);
    for (const tier of PASS_TIERS) {
      if (passAfter.has(tier.tier) && !passBefore.has(tier.tier)) {
        const reward = tier.type === 'coins'
          ? `${tier.amount} crédits`
          : (ITEM_BY_ID.get(tier.itemId)?.name || 'Récompense');
        unlocks.push({ kind: 'pass', icon: '✦', title: `PALIER DE PASSE ${tier.tier} DÉBLOQUÉ`, detail: `${reward} — à réclamer dans le passe` });
      }
    }
    for (const ch of CHALLENGES) {
      const bp = before.challenges?.[ch.id] ?? 0;
      const ap = after.challenges?.[ch.id] ?? bp;
      const claimedBefore = (before.claimedChallenges || []).includes(ch.id);
      if (!claimedBefore && bp < ch.goal && ap >= ch.goal) {
        unlocks.push({ kind: 'challenge', icon: '⚑', title: `DÉFI TERMINÉ — ${ch.name}`, detail: `${ch.desc} • +${ch.reward} crédits à réclamer` });
      }
    }
    return unlocks;
  };

DuskdropGame.prototype._computeMatchWeapon = function (before, after) {
    const kills = this.matchStats?.weaponKills || {};
    let weaponId = null;
    let best = 0;
    for (const [id, n] of Object.entries(kills)) {
      if (WEAPONS[id] && n > best) { best = n; weaponId = id; }
    }
    if (!weaponId) {
      const p = this.player || {};
      weaponId = (p.activeId && WEAPONS[p.activeId] ? p.activeId : null)
        || (p.primaryId && WEAPONS[p.primaryId] ? p.primaryId : null)
        || (p.pistolId && WEAPONS[p.pistolId] ? p.pistolId : 'usp');
    }
    const weapon = WEAPONS[weaponId] || WEAPONS.usp;
    const id = weapon.id || weaponId;
    const xpBefore = before?.weaponXp?.[id] ?? 0;
    const xpAfter = after?.weaponXp?.[id] ?? xpBefore;
    const inLoadout = this.player?.loadoutWeaponIds
      ? this.player.loadoutWeaponIds.has(id)
      : (this.profile?.weaponInActiveLoadout?.(id) ?? false);
    // Skin effectif : skin récupéré sur l'arme (bot/butin) sinon skin boutique/camo
    const camo = this._skinForPlayerWeapon(id) || null;
    let art = null;
    try {
      this._endWeaponArtCache ||= new Map();
      const key = `${id}|${inLoadout ? 'L' : 'N'}|${camo?.id || 'skin_standard'}`;
      if (!this._endWeaponArtCache.has(key)) {
        const url = typeof this._renderWeaponThumb === 'function' ? this._renderWeaponThumb(id, camo) : null;
        this._endWeaponArtCache.set(key, url || null);
      }
      art = this._endWeaponArtCache.get(key);
    } catch { art = null; }
    return {
      id, weapon, kills: best, xpBefore, xpAfter,
      levelBefore: weaponLevelForXp(xpBefore), levelAfter: weaponLevelForXp(xpAfter),
      camo, art,
    };
  };

// Anime les barres d'XP horizontales (remplissage, spinner mobile, compteurs,
// passage de niveau) et les compteurs de récompenses de l'écran de fin.
DuskdropGame.prototype._startMatchEndAnimations = function (state) {
    this._disposeMatchEndAnimations();
    const root = $('match-end');
    if (!root) return;
    const makeBar = (timeline, ids, xpFor) => {
      const segs = timeline?.segments || [];
      const first = segs[0];
      const last = segs[segs.length - 1];
      return {
        timeline,
        fill: $(ids.fill),
        runner: $(ids.runner),
        val: $(ids.val),
        lvl: $(ids.lvl),
        up: ids.up ? $(ids.up) : null,
        xpFor,
        levelStart: first?.level ?? 1,
        levelEnd: last?.level ?? first?.level ?? 1,
        endRatio: last?.to ?? 0,
        endXp: last?.xpTo ?? 0,
        keepLevelUp: (last?.level ?? 1) > (first?.level ?? 1),
        lastLevel: null,
        flashUntil: 0,
      };
    };
    const bars = [
      makeBar(state.pTimeline, { fill: 'me-p-xp-fill', runner: 'me-p-xp-runner', val: 'me-p-xp-val', lvl: 'me-p-xp-level', up: 'me-p-xp-up' }, xpForLevel),
      makeBar(state.wTimeline, { fill: 'me-w-xp-fill', runner: 'me-w-xp-runner', val: 'me-w-xp-val', lvl: 'me-w-xp-level', up: 'me-w-xp-up' }, weaponXpForLevel),
    ];
    const applyBar = (bar, elapsed, forceEnd = false) => {
      if (!bar.timeline) return;
      const res = forceEnd
        ? { level: bar.levelEnd, ratio: bar.endRatio, xp: bar.endXp }
        : evaluateTimeline(bar.timeline, elapsed);
      if (!res) return;
      const pct = Math.max(0, Math.min(1, res.ratio));
      if (bar.fill) bar.fill.style.width = `${(pct * 100).toFixed(2)}%`;
      if (bar.runner) bar.runner.style.left = `${(pct * 100).toFixed(2)}%`;
      const fromXp = bar.xpFor(res.level);
      const toXp = bar.xpFor(res.level + 1);
      if (bar.val) bar.val.textContent = `${Math.max(0, Math.floor(res.xp - fromXp))} / ${Math.max(1, toXp - fromXp)} XP`;
      if (bar.lvl) {
        bar.lvl.textContent = `NIV. ${res.level}`;
        if (bar.lastLevel != null && res.level > bar.lastLevel) {
          bar.lvl.classList.add('level-up');
          bar.flashUntil = elapsed + 1150;
          if (bar.up) bar.up.classList.remove('hidden');
        }
        if (bar.lvl.classList.contains('level-up') && bar.flashUntil && elapsed > bar.flashUntil && !bar.keepLevelUp) {
          bar.lvl.classList.remove('level-up');
          if (bar.up) bar.up.classList.add('hidden');
        }
      }
      bar.lastLevel = res.level;
    };
    const counts = [...root.querySelectorAll('[data-count]')].map((el) => ({ el, to: Number(el.dataset.count) || 0 }));
    for (const bar of bars) applyBar(bar, 0);
    for (const c of counts) c.el.textContent = '0';
    const start = performance.now();
    const countMs = 1150;
    const totalMs = Math.max(state.pTimeline?.total || 0, state.wTimeline?.total || 0, countMs) + 120;
    const tick = (now) => {
      const elapsed = now - start;
      for (const bar of bars) applyBar(bar, elapsed);
      const ck = easeOutCubic(elapsed / countMs);
      for (const c of counts) c.el.textContent = String(Math.round(c.to * ck));
      if (elapsed < totalMs) {
        this._matchEndAnimRaf = requestAnimationFrame(tick);
      } else {
        for (const bar of bars) applyBar(bar, elapsed, true);
        for (const c of counts) c.el.textContent = String(c.to);
        this._matchEndAnimRaf = 0;
      }
    };
    this._matchEndAnimRaf = requestAnimationFrame(tick);
  };

DuskdropGame.prototype._disposeMatchEndAnimations = function () {
    if (this._matchEndAnimRaf) {
      cancelAnimationFrame(this._matchEndAnimRaf);
      this._matchEndAnimRaf = 0;
    }
  };

// Écran de fin de mission dynamique façon Warzone : classement, top 1, stats
// détaillées, récompenses (crédits / XP / boost), progression et déblocages.
DuskdropGame.prototype._showMatchEnd = function (info) {
    const {
      won, rank = 1, total = 1, isDuo = false,
      kicker = '', scoreText = '', resultText = '', modeLabel = '',
    } = info;
    this._disposeMatchEndAnimations();
    $('victory-overlay')?.classList.add('hidden');
    const before = this._matchStart || this._takeProgressionSnapshot();
    const after = this._takeProgressionSnapshot();
    const st = this.matchStats || {
      damage: 0, headshots: 0, shots: 0, hits: 0, startTime: performance.now(),
      weaponKills: {}, plants: 0, defuses: 0, captures: 0, flagPickups: 0, revives: 0, roundsWon: 0, gains: [],
    };
    if (this.matchStats) this.matchStats.trackGains = false;
    const elapsed = Math.max(0, Math.round((performance.now() - st.startTime) / 1000));
    const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const ss = String(elapsed % 60).padStart(2, '0');
    const accuracy = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
    const xpMult = this.activeBoosts?.xp2 ? 2 : 1;
    const isBR = this._isBRMode();
    const mapNames = { sable: 'Sable II', neige: 'Alpes de Givre', metropole: 'Métropole', atoll: 'Atoll Perdu' };
    const mapName = `${mapNames[this.mapId] || 'Sable II'}${this.map?.arena ? ' • Arène 4v4' : ''}`;

    const top1 = $('me-top1');
    if (top1) top1.classList.toggle('hidden', !(won && isBR));
    $('me-kicker').textContent = kicker || (modeLabel ? `${modeLabel} — FIN DE MATCH` : 'FIN DE MATCH');
    const titleEl = $('me-title');
    if (titleEl) {
      titleEl.textContent = won ? t('end.win') : t('end.lose');
      titleEl.style.color = won ? '#c3d94e' : '#ff6b6b';
    }
    const subEl = $('me-subtitle');
    if (subEl) subEl.textContent = `${modeLabel || (isBR ? 'BATTLE ROYALE' : 'MODE 4v4')} — ${mapName}`;
    $('me-score').textContent = scoreText || `#${rank} / ${total}`;
    const modeEl = $('me-mode');
    if (modeEl) {
      modeEl.textContent = isDuo ? 'DERNIER BINÔME' : isBR ? 'DERNIER SURVIVANT' : won ? 'VICTOIRE D’ÉQUIPE' : 'DÉFAITE';
    }

    // Cartes de statistiques (communes + spécifiques au mode)
    const cards = [];
    const addCard = (label, value, accent = '') => cards.push({ label, value, accent });
    addCard('ÉLIMINATIONS', this.player.kills, 'gold');
    addCard('TIRS À LA TÊTE', st.headshots || 0);
    addCard('DÉGÂTS INFLIGÉS', Math.round(st.damage || 0));
    addCard('PRÉCISION', `${accuracy}%`);
    addCard(isBR ? 'TEMPS SURVÉCU' : 'TEMPS DE PARTIE', `${mm}:${ss}`);
    addCard('CLASSEMENT', `#${rank} / ${total}`);
    if (this.mode === 'dm' || this.mode === 'ctf') addCard('MORTS', this.player.deaths);
    if (this.mode === 'tac') {
      addCard('C4 POSÉES', st.plants || 0);
      addCard('C4 DÉSAMORCÉES', st.defuses || 0);
      addCard('MANCHES GAGNÉES', st.roundsWon || 0);
    } else if (this.mode === 'ctf') {
      addCard('CAPTURES', st.captures || 0);
      addCard('DRAPEAUX PRIS', st.flagPickups || 0);
    } else if (this.mode === 'duo') {
      addCard('RÉANIMATIONS', st.revives || 0);
    }
    const statsEl = $('me-stats');
    if (statsEl) {
      statsEl.innerHTML = cards.map((c, i) => {
        const numeric = typeof c.value === 'number';
        const valHtml = numeric
          ? `<div class="me-stat-val" data-count="${c.value}">0</div>`
          : `<div class="me-stat-val">${c.value}</div>`;
        return `<div class="me-stat${c.accent ? ` ${c.accent}` : ''}" style="--d:${i * 35}ms">${valHtml}<div class="me-stat-label">${c.label}</div></div>`;
      }).join('');
    }
    const resultEl = $('me-result');
    if (resultEl) resultEl.textContent = resultText || '';

    const coinsBefore = before?.coins ?? 0;
    const coinsAfter = after?.coins ?? coinsBefore;
    const xpBefore = before?.xpEarned ?? 0;
    const xpAfter = after?.xpEarned ?? xpBefore;
    const coinDelta = Math.max(0, coinsAfter - coinsBefore);
    const xpDelta = Math.max(0, xpAfter - xpBefore);
    const pLvlBefore = before?.level ?? levelForXp(xpBefore);
    const pLvlAfter = after?.level ?? levelForXp(xpAfter);

    const gainMap = new Map();
    for (const g of st.gains || []) {
      const key = g.label || 'Divers';
      const row = gainMap.get(key) || { label: key, coins: 0, xp: 0 };
      row.coins += g.coins || 0;
      row.xp += g.xp || 0;
      gainMap.set(key, row);
    }
    const gains = [...gainMap.values()].filter((g) => g.coins || g.xp);
    gains.sort((a, b) => (b.xp + b.coins) - (a.xp + a.coins));
    const rewardsEl = $('me-rewards');
    if (rewardsEl) {
      const gainsHtml = gains.length
        ? `<div class="me-gains">${gains.map((g) => `<div class="me-gain-row"><span>${g.label}</span><span>${g.coins ? `+$${g.coins}` : ''}${g.coins && g.xp ? ' · ' : ''}${g.xp ? `+${g.xp} XP` : ''}</span></div>`).join('')}</div>`
        : '';
      rewardsEl.innerHTML = `
        <div class="me-reward" style="--d:0ms"><span class="me-reward-ico">💰</span><div><b>+<span data-count="${coinDelta}">0</span></b><small>crédits gagnés • solde $${Math.round(coinsBefore)} → $${Math.round(coinsAfter)}</small></div></div>
        <div class="me-reward" style="--d:70ms"><span class="me-reward-ico">✦</span><div><b>+<span data-count="${xpDelta}">0</span> XP</b><small>${xpMult > 1 ? 'boost 2X XP actif' : 'expérience gagnée'}</small></div></div>
        <div class="me-reward" style="--d:140ms"><span class="me-reward-ico">🎖</span><div><b>NIV. ${pLvlAfter}</b><small>${pLvlAfter > pLvlBefore ? `niveau ${pLvlBefore} → ${pLvlAfter}` : 'niveau joueur'}</small></div></div>
        ${gainsHtml}`;
    }

    const weapon = this._computeMatchWeapon(before, after);
    const pTimeline = buildXpTimeline(levelForXp, xpForLevel, xpBefore, xpAfter, { baseMs: 1450, levelMs: 900 });
    const wTimeline = buildXpTimeline(weaponLevelForXp, weaponXpForLevel, weapon.xpBefore, weapon.xpAfter, { baseMs: 1100, levelMs: 760 });

    const xpPanel = $('me-xp-panel');
    if (xpPanel) {
      xpPanel.innerHTML = `
        <div class="me-xp-head">
          <div>
            <div class="me-xp-title">EXPÉRIENCE JOUEUR</div>
            <div class="me-xp-sub">${xpDelta > 0 ? `+${xpDelta} XP gagnée cette partie` : 'Progression du compte'}</div>
          </div>
          <div class="me-xp-level" id="me-p-xp-level">NIV. ${pLvlBefore}</div>
        </div>
        <div class="me-xp-track" id="me-p-xp-track">
          <div class="me-xp-fill" id="me-p-xp-fill"></div>
          <div class="me-xp-runner" id="me-p-xp-runner"><span class="me-xp-spinner"></span></div>
        </div>
        <div class="me-xp-foot">
          <span id="me-p-xp-val"></span>
          <span class="me-xp-up hidden" id="me-p-xp-up">NIVEAU SUPÉRIEUR !</span>
        </div>`;
    }

    const weaponCard = $('me-weapon-card');
    if (weaponCard) {
      const artHtml = weapon.art
        ? `<img src="${weapon.art}" alt="">`
        : `<div class="me-weapon-placeholder">${weapon.weapon.name}</div>`;
      const camoLabel = weapon.camo && weapon.camo.id !== 'skin_standard' ? weapon.camo.name : 'ARME';
      const wXpDelta = Math.max(0, weapon.xpAfter - weapon.xpBefore);
      weaponCard.innerHTML = `
        <div class="me-weapon-art">${artHtml}<span class="me-weapon-tag">${camoLabel}</span></div>
        <div class="me-weapon-info">
          <div class="me-weapon-kicker">ARME DE LA PARTIE${weapon.kills ? ` • ${weapon.kills} ÉLIMINATION${weapon.kills > 1 ? 'S' : ''}` : ''}</div>
          <div class="me-weapon-name">${weapon.weapon.name}</div>
          <div class="me-xp-head">
            <div>
              <div class="me-xp-title">XP ARME</div>
              <div class="me-xp-sub">${wXpDelta > 0 ? `+${wXpDelta} XP arme` : 'Progression de l’arme'}</div>
            </div>
            <div class="me-xp-level" id="me-w-xp-level">NIV. ${weapon.levelBefore}</div>
          </div>
          <div class="me-xp-track me-xp-track-weapon">
            <div class="me-xp-fill" id="me-w-xp-fill"></div>
            <div class="me-xp-runner" id="me-w-xp-runner"><span class="me-xp-spinner"></span></div>
          </div>
          <div class="me-xp-foot">
            <span id="me-w-xp-val"></span>
            <span class="me-xp-up hidden" id="me-w-xp-up">NIVEAU D’ARME SUPÉRIEUR !</span>
          </div>
        </div>`;
    }

    // Déblocages (comparaison profil début / fin de partie)
    const unlocks = this._computeMatchUnlocks(before, after);
    if (this.activeBoosts?.secondLife && !this.player.secondLifeUsed) {
      unlocks.push({ kind: 'boost', icon: '♥', title: 'BOOST SECONDE VIE CONSERVÉ', detail: 'Non consommé — conservé pour la prochaine partie' });
    }
    const progressEl = $('me-progress');
    if (progressEl) {
      progressEl.innerHTML = unlocks.length
        ? unlocks.map((u, i) => `<div class="me-unlock me-unlock-${u.kind}" style="--d:${i * 60}ms"><span class="me-unlock-ico">${u.icon}</span><div class="me-unlock-body"><b>${u.title}</b><small>${u.detail}</small></div></div>`).join('')
        : `<div class="me-unlock me-unlock-empty"><span class="me-unlock-ico">—</span><div class="me-unlock-body"><b>AUCUN NOUVEAU DÉBLOCAGE</b><small>Continuez à jouer pour débloquer armes, composants et camouflages.</small></div></div>`;
    }

    $('hud').classList.add('hidden');
    $('crosshair').classList.add('hidden');
    $('scope-overlay').classList.add('hidden');
    $('action-prompt').classList.add('hidden');
    $('scoreboard-overlay').classList.add('hidden');
    $('downed-hud')?.classList.add('hidden');
    $('match-end').classList.remove('hidden');
    this._startMatchEndAnimations({ pTimeline, wTimeline });
  };

DuskdropGame.prototype._endRound = function (winner, reason) {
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
    if (playerWon && this.matchStats) this.matchStats.roundsWon++;
    if (this.profile) this._awardProgress(playerWon ? 80 : 35, playerWon ? 60 : 30, playerWon ? 'Manches gagnées' : 'Manches perdues');
    this.audio.playRoundResult(playerWon);
    this.announcer.say(playerWon ? 'Manche gagnée.' : 'Manche perdue.', { interrupt: true });
    this._showBanner(
      winner === 'CT' ? 'VICTOIRE ANTITERRORISTE' : 'VICTOIRE TERRORISTE',
      reason,
      3.8
    );
    this._updateHUD();
  };

DuskdropGame.prototype._finishMatch = function () {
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
    this._awardProgress(reward, xpGain, won ? 'Victoire 4v4' : 'Participation 4v4');
    this.profile?.recordMatch(won);
    this.announcer.say(won ? 'Victoire.' : 'Défaite.', { interrupt: true });
    this._showMatchEnd({
      won, rank: won ? 1 : 2, total: 2, reward, xpGain,
      kicker: won ? 'OPÉRATION RÉUSSIE' : 'OPÉRATION ÉCHOUÉE',
      scoreText: `${this.score.CT} — ${this.score.T}`,
      resultText: t('end.stats.mp', {
        kills: this.player.kills, deaths: this.player.deaths, money: this.player.money,
        credits: reward, xp: xpGain * (this.activeBoosts?.xp2 ? 2 : 1),
      }),
      modeLabel: isDm ? 'MATCH À MORT 4v4' : isCtf ? 'CAPTURE DE DRAPEAU 4v4' : 'ANTITERRORISTE 4v4',
    });
  };

DuskdropGame.prototype._updateTimers = function (dt) {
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
