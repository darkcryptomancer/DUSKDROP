// Caserne style Warzone : navigation, boutique, armurerie (aperçu 3D + stand de tir),
// opérateurs, profil, passe de combat et défis.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { $ } from '../ui/dom.js';
import {
  WEAPONS, WEAPON_IDS, ATTACHMENTS, ATTACHMENT_SLOTS, ATTACHMENTS_BY_CATEGORY,
  applyAttachmentLoadout, LOADOUT_PRIMARY_IDS, LOADOUT_PISTOL_IDS, AMMO_TYPES,
} from '../core/config.js';
import { applyI18n, getLanguage, setLanguage } from '../core/i18n.js';
import {
  RARITIES, SHOP_ITEMS, ITEM_BY_ID, CHALLENGES, PASS_TIERS,
  OPERATOR_ITEMS, WEAPON_SKINS, RETICLES, BOOSTS, MAG_UPGRADES,
  PERKS, LOADOUT_SLOT_COUNT, weaponUnlockLevel,
} from '../core/profile.js';

// Markup de la caserne injecté au chargement (index.html reste minimal).
const MAIN_MENU_MARKUP = `
  <!-- Menu principal / caserne (style Warzone) -->
  <div id="main-menu" class="overlay hidden">
    <div class="wz-shell">
      <header class="wz-topbar">
        <div class="wz-brand">
          <span class="wz-brand-main">STRIKE ARENA</span>
          <span class="wz-brand-sub">SABLE II</span>
        </div>
        <div class="wz-playerchip">
          <div id="wz-avatar" class="wz-avatar">OP</div>
          <div class="wz-playerinfo">
            <div id="wz-playername" class="wz-playername">Opérateur</div>
            <div class="wz-levelrow">
              <span id="wz-level" class="wz-level">NIV. 1</span>
              <div class="wz-xpbar"><div id="wz-xpfill" class="wz-xpfill"></div></div>
            </div>
          </div>
        </div>
        <div class="wz-wallet">
          <span class="wz-coin"></span>
          <span id="wz-coins" class="wz-coins">1 500</span>
        </div>
      </header>

      <div class="wz-body">
        <nav id="wz-nav" class="wz-nav">
          <button class="wz-nav-btn active" data-tab="play"><span class="wz-nav-ico">▶</span><span>JOUER</span></button>
          <button class="wz-nav-btn" data-tab="loadout"><span class="wz-nav-ico">▤</span><span>LOADOUT</span></button>
          <button class="wz-nav-btn" data-tab="shop"><span class="wz-nav-ico">◈</span><span>BOUTIQUE</span></button>
          <button class="wz-nav-btn" data-tab="armory"><span class="wz-nav-ico">⌖</span><span>COLLECTION</span></button>
          <button class="wz-nav-btn" data-tab="operators"><span class="wz-nav-ico">☗</span><span>OPÉRATEURS</span></button>
          <button class="wz-nav-btn" data-tab="profile"><span class="wz-nav-ico">▣</span><span>PROFIL</span></button>
          <button class="wz-nav-btn" data-tab="pass"><span class="wz-nav-ico">✦</span><span>PASSE DE COMBAT</span></button>
          <button class="wz-nav-btn" data-tab="challenges"><span class="wz-nav-ico">⚑</span><span>DÉFIS</span></button>
          <button class="wz-nav-btn" data-tab="settings"><span class="wz-nav-ico">⚙</span><span>PARAMÈTRES</span></button>
        </nav>

        <main class="wz-content">
          <!-- JOUER -->
          <section id="wz-tab-play" class="wz-tab">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">DÉPLOIEMENT</span>
              <h2 class="wz-tab-title">CHOISISSEZ VOTRE OPÉRATION</h2>
            </div>
            <div class="wz-play-grid">
              <div class="wz-panel">
                <div class="wz-panel-label">MODE DE JEU</div>
                <div class="seg-group wz-seg" id="mode-group">
                  <button class="seg-btn active" data-mode="br">Battle Royale (FFA)</button>
                  <button class="seg-btn" data-mode="duo">Battle Royale Duo</button>
                  <button class="seg-btn" data-mode="dm">Match à mort 4v4</button>
                  <button class="seg-btn" data-mode="ctf">Capture de drapeau 4v4</button>
                  <button class="seg-btn" data-mode="tac">Antiterroriste 4v4</button>
                </div>
                <p id="mode-desc" class="wz-muted"></p>
              </div>
              <div class="wz-panel">
                <div class="wz-panel-label">NIVEAU DES BOTS</div>
                <div class="seg-group wz-seg" id="diff-group">
                  <button class="seg-btn active" data-diff="easy">Recrue</button>
                  <button class="seg-btn" data-diff="normal">Vétéran</button>
                  <button class="seg-btn" data-diff="hard">Élite</button>
                </div>
                <div id="gp-status-badge" class="gp-status-badge">🎮 Aucune manette détectée (appuyez sur un bouton)</div>
              </div>
            </div>
            <div class="wz-panel">
              <div class="wz-panel-label">CARTE</div>
              <div class="seg-group wz-seg" id="map-group">
                <button class="seg-btn active" data-map="sable">Sable II</button>
                <button class="seg-btn" data-map="neige">Alpes de Givre</button>
                <button class="seg-btn" data-map="metropole">Métropole</button>
                <button class="seg-btn" data-map="atoll">Atoll Perdu</button>
              </div>
              <p id="map-desc" class="wz-muted"></p>
            </div>
            <div class="wz-panel" id="wz-loadout-panel">
              <div class="wz-panel-label">LOADOUT (CRÉDITS GAGNÉS EN JOUANT)</div>
              <div id="wz-loadout" class="wz-loadout"></div>
            </div>
            <div class="wz-panel wz-briefing">
              <div class="wz-panel-label">BRIEFING</div>
              <p class="wz-muted">Les crédits gagnés en jouant servent au loadout, à la boutique (skins, réticules, boosts, chargeurs), aux opérateurs et au passe de combat (profil sauvegardé localement).</p>
            </div>
          </section>

          <!-- BOUTIQUE -->
          <section id="wz-tab-shop" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">BOUTIQUE</span>
              <h2 class="wz-tab-title">ÉQUIPEZ-VOUS</h2>
            </div>
            <div id="wz-shop-filters" class="wz-filters"></div>
            <div id="wz-shop-grid" class="wz-card-grid"></div>
          </section>

          <!-- LOADOUT (façon Warzone : 5 slots, armes + équipement + perk) -->
          <section id="wz-tab-loadout" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">LOADOUT</span>
              <h2 class="wz-tab-title">VOS ÉQUIPEMENTS DE DÉPLOIEMENT</h2>
            </div>
            <div id="wz-loadout-tab" class="wz-loadout-tab"></div>
          </section>

          <!-- COLLECTION (armes à pimper : accessoires + camouflages par XP) -->
          <section id="wz-tab-armory" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">COLLECTION</span>
              <h2 class="wz-tab-title">ARSENAL &amp; PERSONNALISATION</h2>
            </div>
            <div class="wz-armory">
              <div id="wz-armory-list" class="wz-armory-list"></div>
              <div id="wz-armory-detail" class="wz-armory-detail"></div>
            </div>
          </section>

          <!-- OPÉRATEURS -->
          <section id="wz-tab-operators" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">OPÉRATEURS</span>
              <h2 class="wz-tab-title">PERSONNALISATION</h2>
            </div>
            <div id="wz-operator-filters" class="wz-filters"></div>
            <div id="wz-operators" class="wz-card-grid wz-op-grid"></div>
          </section>

          <!-- PROFIL -->
          <section id="wz-tab-profile" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">PROFIL</span>
              <h2 class="wz-tab-title">VOTRE CARRIÈRE</h2>
            </div>
            <div id="wz-profile" class="wz-profile"></div>
          </section>

          <!-- PASSE DE COMBAT -->
          <section id="wz-tab-pass" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">PASSE DE COMBAT</span>
              <h2 class="wz-tab-title">SAISON 01 — SABLE</h2>
            </div>
            <div id="wz-pass" class="wz-pass-track"></div>
          </section>

          <!-- DÉFIS -->
          <section id="wz-tab-challenges" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">DÉFIS</span>
              <h2 class="wz-tab-title">OBJECTIFS</h2>
            </div>
            <div id="wz-challenges" class="wz-challenge-list"></div>
          </section>

          <!-- PARAMÈTRES -->
          <section id="wz-tab-settings" class="wz-tab hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">PARAMÈTRES</span>
              <h2 class="wz-tab-title">RÉGLAGES</h2>
            </div>
            <div class="wz-play-grid">
              <div class="wz-panel">
                <div class="wz-panel-label">LANGUE</div>
                <div class="seg-group wz-seg" id="lang-group">
                  <button class="seg-btn" data-lang="en">English</button>
                  <button class="seg-btn" data-lang="fr">Français</button>
                </div>
              </div>
              <div class="wz-panel">
                <div class="wz-panel-label">AUDIO</div>
                <div class="audio-controls">
                  <label class="vol-row"><span>SFX</span><input id="sfx-volume" type="range" min="0" max="1" step="0.05" value="0.75" /></label>
                  <label class="vol-row"><span>Musique</span><input id="music-volume" type="range" min="0" max="1" step="0.05" value="0.32" /></label>
                </div>
              </div>
              <div class="wz-panel">
                <div class="wz-panel-label">MANETTE &amp; VOIX</div>
                <div class="audio-controls">
                  <label class="vol-row"><span>Sensi. manette</span><input id="gp-sens" type="range" min="0.5" max="4.5" step="0.1" value="2.2" /></label>
                  <label class="vol-row check-row"><span>Aide à la visée (manette)</span><input id="gp-aim-assist" type="checkbox" checked /></label>
                  <label class="vol-row check-row"><span>Annonceur vocal</span><input id="voice-enabled" type="checkbox" checked /></label>
                </div>
              </div>
            </div>
            <div class="wz-panel wz-briefing">
              <div class="wz-panel-label">À PROPOS</div>
              <button id="btn-credits" class="btn-secondary">Crédits &amp; assets libres de droit</button>
              <p class="wz-muted">Profil, crédits et achats sont sauvegardés dans votre navigateur (localStorage).</p>
            </div>
          </section>
        </main>
      </div>

      <footer class="wz-footer">
        <div class="controls-strip wz-controls">
          <span><b>ZQSD / Stick G</b> Déplacement</span>
          <span><b>Shift / L3</b> Sprint</span>
          <span><b>Souris / Stick D</b> Visée</span>
          <span><b>RT / Clic G</b> Tir</span>
          <span><b>LT / Clic D</b> Viser</span>
          <span><b>V</b> Plaque d'armure</span>
          <span><b>X / R,E</b> Recharger &amp; C4</span>
          <span><b>M / R3</b> Carte</span>
        </div>
        <div class="wz-deploy-wrap">
          <span class="wz-deploy-hint">🎮 Manette : Start pour déployer</span>
          <button id="btn-play" class="wz-deploy">DÉPLOYER</button>
        </div>
      </footer>

      <!-- Stand de tir (armurerie) -->
      <div id="wz-range-overlay" class="wz-range-overlay hidden">
        <div class="wz-range-head">
          <div id="wz-range-title" class="wz-range-title">STAND DE TIR</div>
          <div class="wz-range-stats">
            <span>TEMPS <b id="wz-range-time">30</b></span>
            <span>SCORE <b id="wz-range-score">0</b></span>
            <span>MUNITIONS <b id="wz-range-ammo">30</b></span>
          </div>
        </div>
        <canvas id="wz-range-canvas" width="920" height="460"></canvas>
        <div class="wz-range-foot">
          <span id="wz-range-hint" class="wz-muted">Clic gauche : tirer • R : recharger • Échap : quitter</span>
          <button id="wz-range-close" class="wz-mini-btn ghost">QUITTER</button>
        </div>
      </div>
    </div>
  </div>
`;
document.body.insertAdjacentHTML('beforeend', MAIN_MENU_MARKUP);

