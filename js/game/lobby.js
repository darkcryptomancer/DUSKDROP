// Caserne style Warzone : navigation, boutique, loadout (vue 3D arme : composants + camos),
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
  OPERATOR_ITEMS, WEAPON_SKINS, WEAPON_SHOP_SKINS, RETICLES, BOOSTS, MAG_UPGRADES,
  PERKS, LOADOUT_SLOT_COUNT, weaponUnlockLevel, ADMIN_ACCESS_CODE,
} from '../core/profile.js';
import { applyWeaponSkinToObject, updateWeaponSkinAnimations, setWeaponSkinKillCount } from '../entities/weapons/weapon-skins.js';

// Markup de la caserne injecté au chargement (index.html reste minimal).
const MAIN_MENU_MARKUP = `
  <!-- Menu principal / caserne (refonte style Warzone, thème écran titre) -->
  <div id="main-menu" class="overlay hidden">
    <div class="wz-shell wz-shell-lobby">
      <header class="wz-topbar">
        <div class="wz-brand">
          <span class="wz-brand-kicker">OPÉRATION TACTIQUE • SABLE II</span>
          <span class="wz-brand-main">STRIKE ARENA</span>
          <span class="wz-brand-sub">WARZONE — SAISON 01</span>
        </div>
        <nav id="wz-nav" class="wz-nav">
          <button class="wz-nav-btn active" data-tab="play"><span>LOBBY</span></button>
          <button class="wz-nav-btn" data-tab="loadout"><span>WEAPONS</span></button>
          <button class="wz-nav-btn" data-tab="operators"><span>OPERATORS</span></button>
          <button class="wz-nav-btn" data-tab="customize"><span>CUSTOMIZE</span></button>
          <button class="wz-nav-btn" data-tab="pass"><span>BATTLE PASS</span></button>
          <button class="wz-nav-btn" data-tab="challenges"><span>EVENT</span></button>
          <button class="wz-nav-btn" data-tab="shop"><span>STORE</span></button>
          <span class="wz-nav-spacer"></span>
          <button class="wz-nav-btn wz-nav-util" data-tab="profile" title="Profil"><span class="wz-nav-ico">▣</span><span>PROFIL</span></button>
          <button class="wz-nav-btn wz-nav-util" data-tab="settings" title="Paramètres"><span class="wz-nav-ico">⚙</span><span>PARAMÈTRES</span></button>
        </nav>
        <div class="wz-topbar-right">
          <div class="wz-wallet">
            <span class="wz-coin"></span>
            <span id="wz-coins" class="wz-coins">1 500</span>
          </div>
          <div class="wz-playerchip">
            <div id="wz-avatar" class="wz-avatar">OP</div>
            <div class="wz-playerinfo">
              <div class="wz-playername-row">
                <div id="wz-playername" class="wz-playername">Invité</div>
                <button id="wz-rename-open" class="wz-rename-btn" title="Changer de pseudo" aria-label="Changer de pseudo">✎</button>
              </div>
              <div class="wz-levelrow">
                <span id="wz-role-badge" class="wz-role-badge guest hidden">INVITÉ</span>
                <span id="wz-level" class="wz-level">NIV. 1</span>
                <div class="wz-xpbar"><div id="wz-xpfill" class="wz-xpfill"></div></div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div class="wz-body">
        <main class="wz-content">
          <!-- LOBBY -->
          <section id="wz-tab-play" class="wz-tab wz-tab-lobby">
            <div class="wz-lobby-stage">
              <div class="wz-lobby-bg"></div>
              <div class="wz-lobby-vignette"></div>
              <div id="wz-map-rotation-banner" class="wz-rotation-banner">
                <span class="wz-rotation-dot"></span>
                <span class="wz-rotation-kicker">CARTE EN COURS</span>
                <strong id="wz-rotation-current-map" class="wz-rotation-map">SABLE II</strong>
                <span class="wz-rotation-sep">•</span>
                <span class="wz-rotation-kicker">CHANGEMENT DANS</span>
                <strong id="wz-rotation-countdown" class="wz-rotation-count">05:00</strong>
              </div>
              <canvas id="wz-lobby-hero-3d" class="wz-lobby-hero-3d"></canvas>
              <div id="wz-lobby-hero-fallback" class="wz-lobby-hero-fallback"></div>
              <div class="wz-lobby-operator-caption">
                <span id="wz-lobby-operator-name" class="wz-lobby-operator-name">OPÉRATEUR</span>
                <span id="wz-lobby-operator-sub" class="wz-lobby-operator-sub">TENUE ACTIVE</span>
              </div>

              <aside class="wz-lobby-left">
                <div class="wz-glass wz-daily-panel">
                  <div class="wz-daily-head">
                    <div>
                      <span class="wz-mini-kicker">DAILY</span>
                      <strong id="wz-daily-timer" class="wz-daily-timer">00H 00M</strong>
                    </div>
                    <span class="wz-daily-days">5D</span>
                  </div>
                  <div id="wz-lobby-daily-list" class="wz-daily-list"></div>
                  <button id="wz-view-all-challenges" class="wz-glass-btn">VIEW ALL CHALLENGES</button>
                </div>
              </aside>

              <aside class="wz-lobby-right">
                <div class="wz-glass wz-quest-card">
                  <div class="wz-quest-ico" aria-hidden="true">✦</div>
                  <div class="wz-quest-main">
                    <div class="wz-mini-kicker">CHAMPION'S QUEST</div>
                    <strong id="wz-quest-title" class="wz-quest-title">CHASSEUR</strong>
                    <p id="wz-quest-desc" class="wz-muted">Éliminer des adversaires pour gagner des récompenses.</p>
                    <div class="wz-quest-bar"><i id="wz-quest-fill"></i></div>
                  </div>
                </div>

                <div class="wz-glass wz-lobby-map-card">
                  <div class="wz-mini-kicker">MAP ROTATION</div>
                  <div class="wz-lobby-map-row">
                    <strong id="wz-map-rotation-name" class="wz-lobby-map-name">SABLE II</strong>
                    <span id="wz-map-rotation-dots" class="wz-map-dots"></span>
                  </div>
                  <p id="map-desc" class="wz-muted"></p>
                </div>

                <div class="wz-glass wz-lobby-loadout-card">
                  <div class="wz-mini-kicker">LOADOUT ACTIF</div>
                  <div id="wz-loadout" class="wz-loadout"></div>
                </div>

                <div class="wz-glass wz-lobby-options">
                  <div class="wz-mini-kicker">OPÉRATIONS</div>
                  <div class="seg-group wz-seg" id="mode-group">
                    <button class="seg-btn active" data-mode="br">Battle Royale</button>
                    <button class="seg-btn" data-mode="duo">Duo</button>
                    <button class="seg-btn" data-mode="dm">Match à mort</button>
                    <button class="seg-btn" data-mode="ctf">Capture</button>
                    <button class="seg-btn" data-mode="tac">Antiterroriste</button>
                  </div>
                  <p id="mode-desc" class="wz-muted"></p>
                  <div class="wz-mini-kicker" style="margin-top:8px">NIVEAU DES BOTS</div>
                  <div class="seg-group wz-seg" id="diff-group">
                    <button class="seg-btn active" data-diff="easy">Recrue</button>
                    <button class="seg-btn" data-diff="normal">Vétéran</button>
                    <button class="seg-btn" data-diff="hard">Élite</button>
                  </div>
                  <div id="gp-status-badge" class="gp-status-badge">🎮 Aucune manette détectée (appuyez sur un bouton)</div>
                </div>
              </aside>

              <div class="wz-lobby-bottom">
                <div class="wz-lobby-left-bottom">
                  <div class="wz-mode-tile">
                    <div class="wz-mode-emblem" aria-hidden="true">
                      <svg viewBox="0 0 64 64">
                        <path d="M32 4 58 18v20c0 11-11 19-26 22C17 57 6 49 6 38V18L32 4Z" />
                        <path d="M22 31l10 18 10-18M32 20v29" />
                      </svg>
                    </div>
                    <div class="wz-mode-tile-meta">
                      <span class="wz-mini-kicker">MODE DE JEU</span>
                      <strong id="wz-lobby-mode-title" class="wz-mode-tile-title">BATTLE ROYALE</strong>
                      <span id="wz-lobby-mode-sub" class="wz-mode-tile-sub">SOLO — DERNIER SURVIVANT</span>
                    </div>
                    <button id="btn-play" class="wz-start-btn"><span>START</span><small>FIND A MATCH</small></button>
                  </div>
                  <div id="wz-map-thumbs" class="wz-map-thumbs">
                    <div class="wz-map-thumb active" data-map-id="sable" title="Sable II">
                      <img src="assets/images/thumb_map_sable_2.webp" alt="Sable II" draggable="false" />
                      <span>SABLE II</span>
                    </div>
                    <div class="wz-map-thumb" data-map-id="neige" title="Alpes de Givre">
                      <img src="assets/images/thumb_map_alpes.webp" alt="Alpes de Givre" draggable="false" />
                      <span>ALPES DE GIVRE</span>
                    </div>
                    <div class="wz-map-thumb" data-map-id="metropole" title="Métropole">
                      <img src="assets/images/thumb_map_metropole.webp" alt="Métropole" draggable="false" />
                      <span>MÉTROPOLE</span>
                    </div>
                    <div class="wz-map-thumb" data-map-id="atoll" title="Atoll Perdu">
                      <img src="assets/images/thumb_map_atol.webp" alt="Atoll Perdu" draggable="false" />
                      <span>ATOLL PERDU</span>
                    </div>
                  </div>
                </div>

                <div class="wz-team-panel">
                  <div class="wz-team-head">
                    <span class="wz-mini-kicker">SELECT TEAM SIZE</span>
                    <span id="wz-team-hint" class="wz-muted">Formats disponibles</span>
                  </div>
                  <div class="wz-team-cards" id="wz-team-cards">
                    <button class="wz-team-card active" data-team-mode="br">
                      <span class="wz-team-art"></span>
                      <span class="wz-team-count">1</span>
                      <span class="wz-team-label">SOLOS</span>
                    </button>
                    <button class="wz-team-card" data-team-mode="duo">
                      <span class="wz-team-art"></span>
                      <span class="wz-team-count">2</span>
                      <span class="wz-team-label">DUOS</span>
                    </button>
                    <button class="wz-team-card locked" data-team-mode="trios" disabled>
                      <span class="wz-team-art"></span>
                      <span class="wz-team-count">3</span>
                      <span class="wz-team-label">TRIOS</span>
                      <span class="wz-team-lock">BIENTÔT</span>
                    </button>
                    <button class="wz-team-card locked" data-team-mode="quads" disabled>
                      <span class="wz-team-art"></span>
                      <span class="wz-team-count">4</span>
                      <span class="wz-team-label">QUADS</span>
                      <span class="wz-team-lock">BIENTÔT</span>
                    </button>
                  </div>
                </div>
              </div>

              <div class="wz-lobby-hints">ZQSD · SHIFT · SOURIS · R · V · M</div>
            </div>
          </section>

          <!-- WEAPONS (armes, composants & loadouts) -->
          <section id="wz-tab-loadout" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">WEAPONS</span>
              <h2 class="wz-tab-title">ARMES &amp; LOADOUTS</h2>
            </div>
            <div id="wz-loadout-tab" class="wz-loadout-tab"></div>
          </section>

          <!-- OPERATORS -->
          <section id="wz-tab-operators" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">OPERATORS</span>
              <h2 class="wz-tab-title">OPÉRATEURS</h2>
            </div>
            <div id="wz-operator-filters" class="wz-filters"></div>
            <div id="wz-operators" class="wz-card-grid wz-op-grid"></div>
          </section>

          <!-- CUSTOMIZE -->
          <section id="wz-tab-customize" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">CUSTOMIZE</span>
              <h2 class="wz-tab-title">PERSONNALISATION</h2>
            </div>
            <div id="wz-customize-tab" class="wz-customize-tab"></div>
          </section>

          <!-- BATTLE PASS -->
          <section id="wz-tab-pass" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">BATTLE PASS</span>
              <h2 class="wz-tab-title">SAISON 01 — SABLE</h2>
            </div>
            <div id="wz-pass" class="wz-pass-track"></div>
          </section>

          <!-- EVENT -->
          <section id="wz-tab-challenges" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">EVENT</span>
              <h2 class="wz-tab-title">CHAMPION'S QUEST</h2>
            </div>
            <div class="wz-event-banner">
              <div class="wz-event-badge">✦</div>
              <div>
                <div class="wz-mini-kicker">ÉVÉNEMENT DE SAISON</div>
                <strong>CHAMPION'S QUEST — OBJECTIFS &amp; DÉFIS</strong>
                <p class="wz-muted">Relevez les défis de la saison et récupérez vos récompenses.</p>
              </div>
            </div>
            <div id="wz-challenges" class="wz-challenge-list"></div>
          </section>

          <!-- STORE -->
          <section id="wz-tab-shop" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">STORE</span>
              <h2 class="wz-tab-title">ÉQUIPEZ-VOUS</h2>
            </div>
            <div id="wz-shop-list-view">
              <div id="wz-shop-filters" class="wz-filters"></div>
              <div id="wz-shop-grid" class="wz-card-grid"></div>
            </div>
            <div id="wz-shop-detail" class="wz-shop-detail hidden">
              <div class="wz-shop-detail-top">
                <button id="wz-shop-back" class="wz-mini-btn ghost">&larr; RETOUR</button>
                <div id="wz-shop-detail-kicker" class="wz-shop-detail-kicker"></div>
              </div>
              <div class="wz-shop-detail-grid">
                <div id="wz-shop-detail-stage" class="wz-shop-detail-stage">
                  <div id="wz-shop-detail-art" class="wz-shop-detail-art"></div>
                  <canvas id="wz-shop-3d" class="wz-shop-3d hidden"></canvas>
                  <div id="wz-shop-detail-hint" class="wz-shop-detail-hint hidden">Glissez pour pivoter &middot; Molette pour zoomer &middot; Double-clic pour r&eacute;initialiser</div>
                </div>
                <div id="wz-shop-detail-info" class="wz-shop-detail-info"></div>
              </div>
            </div>
          </section>

          <!-- PROFIL -->
          <section id="wz-tab-profile" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">PROFIL</span>
              <h2 class="wz-tab-title">VOTRE CARRIÈRE</h2>
            </div>
            <div id="wz-profile" class="wz-profile"></div>
          </section>

          <!-- PARAMÈTRES -->
          <section id="wz-tab-settings" class="wz-tab wz-submenu hidden">
            <div class="wz-tab-head">
              <span class="wz-tab-kicker">PARAMÈTRES</span>
              <h2 class="wz-tab-title">RÉGLAGES</h2>
            </div>
            <div class="wz-play-grid">
              <div class="wz-panel wz-profile-switch">
                <div class="wz-panel-label">PROFILS</div>
                <div id="wz-profile-current" class="wz-muted">Profil actuel : Invité</div>
                <div class="seg-group wz-seg" id="profile-group">
                  <button class="seg-btn" data-profile="guest">Invité</button>
                  <button class="seg-btn" data-profile="admin">Administrateur ★</button>
                </div>
                <div id="wz-admin-lock" class="wz-admin-lock hidden">
                  <input id="wz-admin-code" class="wz-name-input" type="password" maxlength="32" placeholder="Code administrateur" autocomplete="off" />
                  <button id="wz-admin-unlock" class="wz-mini-btn">DÉVERROUILLER</button>
                </div>
                <div id="wz-admin-msg" class="wz-muted"></div>
                <div class="wz-muted">Le profil administrateur possède tout l’arsenal et la boutique gratuitement (accès illimité). Les autres profils sont des invités.</div>
                <div class="wz-admin-code-mark">Code administrateur : <b>${ADMIN_ACCESS_CODE}</b></div>
              </div>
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

      <!-- Modale de changement de pseudo -->
      <div id="wz-rename-modal" class="overlay hidden">
        <div class="wz-rename-card wz-glass">
          <div class="wz-mini-kicker">PROFIL</div>
          <h3>CHANGER DE PSEUDO</h3>
          <input id="wz-rename-input" class="wz-name-input" maxlength="16" placeholder="Votre pseudo" autocomplete="off" />
          <div class="wz-rename-actions">
            <button id="wz-rename-cancel" class="wz-mini-btn ghost">ANNULER</button>
            <button id="wz-rename-save" class="wz-mini-btn">VALIDER</button>
          </div>
        </div>
      </div>

      <!-- Stand de tir (loadout) -->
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

const fmtCoins = (n) => Math.round(n).toLocaleString('fr-FR');
const barPct = (v, max) => `${Math.max(5, Math.min(100, (v / max) * 100))}%`;
const TYPE_LABEL = {
  finish: 'FINITION D’ARME', card: 'CARTE DE VISITE', operator: 'OPÉRATEUR',
  skin: 'SKIN D’ARME', reticle: 'RÉTICULE', boost: 'BOOST', mag: 'CHARGEUR AMÉLIORÉ',
};
const TYPE_GLYPH = { finish: '⌖', card: '▤', operator: '☗', skin: '✦', reticle: '◎', boost: '⚡', mag: '▥' };

// Rotation automatique des cartes (style Warzone) : plus de sélection manuelle.
// Toutes les cartes tournent toutes les 5 minutes.
const MAP_ROTATION_INTERVAL_MS = 5 * 60 * 1000;
const MAP_ROTATION_IDS = ['sable', 'neige', 'metropole', 'atoll'];
const MAP_INFO = {
  sable: {
    name: 'SABLE II',
    full: 'Ville côtière, plage, aéroport et collines.',
    arena: 'Arène 4v4 compacte : ruelles serrées, souk et atelier.',
  },
  neige: {
    name: 'ALPES DE GIVRE',
    full: 'Station de montagne enneigée, lacs gelés et refuges.',
    arena: 'Arène 4v4 compacte : ruelles enneigées entre refuges et chalets.',
  },
  metropole: {
    name: 'MÉTROPOLE',
    full: 'Centre urbain dense, tours et quartiers d’affaires.',
    arena: 'Arène 4v4 compacte : canyons urbains et ruelles très étroites.',
  },
  atoll: {
    name: 'ATOLL PERDU',
    full: 'Île tropicale, lagons, pontons et villages.',
    arena: 'Arène 4v4 compacte : village tropical aux ruelles serrées.',
  },
};

StrikeArenaGame.prototype._initLobby = function () {
  this._lobbyTab = 'play';
  this._shopFilter = 'all';
  this._loadoutEditSlot = null;
  this._loadoutPimpWeapon = null;
  this._loadoutPimpSlot = null;
  this._loadoutPimpTab = 'attachments';
  this._operatorFilter = 'all';
  this.mapId = MAP_ROTATION_IDS.includes(this.mapId) ? this.mapId : 'sable';
  this._mapRotationIndex = MAP_ROTATION_IDS.indexOf(this.mapId);
  this._mapRotationNextAt = Date.now() + MAP_ROTATION_INTERVAL_MS;
  this._updateMapDesc();

  for (const btn of document.querySelectorAll('#wz-nav .wz-nav-btn')) {
    btn.addEventListener('click', () => this._showLobbyTab(btn.dataset.tab));
  }
  for (const card of document.querySelectorAll('#wz-team-cards .wz-team-card[data-team-mode]')) {
    if (card.disabled || card.classList.contains('locked')) continue;
    card.addEventListener('click', () => this._selectMode(card.dataset.teamMode));
  }
  $('wz-view-all-challenges')?.addEventListener('click', () => this._showLobbyTab('challenges'));
  $('wz-rename-open')?.addEventListener('click', () => this._openRenameModal());
  $('wz-rename-save')?.addEventListener('click', () => this._saveRenameModal());
  $('wz-rename-cancel')?.addEventListener('click', () => this._closeRenameModal());
  $('wz-rename-modal')?.addEventListener('click', (e) => {
    if (e.target === $('wz-rename-modal')) this._closeRenameModal();
  });
  $('wz-rename-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); this._saveRenameModal(); }
    else if (e.key === 'Escape') { e.preventDefault(); this._closeRenameModal(); }
  });
  $('wz-range-close')?.addEventListener('click', () => this._closeRange());
  $('wz-shop-back')?.addEventListener('click', () => this._closeShopDetail({ restoreFocus: true }));
  this._bindLanguageUI();
  this._bindProfileUI();
  this._startLobbyMapRotation();
  this._showLobbyTab('play');
  this._refreshLobbyHeader();
};

// Rotation automatique des cartes toutes les 5 minutes + compte à rebours.
StrikeArenaGame.prototype._startLobbyMapRotation = function () {
  if (this._lobbyMapTimer) clearInterval(this._lobbyMapTimer);
  this._updateMapRotationBanner();
  this._lobbyMapTimer = setInterval(() => {
    if (!this._mapRotationNextAt) this._mapRotationNextAt = Date.now() + MAP_ROTATION_INTERVAL_MS;
    const now = Date.now();
    if (now >= this._mapRotationNextAt) {
      const steps = Math.floor((now - this._mapRotationNextAt) / MAP_ROTATION_INTERVAL_MS) + 1;
      this._mapRotationNextAt += steps * MAP_ROTATION_INTERVAL_MS;
      const idx = Number.isInteger(this._mapRotationIndex) ? this._mapRotationIndex : 0;
      this._mapRotationIndex = (idx + steps) % MAP_ROTATION_IDS.length;
      this.mapId = MAP_ROTATION_IDS[this._mapRotationIndex];
      this._updateMapDesc();
    } else {
      this._updateMapRotationBanner();
    }
  }, 1000);
};

StrikeArenaGame.prototype._advanceLobbyMapRotation = function () {
  const idx = Number.isInteger(this._mapRotationIndex) ? this._mapRotationIndex : 0;
  this._mapRotationIndex = (idx + 1) % MAP_ROTATION_IDS.length;
  this.mapId = MAP_ROTATION_IDS[this._mapRotationIndex];
  this._mapRotationNextAt = Date.now() + MAP_ROTATION_INTERVAL_MS;
  this._updateMapDesc();
  this._updateMapRotationBanner();
};

StrikeArenaGame.prototype._updateMapRotationBanner = function () {
  const key = MAP_INFO[this.mapId] ? this.mapId : 'sable';
  if (!this._mapRotationNextAt) this._mapRotationNextAt = Date.now() + MAP_ROTATION_INTERVAL_MS;
  const cur = $('wz-rotation-current-map');
  if (cur) cur.textContent = MAP_INFO[key].name;
  const count = $('wz-rotation-countdown');
  if (count) {
    const remain = Math.max(0, this._mapRotationNextAt - Date.now());
    const totalSec = Math.ceil(remain / 1000);
    const mm = Math.floor(totalSec / 60);
    const ss = totalSec % 60;
    count.textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
};

StrikeArenaGame.prototype._selectMap = function (mapId) {
  const valid = MAP_ROTATION_IDS.includes(mapId) ? mapId : 'sable';
  this.mapId = valid;
  this._mapRotationIndex = MAP_ROTATION_IDS.indexOf(valid);
  this._mapRotationNextAt = Date.now() + MAP_ROTATION_INTERVAL_MS;
  this._updateMapDesc();
};

StrikeArenaGame.prototype._updateMapDesc = function () {
  const key = MAP_INFO[this.mapId] ? this.mapId : 'sable';
  const arena = !this._isBRMode();
  const info = MAP_INFO[key];
  const desc = $('map-desc');
  if (desc) desc.textContent = arena ? `${info.name} — ${info.arena}` : `${info.name} — ${info.full}`;
  const nameEl = $('wz-map-rotation-name');
  if (nameEl) nameEl.textContent = info.name;
  const dots = $('wz-map-rotation-dots');
  if (dots) {
    dots.innerHTML = MAP_ROTATION_IDS.map((id) =>
      `<span class="wz-map-dot${id === key ? ' active' : ''}" title="${MAP_INFO[id].name}"></span>`
    ).join('');
  }
  for (const thumb of document.querySelectorAll('#wz-map-thumbs .wz-map-thumb')) {
    thumb.classList.toggle('active', thumb.dataset.mapId === key);
  }
  const mapIdx = MAP_ROTATION_IDS.indexOf(key);
  if (mapIdx >= 0) this._mapRotationIndex = mapIdx;
  this._updateMapRotationBanner?.();
};

// Changement de pseudo : petite modale accessible depuis la barre supérieure
// (et le formulaire existant de l'onglet Profil).
StrikeArenaGame.prototype._openRenameModal = function () {
  const modal = $('wz-rename-modal');
  const input = $('wz-rename-input');
  if (!modal || !input) return;
  modal.classList.remove('hidden');
  input.value = this.profile?.data?.name || '';
  setTimeout(() => {
    input.focus();
    input.select?.();
  }, 0);
};

StrikeArenaGame.prototype._closeRenameModal = function () {
  $('wz-rename-modal')?.classList.add('hidden');
};

StrikeArenaGame.prototype._applyProfileName = function (raw) {
  const value = String(raw || '').trim().slice(0, 16);
  if (!value || !this.profile) return false;
  this.profile.data.name = value;
  this.profile.save?.();
  this._refreshLobbyHeader?.();
  if (this._lobbyTab === 'profile') this._renderProfile?.();
  return true;
};

StrikeArenaGame.prototype._saveRenameModal = function () {
  const input = $('wz-rename-input');
  if (!this._applyProfileName(input?.value)) return;
  this._closeRenameModal();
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

// Profils : Invité (progression normale) / Administrateur (accès gratuit à
// tout le panel de la boutique, protégé par code à chaque nouvelle session).
StrikeArenaGame.prototype._bindProfileUI = function () {
  const sync = () => {
    const prof = this.profile;
    const admin = prof.isAdmin();
    for (const b of document.querySelectorAll('#profile-group [data-profile]')) {
      b.classList.toggle('active', b.dataset.profile === (admin ? 'admin' : 'guest'));
    }
    const cur = $('wz-profile-current');
    if (cur) cur.textContent = `Profil actuel : ${admin ? 'Administrateur — boutique gratuite' : 'Invité'}`;
    if (admin) $('wz-admin-lock')?.classList.add('hidden');
    const msg = $('wz-admin-msg');
    if (msg) msg.textContent = admin ? 'Mode administrateur actif : tout l’arsenal et la boutique sont gratuits.' : '';
    this._refreshLobbyHeader?.();
  };
  const finishSwitch = () => {
    this._applyEquippedCosmetics?.();
    this._showLobbyTab(this._lobbyTab || 'settings');
    sync();
  };
  const loginAdmin = () => {
    const msg = $('wz-admin-msg');
    if (this.profile.isAdmin()) return;
    const code = $('wz-admin-code')?.value || '';
    if (!this.profile.switchRole('admin', { code })) {
      if (msg) msg.textContent = 'Code administrateur incorrect.';
      $('wz-admin-code')?.focus?.();
      $('wz-admin-code')?.select?.();
      return;
    }
    if ($('wz-admin-code')) $('wz-admin-code').value = '';
    finishSwitch();
  };
  for (const b of document.querySelectorAll('#profile-group [data-profile]')) {
    b.addEventListener('click', () => {
      const role = b.dataset.profile;
      if (role === 'guest') {
        if (!this.profile.isAdmin()) { sync(); return; }
        if (this.profile.switchRole('guest')) finishSwitch();
        return;
      }
      if (this.profile.isAdmin()) return;
      $('wz-admin-lock')?.classList.remove('hidden');
      const msg = $('wz-admin-msg');
      if (msg) msg.textContent = 'Entrez le code administrateur pour déverrouiller ce profil.';
      $('wz-admin-code')?.focus?.();
    });
  }
  $('wz-admin-unlock')?.addEventListener('click', loginAdmin);
  $('wz-admin-code')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); loginAdmin(); }
  });
  sync();
};

StrikeArenaGame.prototype._refreshLobbyHeader = function () {
  const prof = this.profile;
  if (!prof) return;
  const admin = prof.isAdmin();
  $('wz-coins').textContent = admin ? '∞' : fmtCoins(prof.coins);
  const badge = $('wz-role-badge');
  if (badge) {
    badge.textContent = admin ? 'ADMIN' : 'INVITÉ';
    badge.classList.toggle('admin', admin);
    badge.classList.toggle('guest', !admin);
    badge.classList.remove('hidden');
  }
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
  if (this._shopDetailItem) this._closeShopDetail({ silent: true });
  const tabChanged = this._lobbyTab !== tab;
  if (tab !== 'loadout') {
    this._loadoutEditSlot = null;
    this._loadoutPimpWeapon = null;
    this._loadoutPimpSlot = null;
    this._stopLoadoutViewer?.();
  }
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
  else if (tab === 'operators') this._renderOperators();
  else if (tab === 'customize') this._renderCustomizeTab();
  else if (tab === 'profile') this._renderProfile();
  else if (tab === 'pass') this._renderPass();
  else if (tab === 'challenges') this._renderChallenges();
  if (tabChanged) {
    const content = document.querySelector('.wz-content');
    if (content) content.scrollTop = 0;
  }
  this._refreshLobbyHeader();
  applyI18n();
};

// ---------------------------------------------------------------------------
// LOBBY (style Warzone) : opérateur 3D, défis du jour, quête, rotation carte,
// loadout actif, mode/format d'équipe et START.
// ---------------------------------------------------------------------------
StrikeArenaGame.prototype._syncLobbyModeUI = function () {
  const titles = {
    br: ['BATTLE ROYALE', 'SOLO — DERNIER SURVIVANT'],
    duo: ['BATTLE ROYALE', 'DUO — DERNIER BINÔME'],
    dm: ['MATCH À MORT', '4v4 — 30 ÉLIMINATIONS'],
    ctf: ['CAPTURE DE DRAPEAU', '4v4 — 3 CAPTURES'],
    tac: ['ANTITERRORISTE', '4v4 — C4 & DÉSARMORÇAGE'],
  };
  const info = titles[this.mode] || titles.br;
  const titleEl = $('wz-lobby-mode-title');
  const subEl = $('wz-lobby-mode-sub');
  if (titleEl) titleEl.textContent = info[0];
  if (subEl) subEl.textContent = info[1];
  for (const card of document.querySelectorAll('#wz-team-cards .wz-team-card')) {
    card.classList.toggle('active', card.dataset.teamMode === this.mode);
  }
  for (const b of document.querySelectorAll('#mode-group .seg-btn')) {
    b.classList.toggle('active', b.dataset.mode === this.mode);
  }
  const hint = $('wz-team-hint');
  if (hint) {
    hint.textContent = (this.mode === 'br' || this.mode === 'duo')
      ? 'Formats disponibles'
      : 'Mode 4v4 sélectionné';
  }
};

StrikeArenaGame.prototype._renderLobbyDaily = function () {
  const prof = this.profile;
  const list = $('wz-lobby-daily-list');
  if (!list || !prof) return;
  const end = new Date();
  end.setHours(24, 0, 0, 0);
  const remain = Math.max(0, end.getTime() - Date.now());
  const hh = Math.floor(remain / 3600000);
  const mm = Math.floor((remain % 3600000) / 60000);
  const timer = $('wz-daily-timer');
  if (timer) timer.textContent = `${String(hh).padStart(2, '0')}H ${String(mm).padStart(2, '0')}M`;
  list.innerHTML = '';
  for (const ch of CHALLENGES) {
    const prog = Math.max(0, Math.min(ch.goal, prof.challengeProgress(ch)));
    const claimed = (prof.data.claimedChallenges || []).includes(ch.id);
    const pct = Math.round((prog / ch.goal) * 100);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `wz-daily-row${claimed ? ' done' : ''}`;
    row.innerHTML = `
      <span class="wz-daily-ico">⚑</span>
      <span class="wz-daily-main">
        <span class="wz-daily-name">${ch.name}</span>
        <span class="wz-daily-desc">${ch.desc}</span>
        <span class="wz-daily-bar"><i style="width:${pct}%"></i></span>
      </span>
      <span class="wz-daily-rw">
        <span class="wz-daily-prog">${prog}/${ch.goal}</span>
        <span class="wz-daily-xp">+${fmtCoins(ch.reward)} $</span>
      </span>`;
    row.addEventListener('click', () => this._showLobbyTab('challenges'));
    list.appendChild(row);
  }
};

StrikeArenaGame.prototype._renderChampionQuest = function () {
  const prof = this.profile;
  if (!prof) return;
  const claimed = prof.data.claimedChallenges || [];
  const ch = CHALLENGES.find((c) => !claimed.includes(c.id)) || CHALLENGES[0];
  if (!ch) return;
  const prog = Math.max(0, Math.min(ch.goal, prof.challengeProgress(ch)));
  const pct = Math.min(100, Math.round((prog / ch.goal) * 100));
  const title = $('wz-quest-title');
  const desc = $('wz-quest-desc');
  const fill = $('wz-quest-fill');
  if (title) title.textContent = ch.name.toUpperCase();
  if (desc) desc.textContent = `${ch.desc} — ${prog}/${ch.goal}`;
  if (fill) fill.style.width = `${Math.max(4, pct)}%`;
};

StrikeArenaGame.prototype._renderLobbyHero = function () {
  const prof = this.profile;
  if (!prof) return;
  const opId = prof.equippedOf?.('operator');
  const op = (opId ? ITEM_BY_ID.get(opId) : null) || OPERATOR_ITEMS[0];
  if (!op) return;
  const nameEl = $('wz-lobby-operator-name');
  if (nameEl) nameEl.textContent = op.name.toUpperCase();
  const subEl = $('wz-lobby-operator-sub');
  if (subEl) subEl.textContent = 'OPÉRATEUR ÉQUIPÉ • TENUE ACTIVE';
  const fb = $('wz-lobby-hero-fallback');
  const art = this._getItemArt?.(op) || null;
  if (fb) fb.style.backgroundImage = art ? `url(${art})` : '';
  const hero = this._ensureLobbyHero(op.variant);
  const canvas = $('wz-lobby-hero-3d');
  if (hero && hero.holder) {
    canvas?.classList.remove('hidden');
    fb?.classList.add('hidden');
  } else {
    canvas?.classList.add('hidden');
    fb?.classList.remove('hidden');
  }
};

StrikeArenaGame.prototype._ensureLobbyHero = function (variant) {
  const canvas = $('wz-lobby-hero-3d');
  if (!canvas) return null;
  if (this._lobbyHero === null) return null;
  if (!this._lobbyHero) {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xfff0df, 0x22160f, 2.1));
      const key = new THREE.DirectionalLight(0xffffff, 2.6);
      key.position.set(1.8, 3.2, 2.6);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xff8a2a, 2.4);
      rim.position.set(-2.2, 1.8, -1.8);
      scene.add(rim);
      const rim2 = new THREE.DirectionalLight(0xffc48a, 1.2);
      rim2.position.set(1.2, 0.6, -2.2);
      scene.add(rim2);
      const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 40);
      camera.position.set(0.16, 1.02, 4.2);
      camera.lookAt(0, 0.96, 0);
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.62, 40),
        new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.14, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.002;
      scene.add(disc);
      this._lobbyHero = {
        renderer, scene, camera, canvas,
        holder: null, root: null, mixer: null, variant: null,
        lastW: 0, lastH: 0, lastT: performance.now(), disc,
      };
      this._lobbyHeroRaf = null;
    } catch (err) {
      console.warn('Aperçu 3D du lobby indisponible :', err);
      this._lobbyHero = null;
      return null;
    }
  }
  if (variant && this._lobbyHero.variant !== variant) this._setLobbyHeroModel(variant);
  this._runLobbyHeroLoop();
  return this._lobbyHero;
};

// Boucle de rendu de l'aperçu 3D du lobby : limitée à ~30 i/s, uniquement
// quand le menu et l'onglet LOBBY sont visibles (sinon la boucle s'arrête
// complètement pour ne pas consommer de GPU pendant une partie).
StrikeArenaGame.prototype._runLobbyHeroLoop = function () {
  if (this._lobbyHeroRaf) return;
  const step = () => {
    const h = this._lobbyHero;
    if (!h || this.screen !== 'menu' || this._lobbyTab !== 'play') {
      this._lobbyHeroRaf = null;
      return;
    }
    this._lobbyHeroRaf = requestAnimationFrame(step);
    if (!h.canvas.isConnected || h.canvas.offsetParent === null) return;
    const now = performance.now();
    if (now - h.lastT < 31) return;
    const w = h.canvas.clientWidth;
    const hgt = h.canvas.clientHeight;
    if (!w || !hgt) return;
    if (w !== h.lastW || hgt !== h.lastH) {
      h.lastW = w;
      h.lastH = hgt;
      h.renderer.setPixelRatio(1);
      h.renderer.setSize(w, hgt, false);
      h.camera.aspect = w / hgt;
      h.camera.updateProjectionMatrix();
    }
    const dt = Math.min(0.05, (now - h.lastT) / 1000 || 0.016);
    h.lastT = now;
    h.mixer?.update(dt);
    if (h.holder) h.holder.rotation.y = 0.18 + Math.sin(now * 0.0005) * 0.12;
    h.renderer.render(h.scene, h.camera);
  };
  this._lobbyHeroRaf = requestAnimationFrame(step);
};

StrikeArenaGame.prototype._setLobbyHeroModel = function (variant) {
  const h = this._lobbyHero;
  if (!h) return;
  if (h.holder) {
    h.scene.remove(h.holder);
    h.mixer?.stopAllAction();
    if (h.root) h.mixer?.uncacheRoot(h.root);
    h.holder = null;
    h.root = null;
    h.mixer = null;
  }
  h.variant = null;
  const src = this.models?.[variant];
  if (!src) return;
  try {
    const clone = cloneSkinned(src);
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const height = size.y || 1.8;
    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= box.min.y;
    const holder = new THREE.Group();
    holder.add(clone);
    holder.scale.setScalar(1.72 / height);
    h.scene.add(holder);
    h.holder = holder;
    h.root = clone;
    h.variant = variant;
    const clips = this._getCharacterClips?.() || [];
    const idleSrc = clips.find((c) => c.name === 'Idle') || clips[0];
    const idle = idleSrc ? filterClipForRoot(idleSrc, clone) : null;
    if (idle) {
      h.mixer = new THREE.AnimationMixer(clone);
      h.mixer.clipAction(idle).play();
      h.mixer.setTime(0.25);
    }
  } catch (err) {
    h.variant = null;
    h.holder = null;
    h.root = null;
    h.mixer = null;
  }
};

StrikeArenaGame.prototype._renderPlayTab = function () {
  const prof = this.profile;
  const el = $('wz-loadout');
  if (!prof) return;
  if (el) {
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
      </div>`;
    $('wz-open-loadout')?.addEventListener('click', () => this._showLobbyTab('loadout'));
  }
  this._renderLobbyDaily();
  this._renderChampionQuest();
  this._syncLobbyModeUI();
  this._renderLobbyHero();
  this._updateMapDesc();
};

