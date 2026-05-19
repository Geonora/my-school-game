import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { learningGroupAccessFilter } from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";
import { generateLessonQuestionsFromRundown } from "@/lib/lesson-generator";
import { isAllowedGradeLevel } from "@/lib/lesson-grade-levels";

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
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

  const { groupId, gradeLevel, rundown } = body as Record<string, unknown>;
  if (typeof groupId !== "string" || !groupId.trim()) {
    return NextResponse.json({ error: "Section is required." }, { status: 400 });
  }
  if (typeof gradeLevel !== "string" || !isAllowedGradeLevel(gradeLevel)) {
    return NextResponse.json({ error: "Invalid grade level." }, { status: 400 });
  }
  if (typeof rundown !== "string" || rundown.trim().length < 20) {
    return NextResponse.json(
      { error: "Lesson rundown must be at least 20 characters." },
      { status: 400 },
    );
  }
  if (rundown.length > 12000) {
    return NextResponse.json(
      { error: "Lesson rundown is too long (max 12,000 characters)." },
      { status: 400 },
    );
  }

  const group = await prisma.learningGroup.findFirst({
    where: { id: groupId.trim(), ...learningGroupAccessFilter(session.sub) },
    select: { id: true, name: true, description: true },
  });
  if (!group) {
    return NextResponse.json(
      { error: "Section not found or you do not have access." },
      { status: 404 },
    );
  }

  let questions;
  try {
    questions = generateLessonQuestionsFromRundown(gradeLevel, rundown, {
      groupName: group.name,
      groupDescription: group.description,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Generation failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  if (questions.length === 0) {
    return NextResponse.json(
      {
        error:
          "Could not build questions from this rundown. Add bullet points, vocabulary, or clearer objectives.",
      },
      { status: 400 },
    );
  }

  let lesson;
  try {
    lesson = await prisma.lesson.create({
      data: {
        groupId: group.id,
        gradeLevel,
        rundown: rundown.trim(),
        published: false,
        questions: {
          create: questions.map((q, i) => ({
            prompt: q.prompt,
            choiceA: q.choices[0],
            choiceB: q.choices[1],
            choiceC: q.choices[2],
            choiceD: q.choices[3],
            correctIndex: q.correctIndex,
            orderIndex: i,
          })),
        },
      },
      select: { id: true },
    });
  } catch (e: unknown) {
    console.error("[lessons/generate] database error", e);
    return NextResponse.json(
      {
        error:
          "Could not save the draft lesson. Restart the dev server after schema changes, then try again.",
      },
      { status: 500 },
    );
  }

  revalidatePath("/teacher");
  revalidatePath("/teacher/lessons");

  return NextResponse.json({
    lessonId: lesson.id,
    questionCount: questions.length,
  });
}
