import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";
import { parseTrapsJson, serializeTrapsJson, type SavedTrap } from "@/lib/engineer-tower";
import { parseTowersJson } from "@/lib/tower-placement";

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

  let body: { sessionId?: string; traps?: SavedTrap[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.sessionId) {
    return NextResponse.json({ error: "Missing sessionId." }, { status: 400 });
  }

  const playSession = await prisma.lessonPlaySession.findFirst({
    where: {
      id: body.sessionId,
      lessonId,
      studentId: session.sub,
      completed: false,
    },
  });

  if (!playSession) {
    return NextResponse.json({ error: "Play session not found." }, { status: 404 });
  }

  if (playSession.wavePhase === "questions") {
    return NextResponse.json({
      wavePhase: "questions",
      alreadyInQuestions: true,
      towers: parseTowersJson(playSession.towersJson),
      traps: parseTrapsJson(playSession.trapsJson),
    });
  }

  if (playSession.wavePhase !== "combat") {
    return NextResponse.json({ error: "Not in combat phase." }, { status: 400 });
  }

  const trapsJson =
    Array.isArray(body.traps) && body.traps.length > 0
      ? serializeTrapsJson(body.traps)
      : playSession.trapsJson;

  await prisma.lessonPlaySession.update({
    where: { id: playSession.id },
    data: { wavePhase: "questions", trapsJson },
  });

  const updated = await prisma.lessonPlaySession.findUnique({
    where: { id: playSession.id },
    select: { towersJson: true, trapsJson: true },
  });

  return NextResponse.json({
    wavePhase: "questions",
    towers: parseTowersJson(updated?.towersJson ?? playSession.towersJson),
    traps: parseTrapsJson(updated?.trapsJson ?? trapsJson),
  });
}
