import type { TowerTypeId } from "@/lib/tower-types";
import { TOWER_TYPES } from "@/lib/tower-types";

export type TowerSkillEffect =
  | { type: "damage_mult"; value: number }
  | { type: "fire_cooldown_mult"; value: number }
  | { type: "range_flat"; value: number }
  | { type: "splash_flat"; value: number }
  | { type: "slow_strength"; value: number }
  | { type: "slow_duration"; value: number };

export type TowerSkillNodeDef = {
  id: string;
  towerId: TowerTypeId;
  branch: "a" | "b";
  tier: 1 | 2 | 3;
  name: string;
  description: string;
  cost: number;
  requires: string[];
  effects: TowerSkillEffect[];
};

function node(
  towerId: TowerTypeId,
  branch: "a" | "b",
  tier: 1 | 2 | 3,
  slug: string,
  name: string,
  description: string,
  effects: TowerSkillEffect[],
  requires: string[] = [],
): TowerSkillNodeDef {
  return {
    id: `${towerId}_${slug}`,
    towerId,
    branch,
    tier,
    name,
    description,
    cost: 1,
    requires,
    effects,
  };
}

/** Two branching paths per tower; each node costs 1 skill point. */
export const TOWER_SKILL_NODES: TowerSkillNodeDef[] = [
  // Blaster — speed vs power
  node("blaster", "a", 1, "quick_recall", "Quick Recall", "Shoot 10% faster.", [
    { type: "fire_cooldown_mult", value: 0.9 },
  ]),
  node("blaster", "a", 2, "rapid_fire", "Rapid Fire", "Shoot 18% faster.", [
    { type: "fire_cooldown_mult", value: 0.82 },
  ], ["blaster_quick_recall"]),
  node("blaster", "a", 3, "blitz", "Blitz Mode", "Shoot 28% faster.", [
    { type: "fire_cooldown_mult", value: 0.72 },
  ], ["blaster_rapid_fire"]),
  node("blaster", "b", 1, "strong_hits", "Stronger Hits", "+12% damage.", [
    { type: "damage_mult", value: 1.12 },
  ]),
  node("blaster", "b", 2, "power_review", "Power Review", "+22% damage.", [
    { type: "damage_mult", value: 1.22 },
  ], ["blaster_strong_hits"]),
  node("blaster", "b", 3, "master_flash", "Master Flash", "+32% damage.", [
    { type: "damage_mult", value: 1.32 },
  ], ["blaster_power_review"]),

  // Group Project — splash vs raw damage
  node("cannon", "a", 1, "wider_splash", "Wider Splash", "+8 splash radius.", [
    { type: "splash_flat", value: 8 },
  ]),
  node("cannon", "a", 2, "group_zone", "Study Zone", "+14 splash radius.", [
    { type: "splash_flat", value: 14 },
  ], ["cannon_wider_splash"]),
  node("cannon", "a", 3, "full_group", "Full Group", "+22 splash radius.", [
    { type: "splash_flat", value: 22 },
  ], ["cannon_group_zone"]),
  node("cannon", "b", 1, "heavy_hit", "Heavy Hit", "+15% damage.", [
    { type: "damage_mult", value: 1.15 },
  ]),
  node("cannon", "b", 2, "project_power", "Project Power", "+25% damage.", [
    { type: "damage_mult", value: 1.25 },
  ], ["cannon_heavy_hit"]),
  node("cannon", "b", 3, "capstone", "Capstone", "+35% damage.", [
    { type: "damage_mult", value: 1.35 },
  ], ["cannon_project_power"]),

  // Focus Tower — damage vs speed
  node("sniper", "a", 1, "deep_focus", "Deep Focus", "+12% damage.", [
    { type: "damage_mult", value: 1.12 },
  ]),
  node("sniper", "a", 2, "laser_focus", "Laser Focus", "+22% damage.", [
    { type: "damage_mult", value: 1.22 },
  ], ["sniper_deep_focus"]),
  node("sniper", "a", 3, "perfect_focus", "Perfect Focus", "+32% damage.", [
    { type: "damage_mult", value: 1.32 },
  ], ["sniper_laser_focus"]),
  node("sniper", "b", 1, "steady_aim", "Steady Aim", "15% faster shots.", [
    { type: "fire_cooldown_mult", value: 0.85 },
  ]),
  node("sniper", "b", 2, "quick_aim", "Quick Aim", "25% faster shots.", [
    { type: "fire_cooldown_mult", value: 0.75 },
  ], ["sniper_steady_aim"]),
  node("sniper", "b", 3, "rapid_focus", "Rapid Focus", "35% faster shots.", [
    { type: "fire_cooldown_mult", value: 0.65 },
  ], ["sniper_quick_aim"]),

  // Cool Down — slow strength vs duration
  node("frost", "a", 1, "chill", "Extra Chill", "Slows cards 10% more.", [
    { type: "slow_strength", value: 0.1 },
  ]),
  node("frost", "a", 2, "deep_chill", "Deep Chill", "Slows cards 18% more.", [
    { type: "slow_strength", value: 0.18 },
  ], ["frost_chill"]),
  node("frost", "a", 3, "freeze", "Freeze Out", "Slows cards 26% more.", [
    { type: "slow_strength", value: 0.26 },
  ], ["frost_deep_chill"]),
  node("frost", "b", 1, "linger", "Linger", "+0.5s slow duration.", [
    { type: "slow_duration", value: 0.5 },
  ]),
  node("frost", "b", 2, "hold_back", "Hold Back", "+0.9s slow duration.", [
    { type: "slow_duration", value: 0.9 },
  ], ["frost_linger"]),
  node("frost", "b", 3, "pause", "Pause Button", "+1.3s slow duration.", [
    { type: "slow_duration", value: 1.3 },
  ], ["frost_hold_back"]),

  node("engineer", "a", 1, "tune_up", "Tune Up", "+4% buff strength to nearby towers.", [
    { type: "damage_mult", value: 1.04 },
  ]),
  node("engineer", "a", 2, "field_kit", "Field Kit", "+8% buff strength.", [
    { type: "damage_mult", value: 1.08 },
  ], ["engineer_tune_up"]),
  node("engineer", "a", 3, "master_tech", "Master Tech", "+12% buff strength.", [
    { type: "damage_mult", value: 1.12 },
  ], ["engineer_field_kit"]),
  node("engineer", "b", 1, "snap_trap", "Snap Trap", "Traps root 0.3s longer.", [
    { type: "slow_duration", value: 0.3 },
  ]),
  node("engineer", "b", 2, "steel_jaws", "Steel Jaws", "Traps deal +15% damage.", [
    { type: "damage_mult", value: 1.15 },
  ], ["engineer_snap_trap"]),
  node("engineer", "b", 3, "pitfall", "Pitfall", "Traps deal +25% damage.", [
    { type: "damage_mult", value: 1.25 },
  ], ["engineer_steel_jaws"]),
];

