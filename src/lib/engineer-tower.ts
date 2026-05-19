import { GAME_PATH } from "@/lib/tower-placement";
import type { TowerTypeId } from "@/lib/tower-types";

export type SavedTrap = {
  id: string;
  /** Position along the path, 0–1 */
  pathT: number;
  ownerTowerId: string;
};

export type EngineerConfig = {
  buffRadius: number;
  damageMult: number;
  fireCooldownMult: number;
  trapInterval: number;
  maxTraps: number;
  trapDamage: number;
  trapRootDuration: number;
};

const ENGINEER_BY_LEVEL: EngineerConfig[] = [
  {
    buffRadius: 88,
    damageMult: 1.12,
    fireCooldownMult: 0.92,
    trapInterval: 9,
    maxTraps: 2,
    trapDamage: 28,
    trapRootDuration: 1.25,
  },
  {
    buffRadius: 100,
    damageMult: 1.2,
    fireCooldownMult: 0.86,
    trapInterval: 7,
    maxTraps: 3,
    trapDamage: 40,
    trapRootDuration: 1.65,
  },
  {
    buffRadius: 112,
    damageMult: 1.28,
    fireCooldownMult: 0.8,
    trapInterval: 5.5,
    maxTraps: 4,
    trapDamage: 55,
    trapRootDuration: 2.1,
  },
];

/** How close (in path units) an enemy must be to trigger a trap. */
export const TRAP_PATH_TRIGGER_RADIUS = 0.028;

/** Minimum path distance between two traps. */
export const TRAP_MIN_SPACING = 0.06;

export function isEngineerTower(typeId: TowerTypeId): boolean {
  return typeId === "engineer";
}

export function getEngineerConfig(level: number): EngineerConfig {
  const lv = Math.max(1, Math.min(3, level));
  return ENGINEER_BY_LEVEL[lv - 1]!;
}

export function parseTrapsJson(json: string): SavedTrap[] {
  try {
    const arr = JSON.parse(json) as unknown;
    if (!Array.isArray(arr)) return [];
    const out: SavedTrap[] = [];
    for (const item of arr) {
      if (typeof item !== "object" || item === null) continue;
      const o = item as Record<string, unknown>;
      if (
        typeof o.id === "string" &&
        typeof o.pathT === "number" &&
        typeof o.ownerTowerId === "string"
      ) {
        out.push({
          id: o.id,
          pathT: Math.max(0.02, Math.min(0.98, o.pathT)),
          ownerTowerId: o.ownerTowerId,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeTrapsJson(traps: SavedTrap[]): string {
  return JSON.stringify(traps);
}

/** Nearest point on the polyline path to (x, y). */
export function nearestPathT(x: number, y: number): { pathT: number; dist: number } {
  const segments = GAME_PATH.length - 1;
  let bestT = 0;
  let bestDist = Infinity;

  for (let seg = 0; seg < segments; seg++) {
    const a = GAME_PATH[seg]!;
    const b = GAME_PATH[seg + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let local = 0;
    if (lenSq > 0) {
      local = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lenSq));
    }
    const px = a.x + dx * local;
    const py = a.y + dy * local;
    const d = Math.hypot(x - px, y - py);
    if (d < bestDist) {
      bestDist = d;
      bestT = (seg + local) / segments;
    }
  }

  return { pathT: Math.max(0.02, Math.min(0.98, bestT)), dist: bestDist };
}

export function canPlaceTrapAt(
  pathT: number,
  traps: SavedTrap[],
  maxPlaceDist: number,
  engineerX: number,
  engineerY: number,
): boolean {
  const { pathT: nearest, dist } = nearestPathT(engineerX, engineerY);
  if (Math.abs(pathT - nearest) > 0.08 && dist > maxPlaceDist) return false;

  for (const trap of traps) {
    if (Math.abs(trap.pathT - pathT) < TRAP_MIN_SPACING) return false;
  }
  return true;
}

/** Pick a path position for a new trap near the engineer. */
export function pickTrapPathT(
  engineerX: number,
  engineerY: number,
  traps: SavedTrap[],
): number | null {
  const base = nearestPathT(engineerX, engineerY);
  const candidates = [
    base.pathT,
    base.pathT + 0.05,
    base.pathT - 0.05,
    base.pathT + 0.1,
    base.pathT - 0.1,
    base.pathT + 0.15,
    base.pathT - 0.15,
  ];

  for (const t of candidates) {
    const clamped = Math.max(0.04, Math.min(0.96, t));
    if (canPlaceTrapAt(clamped, traps, 120, engineerX, engineerY)) {
      return clamped;
    }
  }
  return null;
}

export type EngineerSkillModifiers = {
  buffStrengthMult: number;
  trapDamageMult: number;
  rootDurationBonus: number;
};

export function getEngineerSkillModifiers(unlockedSkillIds: string[]): EngineerSkillModifiers {
  let buffStrengthMult = 1;
  let trapDamageMult = 1;
  let rootDurationBonus = 0;
  for (const id of unlockedSkillIds) {
    if (id.startsWith("engineer_")) {
      if (id === "engineer_tune_up") buffStrengthMult *= 1.04;
      if (id === "engineer_field_kit") buffStrengthMult *= 1.08;
      if (id === "engineer_master_tech") buffStrengthMult *= 1.12;
      if (id === "engineer_snap_trap") rootDurationBonus += 0.3;
      if (id === "engineer_steel_jaws") trapDamageMult *= 1.15;
      if (id === "engineer_pitfall") trapDamageMult *= 1.25;
    }
  }
  return { buffStrengthMult, trapDamageMult, rootDurationBonus };
}

export function getEngineerBuffTotals(
  towerX: number,
  towerY: number,
  towerTypeId: TowerTypeId,
  engineers: { x: number; y: number; level: number }[],
  skillMods: EngineerSkillModifiers,
): { damageMult: number; fireCooldownMult: number } {
  if (isEngineerTower(towerTypeId)) {
    return { damageMult: 1, fireCooldownMult: 1 };
  }

  let damageMult = 1;
  let fireCooldownMult = 1;
  for (const eng of engineers) {
    const cfg = getEngineerConfig(eng.level);
    const d = Math.hypot(eng.x - towerX, eng.y - towerY);
    if (d <= cfg.buffRadius) {
      const str = skillMods.buffStrengthMult;
      damageMult *= 1 + (cfg.damageMult - 1) * str;
      fireCooldownMult *= 1 - (1 - cfg.fireCooldownMult) * str;
    }
  }
  return { damageMult, fireCooldownMult };
}

export function formatEngineerStatsLine(level: number): string {
  const cfg = getEngineerConfig(level);
  const buffPct = Math.round((cfg.damageMult - 1) * 100);
  const cdPct = Math.round((1 - cfg.fireCooldownMult) * 100);
  return `buffs +${buffPct}% dmg, −${cdPct}% cooldown · traps ${cfg.trapDamage} dmg, ${cfg.trapRootDuration.toFixed(1)}s root`;
}
