import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { LessonPlayLoader } from "./LessonPlayLoader";
import { getSessionFromCookies } from "@/lib/session";
import { getStudentPublishedLesson } from "@/lib/student-lesson-access";

type Props = { params: Promise<{ lessonId: string }> };

export default async function LessonPlayPage({ params }: Props) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    redirect("/sign-in?role=student");
  }

  const { lessonId } = await params;
  const lesson = await getStudentPublishedLesson(session.sub, lessonId);
  if (!lesson) notFound();

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <Link
            href="/student"
            className="text-sm font-medium text-[var(--accent-2)] hover:underline"
          >
            ← Student dashboard
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">Tower defense lesson</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Use the shop to place towers anywhere on the map (not on the path). You get
            prep time before enemies spawn. After each wave, answer 5 questions to earn
            coins. There is no wave limit — keep playing as long as you like, then use
            Back to dashboard when finished.
          </p>
        </div>
        <SignOutButton />
      </header>

      <LessonPlayLoader lessonId={lesson.id} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <Link href="/student" className="font-medium text-[var(--accent-2)] hover:underline">
          Back to dashboard
        </Link>
      </footer>
    </main>
  );
}
