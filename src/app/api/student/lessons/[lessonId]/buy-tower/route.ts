import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import {
  isTowerTypeId,
  placementCost,
  type SavedTower,
  type TowerTypeId,
} from "@/lib/tower-types";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  isValidTowerPosition,
  parseTowersJson,
} from "@/lib/tower-placement";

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

  let body: { sessionId?: string; x?: number; y?: number; typeId?: string; towerId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { sessionId, x, y, typeId: rawTypeId, towerId: clientTowerId } = body;
  if (!sessionId || x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) {
    return NextResponse.json({ error: "Missing sessionId, x, or y." }, { status: 400 });
  }

  const typeId: TowerTypeId =
    rawTypeId && isTowerTypeId(rawTypeId) ? rawTypeId : "blaster";

  if (x < 0 || x > CANVAS_WIDTH || y < 0 || y > CANVAS_HEIGHT) {
    return NextResponse.json({ error: "Invalid position." }, { status: 400 });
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
    return NextResponse.json({ error: "Cannot build towers right now." }, { status: 400 });
  }

  const cost = placementCost(typeId);
  if (playSession.coins < cost) {
    return NextResponse.json({ error: "Not enough coins." }, { status: 400 });
  }

  const towers = parseTowersJson(playSession.towersJson);
  const placementError = isValidTowerPosition(x, y, towers);
  if (placementError) {
    return NextResponse.json({ error: placementError }, { status: 400 });
  }

  const tower: SavedTower = {
    id: clientTowerId && typeof clientTowerId === "string" ? clientTowerId : randomUUID(),
    typeId,
    x: Math.round(x),
    y: Math.round(y),
    level: 1,
  };

  const next = [...towers, tower];
  const coins = playSession.coins - cost;

  await prisma.lessonPlaySession.update({
    where: { id: playSession.id },
    data: { coins, towersJson: JSON.stringify(next) },
  });

  return NextResponse.json({ coins, tower, towers: next });
}
