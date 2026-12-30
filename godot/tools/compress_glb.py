#!/usr/bin/env python3
"""Compresse les textures embarquées d'un ou plusieurs fichiers GLB.

- Redimensionne les images intégrées (PNG/JPEG) à `--max` pixels max (512 par défaut).
- Les ré-encode en JPEG (qualité 82 par défaut) et met à jour mimeType/bufferViews.
- Réécrit le GLB sur place (sauvegarde l'original en .bak si --backup).

Usage :
    python godot/tools/compress_glb.py godot/assets/models/props/mon_modele.glb
    python godot/tools/compress_glb.py dossier/ --max 512 --quality 82 --backup

Après compression : relancer `godot --headless --path godot --import` puis
supprimer les anciennes textures extraites (mêmes préfixes .png/.png.import)
si Godot ne les a pas nettoyées (il crée alors des .jpg et .jpg.import).
"""
import argparse
import io
import json
import os
import struct
import sys

try:
    from PIL import Image
except ImportError:
    print("Pillow requis : pip install pillow", file=sys.stderr)
    sys.exit(1)


def read_glb(path):
    data = open(path, 'rb').read()
    magic, ver, length = struct.unpack_from('<4sII', data, 0)
    if magic != b'glTF':
        raise ValueError('pas un GLB : ' + path)
    off = 12
    chunks = []
    while off < len(data):
        clen, ctype = struct.unpack_from('<I4s', data, off)
        chunks.append((ctype, data[off + 8:off + 8 + clen]))
        off += 8 + clen
    js = json.loads(chunks[0][1].decode('utf-8'))
    bin_ = chunks[1][1] if len(chunks) > 1 else b''
    return js, bin_


def write_glb(path, js, bin_):
    jb = json.dumps(js, separators=(',', ':')).encode('utf-8')
    while len(jb) % 4 != 0:
        jb += b' '
    bb = bytearray(bin_)
    while len(bb) % 4 != 0:
        bb += b'\x00'
    total = 12 + 8 + len(jb) + 8 + len(bb)
    out = bytearray()
    out += struct.pack('<4sII', b'glTF', 2, total)
    out += struct.pack('<I4s', len(jb), b'JSON') + jb
    out += struct.pack('<I4s', len(bb), b'BIN\x00') + bytes(bb)
    open(path, 'wb').write(bytes(out))


def compress(path, max_dim=512, quality=82):
    js, bin_ = read_glb(path)
    imgs = js.get('images', [])
    img_bvs = {}
    new_img = {}
    for i, im in enumerate(imgs):
        if 'bufferView' not in im:
            continue
        bv_i = im['bufferView']
        bv = js['bufferViews'][bv_i]
        off = bv.get('byteOffset', 0)
        raw = bin_[off:off + bv['byteLength']]
        try:
            pim = Image.open(io.BytesIO(raw))
        except Exception as exc:
            print('  image %d ignorée (%s)' % (i, exc))
            continue
        if pim.mode in ('RGBA', 'LA', 'P'):
            pim = pim.convert('RGBA')
            bg = Image.new('RGB', pim.size, (255, 255, 255))
            bg.paste(pim, mask=pim.split()[-1])
            pim = bg
        else:
            pim = pim.convert('RGB')
        w, h = pim.size
        m = max(w, h)
        if m > max_dim:
            sc = max_dim / float(m)
            pim = pim.resize((max(1, int(w * sc)), max(1, int(h * sc))), Image.LANCZOS)
        buf = io.BytesIO()
        pim.save(buf, format='JPEG', quality=quality, optimize=True)
        new_img[bv_i] = buf.getvalue()
        im['mimeType'] = 'image/jpeg'
        print('  img %d: %dx%d %d Ko -> %dx%d %d Ko' % (
            i, w, h, len(raw) // 1024, pim.size[0], pim.size[1], len(buf.getvalue()) // 1024))
    if not new_img:
        print('  aucune image à compresser')
        return
    new_bin = bytearray()
    for i in range(len(js['bufferViews'])):
        bv = js['bufferViews'][i]
        if i in new_img:
            data = new_img[i]
        else:
            off = bv.get('byteOffset', 0)
            data = bin_[off:off + bv['byteLength']]
        while len(new_bin) % 4 != 0:
            new_bin += b'\x00'
        bv['byteOffset'] = len(new_bin)
        bv['byteLength'] = len(data)
        new_bin += data
    js['buffers'][0]['byteLength'] = len(new_bin)
    write_glb(path, js, bytes(new_bin))


def main():
    ap = argparse.ArgumentParser(description='Compresse les textures embarquées des GLB (JPEG max 512 px).')
    ap.add_argument('paths', nargs='+', help='fichiers .glb ou dossiers')
    ap.add_argument('--max', type=int, default=512, help='taille max des textures en pixels (défaut 512)')
    ap.add_argument('--quality', type=int, default=82, help='qualité JPEG (défaut 82)')
    ap.add_argument('--backup', action='store_true', help='conserve une copie .bak des originaux')
    args = ap.parse_args()
    files = []
    for p in args.paths:
        if os.path.isdir(p):
            for f in sorted(os.listdir(p)):
                if f.lower().endswith('.glb'):
                    files.append(os.path.join(p, f))
        else:
            files.append(p)
    for f in files:
        before = os.path.getsize(f)
        print('==', f, before, 'octets')
        if args.backup:
            open(f + '.bak', 'wb').write(open(f, 'rb').read())
        compress(f, args.max, args.quality)
        after = os.path.getsize(f)
        print('   -> %d octets (-%.0f%%)' % (after, 100.0 * (1 - after / float(before))))


if __name__ == '__main__':
    main()
