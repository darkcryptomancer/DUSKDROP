// Menus et interface de navigation (pause, achat, difficulté, mode)
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { $ } from '../ui/dom.js';
import { ASSETS_CREDITS } from '../core/assets.js';
import { GP } from '../core/gamepad.js';
import { UTILITY_ITEMS, WEAPONS } from '../core/config.js';
import { t } from '../core/i18n.js';

// Markup des menus injecté au chargement : index.html ne garde que l'essentiel.
const MENUS_MARKUP = `
  <!-- Menu Pause -->
  <div id="pause-menu" class="overlay hidden">
    <div class="pause-card">
      <h2>PAUSE</h2>
      <p class="pause-hint">Cliquez sur Reprendre pour verrouiller la souris</p>
      <div class="audio-controls pause-audio">
        <label class="vol-row"><span>Volume SFX</span><input id="pause-sfx-volume" type="range" min="0" max="1"
            step="0.05" value="0.75" /></label>
        <label class="vol-row"><span>Volume Musique</span><input id="pause-music-volume" type="range" min="0" max="1"
            step="0.05" value="0.32" /></label>
        <label class="vol-row"><span>Sensi. manette</span><input id="pause-gp-sens" type="range" min="0.5" max="4.5"
            step="0.1" value="2.2" /></label>
        <label class="vol-row check-row"><span>Aide à la visée (manette)</span><input id="pause-gp-aim-assist"
            type="checkbox" checked /></label>
        <label class="vol-row check-row"><span>Annonceur vocal</span><input id="pause-voice-enabled"
            type="checkbox" checked /></label>
        <label class="vol-row"><span>Langue</span><select id="pause-lang" class="wz-select"><option value="en">English</option><option value="fr">Français</option></select></label>
      </div>
      <div class="pause-actions">
        <button id="btn-resume" class="btn-primary">REPRENDRE</button>
        <button id="btn-restart" class="btn-secondary">Nouvelle partie</button>
        <button id="btn-to-menu" class="btn-secondary">Menu principal</button>
      </div>
    </div>
  </div>

  <!-- Menu d'achat (touche B) -->
  <div id="buy-menu" class="overlay hidden">
    <div class="buy-card">
      <div class="buy-header">
        <div>
          <h2>MENU D’ACHAT</h2>
          <div id="buy-phase-note" class="buy-note">Achetez votre équipement avant la fin du temps de préparation</div>
        </div>
        <div class="buy-wallet">
          <span class="wallet-label">SOLDE</span>
          <span id="buy-money" class="wallet-val">$800</span>
        </div>
      </div>

      <div class="buy-grid">
        <div class="buy-col">
          <h3>ARMES PRINCIPALES</h3>
          <div id="buy-primary-list" class="buy-list"></div>
        </div>
        <div class="buy-col">
          <h3>PISTOLETS</h3>
          <div id="buy-pistol-list" class="buy-list"></div>
        </div>
        <div class="buy-col">
          <h3>ÉQUIPEMENT &amp; GRENADES</h3>
          <div id="buy-util-list" class="buy-list"></div>
        </div>
      </div>

      <div class="buy-footer">
        <span class="buy-tip">Clavier : <b>B</b> / <b>Échap</b> • Manette : <b>D-Pad</b> choisir, <b>A</b> acheter, <b>B
            / Y</b> fermer</span>
        <button id="btn-close-buy" class="btn-secondary small">Fermer</button>
      </div>
    </div>
  </div>

  <!-- Modale Crédits / Licences -->
  <div id="credits-modal" class="overlay hidden">
    <div class="buy-card credits-card">
      <div class="buy-header">
        <div>
          <h2>CRÉDITS &amp; ASSETS LIBRES DE DROIT</h2>
          <div class="buy-note">Toutes les textures, effets sonores et musiques proviennent de sources CC0 / Domaine
            Public</div>
        </div>
        <button id="btn-close-credits" class="btn-secondary small">Fermer</button>
      </div>
      <div id="credits-content" class="credits-content"></div>
    </div>
  </div>
`;
document.body.insertAdjacentHTML('beforeend', MENUS_MARKUP);

