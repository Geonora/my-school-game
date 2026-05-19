import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  getTeacherAccessibleGroup,
  getTeacherOwnedGroup,
} from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { id: groupId } = await context.params;
  const group = await getTeacherAccessibleGroup(session.sub, groupId);
  if (!group) {
    return NextResponse.json(
      { error: "Group not found or access denied." },
      { status: 404 },
    );
  }

  const row = await prisma.learningGroup.findUnique({
    where: { id: groupId },
    select: {
      teacherId: true,
      teacher: { select: { id: true, name: true, email: true } },
      coFaculty: {
        orderBy: { joinedAt: "asc" },
        select: {
          teacher: { select: { id: true, name: true, email: true } },
          joinedAt: true,
        },
      },
    },
  });
  if (!row) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }

  return NextResponse.json({
    isOwner: row.teacherId === session.sub,
    owner: row.teacher,
    coFaculty: row.coFaculty.map((c) => ({
      id: c.teacher.id,
      name: c.teacher.name,
      email: c.teacher.email,
      joinedAt: c.joinedAt.toISOString(),
    })),
  });
}

export async function POST(request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { id: groupId } = await context.params;
  const group = await getTeacherAccessibleGroup(session.sub, groupId);
  if (!group) {
    return NextResponse.json(
      { error: "Group not found or access denied." },
      { status: 404 },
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

  const emailRaw = (body as Record<string, unknown>).email;
  if (typeof emailRaw !== "string" || !emailRaw.trim()) {
    return NextResponse.json({ error: "Faculty email is required." }, { status: 400 });
  }
  const email = emailRaw.trim().toLowerCase();

  const invitee = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!invitee || invitee.role !== "TEACHER") {
    return NextResponse.json(
      {
        error:
          "No faculty account found with that email. They must sign up as faculty first.",
      },
      { status: 404 },
    );
  }

  if (invitee.id === session.sub) {
    return NextResponse.json(
      { error: "You are already on this group’s faculty roster." },
      { status: 400 },
    );
  }

  const full = await prisma.learningGroup.findUnique({
    where: { id: groupId },
    select: { teacherId: true },
  });
  if (!full) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }

  if (invitee.id === full.teacherId) {
    return NextResponse.json(
      { error: "That person is already the faculty of record for this group." },
      { status: 400 },
    );
  }

  const existing = await prisma.learningGroupFaculty.findUnique({
    where: { groupId_teacherId: { groupId, teacherId: invitee.id } },
  });
  if (existing) {
    return NextResponse.json(
      { error: "That faculty member is already co-assisting this group." },
      { status: 400 },
    );
  }

  await prisma.learningGroupFaculty.create({
    data: {
      groupId,
      teacherId: invitee.id,
      invitedById: session.sub,
    },
  });

  revalidatePath("/teacher");
  return NextResponse.json({
    coFaculty: {
      id: invitee.id,
      name: invitee.name,
      email: invitee.email,
    },
  });
}

export async function DELETE(request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { id: groupId } = await context.params;
  const url = new URL(request.url);
  const targetTeacherId = url.searchParams.get("teacherId")?.trim();

  if (!targetTeacherId) {
    return NextResponse.json({ error: "teacherId query parameter is required." }, { status: 400 });
  }

  const owned = await getTeacherOwnedGroup(session.sub, groupId);
  const isSelf = targetTeacherId === session.sub;

  if (!owned && !isSelf) {
    return NextResponse.json(
      { error: "Only the faculty of record can remove other co-assistants." },
      { status: 403 },
    );
  }

  const accessible = await getTeacherAccessibleGroup(session.sub, groupId);
  if (!accessible) {
    return NextResponse.json(
      { error: "Group not found or access denied." },
      { status: 404 },
    );
  }

  if (targetTeacherId === accessible.teacherId) {
    return NextResponse.json(
      { error: "The faculty of record cannot be removed from the group." },
      { status: 400 },
    );
  }

  const membership = await prisma.learningGroupFaculty.findUnique({
    where: { groupId_teacherId: { groupId, teacherId: targetTeacherId } },
  });
  if (!membership) {
    return NextResponse.json(
      { error: "That person is not a co-assistant on this group." },
      { status: 404 },
    );
  }

  await prisma.learningGroupFaculty.delete({
    where: { groupId_teacherId: { groupId, teacherId: targetTeacherId } },
  });

  revalidatePath("/teacher");
  revalidatePath("/teacher/lessons");
  return NextResponse.json({ ok: true });
}
