import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  type LessonAudienceMode,
  isLessonAudienceMode,
} from "@/lib/lesson-audience";
import { getGroupStudentIdsForLesson, getTeacherLesson } from "@/lib/teacher-lesson-access";
import { getSessionFromCookies } from "@/lib/session";

type Params = { params: Promise<{ lessonId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId } = await params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const students = lesson.group.members.map((m) => ({
    id: m.student.id,
    name: m.student.name,
    email: m.student.email,
  }));

  return NextResponse.json({
    audienceMode: lesson.audienceMode,
    published: lesson.published,
    assignedStudentIds: lesson.assignments.map((a) => a.studentId),
    students,
  });
}

export async function POST(req: Request, { params }: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { lessonId } = await params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  if (lesson.questions.length === 0) {
    return NextResponse.json(
      { error: "Add at least one question before assigning." },
      { status: 400 },
    );
  }

  const incomplete = lesson.questions.find((q) => {
    const choices = [q.choiceA, q.choiceB, q.choiceC, q.choiceD];
    return q.prompt.trim().length < 1 || choices.some((c) => c.trim().length < 1);
  });
  if (incomplete) {
    return NextResponse.json(
      {
        error:
          "Every question needs a prompt and all four answer choices before publishing.",
      },
      { status: 400 },
    );
  }

  let body: { mode?: string; studentIds?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mode = body.mode;
  if (!mode || !isLessonAudienceMode(mode)) {
    return NextResponse.json(
      { error: 'mode must be "section" or "individual".' },
      { status: 400 },
    );
  }

  const roster = await getGroupStudentIdsForLesson(session.sub, lessonId);
  if (!roster) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const studentIds = Array.isArray(body.studentIds)
    ? [...new Set(body.studentIds.filter((id): id is string => typeof id === "string"))]
    : [];

  if (mode === "individual") {
    if (studentIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one student for an individual assignment." },
        { status: 400 },
      );
    }
    const invalid = studentIds.filter((id) => !roster.has(id));
    if (invalid.length > 0) {
      return NextResponse.json(
        { error: "One or more students are not in this section." },
        { status: 400 },
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.lesson.update({
      where: { id: lessonId },
      data: {
        published: true,
        publishedAt: lesson.publishedAt ?? new Date(),
        audienceMode: mode,
      },
    });

    if (mode === "section") {
      await tx.lessonAssignment.deleteMany({ where: { lessonId } });
    } else {
      await tx.lessonAssignment.deleteMany({
        where: {
          lessonId,
          studentId: { notIn: studentIds },
        },
      });
      for (const studentId of studentIds) {
        await tx.lessonAssignment.upsert({
          where: { lessonId_studentId: { lessonId, studentId } },
          create: { lessonId, studentId },
          update: {},
        });
      }
    }
  });

  revalidatePath("/teacher");
  revalidatePath("/teacher/lessons");
  revalidatePath(`/teacher/lessons/${lessonId}/edit`);
  revalidatePath("/student");

  const message =
    mode === "section"
      ? "Lesson published to the entire section."
      : `Lesson assigned to ${studentIds.length} student${studentIds.length === 1 ? "" : "s"}.`;

  return NextResponse.json({
    ok: true,
    audienceMode: mode as LessonAudienceMode,
    assignedStudentIds: mode === "section" ? [] : studentIds,
    message,
  });
}