const ARMORY_IDS = [...WEAPON_IDS, 'knife'];
const fmtCoins = (n) => Math.round(n).toLocaleString('fr-FR');
const barPct = (v, max) => `${Math.max(5, Math.min(100, (v / max) * 100))}%`;
const TYPE_LABEL = {
  finish: 'FINITION D’ARME', card: 'CARTE DE VISITE', operator: 'OPÉRATEUR',
  skin: 'SKIN D’ARME', reticle: 'RÉTICULE', boost: 'BOOST', mag: 'CHARGEUR AMÉLIORÉ',
};
const TYPE_GLYPH = { finish: '⌖', card: '▤', operator: '☗', skin: '✦', reticle: '◎', boost: '⚡', mag: '▥' };

StrikeArenaGame.prototype._initLobby = function () {
  this._lobbyTab = 'play';
  this._shopFilter = 'all';
  this._armorySelected = 'ak47';
  this._operatorFilter = 'all';
  this.mapId = this.mapId || 'sable';
  this._updateMapDesc();

  for (const btn of document.querySelectorAll('#wz-nav .wz-nav-btn')) {
    btn.addEventListener('click', () => this._showLobbyTab(btn.dataset.tab));
  }
  for (const btn of document.querySelectorAll('#map-group .seg-btn')) {
    btn.addEventListener('click', () => this._selectMap(btn.dataset.map));
  }
  $('wz-range-close')?.addEventListener('click', () => this._closeRange());
  this._bindLanguageUI();
  this._showLobbyTab('play');
  this._refreshLobbyHeader();
};

StrikeArenaGame.prototype._selectMap = function (mapId) {
  const valid = ['sable', 'neige', 'metropole', 'atoll'];
  this.mapId = valid.includes(mapId) ? mapId : 'sable';
  for (const b of document.querySelectorAll('#map-group .seg-btn')) {
    b.classList.toggle('active', b.dataset.map === this.mapId);
  }
  this._updateMapDesc();
  const wantArena = !this._isBRMode();
  if (this.map && (this.map.mapId !== this.mapId || !!this.map.arena !== wantArena)) {
    this._setMap(this.mapId);
  }
};

StrikeArenaGame.prototype._updateMapDesc = function () {
  const desc = $('map-desc');
  if (!desc) return;
  const arena = !this._isBRMode();
  const fullTexts = {
    sable: 'Sable II — ville côtière, plage, aéroport et collines.',
    neige: 'Alpes de Givre — station de montagne enneigée, lacs gelés et refuges.',
    metropole: 'Métropole — centre urbain dense, tours et quartiers d’affaires.',
    atoll: 'Atoll Perdu — île tropicale, lagons, pontons et villages.',
  };
  const arenaTexts = {
    sable: 'Sable II — arène 4v4 compacte : ruelles serrées, souk et atelier, aucune grande place.',
    neige: 'Alpes de Givre — arène 4v4 compacte : ruelles enneigées entre refuges et chalets serrés.',
    metropole: 'Métropole — arène 4v4 compacte : canyons urbains et ruelles très étroites.',
    atoll: 'Atoll Perdu — arène 4v4 compacte : village tropical aux ruelles serrées.',
  };
  const key = this.mapId || 'sable';
  desc.textContent = (arena ? arenaTexts : fullTexts)[key] || (arena ? arenaTexts.sable : fullTexts.sable);
};

// Sélecteur de langue (Paramètres + menu pause)
StrikeArenaGame.prototype._bindLanguageUI = function () {
  const sync = () => {
    for (const b of document.querySelectorAll('[data-lang]')) {
      b.classList.toggle('active', b.dataset.lang === getLanguage());
    }
    const sel = document.getElementById('pause-lang');
    if (sel) sel.value = getLanguage();
  };
  const change = (lang) => {
    setLanguage(lang);
    this.profile.data.language = getLanguage();
    this.profile.save();
    applyI18n();
    this.map?.refreshSigns?.();
    sync();
    if (this.screen === 'menu') this._showLobbyTab(this._lobbyTab || 'play');
  };
  for (const b of document.querySelectorAll('[data-lang]')) {
    b.addEventListener('click', () => change(b.dataset.lang));
  }
  document.getElementById('pause-lang')?.addEventListener('change', (e) => change(e.target.value));
  sync();
};

StrikeArenaGame.prototype._refreshLobbyHeader = function () {
  const prof = this.profile;
  if (!prof) return;
  $('wz-coins').textContent = fmtCoins(prof.coins);
  $('wz-level').textContent = `NIV. ${prof.level}`;
  $('wz-xpfill').style.width = `${Math.round(prof.levelProgress().ratio * 100)}%`;
  $('wz-playername').textContent = prof.data.name;
  // Avatar : portrait de l'opérateur équipé (ou initiales en secours)
  const av = $('wz-avatar');
  if (av) {
    const opId = prof.equippedOf?.('operator');
    const op = opId ? ITEM_BY_ID.get(opId) : null;
    const art = op ? this._getItemArt(op) : null;
    if (art) {
      av.style.backgroundImage = `url(${art})`;
      av.style.backgroundSize = 'cover';
      av.style.backgroundPosition = 'center 20%';
      av.textContent = '';
    } else {
      av.style.backgroundImage = '';
      av.textContent = prof.data.name.slice(0, 2).toUpperCase();
    }
  }
};

StrikeArenaGame.prototype._showLobbyTab = function (tab) {
  this._lobbyTab = tab;
  for (const b of document.querySelectorAll('#wz-nav .wz-nav-btn')) {
    b.classList.toggle('active', b.dataset.tab === tab);
  }
  for (const s of document.querySelectorAll('.wz-tab')) {
    s.classList.toggle('hidden', s.id !== `wz-tab-${tab}`);
  }
  if (tab === 'play') this._renderPlayTab();
  else if (tab === 'loadout') this._renderLoadoutTab();
  else if (tab === 'shop') this._renderShop();
  else if (tab === 'armory') this._renderArmory();
  else if (tab === 'operators') this._renderOperators();
  else if (tab === 'profile') this._renderProfile();
  else if (tab === 'pass') this._renderPass();
  else if (tab === 'challenges') this._renderChallenges();
  this._refreshLobbyHeader();
  applyI18n();
};

// Onglet Jouer : résumé du loadout actif (édition dans l'onglet LOADOUT)
StrikeArenaGame.prototype._renderPlayTab = function () {
  const prof = this.profile;
  const el = $('wz-loadout');
  if (!el || !prof) return;
  const lo = prof.getActiveLoadout();
  const pW = lo.primary ? WEAPONS[lo.primary] : null;
  const sW = lo.secondary ? WEAPONS[lo.secondary] : null;
  const perk = PERKS.find((p) => p.id === lo.perk);
  const eqLabel = [lo.lethal === 'he' ? 'HE' : lo.lethal === 'mine' ? 'Mine' : null, lo.tactical === 'flash' ? 'Flash' : null]
    .filter(Boolean).join(' + ') || 'Aucun';
  el.innerHTML = `
    <div class="wz-loadout-summary">
      <div class="wz-loadout-sum-item"><span>PRINCIPALE</span><b>${pW ? pW.name : 'Aucune'}</b></div>
      <div class="wz-loadout-sum-item"><span>SECONDAIRE</span><b>${sW ? sW.name : 'Aucune'}</b></div>
      <div class="wz-loadout-sum-item"><span>ÉQUIPEMENT</span><b>${eqLabel} • ${lo.plates || 0} plaque(s)</b></div>
      <div class="wz-loadout-sum-item"><span>PERK</span><b>${perk?.name || 'Aucun'}</b></div>
    </div>
    <div class="wz-loadout-actions">
      <button id="wz-open-loadout" class="wz-mini-btn">MODIFIER LE LOADOUT</button>
      <button id="wz-open-collection" class="wz-mini-btn ghost">OUVRIR LA COLLECTION</button>
    </div>`;
  $('wz-open-loadout')?.addEventListener('click', () => this._showLobbyTab('loadout'));
  $('wz-open-collection')?.addEventListener('click', () => this._showLobbyTab('armory'));
};

