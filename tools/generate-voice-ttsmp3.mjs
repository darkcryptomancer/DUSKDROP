#!/usr/bin/env node
// Génère les répliques de l'annonceur avec TTSMP3 (voix French Léa / English Kimberley).
// Usage : node tools/generate-voice-ttsmp3.mjs
// Variables d'environnement optionnelles :
//   TTSMP3_VOICE_FR (défaut : fr_fr_lea)
//   TTSMP3_VOICE_EN (défaut : en_us_kimberley)
//   TTSMP3_API_URL  (défaut : https://ttsmp3.com/makemp3_new.php)
// Les fichiers sont écrits dans assets/sfx/VOICES/{FR,EN}/ puis convertis en OGG
// (lancer ensuite : python tools/convert-audio-to-ogg.py).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, 'assets/sfx/VOICES');
const manifestPath = path.join(outRoot, 'manifest.json');

// Répliques FR (source) et leur traduction EN (miroir de i18n.js)
const PHRASES = [
  ['Gaz toxique. Repliez-vous.', 'Toxic gas. Move to safety.'],
  ['Ennemi éliminé.', 'Enemy eliminated.'],
  ['Victoire. Dernier survivant.', 'Victory. Last one standing.'],
  ['Victoire. Dernier binôme survivant.', 'Victory. Last duo standing.'],
  ['Éliminé.', 'Eliminated.'],
  ['Manche gagnée.', 'Round won.'],
  ['Manche perdue.', 'Round lost.'],
  ['Vous êtes éliminé.', 'You are eliminated.'],
  ['La zone se referme.', 'The zone is closing.'],
  ['La zone se referme dans dix secondes.', 'The zone closes in ten seconds.'],
  ['Nouveau cercle sécurisé.', 'New safe circle.'],
  ['Cercle final.', 'Final circle.'],
  ['Vous êtes au bord du gaz.', 'You are at the edge of the gas.'],
  ['De retour dans la zone.', 'Back inside the zone.'],
  ['Gaz toxique. Dégâts accrus.', 'Toxic gas. Increased damage.'],
  ['Votre coéquipier est dans le gaz.', 'Your teammate is in the gas.'],
  ['Santé critique.', 'Critical health.'],
  ['Largage imminent.', 'Drop imminent.'],
  ['Bienvenue à Sable II.', 'Welcome to Sable II.'],
  ['Opération Sable II, éliminez tous les hostiles de la zone.', 'Operation Sable II, eliminate all hostiles in the zone.'],
  ["Nouvelle manche. Phase d'achat.", 'New round. Buy phase.'],
  ['C4 amorcée.', 'C4 planted.'],
  ['C4 désamorcée.', 'C4 defused.'],
  ['C4 détruite.', 'C4 destroyed.'],
  ['Victoire.', 'Victory.'],
  ['Défaite.', 'Defeat.'],
  ['Go go go.', 'Go go go.'],
];

function slug(text, lang) {
  const ascii = String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${lang}_${ascii}`;
}

async function synth(text, voice, lang) {
  const url = process.env.TTSMP3_API_URL || 'https://ttsmp3.com/makemp3_new.php';
  const body = new URLSearchParams({ msg: text, lang: voice, source: 'ttsmp3' });
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    if (!data?.URL) throw new Error(data?.Error || 'Réponse TTSMP3 sans URL');
    const audio = await fetch(data.URL);
    if (!audio.ok) throw new Error(`Téléchargement HTTP ${audio.status}`);
    return Buffer.from(await audio.arrayBuffer());
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const voiceFr = process.env.TTSMP3_VOICE_FR || 'fr_fr_lea';
  const voiceEn = process.env.TTSMP3_VOICE_EN || 'en_us_kimberley';
  let manifest = {};
  if (fs.existsSync(manifestPath)) {
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch { manifest = {}; }
  }
  fs.mkdirSync(path.join(outRoot, 'FR'), { recursive: true });
  fs.mkdirSync(path.join(outRoot, 'EN'), { recursive: true });
  let ok = 0;
  let fail = 0;
  for (const [fr, en] of PHRASES) {
    for (const [lang, text, voice, dir] of [['fr', fr, voiceFr, 'FR'], ['en', en, voiceEn, 'EN']]) {
      const s = slug(text, lang);
      const file = path.join(outRoot, dir, `${s}.mp3`);
      try {
        const buf = await synth(text, voice, lang);
        fs.writeFileSync(file, buf);
        manifest[s] = `assets/sfx/VOICES/${dir}/${s}.mp3`;
        ok++;
        console.log(`OK ${s}`);
      } catch (err) {
        fail++;
        console.warn(`ÉCHEC ${s} : ${err.message}`);
      }
    }
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`Terminé : ${ok} réplique(s) générée(s), ${fail} échec(s).`);
  console.log('Lancez ensuite : python tools/convert-audio-to-ogg.py');
}

main().catch((err) => { console.error(err); process.exit(1); });
