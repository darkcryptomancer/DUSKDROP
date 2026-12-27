// Profil joueur persistant (localStorage) : crédits, XP, inventaire, statistiques,
// défis et passe de combat. Les crédits remplacent l'argent réel de la boutique.
import { CHARACTER_MODEL_VARIANTS } from './assets.js';
import { WEAPONS } from './config/weapons.js';

export const STORAGE_KEY = 'strike_arena_profile_v1';
// Profil administrateur séparé (accès gratuit à toute la boutique) — OUTIL DE
// TEST UNIQUEMENT, à retirer de la version finale (avec le code d'accès et le
// panneau Profils associé) ; les autres profils sont des invités. Le rôle admin
// n'est actif que dans l'onglet courant (sessionStorage) et nécessite le code
// d'accès à chaque nouvelle session.
export const ADMIN_STORAGE_KEY = 'strike_arena_profile_admin_v1';
export const ACTIVE_PROFILE_KEY = 'strike_arena_active_profile_v1';
export const ADMIN_ACCESS_CODE = 'SABLE-ADMIN';
export const ADMIN_LEVEL = 50;

export const RARITIES = {
  common: { label: 'COMMUN', color: '#8d9aa3', weight: 0 },
  rare: { label: 'RARE', color: '#4f9dd8', weight: 1 },
  epic: { label: 'ÉPIQUE', color: '#a06fd8', weight: 2 },
  legendary: { label: 'LÉGENDAIRE', color: '#e0a83c', weight: 3 },
};

const RARITY_PRICE = { common: 250, rare: 550, epic: 950, legendary: 1500 };

