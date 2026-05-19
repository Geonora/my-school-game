/** Covers any point on the 520×380 battlefield from any tower position. */

export const SNIPER_MAP_RANGE = Math.ceil(Math.hypot(520, 380)) + 32;



export type TowerTypeId = "blaster" | "cannon" | "sniper" | "frost" | "engineer";



export type TowerTypeDef = {

  id: TowerTypeId;

  name: string;

  description: string;

  baseCost: number;

  range: number;

  damage: number;

  fireCooldown: number;

  color: string;

  projectileColor: string;

  radius: number;

  splashRadius?: number;

  slowMultiplier?: number;

  slowDuration?: number;

};



export const TOWER_TYPES: Record<TowerTypeId, TowerTypeDef> = {

  blaster: {

    id: "blaster",

    name: "Blaster",

    description: "Fast shots at medium range. Good when many enemies show up at once.",

    baseCost: 25,

    range: 88,

    damage: 9,

    fireCooldown: 0.32,

    color: "#6c8cff",

    projectileColor: "#93b4ff",

    radius: 11,

  },

  cannon: {

    id: "cannon",

    name: "Cannon",

    description: "Heavy hits with splash damage. Best when enemies bunch up on the path.",

    baseCost: 42,

    range: 72,

    damage: 32,

    fireCooldown: 1.15,

    color: "#f59e0b",

    projectileColor: "#fbbf24",

    radius: 14,

    splashRadius: 28,

  },

  sniper: {

    id: "sniper",

    name: "Focus Tower",

    description: "Can reach anywhere on the path. One big help per turn, then a short wait.",

    baseCost: 55,

    range: SNIPER_MAP_RANGE,

    damage: 85,

    fireCooldown: 1.75,

    color: "#a78bfa",

    projectileColor: "#c4b5fd",

    radius: 10,

  },

  frost: {

    id: "frost",

    name: "Freeze",

    description: "Slows enemies on the path so your other towers have more time.",

    baseCost: 38,

    range: 92,

    damage: 6,

    fireCooldown: 0.85,

    color: "#4fd1c5",

    projectileColor: "#99f6e4",

    radius: 12,

    slowMultiplier: 0.45,

    slowDuration: 2.2,

  },

  engineer: {

    id: "engineer",

    name: "Engineer",

    description:

      "Buffs nearby towers and sets traps on the path that root enemies and deal damage.",

    baseCost: 45,

    range: 0,

    damage: 0,

    fireCooldown: 999,

    color: "#f97316",

    projectileColor: "#fdba74",

    radius: 13,

  },

};



export const TOWER_TYPE_LIST = Object.values(TOWER_TYPES);

export const MAX_TOWER_LEVEL = 3;



export type SavedTower = {

  id: string;

  typeId: TowerTypeId;

  x: number;

  y: number;

  level: number;

};



export type TowerStats = {

  typeId: TowerTypeId;

  name: string;

  level: number;

  range: number;

  damage: number;

  fireCooldown: number;

  color: string;

  projectileColor: string;

  radius: number;

  splashRadius?: number;

  slowMultiplier?: number;

  slowDuration?: number;

};



export function getTowerStats(typeId: TowerTypeId, level: number): TowerStats {

  const def = TOWER_TYPES[typeId];

  const lv = Math.max(1, Math.min(MAX_TOWER_LEVEL, level));

  if (typeId === "engineer") {
    return {
      typeId,
      name: def.name,
      level: lv,
      range: 0,
      damage: 0,
      fireCooldown: 999,
      color: def.color,
      projectileColor: def.projectileColor,
      radius: def.radius + (lv - 1) * 2,
    };
  }

  const scale = 1 + (lv - 1) * 0.22;

  const range =

    typeId === "sniper"

      ? SNIPER_MAP_RANGE

      : Math.round(def.range * (1 + (lv - 1) * 0.12));

  return {

    typeId,

    name: def.name,

    level: lv,

    range,

    damage: Math.round(def.damage * scale),

    fireCooldown: Math.max(0.2, def.fireCooldown * (1 - (lv - 1) * 0.08)),

    color: def.color,

    projectileColor: def.projectileColor,

    radius: def.radius + (lv - 1) * 2,

    splashRadius: def.splashRadius ? Math.round(def.splashRadius * (1 + (lv - 1) * 0.1)) : undefined,

    slowMultiplier: def.slowMultiplier,

    slowDuration: def.slowDuration ? def.slowDuration + (lv - 1) * 0.4 : undefined,

  };

}



export function placementCost(typeId: TowerTypeId): number {

  return TOWER_TYPES[typeId].baseCost;

}



export function upgradeCost(typeId: TowerTypeId, currentLevel: number): number {

  if (currentLevel >= MAX_TOWER_LEVEL) return 0;

  const def = TOWER_TYPES[typeId];

  return Math.round(def.baseCost * (0.65 + currentLevel * 0.45));

}



export function isTowerTypeId(v: string): v is TowerTypeId {

  return v in TOWER_TYPES;

}


