import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getTeacherLesson } from "@/lib/teacher-lesson-access";
import { isAllowedGradeLevel } from "@/lib/lesson-grade-levels";

type Params = { params: Promise<{ lessonId: string }> };

const MAX_TITLE_LEN = 200;

export async function PATCH(request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId } = await context.params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }
  if (lesson.published) {
    return NextResponse.json(
      { error: "Published lessons cannot be edited." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const { title, gradeLevel } = body as Record<string, unknown>;
  const data: { rundown?: string; gradeLevel?: string } = {};

  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Lesson title is required." }, { status: 400 });
    }
    data.rundown = title.trim().slice(0, MAX_TITLE_LEN);
  }

  if (gradeLevel !== undefined) {
    if (typeof gradeLevel !== "string" || !isAllowedGradeLevel(gradeLevel)) {
      return NextResponse.json({ error: "Invalid grade level." }, { status: 400 });
    }
    data.gradeLevel = gradeLevel;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const updated = await prisma.lesson.update({
    where: { id: lessonId },
    data,
    select: { id: true, gradeLevel: true, rundown: true },
  });

  revalidatePath("/teacher/lessons");
  revalidatePath(`/teacher/lessons/${lessonId}/edit`);

  return NextResponse.json({
    lesson: {
      id: updated.id,
      title: updated.rundown,
      gradeLevel: updated.gradeLevel,
    },
  });
}

export async function DELETE(_request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId } = await context.params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  await prisma.lesson.delete({ where: { id: lessonId } });

  revalidatePath("/teacher");
  revalidatePath("/teacher/lessons");

  return NextResponse.json({ ok: true });
}
