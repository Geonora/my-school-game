import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import { randomJoinCode } from "@/lib/join-code";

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

  for (let attempt = 0; attempt < 12; attempt++) {
    const joinCode = randomJoinCode(8);
    try {
      const group = await prisma.learningGroup.create({
        data: {
          name: trimmed,
          description,
          joinCode,
          teacherId: session.sub,
        },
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
    } catch (e: unknown) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        continue;
      }
      console.error(e);
      return NextResponse.json(
        { error: "Could not create the group. Please try again." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json(
    { error: "Could not allocate a join code. Please try again." },
    { status: 500 },
  );
}