// Onglet CUSTOMIZE : personnalisation de l'opérateur, de la carte de visite
// et du réticule depuis les objets possédés.
StrikeArenaGame.prototype._renderCustomizeTab = function () {
  const prof = this.profile;
  const root = $('wz-customize-tab');
  if (!root || !prof) return;
  const op = ITEM_BY_ID.get(prof.equippedOf('operator')) || OPERATOR_ITEMS[0];
  const card = ITEM_BY_ID.get(prof.equippedOf('card'));
  const ret = ITEM_BY_ID.get(prof.equippedOf('reticle'));
  const opArt = op ? this._getItemArt(op) : null;
  const retArt = ret ? this._getItemArt(ret) : null;
  const cardBg = card?.gradient || 'linear-gradient(135deg,#2a170b,#ff8a2a)';
  const groups = [
    { type: 'operator', label: 'OPÉRATEURS', items: OPERATOR_ITEMS, tab: 'operators' },
    { type: 'card', label: 'CARTES DE VISITE', items: SHOP_ITEMS.filter((i) => i.type === 'card'), tab: 'shop' },
    { type: 'reticle', label: 'RÉTICULES', items: SHOP_ITEMS.filter((i) => i.type === 'reticle'), tab: 'shop' },
  ];
  root.innerHTML = `
    <div class="wz-customize-preview">
      <div class="wz-glass wz-customize-card">
        <div class="wz-customize-portrait"${opArt ? ` style="background-image:url(${opArt})"` : ''}>${opArt ? '' : '☗'}</div>
        <div class="wz-customize-info">
          <div class="wz-mini-kicker">OPÉRATEUR ÉQUIPÉ</div>
          <strong>${op?.name || '—'}</strong>
          <button class="wz-mini-btn ghost" data-cus-tab="operators">CHANGER D’OPÉRATEUR</button>
        </div>
      </div>
      <div class="wz-glass wz-customize-card">
        <div class="wz-customize-card-banner" style="background:${cardBg}"></div>
        <div class="wz-customize-info">
          <div class="wz-mini-kicker">CARTE DE VISITE</div>
          <strong>${card?.name || 'Carte par défaut'}</strong>
          <div class="wz-customize-reticle">
            ${retArt ? `<span class="wz-customize-ret-art" style="background-image:url(${retArt})"></span>` : ''}
            <span>Réticule : <b>${ret?.name || 'Standard'}</b></span>
          </div>
        </div>
      </div>
    </div>
    ${groups.map((g) => {
      const equippedId = prof.equippedOf(g.type);
      const ownedItems = g.items.filter((item) => prof.owns(item.id) || item.id === equippedId);
      return `
      <div class="wz-customize-section">
        <div class="wz-customize-section-head">
          <span class="wz-mini-kicker">${g.label} — POSSÉDÉS</span>
          <button class="wz-mini-btn ghost" data-cus-tab="${g.tab}">VOIR ${g.type === 'operator' ? 'OPÉRATEURS' : 'BOUTIQUE'}</button>
        </div>
        ${ownedItems.length ? `<div class="wz-customize-grid">
          ${ownedItems.map((item) => {
            const equipped = prof.equippedOf(item.type) === item.id;
            const art = this._getItemArt(item);
            return `<div class="wz-customize-item${equipped ? ' equipped' : ''}" data-item-id="${item.id}">
              <div class="wz-customize-item-art"${art ? ` style="background-image:url(${art})"` : ''}>${art ? '' : (TYPE_GLYPH[item.type] || '◈')}</div>
              <div class="wz-customize-item-name">${item.name}</div>
              <div class="wz-customize-item-foot">${equipped
                ? '<span class="wz-tag">ÉQUIPÉ</span>'
                : `<button class="wz-mini-btn ghost" data-cus-equip="${item.id}">ÉQUIPER</button>`}</div>
            </div>`;
          }).join('')}
        </div>` : '<p class="wz-muted">Aucun objet possédé dans cette catégorie pour le moment.</p>'}
      </div>`;
    }).join('')}`;
  for (const b of root.querySelectorAll('[data-cus-tab]')) {
    b.addEventListener('click', () => this._showLobbyTab(b.dataset.cusTab));
  }
  for (const b of root.querySelectorAll('[data-cus-equip]')) {
    b.addEventListener('click', () => {
      if (this.profile.equip(b.dataset.cusEquip)) this._afterCosmeticChange();
    });
  }
  for (const b of root.querySelectorAll('[data-cus-shop]')) {
    b.addEventListener('click', () => this._showLobbyTab('shop'));
  }
};

