import { prisma } from "@/lib/prisma";
import { TOTAL_WAVES } from "@/lib/lesson-play-config";
import {
  canUnlockSkillNode,
  getSkillNode,
  isSkillNodeId,
  TOWER_SKILL_NODES,
} from "@/lib/tower-skill-trees";
export { applySkillsToTowerStats } from "@/lib/tower-skill-effects";
import { getOrCreateStudentRewardProfile } from "@/lib/student-rewards";

export type StudentSkillLoadout = {
  skillPoints: number;
  unlockedSkillIds: string[];
};

function parseSkillIds(raw: string): string[] {
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter((x): x is string => typeof x === "string" && isSkillNodeId(x));
  } catch {
    return [];
  }
}

export function profileToSkillLoadout(profile: {
  skillPoints: number;
  unlockedSkillIdsJson: string;
}): StudentSkillLoadout {
  return {
    skillPoints: profile.skillPoints,
    unlockedSkillIds: parseSkillIds(profile.unlockedSkillIdsJson),
  };
}

export async function getStudentSkillLoadout(studentId: string): Promise<StudentSkillLoadout> {
  const profile = await getOrCreateStudentRewardProfile(studentId);
  return profileToSkillLoadout(profile);
}

export function isLessonFullyComplete(currentWave: number, waveAdvanced: boolean): boolean {
  return waveAdvanced && currentWave >= TOTAL_WAVES;
}

/** Award one skill point the first time a student finishes all waves in a lesson. */
export async function grantLessonSkillPointIfEligible(
  studentId: string,
  lessonId: string,
  sessionId: string,
): Promise<{ granted: boolean; skillPoints: number }> {
  const priorGrant = await prisma.lessonPlaySession.findFirst({
    where: { lessonId, studentId, skillPointGranted: true },
    select: { id: true },
  });

  const profile = await getOrCreateStudentRewardProfile(studentId);
  if (priorGrant) {
    await prisma.lessonPlaySession.update({
      where: { id: sessionId },
      data: { completed: true, completedAt: new Date(), wavePhase: "complete" },
    });
    return { granted: false, skillPoints: profile.skillPoints };
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.lessonPlaySession.update({
      where: { id: sessionId },
      data: {
        completed: true,
        completedAt: new Date(),
        skillPointGranted: true,
        wavePhase: "complete",
      },
    });
    return tx.studentRewardProfile.update({
      where: { studentId },
      data: { skillPoints: { increment: 1 } },
    });
  });

  return { granted: true, skillPoints: updated.skillPoints };
}

export async function unlockSkillNode(studentId: string, skillId: string) {
  const node = getSkillNode(skillId);
  if (!node) return { ok: false as const, error: "Unknown skill." };

  const profile = await getOrCreateStudentRewardProfile(studentId);
  const unlocked = parseSkillIds(profile.unlockedSkillIdsJson);
  const check = canUnlockSkillNode(node, unlocked, profile.skillPoints);
  if (!check.ok) return { ok: false as const, error: check.error ?? "Cannot unlock." };

  const updated = await prisma.studentRewardProfile.update({
    where: { studentId },
    data: {
      skillPoints: profile.skillPoints - node.cost,
      unlockedSkillIdsJson: JSON.stringify([...unlocked, node.id]),
    },
  });

  return { ok: true as const, loadout: profileToSkillLoadout(updated) };
}

export function buildSkillsApiPayload(loadout: StudentSkillLoadout) {
  return {
    skillPoints: loadout.skillPoints,
    unlockedSkillIds: loadout.unlockedSkillIds,
    nodes: TOWER_SKILL_NODES,
  };
}
