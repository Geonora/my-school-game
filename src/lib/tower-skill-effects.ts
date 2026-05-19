import type { TowerStats } from "@/lib/tower-types";
import type { TowerTypeId } from "@/lib/tower-types";
import {
  getSkillNode,
  type TowerSkillEffect,
} from "@/lib/tower-skill-trees";

function effectsForTower(
  towerId: TowerTypeId,
  unlockedSkillIds: string[],
): TowerSkillEffect[] {
  const out: TowerSkillEffect[] = [];
  for (const id of unlockedSkillIds) {
    const node = getSkillNode(id);
    if (node?.towerId === towerId) out.push(...node.effects);
  }
  return out;
}

export function applySkillsToTowerStats(
  stats: TowerStats,
  unlockedSkillIds: string[],
): TowerStats {
  const effects = effectsForTower(stats.typeId, unlockedSkillIds);
  if (effects.length === 0) return stats;

  let damage = stats.damage;
  let fireCooldown = stats.fireCooldown;
  let range = stats.range;
  let splashRadius = stats.splashRadius;
  let slowMultiplier = stats.slowMultiplier;
  let slowDuration = stats.slowDuration;

  for (const e of effects) {
    switch (e.type) {
      case "damage_mult":
        damage = Math.round(damage * e.value);
        break;
      case "fire_cooldown_mult":
        fireCooldown = Math.max(0.15, fireCooldown * e.value);
        break;
      case "range_flat":
        if (stats.typeId !== "sniper") range += e.value;
        break;
      case "splash_flat":
        splashRadius = (splashRadius ?? 0) + e.value;
        break;
      case "slow_strength":
        if (slowMultiplier != null) {
          slowMultiplier = Math.max(0.15, slowMultiplier * (1 - e.value));
        }
        break;
      case "slow_duration":
        if (slowDuration != null) slowDuration += e.value;
        break;
      default:
        break;
    }
  }

  return {
    ...stats,
    damage,
    fireCooldown,
    range,
    splashRadius: splashRadius || stats.splashRadius,
    slowMultiplier,
    slowDuration,
  };
}
