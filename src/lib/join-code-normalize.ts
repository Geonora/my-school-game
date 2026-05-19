/** Normalize join codes for lookup (matches generated codes: A–Z, 2–9). */
export function normalizeJoinCode(input: string) {
  return input.replace(/\s+/g, "").toUpperCase();
}
