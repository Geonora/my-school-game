export const GRADE_LEVELS = [
  "K-2",
  "3-5",
  "6th grade",
  "7th grade",
  "8th grade",
  "9-10",
  "11-12",
  "Post-secondary",
] as const;

export type GradeLevelOption = (typeof GRADE_LEVELS)[number];

export function isAllowedGradeLevel(value: string): value is GradeLevelOption {
  return (GRADE_LEVELS as readonly string[]).includes(value);
}

/** Accept legacy stored value from before grade split. */
export function isGradeLevelOrLegacy(value: string): boolean {
  return value === "6-8" || isAllowedGradeLevel(value);
}
