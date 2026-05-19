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
  LessonGeneratorForm,
  type LessonGroupOption,
  type RecentLessonRow,
} from "./LessonGeneratorForm";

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
    take: 50,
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

  const recentLessons: RecentLessonRow[] = rawLessons.map((L) => ({
    id: L.id,
    groupId: L.groupId,
    gradeLevel: L.gradeLevel,
    rundownPreview: L.rundown.slice(0, 160) + (L.rundown.length > 160 ? "…" : ""),
    createdAt: L.createdAt.toISOString(),
    groupName: L.group.name,
    questionCount: L.questions.length,
    published: L.published,
  }));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-10 px-6 py-12 lg:max-w-4xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--accent)]">
            Faculty · Lessons
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Lesson question builder
          </h1>
          <p className="mt-2 max-w-2xl text-muted">
            Turn your lesson notes into multiple-choice questions for one section. You
            always review and edit drafts before anything is shared with students.
          </p>
          <ol className="mt-4 max-w-2xl list-decimal space-y-1.5 pl-5 text-sm text-muted">
            <li>Choose the section and grade level for this lesson.</li>
            <li>Paste objectives, vocabulary, and key points into the rundown box.</li>
            <li>Generate a draft, then edit questions on the review screen.</li>
            <li>Publish when ready—only then is the lesson available to that section.</li>
          </ol>
        </div>
        <SignOutButton />
      </header>

      <LessonGeneratorForm groups={groupOptions} recentLessons={recentLessons} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <Link href="/teacher" className="font-medium text-[var(--accent)] hover:underline">
          ← Faculty workspace
        </Link>
        {" · "}
        <Link href="/account/password" className="font-medium text-[var(--accent)] hover:underline">
          Account security
        </Link>
      </footer>
    </main>
  );
}