// Onglet LOADOUT : 5 slots façon Warzone (armes + équipement + perk)
StrikeArenaGame.prototype._renderLoadoutTab = function () {
  const prof = this.profile;
  const root = $('wz-loadout-tab');
  if (!root || !prof) return;
  // Mémorise le focus manette pour le restaurer après reconstruction du DOM
  const prevFocus = document.querySelector('.gp-focus');
  const prevSel = prevFocus
    ? (prevFocus.id ? `#${prevFocus.id}`
      : prevFocus.dataset.slot != null ? `.wz-loadout-slot[data-slot="${prevFocus.dataset.slot}"]`
      : null)
    : null;
  const active = prof.data.activeLoadout || 0;
  const lo = prof.getActiveLoadout();
  const weaponOptions = (role, selected) => {
    const list = Object.values(WEAPONS).filter((w) => w.slot === (role === 'primary' ? 1 : 2) && prof.weaponUnlocked(w.id));
    return `<option value="">Aucune</option>` + list.map((w) =>
      `<option value="${w.id}"${selected === w.id ? ' selected' : ''}>${w.name}${w.id === selected ? '' : ''}</option>`
    ).join('');
  };
  const slotBtns = Array.from({ length: LOADOUT_SLOT_COUNT }, (_, i) => {
    const l = prof.getLoadout(i);
    const p = l.primary ? WEAPONS[l.primary]?.name : '—';
    return `<button class="wz-loadout-slot${i === active ? ' active' : ''}" data-slot="${i}">
      <span class="wz-loadout-slot-num">${i + 1}</span>
      <span class="wz-loadout-slot-name">${l.name || `Loadout ${i + 1}`}</span>
      <span class="wz-loadout-slot-sub">${p || '—'}</span>
    </button>`;
  }).join('');
  const perkOpts = PERKS.filter((p) => prof.perkUnlocked(p.id)).map((p) =>
    `<option value="${p.id}"${lo.perk === p.id ? ' selected' : ''}>${p.name}</option>`
  ).join('');
  root.innerHTML = `
    <div class="wz-loadout-slots">${slotBtns}</div>
    <div class="wz-loadout-editor">
      <div class="wz-loadout-editor-head">
        <div>
          <div class="wz-panel-label">SLOT ${active + 1} — ${lo.name || `Loadout ${active + 1}`}</div>
          <p class="wz-muted">Ce loadout est appelé via les boutiques en partie (largage de loadout).</p>
          <p class="wz-muted wz-gp-hint">🎮 D-pad : naviguer • A : modifier une liste • X : valeur précédente</p>
        </div>
        <button id="wz-loadout-collection" class="wz-mini-btn ghost">PIMPER LES ARMES (COLLECTION)</button>
      </div>
      <div class="wz-loadout-grid">
        <label>Arme principale
          <select id="wz-lo-primary" class="wz-select">${weaponOptions('primary', lo.primary)}</select>
        </label>
        <label>Arme secondaire
          <select id="wz-lo-secondary" class="wz-select">${weaponOptions('secondary', lo.secondary)}</select>
        </label>
        <label>Équipement létal
          <select id="wz-lo-lethal" class="wz-select">
            <option value=""${!lo.lethal ? ' selected' : ''}>Aucun</option>
            <option value="he"${lo.lethal === 'he' ? ' selected' : ''}>Grenade HE</option>
            <option value="mine"${lo.lethal === 'mine' ? ' selected' : ''}>Mine de proximité</option>
          </select>
        </label>
        <label>Équipement tactique
          <select id="wz-lo-tactical" class="wz-select">
            <option value=""${!lo.tactical ? ' selected' : ''}>Aucun</option>
            <option value="flash"${lo.tactical === 'flash' ? ' selected' : ''}>Flashbang</option>
          </select>
        </label>
        <label>Plaques d'armure
          <select id="wz-lo-plates" class="wz-select">
            ${[0, 1, 2, 3].map((n) => `<option value="${n}"${(lo.plates || 0) === n ? ' selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <label>Perk
          <select id="wz-lo-perk" class="wz-select">${perkOpts}</select>
        </label>
      </div>
      <div class="wz-loadout-preview">
        ${lo.primary ? `<span>Principale : <b>${WEAPONS[lo.primary]?.name || lo.primary}</b> — ${prof.weaponLevel(lo.primary) >= 1 ? `Niv. ${prof.weaponLevel(lo.primary)}` : ''}</span>` : ''}
        ${lo.secondary ? `<span>Secondaire : <b>${WEAPONS[lo.secondary]?.name || lo.secondary}</b></span>` : ''}
      </div>
    </div>`;
  for (const b of root.querySelectorAll('.wz-loadout-slot')) {
    b.addEventListener('click', () => {
      prof.setActiveLoadout(parseInt(b.dataset.slot, 10));
      this._renderLoadoutTab();
      this._refreshLobbyHeader();
    });
  }
  $('wz-loadout-collection')?.addEventListener('click', () => this._showLobbyTab('armory'));
  $('wz-lo-primary')?.addEventListener('change', (e) => {
    prof.setLoadoutWeapon(active, 'primary', e.target.value || null);
    this._renderLoadoutTab();
  });
  $('wz-lo-secondary')?.addEventListener('change', (e) => {
    prof.setLoadoutWeapon(active, 'secondary', e.target.value || null);
    this._renderLoadoutTab();
  });
  $('wz-lo-lethal')?.addEventListener('change', (e) => {
    prof.updateLoadout(active, { lethal: e.target.value || null });
    this._renderLoadoutTab();
  });
  $('wz-lo-tactical')?.addEventListener('change', (e) => {
    prof.updateLoadout(active, { tactical: e.target.value || null });
    this._renderLoadoutTab();
  });
  $('wz-lo-plates')?.addEventListener('change', (e) => {
    prof.updateLoadout(active, { plates: parseInt(e.target.value, 10) || 0 });
    this._renderLoadoutTab();
  });
  $('wz-lo-perk')?.addEventListener('change', (e) => {
    prof.updateLoadout(active, { perk: e.target.value });
    this._renderLoadoutTab();
  });
  if (prevSel) {
    const el = root.querySelector(prevSel);
    if (el) this._gpFocusEl(el);
  }
};

// ---------------------------------------------------------------------------
// Boutique
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._renderShop = function () {
  const filters = $('wz-shop-filters');
  const cats = [
    ['all', 'TOUT'], ['reticle', 'RÉTICULES'], ['boost', 'BOOSTS'],
    ['mag', 'CHARGEURS'], ['operator', 'OPÉRATEURS'], ['card', 'CARTES'], ['owned', 'POSSÉDÉS'],
  ];
  filters.innerHTML = cats
    .map(([id, label]) => `<button class="wz-filter${this._shopFilter === id ? ' active' : ''}" data-filter="${id}">${label}</button>`)
    .join('');
  for (const b of filters.querySelectorAll('.wz-filter')) {
    b.addEventListener('click', () => { this._shopFilter = b.dataset.filter; this._renderShop(); });
  }

  let list = SHOP_ITEMS;
  if (this._shopFilter === 'owned') list = list.filter((it) => this.profile.owns(it.id));
  else if (this._shopFilter !== 'all') list = list.filter((it) => it.type === this._shopFilter);

  const grid = $('wz-shop-grid');
  grid.innerHTML = '';
  for (const item of list) grid.appendChild(this._makeItemCard(item));
};

StrikeArenaGame.prototype._equippedSlotFor = function (item) {
  const eq = this.profile.data.equipped;
  const slot = item.type === 'finish' ? 'finish'
    : item.type === 'card' ? 'card'
    : item.type === 'skin' ? 'skin'
    : item.type === 'reticle' ? 'reticle'
    : item.type === 'mag' ? 'mag'
    : 'operator';
  return eq[slot] === item.id;
};

// ---------------------------------------------------------------------------
// Vignettes dessinées (canvas 2D) : portrait d'opérateur, arme teintée, carte
// ---------------------------------------------------------------------------

const SKIN_HEXES = ['#f2c9a0', '#e0ac69', '#c68642', '#9c6b3f', '#6f4a2f', '#f5d5b8'];

StrikeArenaGame.prototype._operatorPalette = function (variant) {
  const idx = OPERATOR_ITEMS.findIndex((o) => o.variant === variant);
  const pal = { skin: SKIN_HEXES[idx >= 0 ? idx % SKIN_HEXES.length : 0], hair: '#221a16', cloth: '#41524a', hat: '#c3d94e' };
  const model = this.models?.[variant];
  model?.traverse((o) => {
    if (!o.isMesh || !o.material?.color) return;
    const hex = '#' + o.material.color.clone().convertLinearToSRGB().getHexString();
    const n = o.material.name;
    if (n === 'Hair' || n === 'Black_Head') pal.hair = hex;
    else if (['Shirt', 'Main', 'Clothes', 'Top', 'Jacket', 'Vest', 'Pants', 'Armor', 'DarkClothes'].includes(n)) pal.cloth = hex;
    else if (n === 'Hat' || n === 'Helmet' || n === 'Band' || n === 'Moustache') pal.hat = hex;
  });
  return pal;
};

StrikeArenaGame.prototype._getItemArt = function (item) {
  this._itemArtCache = this._itemArtCache || new Map();
  if (this._itemArtCache.has(item.id)) return this._itemArtCache.get(item.id);
  // Vraies maquettes 3D quand c'est possible, sinon dessin 2D de secours
  let url = null;
  if (item.type === 'operator') url = this._renderCharacterThumb(item.variant);
  else if (item.type === 'finish' || item.type === 'skin') url = this._renderWeaponThumb('ak47', item.color);
  if (!url) url = this._drawFallbackArt(item);
  this._itemArtCache.set(item.id, url);
  return url;
};

StrikeArenaGame.prototype._drawFallbackArt = function (item) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  if (item.type === 'operator') this._drawOperatorArt(ctx, item);
  else if (item.type === 'finish' || item.type === 'skin') this._drawFinishArt(ctx, item);
  else if (item.type === 'reticle') this._drawReticleArt(ctx, item);
  else if (item.type === 'boost') this._drawBoostArt(ctx, item);
  else if (item.type === 'mag') this._drawMagArt(ctx, item);
  else this._drawCardArt(ctx, item);
  return canvas.toDataURL('image/png');
};

StrikeArenaGame.prototype._drawReticleArt = function (ctx, item) {
  ctx.fillStyle = '#10161a';
  ctx.fillRect(0, 0, 320, 180);
  const g = ctx.createRadialGradient(160, 90, 4, 160, 90, 120);
  g.addColorStop(0, 'rgba(195,217,78,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 320, 180);
  ctx.strokeStyle = '#e8ffb0';
  ctx.fillStyle = '#e8ffb0';
  ctx.lineWidth = 3;
  const cx = 160, cy = 90;
  const style = item.style || 'default';
  if (style === 'dot') {
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'circle') {
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'chevron') {
    ctx.beginPath(); ctx.moveTo(cx - 26, cy + 14); ctx.lineTo(cx, cy - 20); ctx.lineTo(cx + 26, cy + 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 4, 3, 0, Math.PI * 2); ctx.fill();
  } else if (style === 'holo') {
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.lineTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
      ctx.stroke();
    }
  } else if (style === 'cross') {
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 10, cy);
    ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 34, cy);
    ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy - 10);
    ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy + 34);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 8, cy);
    ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 26, cy);
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy - 8);
    ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy + 26);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
  }
};

StrikeArenaGame.prototype._drawBoostArt = function (ctx, item) {
  const bg = ctx.createLinearGradient(0, 0, 320, 180);
  bg.addColorStop(0, item.boost === 'xp2' ? '#1d2a3a' : '#2a1d2e');
  bg.addColorStop(1, '#0a0d0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 180);
  ctx.fillStyle = item.boost === 'xp2' ? '#ffd75e' : '#ff7a8a';
  ctx.font = '900 64px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.boost === 'xp2' ? '2X XP' : '♥ +1', 160, 86);
  ctx.font = 'bold 16px Segoe UI, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(item.boost === 'xp2' ? 'BOOST D’EXPÉRIENCE' : 'SECONDE VIE', 160, 142);
};

StrikeArenaGame.prototype._drawMagArt = function (ctx, item) {
  ctx.fillStyle = '#141a16';
  ctx.fillRect(0, 0, 320, 180);
  ctx.fillStyle = '#c3d94e';
  ctx.fillRect(120, 34, 80, 112);
  ctx.fillStyle = '#2a3320';
  for (let i = 0; i < 5; i++) ctx.fillRect(130, 46 + i * 18, 60, 8);
  ctx.fillStyle = '#ffd75e';
  ctx.font = '900 30px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`+${item.level === 2 ? 60 : 30}%`, 160, 168);
};

// ---------------------------------------------------------------------------
// Rendu hors écran des maquettes 3D (vignettes de la caserne)
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._getThumbContext = function () {
  if (this._thumbCtx !== undefined) return this._thumbCtx;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(canvas.width, canvas.height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x40453f, 1.7));
    const key = new THREE.DirectionalLight(0xfff2d8, 2.0);
    key.position.set(1.6, 2.4, 1.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fb8ff, 1.3);
    rim.position.set(-1.8, 0.8, -1.4);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(30, canvas.width / canvas.height, 0.01, 40);
    this._thumbCtx = { renderer, scene, camera, canvas };
  } catch (err) {
    console.warn('Vignettes 3D indisponibles :', err);
    this._thumbCtx = null;
  }
  return this._thumbCtx;
};

StrikeArenaGame.prototype._renderModelThumb = function (object, opts = {}) {
  const ctx = this._getThumbContext();
  if (!ctx || !object) return null;
  const { renderer, scene, camera, canvas } = ctx;

  const holder = new THREE.Group();
  holder.add(object);
  holder.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(holder);
  if (box.isEmpty()) return null;
  const center = box.getCenter(new THREE.Vector3());
  const rawSize = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
  object.position.sub(center);
  holder.scale.setScalar(1 / maxDim);
  holder.rotation.y = opts.rotY ?? 0.55;
  if (opts.tilt) holder.rotation.x = opts.tilt;
  scene.add(holder);
  holder.updateMatrixWorld(true);

  // Cadre l'objet une fois orienté, en tenant compte des deux axes de l'image
  box = new THREE.Box3().setFromObject(holder);
  const size = box.getSize(new THREE.Vector3());
  const halfTan = Math.tan((30 * Math.PI / 180) / 2);
  const aspect = canvas.width / canvas.height;
  const depth = Math.max(size.x / (2 * halfTan * aspect), size.y / (2 * halfTan)) * 1.12;
  camera.position.set(0, 0.02, Math.max(0.6, depth));
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  scene.remove(holder);
  return url;
};

StrikeArenaGame.prototype._getCharacterClips = function () {
  if (this._charClipsCache) return this._charClipsCache;
  const entries = Object.entries(this.modelAnimations || {});
  // Les variantes du pack de personnages partagent leur propre squelette :
  // privilégier leurs clips plutôt que ceux des ennemis (os de doigts différents).
  const charEntry = entries.find(([key, clips]) => key.startsWith('char_') && clips && clips.length);
  this._charClipsCache = (charEntry ? charEntry[1] : entries.find(([, clips]) => clips && clips.length)?.[1]) || [];
  return this._charClipsCache;
};

// Retire d'un clip les pistes dont le nœud cible n'existe pas dans le modèle cloné
// (évite les avertissements THREE.PropertyBinding "No target node found for track").
function filterClipForRoot(clip, root) {
  if (!clip?.tracks?.length) return null;
  const names = new Set();
  root.traverse((o) => {
    if (!o.name) return;
    names.add(o.name);
    names.add(THREE.PropertyBinding.sanitizeNodeName(o.name));
  });
  const tracks = clip.tracks.filter((track) => {
    try {
      const nodeName = THREE.PropertyBinding.parseTrackName(track.name).nodeName;
      if (!nodeName) return false;
      if (names.has(nodeName) || names.has(THREE.PropertyBinding.sanitizeNodeName(nodeName))) return true;
      if (nodeName.includes('/')) {
        let node = root;
        for (const part of nodeName.split('/')) {
          node = node?.getObjectByName(part);
          if (!node) return false;
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });
  if (!tracks.length) return null;
  if (tracks.length === clip.tracks.length) return clip;
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

StrikeArenaGame.prototype._renderCharacterThumb = function (variant) {
  const src = this.models?.[variant];
  if (!src) return null;
  try {
    const clone = cloneSkinned(src);
    // Pose d'attente pour un rendu vivant
    const clips = this._getCharacterClips();
    const idleSrc = clips.find((c) => c.name === 'Idle');
    const idle = idleSrc ? filterClipForRoot(idleSrc, clone) : null;
    let mixer = null;
    if (idle) {
      mixer = new THREE.AnimationMixer(clone);
      mixer.clipAction(idle).play();
      mixer.setTime(0.4);
    }
    clone.updateMatrixWorld(true);
    const url = this._renderModelThumb(clone, { rotY: 0.45 });
    mixer?.uncacheRoot(clone);
    return url;
  } catch (err) {
    return null;
  }
};

StrikeArenaGame.prototype._renderFinishThumb = function (item) {
  return this._renderWeaponThumb('ak47', item.color);
};

StrikeArenaGame.prototype._renderWeaponThumb = function (weaponId, colorHex = null) {
  const src = this.viewModel?.models?.[weaponId];
  if (!src) return null;
  try {
    const clone = src.clone(true);
    // Retire les bras / mains simulés : la boutique et l'armurerie ne doivent
    // afficher que l'arme (et le cadrage ne doit pas être décalé par les bras).
    const handParts = [];
    clone.traverse((o) => { if (o.userData?.handPart) handParts.push(o); });
    for (const o of handParts) o.parent?.remove(o);
    const color = colorHex != null ? new THREE.Color(colorHex) : null;
    clone.traverse((o) => {
      o.visible = true;
      if (!o.isMesh || !o.material) return;
      o.material = o.material.clone();
      if (color) {
        o.material.color.lerp(color, 0.6);
        if (o.material.emissive) {
          o.material.emissive.copy(color);
          o.material.emissiveIntensity = 0.3;
        }
      }
    });
    return this._renderModelThumb(clone, { rotY: Math.PI / 2 + 0.35 });
  } catch (err) {
    return null;
  }
};

StrikeArenaGame.prototype._drawOperatorArt = function (ctx, item) {
  const pal = this._operatorPalette(item.variant);
  // Fond
  const bg = ctx.createRadialGradient(160, 70, 8, 160, 90, 210);
  bg.addColorStop(0, 'rgba(195,217,78,0.16)');
  bg.addColorStop(0.45, 'rgba(30,38,34,0.9)');
  bg.addColorStop(1, '#0a0d0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 180);
  // Halo
  ctx.fillStyle = 'rgba(195,217,78,0.06)';
  ctx.beginPath();
  ctx.arc(160, 96, 92, 0, Math.PI * 2);
  ctx.fill();
  // Épaules
  ctx.fillStyle = pal.cloth;
  ctx.beginPath();
  ctx.moveTo(48, 180);
  ctx.quadraticCurveTo(160, 92, 272, 180);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.moveTo(48, 180);
  ctx.quadraticCurveTo(160, 92, 272, 180);
  ctx.lineTo(272, 180);
  ctx.quadraticCurveTo(160, 120, 48, 180);
  ctx.closePath();
  ctx.fill();
  // Cou
  ctx.fillStyle = pal.skin;
  ctx.fillRect(144, 96, 32, 30);
  // Tête
  ctx.beginPath();
  ctx.ellipse(160, 74, 40, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  // Oreilles
  ctx.beginPath();
  ctx.ellipse(120, 76, 7, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(200, 76, 7, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cheveux / chapeau
  ctx.fillStyle = pal.hat !== '#c3d94e' ? pal.hat : pal.hair;
  ctx.beginPath();
  ctx.ellipse(160, 46, 44, 28, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(116, 40, 88, 10);
  // Yeux
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.ellipse(144, 74, 6, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(176, 74, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Bouche
  ctx.fillStyle = 'rgba(20,20,20,0.85)';
  ctx.fillRect(148, 98, 24, 4);
  // Liseré de sol
  const floor = ctx.createLinearGradient(0, 150, 0, 180);
  floor.addColorStop(0, 'rgba(0,0,0,0)');
  floor.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 150, 320, 30);
};

StrikeArenaGame.prototype._drawFinishArt = function (ctx, item) {
  const color = item.color != null ? '#' + new THREE.Color(item.color).getHexString() : '#9aa3ab';
  const bg = ctx.createLinearGradient(0, 0, 320, 180);
  bg.addColorStop(0, '#1d2320');
  bg.addColorStop(1, '#0a0d0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 180);
  // Halo teinté
  const glow = ctx.createRadialGradient(160, 96, 6, 160, 96, 150);
  glow.addColorStop(0, color + '66');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 180);
  // Ligne de sol
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(30, 140);
  ctx.lineTo(290, 140);
  ctx.stroke();

  // Fusil stylisé (vue de profil)
  ctx.save();
  ctx.translate(38, 86);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillRect(62, 10, 118, 13);          // corps
  ctx.fillRect(180, 13, 84, 6);           // canon
  ctx.fillRect(196, 19, 10, 12);          // guidon
  ctx.beginPath();                        // chargeur
  ctx.moveTo(112, 23);
  ctx.lineTo(136, 23);
  ctx.lineTo(128, 52);
  ctx.lineTo(110, 48);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(70, 23, 20, 26);           // poignée
  ctx.beginPath();                        // crosse
  ctx.moveTo(62, 8);
  ctx.lineTo(22, 20);
  ctx.lineTo(22, 44);
  ctx.lineTo(62, 24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

StrikeArenaGame.prototype._drawCardArt = function (ctx, item) {
  const bg = ctx.createLinearGradient(0, 0, 320, 180);
  const stops = (item.gradient || 'linear-gradient(135deg,#2c3438,#4a5a5f)').match(/#[0-9a-fA-F]{6}/g) || ['#2c3438', '#4a5a5f'];
  bg.addColorStop(0, stops[0]);
  bg.addColorStop(1, stops[stops.length - 1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 180);
  // Hachures
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = -180; x < 340; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 180);
    ctx.lineTo(x + 180, 0);
    ctx.stroke();
  }
  // Emblème
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(160, 90, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(160, 62);
  ctx.lineTo(174, 102);
  ctx.lineTo(146, 102);
  ctx.closePath();
  ctx.stroke();
};

StrikeArenaGame.prototype._makeItemCard = function (item) {
  const card = document.createElement('div');
  const isBoost = item.type === 'boost';
  // Les chargeurs améliorés sont des améliorations permanentes (pas d'équipement
  // à basculer) : possédés = actifs, le niveau le plus élevé s'applique.
  const isUpgrade = item.type === 'mag';
  const owned = !isBoost && this.profile.owns(item.id);
  const equipped = owned && (isUpgrade || this._equippedSlotFor(item));
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  card.className = `wz-item-card${owned ? ' owned' : ''}${equipped ? ' equipped' : ''}`;
  card.style.setProperty('--rarity', rarity.color);

  const canAfford = this.profile.coins >= item.price;
  const art = this._getItemArt(item);
  const stock = isBoost ? (this.profile.data.boosts?.[item.boost] || 0) : 0;
  const lockedByReq = item.requires && !this.profile.owns(item.requires);
  let footer;
  if (isBoost) {
    footer = `<span class="wz-price"><span class="wz-coin"></span>${fmtCoins(item.price)}</span>
       <button class="wz-mini-btn" data-act="buy" ${canAfford ? '' : 'disabled'}>${canAfford ? `ACHETER${stock ? ` (×${stock})` : ''}` : 'CRÉDITS'}</button>`;
  } else if (owned) {
    footer = isUpgrade
      ? '<span class="wz-tag">ACTIF</span>'
      : equipped
        ? '<span class="wz-tag">ÉQUIPÉ</span>'
        : '<button class="wz-mini-btn ghost" data-act="equip">ÉQUIPER</button>';
  } else {
    footer = `<span class="wz-price"><span class="wz-coin"></span>${fmtCoins(item.price)}</span>
       <button class="wz-mini-btn" data-act="buy" ${canAfford && !lockedByReq ? '' : 'disabled'}>${lockedByReq ? 'VERROUILLÉ' : canAfford ? 'ACHETER' : 'CRÉDITS'}</button>`;
  }

  const desc = item.desc ? `<div class="wz-item-desc">${item.desc}</div>` : '';
  const libBtn = item.type === 'operator'
    ? `<button class="wz-lib-btn${this.profile.isInSkinLibrary(item.id) ? ' active' : ''}" data-act="lib" title="Bibliothèque de skins">${this.profile.isInSkinLibrary(item.id) ? '★' : '☆'}</button>`
    : '';
  card.innerHTML = `
    <div class="wz-item-art"${art ? ` style="background-image:url(${art})"` : ''}>${art ? '' : TYPE_GLYPH[item.type] || '◈'}${libBtn}</div>
    <div class="wz-item-rarity"></div>
    <div class="wz-item-body">
      <div class="wz-item-type">${TYPE_LABEL[item.type] || ''} • ${rarity.label}</div>
      <div class="wz-item-name">${item.name}</div>
      ${desc}
      <div class="wz-item-footer">${footer}</div>
    </div>`;

  card.querySelector('[data-act="buy"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!this.profile.buy(item.id)) return;
    if (!isBoost && !isUpgrade) this.profile.equip(item.id);
    this.audio.playBuy();
    this._afterCosmeticChange();
  });
  card.querySelector('[data-act="equip"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (this.profile.equip(item.id)) this._afterCosmeticChange();
  });
  card.querySelector('[data-act="lib"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    this.profile.toggleSkinLibrary(item.id);
    this._afterCosmeticChange();
  });
  return card;
};

StrikeArenaGame.prototype._afterCosmeticChange = function () {
  this._applyEquippedCosmetics();
  this._showLobbyTab(this._lobbyTab);
};

// Applique un style de réticule au HUD (croix de visée + lunette des snipers).
StrikeArenaGame.prototype._applyReticleToHud = function (reticleId) {
  const ret = ITEM_BY_ID.get(reticleId);
  const style = ret?.type === 'reticle' ? (ret.style || 'default') : 'default';
  const ch = document.getElementById('crosshair');
  if (ch) ch.dataset.reticle = style;
  const scope = document.getElementById('scope-overlay');
  if (scope) scope.dataset.reticle = style;
  return style;
};

// Réticule effectif pour une arme donnée (composant par arme, sinon réticule
// global équipé en boutique).
StrikeArenaGame.prototype._applyReticleForWeapon = function (weaponId) {
  const id = this.profile?.weaponReticle?.(weaponId)
    || this.profile?.data?.equipped?.reticle
    || 'ret_default';
  return this._applyReticleToHud(id);
};

StrikeArenaGame.prototype._applyEquippedCosmetics = function () {
  const eq = this.profile?.data?.equipped || {};
  // Réticule équipé (boutique) : attribut data-reticle sur le HUD
  this._applyReticleToHud(eq.reticle || 'ret_default');
  // Accessoires montés sur les armes (collection) — le chargeur amélioré
  // n'est appliqué qu'aux armes du loadout en partie.
  const loadout = this.profile?.data?.attachments || {};
  applyAttachmentLoadout(loadout);
  this.viewModel?.setAttachmentLoadout?.(loadout);
  // Camouflages par arme (collection, débloqués par l'XP de l'arme)
  const camos = this.profile?.data?.camos || {};
  for (const id of Object.keys(this.viewModel?.models || {})) {
    const camo = WEAPON_SKINS.find((s) => s.id === (camos[id] || 'skin_standard'));
    this.viewModel?.applyWeaponFinish?.(id, camo?.color ?? null);
  }
};

// ---------------------------------------------------------------------------
// Armurerie (+ aperçu 3D et stand de tir)
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._renderArmory = function () {
  const prof = this.profile;
  // Mémorise le focus manette pour le restaurer après reconstruction du DOM
  const prevFocus = document.querySelector('.gp-focus');
  let prevSel = null;
  if (prevFocus) {
    if (prevFocus.id) prevSel = `#${prevFocus.id}`;
    else if (prevFocus.dataset.weapon) prevSel = `.wz-armory-item[data-weapon="${prevFocus.dataset.weapon}"]`;
    else if (prevFocus.dataset.camo) prevSel = `.wz-camo-btn[data-camo="${prevFocus.dataset.camo}"]`;
    else if (prevFocus.dataset.att) prevSel = `.wz-attach-btn[data-att="${prevFocus.dataset.att}"]`;
  }
  const list = $('wz-armory-list');
  list.innerHTML = '';
  for (const id of ARMORY_IDS) {
    const w = WEAPONS[id];
    if (!w) continue;
    const unlocked = prof.weaponUnlocked(id);
    const btn = document.createElement('button');
    btn.className = `wz-armory-item${this._armorySelected === id ? ' active' : ''}${unlocked ? '' : ' locked'}`;
    btn.dataset.weapon = id;
    const lvl = prof.weaponLevel(id) || 1;
    const req = weaponUnlockLevel(id);
    btn.innerHTML = `<span>${w.name}${unlocked ? '' : ' 🔒'}</span><span class="slot">${unlocked ? `${w.slot === 1 ? 'PRINC.' : w.slot === 2 ? 'SEC.' : 'MÊLÉE'} · N${lvl}` : `NIV. ${req} REQUIS`}</span>`;
    btn.addEventListener('click', () => { this._armorySelected = id; this._renderArmory(); });
    list.appendChild(btn);
  }

  const w = WEAPONS[this._armorySelected];
  if (!w) return;
  const unlocked = prof.weaponUnlocked(w.id);
  const reqLevel = weaponUnlockLevel(w.id);
  const rpm = w.fireRate > 0 ? Math.round(60 / w.fireRate) : 0;
  const weaponLevel = prof.weaponLevel(w.id) || 1;
  const wlp = prof.weaponLevelProgress(w.id) || { level: 1, from: 0, to: 120, current: 0, ratio: 0 };
  const statRow = (label, val, max, display) => `
    <div class="wz-stat">
      <span>${label}</span>
      <div class="wz-stat-bar"><div class="wz-stat-fill" style="width:${barPct(val, max)}"></div></div>
      <span class="wz-stat-val">${display ?? Math.round(val)}</span>
    </div>`;

  // Accessoires montables sur cette arme (débloqués par le niveau de l'arme)
  const slots = ATTACHMENTS_BY_CATEGORY[w.category] || [];
  const loadout = prof.data.attachments?.[w.id] || [];
  const attachHtml = slots.length ? `
    <div class="wz-attachments">
      ${slots.map((slot) => `
        <div class="wz-attach-row">
          <span class="wz-attach-slot">${ATTACHMENT_SLOTS[slot]}</span>
          <div class="wz-attach-list">
            ${Object.values(ATTACHMENTS).filter((a) => a.slot === slot).map((a) => {
              const locked = !unlocked || weaponLevel < (a.unlockLevel || 1);
              return `
              <button class="wz-mini-btn ghost wz-attach-btn${loadout.includes(a.id) ? ' active' : ''}" data-att="${a.id}"${locked ? ' disabled' : ''}>${a.name}${locked ? ` · Niv. ${a.unlockLevel}` : ''}</button>`;
            }).join('')}
          </div>
        </div>`).join('')}
    </div>` : '';

  // Camouflages débloqués par le niveau de l'arme (XP)
  const currentCamo = prof.getWeaponCamo(w.id);
  const camoHtml = `
    <div class="wz-camos">
      <div class="wz-panel-label">CAMOUFLAGES (NIVEAU D’ARME)</div>
      <div class="wz-camo-grid">
        ${WEAPON_SKINS.map((s) => {
          const camoOk = unlocked && prof.camoUnlocked(w.id, s.id);
          const active = currentCamo === s.id;
          const swatch = s.color != null ? '#' + new THREE.Color(s.color).getHexString() : '#8d9aa3';
          return `<button class="wz-camo-btn${active ? ' active' : ''}${camoOk ? '' : ' locked'}" data-camo="${s.id}"${camoOk ? '' : ' disabled'}>
            <span class="wz-camo-swatch" style="background:${swatch}"></span>
            <span>${s.name}</span>
            <small>${camoOk ? (active ? 'ÉQUIPÉ' : 'Niv. ' + s.unlockLevel) : `Niv. ${s.unlockLevel}`}</small>
          </button>`;
        }).join('')}
      </div>
    </div>`;

  // Réticules achetables comme composants de visée, équipés par arme
  const canReticle = w.category !== 'melee' && w.category !== 'launcher';
  const currentReticle = prof.weaponReticle(w.id);
  const reticleHtml = canReticle ? `
    <div class="wz-reticles">
      <div class="wz-panel-label">COMPOSANT DE VISÉE — RÉTICULE (ACHAT EN CRÉDITS)</div>
      <div class="wz-reticle-grid">
        ${RETICLES.map((r) => {
          const owned = prof.owns(r.id);
          const active = currentReticle === r.id;
          const canBuy = unlocked && prof.coins >= r.price;
          const enabled = unlocked && (owned || canBuy);
          const art = this._getItemArt(ITEM_BY_ID.get(r.id));
          const label = active ? 'ÉQUIPÉ' : owned ? 'ÉQUIPER' : `${fmtCoins(r.price)} CR`;
          return `<button class="wz-reticle-btn${active ? ' active' : ''}${owned ? '' : ' locked'}" data-reticle="${r.id}" title="${r.desc || ''}"${enabled ? '' : ' disabled'}>
            <span class="wz-reticle-art"${art ? ` style="background-image:url(${art})"` : ''}></span>
            <span class="wz-reticle-name">${r.name}</span>
            <small>${!unlocked ? 'ARME VERROUILLÉE' : label}</small>
          </button>`;
        }).join('')}
      </div>
    </div>` : '';

  // Boutons d'affectation au loadout actif
  const activeSlot = prof.data.activeLoadout || 0;
  const lo = prof.getActiveLoadout();
  let equipHtml = '';
  if (w.slot === 1) {
    const isEq = lo.primary === w.id;
    equipHtml = `<button id="wz-equip-primary" class="wz-mini-btn${isEq ? ' ghost' : ''}"${unlocked ? '' : ' disabled'}>${isEq ? 'ÉQUIPÉ EN PRINCIPALE' : `ÉQUIPER PRINCIPALE (SLOT ${activeSlot + 1})`}</button>`;
  } else if (w.slot === 2) {
    const isEq = lo.secondary === w.id;
    equipHtml = `<button id="wz-equip-secondary" class="wz-mini-btn${isEq ? ' ghost' : ''}"${unlocked ? '' : ' disabled'}>${isEq ? 'ÉQUIPÉ EN SECONDAIRE' : `ÉQUIPER SECONDAIRE (SLOT ${activeSlot + 1})`}</button>`;
  }
  const lockHtml = unlocked ? '' : `<div class="wz-lock-banner">🔒 Débloquée au niveau joueur ${reqLevel} (vous êtes niveau ${prof.level})</div>`;

  const ammoType = w.ammoType ? AMMO_TYPES[w.ammoType] : null;
  $('wz-armory-detail').innerHTML = `
    <div class="wz-armory-sub">${w.category ? w.category.toUpperCase() : 'ARME'} • EMPLACEMENT ${w.slot}${ammoType ? ` • MUNITIONS ${ammoType.name}` : ''}</div>
    <div class="wz-armory-name">${w.name}</div>
    ${lockHtml}
    <div class="wz-weapon-level">
      <span>NIV. ${wlp.level}</span>
      <div class="wz-xpbar"><div class="wz-xpfill" style="width:${Math.round(wlp.ratio * 100)}%"></div></div>
      <span>${wlp.current - wlp.from} / ${wlp.to - wlp.from} XP</span>
    </div>
    <div id="wz-weapon-preview"></div>
    <div class="wz-armory-actions">${equipHtml}</div>
    <div>
      ${statRow('DÉGÂTS', w.damage || 0, 100)}
      ${statRow('CADENCE', rpm, 700, `${rpm} c/min`)}
      ${statRow('CHARGEUR', w.magSize || 0, 30)}
      ${statRow('RÉSERVE', w.reserveAmmo || 0, 120)}
      ${statRow('MOBILITÉ', w.moveSpeedMult || 1, 1.2, `${Math.round((w.moveSpeedMult || 1) * 100)}%`)}
    </div>
    ${camoHtml}
    ${reticleHtml}
    ${attachHtml}
    <button id="wz-open-range" class="wz-range-btn">▸ STAND DE TIR</button>`;

  $('wz-open-range').addEventListener('click', () => this._openRange());
  for (const btn of document.querySelectorAll('#wz-armory-detail .wz-reticle-btn')) {
    btn.addEventListener('click', () => {
      const rId = btn.dataset.reticle;
      if (!rId || (!prof.owns(rId) && !prof.buy(rId))) return;
      if (!prof.setWeaponReticle(w.id, rId)) return;
      this.audio.playBuy();
      this._refreshLobbyHeader();
      this._renderArmory();
    });
  }
  for (const btn of document.querySelectorAll('#wz-armory-detail .wz-attach-btn')) {
    btn.addEventListener('click', () => this._toggleAttachment(w.id, btn.dataset.att));
  }
  for (const btn of document.querySelectorAll('#wz-armory-detail .wz-camo-btn')) {
    btn.addEventListener('click', () => {
      if (prof.setWeaponCamo(w.id, btn.dataset.camo)) {
        this.audio.playBuy();
        this._applyEquippedCosmetics();
        this._renderArmory();
      }
    });
  }
  $('wz-equip-primary')?.addEventListener('click', () => {
    if (prof.setLoadoutWeapon(activeSlot, 'primary', w.id)) {
      this.audio.playBuy();
      this._renderArmory();
    }
  });
  $('wz-equip-secondary')?.addEventListener('click', () => {
    if (prof.setLoadoutWeapon(activeSlot, 'secondary', w.id)) {
      this.audio.playBuy();
      this._renderArmory();
    }
  });

  // Aperçu 3D de l'arme sélectionnée (avec son camouflage)
  const preview = $('wz-weapon-preview');
  if (preview) {
    const camo = WEAPON_SKINS.find((s) => s.id === currentCamo);
    const url = this._renderWeaponThumb(this._armorySelected, camo?.color ?? null);
    if (url) preview.style.backgroundImage = `url(${url})`;
  }
  if (prevSel) {
    const el = document.querySelector(prevSel);
    if (el) this._gpFocusEl(el);
  }
};

