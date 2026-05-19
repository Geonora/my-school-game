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
  if (lesson.published) {
    return NextResponse.json(
      { error: "Published lessons cannot be edited. Create a new lesson instead." },
      { status: 400 },
    );
  }

  const nextOrderIndex = lesson.questions.length;

  const created = await prisma.lessonQuestion.create({
    data: {
      lessonId: lesson.id,
      prompt: "",
      choiceA: "",
      choiceB: "",
      choiceC: "",
      choiceD: "",
      correctIndex: 0,
      orderIndex: nextOrderIndex,
    },
  });

  revalidatePath(`/teacher/lessons/${lessonId}/edit`);

  return NextResponse.json({
    question: {
      id: created.id,
      orderIndex: created.orderIndex,
      prompt: created.prompt,
      choices: [created.choiceA, created.choiceB, created.choiceC, created.choiceD],
      correctIndex: created.correctIndex,
    },
  });
}
