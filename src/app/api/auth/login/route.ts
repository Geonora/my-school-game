import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSessionForUser } from "@/lib/session";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { email, password, expectedRole } = body as Record<string, unknown>;
  if (typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }
  if (typeof password !== "string" || !password) {
    return NextResponse.json({ error: "Password is required" }, { status: 400 });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 },
    );
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 },
    );
  }

  if (
    expectedRole === "TEACHER" ||
    expectedRole === "STUDENT"
  ) {
    if (user.role !== expectedRole) {
      return NextResponse.json(
        {
          error:
            user.role === "TEACHER"
              ? "This account is registered as faculty. Open the Faculty sign-in option on the home page."
              : "This account is registered as a student. Open the Student sign-in option on the home page.",
        },
        { status: 403 },
      );
    }
  }

  try {
    await createSessionForUser({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
  } catch (err) {
    console.error("Session creation failed:", err);
    return NextResponse.json(
      {
        error:
          "Sign-in succeeded but a session could not be started. Ensure AUTH_SECRET is set in .env (at least 16 characters) and restart the dev server.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  });
}