// Monte / démonte un accessoire sur l'arme sélectionnée (un seul par emplacement)
StrikeArenaGame.prototype._toggleAttachment = function (weaponId, attId) {
  const prof = this.profile;
  const att = ATTACHMENTS[attId];
  if (!prof || !att) return;
  if (prof.weaponLevel(weaponId) < (att.unlockLevel || 1)) return;
  prof.data.attachments = prof.data.attachments || {};
  const list = prof.data.attachments[weaponId] || [];
  const sameSlot = list.find((id) => ATTACHMENTS[id]?.slot === att.slot);
  let next = list.filter((id) => id !== attId && id !== sameSlot);
  if (!list.includes(attId)) next.push(attId);
  prof.data.attachments[weaponId] = next;
  prof.save();
  applyAttachmentLoadout(prof.data.attachments);
  this.viewModel?.setAttachmentLoadout?.(prof.data.attachments);
  this._renderArmory();
};

// ---------------------------------------------------------------------------
// Opérateurs
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._renderOperators = function () {
  const grid = $('wz-operators');
  if (!grid) return;
  const filters = $('wz-operator-filters');
  if (filters) {
    const cats = [['all', 'TOUS'], ['owned', 'POSSÉDÉS'], ['library', '★ BIBLIOTHÈQUE']];
    filters.innerHTML = cats.map(([id, label]) =>
      `<button class="wz-filter${this._operatorFilter === id ? ' active' : ''}" data-opfilter="${id}">${label}</button>`
    ).join('');
    for (const b of filters.querySelectorAll('.wz-filter')) {
      b.addEventListener('click', () => { this._operatorFilter = b.dataset.opfilter; this._renderOperators(); });
    }
  }
  let list = OPERATOR_ITEMS;
  if (this._operatorFilter === 'owned') list = list.filter((it) => this.profile.owns(it.id));
  else if (this._operatorFilter === 'library') list = list.filter((it) => this.profile.isInSkinLibrary(it.id));
  grid.innerHTML = '';
  for (const item of list) grid.appendChild(this._makeItemCard(item));
  if (!list.length) {
    grid.innerHTML = '<p class="wz-muted">Aucun skin dans la bibliothèque. Cliquez sur ☆ sur un opérateur pour l’y ajouter.</p>';
  }
};

