import { prisma } from "@/lib/prisma";
import {
  DEFAULT_EQUIPPED,
  DEFAULT_UNLOCKED_IDS,
  MAX_EQUIPPED_PERKS,
  REWARD_CATALOG,
  STUDY_POINTS,
  getRewardById,
  isRewardId,
  type PerkEffect,
  type RewardDef,
} from "@/lib/reward-catalog";
import type { TowerStats } from "@/lib/tower-types";

export type StudentRewardLoadout = {
  studyPoints: number;
  unlockedIds: string[];
  equippedTowerSkinId: string;
  equippedEnemySkinId: string;
  equippedPerkIds: string[];
  perks: PerkEffect[];
};

function parseJsonArray(raw: string): string[] {
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

export async function getOrCreateStudentRewardProfile(studentId: string) {
  let profile = await prisma.studentRewardProfile.findUnique({
    where: { studentId },
  });
  if (!profile) {
    profile = await prisma.studentRewardProfile.create({
      data: {
        studentId,
        studyPoints: 0,
        unlockedIdsJson: JSON.stringify([...DEFAULT_UNLOCKED_IDS]),
        equippedTowerSkinId: DEFAULT_EQUIPPED.towerSkinId,
        equippedEnemySkinId: DEFAULT_EQUIPPED.enemySkinId,
        equippedPerkIdsJson: JSON.stringify(DEFAULT_EQUIPPED.perkIds),
      },
    });
  }
  return profile;
}

export function profileToLoadout(profile: {
  studyPoints: number;
  unlockedIdsJson: string;
  equippedTowerSkinId: string;
  equippedEnemySkinId: string;
  equippedPerkIdsJson: string;
}): StudentRewardLoadout {
  const unlockedIds = parseJsonArray(profile.unlockedIdsJson);
  const equippedPerkIds = parseJsonArray(profile.equippedPerkIdsJson).filter(isRewardId);
  const perks: PerkEffect[] = [];
  for (const id of equippedPerkIds) {
    const perk = getRewardById(id)?.perk;
    if (perk) perks.push(perk);
  }
  return {
    studyPoints: profile.studyPoints,
    unlockedIds: unlockedIds.length > 0 ? unlockedIds : [...DEFAULT_UNLOCKED_IDS],
    equippedTowerSkinId: profile.equippedTowerSkinId || DEFAULT_EQUIPPED.towerSkinId,
    equippedEnemySkinId: profile.equippedEnemySkinId || DEFAULT_EQUIPPED.enemySkinId,
    equippedPerkIds,
    perks,
  };
}

export function getSessionCoinBonus(perks: PerkEffect[]): number {
  return perks
    .filter((p) => p.type === "session_coins")
    .reduce((sum, p) => sum + p.value, 0);
}

export function getBaseHpBonus(perks: PerkEffect[]): number {
  return perks
    .filter((p) => p.type === "base_hp")
    .reduce((sum, p) => sum + p.value, 0);
}

export function getDamageMultiplier(perks: PerkEffect[]): number {
  const bonus = perks
    .filter((p) => p.type === "damage_bonus")
    .reduce((sum, p) => sum + p.value, 0);
  return 1 + bonus;
}

export function getRangeMultiplier(perks: PerkEffect[], typeId: string): number {
  if (typeId === "sniper") return 1;
  const bonus = perks
    .filter((p) => p.type === "range_bonus")
    .reduce((sum, p) => sum + p.value, 0);
  return 1 + bonus;
}

export function applyPerksToTowerStats(stats: TowerStats, perks: PerkEffect[]): TowerStats {
  const dmgMul = getDamageMultiplier(perks);
  const rangeMul = getRangeMultiplier(perks, stats.typeId);
  return {
    ...stats,
    damage: Math.round(stats.damage * dmgMul),
    range: Math.round(stats.range * rangeMul),
  };
}

export function studyPointsForAnswer(correct: boolean, waveAdvanced: boolean, wave: number): number {
  let pts = correct ? STUDY_POINTS.correctAnswer : STUDY_POINTS.incorrectAnswer;
  if (waveAdvanced) {
    pts += STUDY_POINTS.waveCompleteBonus + wave * STUDY_POINTS.waveCompletePerWave;
  }
  return pts;
}

export async function grantStudyPoints(studentId: string, amount: number): Promise<number> {
  const profile = await getOrCreateStudentRewardProfile(studentId);
  if (amount <= 0) return profile.studyPoints;
  const updated = await prisma.studentRewardProfile.update({
    where: { studentId },
    data: { studyPoints: { increment: amount } },
  });
  return updated.studyPoints;
}

export type RewardsApiPayload = {
  studyPoints: number;
  unlockedIds: string[];
  equippedTowerSkinId: string;
  equippedEnemySkinId: string;
  equippedPerkIds: string[];
  catalog: RewardDef[];
  maxEquippedPerks: number;
};

export function buildRewardsApiPayload(loadout: StudentRewardLoadout): RewardsApiPayload {
  return {
    studyPoints: loadout.studyPoints,
    unlockedIds: loadout.unlockedIds,
    equippedTowerSkinId: loadout.equippedTowerSkinId,
    equippedEnemySkinId: loadout.equippedEnemySkinId,
    equippedPerkIds: loadout.equippedPerkIds,
    catalog: REWARD_CATALOG,
    maxEquippedPerks: MAX_EQUIPPED_PERKS,
  };
}

export async function purchaseReward(studentId: string, rewardId: string) {
  const reward = getRewardById(rewardId);
  if (!reward) return { ok: false as const, error: "Unknown reward." };
  if (reward.cost <= 0) return { ok: false as const, error: "This item is free." };

  const profile = await getOrCreateStudentRewardProfile(studentId);
  const unlocked = parseJsonArray(profile.unlockedIdsJson);
  if (unlocked.includes(rewardId)) {
    return { ok: false as const, error: "Already unlocked." };
  }
  if (profile.studyPoints < reward.cost) {
    return { ok: false as const, error: `Need ${reward.cost - profile.studyPoints} more study points.` };
  }

  const updated = await prisma.studentRewardProfile.update({
    where: { studentId },
    data: {
      studyPoints: profile.studyPoints - reward.cost,
      unlockedIdsJson: JSON.stringify([...unlocked, rewardId]),
    },
  });

  return { ok: true as const, loadout: profileToLoadout(updated) };
}

export async function equipReward(studentId: string, rewardId: string) {
  const reward = getRewardById(rewardId);
  if (!reward) return { ok: false as const, error: "Unknown reward." };

  const profile = await getOrCreateStudentRewardProfile(studentId);
  const unlocked = parseJsonArray(profile.unlockedIdsJson);
  if (!unlocked.includes(rewardId)) {
    return { ok: false as const, error: "Unlock this reward first." };
  }

  if (reward.category === "tower_skin") {
    const updated = await prisma.studentRewardProfile.update({
      where: { studentId },
      data: { equippedTowerSkinId: rewardId },
    });
    return { ok: true as const, loadout: profileToLoadout(updated) };
  }

  if (reward.category === "enemy_skin") {
    const updated = await prisma.studentRewardProfile.update({
      where: { studentId },
      data: { equippedEnemySkinId: rewardId },
    });
    return { ok: true as const, loadout: profileToLoadout(updated) };
  }

  let perkIds = parseJsonArray(profile.equippedPerkIdsJson);
  if (perkIds.includes(rewardId)) {
    perkIds = perkIds.filter((id) => id !== rewardId);
  } else {
    if (perkIds.length >= MAX_EQUIPPED_PERKS) {
      return {
        ok: false as const,
        error: `You can only equip ${MAX_EQUIPPED_PERKS} perks. Unequip one first.`,
      };
    }
    perkIds = [...perkIds, rewardId];
  }

  const updated = await prisma.studentRewardProfile.update({
    where: { studentId },
    data: { equippedPerkIdsJson: JSON.stringify(perkIds) },
  });
  return { ok: true as const, loadout: profileToLoadout(updated) };
}
