import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { getSessionFromCookies } from "@/lib/session";
import { getTeacherLesson } from "@/lib/teacher-lesson-access";
import { LessonReviewPanel, type ReviewLesson } from "./LessonReviewPanel";

type Props = { params: Promise<{ lessonId: string }> };

export default async function LessonReviewPage({ params }: Props) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    redirect("/sign-in?role=teacher");
  }

  const { lessonId } = await params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) notFound();

  const reviewLesson: ReviewLesson = {
    id: lesson.id,
    gradeLevel: lesson.gradeLevel,
    rundown: lesson.rundown,
    published: lesson.published,
    audienceMode: lesson.audienceMode === "individual" ? "individual" : "section",
    assignedStudentIds: lesson.assignments.map((a) => a.studentId),
    sectionStudents: lesson.group.members.map((m) => ({
      id: m.student.id,
      name: m.student.name,
      email: m.student.email,
    })),
    groupName: lesson.group.name,
    questions: lesson.questions.map((q) => ({
      id: q.id,
      orderIndex: q.orderIndex,
      prompt: q.prompt,
      choices: [q.choiceA, q.choiceB, q.choiceC, q.choiceD],
      correctIndex: q.correctIndex,
    })),
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-12 lg:max-w-4xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <Link
            href="/teacher/lessons"
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            ← Lesson generator
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Review questions</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Edit or remove draft questions, then publish to the whole section or assign
            the lesson to individual students.
          </p>
        </div>
        <SignOutButton />
      </header>

      <LessonReviewPanel lesson={reviewLesson} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <Link href="/teacher" className="font-medium text-[var(--accent)] hover:underline">
          Faculty workspace
        </Link>
      </footer>
    </main>
  );
}
