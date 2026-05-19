import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Groups the teacher owns or co-assists. */
export function learningGroupAccessFilter(
  teacherId: string,
): Prisma.LearningGroupWhereInput {
  return {
    OR: [{ teacherId }, { coFaculty: { some: { teacherId } } }],
  };
}

/** Lessons in groups the teacher owns or co-assists. */
export function lessonGroupAccessFilter(teacherId: string): Prisma.LessonWhereInput {
  return { group: learningGroupAccessFilter(teacherId) };
}

export async function getTeacherAccessibleGroup(teacherId: string, groupId: string) {
  return prisma.learningGroup.findFirst({
    where: { id: groupId, ...learningGroupAccessFilter(teacherId) },
  });
}

export async function getTeacherOwnedGroup(teacherId: string, groupId: string) {
  return prisma.learningGroup.findFirst({
    where: { id: groupId, teacherId },
  });
}