function hashName(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function rarityFromHash(str) {
  const r = hashName(str) % 100;
  if (r < 50) return 'common';
  if (r < 78) return 'rare';
  if (r < 94) return 'epic';
  return 'legendary';
}

// Finitions d'armes historiques (conservées pour la compatibilité du profil).
export const WEAPON_FINISHES = [
  { id: 'fin_standard', name: 'Standard', rarity: 'common', price: 0, color: null },
];

// Camouflages d'armes (collection) : débloqués par le niveau de l'arme (XP),
// comme dans Warzone. `unlockLevel` = niveau d'arme requis.
export const WEAPON_SKINS = [
  { id: 'skin_standard', name: 'Acier d’origine', rarity: 'common', price: 0, color: null, unlockLevel: 1 },
  { id: 'skin_desert', name: 'Sable', rarity: 'common', price: 250, color: 0xc9a86a, unlockLevel: 2 },
  { id: 'skin_urban', name: 'Urbain', rarity: 'common', price: 300, color: 0x6b7178, unlockLevel: 3 },
  { id: 'skin_crimson', name: 'Cramoisi', rarity: 'rare', price: 550, color: 0xb23a32, unlockLevel: 4 },
  { id: 'skin_navy', name: 'Marine', rarity: 'rare', price: 550, color: 0x2f5878, unlockLevel: 5 },
  { id: 'skin_jungle', name: 'Jungle', rarity: 'rare', price: 600, color: 0x3f5a45, unlockLevel: 6 },
  { id: 'skin_gold', name: 'Or massif', rarity: 'epic', price: 950, color: 0xd9b24a, unlockLevel: 7 },
  { id: 'skin_neon', name: 'Néon', rarity: 'epic', price: 1000, color: 0x7ee787, unlockLevel: 8 },
  { id: 'skin_amethyst', name: 'Améthyste', rarity: 'epic', price: 950, color: 0xa06fd8, unlockLevel: 9 },
  { id: 'skin_obsidian', name: 'Obsidienne', rarity: 'legendary', price: 1500, color: 0x1b1e22, unlockLevel: 10 },
  { id: 'skin_blood', name: 'Sang séché', rarity: 'legendary', price: 1600, color: 0x7a1420, unlockLevel: 11 },
];

// Skins d'armes achetables en crédits dans la boutique. Appliqués uniquement
// sur certains composants de l'arme (crosse, garde-main, poignée, chargeur…).
export const WEAPON_SHOP_SKINS = [
  {
    id: 'wskin_carbon', type: 'skin', name: 'Carbone', rarity: 'common', price: 650,
    style: 'carbon', color: 0x343a40,
    desc: 'Tissage carbone sombre et nervuré sur les pièces métalliques et le chargeur de l’arme.',
  },
  {
    id: 'wskin_camo', type: 'skin', name: 'Camouflage boisé', rarity: 'rare', price: 900,
    style: 'camo', color: 0x5b6245,
    desc: 'Camouflage boisé vert et brun pour les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_sand', type: 'skin', name: 'Sable', rarity: 'rare', price: 850,
    style: 'sand', color: 0xc9a86a,
    desc: 'Finition sable fin et granuleux sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_forest', type: 'skin', name: 'Forêt', rarity: 'epic', price: 1200,
    style: 'forest', color: 0x3f5a45,
    desc: 'Motif forestier dense, feuillages et sous-bois, sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_jungle', type: 'skin', name: 'Camouflage jungle', rarity: 'epic', price: 1150,
    style: 'jungle', color: 0x4a5a2e,
    desc: 'Camouflage tropical vert, brun et sable pour les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_snow', type: 'skin', name: 'Camouflage neige', rarity: 'rare', price: 950,
    style: 'snow', color: 0x9aa6b2,
    desc: 'Camouflage hivernal noir, gris et blanc sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_manga', type: 'skin', name: 'Manga', rarity: 'epic', price: 1300,
    style: 'manga', color: 0xd94a3a, fx: 'manga',
    desc: 'Planches manga noir, blanc et rouge sur les pièces métalliques et le chargeur. Des idéogrammes japonais flottent autour de l’arme.',
  },
  {
    id: 'wskin_cyberpunk', type: 'skin', name: 'Cyberpunk', rarity: 'epic', price: 1400,
    style: 'cyberpunk', color: 0xff3fa4, killFx: 'neon_dance',
    desc: 'Néons rose et cyan, cité futuriste et démon stylisé sur les pièces métalliques et le chargeur. À chaque élimination, un petit démon néon danse sur la culasse et la cible disparaît dans un rayon laser.',
  },
  {
    id: 'wskin_sakura', type: 'skin', name: 'Sakura', rarity: 'epic', price: 1350,
    style: 'sakura', color: 0xf2a6c0,
    desc: 'Cerisiers en fleurs, montagne enneigée et pagode sous une lune rose sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_horror', type: 'skin', name: 'Horreur', rarity: 'epic', price: 1500,
    style: 'horror', color: 0x9b1c1c, fx: 'horror', voice: 'possessed',
    desc: 'Crâne, barbelés, mains ensanglantées et griffures sur un béton sombre, appliqués aux pièces métalliques et au chargeur. Arme démoniaque possédée : fumée noire, braises, sceaux démoniaques et voix démoniaques en jeu.',
  },
  {
    id: 'wskin_retro_gaming', type: 'skin', name: 'Rétro Gaming', rarity: 'epic', price: 1450,
    style: 'retro_gaming', color: 0x35e0ff,
    desc: 'Pixel art rétro-gaming sur grille sombre : envahisseurs, fantômes, manettes, console portable, cœurs, étoiles et zigzags néon cyan et magenta sur les pièces métalliques et le chargeur. De petits cœurs, étoiles et envahisseurs pixelisés flottent autour de l’arme.',
  },
  {
    id: 'wskin_gold', type: 'skin', name: 'Or brossé', rarity: 'legendary', price: 1900,
    style: 'gold', color: 0xd9a72c,
    desc: 'Finition or brossé éclatante sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_diamond', type: 'skin', name: 'Diamant étincelant', rarity: 'legendary', price: 2200,
    style: 'diamond', color: 0xcfe8ff,
    desc: 'Éclats de diamant scintillants avec reflets lumineux sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_elite_commando', type: 'skin', name: 'Élite Commando', rarity: 'legendary', price: 6000,
    style: 'elite_commando', color: 0xd4af37,
    unlockLevel: 10,
    unlockStats: { kills: 150, headshots: 40, wins: 5 },
    desc: 'Skin d’élite carbone et or orné d’un emblème commando, réservé aux joueurs d’élite.',
  },
  {
    id: 'wskin_elite_sniper', type: 'skin', name: 'Élite Sniper', rarity: 'legendary', price: 7500,
    style: 'elite_sniper', color: 0xd4af37,
    unlockLevel: 12,
    unlockStats: { kills: 200, headshots: 80, wins: 6 },
    desc: 'Skin d’élite marbre noir et or orné d’un emblème de tireur d’élite, réservé aux meilleurs snipers. Un petit écran fixé à gauche de la culasse affiche votre total d’éliminations ; à chaque élimination, un smiley souriant animé s’y affiche avant de revenir au compteur.',
  },
  {
    id: 'wskin_neon', type: 'skin', name: 'Néon tactique', rarity: 'epic', price: 1400,
    style: 'neon', animated: true, color: 0x35e0ff,
    desc: 'Circuits néon cyan et magenta animés, défilants et pulsants sur les pièces métalliques et le chargeur.',
  },
  {
    id: 'wskin_rainbow', type: 'skin', name: 'Arc-en-ciel animé', rarity: 'legendary', price: 1800,
    style: 'rainbow', animated: true, color: 0xff6bd6,
    desc: 'Dégradé arc-en-ciel lumineux et défilant sur les pièces métalliques et le chargeur.',
  },
];

// Perks de loadout (façon Warzone), débloqués par le niveau joueur.
export const PERKS = [
  { id: 'none', name: 'Aucun', desc: 'Aucun bonus.', unlockLevel: 1 },
  { id: 'vitality', name: 'Vitalité', desc: 'Régénération de vie plus rapide.', unlockLevel: 1 },
  { id: 'ammo', name: 'Munitions', desc: '+30 % de réserve sur les armes du loadout.', unlockLevel: 2 },
  { id: 'stealth', name: 'Discrétion', desc: 'Pas plus silencieux.', unlockLevel: 3 },
];

// Niveau joueur requis pour débloquer chaque arme dans la collection.
// Au départ (niveau 1) : uniquement les armes de base (pistolets de départ,
// MP5, AK-47, fusil à pompe, couteau). Le reste se débloque progressivement
// avec l'expérience, comme dans Warzone.
export const WEAPON_UNLOCK_LEVELS = {
  // Niveau 1 — armes de base
  knife: 1, usp: 1, glock: 1, mp5: 1, ak47: 1, shotgun: 1,
  // Niveau 2
  pistol_g19: 2, uzi: 2, ar_m4a1: 2, sg_870: 2,
  // Niveau 3
  pistol_m1911: 3, smg_mp9: 3, ar_aks74u: 3, sn_700: 3,
  // Niveau 4
  pistol_p226: 4, smg_mat49: 4, ar_m16a1: 4, sg_1897: 4,
  // Niveau 5
  deagle: 5, smg_ump45: 5, ar_m16a4: 5, sg_ithaca: 5,
  // Niveau 6
  rev_python: 6, ar_mk18: 6, bp_aug_a1: 6, sn_m24: 6, sg_sawedoff: 6,
  // Niveau 7
  rev_anaconda: 7, ar_xm177: 7, bp_aug_a3: 7, sn_awm: 7, sg_shortstock: 7,
  // Niveau 8
  rev_m629: 8, ar_g3a3: 8, bp_tavor: 8, sn_svd: 8, awp: 8,
  // Niveau 9
  rev_detective: 9, ar_fal: 9, sn_m82: 9,
  // Niveau 10
  rev_peacemaker: 10,
};

export function weaponUnlockLevel(id) {
  if (WEAPON_UNLOCK_LEVELS[id] != null) return WEAPON_UNLOCK_LEVELS[id];
  // Repli pour toute arme non listée : progression par prix
  const w = WEAPONS[id];
  if (!w) return 1;
  const p = w.price || 0;
  if (p <= 500) return 2;
  if (p <= 1500) return 3;
  if (p <= 2500) return 4;
  if (p <= 3500) return 5;
  if (p <= 4500) return 6;
  return 7;
}

export const LOADOUT_SLOT_COUNT = 5;
export function defaultLoadouts() {
  return Array.from({ length: LOADOUT_SLOT_COUNT }, (_, i) => ({
    name: `Loadout ${i + 1}`,
    primary: i === 0 ? 'ak47' : null,
    secondary: 'usp',
    lethal: 'he',
    tactical: 'flash',
    plates: 2,
    perk: 'none',
  }));
}

// Réticules achetables (composants de visée : boutique + armurerie par arme).
export const RETICLES = [
  { id: 'ret_default', name: 'Réticule standard', rarity: 'common', price: 0, style: 'default', desc: 'Croix verte classique à quatre traits et point central.' },
  { id: 'ret_dot', name: 'Point rouge', rarity: 'common', price: 250, style: 'dot', desc: 'Point rouge lumineux seul, idéal pour les tirs rapides.' },
  { id: 'ret_cross', name: 'Croix fine', rarity: 'rare', price: 500, style: 'cross', desc: 'Croix fine claire qui s’écarte selon la dispersion.' },
  { id: 'ret_circle', name: 'Cercle tactique', rarity: 'rare', price: 600, style: 'circle', desc: 'Cercle dynamique avec point central.' },
  { id: 'ret_chevron', name: 'Chevron', rarity: 'epic', price: 900, style: 'chevron', desc: 'Chevron doré au-dessus du point de visée.' },
  { id: 'ret_holo', name: 'Holographique', rarity: 'legendary', price: 1400, style: 'holo', desc: 'Double anneau holographique vert avec point lumineux.' },
];

// Boosts consommables : achetés en crédits, consommés à la partie suivante.
export const BOOSTS = [
  {
    id: 'boost_xp2', type: 'boost', boost: 'xp2', name: 'Boost 2X XP', rarity: 'rare', price: 400,
    desc: 'Double l’XP gagnée pendant la prochaine partie.',
  },
  {
    id: 'boost_life', type: 'boost', boost: 'secondLife', name: 'Seconde vie', rarity: 'epic', price: 700,
    desc: 'Renaît une fois avec 50 PV au lieu d’être éliminé.',
  },
];

// Chargeurs améliorés : augmentent la capacité des chargeurs et la réserve.
export const MAG_UPGRADES = [
  {
    id: 'mag_1', type: 'mag', level: 1, name: 'Chargeur étendu I', rarity: 'rare', price: 800,
    desc: '+30 % de munitions (chargeur + réserve) pour les armes de votre loadout.',
  },
  {
    id: 'mag_2', type: 'mag', level: 2, name: 'Chargeur étendu II', rarity: 'epic', price: 1600,
    desc: '+60 % de munitions (chargeur + réserve) pour les armes de votre loadout.', requires: 'mag_1',
  },
];

// Cartes de visite affichées sur le profil.
export const CALLING_CARDS = [
  { id: 'card_recrue', name: 'Recrue', rarity: 'common', price: 0, gradient: 'linear-gradient(135deg,#2c3438,#4a5a5f)' },
  { id: 'card_dune', name: 'Dune', rarity: 'common', price: 250, gradient: 'linear-gradient(135deg,#6b5334,#c9a86a)' },
  { id: 'card_lagon', name: 'Lagon', rarity: 'rare', price: 550, gradient: 'linear-gradient(135deg,#123a4a,#2f8ba3)' },
  { id: 'card_couchant', name: 'Couchant', rarity: 'rare', price: 550, gradient: 'linear-gradient(135deg,#5a2a1e,#e0742e)' },
  { id: 'card_orage', name: 'Orage', rarity: 'epic', price: 950, gradient: 'linear-gradient(135deg,#1a2438,#5a6ac8)' },
  { id: 'card_braise', name: 'Braise', rarity: 'epic', price: 950, gradient: 'linear-gradient(135deg,#3a1410,#ff5a2a)' },
  { name: 'Mirage', id: 'card_mirage', rarity: 'legendary', price: 1500, gradient: 'linear-gradient(135deg,#2a1030,#d84fa0)' },
];

// Opérateurs : un personnage du pack par entrée.
export const OPERATOR_ITEMS = CHARACTER_MODEL_VARIANTS.map((variant) => {
  const short = variant.replace(/^char_/, '');
  const name = short.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const rarity = rarityFromHash(short);
  return {
    id: `op_${short}`,
    type: 'operator',
    name,
    variant,
    rarity,
    price: RARITY_PRICE[rarity],
  };
});

export const SHOP_ITEMS = [
  ...WEAPON_FINISHES.filter((f) => f.price > 0).map((f) => ({ ...f, type: 'finish' })),
  ...WEAPON_SHOP_SKINS,
  ...RETICLES.map((r) => ({ ...r, type: 'reticle' })),
  ...BOOSTS,
  ...MAG_UPGRADES,
  ...CALLING_CARDS.map((c) => ({ ...c, type: 'card' })),
  ...OPERATOR_ITEMS,
];

export const ITEM_BY_ID = new Map(SHOP_ITEMS.map((it) => [it.id, it]));
const ALL_SHOP_ITEM_IDS = Array.from(ITEM_BY_ID.keys());

// Défis : progression calculée depuis les statistiques cumulées.
export const CHALLENGES = [
  { id: 'chal_kills', name: 'Chasseur', desc: 'Éliminer 25 adversaires', stat: 'kills', goal: 25, reward: 300 },
  { id: 'chal_wins', name: 'Invaincu', desc: 'Gagner 3 parties', stat: 'wins', goal: 3, reward: 450 },
  { id: 'chal_headshots', name: 'Tireur d’élite', desc: '10 éliminations à la tête', stat: 'headshots', goal: 10, reward: 350 },
  { id: 'chal_matches', name: 'Vétéran', desc: 'Jouer 10 parties', stat: 'matches', goal: 10, reward: 250 },
];

// Passe de combat : paliers débloqués à l'XP cumulée.
export const PASS_TIERS = [
  { tier: 1, xp: 250, type: 'coins', amount: 150 },
  { tier: 2, xp: 600, type: 'item', itemId: 'card_dune' },
  { tier: 3, xp: 1100, type: 'coins', amount: 250 },
  { tier: 4, xp: 1800, type: 'coins', amount: 300 },
  { tier: 5, xp: 2600, type: 'coins', amount: 350 },
  { tier: 6, xp: 3600, type: 'item', itemId: 'card_orage' },
  { tier: 7, xp: 4800, type: 'coins', amount: 500 },
  { tier: 8, xp: 6200, type: 'coins', amount: 450 },
  { tier: 9, xp: 8000, type: 'coins', amount: 800 },
  { tier: 10, xp: 10000, type: 'coins', amount: 900 },
];

export function xpForLevel(level) {
  return 200 * (level - 1) * (level - 1);
}

export function levelForXp(xp) {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 200));
}