// Onglet LOADOUT : 5 slots façon Warzone (armes + équipement + perk)
// ---------------------------------------------------------------------------
// Loadout (façon Warzone) : liste des 5 loadouts à gauche, fiches
// d'emplacements à droite (armes avec aperçu 3D), sélecteur visuel en grille
// (armes, équipements, plaques, perks) et vue arme 3D (composants + camos).
// ---------------------------------------------------------------------------
const LOADOUT_CAT_LABELS = {
  rifle: 'FUSIL', smg: 'PM', pistol: 'PISTOLET', revolver: 'REVOLVER',
  shotgun: 'FUSIL À POMPE', sniper: 'SNIPER', melee: 'MÊLÉE',
};
const LOADOUT_SLOT_LABELS = {
  primary: 'ARME PRINCIPALE', secondary: 'ARME SECONDAIRE', lethal: 'ÉQUIPEMENT LÉTAL',
  tactical: 'ÉQUIPEMENT TACTIQUE', plates: 'PLAQUES D’ARMURE', perk: 'PERK',
};

StrikeArenaGame.prototype._getLoadoutWeaponArt = function (weaponId) {
  const prof = this.profile;
  const skin = prof?.weaponSkinFor?.(weaponId, { loadout: true }) || null;
  const key = `${weaponId}|${skin?.id || 'skin_standard'}`;
  this._loadoutArtCache ||= new Map();
  if (this._loadoutArtCache.has(key)) return this._loadoutArtCache.get(key);
  const url = this._renderWeaponThumb(weaponId, skin);
  this._loadoutArtCache.set(key, url);
  return url;
};

