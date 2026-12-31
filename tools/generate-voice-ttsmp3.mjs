#!/usr/bin/env node
// Génère les répliques de l'annonceur avec TTSMP3 (voix French Léa / English Kimberly).
// Usage : node tools/generate-voice-ttsmp3.mjs [--force]
//   Par défaut, les répliques dont le .ogg existe déjà (et est déclaré dans le
//   manifeste) sont ignorées : seules les nouvelles répliques sont synthétisées.
//   --force régénère tout.
// Variables d'environnement optionnelles :
//   TTSMP3_VOICE_FR (défaut : Lea — French / Léa)
//   TTSMP3_VOICE_EN (défaut : Kimberly — US English / Kimberley)
//   TTSMP3_API_URL  (défaut : https://ttsmp3.com/makemp3_new.php)
// Les MP3 sont écrits dans assets/sfx/VOICES/{FR,EN}/ (là où le .ogg n'existe
// pas encore) et le manifeste pointe vers les .ogg : lancer ensuite
// python tools/convert-audio-to-ogg.py.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, 'assets/sfx/VOICES');
const manifestPath = path.join(outRoot, 'manifest.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FORCE = process.argv.includes('--force');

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
  // Annonceur par carte (FR / EN) — 4 cartes du jeu
  ['Bienvenue à Sable II.', 'Welcome to Operation Sand II.'],
  ['Opération Sable II, éliminez tous les hostiles de la zone.', 'Operation Sand II, eliminate all hostiles in the zone.'],
  ['Bienvenue aux Alpes de Givre.', 'Welcome to Frost Alps.'],
  ['Opération Alpes de Givre, éliminez tous les hostiles de la zone.', 'Operation Frost Alps, eliminate all hostiles in the zone.'],
  ['Bienvenue à Métropole.', 'Welcome to Metropolis.'],
  ['Opération Métropole, éliminez tous les hostiles de la zone.', 'Operation Metropolis, eliminate all hostiles in the zone.'],
  ["Bienvenue à l'Atoll Perdu.", 'Welcome to Lost Atoll.'],
  ['Opération Atoll Perdu, éliminez tous les hostiles de la zone.', 'Operation Lost Atoll, eliminate all hostiles in the zone.'],
  ["Nouvelle manche. Phase d'achat.", 'New round. Buy phase.'],
  ["Match à mort. Éliminez l'équipe adverse.", 'Team deathmatch. Eliminate the enemy team.'],
  ['Capturez le drapeau adverse.', 'Capture the enemy flag.'],
  ['C4 amorcée.', 'C4 planted.'],
  ['C4 désamorcée.', 'C4 defused.'],
  ['C4 détruite.', 'C4 destroyed.'],
  ['Victoire.', 'Victory.'],
  ['Défaite.', 'Defeat.'],
  ['Go go go.', 'Go go go.'],
  // Skin d'arme parlant (Horreur)
  ["C'est parti !", "Let's go!"],
  ['Je recharge !', 'Reloading!'],
  ["Boum boum, t'es mort !", "Boom boom, you're dead!"],
  ['Plus de munitions !', 'Out of ammo!'],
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadAudio(audioUrl) {
  const audio = await fetch(audioUrl, { headers: { 'User-Agent': UA } });
  if (!audio.ok) throw new Error(`Téléchargement HTTP ${audio.status}`);
  const buf = Buffer.from(await audio.arrayBuffer());
  if (buf.length < 500) throw new Error('Audio vide ou invalide');
  return buf;
}

async function synth(text, voice, lang) {
  const url = process.env.TTSMP3_API_URL || 'https://ttsmp3.com/makemp3_new.php';
  const body = new URLSearchParams({ msg: text, lang: voice, source: 'ttsmp3' });
  let res = null;
  // Limite TTSMP3 : attendre Retry-After puis réessayer
  for (let attempt = 0; attempt < 6; attempt++) {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Origin': 'https://ttsmp3.com',
        'Referer': `https://ttsmp3.com/text-to-speech/${lang === 'fr' ? 'French' : 'English'}/`,
        'User-Agent': UA,
      },
      body,
    });
    if (res.status !== 429) break;
    const wait = Number(res.headers.get('retry-after')) || 20;
    console.warn(`Limite TTSMP3 (429), attente ${wait + 1}s...`);
    await sleep((wait + 1) * 1000);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    if ((data?.Error && data.Error !== 0 && data.Error !== '0') || data?.success === 0) {
      throw new Error(String(data?.Error || 'Réponse TTSMP3 invalide'));
    }
    if (data?.tasktype === 's3' && data?.s3task) {
      // Synthèse asynchrone : attendre que le fichier soit disponible sur S3
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const chk = await fetch('https://ttsmp3.com/inc/checks3.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
          body: new URLSearchParams({ id: data.s3task }),
        });
        if ((await chk.text()).trim() !== '0') {
          return downloadAudio(`https://s3.ca-central-1.amazonaws.com/ttsmp3files/${data.s3task}.mp3`);
        }
      }
      throw new Error('Délai dépassé pour la synthèse S3');
    }
    const audioUrl = data?.URL || data?.data?.URL;
    if (!audioUrl) throw new Error('Réponse TTSMP3 sans URL');
    return downloadAudio(audioUrl);
  }
  return Buffer.from(await res.arrayBuffer());
}

function readExistingManifest() {
  if (!fs.existsSync(manifestPath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function writeManifest(manifest) {
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(manifestPath, JSON.stringify(sorted, null, 2) + '\n');
}

async function main() {
  const voiceFr = process.env.TTSMP3_VOICE_FR || 'Lea';
  const voiceEn = process.env.TTSMP3_VOICE_EN || 'Kimberly';
  const existing = readExistingManifest();
  // On ne conserve que les entrées dont le .ogg existe encore (retire les obsolètes).
  const manifest = {};
  for (const [key, rel] of Object.entries(existing)) {
    if (typeof rel === 'string' && fs.existsSync(path.join(root, rel))) manifest[key] = rel;
  }
  fs.mkdirSync(path.join(outRoot, 'FR'), { recursive: true });
  fs.mkdirSync(path.join(outRoot, 'EN'), { recursive: true });
  let ok = 0;
  let skipped = 0;
  let fail = 0;
  for (const [fr, en] of PHRASES) {
    for (const [lang, text, voice, dir] of [['fr', fr, voiceFr, 'FR'], ['en', en, voiceEn, 'EN']]) {
      const s = slug(text, lang);
      const rel = `assets/sfx/VOICES/${dir}/${s}.ogg`;
      const oggFile = path.join(root, rel);
      if (!FORCE && manifest[s] && fs.existsSync(oggFile)) {
        skipped++;
        continue;
      }
      const file = path.join(outRoot, dir, `${s}.mp3`);
      try {
        const buf = await synth(text, voice, lang);
        fs.writeFileSync(file, buf);
        manifest[s] = rel;
        ok++;
        console.log(`OK ${s}`);
      } catch (err) {
        fail++;
        console.warn(`ÉCHEC ${s} : ${err.message}`);
        if (fs.existsSync(file) && fs.statSync(file).size >= 500) {
          manifest[s] = rel;
          console.warn(`  → fichier existant conservé pour ${s}`);
        }
      }
      writeManifest(manifest);
      await sleep(250);
    }
  }
  writeManifest(manifest);
  console.log(`Terminé : ${ok} réplique(s) générée(s), ${skipped} ignorée(s) (déjà en .ogg), ${fail} échec(s).`);
  console.log('Lancez ensuite : python tools/convert-audio-to-ogg.py');
}

main().catch((err) => { console.error(err); process.exit(1); });
