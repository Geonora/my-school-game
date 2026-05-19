import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { prisma } from "@/lib/prisma";
import { learningGroupAccessFilter } from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";
import { TeacherGroupsPanel } from "./TeacherGroupsPanel";

export default async function TeacherHomePage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    redirect("/sign-in?role=teacher");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { name: true, email: true },
  });

  const groups = await prisma.learningGroup.findMany({
    where: learningGroupAccessFilter(session.sub),
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      joinCode: true,
      createdAt: true,
      teacherId: true,
      teacher: { select: { id: true, name: true, email: true } },
      coFaculty: {
        orderBy: { joinedAt: "asc" },
        select: {
          teacher: { select: { id: true, name: true, email: true } },
        },
      },
      members: {
        orderBy: { joinedAt: "asc" },
        select: {
          student: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  const groupRows = groups.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    joinCode: g.joinCode,
    createdAt: g.createdAt.toISOString(),
    isOwner: g.teacherId === session.sub,
    faculty: { id: g.teacher.id, name: g.teacher.name, email: g.teacher.email },
    coFaculty: g.coFaculty.map((c) => ({
      id: c.teacher.id,
      name: c.teacher.name,
      email: c.teacher.email,
    })),
    students: g.members.map((m) => ({
      id: m.student.id,
      name: m.student.name,
      email: m.student.email,
    })),
  }));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-10 px-6 py-12 lg:max-w-4xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--accent)]">
            Faculty workspace
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Welcome{user?.name ? `, ${user.name}` : ""}
          </h1>
          <p className="mt-2 max-w-2xl text-muted">
            Create and maintain instructional groups. Invite co-assisting faculty
            by email, share join codes with students, and collaborate on lessons
            and insights.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/teacher/lessons"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-[var(--accent)] bg-[var(--accent)]/15 px-6 py-3 text-base font-semibold text-[var(--text)] shadow-sm transition hover:bg-[var(--accent)]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
            >
              Lesson question generator
            </Link>
            <Link
              href="/teacher/insights"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-base font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Wrong answers by student
            </Link>
          </div>
        </div>
        <SignOutButton />
      </header>

      <TeacherGroupsPanel groups={groupRows} currentUserId={session.sub} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <p>
          Signed in as{" "}
          <span className="text-[var(--text)]">{user?.email}</span>
        </p>
        <Link
          href="/account/password"
          className="mt-3 mr-4 inline-block font-medium text-[var(--accent)] hover:underline"
        >
          Account security
        </Link>
        <Link
          href="/"
          className="mt-3 inline-block font-medium text-[var(--accent)] hover:underline"
        >
          Return to application home
        </Link>
      </footer>
    </main>
  );
}