StrikeArenaGame.prototype._renderLoadoutTab = function () {
  const prof = this.profile;
  const root = $('wz-loadout-tab');
  if (!root || !prof) return;
  // Mémorise le focus manette pour le restaurer après reconstruction du DOM
  const prevFocus = document.querySelector('.gp-focus');
  let prevSel = null;
  if (prevFocus) {
    if (prevFocus.id) prevSel = `#${prevFocus.id}`;
    else if (prevFocus.dataset.loChange) prevSel = `.wz-lo-change-btn[data-lo-change="${prevFocus.dataset.loChange}"]`;
    else if (prevFocus.dataset.loSlot) prevSel = `.wz-lo-card[data-lo-slot="${prevFocus.dataset.loSlot}"]`;
    else if (prevFocus.dataset.loOption != null) prevSel = `.wz-lo-option[data-lo-option="${prevFocus.dataset.loOption}"]`;
    else if (prevFocus.dataset.slot != null) prevSel = `.wz-loadout-slot[data-slot="${prevFocus.dataset.slot}"]`;
    else if (prevFocus.dataset.lotab) prevSel = `.wz-loadout-tab[data-lotab="${prevFocus.dataset.lotab}"]`;
  }
  const active = prof.data.activeLoadout || 0;
  const lo = prof.getActiveLoadout();
  const pimpW = this._loadoutPimpWeapon && WEAPONS[this._loadoutPimpWeapon] ? WEAPONS[this._loadoutPimpWeapon] : null;
  if (!pimpW) {
    this._loadoutPimpWeapon = null;
    this._loadoutPimpSlot = null;
  }
  const edit = !pimpW && this._loadoutEditSlot && LOADOUT_SLOT_LABELS[this._loadoutEditSlot] ? this._loadoutEditSlot : null;
  if (!edit) this._loadoutEditSlot = null;

  const categoryOf = (id) => {
    const w = WEAPONS[id];
    if (!w) return 'arme';
    return LOADOUT_CAT_LABELS[this._weaponCategoryOf(w)] || w.category || 'ARME';
  };
  const skinLabelOf = (id) => {
    const skin = prof.weaponSkinFor(id, { loadout: true });
    return skin && skin.id !== 'skin_standard' ? skin.name : 'Standard';
  };
  const lethalLabel = lo.lethal === 'he' ? 'Grenade HE' : lo.lethal === 'mine' ? 'Mine de proximité' : 'Aucun';
  const tacticalLabel = lo.tactical === 'flash' ? 'Flashbang' : 'Aucun';
  const perkObj = PERKS.find((p) => p.id === lo.perk) || PERKS[0];

  // Liste des 5 loadouts (colonne gauche)
  const slotBtns = Array.from({ length: LOADOUT_SLOT_COUNT }, (_, i) => {
    const l = prof.getLoadout(i);
    const p = l.primary ? WEAPONS[l.primary]?.name : '—';
    const s = l.secondary ? WEAPONS[l.secondary]?.name : '—';
    return `<button class="wz-loadout-slot${i === active ? ' active' : ''}" data-slot="${i}">
      <span class="wz-loadout-slot-num">${i + 1}</span>
      <span class="wz-loadout-slot-name">${l.name || `Loadout ${i + 1}`}</span>
      <span class="wz-loadout-slot-sub">${p} · ${s}</span>
    </button>`;
  }).join('');

  // --- Vue arme du loadout (façon Warzone : 3D + onglets COMPOSANTS / CAMOS) ---
  if (pimpW) {
    root.innerHTML = `
      <div class="wz-loadout-layout">
        <aside class="wz-loadout-side">
          <div class="wz-loadout-side-title">VOS LOADOUTS</div>
          <div class="wz-loadout-slots">${slotBtns}</div>
        </aside>
        <div class="wz-loadout-editor wz-loadout-weapon-view">
          <div id="wz-loadout-pimp-detail" class="wz-loadout-weapon-detail"></div>
        </div>
      </div>`;
    for (const b of root.querySelectorAll('.wz-loadout-slot')) {
      b.addEventListener('click', () => {
        this._stopLoadoutViewer();
        this._loadoutPimpWeapon = null;
        this._loadoutPimpSlot = null;
        this._loadoutEditSlot = null;
        prof.setActiveLoadout(parseInt(b.dataset.slot, 10));
        this._renderLoadoutTab();
        this._refreshLobbyHeader();
      });
    }
    this._renderLoadoutWeaponView();
    if (prevSel) {
      const el = root.querySelector(prevSel);
      if (el) this._gpFocusEl(el);
    }
    return;
  }
  this._stopLoadoutViewer();

  const primaryW = lo.primary ? WEAPONS[lo.primary] : null;
  const secondaryW = lo.secondary ? WEAPONS[lo.secondary] : null;
  const cardHtml = (key, value, sub, opts = {}) => `
    <div class="wz-lo-card-wrap">
      <button class="wz-lo-card${edit === key ? ' active' : ''}" data-lo-slot="${key}">
        <span class="wz-lo-card-label">${LOADOUT_SLOT_LABELS[key]}</span>
        ${opts.art ? `<span class="wz-lo-card-art" style="background-image:url(${opts.art})"></span>` : ''}
        <span class="wz-lo-card-value">${value}</span>
        <span class="wz-lo-card-sub">${sub}</span>
        ${opts.skin ? `<span class="wz-lo-card-skin">Skin : ${opts.skin}</span>` : ''}
        <span class="wz-lo-card-edit">${edit === key ? 'CHOIX OUVERT' : opts.weaponId ? 'VOIR EN 3D ▸' : 'MODIFIER ▸'}</span>
      </button>
      ${opts.weaponId ? `<button type="button" class="wz-lo-change-btn" data-lo-change="${key}" title="Changer d'arme">CHANGER</button>` : ''}
    </div>`;

  const primaryArt = primaryW ? this._getLoadoutWeaponArt(primaryW.id) : null;
  const secondaryArt = secondaryW ? this._getLoadoutWeaponArt(secondaryW.id) : null;
  const cardsHtml = [
    cardHtml('primary', primaryW ? primaryW.name : 'Aucune', primaryW
      ? `${categoryOf(primaryW.id)} · Niv. ${prof.weaponLevel(primaryW.id)}`
      : 'Choisir une arme principale', { art: primaryArt, skin: primaryW ? skinLabelOf(primaryW.id) : null, weaponId: primaryW?.id }),
    cardHtml('secondary', secondaryW ? secondaryW.name : 'Aucune', secondaryW
      ? `${categoryOf(secondaryW.id)} · Niv. ${prof.weaponLevel(secondaryW.id)}`
      : 'Pistolet USP par défaut en jeu', { art: secondaryArt, skin: secondaryW ? skinLabelOf(secondaryW.id) : null, weaponId: secondaryW?.id }),
    cardHtml('lethal', lethalLabel, lo.lethal === 'he'
      ? 'Grenade explosive à lancer'
      : lo.lethal === 'mine' ? 'Mine de proximité à poser' : 'Aucun équipement létal'),
    cardHtml('tactical', tacticalLabel, lo.tactical === 'flash' ? 'Éblouit les ennemis proches' : 'Aucun équipement tactique'),
    cardHtml('plates', `${lo.plates || 0} plaque${(lo.plates || 0) > 1 ? 's' : ''}`, 'Plaques d’armure au déploiement'),
    cardHtml('perk', perkObj?.name || 'Aucun', perkObj?.desc || 'Aucun bonus', {}),
  ].join('');

  // --- Sélecteur visuel de l'emplacement actif ---
  let pickerHtml = '';
  if (edit) {
    let optionsHtml = '';
    const oCard = (value, name, sub, opts = {}) => `
      <button class="wz-lo-option${opts.active ? ' active' : ''}" data-lo-option="${value}"${opts.disabled ? ' disabled' : ''}>
        ${opts.art ? `<span class="wz-lo-option-art" style="background-image:url(${opts.art})"></span>`
          : `<span class="wz-lo-option-art">${opts.icon || '•'}</span>`}
        <span class="wz-lo-option-name">${name}</span>
        <span class="wz-lo-option-sub">${sub}</span>
      </button>`;
    if (edit === 'primary' || edit === 'secondary') {
      const role = edit;
      const all = Object.values(WEAPONS);
      optionsHtml += oCard('', 'Aucune', role === 'secondary' ? 'Pistolet de secours (USP) par défaut en jeu' : 'Emplacement vide',
        { active: !lo[role], icon: '∅' });
      const addWeaponOption = (w) => {
        const unlocked = prof.weaponUnlocked(w.id);
        const isActive = lo[role] === w.id;
        const cat = LOADOUT_CAT_LABELS[this._weaponCategoryOf(w)] || (w.category || 'ARME').toUpperCase();
        const sub = unlocked
          ? `${cat} · Niv. ${prof.weaponLevel(w.id)} · Skin : ${skinLabelOf(w.id)}`
          : `Niv. ${weaponUnlockLevel(w.id)} joueur requis`;
        const art = unlocked ? this._getLoadoutWeaponArt(w.id) : null;
        optionsHtml += oCard(w.id, w.name, sub, { active: isActive, disabled: !unlocked, art, icon: '—' });
      };
      if (role === 'primary') {
        all.filter((w) => w.slot === 1).forEach(addWeaponOption);
      } else {
        all.filter((w) => w.slot === 2).forEach(addWeaponOption);
        const snipers = all.filter((w) => prof.canEquipLoadoutRole(w.id, 'secondary') && w.slot !== 2);
        if (snipers.length) {
          optionsHtml += '<div class="wz-lo-options-sep">FUSILS SNIPERS — AUTORISÉS EN ARME SECONDAIRE</div>';
          snipers.forEach(addWeaponOption);
        }
      }
    } else if (edit === 'lethal') {
      const opts = [
        ['', 'Aucun', 'Aucun équipement létal', '∅'],
        ['he', 'Grenade HE', 'Dégâts explosifs à l’impact', '✹'],
        ['mine', 'Mine de proximité', 'Piège à déclenchement automatique', '◎'],
      ];
      for (const [val, name, sub, icon] of opts) {
        optionsHtml += oCard(val, name, sub, { active: (lo.lethal || '') === val, icon });
      }
    } else if (edit === 'tactical') {
      const opts = [
        ['', 'Aucun', 'Aucun équipement tactique', '∅'],
        ['flash', 'Flashbang', 'Éblouit les ennemis proches', '✺'],
      ];
      for (const [val, name, sub, icon] of opts) {
        optionsHtml += oCard(val, name, sub, { active: (lo.tactical || '') === val, icon });
      }
    } else if (edit === 'plates') {
      for (const n of [0, 1, 2, 3]) {
        const sub = n === 0 ? 'Aucune plaque au déploiement' : `${n} plaque${n > 1 ? 's' : ''} d’armure au déploiement`;
        optionsHtml += oCard(String(n), `${n} plaque${n > 1 ? 's' : ''}`, sub, { active: (lo.plates || 0) === n, icon: '▣' });
      }
    } else if (edit === 'perk') {
      for (const p of PERKS) {
        const unlocked = prof.perkUnlocked(p.id);
        const sub = unlocked ? (p.desc || '') : `Niv. joueur ${p.unlockLevel} requis`;
        optionsHtml += oCard(p.id, p.name, sub, { active: (lo.perk || 'none') === p.id, disabled: !unlocked, icon: '✦' });
      }
    }
    const compact = edit !== 'primary' && edit !== 'secondary';
    pickerHtml = `
      <div class="wz-lo-picker">
        <div class="wz-lo-picker-head">
          <span class="wz-lo-picker-title">CHOISIR — ${LOADOUT_SLOT_LABELS[edit]}</span>
          <button id="wz-lo-close" class="wz-mini-btn ghost">✕ FERMER</button>
        </div>
        <div class="wz-lo-options${compact ? ' wz-lo-options-compact' : ''}">${optionsHtml}</div>
      </div>`;
  }

  root.innerHTML = `
    <div class="wz-loadout-layout">
      <aside class="wz-loadout-side">
        <div class="wz-loadout-side-title">VOS LOADOUTS</div>
        <div class="wz-loadout-slots">${slotBtns}</div>
      </aside>
      <div class="wz-loadout-editor">
        <div class="wz-loadout-editor-head">
          <div>
            <div class="wz-panel-label">LOADOUT ${active + 1} — ${lo.name || `Loadout ${active + 1}`}</div>
            <p class="wz-muted">Cliquez sur un emplacement pour choisir votre arme, votre équipement ou votre perk. Cliquez sur une <b>arme équipée</b> pour ouvrir sa vue 3D : onglets <b>Composants</b> et <b>Camos</b>.</p>
            <p class="wz-muted wz-gp-hint">Manette : A pour ouvrir un choix ou sélectionner, B pour fermer le choix.</p>
          </div>
        </div>
        ${pickerHtml}
        <div class="wz-lo-grid">${cardsHtml}</div>
      </div>
    </div>`;

  for (const b of root.querySelectorAll('.wz-loadout-slot')) {
    b.addEventListener('click', () => {
      prof.setActiveLoadout(parseInt(b.dataset.slot, 10));
      this._loadoutEditSlot = null;
      this._renderLoadoutTab();
      this._refreshLobbyHeader();
    });
  }
  for (const btn of root.querySelectorAll('.wz-lo-change-btn')) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const slot = btn.dataset.loChange;
      if (slot !== 'primary' && slot !== 'secondary') return;
      this._loadoutPimpWeapon = null;
      this._loadoutPimpSlot = null;
      this._loadoutEditSlot = slot;
      this._renderLoadoutTab();
    });
  }
  for (const card of root.querySelectorAll('.wz-lo-card')) {
    card.addEventListener('click', () => {
      const key = card.dataset.loSlot;
      if ((key === 'primary' || key === 'secondary') && lo[key] && WEAPONS[lo[key]]) {
        this._loadoutPimpSlot = key;
        this._loadoutPimpWeapon = lo[key];
        this._loadoutPimpTab = 'attachments';
        this._loadoutEditSlot = null;
        this._renderLoadoutTab();
        return;
      }
      this._loadoutEditSlot = this._loadoutEditSlot === key ? null : key;
      this._renderLoadoutTab();
    });
  }
  $('wz-lo-close')?.addEventListener('click', () => {
    this._loadoutEditSlot = null;
    this._renderLoadoutTab();
  });
  for (const opt of root.querySelectorAll('.wz-lo-option')) {
    opt.addEventListener('click', () => {
      if (opt.disabled || !edit) return;
      const value = opt.dataset.loOption || '';
      let changed = false;
      if (edit === 'primary' || edit === 'secondary') {
        changed = prof.setLoadoutWeapon(active, edit, value || null);
        if (changed) this._applyEquippedCosmetics();
      } else if (edit === 'lethal') {
        prof.updateLoadout(active, { lethal: value || null });
        changed = true;
      } else if (edit === 'tactical') {
        prof.updateLoadout(active, { tactical: value || null });
        changed = true;
      } else if (edit === 'plates') {
        prof.updateLoadout(active, { plates: parseInt(value, 10) || 0 });
        changed = true;
      } else if (edit === 'perk') {
        prof.updateLoadout(active, { perk: value || 'none' });
        changed = true;
      }
      if (!changed) return;
      this._loadoutEditSlot = null;
      this._renderLoadoutTab();
    });
  }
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
    ['all', 'TOUT'], ['skin', 'SKINS D\'ARME'], ['reticle', 'RÉTICULES'], ['boost', 'BOOSTS'],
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
  const pal = { skin: SKIN_HEXES[idx >= 0 ? idx % SKIN_HEXES.length : 0], hair: '#221a16', cloth: '#41524a', hat: '#ff8a2a' };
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
  else if (item.type === 'skin') url = this._renderWeaponThumb('ak47', item);
  else if (item.type === 'finish') url = this._renderWeaponThumb('ak47', item.color);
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
  ctx.strokeStyle = '#ffe2c4';
  ctx.fillStyle = '#ffe2c4';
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
  ctx.fillStyle = item.boost === 'xp2' ? '#ffd0a1' : '#ff7a8a';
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
  ctx.fillStyle = '#ff8a2a';
  ctx.fillRect(120, 34, 80, 112);
  ctx.fillStyle = '#2a3320';
  for (let i = 0; i < 5; i++) ctx.fillRect(130, 46 + i * 18, 60, 8);
  ctx.fillStyle = '#ffd0a1';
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

