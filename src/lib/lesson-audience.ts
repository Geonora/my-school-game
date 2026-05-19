import type { Prisma } from "@prisma/client";

export type LessonAudienceMode = "section" | "individual";

export function isLessonAudienceMode(v: string): v is LessonAudienceMode {
  return v === "section" || v === "individual";
}

/** Lessons a student may open (published + in their group + section or assigned). */
export function studentVisibleLessonWhere(studentId: string): Prisma.LessonWhereInput {
  return {
    published: true,
    group: { members: { some: { studentId } } },
    OR: [{ audienceMode: "section" }, { assignments: { some: { studentId } } }],
  };
}

export function audienceLabel(mode: LessonAudienceMode, assignedCount: number): string {
  if (mode === "section") return "Entire section";
  if (assignedCount === 1) return "1 student";
  return `${assignedCount} students`;
}
