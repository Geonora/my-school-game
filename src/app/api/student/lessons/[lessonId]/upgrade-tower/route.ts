import { NextResponse } from "next/server";
import {
  MAX_TOWER_LEVEL,
  getTowerStats,
  upgradeCost,
} from "@/lib/tower-types";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";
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

  let body: { sessionId?: string; towerId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { sessionId, towerId } = body;
  if (!sessionId || !towerId) {
    return NextResponse.json({ error: "Missing sessionId or towerId." }, { status: 400 });
  }

  const playSession = await prisma.lessonPlaySession.findFirst({
    where: {
      id: sessionId,
      lessonId,
      studentId: session.sub,
      completed: false,
      wavePhase: "combat",
    },
  });

  if (!playSession) {
    return NextResponse.json({ error: "Can only upgrade during combat." }, { status: 400 });
  }

  const towers = parseTowersJson(playSession.towersJson);
  const idx = towers.findIndex((t) => t.id === towerId);
  if (idx < 0) {
    return NextResponse.json({ error: "Tower not found." }, { status: 404 });
  }

  const tower = towers[idx]!;
  if (tower.level >= MAX_TOWER_LEVEL) {
    return NextResponse.json({ error: "Tower is already max level." }, { status: 400 });
  }

  const cost = upgradeCost(tower.typeId, tower.level);
  if (playSession.coins < cost) {
    return NextResponse.json({ error: "Not enough coins to upgrade." }, { status: 400 });
  }

  const upgraded = { ...tower, level: tower.level + 1 };
  const next = [...towers];
  next[idx] = upgraded;
  const coins = playSession.coins - cost;

  await prisma.lessonPlaySession.update({
    where: { id: playSession.id },
    data: { coins, towersJson: JSON.stringify(next) },
  });

  return NextResponse.json({
    coins,
    tower: upgraded,
    stats: getTowerStats(upgraded.typeId, upgraded.level),
    towers: next,
  });
}
