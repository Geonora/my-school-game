import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";

type Params = { params: Promise<{ lessonId: string }> };

/** Marks the current play session complete when the student leaves (optional for progress tracking). */
export async function POST(req: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { lessonId } = await params;
  const lesson = await getStudentPublishedLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  let body: { sessionId?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const playSession = body.sessionId
    ? await prisma.lessonPlaySession.findFirst({
        where: {
          id: body.sessionId,
          lessonId,
          studentId: session.sub,
        },
      })
    : await prisma.lessonPlaySession.findFirst({
        where: { lessonId, studentId: session.sub },
        orderBy: { updatedAt: "desc" },
      });

  if (playSession && !playSession.completed) {
    await prisma.lessonPlaySession.update({
      where: { id: playSession.id },
      data: { completed: true, completedAt: new Date() },
    });
  }

  return NextResponse.json({ ok: true });
}