StrikeArenaGame.prototype._bindUI = function () {
    // Difficulté
    for (const btn of document.querySelectorAll('#diff-group .seg-btn')) {
      btn.addEventListener('click', () => this._setDifficulty(btn.dataset.diff));
    }

    // Mode de jeu
    for (const btn of document.querySelectorAll('#mode-group .seg-btn')) {
      btn.addEventListener('click', () => this._selectMode(btn.dataset.mode));
    }
    this._selectMode(this.mode);

    // Volumes
    const syncSfx = (val) => {
      this.audio.setSfxVolume(parseFloat(val));
      $('sfx-volume').value = val;
      $('pause-sfx-volume').value = val;
    };
    const syncMusic = (val) => {
      this.audio.setMusicVolume(parseFloat(val));
      $('music-volume').value = val;
      $('pause-music-volume').value = val;
    };
    $('sfx-volume').addEventListener('input', (e) => syncSfx(e.target.value));
    $('pause-sfx-volume').addEventListener('input', (e) => syncSfx(e.target.value));
    $('music-volume').addEventListener('input', (e) => syncMusic(e.target.value));
    $('pause-music-volume').addEventListener('input', (e) => syncMusic(e.target.value));

    const syncGpSens = (val) => {
      this.gpSens = parseFloat(val);
      $('gp-sens').value = val;
      $('pause-gp-sens').value = val;
    };
    const syncGpAssist = (checked) => {
      this.gpAimAssist = !!checked;
      $('gp-aim-assist').checked = this.gpAimAssist;
      $('pause-gp-aim-assist').checked = this.gpAimAssist;
    };
    $('gp-sens').addEventListener('input', (e) => syncGpSens(e.target.value));
    $('pause-gp-sens').addEventListener('input', (e) => syncGpSens(e.target.value));
    $('gp-aim-assist').addEventListener('change', (e) => syncGpAssist(e.target.checked));
    $('pause-gp-aim-assist').addEventListener('change', (e) => syncGpAssist(e.target.checked));

    const syncVoice = (checked) => {
      this.announcer.enabled = !!checked;
      $('voice-enabled').checked = this.announcer.enabled;
      $('pause-voice-enabled').checked = this.announcer.enabled;
      if (!this.announcer.enabled) this.announcer.stop();
    };
    $('voice-enabled').addEventListener('change', (e) => syncVoice(e.target.checked));
    $('pause-voice-enabled').addEventListener('change', (e) => syncVoice(e.target.checked));

    // Boutons menus
    $('btn-start').addEventListener('click', () => {
      this.audio.ensureContext();
      this.audio.setMusicMode('menu');
      $('splash-screen').classList.add('hidden');
      $('main-menu').classList.remove('hidden');
      this.screen = 'menu';
      // Rafraîchit la caserne avec les modèles 3D chargés (portrait du profil, avatar)
      this._showLobbyTab?.(this._lobbyTab || 'play');
    });
    $('btn-play').addEventListener('click', () => {
      this.audio.ensureContext();
      this.audio.setMusicMode('game');
      this.startNewMatch(!!(this.gamepad?.isRecentlyActive?.()));
    });
    $('btn-credits').addEventListener('click', () => $('credits-modal').classList.remove('hidden'));
    $('btn-close-credits').addEventListener('click', () => $('credits-modal').classList.add('hidden'));

    $('btn-resume').addEventListener('click', () => this._resumePlay());
    $('btn-restart').addEventListener('click', () => this.startNewMatch());
    $('btn-to-menu').addEventListener('click', () => this._returnToMenu());
    $('btn-rematch').addEventListener('click', () => this.startNewMatch());
    $('btn-end-menu').addEventListener('click', () => this._returnToMenu());
    $('btn-close-buy').addEventListener('click', () => this._closeBuyMenu());

    // Contrôles clavier
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') $('scoreboard-overlay').classList.add('hidden');
    });

    // Contrôles souris
    window.addEventListener('mousemove', (e) => this._onMouseMove(e));
    window.addEventListener('mousedown', (e) => this._onMouseDown(e));
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.aimHeld = false;
    });
    window.addEventListener('blur', () => {
      this.mouseDown = false;
      this.aimHeld = false;
    });
    window.addEventListener('wheel', (e) => {
      if (this._mouseDisabled()) return;
      if (this.screen !== 'playing' || !this.player.alive) return;
      this._cycleWeapon(e.deltaY > 0 ? 1 : -1);
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    // Pointer lock
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (!this.pointerLocked && this.screen === 'playing') {
        this._openPause();
      }
    });

    // Caserne (boutique, profil, armurerie…)
    this._initLobby();
  };

