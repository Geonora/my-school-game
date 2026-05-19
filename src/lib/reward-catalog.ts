/** Persistent rewards students unlock with study points earned from lessons. */



export type RewardCategory = "tower_skin" | "enemy_skin" | "perk";



export type PerkEffectType =

  | "damage_bonus"

  | "session_coins"

  | "range_bonus"

  | "base_hp";



export type PerkEffect = {

  type: PerkEffectType;

  value: number;

};



export type TowerSkinTheme = {

  colorShift: string;

  glow: string;

  accent: string;

};



export type EnemySkinTheme = {

  body: string;

  rim: string;

  eyes: string;

  shape: "round" | "slime" | "robot" | "shadow";

};



export type RewardDef = {

  id: string;

  name: string;

  description: string;

  category: RewardCategory;

  cost: number;

  icon: string;

  towerTheme?: TowerSkinTheme;

  enemyTheme?: EnemySkinTheme;

  perk?: PerkEffect;

};



export const MAX_EQUIPPED_PERKS = 2;



export const STUDY_POINTS = {

  correctAnswer: 10,

  incorrectAnswer: 3,

  waveCompleteBonus: 35,

  waveCompletePerWave: 8,

} as const;



export const DEFAULT_UNLOCKED_IDS = ["tower_skin_default", "enemy_skin_default"] as const;



export const DEFAULT_EQUIPPED = {

  towerSkinId: "tower_skin_default",

  enemySkinId: "enemy_skin_default",

  perkIds: [] as string[],

};



export const REWARD_CATALOG: RewardDef[] = [

  {

    id: "tower_skin_default",

    name: "Classroom colors",

    description: "The usual look for your helpers. Free for everyone.",

    category: "tower_skin",

    cost: 0,

    icon: "🎯",

    towerTheme: { colorShift: "#6c8cff", glow: "#93b4ff", accent: "#c7d2fe" },

  },

  {

    id: "tower_skin_neon",

    name: "Bright hall pass",

    description: "Bright teal and pink colors on all your helpers.",

    category: "tower_skin",

    cost: 120,

    icon: "⚡",

    towerTheme: { colorShift: "#22d3ee", glow: "#f472b6", accent: "#e0f2fe" },

  },

  {

    id: "tower_skin_gold",

    name: "Honor roll gold",

    description: "Gold-star colors and warm highlights on your helpers.",

    category: "tower_skin",

    cost: 150,

    icon: "⭐",

    towerTheme: { colorShift: "#fbbf24", glow: "#fde68a", accent: "#fffbeb" },

  },

  {

    id: "tower_skin_forest",

    name: "Outdoor club",

    description: "Fresh green colors — like a nature or science theme.",

    category: "tower_skin",

    cost: 130,

    icon: "🌲",

    towerTheme: { colorShift: "#4ade80", glow: "#86efac", accent: "#dcfce7" },

  },

  {

    id: "enemy_skin_default",

    name: "Practice problems",

    description: "The regular review cards walking the path.",

    category: "enemy_skin",

    cost: 0,

    icon: "📋",

    enemyTheme: { body: "#f59e0b", rim: "#fcd34d", eyes: "#451a03", shape: "round" },

  },

  {

    id: "enemy_skin_slime",

    name: "Jelly homework",

    description: "Wobbly green cards that are fun to watch on the path.",

    category: "enemy_skin",

    cost: 100,

    icon: "🟢",

    enemyTheme: { body: "#22c55e", rim: "#86efac", eyes: "#14532d", shape: "slime" },

  },

  {

    id: "enemy_skin_robot",

    name: "Robot tutors",

    description: "Boxy robot cards with friendly red lights.",

    category: "enemy_skin",

    cost: 140,

    icon: "🤖",

    enemyTheme: { body: "#94a3b8", rim: "#cbd5e1", eyes: "#ef4444", shape: "robot" },

  },

  {

    id: "enemy_skin_shadow",

    name: "Tricky questions",

    description: "Purple mystery cards drifting along the path.",

    category: "enemy_skin",

    cost: 160,

    icon: "❓",

    enemyTheme: { body: "#7c3aed", rim: "#c4b5fd", eyes: "#ede9fe", shape: "shadow" },

  },

  {

    id: "perk_sharp_ammo",

    name: "Extra credit",

    description: "Your helpers are a little stronger in every lesson (+12% power).",

    category: "perk",

    cost: 180,

    icon: "✨",

    perk: { type: "damage_bonus", value: 0.12 },

  },

  {

    id: "perk_hoarder",

    name: "Allowance boost",

    description: "Start each new lesson with 25 extra coins.",

    category: "perk",

    cost: 150,

    icon: "🪙",

    perk: { type: "session_coins", value: 25 },

  },

  {

    id: "perk_long_range",

    name: "Front-row view",

    description: "Helpers reach a little farther (not Focus Tower — it already reaches the whole path).",

    category: "perk",

    cost: 200,

    icon: "👀",

    perk: { type: "range_bonus", value: 0.1 },

  },

  {

    id: "perk_fortified_base",

    name: "Strong foundation",

    description: "Your base can take 3 more hits before the round ends.",

    category: "perk",

    cost: 175,

    icon: "🏫",

    perk: { type: "base_hp", value: 3 },

  },

];



const catalogById = new Map(REWARD_CATALOG.map((r) => [r.id, r]));



export function getRewardById(id: string): RewardDef | undefined {

  return catalogById.get(id);

}



export function isRewardId(id: string): boolean {

  return catalogById.has(id);

}



export function getTowerSkinTheme(skinId: string): TowerSkinTheme {

  const def = catalogById.get(skinId);

  return def?.towerTheme ?? REWARD_CATALOG[0]!.towerTheme!;

}



export function getEnemySkinTheme(skinId: string): EnemySkinTheme {

  const def = catalogById.get(skinId);

  return def?.enemyTheme ?? REWARD_CATALOG[4]!.enemyTheme!;

}



export function blendColor(base: string, theme: TowerSkinTheme, amount = 0.45): string {

  if (!base.startsWith("#") || base.length < 7) return theme.colorShift;

  const parse = (hex: string) => ({

    r: parseInt(hex.slice(1, 3), 16),

    g: parseInt(hex.slice(3, 5), 16),

    b: parseInt(hex.slice(5, 7), 16),

  });

  const b = parse(base);

  const t = parse(theme.colorShift);

  const mix = (a: number, c: number) => Math.round(a * (1 - amount) + c * amount);

  const r = mix(b.r, t.r);

  const g = mix(b.g, t.g);

  const bl = mix(b.b, t.b);

  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl.toString(16).padStart(2, "0")}`;

}