// Niveau d'arme (style Warzone) : chaque arme gagne son XP en étant utilisée.
export function weaponXpForLevel(level) {
  return 120 * (level - 1) * (level - 1);
}

export function weaponLevelForXp(xp) {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 120));
}

const DEFAULT_OWNED = [
  'fin_standard', 'card_recrue', 'op_soldier_male', 'op_soldier_female',
  'skin_standard', 'ret_default',
];

export class PlayerProfile {
  constructor(storage = globalThis.localStorage, session = globalThis.sessionStorage) {
    this.storage = storage;
    this.session = session || null;
    this.role = 'guest';
    try {
      // Rôle admin uniquement dans l'onglet/session où le code a été saisi
      if (this.session?.getItem(ACTIVE_PROFILE_KEY) === 'admin') this.role = 'admin';
    } catch { /* session indisponible */ }
    this.data = this._load(this.role);
    if (this.role === 'admin') this._applyAdminProfile();
  }

  isAdmin() {
    return this.role === 'admin';
  }

  roleLabel() {
    return this.isAdmin() ? 'Administrateur' : 'Invité';
  }

  _storageKey(role = this.role) {
    return role === 'admin' ? ADMIN_STORAGE_KEY : STORAGE_KEY;
  }

  // Complète le profil administrateur : niveau élevé + tout l'inventaire
  // de la boutique (les privilèges admin restent aussi appliqués par les
  // méthodes owns/buy/unlocked, même si le stockage est vide ou altéré).
  _applyAdminProfile() {
    if (!this.data) return;
    const allOwned = new Set([...(this.data.owned || []), ...ALL_SHOP_ITEM_IDS]);
    this.data.owned = Array.from(allOwned);
    const adminXp = xpForLevel(ADMIN_LEVEL);
    this.data.xp = Math.max(this.data.xp || 0, adminXp);
    this.data.xpEarned = Math.max(this.data.xpEarned || 0, adminXp);
  }