// Clone une arme de la vue FPS pour un aperçu (sans bras/mains simulés), avec
// son skin appliqué sur les composants ciblés.
StrikeArenaGame.prototype._makeWeaponPreviewClone = function (weaponId, skin) {
  const src = this.viewModel?.models?.[weaponId];
  if (!src) return null;
  try {
    const clone = src.clone(true);
    // Retire les bras / mains simulés : la boutique et le loadout ne doivent
    // afficher que l'arme (et le cadrage ne doit pas être décalé par les bras).
    const handParts = [];
    clone.traverse((o) => { if (o.userData?.handPart) handParts.push(o); });
    for (const o of handParts) o.parent?.remove(o);
    clone.traverse((o) => {
      o.visible = true;
      if (!o.isMesh || !o.material) return;
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => m.clone())
        : o.material.clone();
    });
    applyWeaponSkinToObject(clone, skin);
    return clone;
  } catch (err) {
    return null;
  }
};

// skinOrColor : objet skin ({ style, color, animated }) ou couleur hex simple.
StrikeArenaGame.prototype._renderWeaponThumb = function (weaponId, skinOrColor = null) {
  const skin = skinOrColor && typeof skinOrColor === 'object'
    ? skinOrColor
    : (skinOrColor != null ? { color: skinOrColor } : null);
  const clone = this._makeWeaponPreviewClone(weaponId, skin);
  if (!clone) return null;
  try {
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
  ctx.fillStyle = pal.hat !== '#ff8a2a' ? pal.hat : pal.hair;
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
  card.dataset.itemId = item.id;
  card.tabIndex = 0;
  card.style.setProperty('--rarity', rarity.color);

  const isAdmin = this.profile.isAdmin();
  const canAfford = isAdmin || this.profile.coins >= item.price;
  const priceHtml = isAdmin
    ? '<span class="wz-price wz-price-admin">GRATUIT</span>'
    : `<span class="wz-price"><span class="wz-coin"></span>${fmtCoins(item.price)}</span>`;
  const art = this._getItemArt(item);
  const stock = isBoost ? (this.profile.data.boosts?.[item.boost] || 0) : 0;
  const reqs = this._shopItemRequirements(item);
  const unmetReqs = reqs.filter((r) => !r.ok);
  const lockedByReq = (item.requires && !this.profile.owns(item.requires)) || unmetReqs.length > 0;
  let footer;
  if (isBoost) {
    footer = `${priceHtml}
       <button class="wz-mini-btn" data-act="buy" ${canAfford ? '' : 'disabled'}>${canAfford ? `ACHETER${stock ? ` (×${stock})` : ''}` : 'CRÉDITS'}</button>`;
  } else if (owned) {
    footer = isUpgrade
      ? '<span class="wz-tag">ACTIF</span>'
      : equipped
        ? '<span class="wz-tag">ÉQUIPÉ</span>'
        : '<button class="wz-mini-btn ghost" data-act="equip">ÉQUIPER</button>';
  } else {
    footer = `${priceHtml}
       <button class="wz-mini-btn" data-act="buy" ${canAfford && !lockedByReq ? '' : 'disabled'}>${lockedByReq ? 'VERROUILLÉ' : canAfford ? 'ACHETER' : 'CRÉDITS'}</button>`;
  }

  const desc = item.desc ? `<div class="wz-item-desc">${item.desc}</div>` : '';
  const reqHint = (!owned && unmetReqs.length)
    ? `<div class="wz-item-req">${this._shopItemRequirementsCompact(item)}</div>` : '';
  const libBtn = item.type === 'operator'
    ? `<button class="wz-lib-btn${this.profile.isInSkinLibrary(item.id) ? ' active' : ''}" data-act="lib" title="Bibliothèque de skins">${this.profile.isInSkinLibrary(item.id) ? '★' : '☆'}</button>`
    : '';
  card.innerHTML = `
    <div class="wz-item-art"${art ? ` style="background-image:url(${art})"` : ''}>${art ? '' : TYPE_GLYPH[item.type] || '◈'}${libBtn}<button class="wz-item-detail-btn" data-act="details" title="Ouvrir la fiche">DÉTAILS</button></div>
    <div class="wz-item-rarity"></div>
    <div class="wz-item-body">
      <div class="wz-item-type">${TYPE_LABEL[item.type] || ''} • ${rarity.label}</div>
      <div class="wz-item-name">${item.name}</div>
      ${desc}
      ${reqHint}
      <div class="wz-item-footer">${footer}</div>
    </div>`;

  card.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    this._openShopDetail(item.id);
  });
  card.addEventListener('keydown', (e) => {
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._openShopDetail(item.id);
    }
  });
  card.querySelector('[data-act="details"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    this._openShopDetail(item.id);
  });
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

// ---------------------------------------------------------------------------
// Fiche article boutique (page de présentation + aperçu 3D interactif)
// ---------------------------------------------------------------------------
const SHOP_PREVIEW_WEAPONS = ['ak47', 'ar_m4a1', 'awp', 'mp5', 'usp'];

StrikeArenaGame.prototype._shopItemRequirements = function (item) {
  return this.profile?.shopItemRequirementState?.(item) || [];
};

StrikeArenaGame.prototype._shopItemRequirementsCompact = function (item) {
  const unmet = this._shopItemRequirements(item).filter((r) => !r.ok);
  if (!unmet.length) return '';
  return unmet.map((r) => {
    if (r.key === 'level') return `Niv. ${r.goal}`;
    const short = { kills: 'élim.', headshots: 'têtes', wins: 'victoires', matches: 'parties' }[r.key] || r.key;
    return `${r.goal} ${short}`;
  }).join(' / ');
};

StrikeArenaGame.prototype._openShopDetail = function (itemId) {
  const item = ITEM_BY_ID.get(itemId);
  if (!item || !this.profile) return;
  if (!this._shopDetailItem) {
    const content = document.querySelector('.wz-content');
    this._shopScrollBeforeDetail = content ? content.scrollTop : 0;
  }
  this._shopDetailItem = item;
  if (!this._shopDetailWeapon) this._shopDetailWeapon = 'ak47';
  document.getElementById('wz-tab-shop')?.classList.add('shop-detail-open');
  $('wz-shop-detail')?.classList.remove('hidden');
  if (!this._shopDetailKeyHandler) {
    this._shopDetailKeyHandler = (e) => {
      if (!this._shopDetailItem) return;
      if (e.code === 'Escape' || e.code === 'Backspace') {
        e.preventDefault();
        this._closeShopDetail({ restoreFocus: true });
      }
    };
    window.addEventListener('keydown', this._shopDetailKeyHandler);
  }
  this._renderShopDetail();
  const content = document.querySelector('.wz-content');
  if (content) content.scrollTop = 0;
};

StrikeArenaGame.prototype._closeShopDetail = function (opts = {}) {
  const item = this._shopDetailItem;
  if (!item) return;
  this._shopDetailItem = null;
  const v = this._shopViewer;
  if (v) {
    v.item = null;
    if (v.raf) { cancelAnimationFrame(v.raf); v.raf = 0; }
  }
  document.getElementById('wz-tab-shop')?.classList.remove('shop-detail-open');
  $('wz-shop-detail')?.classList.add('hidden');
  if (this._shopDetailKeyHandler) {
    window.removeEventListener('keydown', this._shopDetailKeyHandler);
    this._shopDetailKeyHandler = null;
  }
  if (!opts.silent) {
    const content = document.querySelector('.wz-content');
    if (content) content.scrollTop = this._shopScrollBeforeDetail || 0;
  }
  if (opts.restoreFocus) {
    const btn = document.querySelector(`#wz-shop-grid .wz-item-card[data-item-id="${item.id}"] [data-act="details"]`);
    btn?.focus?.({ preventScroll: true });
  }
};

StrikeArenaGame.prototype._refreshShopAfterDetailAction = function (applyCosmetics = true) {
  if (applyCosmetics) this._applyEquippedCosmetics();
  this._refreshLobbyHeader();
  this._renderShop();
  this._renderShopDetail();
};