// ---------------------------------------------------------------------------
// Profil
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._renderProfile = function () {
  const prof = this.profile;
  const st = prof.stats;
  const kd = st.deaths > 0 ? (st.kills / st.deaths).toFixed(2) : st.kills.toFixed(2);
  const winRate = st.matches > 0 ? Math.round((st.wins / st.matches) * 100) : 0;
  const card = ITEM_BY_ID.get(prof.equippedOf('card'));
  const op = ITEM_BY_ID.get(prof.equippedOf('operator'));
  const lp = prof.levelProgress();
  // Portrait 3D de l'opérateur équipé (vignette rendue hors écran)
  const charArt = op ? this._getItemArt(op) : null;

  $('wz-profile').innerHTML = `
    <div class="wz-profile-card">
      <div class="wz-profile-banner" style="background:${card?.gradient || '#39423c'}"></div>
      <div class="wz-profile-main">
        <div class="wz-profile-character"${charArt ? ` style="background-image:url(${charArt})"` : ''}>
          ${charArt ? '' : '<span class="wz-profile-char-fallback">☗</span>'}
        </div>
        <div class="wz-profile-info">
          <div class="wz-profile-name">${prof.data.name}</div>
          <div class="wz-profile-level">NIVEAU ${lp.level} • ${fmtCoins(prof.coins)} CRÉDITS • ${fmtCoins(prof.xp)} XP</div>
          <div class="wz-levelrow" style="margin-top:14px">
            <span class="wz-level">XP</span>
            <div class="wz-xpbar"><div class="wz-xpfill" style="width:${Math.round(lp.ratio * 100)}%"></div></div>
            <span class="wz-level">${fmtCoins(lp.current - lp.from)} / ${fmtCoins(lp.to - lp.from)}</span>
          </div>
          <p class="wz-muted">Opérateur : <b>${op?.name || '—'}</b><br>Carte de visite : <b>${card?.name || '—'}</b></p>
          <div class="wz-item-footer" style="margin-top:10px">
            <input id="wz-name-input" class="wz-name-input" maxlength="16" value="${prof.data.name}" />
            <button id="wz-name-save" class="wz-mini-btn ghost">RENOMMER</button>
          </div>
        </div>
      </div>
    </div>
    <div class="wz-stat-grid">
      ${this._statCard('PARTIES', st.matches)}
      ${this._statCard('VICTOIRES', st.wins)}
      ${this._statCard('ÉLIMINATIONS', st.kills)}
      ${this._statCard('TIRS À LA TÊTE', st.headshots)}
      ${this._statCard('MORTS', st.deaths)}
      ${this._statCard('K/D', kd)}
      ${this._statCard('TAUX DE VICTOIRE', `${winRate}%`)}
      ${this._statCard('CRÉDITS GAGNÉS', fmtCoins(st.coinsEarned))}
    </div>`;

  $('wz-name-save').addEventListener('click', () => {
    const v = $('wz-name-input').value.trim();
    if (!v) return;
    prof.data.name = v.slice(0, 16);
    prof.save();
    this._refreshLobbyHeader();
    this._renderProfile();
  });
};