  // Quitte le profil courant, charge/sauvegarde celui du rôle demandé.
  // Passer en 'admin' exige le code administrateur (ADMIN_ACCESS_CODE).
  switchRole(role, opts = {}) {
    if (role !== 'admin' && role !== 'guest') return false;
    if (role === this.role) return true;
    if (role === 'admin') {
      const code = String(opts.code || '').trim().toUpperCase();
      if (code !== ADMIN_ACCESS_CODE) return false;
    }
    const language = this.data?.language || 'en';
    this.save();
    this.role = role;
    this.data = this._load(role);
    if (role === 'admin') this._applyAdminProfile();
    this.data.language = language;
    try {
      if (this.session) {
        if (role === 'admin') this.session.setItem(ACTIVE_PROFILE_KEY, 'admin');
        else this.session.removeItem(ACTIVE_PROFILE_KEY);
      }
    } catch { /* session indisponible */ }
    this.save();
    return true;
  }

  _defaults(role = 'guest') {
    const admin = role === 'admin';
    return {
      name: admin ? 'Administrateur' : 'Invité',
      coins: 1500,
      language: 'en', // 'en' par défaut, 'fr' en option
      xp: admin ? xpForLevel(ADMIN_LEVEL) : 0,
      xpEarned: admin ? xpForLevel(ADMIN_LEVEL) : 0, // XP cumulée (niveau / passe) : dépenser l'XP ne fait pas perdre de niveau
      weaponXp: {}, // XP par arme : { armeId: xp }
      owned: admin
        ? Array.from(new Set([...DEFAULT_OWNED, ...ALL_SHOP_ITEM_IDS]))
        : [...DEFAULT_OWNED],
      equipped: {
        finish: 'fin_standard', operator: 'op_soldier_male', card: 'card_recrue',
        skin: 'skin_standard', reticle: 'ret_default', mag: null,
      },
      stats: { matches: 0, wins: 0, kills: 0, headshots: 0, deaths: 0, coinsEarned: 0 },
      attachments: {}, // accessoires montés : { armeId: [accessoireId, ...] }
      camos: {}, // camouflage par arme : { armeId: skinId }
      weaponSkins: {}, // skin boutique choisi par arme en armurerie : { armeId: skinId | 'none' }
      reticles: {}, // réticule acheté comme composant par arme : { armeId: reticleId }
      boosts: { xp2: 0, secondLife: 0 }, // boosts consommables achetés
      loadouts: defaultLoadouts(), // 5 loadouts façon Warzone
      activeLoadout: 0,
      loadout: { primary: null, pistol: 'usp' }, // ancien format (migration)
      loadoutOwned: ['usp'],
      skinLibrary: [], // bibliothèque de skins (opérateurs favoris)
      claimedChallenges: [],
      claimedPass: [],
    };
  }

