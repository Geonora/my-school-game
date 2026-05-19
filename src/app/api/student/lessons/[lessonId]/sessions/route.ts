import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";
import { STARTING_COINS } from "@/lib/lesson-play-config";
import { parseTrapsJson } from "@/lib/engineer-tower";
import { parseTowersJson } from "@/lib/tower-placement";
import { getStudentSkillLoadout } from "@/lib/student-skills";
import {
  getOrCreateStudentRewardProfile,
  getSessionCoinBonus,
  profileToLoadout,
} from "@/lib/student-rewards";

type Params = { params: Promise<{ lessonId: string }> };

export async function POST(_req: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { lessonId } = await params;
  const lesson = await getStudentPublishedLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found or not available." }, { status: 404 });
  }

  if (lesson.questions.length === 0) {
    return NextResponse.json({ error: "This lesson has no questions." }, { status: 400 });
  }

  const rewardProfile = await getOrCreateStudentRewardProfile(session.sub);
  const loadout = profileToLoadout(rewardProfile);
  const skillLoadout = await getStudentSkillLoadout(session.sub);
  const coinBonus = getSessionCoinBonus(loadout.perks);

  let playSession = await prisma.lessonPlaySession.findFirst({
    where: {
      lessonId,
      studentId: session.sub,
      completed: false,
    },
    orderBy: { startedAt: "desc" },
  });

  if (!playSession) {
    playSession = await prisma.lessonPlaySession.create({
      data: {
        lessonId,
        studentId: session.sub,
        coins: STARTING_COINS + coinBonus,
      },
    });
  } else if (playSession.bankBalance > 0) {
    playSession = await prisma.lessonPlaySession.update({
      where: { id: playSession.id },
      data: {
        coins: playSession.coins + playSession.bankBalance,
        bankBalance: 0,
      },
    });
  }

  const questions = lesson.questions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    choices: [q.choiceA, q.choiceB, q.choiceC, q.choiceD] as [
      string,
      string,
      string,
      string,
    ],
  }));

  return NextResponse.json({
    sessionId: playSession.id,
    wave: playSession.currentWave,
    questionsAnsweredInWave: playSession.questionsAnsweredInWave,
    coins: playSession.coins,
    wavePhase: playSession.wavePhase,
    completed: playSession.completed,
    groupName: lesson.group.name,
    gradeLevel: lesson.gradeLevel,
    questions,
    towers: parseTowersJson(playSession.towersJson),
    traps: parseTrapsJson(playSession.trapsJson),
    loadout: {
      towerSkinId: loadout.equippedTowerSkinId,
      enemySkinId: loadout.equippedEnemySkinId,
      perks: loadout.perks,
      unlockedSkillIds: skillLoadout.unlockedSkillIds,
    },
    studyPoints: loadout.studyPoints,
    skillPoints: skillLoadout.skillPoints,
    unlockedSkillIds: skillLoadout.unlockedSkillIds,
  });
}
