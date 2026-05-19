import { createHash, randomBytes } from "crypto";

export function hashResetToken(rawToken: string) {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function generateResetToken() {
  return randomBytes(32).toString("hex");
}