StrikeArenaGame.prototype._shopItemFacts = function (item, state = {}) {
  const facts = [];
  const reqs = state.reqs || [];
  if (item.type === 'skin') {
    const texLabels = {
      sand: 'Aspect sable naturel, granuleux et mat.',
      forest: 'Feuillage forestier dense et organique.',
      jungle: 'Camouflage tropical vert, brun et sable.',
      snow: 'Camouflage hivernal noir, gris et blanc.',
      manga: 'Planches illustrées noir, blanc et rouge.',
      cyberpunk: 'Néons rose et cyan sur fond sombre, cité futuriste et démon stylisé.',
      sakura: 'Cerisiers en fleurs, montagne enneigée et pagode sous une lune rose.',
      horror: 'Crâne, barbelés, mains ensanglantées et griffures sur un béton sombre.',
      retro_gaming: 'Pixel art rétro-gaming sur grille sombre : envahisseurs, fantômes, manettes, console portable, cœurs, étoiles et zigzags néon cyan et magenta.',
      gold: 'Reflets métalliques dorés et brossés.',
      diamond: 'Éclats cristallins scintillants avec reflets lumineux.',
      elite_commando: 'Carbone noir et or avec emblème commando et liserés dorés lumineux.',
      elite_sniper: 'Marbre noir et or avec emblème de tireur d’élite et liserés dorés lumineux.',
      carbon: 'Tissage carbone sombre et régulier.',
      camo: 'Motif camouflage boisé vert et brun.',
      neon: 'Circuits néon animés cyan et magenta.',
      rainbow: 'Dégradé arc-en-ciel animé et lumineux.',
    };
    facts.push({ label: 'Type', value: 'Skin d’arme — appliqué aux pièces métalliques et au chargeur uniquement (bois, plastique/crosses/poignées, verre, mains et accessoires conservés).' });
    if (texLabels[item.style]) facts.push({ label: 'Texture', value: texLabels[item.style] });
    const fxLabels = {
      horror: 'Fumée noire en particules, braises rouge sombre et sceaux démoniaques rougeoyants autour de l’arme ; lueur rouge démoniaque vacillante sur le sang.',
      gold: 'Éclats dorés scintillants autour de l’arme.',
      diamond: 'Étincelles blanches et bleutées autour de l’arme.',
      elite_commando: 'Braises dorées discrètes autour de l’arme.',
      elite_sniper: 'Braises dorées discrètes autour de l’arme ; petit écran doré collé à gauche de la culasse affichant le nombre d’éliminations, avec un smiley souriant animé à chaque élimination avant de revenir au compteur.',
      neon: 'Étincelles cyan, magenta et vertes autour de l’arme.',
      cyberpunk: 'Étincelles rose et cyan autour de l’arme ; à chaque élimination, un petit démon néon danse sur la culasse et la cible disparaît dans un rayon laser néon.',
      manga: 'Idéogrammes japonais (rêve, âme, vent, lune, fleur, dragon…) flottant autour de l’arme.',
      retro_gaming: 'Petits cœurs, étoiles et envahisseurs pixelisés (style arcade 8-bit) qui flottent et scintillent autour de l’arme.',
    };
    if (fxLabels[item.style]) facts.push({ label: 'Effets animés', value: fxLabels[item.style] });
    if (item.voice) facts.push({ label: 'Arme possédée', value: 'Skin parlant avec voix démoniaques (pitch abaissé, growl, échos) en français ou en anglais selon la langue du jeu — « Je recharge ! », « Boum boum, t’es mort ! », « Plus de munitions ! » et « C’est parti ! ».' });
    facts.push({ label: 'Application', value: 'Équipé dans la boutique, il sert de skin par défaut aux armes métalliques de votre loadout actif qui n’ont pas de skin individuel ; dans le loadout, cliquez sur une arme équipée puis ouvrez l’onglet Camos pour choisir un skin différent pour chaque arme achetée (par ex. AK-47 et pistolet). Jamais appliqué au pistolet de début, au butin ni aux armes achetées en partie.' });
  } else if (item.type === 'reticle') {
    facts.push({ label: 'Type', value: 'Réticule dynamique — les formes s’écartent selon la dispersion.' });
    facts.push({ label: 'Utilisation', value: 'Réticule global en boutique + composant de visée par arme dans le loadout (vue 3D de l’arme, onglet Composants).' });
  } else if (item.type === 'boost') {
    facts.push({ label: 'Stock actuel', value: `${state.stock || 0} utilisation${(state.stock || 0) > 1 ? 's' : ''}` });
    facts.push({ label: 'Consommation', value: 'Utilisé automatiquement au début de la prochaine partie.' });
  } else if (item.type === 'mag') {
    facts.push({ label: 'Application', value: 'Permanent et automatique — uniquement sur les armes de votre loadout (butin et bots inchangés).' });
    if (item.requires) facts.push({ label: 'Prérequis', value: `${ITEM_BY_ID.get(item.requires)?.name || item.requires}${this.profile.owns(item.requires) ? ' (possédé)' : ' (non possédé)'}` });
  } else if (item.type === 'operator') {
    facts.push({ label: 'Type', value: 'Opérateur jouable — personnalisation de la caserne.' });
    facts.push({ label: 'Bibliothèque', value: 'Ajoutez-le à votre bibliothèque de skins pour le retrouver dans l’onglet Opérateurs.' });
  } else if (item.type === 'card') {
    facts.push({ label: 'Type', value: 'Carte de visite affichée sur votre profil.' });
  } else if (item.type === 'finish') {
    facts.push({ label: 'Type', value: 'Finition d’arme appliquée aux composants ciblés.' });
  }
  if (reqs.length) {
    const parts = reqs.map((r) => `${r.label} : ${r.current}/${r.goal}${r.ok ? ' ✓' : ''}`);
    facts.push({ label: 'Déblocage', value: parts.join(' · ') });
  }
  return facts;
};

StrikeArenaGame.prototype._renderShopDetail = function () {
  const item = this._shopDetailItem;
  const prof = this.profile;
  if (!item || !prof) return;
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  const detail = $('wz-shop-detail');
  if (!detail) return;
  detail.style.setProperty('--rarity', rarity.color);
  const kicker = $('wz-shop-detail-kicker');
  if (kicker) kicker.textContent = `BOUTIQUE / ${TYPE_LABEL[item.type] || 'ARTICLE'}`;
  const stage = $('wz-shop-detail-stage');
  if (stage) stage.style.setProperty('--rarity', rarity.color);
  const isWeapon3D = item.type === 'skin' || item.type === 'finish';
  const art = $('wz-shop-detail-art');
  const canvas = $('wz-shop-3d');
  const hint = $('wz-shop-detail-hint');
  let viewerOk = false;
  if (isWeapon3D) {
    let weaponId = SHOP_PREVIEW_WEAPONS.includes(this._shopDetailWeapon) ? this._shopDetailWeapon : 'ak47';
    if (!WEAPONS[weaponId] || !this.viewModel?.models?.[weaponId]) weaponId = 'ak47';
    this._shopDetailWeapon = weaponId;
    viewerOk = !!this._setShopViewerModel(item, weaponId);
  }
  if (viewerOk) {
    if (this._shopViewer) this._shopViewer.item = item;
    art?.classList.add('hidden');
    canvas?.classList.remove('hidden');
    hint?.classList.remove('hidden');
    this._resizeShopViewer();
    this._startShopViewerLoop();
  } else {
    const v = this._shopViewer;
    if (v) {
      v.item = null;
      if (v.raf) { cancelAnimationFrame(v.raf); v.raf = 0; }
    }
    canvas?.classList.add('hidden');
    hint?.classList.add('hidden');
    if (art) {
      art.classList.remove('hidden');
      const url = this._getItemArt(item);
      art.style.backgroundImage = url ? `url(${url})` : '';
      art.textContent = url ? '' : (TYPE_GLYPH[item.type] || '?');
    }
  }

  const isBoost = item.type === 'boost';
  const isUpgrade = item.type === 'mag';
  const isAdmin = prof.isAdmin();
  const owned = !isBoost && prof.owns(item.id);
  const equipped = owned && (isUpgrade || this._equippedSlotFor(item));
  const canAfford = isAdmin || prof.coins >= item.price;
  const detailPriceHtml = isAdmin
    ? '<span class="wz-price wz-price-admin">GRATUIT</span>'
    : `<span class="wz-price wz-shop-detail-price"><span class="wz-coin"></span>${fmtCoins(item.price)}</span>`;
  const reqs = this._shopItemRequirements(item);
  const lockedByReq = (item.requires && !prof.owns(item.requires)) || reqs.some((r) => !r.ok);
  const stock = isBoost ? (prof.data.boosts?.[item.boost] || 0) : 0;
  const facts = this._shopItemFacts(item, { stock, reqs });
  let actionHtml = '';
  if (isBoost) {
    actionHtml = `<button class="wz-mini-btn" data-act="buy" ${canAfford ? '' : 'disabled'}>${canAfford ? `ACHETER${stock ? ` (×${stock})` : ''}` : 'CRÉDITS'}</button>`;
  } else if (owned) {
    actionHtml = isUpgrade
      ? '<span class="wz-tag">ACTIF</span>'
      : equipped
        ? '<span class="wz-tag">ÉQUIPÉ</span>'
        : '<button class="wz-mini-btn" data-act="equip">ÉQUIPER</button>';
  } else {
    actionHtml = `<button class="wz-mini-btn" data-act="buy" ${canAfford && !lockedByReq ? '' : 'disabled'}>${lockedByReq ? 'VERROUILLÉ' : canAfford ? 'ACHETER' : 'CRÉDITS'}</button>`;
  }
  const libHtml = item.type === 'operator'
    ? `<button class="wz-mini-btn ghost" data-act="lib">${prof.isInSkinLibrary(item.id) ? '★ RETIRER DE LA BIBLIOTHÈQUE' : '★ BIBLIOTHÈQUE DE SKINS'}</button>`
    : '';
  const previewHtml = viewerOk ? `
    <div class="wz-shop-detail-preview">
      <div class="wz-panel-label">APERÇU 3D INTERACTIF — CHOISIR L'ARME</div>
      <div class="wz-shop-detail-chips">
        ${SHOP_PREVIEW_WEAPONS.filter((id) => !!WEAPONS[id] && !!this.viewModel?.models?.[id]).map((id) => `
          <button class="wz-mini-btn ghost wz-preview-chip${this._shopDetailWeapon === id ? ' active' : ''}" data-preview-weapon="${id}">${WEAPONS[id].name}</button>`).join('')}
      </div>
    </div>` : '';
  const info = $('wz-shop-detail-info');
  if (!info) return;
  info.innerHTML = `
    <div class="wz-shop-detail-type">${TYPE_LABEL[item.type] || 'ARTICLE'} • ${rarity.label}</div>
    <h3 class="wz-shop-detail-name">${item.name}</h3>
    <div class="wz-shop-detail-rarity"></div>
    <div class="wz-shop-detail-actions">
      ${!owned || isBoost ? detailPriceHtml : `<span class="wz-tag owned">${isUpgrade ? 'PERMANENT' : 'POSSÉDÉ'}</span>`}
      <div class="wz-shop-detail-buttons">${libHtml}${actionHtml}</div>
    </div>
    ${item.desc ? `<p class="wz-shop-detail-desc">${item.desc}</p>` : ''}
    ${previewHtml}
    <div class="wz-shop-detail-facts">
      ${facts.map((f) => `<div class="wz-shop-detail-fact"><b>${f.label}</b><span>${f.value}</span></div>`).join('')}
    </div>`;

  info.querySelector('[data-act="buy"]')?.addEventListener('click', () => {
    if (!this.profile.buy(item.id)) return;
    if (!isBoost && !isUpgrade) this.profile.equip(item.id);
    this.audio.playBuy();
    this._refreshShopAfterDetailAction();
  });
  info.querySelector('[data-act="equip"]')?.addEventListener('click', () => {
    if (!this.profile.equip(item.id)) return;
    this.audio.playBuy();
    this._refreshShopAfterDetailAction();
  });
  info.querySelector('[data-act="lib"]')?.addEventListener('click', () => {
    this.profile.toggleSkinLibrary(item.id);
    this._refreshShopAfterDetailAction(false);
  });
  for (const chip of info.querySelectorAll('[data-preview-weapon]')) {
    chip.addEventListener('click', () => {
      const id = chip.dataset.previewWeapon;
      if (!id || id === this._shopDetailWeapon) return;
      this._shopDetailWeapon = id;
      this._renderShopDetail();
    });
  }
};