  _load(role = this.role) {
    try {
      const raw = this.storage?.getItem(this._storageKey(role));
      if (!raw) return this._defaults(role);
      const parsed = JSON.parse(raw);
      const base = this._defaults(role);
      const loaded = {
        ...base,
        ...parsed,
        language: parsed.language || base.language,
        stats: { ...base.stats, ...(parsed.stats || {}) },
        equipped: { ...base.equipped, ...(parsed.equipped || {}) },
        attachments: { ...base.attachments, ...(parsed.attachments || {}) },
        camos: { ...base.camos, ...(parsed.camos || {}) },
        weaponSkins: { ...base.weaponSkins, ...(parsed.weaponSkins || {}) },
        reticles: { ...base.reticles, ...(parsed.reticles || {}) },
        weaponXp: { ...base.weaponXp, ...(parsed.weaponXp || {}) },
        boosts: { ...base.boosts, ...(parsed.boosts || {}) },
        loadouts: Array.isArray(parsed.loadouts) && parsed.loadouts.length
          ? base.loadouts.map((def, i) => ({ ...def, ...(parsed.loadouts[i] || {}) }))
          : (() => {
              const list = base.loadouts;
              if (parsed.loadout) {
                list[0].primary = parsed.loadout.primary || list[0].primary;
                list[0].secondary = parsed.loadout.pistol || list[0].secondary;
              }
              return list;
            })(),
        activeLoadout: Number.isInteger(parsed.activeLoadout)
          ? Math.max(0, Math.min(LOADOUT_SLOT_COUNT - 1, parsed.activeLoadout))
          : 0,
        loadout: { ...base.loadout, ...(parsed.loadout || {}) },
        loadoutOwned: Array.isArray(parsed.loadoutOwned) && parsed.loadoutOwned.length ? parsed.loadoutOwned : base.loadoutOwned,
        skinLibrary: Array.isArray(parsed.skinLibrary) ? parsed.skinLibrary : [],
        xpEarned: parsed.xpEarned ?? parsed.xp ?? 0,
        owned: Array.isArray(parsed.owned) && parsed.owned.length ? parsed.owned : base.owned,
        claimedChallenges: parsed.claimedChallenges || [],
        claimedPass: parsed.claimedPass || [],
      };
      if (role === 'admin') {
        loaded.owned = Array.from(new Set([...(loaded.owned || []), ...ALL_SHOP_ITEM_IDS]));
        const adminXp = xpForLevel(ADMIN_LEVEL);
        loaded.xp = Math.max(loaded.xp || 0, adminXp);
        loaded.xpEarned = Math.max(loaded.xpEarned || 0, adminXp);
      }
      return loaded;
    } catch {
      return this._defaults(role);
    }
  }

  save() {
    try {
      this.storage?.setItem(this._storageKey(this.role), JSON.stringify(this.data));
    } catch {
      /* stockage indisponible : profil en mémoire seulement */
    }
  }

  get coins() { return this.data.coins; }
  get xp() { return this.data.xp; }
  get xpEarned() { return this.data.xpEarned || 0; }
  get level() { return levelForXp(this.xpEarned); }
  get stats() { return this.data.stats; }

