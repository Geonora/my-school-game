import Link from "next/link";

export type StudentLessonRow = {
  id: string;
  groupId: string;
  groupName: string;
  gradeLevel: string;
  questionCount: number;
  publishedAt: string | null;
  assignedToYou?: boolean;
  completed: boolean;
};

export function StudentLessonsPanel({ lessons }: { lessons: StudentLessonRow[] }) {
  if (lessons.length === 0) {
    return (
      <section
        className="rounded-2xl border border-dashed border-[var(--border)] px-6 py-10 text-center"
        aria-labelledby="lessons-heading"
      >
        <h2 id="lessons-heading" className="text-lg font-semibold tracking-tight">
          Available lessons
        </h2>
        <p className="mt-2 text-sm text-muted">
          When your instructor publishes or assigns a lesson to you, it will appear here.
        </p>
      </section>
    );
  }

  const byGroup = lessons.reduce(
    (acc, lesson) => {
      const key = lesson.groupId;
      if (!acc[key]) acc[key] = { name: lesson.groupName, lessons: [] as StudentLessonRow[] };
      acc[key]!.lessons.push(lesson);
      return acc;
    },
    {} as Record<string, { name: string; lessons: StudentLessonRow[] }>,
  );

  return (
    <section aria-labelledby="lessons-heading">
      <h2 id="lessons-heading" className="text-lg font-semibold tracking-tight">
        Available lessons
      </h2>
      <p className="mt-1 text-sm text-muted">
        Published lessons from your sections. Start a lesson to play the tower defense activity.
      </p>

      <div className="mt-6 flex flex-col gap-8">
        {Object.entries(byGroup).map(([groupId, { name, lessons: groupLessons }]) => (
          <div key={groupId}>
            <h3 className="text-sm font-medium uppercase tracking-wide text-[var(--accent-2)]">
              {name}
            </h3>
            <ul className="mt-3 flex flex-col gap-3">
              {groupLessons.map((L) => (
                <li
                  key={L.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 px-4 py-4"
                >
                  <div>
                    <p className="font-medium text-[var(--text)]">{L.gradeLevel}</p>
                    <p className="mt-1 text-xs text-muted">
                      {L.questionCount} questions
                      {L.publishedAt &&
                        ` · Published ${new Date(L.publishedAt).toLocaleDateString()}`}
                    </p>
                    <span className="mt-2 flex flex-wrap gap-2">
                      {L.assignedToYou && (
                        <span className="inline-block rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
                          Assigned to you
                        </span>
                      )}
                      {L.completed && (
                        <span className="inline-block rounded-full bg-[var(--accent-2)]/20 px-2 py-0.5 text-xs font-semibold text-[var(--accent-2)]">
                          Completed
                        </span>
                      )}
                    </span>
                  </div>
                  <Link
                    href={`/student/lessons/${L.id}/play`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-2)] px-5 text-sm font-semibold text-[#0b1020] hover:brightness-110"
                  >
                    {L.completed ? "Play again" : "Start lesson"}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
