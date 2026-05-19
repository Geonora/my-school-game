import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getTeacherLesson } from "@/lib/teacher-lesson-access";

type Params = { params: Promise<{ lessonId: string }> };

export async function POST(request: Request, context: Params) {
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
      { error: "Published lessons cannot be reordered." },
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

  const { orderedIds } = body as Record<string, unknown>;
  if (!Array.isArray(orderedIds) || orderedIds.some((id) => typeof id !== "string")) {
    return NextResponse.json(
      { error: "orderedIds must be a list of question ids." },
      { status: 400 },
    );
  }
  const ids = orderedIds as string[];

  const existingIds = new Set(lesson.questions.map((q) => q.id));
  if (ids.length !== existingIds.size || ids.some((id) => !existingIds.has(id))) {
    return NextResponse.json(
      { error: "orderedIds must contain every question id in this lesson exactly once." },
      { status: 400 },
    );
  }
  if (new Set(ids).size !== ids.length) {
    return NextResponse.json(
      { error: "orderedIds must not contain duplicates." },
      { status: 400 },
    );
  }

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.lessonQuestion.update({
        where: { id },
        data: { orderIndex: index },
      }),
    ),
  );

  revalidatePath(`/teacher/lessons/${lessonId}/edit`);

  return NextResponse.json({ ok: true });
}
