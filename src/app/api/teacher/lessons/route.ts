import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { learningGroupAccessFilter } from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";
import { isAllowedGradeLevel } from "@/lib/lesson-grade-levels";

const MAX_TITLE_LEN = 200;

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

  const { groupId, gradeLevel, title } = body as Record<string, unknown>;

  if (typeof groupId !== "string" || !groupId.trim()) {
    return NextResponse.json({ error: "Section is required." }, { status: 400 });
  }
  if (typeof gradeLevel !== "string" || !isAllowedGradeLevel(gradeLevel)) {
    return NextResponse.json({ error: "Invalid grade level." }, { status: 400 });
  }
  if (typeof title !== "string" || !title.trim()) {
    return NextResponse.json({ error: "Lesson title is required." }, { status: 400 });
  }
  const cleanTitle = title.trim().slice(0, MAX_TITLE_LEN);

  const group = await prisma.learningGroup.findFirst({
    where: { id: groupId.trim(), ...learningGroupAccessFilter(session.sub) },
    select: { id: true },
  });
  if (!group) {
    return NextResponse.json(
      { error: "Section not found or you do not have access." },
      { status: 404 },
    );
  }

  let lesson;
  try {
    lesson = await prisma.lesson.create({
      data: {
        groupId: group.id,
        gradeLevel,
        rundown: cleanTitle,
        published: false,
      },
      select: { id: true },
    });
  } catch (e) {
    console.error("[lessons.POST] database error", e);
    return NextResponse.json(
      { error: "Could not create the lesson. Try again." },
      { status: 500 },
    );
  }

  revalidatePath("/teacher");
  revalidatePath("/teacher/lessons");

  return NextResponse.json({ lessonId: lesson.id });
}
