import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getTeacherOwnedGroup } from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing group id." }, { status: 400 });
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

  const { name, description: descIn } = body as Record<string, unknown>;
  if (typeof name !== "string") {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }
  const trimmed = name.trim();
  const descriptionRaw =
    typeof descIn === "string" ? descIn.trim() : "";
  const description = descriptionRaw.length > 0 ? descriptionRaw : null;

  if (trimmed.length < 2 || trimmed.length > 80) {
    return NextResponse.json(
      { error: "Group name must be between 2 and 80 characters." },
      { status: 400 },
    );
  }
  if (description && description.length > 500) {
    return NextResponse.json(
      { error: "Description may not exceed 500 characters." },
      { status: 400 },
    );
  }

  const owned = await getTeacherOwnedGroup(session.sub, id);
  if (!owned) {
    return NextResponse.json(
      { error: "Only the faculty of record can edit this group." },
      { status: 403 },
    );
  }

  const group = await prisma.learningGroup.update({
    where: { id },
    data: { name: trimmed, description },
    select: {
      id: true,
      name: true,
      description: true,
      joinCode: true,
      createdAt: true,
    },
  });
  revalidatePath("/teacher");
  return NextResponse.json({ group });
}

export async function DELETE(_request: Request, context: Params) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing group id." }, { status: 400 });
  }

  const owned = await getTeacherOwnedGroup(session.sub, id);
  if (!owned) {
    return NextResponse.json(
      { error: "Only the faculty of record can remove this group." },
      { status: 403 },
    );
  }

  await prisma.learningGroup.delete({ where: { id } });
  revalidatePath("/teacher");
  return NextResponse.json({ ok: true });
}
