#!/usr/bin/env python
# Convertit tous les fichiers audio du jeu (WAV / MP3) en OGG Vorbis.
# Utilise soundfile (libsndfile) et écrit par blocs d'une seconde pour éviter
# les débordements de pile du encodeur Vorbis sur les longs fichiers.
import os
import sys
import soundfile as sf

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DIRS = [
    os.path.join(ROOT, 'assets', 'sfx'),
    os.path.join(ROOT, 'assets', 'music'),
    os.path.join(ROOT, 'assets', 'sfx', 'VOICES'),
]


def convert(src, dst):
    data, sr = sf.read(src)
    channels = 1 if data.ndim == 1 else data.shape[1]
    chunk = max(1, sr)
    with sf.SoundFile(dst, 'w', samplerate=sr, channels=channels, format='OGG', subtype='VORBIS') as out:
        for i in range(0, len(data), chunk):
            out.write(data[i:i + chunk])


def main():
    converted = 0
    skipped = 0
    for base in DIRS:
        for dirpath, _dirs, files in os.walk(base):
            for name in files:
                ext = os.path.splitext(name)[1].lower()
                if ext not in ('.wav', '.mp3'):
                    continue
                src = os.path.join(dirpath, name)
                dst = os.path.join(dirpath, os.path.splitext(name)[0] + '.ogg')
                if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
                    skipped += 1
                    continue
                try:
                    convert(src, dst)
                    converted += 1
                    print('OGG', os.path.relpath(dst, ROOT))
                except Exception as exc:
                    print('ERREUR', os.path.relpath(src, ROOT), exc, file=sys.stderr)
    print(f'Terminé : {converted} converti(s), {skipped} déjà à jour.')


if __name__ == '__main__':
    main()