StrikeArenaGame.prototype._renderCredits = function () {
    const html = `
      <h4>Modèles 3D (Personnages &amp; Armes)</h4>
      <ul>${(ASSETS_CREDITS.models || []).map((x) => `<li><b>${x.name}</b> — ${x.source} <i>[${x.license}]</i></li>`).join('')}</ul>
      <h4>Textures 3D (Environnement)</h4>
      <ul>${ASSETS_CREDITS.textures.map((x) => `<li><b>${x.name}</b> — ${x.source} <i>[${x.license}]</i></li>`).join('')}</ul>
      <h4>Effets Sonores (SFX)</h4>
      <ul>${ASSETS_CREDITS.sfx.map((x) => `<li><b>${x.name}</b> — ${x.source} <i>[${x.license}]</i></li>`).join('')}</ul>
      <h4>Musiques</h4>
      <ul>${ASSETS_CREDITS.music.map((x) => `<li><b>${x.name}</b> — ${x.source} <i>[${x.license}]</i></li>`).join('')}</ul>
      <h4>Moteur 3D</h4>
      <ul>${ASSETS_CREDITS.engine.map((x) => `<li><b>${x.name}</b> — ${x.source} <i>[${x.license}]</i></li>`).join('')}</ul>
    `;
    $('credits-content').innerHTML = html;
  };

StrikeArenaGame.prototype._setDifficulty = function (diff) {
    if (!['easy', 'normal', 'hard'].includes(diff)) return;
    this.difficulty = diff;
    document.querySelectorAll('#diff-group .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === diff);
    });
  };

StrikeArenaGame.prototype._selectMode = function (mode) {
    const valid = ['br', 'duo', 'dm', 'ctf', 'tac'];
    this.mode = valid.includes(mode) ? mode : 'br';
    document.querySelectorAll('#mode-group .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.mode);
    });
    const desc = $('mode-desc');
    if (desc) {
      const key = `mode.${this.mode}.desc`;
      desc.textContent = t(key);
    }
  };

StrikeArenaGame.prototype._onGamepadStatus = function (connected, name) {
    const badge = $('gp-status-badge');
    const hudBadge = $('gp-hud-badge');
    if (connected) {
      badge.textContent = `🎮 Manette connectée : ${name}`;
      badge.classList.add('connected');
      hudBadge.textContent = '🎮 Manette active';
      hudBadge.classList.remove('hidden');
    } else {
      badge.textContent = '🎮 Aucune manette détectée (appuyez sur un bouton)';
      badge.classList.remove('connected');
      hudBadge.classList.add('hidden');
    }
  };

StrikeArenaGame.prototype._returnToMenu = function () {
    this._exitLock();
    this._disposeVictoryScene?.();
    this._pendingEndInfo = null;
    this._hideGasZone();
    this.screen = 'menu';
    this.aimHeld = false;
    this.mouseDown = false;
    this.audio.setMusicMode('menu');
    this._clearPlaneRide();
    this._clearBots();
    this._clearTempFX();
    this._clearCtfFlags?.();
    this._clearLoot();
    this.allActors = [this.player];
    this.spectateBot = null;
    this.killCamMode = false;
    this.killCamTimer = 0;
    this._disposeKillCamCorpse();
    if (this.playerShadow) this.playerShadow.visible = false;
    this.bombState.mesh.visible = false;
    $('hud').classList.add('hidden');
    $('action-prompt').classList.add('hidden');
    $('scoreboard-overlay').classList.add('hidden');
    $('round-banner').classList.add('hidden');
    $('crosshair').classList.add('hidden');
    $('scope-overlay').classList.add('hidden');
    $('pause-menu').classList.add('hidden');
    $('buy-menu').classList.add('hidden');
    $('match-end').classList.add('hidden');
    $('downed-hud')?.classList.add('hidden');
    $('kill-confirm')?.classList.add('hidden');
    $('main-menu').classList.remove('hidden');
    this.viewModel.setVisible(false);
    // Rafraîchit la caserne (crédits, statistiques…) au retour au menu
    if (this.profile) this._showLobbyTab(this._lobbyTab || 'play');
  };

