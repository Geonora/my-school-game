import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { normalizeJoinCode } from "@/lib/join-code-normalize";

export async function POST(request: Request) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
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

  const raw = (body as { joinCode?: unknown }).joinCode;
  if (typeof raw !== "string" || !raw.trim()) {
    return NextResponse.json({ error: "Join code is required." }, { status: 400 });
  }

  const joinCode = normalizeJoinCode(raw);
  if (joinCode.length < 4) {
    return NextResponse.json({ error: "Join code is too short." }, { status: 400 });
  }

  const group = await prisma.learningGroup.findUnique({
    where: { joinCode },
    select: { id: true },
  });

  if (!group) {
    return NextResponse.json(
      { error: "No group was found for that join code. Check the code and try again." },
      { status: 404 },
    );
  }

  const existing = await prisma.learningGroupMember.findUnique({
    where: {
      groupId_studentId: { groupId: group.id, studentId: session.sub },
    },
  });

  if (existing) {
    revalidatePath("/student");
    return NextResponse.json({ ok: true, alreadyMember: true, groupId: group.id });
  }

  await prisma.learningGroupMember.create({
    data: { groupId: group.id, studentId: session.sub },
  });

  revalidatePath("/student");
  return NextResponse.json({ ok: true, alreadyMember: false, groupId: group.id });
}
