// Carte tactique plein écran (M / R3) : vue complète de la carte, zone de gaz,
// position du joueur et alliés.
import { StrikeArenaGame } from './StrikeArenaGame.js';
import { GP } from '../core/gamepad.js';
import { $ } from '../ui/dom.js';

// Carte tactique injectée au chargement (index.html reste minimal).
const TACMAP_MARKUP = `
  <div id="map-overlay" class="overlay hidden">
    <div class="map-card">
      <div class="map-head">
        <span class="map-title">SABLE II</span>
        <span id="map-zone-info" class="map-zone-info"></span>
        <span class="map-close">[M] / [R3] Fermer</span>
      </div>
      <canvas id="map-canvas" width="720" height="720"></canvas>
    </div>
  </div>
`;
document.body.insertAdjacentHTML('beforeend', TACMAP_MARKUP);

StrikeArenaGame.prototype._toggleTacMap = function (open) {
  const want = typeof open === 'boolean' ? open : !this.mapOpen;
  if (want === this.mapOpen) return;
  if (want && this.screen !== 'playing') return;
  if (want) this.audio.stopTacSprintLoop();
  this.mapOpen = want;
  const overlay = $('map-overlay');
  if (overlay) overlay.classList.toggle('hidden', !want);
  if (want) this._renderTacMap();
};

StrikeArenaGame.prototype._updateTacMapInput = function () {
  if (!this.gamepad.connected) return;
  if (this.gamepad.pressed(GP.R3) || this.gamepad.pressed(GP.B) || this.gamepad.pressed(GP.START)) {
    this._toggleTacMap(false);
  }
};