StrikeArenaGame.prototype._openPause = function () {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    // Horodatage : ignore l'éventuel keydown / appui manette résiduel qui a
    // déclenché la pause (sinon Échap ou Start relance immédiatement le jeu).
    this._pauseOpenedAt = performance.now();
    this.mouseDown = false;
    this.aimHeld = false;
    this.player.ads = false;
    this._exitLock();
    $('pause-menu').classList.remove('hidden');
    $('crosshair').classList.add('hidden');
    $('scope-overlay').classList.add('hidden');
  };

StrikeArenaGame.prototype._resumePlay = function (fromGamepad = false) {
    $('pause-menu').classList.add('hidden');
    $('buy-menu').classList.add('hidden');
    this.screen = 'playing';
    $('crosshair').classList.toggle('hidden', !!this.player.scoped);
    if (!fromGamepad) {
      this.lastStartedWithGamepad = false;
      this._requestLock();
    }
  };

StrikeArenaGame.prototype._openBuyMenu = function (fromGamepad = false) {
    if (!this.player.alive || this.screen !== 'playing') return;
    if (this._isBRMode() || this.mode === 'dm' || this.mode === 'ctf') {
      this._showBanner('ACHAT INDISPONIBLE', 'Mode sans achat : équipement fourni au départ', 1.8);
      return;
    }
    const spawnZone = this.player.team === 'CT' ? 'Spawn CT' : 'Spawn T';
    if (this.phase !== 'buy' || this.map.getZoneName(this.player.pos) !== spawnZone) {
      this._showBanner('ACHAT IMPOSSIBLE', 'Achetez pendant la phase de préparation, dans votre spawn', 1.8);
      return;
    }
    this.screen = 'buy';
    this.mouseDown = false;
    this.aimHeld = false;
    this.player.ads = false;
    this.gpBuyIndex = 0;
    this._exitLock();
    this._renderBuyMenu();
    if (fromGamepad || this.gamepad.isRecentlyActive()) {
      this._updateBuyFocus();
    }
    $('buy-menu').classList.remove('hidden');
    $('crosshair').classList.add('hidden');
  };

StrikeArenaGame.prototype._closeBuyMenu = function (fromGamepad = false) {
    if (this.screen !== 'buy') return;
    $('buy-menu').classList.add('hidden');
    this.screen = 'playing';
    $('crosshair').classList.toggle('hidden', this.player.scoped);
    if (!fromGamepad) this._requestLock();
  };

StrikeArenaGame.prototype._updateBuyFocus = function () {
    const items = Array.from(document.querySelectorAll('#buy-menu .buy-item'));
    if (!items.length) return;
    this.gpBuyIndex = Math.max(0, Math.min(items.length - 1, this.gpBuyIndex));
    items.forEach((el, idx) => el.classList.toggle('gp-focus', idx === this.gpBuyIndex));
  };

