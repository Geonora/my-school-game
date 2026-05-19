/**
 * Canonical public URL for links in emails (password reset, etc.).
 * Set APP_URL in production (e.g. https://classroom.yourschool.edu).
 */
export function getPublicAppUrl() {
  const explicit = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "")}`;
  return "http://localhost:3000";
}
