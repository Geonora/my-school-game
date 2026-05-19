import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { QUESTIONS_PER_WAVE, TOTAL_WAVES, coinRewardForWave } from "@/lib/lesson-play-config";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";
import { parseTowersJson } from "@/lib/tower-placement";
import {
  getStudentSkillLoadout,
  grantLessonSkillPointIfEligible,
  isLessonFullyComplete,
} from "@/lib/student-skills";
import {
  grantStudyPoints,
  studyPointsForAnswer,
} from "@/lib/student-rewards";

type Params = { params: Promise<{ lessonId: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { lessonId } = await params;
  const lesson = await getStudentPublishedLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found or not available." }, { status: 404 });
  }

  let body: { sessionId?: string; questionId?: string; selectedIndex?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { sessionId, questionId, selectedIndex } = body;
  if (!sessionId || !questionId || selectedIndex == null) {
    return NextResponse.json({ error: "Missing sessionId, questionId, or selectedIndex." }, { status: 400 });
  }

  if (selectedIndex < 0 || selectedIndex > 3 || !Number.isInteger(selectedIndex)) {
    return NextResponse.json({ error: "Invalid selectedIndex." }, { status: 400 });
  }

  const playSession = await prisma.lessonPlaySession.findFirst({
    where: {
      id: sessionId,
      lessonId,
      studentId: session.sub,
      completed: false,
    },
  });

  if (!playSession) {
    return NextResponse.json({ error: "Play session not found." }, { status: 404 });
  }

  if (playSession.questionsAnsweredInWave >= QUESTIONS_PER_WAVE) {
    return NextResponse.json(
      {
        error:
          "You already finished this question round. Use Continue on the wave reward screen to start the next wave.",
      },
      { status: 400 },
    );
  }

  if (playSession.wavePhase === "combat") {
    await prisma.lessonPlaySession.update({
      where: { id: playSession.id },
      data: { wavePhase: "questions" },
    });
  } else if (playSession.wavePhase !== "questions") {
    return NextResponse.json(
      { error: "Cannot answer questions in the current game state." },
      { status: 400 },
    );
  }

  const question = lesson.questions.find((q) => q.id === questionId);
  if (!question) {
    return NextResponse.json({ error: "Question not found in this lesson." }, { status: 404 });
  }

  const correct = selectedIndex === question.correctIndex;
  const choices = [question.choiceA, question.choiceB, question.choiceC, question.choiceD];

  await prisma.lessonQuestionResponse.create({
    data: {
      sessionId: playSession.id,
      questionId: question.id,
      selectedIndex,
      correct,
      waveNumber: playSession.currentWave,
    },
  });

  let wave = playSession.currentWave;
  let questionsAnsweredInWave = playSession.questionsAnsweredInWave + 1;
  let coins = playSession.coins;
  let coinsEarned = 0;
  let waveAdvanced = false;
  let lessonComplete = false;
  let wavePhase: "combat" | "questions" | "complete" = "questions";

  const skillLoadout = await getStudentSkillLoadout(session.sub);

  if (questionsAnsweredInWave >= QUESTIONS_PER_WAVE) {
    coinsEarned = coinRewardForWave(wave);
    coins += coinsEarned;

    questionsAnsweredInWave = 0;
    waveAdvanced = true;
    if (isLessonFullyComplete(wave, true)) {
      lessonComplete = true;
      wavePhase = "complete";
    } else {
      wavePhase = "combat";
      wave += 1;
    }
  }

  await prisma.lessonPlaySession.update({
    where: { id: playSession.id },
    data: {
      currentWave: wave,
      questionsAnsweredInWave,
      coins,
      wavePhase,
    },
  });

  const studyPointsEarned = studyPointsForAnswer(correct, waveAdvanced, playSession.currentWave);
  const studyPointsTotal = await grantStudyPoints(session.sub, studyPointsEarned);

  let skillPointGranted = false;
  let skillPointsTotal = skillLoadout.skillPoints;
  if (lessonComplete) {
    const skillResult = await grantLessonSkillPointIfEligible(
      session.sub,
      lessonId,
      playSession.id,
    );
    skillPointGranted = skillResult.granted;
    skillPointsTotal = skillResult.skillPoints;
  }

  return NextResponse.json({
    correct,
    correctIndex: question.correctIndex,
    correctChoice: choices[question.correctIndex],
    selectedChoice: choices[selectedIndex],
    wave,
    questionsAnsweredInWave,
    questionsPerWave: QUESTIONS_PER_WAVE,
    coins,
    coinsEarned,
    waveAdvanced,
    wavePhase,
    questionsComplete: questionsAnsweredInWave === 0 && coinsEarned > 0 && !lessonComplete,
    lessonComplete,
    skillPointGranted,
    skillPointsTotal,
    studyPointsEarned,
    studyPointsTotal,
  });
}