StrikeArenaGame.prototype._renderBuyMenu = function () {
    $('buy-money').textContent = `$${this.player.money}`;
    const makeBtn = (title, price, desc, owned, canBuy, onClick) => {
      const btn = document.createElement('button');
      btn.className = `buy-item${owned ? ' owned' : ''}${!canBuy && !owned ? ' disabled' : ''}`;
      btn.innerHTML = `<div class="bi-top"><span>${title}</span><span class="bi-price">${owned ? 'POSSÉDÉ' : `$${price}`}</span></div><div class="bi-desc">${desc}</div>`;
      if (!owned && canBuy) {
        btn.addEventListener('click', () => {
          onClick();
          this.audio.playBuy();
          this._renderBuyMenu();
          this._updateHUD();
        });
      }
      return btn;
    };

    const primaries = $('buy-primary-list');
    primaries.innerHTML = '';
    for (const id of ['uzi', 'mp5', 'shotgun', 'ak47', 'awp']) {
      const w = WEAPONS[id];
      if (!w.teams.includes(this.player.team)) continue;
      const owned = this.player.primaryId === id;
      const desc = `Dégâts ${w.damage} • Chargeur ${w.magSize}/${w.reserveAmmo}${w.hasScope ? ' • Lunette' : ''}`;
      primaries.appendChild(
        makeBtn(w.name, w.price, desc, owned, this.player.money >= w.price, () => {
          this.player.money -= w.price;
          this.player.primaryId = id;
          this.player.ammo[id] = { mag: w.magSize, res: w.reserveAmmo };
          this._equipWeapon(id);
        })
      );
    }

    const pistols = $('buy-pistol-list');
    pistols.innerHTML = '';
    for (const id of ['usp', 'glock', 'deagle']) {
      const w = WEAPONS[id];
      const owned = this.player.pistolId === id;
      const desc = `Dégâts ${w.damage} • Chargeur ${w.magSize}/${w.reserveAmmo}`;
      pistols.appendChild(
        makeBtn(w.name, w.price, desc, owned, this.player.money >= w.price, () => {
          this.player.money -= w.price;
          this.player.pistolId = id;
          this.player.ammo[id] = { mag: w.magSize, res: w.reserveAmmo };
          this._equipWeapon(id);
        })
      );
    }

    const utils = $('buy-util-list');
    utils.innerHTML = '';
    const armor = UTILITY_ITEMS.armor;
    const armorOwned = this.player.armor >= 100 && this.player.hasHelmet;
    utils.appendChild(
      makeBtn(armor.name, armor.price, armor.desc, armorOwned, this.player.money >= armor.price, () => {
        this.player.money -= armor.price;
        this.player.armor = 100;
        this.player.hasHelmet = true;
      })
    );
    const he = UTILITY_ITEMS.he;
    utils.appendChild(
      makeBtn(he.name, he.price, `${he.desc} (Stock: ${this.player.heCount}/1)`, this.player.heCount >= 1, this.player.money >= he.price, () => {
        this.player.money -= he.price;
        this.player.heCount = 1;
      })
    );
    const fl = UTILITY_ITEMS.flash;
    utils.appendChild(
      makeBtn(fl.name, fl.price, `${fl.desc} (Stock: ${this.player.flashCount}/2)`, this.player.flashCount >= 2, this.player.money >= fl.price, () => {
        this.player.money -= fl.price;
        this.player.flashCount = Math.min(2, this.player.flashCount + 1);
      })
    );
    const mine = UTILITY_ITEMS.mine;
    if (mine) {
      utils.appendChild(
        makeBtn(mine.name, mine.price, `${mine.desc} (Stock: ${this.player.mineCount || 0}/2)`, (this.player.mineCount || 0) >= 2, this.player.money >= mine.price, () => {
          this.player.money -= mine.price;
          this.player.mineCount = Math.min(2, (this.player.mineCount || 0) + 1);
        })
      );
    }
    if (utils.children.length > 0 && this.gamepad.isRecentlyActive()) {
      this._updateBuyFocus();
    }
  };

