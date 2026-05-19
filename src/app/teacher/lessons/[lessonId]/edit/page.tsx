import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { getSessionFromCookies } from "@/lib/session";
import { getTeacherLesson } from "@/lib/teacher-lesson-access";
import { LessonEditor, type EditableLesson } from "./LessonEditor";

type Props = { params: Promise<{ lessonId: string }> };

export default async function LessonEditPage({ params }: Props) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    redirect("/sign-in?role=teacher");
  }

  const { lessonId } = await params;
  const lesson = await getTeacherLesson(session.sub, lessonId);
  if (!lesson) notFound();

  const editable: EditableLesson = {
    id: lesson.id,
    title: lesson.rundown,
    gradeLevel: lesson.gradeLevel,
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
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:py-10">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-6">
        <div>
          <Link
            href="/teacher/lessons"
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            &larr; All lessons
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Build lesson
          </h1>
          <p className="mt-1 text-sm text-muted">
            Section: <span className="text-[var(--text)]">{editable.groupName}</span>
          </p>
        </div>
        <SignOutButton />
      </header>

      <LessonEditor lesson={editable} />
    </main>
  );
}