  levelProgress() {
    const level = this.level;
    const from = xpForLevel(level);
    const to = xpForLevel(level + 1);
    const current = this.xpEarned;
    return { level, from, to, current, ratio: Math.max(0, Math.min(1, (current - from) / Math.max(1, to - from))) };
  }

  addCoins(n) {
    if (!n) return;
    this.data.coins = Math.max(0, this.data.coins + n);
    if (n > 0) this.data.stats.coinsEarned += n;
    this.save();
  }

  addXp(n) {
    if (!n) return;
    this.data.xp = Math.max(0, this.data.xp + n);
    this.data.xpEarned = Math.max(0, (this.data.xpEarned || 0) + n);
    this.save();
  }

  // Dépense de l'XP (prévu pour l'achat d'armes) : ne touche pas au niveau
  spendXp(n) {
    if (n <= 0 || this.data.xp < n) return false;
    this.data.xp -= n;
    this.save();
    return true;
  }

  weaponXpOf(id) {
    return this.data.weaponXp?.[id] || 0;
  }

  weaponLevel(id) {
    return weaponLevelForXp(this.weaponXpOf(id));
  }

  weaponLevelProgress(id) {
    const xp = this.weaponXpOf(id);
    const level = weaponLevelForXp(xp);
    const from = weaponXpForLevel(level);
    const to = weaponXpForLevel(level + 1);
    return { level, from, to, current: xp, ratio: Math.max(0, Math.min(1, (xp - from) / Math.max(1, to - from))) };
  }

  addWeaponXp(id, n) {
    if (!id || !n) return;
    this.data.weaponXp ||= {};
    this.data.weaponXp[id] = (this.data.weaponXp[id] || 0) + n;
    this.save();
  }

  owns(id) {
    if (this.isAdmin() && ITEM_BY_ID.has(id)) return true;
    return this.data.owned.includes(id);
  }

  equippedOf(type) {
    return this.data.equipped[type] || null;
  }

  // Prérequis « tryhard » d'un article boutique (niveau joueur + statistiques).
  shopItemRequirementState(item) {
    const list = [];
    if (!item || this.isAdmin()) return list;
    if (item.unlockLevel) {
      const cur = this.level;
      list.push({
        key: 'level', label: `Niveau ${item.unlockLevel}`,
        current: Math.min(cur, item.unlockLevel), raw: cur, goal: item.unlockLevel, ok: cur >= item.unlockLevel,
      });
    }
    if (item.unlockStats) {
      const labels = { kills: 'Éliminations', headshots: 'Tirs à la tête', wins: 'Victoires', matches: 'Parties' };
      for (const [stat, goal] of Object.entries(item.unlockStats)) {
        const cur = this.data.stats?.[stat] || 0;
        list.push({
          key: stat, label: labels[stat] || stat,
          current: Math.min(cur, goal), raw: cur, goal, ok: cur >= goal,
        });
      }
    }
    return list;
  }

  shopItemUnlocked(item) {
    return this.isAdmin() || this.shopItemRequirementState(item).every((r) => r.ok);
  }

  buy(id) {
    const item = ITEM_BY_ID.get(id);
    if (!item) return false;
    // Profil administrateur : tout le panel de la boutique est gratuit,
    // sans condition de crédits ni de prérequis.
    if (this.isAdmin()) {
      if (item.type === 'boost') {
        this.data.boosts ||= { xp2: 0, secondLife: 0 };
        this.data.boosts[item.boost] = (this.data.boosts[item.boost] || 0) + 1;
      } else if (!this.data.owned.includes(id)) {
        this.data.owned.push(id);
      }
      this.save();
      return true;
    }
    if (this.data.coins < item.price) return false;
    if (item.requires && !this.owns(item.requires)) return false;
    if (!this.shopItemUnlocked(item)) return false;
    if (item.type === 'boost') {
      // Boost consommable : stocké puis consommé au début de la partie suivante
      this.data.coins -= item.price;
      this.data.boosts ||= { xp2: 0, secondLife: 0 };
      this.data.boosts[item.boost] = (this.data.boosts[item.boost] || 0) + 1;
      this.save();
      return true;
    }
    if (this.owns(id)) return false;
    this.data.coins -= item.price;
    this.data.owned.push(id);
    this.save();
    return true;
  }

  equip(id) {
    const item = ITEM_BY_ID.get(id);
    if (!item || !this.owns(id)) return false;
    const slot = item.type === 'finish' ? 'finish'
      : item.type === 'card' ? 'card'
      : item.type === 'operator' ? 'operator'
      : item.type === 'skin' ? 'skin'
      : item.type === 'reticle' ? 'reticle'
      : item.type === 'mag' ? 'mag' : null;
    if (!slot) return false;
    this.data.equipped[slot] = id;
    // Équiper un skin en boutique en fait le skin par défaut des armes du
    // loadout ; les choix individuels par arme (armurerie) sont conservés pour
    // pouvoir avoir des skins différents sur chaque arme.
    this.save();
    return true;
  }

  // Réticule équipé sur une arme (composant de visée acheté). Retombe sur le
  // réticule global équipé en boutique, puis sur le réticule standard.
  weaponReticle(weaponId) {
    const valid = (id) => {
      const item = ITEM_BY_ID.get(id);
      return !!item && item.type === 'reticle' && this.owns(id);
    };
    const perWeapon = this.data.reticles?.[weaponId];
    if (valid(perWeapon)) return perWeapon;
    const global = this.data.equipped?.reticle;
    if (valid(global)) return global;
    return 'ret_default';
  }

