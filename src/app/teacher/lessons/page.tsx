import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { prisma } from "@/lib/prisma";
import {
  learningGroupAccessFilter,
  lessonGroupAccessFilter,
} from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";
import {
  LessonsHome,
  type LessonGroupOption,
  type LessonListRow,
} from "./LessonsHome";

export default async function TeacherLessonsPage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    redirect("/sign-in?role=teacher");
  }

  const groups = await prisma.learningGroup.findMany({
    where: learningGroupAccessFilter(session.sub),
    orderBy: { name: "asc" },
    select: { id: true, name: true, description: true },
  });

  const groupOptions: LessonGroupOption[] = groups;

  const rawLessons = await prisma.lesson.findMany({
    where: lessonGroupAccessFilter(session.sub),
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      groupId: true,
      gradeLevel: true,
      rundown: true,
      published: true,
      createdAt: true,
      group: { select: { name: true } },
      questions: { select: { id: true } },
    },
  });

  const lessons: LessonListRow[] = rawLessons.map((L) => ({
    id: L.id,
    groupId: L.groupId,
    groupName: L.group.name,
    gradeLevel: L.gradeLevel,
    title: L.rundown,
    createdAt: L.createdAt.toISOString(),
    questionCount: L.questions.length,
    published: L.published,
  }));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-10 px-6 py-12 lg:max-w-4xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--accent)]">
            Faculty - Lessons
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Lessons</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Build Kahoot-style lessons one question at a time. Pick a section and grade,
            then add multiple-choice questions with four colored answer tiles.
          </p>
        </div>
        <SignOutButton />
      </header>

      <LessonsHome groups={groupOptions} lessons={lessons} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <Link href="/teacher" className="font-medium text-[var(--accent)] hover:underline">
          &larr; Faculty workspace
        </Link>
        {" - "}
        <Link
          href="/account/password"
          className="font-medium text-[var(--accent)] hover:underline"
        >
          Account security
        </Link>
      </footer>
    </main>
  );
}