StrikeArenaGame.prototype._statCard = function (label, value) {
  return `<div class="wz-stat-card"><div class="k">${label}</div><div class="v">${value}</div></div>`;
};

// ---------------------------------------------------------------------------
// Passe de combat
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._renderPass = function () {
  const prof = this.profile;
  const track = $('wz-pass');
  track.innerHTML = '';
  for (const tier of PASS_TIERS) {
    const unlocked = prof.passUnlocked(tier);
    const claimed = prof.data.claimedPass.includes(tier.tier);
    const item = tier.type === 'item' ? ITEM_BY_ID.get(tier.itemId) : null;
    const el = document.createElement('div');
    el.className = `wz-pass-tier${unlocked ? '' : ' locked'}${claimed ? ' claimed' : ''}`;
    el.innerHTML = `
      <div class="num">PALIER ${tier.tier}</div>
      <div class="reward">${tier.type === 'coins' ? '<span class="wz-coin" style="width:30px;height:30px"></span>' : TYPE_GLYPH[item?.type] || '◈'}</div>
      <div class="desc">${tier.type === 'coins' ? `${fmtCoins(tier.amount)} crédits` : item?.name || 'Récompense'}</div>
      <div class="req">${fmtCoins(tier.xp)} XP</div>
      <button class="wz-mini-btn${claimed ? '' : ' ghost'}" ${!unlocked || claimed ? 'disabled' : ''}>${claimed ? 'RÉCLAMÉ' : unlocked ? 'RÉCLAMER' : 'VERROUILLÉ'}</button>`;
    el.querySelector('button').addEventListener('click', () => {
      if (prof.claimPass(tier)) {
        this._refreshLobbyHeader();
        this._renderPass();
      }
    });
    track.appendChild(el);
  }
};

