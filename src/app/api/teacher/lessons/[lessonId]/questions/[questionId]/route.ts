import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { getTeacherLesson } from "@/lib/teacher-lesson-access";

type Params = {
  params: Promise<{ lessonId: string; questionId: string }>;
};

const MAX_PROMPT_LEN = 500;
const MAX_CHOICE_LEN = 200;

export async function PATCH(request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId, questionId } = await context.params;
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

  const question = lesson.questions.find((q) => q.id === questionId);
  if (!question) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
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

  const { prompt, choices, correctIndex } = body as Record<string, unknown>;

  if (typeof prompt !== "string") {
    return NextResponse.json({ error: "Question text is required." }, { status: 400 });
  }
  if (!Array.isArray(choices) || choices.length !== 4) {
    return NextResponse.json(
      { error: "Exactly four answer choices are required." },
      { status: 400 },
    );
  }
  const four = choices.map((c) =>
    typeof c === "string" ? c.slice(0, MAX_CHOICE_LEN) : "",
  ) as [string, string, string, string];

  if (
    typeof correctIndex !== "number" ||
    !Number.isInteger(correctIndex) ||
    correctIndex < 0 ||
    correctIndex > 3
  ) {
    return NextResponse.json(
      { error: "Correct answer index must be 0-3." },
      { status: 400 },
    );
  }

  const updated = await prisma.lessonQuestion.update({
    where: { id: questionId },
    data: {
      prompt: prompt.slice(0, MAX_PROMPT_LEN),
      choiceA: four[0],
      choiceB: four[1],
      choiceC: four[2],
      choiceD: four[3],
      correctIndex,
    },
  });

  revalidatePath(`/teacher/lessons/${lessonId}/edit`);

  return NextResponse.json({
    question: {
      id: updated.id,
      orderIndex: updated.orderIndex,
      prompt: updated.prompt,
      choices: [updated.choiceA, updated.choiceB, updated.choiceC, updated.choiceD],
      correctIndex: updated.correctIndex,
    },
  });
}

export async function DELETE(_request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId, questionId } = await context.params;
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

  const question = lesson.questions.find((q) => q.id === questionId);
  if (!question) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.lessonQuestion.delete({ where: { id: questionId } });
    const remaining = await tx.lessonQuestion.findMany({
      where: { lessonId },
      orderBy: { orderIndex: "asc" },
      select: { id: true },
    });
    await Promise.all(
      remaining.map((q, i) =>
        tx.lessonQuestion.update({
          where: { id: q.id },
          data: { orderIndex: i },
        }),
      ),
    );
  });

  revalidatePath(`/teacher/lessons/${lessonId}/edit`);
  revalidatePath("/teacher/lessons");

  return NextResponse.json({ ok: true });
}
