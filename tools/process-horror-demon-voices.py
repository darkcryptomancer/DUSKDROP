#!/usr/bin/env python
# Transforme les 8 répliques FR/EN du skin d'arme Horreur en voix démoniaques :
# pitch abaissé, triton, sous-octave, growl, distorsion, modulation et réverb.
# À lancer UNE SEULE FOIS sur les OGG TTSMP3 propres (relancer TTSMP3 + conversion
# avant de ré-exécuter, sinon le traitement se cumule).
# Usage : python tools/process-horror-demon-voices.py
import os
import numpy as np
import soundfile as sf

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FILES = [
    'assets/sfx/VOICES/FR/fr_c_est_parti.ogg',
    'assets/sfx/VOICES/FR/fr_je_recharge.ogg',
    'assets/sfx/VOICES/FR/fr_boum_boum_t_es_mort.ogg',
    'assets/sfx/VOICES/FR/fr_plus_de_munitions.ogg',
    'assets/sfx/VOICES/EN/en_let_s_go.ogg',
    'assets/sfx/VOICES/EN/en_reloading.ogg',
    'assets/sfx/VOICES/EN/en_boom_boom_you_re_dead.ogg',
    'assets/sfx/VOICES/EN/en_out_of_ammo.ogg',
]


def pitch_down(x, factor):
    """Rééchantillonnage (speed down) : baisse le pitch et allonge un peu."""
    if factor == 1.0:
        return x.astype(np.float64).copy()
    n = max(1, int(round((len(x) - 1) / factor)) + 1)
    idx = np.arange(n) * factor
    return np.interp(idx, np.arange(len(x)), x.astype(np.float64))


def pad_to(x, n):
    if len(x) < n:
        return np.pad(x, (0, n - len(x)))
    return x[:n]


def demonize(x, sr):
    # Voix principale très basse (-5 demi-tons) + couche triton (-6) et
    # sous-octave (-12) pour un chœur démoniaque dissonant.
    base = pitch_down(x, 2 ** (-5.0 / 12.0))
    tritone = pitch_down(x, 2 ** (-6.0 / 12.0))
    sub = pitch_down(x, 0.5)
    tail = int(0.24 * sr)
    n = len(base) + tail
    base = pad_to(base, n)
    tritone = pad_to(tritone, n)
    sub = pad_to(sub, n)
    t = np.arange(n) / sr
    # Growl guttural : forte modulation d'amplitude basse fréquence
    growl = base * (0.38 + 0.62 * np.sin(2 * np.pi * 37.0 * t))
    # Chœur possédé : triton avec vibrato/tremolo
    choir = tritone * (0.62 + 0.38 * np.sin(2 * np.pi * 5.5 * t))
    # Distorsion saturée (rasp agressif) sur voix + sous-octave
    drive = 4.2
    dist = np.tanh((base * 1.25 + sub * 0.35) * drive) / np.tanh(drive)
    # Modulation en anneau pour le grain démoniaque
    ring = base * np.sin(2 * np.pi * 43.0 * t)
    dry = base * 0.58 + sub * 0.36 + choir * 0.28 + growl * 0.36 + dist * 0.36 + ring * 0.19
    # Souffle rauque asservi à l'enveloppe de la voix
    rng = np.random.default_rng(1234)
    env = np.convolve(np.abs(base), np.ones(160) / 160.0, mode='same')
    env /= (np.max(env) + 1e-9)
    rasp = rng.standard_normal(n)
    rasp = np.convolve(rasp, np.array([1, -1]), mode='same')
    dry += rasp * env * 0.045
    # Réverbération caverneuse longue (IR bruit décroissant lissé)
    ir_len = int(0.55 * sr)
    ir = rng.standard_normal(ir_len) * np.exp(-np.linspace(0.0, 7.5, ir_len))
    ir = np.convolve(ir, np.ones(10) / 10.0, mode='same')
    ir /= np.sqrt(np.sum(ir * ir)) + 1e-9
    wet = np.convolve(dry, ir, mode='full')[:n]
    out = dry + wet * 0.44
    # Échos sombres
    for delay_s, gain in ((0.12, 0.26), (0.24, 0.16), (0.36, 0.08)):
        d = int(delay_s * sr)
        if d < n:
            out[d:] += dry[:n - d] * gain
    out -= np.mean(out)
    # Saturation finale pour épaissir le timbre
    out = np.tanh(out * 1.05)
    peak = float(np.max(np.abs(out))) or 1.0
    out = out * (0.82 / peak)
    rms = float(np.sqrt(np.mean(out * out)))
    if rms > 0.22:
        out *= 0.22 / rms
    fade_in = max(1, int(0.006 * sr))
    fade_out = max(1, int(0.04 * sr))
    out[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    out[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)
    return out.astype(np.float32)


def main():
    for rel in FILES:
        path = os.path.join(ROOT, rel)
        data, sr = sf.read(path, dtype='float32')
        if data.ndim > 1:
            data = data.mean(axis=1)
        out = demonize(data, sr)
        sf.write(path, out, sr, format='OGG', subtype='VORBIS')
        print(f'DEMON {rel} ({len(data)/sr:.2f}s -> {len(out)/sr:.2f}s)')


if __name__ == '__main__':
    main()
