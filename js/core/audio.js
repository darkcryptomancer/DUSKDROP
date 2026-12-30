// Moteur audio Web Audio API spatialisé (samples CC0/CC-BY + synthèse tactique)

const SFX_URLS = {
  pistol: 'assets/sfx/pistol_shot.ogg',
  silencer: 'assets/sfx/silencer_shot.ogg',
  deagle: 'assets/sfx/deagle_shot.ogg',
  rifle_t: 'assets/sfx/rifle_t_shot.ogg',
  sniper: 'assets/sfx/sniper_shot.ogg',
  reload_pistol: 'assets/sfx/reload_pistol.ogg',
  reload_rifle: 'assets/sfx/reload_rifle.ogg',
  bolt_cock: 'assets/sfx/bolt_cock.ogg',
  explosion: 'assets/sfx/explosion.ogg',
  step_sand_1: 'assets/sfx/step_sand_1.ogg',
  step_sand_2: 'assets/sfx/step_sand_2.ogg',
  step_sand_3: 'assets/sfx/step_sand_3.ogg',
  step_stone_1: 'assets/sfx/step_stone_1.ogg',
  step_stone_2: 'assets/sfx/step_stone_2.ogg',
  step_stone_3: 'assets/sfx/step_stone_3.ogg',
  open_crate: 'assets/sfx/open_crate.ogg',
  parachute_opened: 'assets/sfx/parachute_opened.ogg',
  parachute_landing: 'assets/sfx/parachute_landing.ogg',
  wind_loop_in_parachute: 'assets/sfx/wind_loop_in_parachute.ogg',
  airplane_prop: 'assets/sfx/airplane_prop.ogg',
  player_caugh: 'assets/sfx/player_caugh.ogg',
  player_death: 'assets/sfx/player_death.ogg',
  player_jump: 'assets/sfx/player_jump.ogg',
  window_glass_broken: 'assets/sfx/window_glass_broken.ogg',
  player_run_breath: 'assets/sfx/player_run_and_breath.ogg',
  bullet_loud_metal_impact: 'assets/sfx/bullet_loud_metal_impact.ogg',
  bullet_hit_on_body: 'assets/sfx/bullet_hit_on_body.ogg',
  male_death: 'assets/sfx/male_death.ogg',
  female_death: 'assets/sfx/female_death.ogg',
  monster_death: 'assets/sfx/monster_death.ogg',
  bullet_headshot: 'assets/sfx/Bullet_headshot.ogg',
  uzi_shot: 'assets/sfx/uzi_shot.ogg',
  shotgun_shot: 'assets/sfx/shotgun_shot.ogg',
  shotgun_pump: 'assets/sfx/shotgun_pump.ogg',
  rocket_launch: 'assets/sfx/rocket_launch.ogg',
  knife_slash: 'assets/sfx/knife_slash.ogg',
  grenade_throw: 'assets/sfx/grenade_throw.ogg',
  armor_plate: 'assets/sfx/armor_plate.ogg',
  inserting_metal_armor: 'assets/sfx/Inserting_metal_armor.ogg',
  fast_tactical_slide: 'assets/sfx/Fast_tactical_slide.ogg',
  up_to_metal_ladder: 'assets/sfx/up_to_metal_ladder.ogg',
  flashbang: 'assets/sfx/flashbang.ogg',
  victory_crowd: 'assets/sfx/Joyful_crowd_cheering.ogg',
  laser_death_cyberpunk_skin: 'assets/sfx/laser_death_cyberpunk_skin.ogg',
  bot_bullet_hit: 'assets/sfx/bot_bullet_hit.ogg',
  demon_laugh_bot_death: 'assets/sfx/demon_laugh_bot_death.ogg',
  bot_death_retro_gaming_skin: 'assets/sfx/bot_death_retro_gaming_skin.ogg',
  game_over_retro_gaming_skin: 'assets/sfx/game_over_retro_gaming_skin.ogg',

  // Un son par arme (fichiers fournis dans assets/sfx/, nommés d'après l'arme)
  ak_47_shot: 'assets/sfx/ak_47_shot.ogg',
  m4a1_shot: 'assets/sfx/M4A1_shot.ogg',
  aks74u_shot: 'assets/sfx/AKS-74U_shot.ogg',
  g3a3_shot: 'assets/sfx/G3A3_shot.ogg',
  fal_shot: 'assets/sfx/FAL_shot.ogg',
  m16a1_shot: 'assets/sfx/M16A1_shot.ogg',
  m16a4_shot: 'assets/sfx/M16A4_shot.ogg',
  mk18_shot: 'assets/sfx/Mk18_shot.ogg',
  xm177_shot: 'assets/sfx/XM177_shot.ogg',
  aug_a1_shot: 'assets/sfx/AUG_A1_shot.ogg',
  aug_a3_shot: 'assets/sfx/AUG_A3_shot.ogg',
  tavor_21_shot: 'assets/sfx/Tavor_21_shot.ogg',
  mac10_shot: 'assets/sfx/uzi_MAC-10_shot.ogg',
  mp9_shot: 'assets/sfx/MP9_shot.ogg',
  mat49_shot: 'assets/sfx/MAT-49_shot.ogg',
  ump45_shot: 'assets/sfx/UMP-45_shot.ogg',
  mp5_shot: 'assets/sfx/MP5_shot.ogg',
  glock_17_shot: 'assets/sfx/Glock_17.ogg',
  usp_match_shot: 'assets/sfx/USP_Match_pistol_shot.ogg',
  glock_19_shot: 'assets/sfx/Glock_19_shot.ogg',
  m1911_shot: 'assets/sfx/M1911_pistol_shot.ogg',
  p226_shot: 'assets/sfx/P226_pistol_shot.ogg',
  desert_eagle_shot: 'assets/sfx/Desert_Eagle_shot.ogg',
  python_shot: 'assets/sfx/Colt_Python_shot.ogg',
  anaconda_shot: 'assets/sfx/Colt_Anaconda_shot.ogg',
  model_629_shot: 'assets/sfx/Model_629_shot.ogg',
  detective_shot: 'assets/sfx/Detective_Special_shot.ogg',
  peacemaker_shot: 'assets/sfx/Peacemaker_shot.ogg',
  mossberg_590_shot: 'assets/sfx/Mossberg_590_shot.ogg',
  remington_870_shot: 'assets/sfx/Remington_870_shot.ogg',
  winchester_1897_shot: 'assets/sfx/Winchester_1897_shot.ogg',
  ithaca_37_shot: 'assets/sfx/Ithaca_37_shot.ogg',
  sawedoff_shot: 'assets/sfx/sawedoff_shot.ogg',
  mossberg_500_shot: 'assets/sfx/Mossberg_500_shotgun.ogg',
  awp_shot: 'assets/sfx/AWP_sniper_shot.ogg',
  remington_700_shot: 'assets/sfx/Remington_700_sniper_shot.ogg',
  awm_shot: 'assets/sfx/AWM_sniper_shot.ogg',
  m24_shot: 'assets/sfx/M24_sniper_shot.ogg',
  svd_shot: 'assets/sfx/SVD_sniper_shot.ogg',
  barrett_m82_shot: 'assets/sfx/Barrett_M82_sniper_shot.ogg',
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxGain = null;
    this.buffers = {};
    this.sfxVolume = 0.75;
    this.musicVolume = 0.32;
    this.musicMuted = false;
    this.loaded = false;

    this.menuMusic = new Audio('assets/music/menu_theme.ogg');
    this.menuMusic.loop = true;
    this.menuMusic.volume = this.musicVolume;

    this.gameMusic = new Audio('assets/music/tactical_loop.ogg');
    this.gameMusic.loop = true;
    this.gameMusic.volume = this.musicVolume * 0.45;

    // Ambiance jouée en boucle en parallèle de tactical_loop.ogg pendant les parties
    this.ambientMusic = new Audio('assets/sfx/ambient.ogg');
    this.ambientMusic.loop = true;
    this.ambientMusic.volume = this.musicVolume * 0.35;

    this.activeMusicMode = 'none';
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      // Limiteur de sortie : évite la saturation quand plusieurs tirs se
      // superposent (la musique de fond redevenait inaudible / hachée).
      this.sfxLimiter = this.ctx.createDynamicsCompressor();
      this.sfxLimiter.threshold.value = -10;
      this.sfxLimiter.knee.value = 8;
      this.sfxLimiter.ratio.value = 8;
      this.sfxLimiter.attack.value = 0.002;
      this.sfxLimiter.release.value = 0.2;
      this.sfxGain.connect(this.sfxLimiter);
      this.sfxLimiter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  async preload(onProgress) {
    this.ensureContext();
    const entries = Object.entries(SFX_URLS);
    let done = 0;

    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) throw new Error(resp.status);
          const arr = await resp.arrayBuffer();
          this.buffers[key] = await this.ctx.decodeAudioData(arr);
        } catch (err) {
          console.warn(`Audio non chargé (${key}):`, err);
        } finally {
          done++;
          onProgress?.(done / entries.length, `Audio : ${key}`);
        }
      })
    );
    this.loaded = true;
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume;
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this._syncMusicVolume();
  }

  toggleMusicMute() {
    this.musicMuted = !this.musicMuted;
    this._syncMusicVolume();
    return this.musicMuted;
  }

  _syncMusicVolume() {
    const m = this.musicMuted ? 0 : this.musicVolume;
    // En mode victoire (top 1), le thème est relancé et légèrement remonté
    // pour rester audible sous le cri de foule.
    this.menuMusic.volume = m * (this.activeMusicMode === 'victory' ? 0.95 : 0.72);
    this.gameMusic.volume = m * 0.45;
    this.ambientMusic.volume = m * 0.35;
  }

  setMusicMode(mode) {
    if (this.activeMusicMode === mode) return;
    this.activeMusicMode = mode;
    this._syncMusicVolume();
    if (mode === 'menu') {
      this.gameMusic.pause();
      this.ambientMusic.pause();
      this.menuMusic.play().catch(() => {});
    } else if (mode === 'victory') {
      // Musique de célébration : le thème repart du début, plus présent,
      // pendant que playVictoryFanfare joue le cri de foule.
      this.gameMusic.pause();
      this.ambientMusic.pause();
      try {
        this.menuMusic.pause();
        this.menuMusic.currentTime = 0;
      } catch { /* audio non prêt */ }
      this.menuMusic.play().catch(() => {});
    } else if (mode === 'game') {
      this.menuMusic.pause();
      this.gameMusic.play().catch(() => {});
      this.ambientMusic.play().catch(() => {});
    } else {
      this.menuMusic.pause();
      this.gameMusic.pause();
      this.ambientMusic.pause();
    }
  }

  _computeSpatial(sourcePos, listenerPos, listenerRight, maxDist = 70) {
    if (!sourcePos || !listenerPos || !listenerRight) {
      return { gain: 1, pan: 0 };
    }
    const dx = sourcePos.x - listenerPos.x;
    const dy = (sourcePos.y || 0) - (listenerPos.y || 0);
    const dz = sourcePos.z - listenerPos.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist <= 0.6) return { gain: 1, pan: 0 };
    const gain = Math.max(0, Math.pow(1 - Math.min(dist, maxDist) / maxDist, 1.55));
    const nx = dx / dist;
    const nz = dz / dist;
    const pan = Math.max(-0.95, Math.min(0.95, nx * listenerRight.x + nz * listenerRight.z));
    return { gain, pan };
  }

  _playBuffer(key, opts = {}) {
    if (!this.ctx || !this.buffers[key]) return false;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[key];
    src.playbackRate.value = opts.rate ?? 1.0;

    let node = src;
    if (opts.filterFreq) {
      const filt = this.ctx.createBiquadFilter();
      filt.type = opts.filterType || 'lowpass';
      filt.frequency.value = opts.filterFreq;
      node.connect(filt);
      node = filt;
    }

    const gainNode = this.ctx.createGain();
    const volume = opts.volume ?? 0.8;
    gainNode.gain.value = volume;
    node.connect(gainNode);

    if (opts.pan !== undefined && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = opts.pan;
      gainNode.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      gainNode.connect(this.sfxGain);
    }

    const startAt = now + (opts.delay || 0);
    if (opts.duration) {
      // Enveloppe courte : les tirs font ~1 s et leurs queues s'empilaient en
      // saturation quand on tirait en rafale.
      gainNode.gain.setValueAtTime(volume, startAt);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startAt + opts.duration);
      src.start(startAt);
      src.stop(startAt + opts.duration + 0.02);
    } else if (opts.fadeOut) {
      // Lecture complète du sample, avec un fondu uniquement sur la fin
      const endAt = startAt + src.buffer.duration / src.playbackRate.value;
      gainNode.gain.setValueAtTime(volume, startAt);
      gainNode.gain.setValueAtTime(volume, Math.max(startAt, endAt - opts.fadeOut));
      gainNode.gain.exponentialRampToValueAtTime(0.001, endAt);
      src.start(startAt);
      src.stop(endAt + 0.02);
    } else {
      src.start(startAt);
    }
    return true;
  }

  // Normalise un buffer au pic cible : les WAV d'armes fournis sont très bas
  // (pic ~0.08-0.39), ce qui les rendait presque inaudibles malgré le gain.
  _normalizeBuffer(buffer, target = 0.92) {
    if (!buffer) return;
    let peak = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        const v = Math.abs(data[i]);
        if (v > peak) peak = v;
      }
    }
    if (peak < 1e-4 || peak >= target) return;
    const k = target / peak;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] *= k;
    }
  }

  _playNoiseBurst(duration, freq, volume, pan = 0, type = 'bandpass') {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = freq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filt);
    filt.connect(gain);
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      gain.connect(this.sfxGain);
    }
    src.start(now);
  }

  _playTone(freqStart, freqEnd, duration, volume, type = 'sine', delay = 0, pan = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    if (pan !== null && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      gain.connect(this.sfxGain);
    }
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playGunshot(soundType, spatial = null, weaponCategory = null) {
    this.ensureContext();
    const category = weaponCategory
      || (soundType === 'sniper' ? 'sniper' : soundType === 'shotgun' ? 'shotgun' : null);
    const isSniper = category === 'sniper' || soundType === 'sniper';
    const isShotgun = category === 'shotgun' || soundType === 'shotgun';
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, isSniper ? 95 : 75)
      : { gain: 1, pan: 0 };
    if (gain < 0.02) return;

    const jitter = 0.94 + Math.random() * 0.12;
    const isRemote = !!spatial;
    // Même sample et même volume que le joueur pour un bot proche (gain ~1) ;
    // l'atténuation et le filtre passe-bas n'arrivent qu'avec la distance.
    const baseVol = isRemote ? gain * 0.78 : 0.78;
    const filterFreq = isRemote && gain < 0.85 ? 1600 + gain * 5500 : undefined;

    if (soundType === 'pistol') {
      const ok = this._playBuffer('pistol', { volume: baseVol * 0.75, rate: jitter * 1.05, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.14, 1400, baseVol * 0.5, pan);
    } else if (soundType === 'smg') {
      const ok = this._playBuffer('silencer', { volume: baseVol * 0.55, rate: jitter * 1.24, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.09, 2200, baseVol * 0.4, pan);
      this._playNoiseBurst(0.05, 950, baseVol * 0.22, pan, 'lowpass');
    } else if (soundType === 'deagle') {
      const ok = this._playBuffer('deagle', { volume: baseVol * 0.92, rate: jitter * 1.08, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.24, 900, baseVol * 0.7, pan);
    } else if (soundType === 'rifle_t') {
      const ok = this._playBuffer('rifle_t', { volume: baseVol * 0.88, rate: jitter * 0.96, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.18, 1100, baseVol * 0.65, pan);
    } else if (soundType === 'rifle_ct') {
      // M4A4 : coup plus sec / claquement légèrement plus aigu
      const ok = this._playBuffer('rifle_t', { volume: baseVol * 0.76, rate: jitter * 1.24, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.16, 1500, baseVol * 0.58, pan);
    } else if (soundType === 'sniper') {
      const ok = this._playBuffer('sniper', { volume: baseVol * 1.08, rate: jitter * 0.92, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.42, 650, baseVol * 0.85, pan, 'lowpass');
    } else if (soundType === 'uzi') {
      const ok = this._playBuffer('uzi_shot', { volume: baseVol * 0.62, rate: jitter, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.06, 2400, baseVol * 0.35, pan);
    } else if (soundType === 'shotgun') {
      const ok = this._playBuffer('shotgun_shot', { volume: baseVol * 0.85, rate: jitter, pan, filterFreq });
      if (!ok) this._playNoiseBurst(0.28, 700, baseVol * 0.9, pan, 'lowpass');
    } else if (soundType === 'rocket') {
      const ok = this._playBuffer('rocket_launch', { volume: baseVol * 0.9, rate: jitter, pan });
      if (!ok) this.playRocketLaunch(pan);
    } else if (soundType === 'knife') {
      const ok = this._playBuffer('knife_slash', { volume: baseVol * 0.7, rate: 0.92 + Math.random() * 0.2, pan });
      if (!ok) this._playNoiseBurst(0.11, 2400, 0.35 * gain, pan, 'bandpass');
    } else {
      // Son propre à l'arme (un fichier par arme) : normalisé une fois puis joué
      // fort (les WAV fournis ont un pic très bas).
      if (this.buffers[soundType]) {
        this._normalizedShots ||= new Set();
        if (!this._normalizedShots.has(soundType)) {
          this._normalizeBuffer(this.buffers[soundType], 0.92);
          this._normalizedShots.add(soundType);
        }
      }
      // Même sample que le joueur, mais atténué et filtré pour les tirs distants
      // (les bots utilisent exactement le même son que le joueur, à portée réduite).
      const vol = isRemote ? gain * 0.85 : 0.85;
      const ok = this._playBuffer(soundType, { volume: vol, rate: jitter, pan, filterFreq, fadeOut: 0.12 });
      if (!ok) this._playNoiseBurst(0.14, 1300, baseVol * 0.55, pan);
    }
    // Effets secondaires liés à la famille d'arme : les armes du catalogue
    // ayant leur propre sample (awp_shot, mossberg_590_shot, etc.) passaient
    // par la branche générique et n'avaient donc jamais leur rechargement
    // manuel (pompe) ni leur culasse (bolt_cock).
    if (isShotgun) {
      this._playBuffer('shotgun_pump', {
        volume: baseVol * 0.5,
        rate: 0.97 + Math.random() * 0.06,
        pan,
        delay: 0.32,
        filterFreq,
      });
    }
    if (isSniper) {
      this._playBuffer('bolt_cock', {
        volume: isRemote ? gain * 0.45 : 0.45,
        rate: 0.95,
        pan,
        delay: 0.55,
        filterFreq,
      });
    }
  }

  // Départ de roquette : souffle + sifflement descendant
  playRocketLaunch(pan = 0) {
    this.ensureContext();
    this._playNoiseBurst(0.55, 900, 0.5, pan, 'highpass');
    this._playTone(220, 90, 0.5, 0.25, 'sawtooth');
  }

  playReload(category, spatial = null) {
    this.ensureContext();
    const key = (category === 'pistol' || category === 'revolver') ? 'reload_pistol' : 'reload_rifle';
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 24)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    if (!this._playBuffer(key, { volume: 0.55 * gain, rate: 1.0, pan })) {
      this._playTone(420, 260, 0.08, 0.22 * gain, 'triangle');
      this._playTone(280, 520, 0.09, 0.22 * gain, 'triangle', 0.45);
    }
  }

  playEmptyClick() {
    this.ensureContext();
    this._playTone(1300, 620, 0.035, 0.22, 'square');
  }

  playFootstep(surface = 'sand', spatial = null, volumeMul = 1) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 22)
      : { gain: 0.38, pan: 0 };
    if (gain < 0.03) return;
    const prefix = surface === 'sand' ? 'step_sand_' : 'step_stone_';
    const idx = 1 + Math.floor(Math.random() * 3);
    this._playBuffer(`${prefix}${idx}`, {
      volume: Math.min(0.6, gain * (spatial ? 0.36 : 0.5) * volumeMul),
      rate: 0.88 + Math.random() * 0.24,
      pan,
    });
  }

  // Montée / descente d'une échelle métallique (joueur, ou spatialisé si fourni)
  playLadderClimb(spatial = null, descending = false) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 28)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('up_to_metal_ladder', {
      volume: Math.min(0.95, gain * 0.82),
      rate: (descending ? 0.86 : 0.97) + Math.random() * 0.08,
      pan,
    });
    if (!ok) {
      this._playNoiseBurst(0.08, 750, 0.15 * gain, pan, 'bandpass');
      this._playTone(260, 170, 0.09, 0.14 * gain, 'square');
    }
  }

  // Glissade tactique (joueur ou bot, avec atténuation spatiale pour les bots)
  playSlide(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 28)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('fast_tactical_slide', {
      volume: 0.82 * (spatial ? gain : 1),
      rate: 0.97 + Math.random() * 0.06,
      pan,
    });
    if (!ok) this._playNoiseBurst(0.16, 1100, 0.16 * gain, pan, 'bandpass');
  }

  playHit(isHeadshot) {
    this.ensureContext();
    if (isHeadshot) {
      // Impact de balle dans la tête, avec le "dink" de casque synthétisé en secours
      const ok = this._playBuffer('bullet_headshot', { volume: 0.9, rate: 0.97 + Math.random() * 0.06 });
      if (!ok) {
        this._playTone(1650, 2450, 0.09, 0.42, 'triangle');
        this._playTone(2900, 1400, 0.14, 0.24, 'sine', 0.01);
      }
    } else {
      this._playTone(540, 260, 0.05, 0.26, 'sine');
    }
  }

  playHurt() {
    this.ensureContext();
    this._playNoiseBurst(0.12, 420, 0.42, 0, 'lowpass');
    this._playTone(160, 75, 0.14, 0.28, 'sawtooth');
  }

  // Mort du joueur : réplique dédiée (sample déjà fort, pas de normalisation)
  playPlayerDeath() {
    this.ensureContext();
    const ok = this._playBuffer('player_death', { volume: 0.9, rate: 0.96 + Math.random() * 0.08 });
    if (!ok) this.playHurt();
  }

  // Saut du joueur
  playJump() {
    this.ensureContext();
    const ok = this._playBuffer('player_jump', { volume: 0.7, rate: 0.96 + Math.random() * 0.08 });
    if (!ok) this._playNoiseBurst(0.08, 500, 0.12, 0, 'lowpass');
  }

  // Bris d'une vitre (spatialisé si la position est fournie)
  playGlassBreak(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 34)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('window_glass_broken', {
      volume: 0.8 * gain,
      rate: 0.95 + Math.random() * 0.1,
      pan,
    });
    if (!ok) this._playNoiseBurst(0.25, 3200, 0.4 * gain, pan, 'highpass');
  }

  // Toux du joueur exposé au gaz toxique
  playGasCough() {
    this.ensureContext();
    this._playBuffer('player_caugh', { volume: 0.68, rate: 0.95 + Math.random() * 0.1 });
  }

  // Souffle de course : boucle pendant le sprint tactique
  startTacSprintLoop(volume = 0.7) {
    this.ensureContext();
    if (!this.ctx || !this.buffers.player_run_breath) return;
    if (this.tacSprintLoop) return;
    // Le WAV fourni est très bas (pic ~0.06) : normalisation unique avant lecture
    this._normalizedLoops ||= new Set();
    if (!this._normalizedLoops.has('player_run_breath')) {
      this._normalizeBuffer(this.buffers.player_run_breath, 0.5);
      this._normalizedLoops.add('player_run_breath');
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this._tacSprintLoopBuffer();
    src.loop = true;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    // Fondu d'entrée court pour éviter un clic
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.12);
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
    this.tacSprintLoop = { src, gain };
  }

  // Buffer bouclé du souffle : un court silence sépare deux passages, avec des
  // fondus aux extrémités pour éviter les clics à la jonction.
  _tacSprintLoopBuffer() {
    if (this._tacSprintBuffer) return this._tacSprintBuffer;
    const src = this.buffers.player_run_breath;
    const sr = src.sampleRate;
    const gap = Math.round(sr * 0.45);
    const fade = Math.round(sr * 0.025);
    const buf = this.ctx.createBuffer(src.numberOfChannels, src.length + gap, sr);
    for (let c = 0; c < src.numberOfChannels; c++) {
      const from = src.getChannelData(c);
      const to = buf.getChannelData(c);
      to.set(from);
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        to[i] *= k; // fondu d'entrée
        to[src.length - 1 - i] *= k; // fondu de sortie
      }
      // La fin du buffer reste à zéro : c'est la latence entre deux passages
    }
    this._tacSprintBuffer = buf;
    return buf;
  }

  stopTacSprintLoop() {
    if (!this.tacSprintLoop) return;
    const { src, gain } = this.tacSprintLoop;
    this.tacSprintLoop = null;
    try {
      const now = this.ctx ? this.ctx.currentTime : 0;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.04);
      src.stop(now + 0.2);
    } catch {
      // source déjà arrêtée
    }
  }

  playExplosion(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 95)
      : { gain: 1, pan: 0 };
    const ok = this._playBuffer('explosion', { volume: Math.max(0.25, gain * 0.95), rate: 0.92 + Math.random() * 0.12, pan });
    if (!ok) {
      this._playNoiseBurst(0.9, 320, Math.max(0.25, gain * 0.85), pan, 'lowpass');
    }
    this._playTone(110, 28, 0.65, Math.max(0.15, gain * 0.45), 'sine');
  }

  playFlashbang(intensity) {
    this.ensureContext();
    if (intensity > 0.25) {
      this._playBuffer('flashbang', { volume: 0.75 * intensity, rate: 0.98 + Math.random() * 0.04 });
      this._playNoiseBurst(0.18, 2200, 0.55 * intensity, 0, 'highpass');
      // Acouphène : sifflement aigu qui s'estompe lentement (deux sinus proches = battement)
      this._playTone(3950, 3850, Math.min(3.4, 1.6 + intensity * 2.0), 0.15 * intensity, 'sine', 0.03);
      this._playTone(4120, 4020, Math.min(2.8, 1.2 + intensity * 1.6), 0.08 * intensity, 'sine', 0.03);
      this._playTone(140, 55, 0.7, 0.22 * intensity, 'sine', 0.02);
    } else {
      this._playNoiseBurst(0.16, 1800, 0.25, 0, 'bandpass');
    }
  }

  playBombBeep(urgency = 0) {
    this.ensureContext();
    const freq = 2350 + urgency * 850;
    this._playTone(freq, freq, 0.085, 0.22 + urgency * 0.12, 'square');
  }

  playBombPlant() {
    this.ensureContext();
    this._playTone(660, 880, 0.09, 0.28, 'triangle');
    this._playTone(990, 1320, 0.14, 0.28, 'triangle', 0.11);
  }

  playBombDefuse() {
    this.ensureContext();
    this._playTone(523, 523, 0.1, 0.25, 'triangle');
    this._playTone(659, 659, 0.1, 0.25, 'triangle', 0.11);
    this._playTone(784, 1046, 0.22, 0.28, 'triangle', 0.22);
  }

  playPickup() {
    this.ensureContext();
    this._playTone(620, 880, 0.07, 0.2, 'triangle');
    this._playTone(1180, 1480, 0.09, 0.16, 'sine', 0.06);
  }

  // Impact de balle sur le corps du joueur
  playBodyHit() {
    this.ensureContext();
    const ok = this._playBuffer('bullet_hit_on_body', { volume: 0.85, rate: 0.96 + Math.random() * 0.08 });
    if (!ok) this.playHurt();
  }

  // Changement d'arme (joueur) : petit cliquetis mécanique discret
  playEquip() {
    this.ensureContext();
    this._playNoiseBurst(0.055, 1500, 0.1, 0, 'bandpass');
    this._playTone(540, 390, 0.06, 0.1, 'triangle');
  }

  // Porte battante (joueur à proximité) : léger grincement + loquet
  playDoor(spatial = null, closing = false) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 20)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    this._playNoiseBurst(closing ? 0.1 : 0.13, closing ? 520 : 820, 0.16 * gain, pan, 'bandpass');
    this._playTone(closing ? 300 : 360, closing ? 190 : 250, 0.16, 0.12 * gain, 'triangle', 0, pan);
    this._playTone(closing ? 190 : 250, closing ? 140 : 180, 0.08, 0.06 * gain, 'square', 0.05, pan);
  }

  // Caisse en bois brisée (objet destructible) : craquement + éclats
  playWoodBreak(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 34)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    this._playNoiseBurst(0.18, 520, 0.42 * gain, pan, 'bandpass');
    this._playNoiseBurst(0.12, 1200, 0.2 * gain, pan, 'highpass');
    this._playTone(180, 70, 0.16, 0.18 * gain, 'triangle', 0, pan);
  }

  // Pose d'une plaque d'armure (style Warzone) : insertion de la plaque
  // (son fourni Inserting_metal_armor.ogg, normalisé et détouré, ~0,47 s).
  // Spatialisé pour les bots : audible seulement à proximité du joueur.
  playPlateStart(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 24)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('inserting_metal_armor', {
      volume: 0.85 * gain,
      rate: 0.98 + Math.random() * 0.04,
      pan,
    });
    if (!ok) {
      this._playTone(760, 460, 0.05, 0.12 * gain, 'square', 0, pan);
      this._playNoiseBurst(0.05, 2400, 0.1 * gain, pan, 'bandpass');
    }
  }

  // Fin de pose de la plaque : plus de bip/verrouillage, seul le son
  // d'insertion (playPlateStart) est joué.
  playPlate(spatial = null) {}

  // Lancer d'une grenade
  playGrenadeThrow() {
    this.ensureContext();
    this._playBuffer('grenade_throw', { volume: 0.6, rate: 0.95 + Math.random() * 0.1 });
  }

  // Cri de mort d'un bot : voix féminine, masculine ou monstre
  playBotDeath(kind = 'male', spatial = null) {
    this.ensureContext();
    const key = kind === 'female' ? 'female_death' : kind === 'monster' ? 'monster_death' : 'male_death';
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 42)
      : { gain: 0.8, pan: 0 };
    if (gain < 0.03) return;
    this._playBuffer(key, {
      volume: Math.min(0.9, gain * 0.95),
      rate: 0.94 + Math.random() * 0.12,
      pan,
    });
  }

  // Mort laser d'un bot désintégré par le skin Cyberpunk
  playLaserDeathCyberpunk(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 95)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('laser_death_cyberpunk_skin', {
      volume: Math.min(1, gain * 0.95),
      rate: 0.97 + Math.random() * 0.06,
      pan,
    });
    if (!ok) {
      this._playTone(1500, 180, 0.45, 0.22 * gain, 'sawtooth');
      this._playTone(900, 110, 0.55, 0.16 * gain, 'square', 0.05);
    }
  }

  // Rire démoniaque du skin Horreur lors de l'élimination d'un bot
  playDemonLaughBotDeath(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 85)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('demon_laugh_bot_death', {
      volume: Math.min(1, gain * 0.95),
      rate: 0.94 + Math.random() * 0.1,
      pan,
    });
    if (!ok) {
      this._playTone(220, 90, 0.3, 0.2 * gain, 'sawtooth');
      this._playTone(180, 70, 0.35, 0.16 * gain, 'square', 0.15);
    }
  }

  // Mort pixelisée d'un bot pulvérisé par le skin Rétro Gaming
  playRetroGamingBotDeath(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 130)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const deathRate = 0.97 + Math.random() * 0.06;
    const ok = this._playBuffer('bot_death_retro_gaming_skin', {
      volume: Math.min(1, gain * 0.95),
      rate: deathRate,
      pan,
    });
    // Une fois le son de mort terminé, enchaîne le thème « game over » rétro
    const deathBuf = this.buffers.bot_death_retro_gaming_skin;
    const deathDur = ok && deathBuf ? deathBuf.duration / deathRate : 0.45;
    this._playBuffer('game_over_retro_gaming_skin', {
      volume: Math.min(1, gain * 0.9),
      rate: 1.0,
      pan,
      delay: deathDur + 0.03,
    });
    if (!ok) {
      // Repli 8-bit : arpège descendant façon game over arcade
      this._playTone(880, 660, 0.09, 0.2 * gain, 'square');
      this._playTone(660, 440, 0.1, 0.2 * gain, 'square', 0.08);
      this._playTone(440, 180, 0.16, 0.2 * gain, 'square', 0.17);
    }
  }

  // Balle qui touche un bot (spatialisé au point d'impact)
  playBotBulletHit(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 70)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('bot_bullet_hit', {
      volume: Math.min(0.95, gain * 0.85),
      rate: 0.95 + Math.random() * 0.1,
      pan,
    });
    if (!ok) this._playNoiseBurst(0.08, 700, 0.25 * gain, pan, 'bandpass');
  }

  // Impact de balle sur du métal
  playMetalImpact(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 70)
      : { gain: 1, pan: 0 };
    const ok = this._playBuffer('bullet_loud_metal_impact', {
      volume: gain * 0.8,
      rate: 0.94 + Math.random() * 0.12,
      pan,
    });
    if (!ok) this._playTone(1650, 900, 0.06, 0.12 * gain, 'square');
  }

  // Ouverture d'une caisse de butin (atténuée selon la distance au joueur)
  playOpenCrate(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 28)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    const ok = this._playBuffer('open_crate', {
      volume: Math.min(0.85, gain * 0.85),
      rate: 0.96 + Math.random() * 0.08,
      pan,
    });
    if (!ok && gain > 0.4) this.playPickup();
  }

  // Moteur d'avion : boucle tant que le joueur est à bord de l'avion de largage
  startPlaneLoop(volume = 0.55) {
    this.ensureContext();
    if (!this.ctx || !this.buffers.airplane_prop) return;
    if (this.planeLoop) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.airplane_prop;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
    this.planeLoop = { src, gain };
  }

  stopPlaneLoop() {
    if (!this.planeLoop) return;
    const { src, gain } = this.planeLoop;
    this.planeLoop = null;
    try {
      const now = this.ctx ? this.ctx.currentTime : 0;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.08);
      src.stop(now + 0.4);
    } catch (e) {
      // source déjà arrêtée
    }
  }

  // Vent de chute libre : boucle tant que le parachute n'est pas ouvert
  startWindLoop(volume = 0.55) {
    this.ensureContext();
    if (!this.ctx || !this.buffers.wind_loop_in_parachute) return;
    if (this.windLoop) return;
    // Sample très bas (pic ~0.085) : normalisation unique avant lecture
    this._normalizedLoops ||= new Set();
    if (!this._normalizedLoops.has('wind_loop_in_parachute')) {
      this._normalizeBuffer(this.buffers.wind_loop_in_parachute, 0.4);
      this._normalizedLoops.add('wind_loop_in_parachute');
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.wind_loop_in_parachute;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
    this.windLoop = { src, gain };
  }

  stopWindLoop() {
    if (!this.windLoop) return;
    const { src, gain } = this.windLoop;
    this.windLoop = null;
    try {
      const now = this.ctx ? this.ctx.currentTime : 0;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.06);
      src.stop(now + 0.3);
    } catch {
      // source déjà arrêtée
    }
  }

  // Déploiement / largage du parachute : souffle d'air
  playParachute(deploy = true) {
    this.ensureContext();
    this._playNoiseBurst(deploy ? 0.55 : 0.3, deploy ? 620 : 900, deploy ? 0.3 : 0.18, 0, 'lowpass');
    if (deploy) this._playTone(180, 320, 0.4, 0.1, 'sine', 0.08);
  }

  // Ouverture effective du parachute (joueur ou bot), avec sample dédié
  playParachuteOpened(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 55)
      : { gain: 1, pan: 0 };
    if (gain < 0.02) return;
    const ok = this._playBuffer('parachute_opened', {
      volume: gain * 0.9,
      rate: 0.97 + Math.random() * 0.06,
      pan,
    });
    if (!ok) this.playParachute(true);
  }

  // Atterrissage sous parachute
  playParachuteLanding() {
    this.ensureContext();
    // Sample très bas (pic ~0.13) : normalisation unique avant lecture
    if (this.buffers.parachute_landing) {
      this._normalizedLoops ||= new Set();
      if (!this._normalizedLoops.has('parachute_landing')) {
        this._normalizeBuffer(this.buffers.parachute_landing, 0.6);
        this._normalizedLoops.add('parachute_landing');
      }
    }
    const ok = this._playBuffer('parachute_landing', { volume: 0.85, rate: 0.97 + Math.random() * 0.06 });
    if (!ok) this.playParachute(false);
  }

  playBuy() {
    this.ensureContext();
    this._playTone(880, 1180, 0.07, 0.2, 'triangle');
    this._playTone(1320, 1320, 0.09, 0.16, 'sine', 0.06);
  }

  playRoundResult(won) {
    this.ensureContext();
    if (won) {
      this._playTone(392, 392, 0.14, 0.22, 'triangle', 0);
      this._playTone(523, 523, 0.14, 0.22, 'triangle', 0.12);
      this._playTone(659, 659, 0.28, 0.25, 'triangle', 0.24);
    } else {
      this._playTone(330, 310, 0.18, 0.22, 'sawtooth', 0);
      this._playTone(262, 220, 0.34, 0.22, 'sawtooth', 0.18);
    }
  }

  // Mine de proximité : armement puis bip périodique
  playMineArm() {
    this.ensureContext();
    this._playTone(520, 880, 0.09, 0.22, 'triangle');
    this._playTone(880, 1320, 0.12, 0.2, 'triangle', 0.1);
  }

  playMineBeep(urgent = false) {
    this.ensureContext();
    const f = urgent ? 2100 : 1500;
    this._playTone(f, f, 0.06, 0.16, 'square');
  }

  // Réanimation d'un coéquipier (spatialisée si fournie, ex. bot ranimé)
  playRevive(spatial = null) {
    this.ensureContext();
    const { gain, pan } = spatial
      ? this._computeSpatial(spatial.pos, spatial.listenerPos, spatial.listenerRight, 24)
      : { gain: 1, pan: 0 };
    if (gain < 0.03) return;
    this._playTone(392, 523, 0.12, 0.2 * gain, 'triangle', 0, pan);
    this._playTone(523, 784, 0.16, 0.22 * gain, 'triangle', 0.12, pan);
    this._playTone(784, 1046, 0.22, 0.2 * gain, 'sine', 0.26, pan);
  }

  // Joueur à terre : battement sourd
  playDowned() {
    this.ensureContext();
    this._playTone(140, 70, 0.35, 0.3, 'sawtooth');
    this._playNoiseBurst(0.2, 300, 0.25, 0, 'lowpass');
  }

  // Son de victoire (top 1) : cri de foule joyeux (sample OGG), superposé à
  // la musique de célébration lancée par setMusicMode('victory').
  playVictoryFanfare() {
    this.ensureContext();
    if (this.buffers.victory_crowd && !this._victoryCrowdNormalized) {
      this._normalizeBuffer(this.buffers.victory_crowd, 0.92);
      this._victoryCrowdNormalized = true;
    }
    if (this._playBuffer('victory_crowd', { volume: 0.9, fadeOut: 0.25 })) return;
    // Ancienne fanfare synthétisée conservée uniquement en secours si le sample manque
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => this._playTone(f, f, 0.18, 0.24, 'triangle', i * 0.13));
    this._playTone(523, 523, 0.9, 0.16, 'triangle', 0.68);
    this._playTone(659, 659, 0.9, 0.14, 'triangle', 0.68);
    this._playTone(784, 784, 0.9, 0.14, 'triangle', 0.68);
    this._playTone(1046, 1046, 1.1, 0.16, 'sine', 0.68);
  }
}