StrikeArenaGame.prototype._createWeaponViewer = function (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3d443d, 1.8));
  const key = new THREE.DirectionalLight(0xfff2d8, 2.2);
  key.position.set(1.6, 2.4, 1.8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc4ff, 1.5);
  rim.position.set(-1.8, 0.8, -1.4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7);
  fill.position.set(-0.6, -1.2, 1.5);
  scene.add(fill);
  const camera = new THREE.PerspectiveCamera(30, 1.2, 0.01, 20);
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YXZ';
  scene.add(pivot);
  const viewer = {
    renderer, scene, camera, pivot, canvas,
    model: null, item: null, weaponId: null, modelKey: null,
    rotY: Math.PI / 2 + 0.35, rotX: 0.14, zoom: 1, cameraDist: 1.95,
    dragging: false, lastX: 0, lastY: 0,
    raf: 0, lastTime: 0, width: 0, height: 0,
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!viewer.item) return;
    viewer.dragging = true;
    viewer.lastX = e.clientX;
    viewer.lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* tactile */ }
    canvas.classList.add('dragging');
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!viewer.dragging || !viewer.item) return;
    const dx = e.clientX - viewer.lastX;
    const dy = e.clientY - viewer.lastY;
    viewer.lastX = e.clientX;
    viewer.lastY = e.clientY;
    viewer.rotY += dx * 0.012;
    viewer.rotX = Math.max(-1.15, Math.min(1.15, viewer.rotX + dy * 0.009));
  });
  const endDrag = (e) => {
    if (!viewer.dragging) return;
    viewer.dragging = false;
    canvas.classList.remove('dragging');
    try { if (e?.pointerId != null) canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', () => {
    viewer.dragging = false;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('wheel', (e) => {
    if (!viewer.item) return;
    e.preventDefault();
    viewer.zoom = Math.max(0.65, Math.min(2.2, viewer.zoom * (e.deltaY > 0 ? 0.9 : 1.1)));
  }, { passive: false });
  canvas.addEventListener('dblclick', () => {
    if (!viewer.item) return;
    viewer.rotY = Math.PI / 2 + 0.35;
    viewer.rotX = 0.14;
    viewer.zoom = 1;
  });
  return viewer;
};

StrikeArenaGame.prototype._ensureShopViewer = function () {
  if (this._shopViewer) return this._shopViewer;
  const canvas = $('wz-shop-3d');
  if (!canvas) return null;
  try {
    this._shopViewer = this._createWeaponViewer(canvas);
    this._shopViewerResize = () => this._resizeShopViewer();
    window.addEventListener('resize', this._shopViewerResize);
    return this._shopViewer;
  } catch (err) {
    console.warn('Aperçu 3D boutique indisponible :', err);
    this._shopViewer = null;
    return null;
  }
};

StrikeArenaGame.prototype._ensureLoadoutViewer = function () {
  if (this._loadoutViewer) return this._loadoutViewer;
  try {
    const canvas = document.createElement('canvas');
    canvas.id = 'wz-loadout-3d';
    canvas.className = 'wz-loadout-3d';
    this._loadoutViewer = this._createWeaponViewer(canvas);
    this._loadoutViewer.cameraDist = 1.55;
    this._loadoutViewerResize = () => this._resizeLoadoutViewer();
    window.addEventListener('resize', this._loadoutViewerResize);
    return this._loadoutViewer;
  } catch (err) {
    console.warn('Aperçu 3D du loadout indisponible :', err);
    this._loadoutViewer = null;
    return null;
  }
};

StrikeArenaGame.prototype._resizeWeaponViewer = function (v) {
  if (!v) return;
  const canvas = v.canvas;
  if (!canvas.isConnected) return;
  if (canvas.classList.contains('hidden')) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return;
  const w = Math.max(2, Math.round(rect.width));
  const h = Math.max(2, Math.round(rect.height));
  if (v.width !== w || v.height !== h) {
    v.width = w;
    v.height = h;
    v.renderer.setSize(w, h, false);
    v.camera.aspect = w / h;
    v.camera.updateProjectionMatrix();
  }
};

StrikeArenaGame.prototype._resizeShopViewer = function () {
  this._resizeWeaponViewer(this._shopViewer);
};

StrikeArenaGame.prototype._resizeLoadoutViewer = function () {
  this._resizeWeaponViewer(this._loadoutViewer);
};

StrikeArenaGame.prototype._setWeaponViewerModel = function (v, skin, weaponId, modelKey) {
  if (!v) return false;
  if (v.model && v.modelKey === modelKey && v.weaponId === weaponId) return true;
  const clone = this._makeWeaponPreviewClone(weaponId, skin || { color: null });
  if (!clone) return false;
  try {
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    if (box.isEmpty()) return false;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    clone.position.sub(center);
    const holder = new THREE.Group();
    holder.add(clone);
    holder.scale.setScalar(1 / maxDim);
    if (v.model) v.pivot.remove(v.model);
    v.pivot.add(holder);
    v.model = holder;
    v.modelKey = modelKey;
    v.weaponId = weaponId;
    v.rotY = Math.PI / 2 + 0.35;
    v.rotX = 0.14;
    v.zoom = 1;
    return true;
  } catch (err) {
    return false;
  }
};

StrikeArenaGame.prototype._setShopViewerModel = function (item, weaponId) {
  const v = this._ensureShopViewer();
  if (!v) return false;
  if (v.item === item && v.weaponId === weaponId && v.model) return true;
  const skin = item.type === 'skin' ? item : { color: item.color ?? null };
  const ok = this._setWeaponViewerModel(v, skin, weaponId, `shop|${weaponId}|${item.id || item.style || ''}`);
  if (ok) v.item = item;
  return ok;
};

StrikeArenaGame.prototype._setLoadoutViewerModel = function (weaponId, skin) {
  const v = this._ensureLoadoutViewer();
  if (!v) return false;
  const skinKey = skin ? (skin.id || skin.style || skin.color || 'standard') : 'standard';
  const atts = (this.profile?.data?.attachments?.[weaponId] || []).slice().sort().join(',');
  const ok = this._setWeaponViewerModel(v, skin, weaponId, `loadout|${weaponId}|${skinKey}|${atts}`);
  if (ok) v.item = skin || { color: null };
  return ok;
};

StrikeArenaGame.prototype._startWeaponViewerLoop = function (v, isActive) {
  if (!v || v.raf) return;
  v.lastTime = performance.now();
  const tick = (now) => {
    v.raf = 0;
    if (!isActive()) return;
    const dt = Math.min(0.05, Math.max(0, (now - v.lastTime) / 1000));
    v.lastTime = now;
    this._resizeWeaponViewer(v);
    updateWeaponSkinAnimations(dt);
    v.pivot.rotation.x = v.rotX;
    v.pivot.rotation.y = v.rotY;
    v.pivot.rotation.z = 0;
    v.camera.position.set(0, 0.05, v.cameraDist / v.zoom);
    v.camera.lookAt(0, 0, 0);
    v.renderer.render(v.scene, v.camera);
    v.raf = requestAnimationFrame(tick);
  };
  v.raf = requestAnimationFrame(tick);
};

StrikeArenaGame.prototype._startShopViewerLoop = function () {
  const v = this._shopViewer;
  if (!v) return;
  this._startWeaponViewerLoop(v, () => !!(this._shopDetailItem && v.item && this.screen === 'menu'));
};

StrikeArenaGame.prototype._startLoadoutViewerLoop = function () {
  const v = this._loadoutViewer;
  if (!v) return;
  this._startWeaponViewerLoop(v, () => !!(this._loadoutPimpWeapon && this._lobbyTab === 'loadout' && this.screen === 'menu' && v.item));
};

StrikeArenaGame.prototype._stopLoadoutViewer = function () {
  const v = this._loadoutViewer;
  if (!v) return;
  v.item = null;
  if (v.raf) { cancelAnimationFrame(v.raf); v.raf = 0; }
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
  setWeaponSkinKillCount(this.profile?.stats?.kills || 0);
  const eq = this.profile?.data?.equipped || {};
  // Réticule équipé (boutique) : attribut data-reticle sur le HUD
  this._applyReticleToHud(eq.reticle || 'ret_default');
  // Accessoires montés sur les armes (loadout) — le chargeur amélioré
  // n'est appliqué qu'aux armes du loadout en partie.
  const loadout = this.profile?.data?.attachments || {};
  applyAttachmentLoadout(loadout);
  this.viewModel?.setAttachmentLoadout?.(loadout);
  // Skins d'arme : le skin boutique équipé ne s'applique qu'aux armes du
  // loadout actif ; les autres gardent leur camouflage XP (standard par défaut).
  const activeLo = this.profile?.getActiveLoadout?.() || {};
  const loadoutIds = new Set([activeLo.primary, activeLo.secondary].filter(Boolean));
  for (const id of Object.keys(this.viewModel?.models || {})) {
    const skin = this.profile?.weaponSkinFor?.(id, { loadout: loadoutIds.has(id) }) ?? null;
    this.viewModel?.applyWeaponSkin?.(id, skin);
  }
};

// ---------------------------------------------------------------------------
// Loadout — vue arme façon Warzone : description, specs, aperçu 3D interactif
// et deux onglets (COMPOSANTS : accessoires + réticule, CAMOS : skins & camos)
// ---------------------------------------------------------------------------
StrikeArenaGame.prototype._weaponCategoryOf = function (w) {
  if (!w) return 'melee';
  if (w.id && String(w.id).startsWith('rev_')) return 'revolver';
  return (w.category === 'knife' || w.category === 'melee') ? 'melee' : (w.category || 'rifle');
};

StrikeArenaGame.prototype._getWeaponShopSkinArt = function (weaponId, skin) {
  this._weaponSkinArtCache ||= new Map();
  const key = `${weaponId}|${skin.id}`;
  if (this._weaponSkinArtCache.has(key)) return this._weaponSkinArtCache.get(key);
  const url = this._renderWeaponThumb(weaponId, skin);
  this._weaponSkinArtCache.set(key, url);
  return url;
};

StrikeArenaGame.prototype._renderLoadoutWeaponView = function () {
  const prof = this.profile;
  const detailRoot = $('wz-loadout-pimp-detail');
  if (!prof || !detailRoot) return;
  const w = WEAPONS[this._loadoutPimpWeapon];
  if (!w) return;

  // Focus manette à restaurer après reconstruction du DOM
  const prevFocus = document.querySelector('.gp-focus');
  let prevSel = null;
  if (prevFocus) {
    if (prevFocus.id) prevSel = `#${prevFocus.id}`;
    else if (prevFocus.dataset.lotab) prevSel = `.wz-loadout-tab[data-lotab="${prevFocus.dataset.lotab}"]`;
    else if (prevFocus.dataset.att) prevSel = `.wz-attach-btn[data-att="${prevFocus.dataset.att}"]`;
    else if (prevFocus.dataset.shopskin) prevSel = `.wz-shopskin-btn[data-shopskin="${prevFocus.dataset.shopskin}"]`;
    else if (prevFocus.dataset.camo) prevSel = `.wz-camo-btn[data-camo="${prevFocus.dataset.camo}"]`;
    else if (prevFocus.dataset.reticle) prevSel = `.wz-reticle-btn[data-reticle="${prevFocus.dataset.reticle}"]`;
  }

  const lo = prof.getActiveLoadout();
  const activeSlot = this._loadoutPimpSlot || (lo.primary === w.id ? 'primary' : lo.secondary === w.id ? 'secondary' : null);
  const unlocked = prof.weaponUnlocked(w.id);
  const reqLevel = weaponUnlockLevel(w.id);
  const rpm = w.fireRate > 0 ? Math.round(60 / w.fireRate) : 0;
  const weaponLevel = prof.weaponLevel(w.id) || 1;
  const wlp = prof.weaponLevelProgress(w.id) || { level: 1, from: 0, to: 120, current: 0, ratio: 0 };
  const ammoType = w.ammoType ? AMMO_TYPES[w.ammoType] : null;
  const catLabel = {
    rifle: 'FUSIL D’ASSAUT', smg: 'PISTOLET MITRAILLEUR', pistol: 'PISTOLET',
    revolver: 'REVOLVER', shotgun: 'FUSIL À POMPE', sniper: 'FUSIL DE PRÉCISION', melee: 'MÊLÉE',
  }[this._weaponCategoryOf(w)] || (w.category || 'ARME').toUpperCase();
  const slotLabel = activeSlot === 'primary' ? 'ARME PRINCIPALE'
    : activeSlot === 'secondary' ? 'ARME SECONDAIRE'
    : (w.slot === 1 ? 'PRINCIPALE' : w.slot === 2 ? 'SECONDAIRE' : 'MÊLÉE');
  const lockHtml = unlocked ? '' : `<div class="wz-lock-banner">🔒 Débloquée au niveau joueur ${reqLevel} (vous êtes niveau ${prof.level})</div>`;

  const statRow = (label, val, max, display) => `
    <div class="wz-stat">
      <span>${label}</span>
      <div class="wz-stat-bar"><div class="wz-stat-fill" style="width:${barPct(val, max)}"></div></div>
      <span class="wz-stat-val">${display ?? Math.round(val)}</span>
    </div>`;

  // Style effectif pour l'aperçu 3D (skin boutique par arme/global ou camouflage XP)
  const hasPerWeapon = !!prof.data.weaponSkins?.[w.id];
  const previewLoadout = prof.weaponInActiveLoadout(w.id) || hasPerWeapon;
  const effectiveSkin = prof.weaponSkinFor(w.id, { loadout: previewLoadout });
  const effectiveSkinName = effectiveSkin && effectiveSkin.id !== 'skin_standard' ? effectiveSkin.name : 'Finition standard';

  // --- Onglet CAMOS ---
  const ownedShopSkins = WEAPON_SHOP_SKINS.filter((s) => prof.owns(s.id));
  const camoSource = effectiveSkin && WEAPON_SKINS.some((s) => s.id === effectiveSkin.id) ? effectiveSkin.id : null;
  const shopSkinActiveId = effectiveSkin && WEAPON_SHOP_SKINS.some((s) => s.id === effectiveSkin.id) ? effectiveSkin.id : null;
  const perSkinChoice = prof.data.weaponSkins?.[w.id];
  const inheritActive = !perSkinChoice;
  const noneActive = perSkinChoice === 'none' && (!effectiveSkin || effectiveSkin.id === 'skin_standard');
  const shopSkinsHtml = ownedShopSkins.length ? `
    <div class="wz-shopskin-grid">
      <button class="wz-shopskin-btn wz-shopskin-none${inheritActive ? ' active' : ''}" data-shopskin="inherit" title="Utiliser le skin boutique par défaut du loadout">
        <span class="wz-shopskin-thumb wz-shopskin-thumb-none">↺</span>
        <span>Par défaut</span>
        <small>${inheritActive ? 'ACTIF' : 'SKIN DU LOADOUT'}</small>
      </button>
      <button class="wz-shopskin-btn wz-shopskin-none${noneActive ? ' active' : ''}" data-shopskin="none">
        <span class="wz-shopskin-thumb wz-shopskin-thumb-none">✕</span>
        <span>Aucun skin</span>
        <small>${noneActive ? 'ACTIF' : 'RETIRER'}</small>
      </button>
      ${ownedShopSkins.map((s) => {
        const active = shopSkinActiveId === s.id;
        const art = this._getWeaponShopSkinArt(w.id, s);
        return `<button class="wz-shopskin-btn${active ? ' active' : ''}" data-shopskin="${s.id}" title="${s.desc || ''}"${unlocked ? '' : ' disabled'}>
          <span class="wz-shopskin-thumb"${art ? ` style="background-image:url(${art})"` : ''}></span>
          <span>${s.name}</span>
          <small>${active ? 'ÉQUIPÉ' : 'APPLIQUER'}</small>
        </button>`;
      }).join('')}
    </div>` : `<p class="wz-muted">Aucun skin d’arme acheté pour le moment — direction la Boutique pour en débloquer.</p>`;
  const camoHtml = `
    <div class="wz-camo-grid">
      ${WEAPON_SKINS.map((s) => {
        const camoOk = unlocked && prof.camoUnlocked(w.id, s.id);
        const active = camoSource === s.id;
        const swatch = s.color != null ? '#' + new THREE.Color(s.color).getHexString() : '#8d9aa3';
        return `<button class="wz-camo-btn${active ? ' active' : ''}${camoOk ? '' : ' locked'}" data-camo="${s.id}"${camoOk ? '' : ' disabled'}>
          <span class="wz-camo-swatch" style="background:${swatch}"></span>
          <span>${s.name}</span>
          <small>${camoOk ? (active ? 'ÉQUIPÉ' : 'Niv. ' + s.unlockLevel) : `Niv. ${s.unlockLevel}`}</small>
        </button>`;
      }).join('')}
    </div>`;
  const camosTab = `
    <div class="wz-armory-section">
      <div class="wz-panel-label">SKINS D'ARME ACHETÉS — PERSONNALISATION PAR ARME</div>
      ${shopSkinsHtml}
    </div>
    <div class="wz-armory-section">
      <div class="wz-panel-label">CAMOUFLAGES D'ARME — DÉBLOCABLES PAR NIVEAU D'ARME</div>
      ${camoHtml}
    </div>`;

  // --- Onglet COMPOSANTS : accessoires + réticule ---
  const slots = ATTACHMENTS_BY_CATEGORY[w.category] || [];
  const loadoutAtt = prof.data.attachments?.[w.id] || [];
  const attachedCount = loadoutAtt.filter((id) => ATTACHMENTS[id] && slots.includes(ATTACHMENTS[id].slot)).length;
  const attachHtml = slots.length ? `
    <div class="wz-attachments">
      ${slots.map((slot) => `
        <div class="wz-attach-row">
          <span class="wz-attach-slot">${ATTACHMENT_SLOTS[slot]}</span>
          <div class="wz-attach-list">
            ${Object.values(ATTACHMENTS).filter((a) => a.slot === slot).map((a) => {
              const locked = !unlocked || weaponLevel < (a.unlockLevel || 1);
              return `<button class="wz-mini-btn ghost wz-attach-btn${loadoutAtt.includes(a.id) ? ' active' : ''}" data-att="${a.id}"${locked ? ' disabled' : ''}>${a.name}${locked ? ` — Niv. ${a.unlockLevel}` : ''}</button>`;
            }).join('')}
          </div>
        </div>`).join('')}
    </div>` : '<p class="wz-muted">Aucun accessoire disponible pour cette arme.</p>';

  const canReticle = w.category !== 'melee' && w.category !== 'knife' && w.category !== 'launcher';
  const currentReticle = prof.weaponReticle(w.id);
  const reticlesHtml = canReticle ? `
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
    </div>` : '<p class="wz-muted">Réticule non modifiable pour cette arme.</p>';

  const componentsTab = `
    <div class="wz-armory-section">
      <div class="wz-panel-label">COMPOSANTS MONTABLES — UN PAR EMPLACEMENT</div>
      ${attachHtml}
    </div>
    <div class="wz-armory-section">
      <div class="wz-panel-label">RÉTICULE DE VISÉE</div>
      ${reticlesHtml}
    </div>`;

  const activeTab = this._loadoutPimpTab === 'skins' ? 'skins' : 'attachments';
  const tabContent = activeTab === 'skins' ? camosTab : componentsTab;
  const refresh = () => this._renderLoadoutWeaponView();

  detailRoot.innerHTML = `
    <div class="wz-loadout-weapon-head">
      <div class="wz-armory-title">
        <div class="wz-armory-sub">${catLabel} • ${slotLabel}${ammoType ? ` • MUNITIONS ${ammoType.name}` : ''}</div>
        <div class="wz-armory-name">${w.name}</div>
        ${w.desc ? `<p class="wz-loadout-weapon-desc">${w.desc}</p>` : ''}
        ${lockHtml}
      </div>
      <div class="wz-loadout-weapon-actions">
        <button id="wz-pimp-back" class="wz-mini-btn ghost">← RETOUR AU LOADOUT</button>
        <button id="wz-loadout-weapon-change" class="wz-mini-btn ghost">CHANGER D'ARME</button>
        <button id="wz-loadout-range" class="wz-mini-btn wz-open-range-btn" title="Tester l'arme au stand de tir">◎ STAND DE TIR</button>
      </div>
    </div>
    <div class="wz-loadout-weapon-main">
      <div class="wz-loadout-weapon-stage">
        <div id="wz-loadout-3d-host" class="wz-loadout-3d-host"></div>
        <div class="wz-loadout-3d-hint">Glissez pour pivoter · Molette pour zoomer · Double-clic pour réinitialiser</div>
        <div class="wz-armory-skin-now"><span>STYLE ACTIF</span><b>${effectiveSkinName}</b></div>
        <div class="wz-weapon-level">
          <span>NIV. ${wlp.level}</span>
          <div class="wz-xpbar"><div class="wz-xpfill" style="width:${Math.round(wlp.ratio * 100)}%"></div></div>
          <span>${wlp.current - wlp.from} / ${wlp.to - wlp.from} XP</span>
        </div>
        <div class="wz-armory-stats-col wz-loadout-stats-col">
          <div class="wz-panel-label">CARACTÉRISTIQUES</div>
          <div class="wz-stat-grid-2">
            ${statRow('DÉGÂTS', w.damage || 0, 140)}
            ${statRow('CADENCE', rpm, 700, `${rpm} c/min`)}
            ${statRow('CHARGEUR', w.magSize || 0, 35)}
            ${statRow('RÉSERVE', w.reserveAmmo || 0, 140)}
            ${statRow('MOBILITÉ', w.moveSpeedMult || 1, 1.2, `${Math.round((w.moveSpeedMult || 1) * 100)}%`)}
            ${statRow('PORTÉE', w.range || 0, 500, `${Math.round(w.range || 0)} m`)}
          </div>
          <div class="wz-loadout-specs">
            <span><b>MUNITIONS</b>${ammoType ? ammoType.name : '—'}</span>
            <span><b>MODE</b>${w.auto ? 'Automatique' : 'Semi-automatique'}</span>
            <span><b>TIR À LA TÊTE</b>×${w.headshotMult ?? 1}</span>
          </div>
        </div>
      </div>
      <div class="wz-loadout-weapon-panel">
        <div class="wz-loadout-tabs" role="tablist">
          <button class="wz-loadout-tab${activeTab === 'attachments' ? ' active' : ''}" data-lotab="attachments" role="tab">COMPOSANTS <small>${attachedCount}/${slots.length}</small></button>
          <button class="wz-loadout-tab${activeTab === 'skins' ? ' active' : ''}" data-lotab="skins" role="tab">CAMOS <small>${ownedShopSkins.length} skin${ownedShopSkins.length > 1 ? 's' : ''}</small></button>
        </div>
        <div class="wz-loadout-tab-panel">${tabContent}</div>
      </div>
    </div>`;

  // Aperçu 3D interactif (canvas persistant rattaché à cet emplacement)
  const host = detailRoot.querySelector('#wz-loadout-3d-host');
  const viewer = this._ensureLoadoutViewer();
  if (host && viewer) {
    host.appendChild(viewer.canvas);
    this._setLoadoutViewerModel(w.id, effectiveSkin);
    this._resizeLoadoutViewer();
    this._startLoadoutViewerLoop();
  } else if (host) {
    const url = this._renderWeaponThumb(w.id, effectiveSkin);
    if (url) host.style.backgroundImage = `url(${url})`;
  }

  const closeView = () => {
    this._stopLoadoutViewer();
    this._loadoutPimpWeapon = null;
    this._loadoutPimpSlot = null;
    this._loadoutEditSlot = null;
    this._renderLoadoutTab();
  };
  document.getElementById('wz-pimp-back')?.addEventListener('click', closeView);
  document.getElementById('wz-loadout-weapon-change')?.addEventListener('click', () => {
    const curLo = prof.getActiveLoadout();
    const slot = this._loadoutPimpSlot || (curLo.primary === w.id ? 'primary' : curLo.secondary === w.id ? 'secondary' : null);
    this._stopLoadoutViewer();
    this._loadoutPimpWeapon = null;
    this._loadoutPimpSlot = null;
    if (slot) this._loadoutEditSlot = slot;
    this._renderLoadoutTab();
  });
  document.getElementById('wz-loadout-range')?.addEventListener('click', () => this._openRange(w.id));
  for (const btn of detailRoot.querySelectorAll('.wz-loadout-tab')) {
    btn.addEventListener('click', () => {
      this._loadoutPimpTab = btn.dataset.lotab === 'skins' ? 'skins' : 'attachments';
      refresh();
    });
  }
  for (const btn of detailRoot.querySelectorAll('.wz-shopskin-btn')) {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const skinId = btn.dataset.shopskin;
      if (skinId === 'inherit') {
        if (!prof.resetWeaponSkinCustomization(w.id)) return;
      } else {
        if (skinId === 'none') prof.setWeaponCamo(w.id, 'skin_standard');
        if (!prof.setWeaponShopSkin(w.id, skinId)) return;
      }
      this.audio.playBuy();
      this._applyEquippedCosmetics();
      refresh();
    });
  }
  for (const btn of detailRoot.querySelectorAll('.wz-reticle-btn')) {
    btn.addEventListener('click', () => {
      const rId = btn.dataset.reticle;
      if (!rId || (!prof.owns(rId) && !prof.buy(rId))) return;
      if (!prof.setWeaponReticle(w.id, rId)) return;
      this.audio.playBuy();
      this._refreshLobbyHeader();
      refresh();
    });
  }
  for (const btn of detailRoot.querySelectorAll('.wz-attach-btn')) {
    btn.addEventListener('click', () => this._toggleAttachment(w.id, btn.dataset.att, refresh));
  }
  for (const btn of detailRoot.querySelectorAll('.wz-camo-btn')) {
    btn.addEventListener('click', () => {
      if (prof.setWeaponCamo(w.id, btn.dataset.camo)) {
        this.audio.playBuy();
        this._applyEquippedCosmetics();
        refresh();
      }
    });
  }
  if (prevSel) {
    const el = detailRoot.querySelector(prevSel) || document.querySelector(prevSel);
    if (el) this._gpFocusEl(el);
  }
};

