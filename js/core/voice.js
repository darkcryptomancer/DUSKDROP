// Annonceur vocal : joue les répliques enregistrées dans la langue courante
// (assets/sfx/VOICES/manifest.json). Plus de synthèse vocale.
import { phraseSlug } from './i18n.js';

export class Announcer {
  constructor() {
    this.enabled = true;
    this.volume = 0.85;
    this.lines = new Map();
    this._lineAudio = null;
    this._last = new Map();
    // Canal séparé pour les skins d'arme parlants (ne coupe pas l'annonceur)
    this._weaponAudio = null;
    this._weaponTimer = null;
    this._weaponLast = new Map();
  }

  // Charge les répliques enregistrées si l'utilisateur en a généré
  async loadLines(urls = ['assets/sfx/VOICES/manifest.json', 'assets/sfx/voice/manifest.json']) {
    for (const url of Array.isArray(urls) ? urls : [urls]) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        this.lines = new Map(Object.entries(data));
        return true;
      } catch {
        /* essaie le chemin suivant */
      }
    }
    return false;
  }

  _stopLine() {
    if (!this._lineAudio) return;
    this._lineAudio.pause();
    this._lineAudio.currentTime = 0;
    this._lineAudio = null;
  }

  // opts : { key, cooldown (ms), interrupt, volume }
  say(text, opts = {}) {
    if (!this.enabled || !text) return;
    const now = performance.now();
    const key = opts.key || text;
    if (now - (this._last.get(key) ?? -1e9) < (opts.cooldown ?? 1500)) return;
    this._last.set(key, now);

    const lineUrl = this.lines.get(phraseSlug(text));
    if (!lineUrl) return; // aucune réplique enregistrée pour cette phrase
    if (opts.interrupt) this._stopLine();
    const a = new Audio(lineUrl);
    a.volume = Math.max(0, Math.min(1, opts.volume ?? this.volume));
    this._lineAudio = a;
    a.play().catch(() => {});
  }

  _stopWeaponLine() {
    if (this._weaponTimer) {
      clearTimeout(this._weaponTimer);
      this._weaponTimer = null;
    }
    if (!this._weaponAudio) return;
    try {
      this._weaponAudio.pause();
      this._weaponAudio.currentTime = 0;
    } catch { /* ignore */ }
    this._weaponAudio = null;
  }

  // Réplique d'un skin d'arme parlant (canal dédié) :
  // opts : { key, cooldown (ms), volume, delay (ms), rate (hauteur/ vitesse), keepCurrent }
  sayWeapon(text, opts = {}) {
    if (!this.enabled || !text) return false;
    const now = performance.now();
    const key = opts.key || text;
    if (now - (this._weaponLast.get(key) ?? -1e9) < (opts.cooldown ?? 1200)) return false;
    this._weaponLast.set(key, now);
    const lineUrl = this.lines.get(phraseSlug(text));
    if (!lineUrl) return false; // aucune réplique enregistrée pour cette phrase
    if (this._weaponTimer) {
      clearTimeout(this._weaponTimer);
      this._weaponTimer = null;
    }
    if (!opts.keepCurrent) this._stopWeaponLine();
    const play = () => {
      this._weaponTimer = null;
      if (!this.enabled) return;
      const a = new Audio(lineUrl);
      a.volume = Math.max(0, Math.min(1, opts.volume ?? this.volume));
      if (opts.rate && opts.rate !== 1) {
        a.playbackRate = opts.rate;
        a.preservesPitch = false;
        a.webkitPreservesPitch = false;
        a.mozPreservesPitch = false;
      }
      this._weaponAudio = a;
      a.addEventListener?.('ended', () => {
        if (this._weaponAudio === a) this._weaponAudio = null;
      });
      a.play().catch(() => {});
    };
    const delay = Math.max(0, opts.delay || 0);
    if (delay > 0) this._weaponTimer = setTimeout(play, delay);
    else play();
    return true;
  }

  stop() {
    this._stopLine();
    this._stopWeaponLine();
  }
}