const NODE_BY_ID = new Map(TOWER_SKILL_NODES.map((n) => [n.id, n]));

export function getSkillNode(id: string): TowerSkillNodeDef | undefined {
  return NODE_BY_ID.get(id);
}

export function isSkillNodeId(id: string): boolean {
  return NODE_BY_ID.has(id);
}

export const TOWER_SKILL_TREE_ORDER: TowerTypeId[] = [
  "blaster",
  "cannon",
  "sniper",
  "frost",
  "engineer",
];

export function getSkillNodesForTower(towerId: TowerTypeId): TowerSkillNodeDef[] {
  return TOWER_SKILL_NODES.filter((n) => n.towerId === towerId);
}

export function getTowerDisplayName(towerId: TowerTypeId): string {
  return TOWER_TYPES[towerId].name;
}

export function canUnlockSkillNode(
  node: TowerSkillNodeDef,
  unlockedSkillIds: string[],
  skillPoints: number,
): { ok: boolean; error?: string } {
  if (unlockedSkillIds.includes(node.id)) {
    return { ok: false, error: "Already unlocked." };
  }
  if (skillPoints < node.cost) {
    return { ok: false, error: `Need ${node.cost - skillPoints} more skill point(s).` };
  }
  for (const req of node.requires) {
    if (!unlockedSkillIds.includes(req)) {
      const reqNode = getSkillNode(req);
      return {
        ok: false,
        error: reqNode
          ? `Unlock "${reqNode.name}" first.`
          : "Unlock the previous skill first.",
      };
    }
  }
  return { ok: true };
}