  // Équipe un réticule possédé comme composant de visée d'une arme précise.
  setWeaponReticle(weaponId, reticleId) {
    if (!weaponId || !WEAPONS[weaponId]) return false;
    const item = ITEM_BY_ID.get(reticleId);
    if (!item || item.type !== 'reticle' || !this.owns(reticleId)) return false;
    this.data.reticles ||= {};
    this.data.reticles[weaponId] = reticleId;
    this.save();
    return true;
  }

  // Niveau de chargeur amélioré possédé (0, 1 ou 2)
  magLevel() {
    if (this.isAdmin() || this.owns('mag_2')) return 2;
    if (this.owns('mag_1')) return 1;
    return 0;
  }

  hasBoost(key) {
    return (this.data.boosts?.[key] || 0) > 0;
  }

  consumeBoost(key) {
    if (!this.hasBoost(key)) return false;
    this.data.boosts[key]--;
    this.save();
    return true;
  }

  // -------------------------------------------------------------------------
  // Collection (façon Warzone) : armes et camouflages débloqués par l'XP
  // -------------------------------------------------------------------------
  weaponUnlockLevel(id) {
    return weaponUnlockLevel(id);
  }

  weaponUnlocked(id) {
    return this.isAdmin() || this.level >= weaponUnlockLevel(id);
  }

  camoUnlockLevel(camoId) {
    return WEAPON_SKINS.find((s) => s.id === camoId)?.unlockLevel || 1;
  }

  camoUnlocked(weaponId, camoId) {
    return this.isAdmin() || this.weaponLevel(weaponId) >= this.camoUnlockLevel(camoId);
  }

  getWeaponCamo(weaponId) {
    return this.data.camos?.[weaponId] || 'skin_standard';
  }

  // Skin boutique sélectionné pour une arme en armurerie ('none' = aucun skin
  // boutique volontairement, null = pas de choix individuel).
  getWeaponShopSkin(weaponId) {
    const per = this.data.weaponSkins?.[weaponId];
    if (per === 'none') return 'none';
    if (!per) return null;
    const s = WEAPON_SHOP_SKINS.find((sk) => sk.id === per);
    return s && this.owns(s.id) ? s : null;
  }

  setWeaponShopSkin(weaponId, skinId) {
    if (!weaponId || !WEAPONS[weaponId]) return false;
    this.data.weaponSkins ||= {};
    if (!skinId || skinId === 'none') {
      this.data.weaponSkins[weaponId] = 'none';
      this.save();
      return true;
    }
    const s = WEAPON_SHOP_SKINS.find((sk) => sk.id === skinId);
    if (!s || !this.owns(s.id)) return false;
    this.data.weaponSkins[weaponId] = s.id;
    this.save();
    return true;
  }

  clearWeaponShopSkin(weaponId) {
    if (this.data.weaponSkins && weaponId in this.data.weaponSkins) {
      delete this.data.weaponSkins[weaponId];
      this.save();
    }
  }

  // Réinitialise la personnalisation d'une arme : elle réutilise le skin
  // boutique par défaut du loadout (ou standard) et son camouflage standard.
  resetWeaponSkinCustomization(weaponId) {
    if (!weaponId || !WEAPONS[weaponId]) return false;
    this.data.camos ||= {};
    this.data.camos[weaponId] = 'skin_standard';
    if (this.data.weaponSkins) delete this.data.weaponSkins[weaponId];
    this.save();
    return true;
  }

  setWeaponCamo(weaponId, camoId) {
    if (!WEAPON_SKINS.some((s) => s.id === camoId)) return false;
    if (!this.camoUnlocked(weaponId, camoId)) return false;
    this.data.camos ||= {};
    this.data.camos[weaponId] = camoId;
    // Choisir un camouflage XP en armurerie reprend la main sur le skin
    // boutique pour cette arme uniquement (sans toucher au skin global).
    this.data.weaponSkins ||= {};
    this.data.weaponSkins[weaponId] = 'none';
    this.save();
    return true;
  }

  // Camouflage XP propre à l'arme (sans le skin boutique global).
  weaponCamoFor(weaponId) {
    const camoId = this.data.camos?.[weaponId] || 'skin_standard';
    if (camoId !== 'skin_standard') {
      const camo = WEAPON_SKINS.find((s) => s.id === camoId);
      if (camo) return camo;
    }
    return WEAPON_SKINS.find((s) => s.id === 'skin_standard') || null;
  }

  // L'arme fait-elle partie du loadout actif (primaire ou secondaire) ?
  weaponInActiveLoadout(weaponId) {
    const lo = this.getActiveLoadout?.();
    return !!lo && (lo.primary === weaponId || lo.secondary === weaponId);
  }

