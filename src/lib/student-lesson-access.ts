import { prisma } from "@/lib/prisma";
import { studentVisibleLessonWhere } from "@/lib/lesson-audience";

export async function getStudentPublishedLesson(studentId: string, lessonId: string) {
  return prisma.lesson.findFirst({
    where: {
      id: lessonId,
      ...studentVisibleLessonWhere(studentId),
    },
    include: {
      group: { select: { id: true, name: true } },
      questions: { orderBy: { orderIndex: "asc" } },
    },
  });
}

export async function getStudentPublishedLessons(studentId: string) {
  return prisma.lesson.findMany({
    where: studentVisibleLessonWhere(studentId),
    orderBy: { publishedAt: "desc" },
    select: {
      id: true,
      gradeLevel: true,
      groupId: true,
      publishedAt: true,
      audienceMode: true,
      group: { select: { name: true } },
      questions: { select: { id: true } },
      playSessions: {
        where: { studentId, completed: true },
        select: { id: true },
        take: 1,
      },
    },
  });
}
