import { getPublicAppUrl } from "@/lib/app-url";

type SendResult =
  | { sent: true }
  | { sent: false; reason: "not_configured" | "provider_error" };

export async function sendPasswordResetEmail(
  to: string,
  rawToken: string,
): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) {
    return { sent: false, reason: "not_configured" };
  }

  const base = getPublicAppUrl();
  const resetUrl = `${base}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Password reset — Strategic Learning Platform",
      html: `
        <p>You requested a password reset for your account.</p>
        <p><a href="${resetUrl}">Set a new password</a></p>
        <p>This link expires in one hour. If you did not request a reset, you can ignore this message.</p>
      `,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error("[sendPasswordResetEmail] Resend error", res.status, body);
    return { sent: false, reason: "provider_error" };
  }

  return { sent: true };
}