  // Skin effectif d'une arme : le skin boutique équipé ne s'applique qu'aux
  // armes du loadout (`opts.loadout` !== false). Les autres armes (butin,
  // pistolet de début de largage, armes achetées en partie) gardent seulement
  // leur camouflage XP propre (standard par défaut = aucun skin).
  weaponSkinFor(weaponId, opts = {}) {
    if (opts.loadout !== false) {
      // 1) skin boutique choisi individuellement pour cette arme en armurerie
      const per = this.data.weaponSkins?.[weaponId];
      if (per === 'none') return this.weaponCamoFor(weaponId);
      if (per) {
        const perSkin = WEAPON_SHOP_SKINS.find((s) => s.id === per);
        if (perSkin && this.owns(perSkin.id)) return perSkin;
      }
      // 2) sinon skin boutique équipé globalement en boutique
      const shopId = this.data.equipped?.skin;
      const shopSkin = WEAPON_SHOP_SKINS.find((s) => s.id === shopId);
      if (shopSkin && this.owns(shopSkin.id)) return shopSkin;
    }
    return this.weaponCamoFor(weaponId);
  }

  perkUnlocked(perkId) {
    const perk = PERKS.find((p) => p.id === perkId);
    return !!perk && (this.isAdmin() || this.level >= (perk.unlockLevel || 1));
  }

  // -------------------------------------------------------------------------
  // Loadouts multiples (5 slots) : armes + équipement + perk
  // -------------------------------------------------------------------------
  getLoadout(index = this.data.activeLoadout || 0) {
    this.data.loadouts ||= defaultLoadouts();
    const i = Math.max(0, Math.min(LOADOUT_SLOT_COUNT - 1, index | 0));
    if (!this.data.loadouts[i]) this.data.loadouts[i] = defaultLoadouts()[i];
    return this.data.loadouts[i];
  }

  getActiveLoadout() {
    return this.getLoadout(this.data.activeLoadout || 0);
  }

  setActiveLoadout(index) {
    const i = Math.max(0, Math.min(LOADOUT_SLOT_COUNT - 1, index | 0));
    this.data.activeLoadout = i;
    this.save();
    return i;
  }

  // Une arme peut-elle occuper ce rôle du loadout ? Les fusils snipers
  // (catégorie sniper) sont autorisés en arme principale ET secondaire.
  canEquipLoadoutRole(weaponId, role) {
    const w = WEAPONS[weaponId];
    if (!w) return false;
    if (role === 'primary') return w.slot === 1;
    if (role === 'secondary') return w.slot === 2 || (w.slot === 1 && w.category === 'sniper');
    return false;
  }

  setLoadoutWeapon(slotIndex, role, weaponId) {
    const lo = this.getLoadout(slotIndex);
    if (role !== 'primary' && role !== 'secondary') return false;
    if (weaponId) {
      if (!this.canEquipLoadoutRole(weaponId, role)) return false;
      if (!this.weaponUnlocked(weaponId)) return false;
    }
    lo[role] = weaponId || null;
    this.save();
    return true;
  }

  updateLoadout(slotIndex, patch = {}) {
    const lo = this.getLoadout(slotIndex);
    if ('lethal' in patch) {
      const v = patch.lethal;
      if (v === null || v === 'he' || v === 'mine') lo.lethal = v;
    }
    if ('tactical' in patch) {
      const v = patch.tactical;
      if (v === null || v === 'flash') lo.tactical = v;
    }
    if ('plates' in patch) {
      lo.plates = Math.max(0, Math.min(3, patch.plates | 0));
    }
    if ('perk' in patch) {
      const v = patch.perk;
      if (PERKS.some((p) => p.id === v) && this.perkUnlocked(v)) lo.perk = v;
    }
    if ('name' in patch && typeof patch.name === 'string') {
      lo.name = patch.name.slice(0, 20) || lo.name;
    }
    this.save();
    return lo;
  }

  // Bibliothèque de skins (opérateurs favoris)
  isInSkinLibrary(id) {
    return (this.data.skinLibrary || []).includes(id);
  }

  toggleSkinLibrary(id) {
    this.data.skinLibrary ||= [];
    const idx = this.data.skinLibrary.indexOf(id);
    if (idx >= 0) this.data.skinLibrary.splice(idx, 1);
    else this.data.skinLibrary.push(id);
    this.save();
    return idx < 0;
  }

  recordKill(isHeadshot) {
    this.data.stats.kills++;
    if (isHeadshot) this.data.stats.headshots++;
    this.save();
  }

  recordDeath() {
    this.data.stats.deaths++;
    this.save();
  }

  recordMatch(won) {
    this.data.stats.matches++;
    if (won) this.data.stats.wins++;
    this.save();
  }

  challengeProgress(challenge) {
    return Math.min(challenge.goal, this.data.stats[challenge.stat] || 0);
  }

  canClaimChallenge(challenge) {
    return !this.data.claimedChallenges.includes(challenge.id) && this.challengeProgress(challenge) >= challenge.goal;
  }

  claimChallenge(challenge) {
    if (!this.canClaimChallenge(challenge)) return false;
    this.data.claimedChallenges.push(challenge.id);
    this.data.coins += challenge.reward;
    this.save();
    return true;
  }

  passUnlocked(tier) {
    return this.xpEarned >= tier.xp;
  }

  canClaimPass(tier) {
    return this.passUnlocked(tier) && !this.data.claimedPass.includes(tier.tier);
  }

  claimPass(tier) {
    if (!this.canClaimPass(tier)) return false;
    this.data.claimedPass.push(tier.tier);
    if (tier.type === 'coins') {
      this.data.coins += tier.amount;
    } else if (tier.type === 'item' && tier.itemId && !this.data.owned.includes(tier.itemId)) {
      this.data.owned.push(tier.itemId);
    }
    this.save();
    return true;
  }
}
