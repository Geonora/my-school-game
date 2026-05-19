"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GRADE_LEVELS } from "@/lib/lesson-grade-levels";

export type LessonGroupOption = {
  id: string;
  name: string;
  description: string | null;
};

export type LessonListRow = {
  id: string;
  groupId: string;
  groupName: string;
  gradeLevel: string;
  title: string;
  createdAt: string;
  questionCount: number;
  published: boolean;
};

const inputClass =
  "min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base text-[var(--text)] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]";

const primaryButtonClass =
  "inline-flex min-h-12 min-w-[12rem] items-center justify-center rounded-xl bg-[var(--accent)] px-6 py-3 text-base font-semibold text-[#0b1020] shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-60";

export function LessonsHome({
  groups,
  lessons,
}: {
  groups: LessonGroupOption[];
  lessons: LessonListRow[];
}) {
  const router = useRouter();
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const [gradeLevel, setGradeLevel] = useState<string>("7th grade");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const lessonsForSection = useMemo(
    () => lessons.filter((L) => L.groupId === groupId),
    [lessons, groupId],
  );

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === groupId),
    [groups, groupId],
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!groupId) {
      setError("Create a section on the faculty workspace first, then return here.");
      return;
    }
    if (!title.trim()) {
      setError("Give the lesson a title to get started.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/teacher/lessons", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupId, gradeLevel, title: title.trim() }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        lessonId?: string;
        error?: string;
      };

      if (!res.ok || !data.lessonId) {
        setError(data.error ?? `Could not create lesson (${res.status}).`);
        return;
      }

      router.push(`/teacher/lessons/${data.lessonId}/edit`);
      router.refresh();
    } catch {
      setError("Network error. Confirm the dev server is running and try again.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <section
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6 shadow-lg"
        aria-labelledby="new-lesson-heading"
      >
        <h2 id="new-lesson-heading" className="text-lg font-semibold tracking-tight">
          Create a new lesson
        </h2>
        <p className="mt-1 text-sm text-muted">
          Pick the section, grade, and a title. You will be taken straight to the
          question builder, where you add one question at a time with four answer
          choices (Kahoot-style).
        </p>

        <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4" noValidate>
          {error && (
            <p
              className="rounded-lg border border-red-500/50 bg-red-950/50 px-4 py-3 text-sm font-medium text-red-100"
              role="alert"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5 text-sm">
              <label htmlFor="lesson-section" className="font-medium">
                Section
              </label>
              {groups.length === 0 ? (
                <p className="text-sm text-muted">
                  No sections yet.{" "}
                  <Link
                    href="/teacher"
                    className="font-semibold text-[var(--accent)] underline"
                  >
                    Create one on the faculty workspace
                  </Link>
                  .
                </p>
              ) : (
                <>
                  <select
                    id="lesson-section"
                    value={groupId}
                    onChange={(e) => setGroupId(e.target.value)}
                    className={inputClass}
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  {selectedGroup?.description && (
                    <p className="text-xs text-muted">{selectedGroup.description}</p>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-col gap-1.5 text-sm">
              <label htmlFor="lesson-grade" className="font-medium">
                Grade level
              </label>
              <select
                id="lesson-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className={inputClass}
              >
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <label htmlFor="lesson-title" className="font-medium">
              Lesson title
            </label>
            <input
              id="lesson-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="e.g. Photosynthesis basics"
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={creating || groups.length === 0}
            className={primaryButtonClass}
            aria-busy={creating}
          >
            {creating ? "Creating..." : "Create lesson and add questions"}
          </button>
        </form>
      </section>

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="text-lg font-semibold tracking-tight">
          Saved lessons - {selectedGroup?.name ?? "this section"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          <span className="font-medium text-amber-200">Draft</span> = still editing, not
          visible to students.{" "}
          <span className="font-medium text-[var(--accent-2)]">Published</span> = live for
          students.
        </p>

        {lessonsForSection.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-muted">
            No lessons for this section yet. Create one above to get started.
          </p>
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {lessonsForSection.map((L) => (
              <li
                key={L.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-[var(--text)]">
                    {L.title || "Untitled lesson"}
                  </p>
                  <span
                    className={
                      L.published
                        ? "rounded-full bg-[var(--accent-2)]/20 px-2 py-0.5 text-xs font-semibold text-[var(--accent-2)]"
                        : "rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200"
                    }
                  >
                    {L.published ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {L.gradeLevel} - {L.questionCount} question
                  {L.questionCount === 1 ? "" : "s"} -{" "}
                  {new Date(L.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <Link
                  href={`/teacher/lessons/${L.id}/edit`}
                  className="mt-2 inline-block font-medium text-[var(--accent)] hover:underline"
                >
                  {L.published ? "View lesson \u2192" : "Continue editing \u2192"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
