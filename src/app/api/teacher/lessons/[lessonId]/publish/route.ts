import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getTeacherLesson } from "@/lib/teacher-lesson-access";

type Params = { params: Promise<{ lessonId: string }> };

export async function POST(_request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId } = await context.params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }
  if (lesson.questions.length === 0) {
    return NextResponse.json(
      { error: "Add at least one question before publishing." },
      { status: 400 },
    );
  }

  await prisma.$transaction([
    prisma.lesson.update({
      where: { id: lessonId },
      data: {
        published: true,
        publishedAt: new Date(),
        audienceMode: "section",
      },
    }),
    prisma.lessonAssignment.deleteMany({ where: { lessonId } }),
  ]);

  revalidatePath("/teacher");
  revalidatePath("/teacher/lessons");
  revalidatePath(`/teacher/lessons/${lessonId}/review`);

  return NextResponse.json({ ok: true });
}