// ---------------------------------------------------------------------------
// Défis
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._renderChallenges = function () {
  const prof = this.profile;
  const list = $('wz-challenges');
  list.innerHTML = '';
  for (const ch of CHALLENGES) {
    const prog = prof.challengeProgress(ch);
    const claimed = prof.data.claimedChallenges.includes(ch.id);
    const ready = prof.canClaimChallenge(ch);
    const el = document.createElement('div');
    el.className = 'wz-challenge';
    el.innerHTML = `
      <div>
        <div class="t">${ch.name}</div>
        <div class="d">${ch.desc}</div>
        <div class="bar"><i style="width:${Math.round((prog / ch.goal) * 100)}%"></i></div>
        <div class="prog">${prog} / ${ch.goal}</div>
      </div>
      <div class="rw"><span class="wz-price"><span class="wz-coin"></span>${fmtCoins(ch.reward)}</span></div>
      <button class="wz-mini-btn${ready ? '' : ' ghost'}" ${ready ? '' : 'disabled'}>${claimed ? 'RÉCLAMÉ' : ready ? 'RÉCLAMER' : 'EN COURS'}</button>`;
    el.querySelector('button').addEventListener('click', () => {
      if (prof.claimChallenge(ch)) {
        this._refreshLobbyHeader();
        this._renderChallenges();
      }
    });
    list.appendChild(el);
  }
};

// ---------------------------------------------------------------------------
// Stand de tir (mini-jeu canvas 2D)
// ---------------------------------------------------------------------------

