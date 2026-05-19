/**
 * Emergency local password set (development / administrator at the server).
 * Prefer the in-app "Forgot password" flow plus RESEND_API_KEY for self-service reset.
 *
 * Usage: node scripts/set-password.mjs <email> "<new-password>"
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const emailArg = process.argv[2];
const passwordArg = process.argv[3];

if (!emailArg || !passwordArg) {
  console.error(
    'Usage: node scripts/set-password.mjs <email> "<new-password>"\nPassword must be at least 8 characters.',
  );
  process.exit(1);
}

if (passwordArg.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const ROUNDS = 12;
const prisma = new PrismaClient();
const normalized = emailArg.trim().toLowerCase();

const user = await prisma.user.findUnique({ where: { email: normalized } });
if (!user) {
  console.error(`No user found for email: ${normalized}`);
  await prisma.$disconnect();
  process.exit(1);
}

const passwordHash = await bcrypt.hash(passwordArg, ROUNDS);
await prisma.user.update({
  where: { id: user.id },
  data: { passwordHash },
});

console.log(`Password updated for ${user.email} (${user.role}).`);
await prisma.$disconnect();