StrikeArenaGame.prototype._renderTacMap = function () {
  const info = $('map-zone-info');
  if (info) {
    const z = this.zone;
    const sec = z ? Math.max(0, Math.ceil(z.timer)) : 0;
    info.textContent = !z ? ''
      : z.mode === 'shrink' ? '☣ GAZ : RÉTRÉCISSEMENT'
      : z.mode === 'final' ? '☣ ZONE FINALE'
      : `☣ ZONE DANS ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  const canvas = $('map-canvas');
  if (!canvas || !this.map) return;
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  const b = this.map.bounds;
  const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  const scale = S / span;
  const ox = (S - (b.maxX - b.minX) * scale) / 2;
  const oz = (S - (b.maxZ - b.minZ) * scale) / 2;
  const mx = (x) => ox + (x - b.minX) * scale;
  const mz = (z) => oz + (z - b.minZ) * scale;

  // Fond de carte (couleur du thème ; mer au sud uniquement sur Sable II complète)
  const arena = !!this.map.arena;
  const bgColors = { sable: '#c9b28a', neige: '#d5e2ec', metropole: '#5d6470', atoll: '#d9c89b' };
  ctx.fillStyle = bgColors[this.map.arenaId || this.mapId] || '#c9b28a';
  ctx.fillRect(0, 0, S, S);
  if (!arena && this.map.mapId === 'sable') {
    ctx.fillStyle = '#3f7f96';
    ctx.fillRect(0, mz(-150), S, S - mz(-150));
  }

  // Grille (16 m sur les arènes 4v4 compactes, 50 m sur les grandes cartes)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridStep = arena ? 16 : 50;
  for (let gx = Math.ceil(b.minX / gridStep) * gridStep; gx <= b.maxX; gx += gridStep) {
    ctx.moveTo(mx(gx), 0); ctx.lineTo(mx(gx), S);
  }
  for (let gz = Math.ceil(b.minZ / gridStep) * gridStep; gz <= b.maxZ; gz += gridStep) {
    ctx.moveTo(0, mz(gz)); ctx.lineTo(S, mz(gz));
  }
  ctx.stroke();

  // Murs et bâtiments
  for (const w of this.map.radarWalls) {
    ctx.fillStyle = w.kind === 'crate' ? '#8b6a43' : w.kind === 'door' ? '#9e5c3f' : '#4a5560';
    ctx.fillRect(mx(w.x), mz(w.z), Math.max(1, w.w * scale), Math.max(1, w.d * scale));
  }

  // Sites de bombe (mode antiterroriste uniquement)
  if (this.mode === 'tac') {
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of this.map.bombSites) {
      ctx.fillStyle = 'rgba(235, 88, 65, 0.25)';
      ctx.beginPath();
      ctx.arc(mx(s.center.x), mz(s.center.z), s.radius * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8a65';
      ctx.fillText(s.id, mx(s.center.x), mz(s.center.z));
    }
  }

  // Zone de gaz
  if (this.zone) {
    const zx = mx(this.zone.center.x);
    const zz = mz(this.zone.center.z);
    const zr = this.zone.radius * scale;
    ctx.beginPath();
    ctx.rect(0, 0, S, S);
    ctx.arc(zx, zz, zr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(96, 190, 110, 0.28)';
    ctx.fill('evenodd');
    ctx.beginPath();
    ctx.arc(zx, zz, zr, 0, Math.PI * 2);
    ctx.strokeStyle = '#8fe08f';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (this.zone.mode === 'shrink') {
      ctx.beginPath();
      ctx.arc(mx(this.zone.targetCenter.x), mz(this.zone.targetCenter.z), this.zone.targetRadius * scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Boutiques (buy stations) et largages de loadout
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of this.map.buyStations || []) {
    const sx = mx(s.x);
    const sz = mz(s.z);
    ctx.fillStyle = '#7ee787';
    ctx.fillRect(sx - 5, sz - 5, 10, 10);
    ctx.fillStyle = '#0a1a10';
    ctx.fillText('$', sx, sz + 0.5);
  }
  for (const d of this.loadoutDrops || []) {
    if (d.botDrop) continue;
    const dx = mx(d.pos.x);
    const dz = mz(d.pos.z);
    ctx.fillStyle = '#ffd75e';
    ctx.fillRect(dx - 5, dz - 5, 10, 10);
    ctx.strokeStyle = '#1a1406';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dx - 5, dz - 5, 10, 10);
  }

  // Drapeaux (Capture de drapeau)
  if (this.ctf) {
    for (const flag of [this.ctf.ct, this.ctf.t]) {
      ctx.fillStyle = flag.team === 'CT' ? '#5ca9e6' : '#ef5350';
      ctx.fillRect(mx(flag.pos.x) - 6, mz(flag.pos.z) - 6, 12, 12);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx(flag.pos.x) - 6, mz(flag.pos.z) - 6, 12, 12);
    }
  }

  // Alliés / coéquipier (Duo : binôme du joueur)
  ctx.fillStyle = '#5ca9e6';
  for (const bot of this.bots) {
    if (!bot.alive || !this._isAllyActor(bot, this.player)) continue;
    ctx.beginPath();
    ctx.arc(mx(bot.pos.x), mz(bot.pos.z), 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ennemis en Battle Royale : tous les bots survivants hors coéquipiers
  if (this._isBRMode()) {
    for (const bot of this.bots) {
      if (!bot.alive || this._isAllyActor(bot, this.player)) continue;
      ctx.fillStyle = bot._tintColor ? `#${bot._tintColor().toString(16).padStart(6, '0')}` : '#ef5350';
      ctx.beginPath();
      ctx.arc(mx(bot.pos.x), mz(bot.pos.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Joueur : triangle orienté par le regard
  const px = mx(this.player.pos.x);
  const pz = mz(this.player.pos.z);
  const dx = -Math.sin(this.player.yaw);
  const dz = -Math.cos(this.player.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px + dx * 11, pz + dz * 11);
  ctx.lineTo(px - dx * 5 - dz * 6, pz - dz * 5 + dx * 6);
  ctx.lineTo(px - dx * 5 + dz * 6, pz - dz * 5 - dx * 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};