// Monte / démonte un accessoire sur l'arme sélectionnée (un seul par emplacement)
StrikeArenaGame.prototype._toggleAttachment = function (weaponId, attId, refreshCb = null) {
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
  if (refreshCb) refreshCb();
  else if (this._loadoutPimpWeapon) this._renderLoadoutWeaponView();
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
          <div class="wz-profile-name">${prof.data.name} <span class="wz-role-badge ${prof.isAdmin() ? 'admin' : 'guest'}">${prof.isAdmin() ? 'ADMIN' : 'INVITÉ'}</span></div>
          <div class="wz-profile-level">NIVEAU ${lp.level} • ${prof.isAdmin() ? '∞' : fmtCoins(prof.coins)} CRÉDITS • ${fmtCoins(prof.xp)} XP</div>
          <div class="wz-levelrow" style="margin-top:14px">
            <span class="wz-level">XP</span>
            <div class="wz-xpbar"><div class="wz-xpfill" style="width:${Math.round(lp.ratio * 100)}%"></div></div>
            <span class="wz-level">${fmtCoins(lp.current - lp.from)} / ${fmtCoins(lp.to - lp.from)}</span>
          </div>
          <p class="wz-muted">Profil : <b>${prof.isAdmin() ? 'Administrateur (boutique gratuite)' : 'Invité'}</b><br>Opérateur : <b>${op?.name || '—'}</b><br>Carte de visite : <b>${card?.name || '—'}</b></p>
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
    if (!this._applyProfileName($('wz-name-input').value)) return;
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

StrikeArenaGame.prototype._openRange = function (weaponId = this._loadoutPimpWeapon || 'ak47') {
  const w = WEAPONS[weaponId];
  const canvas = $('wz-range-canvas');
  if (!w || !canvas) return;
  $('wz-range-overlay').classList.remove('hidden');
  $('wz-range-title').textContent = `STAND DE TIR — ${w.name.toUpperCase()}`;

  this._range = {
    active: true, finished: false, w, weaponId,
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
  this.audio.playGunshot(r.w.sound || 'rifle_t', null, r.w.category);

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
    r.texts.push({ x: mx, y: my, age: 0, label: `+${gained}${head ? ' TÊTE' : ''}`, color: head ? '#ffd0a1' : '#ff8a2a' });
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
    ctx.fillStyle = '#ff8a2a';
    ctx.font = 'italic 900 40px Segoe UI, sans-serif';
    ctx.fillText('SESSION TERMINÉE', W / 2, H / 2 - 30);
    ctx.fillStyle = '#e8ece7';
    ctx.font = 'bold 20px Segoe UI, sans-serif';
    ctx.fillText(`${r.score} points • ${r.hits}/${r.shots} tirs au but • ${r.headshots} tête(s)`, W / 2, H / 2 + 14);
    ctx.fillStyle = '#8f9a93';
    ctx.font = '14px Segoe UI, sans-serif';
    ctx.fillText('Fermez pour revenir au loadout', W / 2, H / 2 + 48);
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
