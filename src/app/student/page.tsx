import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { prisma } from "@/lib/prisma";
import { getSessionFromCookies } from "@/lib/session";
import {
  StudentGroupsPanel,
  type StudentEnrollmentRow,
} from "./StudentGroupsPanel";
import {
  StudentLessonsPanel,
  type StudentLessonRow,
} from "./StudentLessonsPanel";
import { getStudentPublishedLessons } from "@/lib/student-lesson-access";
import { getStudentSkillLoadout } from "@/lib/student-skills";
import {
  getOrCreateStudentRewardProfile,
  profileToLoadout,
} from "@/lib/student-rewards";

export default async function StudentHomePage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    redirect("/sign-in?role=student");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { name: true, email: true },
  });

  const memberships = await prisma.learningGroupMember.findMany({
    where: { studentId: session.sub },
    orderBy: { joinedAt: "desc" },
    include: {
      group: {
        include: {
          teacher: { select: { name: true, email: true } },
          members: {
            include: {
              student: { select: { id: true, name: true, email: true } },
            },
            orderBy: { joinedAt: "asc" },
          },
        },
      },
    },
  });

  const rewardProfile = await getOrCreateStudentRewardProfile(session.sub);
  const rewardLoadout = profileToLoadout(rewardProfile);
  const skillLoadout = await getStudentSkillLoadout(session.sub);

  const publishedLessons = await getStudentPublishedLessons(session.sub);
  const lessonRows: StudentLessonRow[] = publishedLessons.map((L) => ({
    id: L.id,
    groupId: L.groupId,
    groupName: L.group.name,
    gradeLevel: L.gradeLevel,
    questionCount: L.questions.length,
    publishedAt: L.publishedAt?.toISOString() ?? null,
    assignedToYou: L.audienceMode === "individual",
    completed: L.playSessions.length > 0,
  }));

  const enrollments: StudentEnrollmentRow[] = memberships.map((m) => ({
    enrollmentId: m.id,
    joinedAt: m.joinedAt.toISOString(),
    group: {
      id: m.group.id,
      name: m.group.name,
      description: m.group.description,
      joinCode: m.group.joinCode,
      faculty: {
        name: m.group.teacher.name,
        email: m.group.teacher.email,
      },
      classmates: m.group.members.map((mem) => ({
        id: mem.student.id,
        name: mem.student.name,
        email: mem.student.email,
        isYou: mem.student.id === session.sub,
      })),
    },
  }));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-10 px-6 py-12 lg:max-w-4xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--accent-2)]">
            Student workspace
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Welcome{user?.name ? `, ${user.name}` : ""}
          </h1>
          <p className="mt-2 max-w-2xl text-muted">
            Join sections with a code from your instructor, then start published lessons
            as learning games on the path.
          </p>
        </div>
        <SignOutButton />
      </header>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Rewards & skill trees</h2>
            <p className="mt-1 text-sm text-muted">
              <span className="font-semibold text-[var(--accent-2)]">
                {rewardLoadout.studyPoints} study points
              </span>{" "}
              for cosmetics ·{" "}
              <span className="font-semibold text-[var(--accent)]">
                {skillLoadout.skillPoints} skill point{skillLoadout.skillPoints === 1 ? "" : "s"}
              </span>{" "}
              for tower abilities (earn one per full lesson).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/student/skills"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--accent)] bg-[var(--accent)]/15 px-5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--accent)]/25"
            >
              Skill trees
            </Link>
            <Link
              href="/student/rewards"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-2)] px-5 text-sm font-semibold text-[#0b1020] hover:brightness-110"
            >
              Reward shop
            </Link>
          </div>
        </div>
      </section>

      <StudentLessonsPanel lessons={lessonRows} />

      <StudentGroupsPanel enrollments={enrollments} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <p>
          Signed in as{" "}
          <span className="text-[var(--text)]">{user?.email}</span>
        </p>
        <Link
          href="/account/password"
          className="mt-3 mr-4 inline-block font-medium text-[var(--accent-2)] hover:underline"
        >
          Account security
        </Link>
        <Link
          href="/"
          className="mt-3 inline-block font-medium text-[var(--accent-2)] hover:underline"
        >
          Return to application home
        </Link>
      </footer>
    </main>
  );
}
