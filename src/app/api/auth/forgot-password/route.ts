import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateResetToken, hashResetToken } from "@/lib/reset-token";
import { sendPasswordResetEmail } from "@/lib/send-password-reset-email";

const RESET_TTL_MS = 60 * 60 * 1000;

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

  const email = (body as { email?: unknown }).email;
  if (typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  const normalized = email.trim().toLowerCase();
  const hasMail = Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim(),
  );

  if (!hasMail) {
    return NextResponse.json({
      ok: true,
      emailSent: false,
      notice:
        "Password reset email is not configured on this server (set RESEND_API_KEY and EMAIL_FROM in .env, and APP_URL for correct links). Password hashes are still stored only on the server in your configured database; back up that database and contact your administrator if you need access.",
    });
  }

  const user = await prisma.user.findUnique({
    where: { email: normalized },
    select: { id: true, email: true },
  });

  if (!user) {
    return NextResponse.json({
      ok: true,
      emailSent: true,
    });
  }

  await prisma.passwordResetToken.deleteMany({
    where: { userId: user.id, usedAt: null },
  });

  const rawToken = generateResetToken();
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TTL_MS);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const mail = await sendPasswordResetEmail(user.email, rawToken);
  if (!mail.sent) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash } });
    return NextResponse.json(
      {
        ok: false,
        error:
          "Could not send the reset email. Please try again later or contact your administrator.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, emailSent: true });
}
