import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { prisma } from "@/lib/prisma";
import { lessonGroupAccessFilter } from "@/lib/teacher-group-access";
import { getSessionFromCookies } from "@/lib/session";

export default async function TeacherInsightsPage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "TEACHER") {
    redirect("/sign-in?role=teacher");
  }

  const wrongResponses = await prisma.lessonQuestionResponse.findMany({
    where: {
      correct: false,
      session: {
        lesson: lessonGroupAccessFilter(session.sub),
      },
    },
    orderBy: { answeredAt: "desc" },
    take: 500,
    include: {
      question: {
        select: {
          prompt: true,
          choiceA: true,
          choiceB: true,
          choiceC: true,
          choiceD: true,
          correctIndex: true,
        },
      },
      session: {
        include: {
          student: { select: { id: true, name: true, email: true } },
          lesson: {
            select: {
              id: true,
              gradeLevel: true,
              group: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  type WrongRow = {
    id: string;
    answeredAt: string;
    selectedIndex: number;
    waveNumber: number;
    student: { id: string; name: string; email: string };
    lesson: { id: string; gradeLevel: string };
    group: { id: string; name: string };
    question: {
      prompt: string;
      choices: [string, string, string, string];
      correctIndex: number;
    };
  };

  const rows: WrongRow[] = wrongResponses.map((r) => ({
    id: r.id,
    answeredAt: r.answeredAt.toISOString(),
    selectedIndex: r.selectedIndex,
    waveNumber: r.waveNumber,
    student: r.session.student,
    lesson: {
      id: r.session.lesson.id,
      gradeLevel: r.session.lesson.gradeLevel,
    },
    group: r.session.lesson.group,
    question: {
      prompt: r.question.prompt,
      choices: [r.question.choiceA, r.question.choiceB, r.question.choiceC, r.question.choiceD],
      correctIndex: r.question.correctIndex,
    },
  }));

  type GroupBucket = {
    name: string;
    students: Record<
      string,
      { name: string; email: string; wrongAnswers: WrongRow[] }
    >;
  };

  const byGroup = rows.reduce<Record<string, GroupBucket>>((acc, row) => {
    if (!acc[row.group.id]) {
      acc[row.group.id] = { name: row.group.name, students: {} };
    }
    const g = acc[row.group.id]!;
    if (!g.students[row.student.id]) {
      g.students[row.student.id] = {
        name: row.student.name,
        email: row.student.email,
        wrongAnswers: [],
      };
    }
    g.students[row.student.id]!.wrongAnswers.push(row);
    return acc;
  }, {});

  const groupList = Object.entries(byGroup).sort((a, b) =>
    a[1].name.localeCompare(b[1].name),
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-10 px-6 py-12 lg:max-w-4xl">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <Link
            href="/teacher"
            className="text-sm font-medium text-[var(--accent)] hover:underline"
          >
            ← Faculty workspace
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Wrong answers</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Private view of incorrect responses from tower defense lessons, grouped by
            section and student.
          </p>
        </div>
        <SignOutButton />
      </header>

      {groupList.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] px-6 py-12 text-center text-sm text-muted">
          No wrong answers recorded yet. When students miss questions during a lesson,
          they appear here.
        </p>
      ) : (
        <div className="flex flex-col gap-10">
          {groupList.map(([groupId, group]) => (
            <section
              key={groupId}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6"
            >
              <h2 className="text-lg font-semibold">{group.name}</h2>
              <div className="mt-6 flex flex-col gap-8">
                {Object.entries(group.students)
                  .sort((a, b) => a[1].name.localeCompare(b[1].name))
                  .map(([studentId, student]) => (
                    <div
                      key={studentId}
                      className="border-t border-[var(--border)] pt-6 first:border-0 first:pt-0"
                    >
                      <h3 className="font-medium text-[var(--text)]">{student.name}</h3>
                      <p className="text-xs text-muted">{student.email}</p>
                      <ul className="mt-4 flex flex-col gap-4">
                        {student.wrongAnswers.map((w) => (
                          <li
                            key={w.id}
                            className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-sm"
                          >
                            <p className="text-xs text-muted">
                              {w.lesson.gradeLevel} · Wave {w.waveNumber} ·{" "}
                              {new Date(w.answeredAt).toLocaleString(undefined, {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </p>
                            <p className="mt-2 font-medium">{w.question.prompt}</p>
                            <p className="mt-2 text-muted">
                              Student chose:{" "}
                              <span className="text-amber-200">
                                {w.question.choices[w.selectedIndex]}
                              </span>
                            </p>
                            <p className="mt-1 text-muted">
                              Correct:{" "}
                              <span className="text-[var(--accent-2)]">
                                {w.question.choices[w.question.correctIndex]}
                              </span>
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <Link href="/teacher" className="font-medium text-[var(--accent)] hover:underline">
          Faculty workspace
        </Link>
      </footer>
    </main>
  );
}