// Navigation manette générique dans une liste de boutons visibles
StrikeArenaGame.prototype._gpFocusList = function (selector) {
    return Array.from(document.querySelectorAll(selector)).filter((el) => {
      if (el.disabled || el.classList.contains('hidden')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
};

StrikeArenaGame.prototype._gpFocusEl = function (el) {
    document.querySelectorAll('.gp-focus').forEach((e) => e.classList.remove('gp-focus'));
    if (!el) return;
    el.classList.add('gp-focus');
    el.scrollIntoView({ block: 'nearest' });
};

StrikeArenaGame.prototype._gpMoveFocus = function (items, dir) {
    if (!items.length) return;
    // Nettoie le focus éventuel resté dans une autre zone (sidebar / contenu)
    document.querySelectorAll('.gp-focus').forEach((e) => {
      if (!items.includes(e)) e.classList.remove('gp-focus');
    });
    let idx = items.findIndex((el) => el.classList.contains('gp-focus'));
    if (idx < 0) idx = dir > 0 ? -1 : 0;
    idx = (idx + dir + items.length) % items.length;
    items.forEach((el, i) => el.classList.toggle('gp-focus', i === idx));
    items[idx].scrollIntoView({ block: 'nearest' });
};

StrikeArenaGame.prototype._gpClickFocused = function (items) {
    if (!items.length) return false;
    const el = items.find((e) => e.classList.contains('gp-focus'));
    if (!el || el.disabled) return false;
    el.click();
    return true;
};

// Change la valeur d'un <select> au D-pad / stick (loadout, langue…)
StrikeArenaGame.prototype._gpCycleSelect = function (sel, dir) {
    if (!sel || sel.tagName !== 'SELECT') return;
    const opts = Array.from(sel.options).filter((o) => !o.disabled);
    if (!opts.length) return;
    let idx = opts.findIndex((o) => o.value === sel.value);
    if (idx < 0) idx = 0;
    idx = (idx + dir + opts.length) % opts.length;
    sel.value = opts[idx].value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
};

StrikeArenaGame.prototype._handleGamepadMenus = function (dt) {
    if (!this.gamepad.connected) return;
    if (this.gpNavCooldown > 0) this.gpNavCooldown -= dt;
    const gp = this.gamepad;
    const navDir = () => {
      if (gp.consumeBufferedPress(GP.DPAD_DOWN, 180) || gp.consumeBufferedPress(GP.DPAD_RIGHT, 180)) return 1;
      if (gp.consumeBufferedPress(GP.DPAD_UP, 180) || gp.consumeBufferedPress(GP.DPAD_LEFT, 180)) return -1;
      if (this.gpNavCooldown <= 0 && gp.move.mag > 0.55) {
        this.gpNavCooldown = 0.22;
        return gp.move.y > 0.35 || gp.move.x > 0.35 ? 1 : -1;
      }
      return 0;
    };

    if (this.screen === 'splash') {
      if (gp.consumeBufferedPress(GP.A, 220) || gp.consumeBufferedPress(GP.START, 220)) {
        $('btn-start')?.click();
      }
      return;
    }

    if (this.screen === 'menu') {
      // LB / RB : changer d'onglet de la caserne
      const tabs = Array.from(document.querySelectorAll('#wz-nav .wz-nav-btn')).map((b) => b.dataset.tab);
      const curTab = Math.max(0, tabs.indexOf(this._lobbyTab || 'play'));
      const navItems = this._gpFocusList('#wz-nav .wz-nav-btn');
      const focusNavActive = () => {
        const active = navItems.find((b) => b.classList.contains('active')) || navItems[0];
        if (active) this._gpFocusEl(active);
      };
      if (gp.consumeBufferedPress(GP.RB, 200)) {
        this._showLobbyTab(tabs[(curTab + 1) % tabs.length]);
        focusNavActive();
        return;
      }
      if (gp.consumeBufferedPress(GP.LB, 200)) {
        this._showLobbyTab(tabs[(curTab + tabs.length - 1) % tabs.length]);
        focusNavActive();
        return;
      }
      if (gp.consumeBufferedPress(GP.START, 220)) {
        this.startNewMatch(true);
        return;
      }
      // Deux zones : sidebar de gauche (#wz-nav) et contenu de l'onglet actif
      // (+ bouton DÉPLOYER du pied de page). Gauche/droite passent de l'une à
      // l'autre, haut/bas naviguent dans la zone courante.
      const tabEl = document.querySelector(`#wz-tab-${this._lobbyTab || 'play'}`);
      const contentItems = tabEl ? this._gpFocusList(`#wz-tab-${this._lobbyTab || 'play'} button, #wz-tab-${this._lobbyTab || 'play'} select`) : [];
      for (const b of this._gpFocusList('#btn-play')) {
        if (!contentItems.includes(b)) contentItems.push(b);
      }
      // Toujours un focus visible quand on navigue à la manette : par défaut
      // sur l'onglet actif de la sidebar (ex. JOUER).
      if (!document.querySelector('.gp-focus') && navItems.length && gp.isRecentlyActive()) {
        focusNavActive();
      }
      const focused = document.querySelector('.gp-focus');
      const inNav = !!(focused && navItems.includes(focused));
      const inContent = !!(focused && contentItems.includes(focused));
      const focusContentFirst = () => { if (contentItems.length) this._gpFocusEl(contentItems[0]); };

      const left = gp.consumeBufferedPress(GP.DPAD_LEFT, 180);
      const right = gp.consumeBufferedPress(GP.DPAD_RIGHT, 180);
      const up = gp.consumeBufferedPress(GP.DPAD_UP, 180);
      const down = gp.consumeBufferedPress(GP.DPAD_DOWN, 180);
      let stickX = 0;
      let stickY = 0;
      if (this.gpNavCooldown <= 0 && gp.move.mag > 0.55) {
        this.gpNavCooldown = 0.22;
        if (Math.abs(gp.move.x) > Math.abs(gp.move.y)) stickX = gp.move.x > 0 ? 1 : -1;
        else stickY = gp.move.y > 0 ? 1 : -1;
      }
      const contentIdx = focused ? contentItems.indexOf(focused) : -1;
      // Sur un <select> (loadout, langue…) : gauche/droite changent la valeur
      if (inContent && focused && focused.tagName === 'SELECT' && (left || right || stickX !== 0)) {
        this._gpCycleSelect(focused, (left || stickX < 0) ? -1 : 1);
        return;
      }
      if (left || stickX < 0) {
        if (inNav) return;
        // Dans le contenu : gauche recule d'un bouton ; depuis le premier
        // bouton (ou sans focus), on repasse sur la sidebar.
        if (inContent && contentIdx > 0) {
          this._gpMoveFocus(contentItems, -1);
        } else {
          focusNavActive();
        }
        return;
      }
      if (right || stickX > 0) {
        if (inNav || !inContent) {
          focusContentFirst();
        } else {
          // Dans le contenu : droite avance d'un bouton (ex. Battle Royale → Duo)
          this._gpMoveFocus(contentItems, 1);
        }
        return;
      }
      if (up || down || stickY !== 0) {
        const dir = (down || stickY > 0) ? 1 : -1;
        const list = inNav ? navItems : contentItems;
        if (list.length) this._gpMoveFocus(list, dir);
        return;
      }
      if (gp.consumeBufferedPress(GP.A, 220)) {
        // A valide uniquement l'élément focalisé (sidebar ou contenu).
        if (focused) {
          if (!focused.disabled) {
            const wasNav = navItems.includes(focused);
            if (focused.tagName === 'SELECT') {
              this._gpCycleSelect(focused, 1);
            } else {
              focused.click();
              if (wasNav) focusNavActive();
              else if (!document.body.contains(focused)) focusContentFirst();
            }
          }
        } else if (contentItems.length) {
          this._gpFocusEl(contentItems[0]);
        }
        return;
      }
      if (gp.consumeBufferedPress(GP.B, 220)) {
        if (inNav) focusContentFirst();
        else if ((this._lobbyTab || 'play') !== 'play') {
          this._showLobbyTab('play');
          focusNavActive();
        }
      }
    } else if (this.screen === 'paused') {
      const pauseAge = performance.now() - (this._pauseOpenedAt || 0);
      if (pauseAge > 280 && (gp.consumeBufferedPress(GP.START, 220) || gp.consumeBufferedPress(GP.B, 220))) {
        this._resumePlay(true);
        return;
      }
      const items = this._gpFocusList('#pause-menu button');
      const dir = navDir();
      if (dir !== 0) this._gpMoveFocus(items, dir);
      if (gp.consumeBufferedPress(GP.A, 220)) this._gpClickFocused(items);
    } else if (this.screen === 'end') {
      if (gp.consumeBufferedPress(GP.START, 220)) {
        this.startNewMatch(true);
        return;
      }
      const items = this._gpFocusList('#match-end button');
      const dir = navDir();
      if (dir !== 0) this._gpMoveFocus(items, dir);
      if (gp.consumeBufferedPress(GP.A, 220)) {
        if (!this._gpClickFocused(items)) this.startNewMatch(true);
      } else if (gp.consumeBufferedPress(GP.B, 220)) {
        this._returnToMenu();
      }
    } else if (this.screen === 'buy') {
      if (gp.consumeBufferedPress(GP.B, 200) || gp.consumeBufferedPress(GP.Y, 200) || gp.consumeBufferedPress(GP.START, 200)) {
        this._closeBuyMenu(true);
        return;
      }
      const items = Array.from(document.querySelectorAll('#buy-menu .buy-item'));
      if (!items.length) return;
      let move = 0;
      if (gp.consumeBufferedPress(GP.DPAD_DOWN, 180) || gp.consumeBufferedPress(GP.DPAD_RIGHT, 180)) move = 1;
      else if (gp.consumeBufferedPress(GP.DPAD_UP, 180) || gp.consumeBufferedPress(GP.DPAD_LEFT, 180)) move = -1;
      else if (this.gpNavCooldown <= 0 && gp.move.mag > 0.55) {
        move = gp.move.y > 0.4 || gp.move.x > 0.4 ? 1 : -1;
        this.gpNavCooldown = 0.22;
      }
      if (move !== 0) {
        this.gpBuyIndex = (this.gpBuyIndex + move + items.length) % items.length;
        this._updateBuyFocus();
      }
      if (gp.consumeBufferedPress(GP.A, 220)) {
        const el = items[this.gpBuyIndex];
        if (el && !el.classList.contains('disabled') && !el.classList.contains('owned')) {
          el.click();
          gp.rumble(55, 0.2, 0.35);
          this._updateBuyFocus();
        }
      }
    }
  };
