// Profil joueur persistant (localStorage) : crédits, XP, inventaire, statistiques,
// défis et passe de combat. Les crédits remplacent l'argent réel de la boutique.
import { CHARACTER_MODEL_VARIANTS } from './assets.js';

export const STORAGE_KEY = 'strike_arena_profile_v1';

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

// Skins d'armes achetables en boutique (appliqués à la vue première personne).
export const WEAPON_SKINS = [
  { id: 'skin_standard', name: 'Acier d’origine', rarity: 'common', price: 0, color: null },
  { id: 'skin_desert', name: 'Sable', rarity: 'common', price: 250, color: 0xc9a86a },
  { id: 'skin_urban', name: 'Urbain', rarity: 'common', price: 300, color: 0x6b7178 },
  { id: 'skin_crimson', name: 'Cramoisi', rarity: 'rare', price: 550, color: 0xb23a32 },
  { id: 'skin_navy', name: 'Marine', rarity: 'rare', price: 550, color: 0x2f5878 },
  { id: 'skin_jungle', name: 'Jungle', rarity: 'rare', price: 600, color: 0x3f5a45 },
  { id: 'skin_gold', name: 'Or massif', rarity: 'epic', price: 950, color: 0xd9b24a },
  { id: 'skin_neon', name: 'Néon', rarity: 'epic', price: 1000, color: 0x7ee787 },
  { id: 'skin_amethyst', name: 'Améthyste', rarity: 'epic', price: 950, color: 0xa06fd8 },
  { id: 'skin_obsidian', name: 'Obsidienne', rarity: 'legendary', price: 1500, color: 0x1b1e22 },
  { id: 'skin_blood', name: 'Sang séché', rarity: 'legendary', price: 1600, color: 0x7a1420 },
];

// Réticules achetables (appliqués au HUD en jeu).
export const RETICLES = [
  { id: 'ret_default', name: 'Réticule standard', rarity: 'common', price: 0, style: 'default' },
  { id: 'ret_dot', name: 'Point rouge', rarity: 'common', price: 250, style: 'dot' },
  { id: 'ret_cross', name: 'Croix fine', rarity: 'rare', price: 500, style: 'cross' },
  { id: 'ret_circle', name: 'Cercle tactique', rarity: 'rare', price: 600, style: 'circle' },
  { id: 'ret_chevron', name: 'Chevron', rarity: 'epic', price: 900, style: 'chevron' },
  { id: 'ret_holo', name: 'Holographique', rarity: 'legendary', price: 1400, style: 'holo' },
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
    desc: '+30 % de munitions dans les chargeurs et en réserve.',
  },
  {
    id: 'mag_2', type: 'mag', level: 2, name: 'Chargeur étendu II', rarity: 'epic', price: 1600,
    desc: '+60 % de munitions dans les chargeurs et en réserve.', requires: 'mag_1',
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
  ...WEAPON_SKINS.map((s) => ({ ...s, type: 'skin' })),
  ...RETICLES.map((r) => ({ ...r, type: 'reticle' })),
  ...BOOSTS,
  ...MAG_UPGRADES,
  ...CALLING_CARDS.map((c) => ({ ...c, type: 'card' })),
  ...OPERATOR_ITEMS,
];

export const ITEM_BY_ID = new Map(SHOP_ITEMS.map((it) => [it.id, it]));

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
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.data = this._load();
  }

  _defaults() {
    return {
      name: 'Opérateur',
      coins: 1500,
      language: 'en', // 'en' par défaut, 'fr' en option
      xp: 0,
      xpEarned: 0, // XP cumulée (niveau / passe) : dépenser l'XP ne fait pas perdre de niveau
      weaponXp: {}, // XP par arme : { armeId: xp }
      owned: [...DEFAULT_OWNED],
      equipped: {
        finish: 'fin_standard', operator: 'op_soldier_male', card: 'card_recrue',
        skin: 'skin_standard', reticle: 'ret_default', mag: null,
      },
      stats: { matches: 0, wins: 0, kills: 0, headshots: 0, deaths: 0, coinsEarned: 0 },
      attachments: {}, // accessoires montés : { armeId: [accessoireId, ...] }
      boosts: { xp2: 0, secondLife: 0 }, // boosts consommables achetés
      loadout: { primary: null, pistol: 'usp' }, // armes de départ équipées
      loadoutOwned: ['usp'], // armes débloquées pour le loadout
      skinLibrary: [], // bibliothèque de skins (opérateurs favoris)
      claimedChallenges: [],
      claimedPass: [],
    };
  }

  _load() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return this._defaults();
      const parsed = JSON.parse(raw);
      const base = this._defaults();
      return {
        ...base,
        ...parsed,
        language: parsed.language || base.language,
        stats: { ...base.stats, ...(parsed.stats || {}) },
        equipped: { ...base.equipped, ...(parsed.equipped || {}) },
        attachments: { ...base.attachments, ...(parsed.attachments || {}) },
        weaponXp: { ...base.weaponXp, ...(parsed.weaponXp || {}) },
        boosts: { ...base.boosts, ...(parsed.boosts || {}) },
        loadout: { ...base.loadout, ...(parsed.loadout || {}) },
        loadoutOwned: Array.isArray(parsed.loadoutOwned) && parsed.loadoutOwned.length ? parsed.loadoutOwned : base.loadoutOwned,
        skinLibrary: Array.isArray(parsed.skinLibrary) ? parsed.skinLibrary : [],
        xpEarned: parsed.xpEarned ?? parsed.xp ?? 0,
        owned: Array.isArray(parsed.owned) && parsed.owned.length ? parsed.owned : base.owned,
        claimedChallenges: parsed.claimedChallenges || [],
        claimedPass: parsed.claimedPass || [],
      };
    } catch {
      return this._defaults();
    }
  }

  save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.data));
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
    return this.data.owned.includes(id);
  }

  equippedOf(type) {
    return this.data.equipped[type] || null;
  }

  buy(id) {
    const item = ITEM_BY_ID.get(id);
    if (!item || this.data.coins < item.price) return false;
    if (item.requires && !this.owns(item.requires)) return false;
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
    this.save();
    return true;
  }

  // Niveau de chargeur amélioré possédé (0, 1 ou 2)
  magLevel() {
    if (this.owns('mag_2')) return 2;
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

  // Loadout : achat d'une arme de départ avec les crédits gagnés en jouant
  buyLoadoutWeapon(id, price) {
    this.data.loadoutOwned ||= ['usp'];
    if (this.data.loadoutOwned.includes(id)) return false;
    if (this.data.coins < price) return false;
    this.data.coins -= price;
    this.data.loadoutOwned.push(id);
    this.save();
    return true;
  }

  setLoadout(primary, pistol) {
    this.data.loadout = { primary: primary || null, pistol: pistol || 'usp' };
    this.save();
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