StrikeArenaGame.prototype._openRange = function () {
  const w = WEAPONS[this._armorySelected];
  const canvas = $('wz-range-canvas');
  if (!w || !canvas) return;
  $('wz-range-overlay').classList.remove('hidden');
  $('wz-range-title').textContent = `STAND DE TIR — ${w.name.toUpperCase()}`;

  this._range = {
    active: true, finished: false, w, weaponId: this._armorySelected,
    score: 0, time: 30, shots: 0, hits: 0, headshots: 0,
    ammo: w.magSize > 0 ? w.magSize : 999,
    cooldown: 0, reload: 0, shake: 0, flash: 0,
    targets: [], texts: [], ctx: canvas.getContext('2d'), canvas,
    mouse: { x: canvas.width / 2, y: canvas.height / 2 },
    last: performance.now(),
  };
  this._spawnRangeTarget();
  this._spawnRangeTarget();

  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    this._range.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    this._range.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  canvas.onmousedown = (e) => { if (e.button === 0) this._rangeShoot(); };
  this._rangeKeyHandler = (e) => {
    if (!this._range?.active) return;
    if (e.code === 'KeyR') this._rangeReload();
    if (e.code === 'Escape') this._closeRange();
  };
  window.addEventListener('keydown', this._rangeKeyHandler);
  this.audio.ensureContext();
  this._updateRange();
};

StrikeArenaGame.prototype._spawnRangeTarget = function () {
  const r = this._range;
  if (!r) return;
  const x = 150 + Math.random() * (r.canvas.width - 300);
  const y = 330 + Math.random() * 60;
  r.targets.push({
    x, y,
    vx: (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 55),
    hp: 100, age: 0, dead: false,
  });
};

StrikeArenaGame.prototype._rangeReload = function () {
  const r = this._range;
  if (!r || r.reload > 0 || r.ammo >= r.w.magSize) return;
  r.reload = Math.max(0.6, r.w.reloadTime || 1.4);
};

StrikeArenaGame.prototype._rangeShoot = function () {
  const r = this._range;
  if (!r || !r.active || r.finished) return;
  if (r.cooldown > 0 || r.reload > 0) return;
  if (r.ammo <= 0) { this._rangeReload(); return; }
  r.ammo--;
  r.shots++;
  r.cooldown = r.w.fireRate || 0.1;
  r.flash = 1;
  r.shake = 1;
  this.audio.playGunshot(r.w.sound || 'rifle_t');

  // Zone touchée : tête (cercle) puis corps
  const mx = r.mouse.x;
  const my = r.mouse.y;
  let hit = null;
  let head = false;
  for (const t of r.targets) {
    if (t.dead) continue;
    const headD = Math.hypot(mx - t.x, my - (t.y - 96));
    if (headD < 22) { hit = t; head = true; break; }
    if (mx > t.x - 34 && mx < t.x + 34 && my > t.y - 78 && my < t.y) { hit = t; break; }
  }
  if (hit) {
    r.hits++;
    hit.hp -= head ? 200 : (r.w.damage || 30);
    const gained = head ? 25 : 10;
    r.score += gained;
    if (head) r.headshots++;
    r.texts.push({ x: mx, y: my, age: 0, label: `+${gained}${head ? ' TÊTE' : ''}`, color: head ? '#f2c14e' : '#c3d94e' });
    if (hit.hp <= 0) {
      hit.dead = true;
      r.score += 15;
      r.texts.push({ x: hit.x, y: hit.y - 120, age: 0, label: '+15', color: '#7ee787' });
      this._spawnRangeTarget();
    }
  } else {
    r.texts.push({ x: mx, y: my, age: 0, label: 'RATÉ', color: '#8f9a93' });
  }
  if (r.ammo <= 0) this._rangeReload();
};

StrikeArenaGame.prototype._updateRange = function () {
  const r = this._range;
  if (!r || !r.active) return;
  const now = performance.now();
  const dt = Math.min(0.05, (now - r.last) / 1000);
  r.last = now;

  if (!r.finished) r.time -= dt;
  r.cooldown = Math.max(0, r.cooldown - dt);
  r.shake = Math.max(0, r.shake - dt * 7);
  r.flash = Math.max(0, r.flash - dt * 12);
  if (r.reload > 0) {
    r.reload -= dt;
    if (r.reload <= 0) r.ammo = r.w.magSize || 999;
  }
  for (const t of r.targets) {
    t.age += dt;
    t.x += t.vx * dt;
    if (t.x < 90 || t.x > r.canvas.width - 90) t.vx *= -1;
    if (t.age > 8) t.dead = true;
  }
  r.targets = r.targets.filter((t) => !t.dead);
  if (r.targets.length < 2) this._spawnRangeTarget();
  for (const tx of r.texts) { tx.age += dt; tx.y -= dt * 46; }
  r.texts = r.texts.filter((tx) => tx.age < 1);

  this._drawRange();
  $('wz-range-time').textContent = Math.max(0, Math.ceil(r.time));
  $('wz-range-score').textContent = r.score;
  $('wz-range-ammo').textContent = r.reload > 0 ? 'RECHARGE…' : r.ammo;

  if (r.time <= 0 && !r.finished) {
    r.finished = true;
    const reward = Math.min(200, Math.round(r.score / 4));
    this.profile.addCoins(reward);
    this.profile.addXp(Math.round(reward / 2));
    this._refreshLobbyHeader();
    $('wz-range-hint').textContent = `Session terminée : ${r.score} pts, ${r.hits}/${r.shots} tirs au but, ${r.headshots} tête(s) — +${reward} crédits`;
  }
  requestAnimationFrame(() => this._updateRange());
};

StrikeArenaGame.prototype._drawRange = function () {
  const r = this._range;
  if (!r) return;
  const { ctx, canvas } = r;
  const W = canvas.width;
  const H = canvas.height;
  const shakeX = (Math.random() - 0.5) * r.shake * 10;
  const shakeY = (Math.random() - 0.5) * r.shake * 10;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.translate(shakeX, shakeY);

  // Fond du stand
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#151a18');
  bg.addColorStop(0.55, '#0f1311');
  bg.addColorStop(1, '#090b0a');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Mur du fond + structure
  ctx.fillStyle = '#1b211e';
  ctx.fillRect(0, 120, W, 240);
  ctx.strokeStyle = 'rgba(195,217,78,0.12)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, 360);
    ctx.stroke();
  }
  // Sol
  const floor = ctx.createLinearGradient(0, 360, 0, H);
  floor.addColorStop(0, '#20261f');
  floor.addColorStop(1, '#0b0d0b');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 360, W, H - 360);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + (i - 4) * 30, 360);
    ctx.lineTo(W / 2 + (i - 4) * 130, H);
    ctx.stroke();
  }

  // Cibles
  for (const t of r.targets) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 46, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.hp < 100 ? '#b8ae8e' : '#cfc6a8';
    ctx.fillRect(-16, -52, 13, 52);
    ctx.fillRect(3, -52, 13, 52);
    ctx.beginPath();
    ctx.moveTo(-32, -52);
    ctx.lineTo(32, -52);
    ctx.lineTo(24, -88);
    ctx.lineTo(-24, -88);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -96, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,64,48,0.85)';
    ctx.beginPath();
    ctx.arc(0, -70, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Flash de bouche en bas
  if (r.flash > 0.01) {
    const grd = ctx.createRadialGradient(W / 2, H - 30, 4, W / 2, H - 30, 120 * r.flash);
    grd.addColorStop(0, `rgba(255,246,200,${0.9 * r.flash})`);
    grd.addColorStop(0.4, `rgba(255,180,60,${0.5 * r.flash})`);
    grd.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(W / 2 - 140, H - 150, 280, 160);
  }

  // Réticule
  const { x, y } = r.mouse;
  ctx.strokeStyle = 'rgba(236,255,180,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 16, y); ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 6, y); ctx.lineTo(x + 16, y);
  ctx.moveTo(x, y - 16); ctx.lineTo(x, y - 6);
  ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 16);
  ctx.stroke();
  ctx.fillStyle = 'rgba(236,255,180,0.9)';
  ctx.fillRect(x - 1, y - 1, 2, 2);

  // Textes flottants
  for (const tx of r.texts) {
    ctx.globalAlpha = Math.max(0, 1 - tx.age);
    ctx.fillStyle = tx.color;
    ctx.font = 'bold 15px Segoe UI, sans-serif';
    ctx.fillText(tx.label, tx.x + 10, tx.y);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  if (r.finished) {
    ctx.fillStyle = 'rgba(5,7,6,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c3d94e';
    ctx.font = 'italic 900 40px Segoe UI, sans-serif';
    ctx.fillText('SESSION TERMINÉE', W / 2, H / 2 - 30);
    ctx.fillStyle = '#e8ece7';
    ctx.font = 'bold 20px Segoe UI, sans-serif';
    ctx.fillText(`${r.score} points • ${r.hits}/${r.shots} tirs au but • ${r.headshots} tête(s)`, W / 2, H / 2 + 14);
    ctx.fillStyle = '#8f9a93';
    ctx.font = '14px Segoe UI, sans-serif';
    ctx.fillText('Fermez pour revenir à l’armurerie', W / 2, H / 2 + 48);
    ctx.textAlign = 'left';
  }
};

StrikeArenaGame.prototype._closeRange = function () {
  if (this._range) this._range.active = false;
  this._range = null;
  const canvas = $('wz-range-canvas');
  if (canvas) { canvas.onmousedown = null; canvas.onmousemove = null; }
  if (this._rangeKeyHandler) {
    window.removeEventListener('keydown', this._rangeKeyHandler);
    this._rangeKeyHandler = null;
  }
  $('wz-range-overlay')?.classList.add('hidden');
  $('wz-range-hint').textContent = 'Clic gauche : tirer • R : recharger • Échap : quitter';
};
