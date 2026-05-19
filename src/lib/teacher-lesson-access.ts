import { prisma } from "@/lib/prisma";
import { lessonGroupAccessFilter } from "@/lib/teacher-group-access";

export async function getTeacherLesson(teacherId: string, lessonId: string) {
  return prisma.lesson.findFirst({
    where: {
      id: lessonId,
      ...lessonGroupAccessFilter(teacherId),
    },
    include: {
      group: {
        select: {
          id: true,
          name: true,
          members: {
            orderBy: { joinedAt: "asc" },
            include: {
              student: { select: { id: true, name: true, email: true } },
            },
          },
        },
      },
      questions: { orderBy: { orderIndex: "asc" } },
      assignments: { select: { studentId: true } },
    },
  });
}

export async function getGroupStudentIdsForLesson(teacherId: string, lessonId: string) {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, ...lessonGroupAccessFilter(teacherId) },
    select: {
      group: {
        select: {
          members: { select: { studentId: true } },
        },
      },
    },
  });
  if (!lesson) return null;
  return new Set(lesson.group.members.map((m) => m.studentId));
}
