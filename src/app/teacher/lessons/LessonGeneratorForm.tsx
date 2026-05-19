"use client";

import { FormEvent, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GRADE_LEVELS } from "@/lib/lesson-grade-levels";

export type LessonGroupOption = {
  id: string;
  name: string;
  description: string | null;
};

export type RecentLessonRow = {
  id: string;
  groupId: string;
  gradeLevel: string;
  rundownPreview: string;
  createdAt: string;
  groupName: string;
  questionCount: number;
  published: boolean;
};

const inputClass =
  "min-h-11 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base text-[var(--text)] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]";

const primaryButtonClass =
  "inline-flex min-h-12 min-w-[12rem] items-center justify-center rounded-xl bg-[var(--accent)] px-6 py-3 text-base font-semibold text-[#0b1020] shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-60";

const EXAMPLE_RUNDOWN = `Learning objectives:
- Students explain how photosynthesis converts light into chemical energy.
- Students identify the role of chlorophyll in plant cells.

Vocabulary:
Photosynthesis - process plants use to make food using sunlight, water, and CO2
Chlorophyll - green pigment that absorbs light energy

Key ideas:
Plants release oxygen as a byproduct of photosynthesis.`;

export function LessonGeneratorForm({
  groups,
  recentLessons,
}: {
  groups: LessonGroupOption[];
  recentLessons: RecentLessonRow[];
}) {
  const router = useRouter();
  const statusRef = useRef<HTMLDivElement>(null);
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const [gradeLevel, setGradeLevel] = useState<string>("7th grade");
  const [rundown, setRundown] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === groupId),
    [groups, groupId],
  );

  const lessonsForSection = useMemo(
    () => recentLessons.filter((L) => L.groupId === groupId),
    [recentLessons, groupId],
  );

  function scrollToStatus() {
    statusRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!groupId) {
      setError("Create a section on the main faculty workspace first, then return here.");
      scrollToStatus();
      return;
    }

    const trimmedRundown = rundown.trim();
    if (trimmedRundown.length < 20) {
      setError(
        `Lesson rundown must be at least 20 characters (currently ${trimmedRundown.length}). Add objectives, vocabulary, or bullet points.`,
      );
      scrollToStatus();
      return;
    }

    setLoading(true);
    scrollToStatus();

    try {
      const res = await fetch("/api/teacher/lessons/generate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          gradeLevel,
          rundown: trimmedRundown,
        }),
      });

      const text = await res.text();
      let data: { lessonId?: string; error?: string } = {};
      try {
        data = text ? (JSON.parse(text) as typeof data) : {};
      } catch {
        setError(`Request failed (${res.status}). Restart the dev server and try again.`);
        return;
      }

      if (!res.ok || !data.lessonId) {
        setError(data.error ?? `Generation failed (${res.status}).`);
        return;
      }

      router.push(`/teacher/lessons/${data.lessonId}/review`);
      router.refresh();
    } catch {
      setError("Network error. Confirm the dev server is running and you are still signed in.");
    } finally {
      setLoading(false);
    }
  }

  const statusId = "lesson-generate-status";
  const rundownLength = rundown.trim().length;
  const rundownReady = rundownLength >= 20;

  return (
    <div className="flex flex-col gap-12">
      <section
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6 shadow-lg"
        aria-labelledby="generate-heading"
      >
        <h2 id="generate-heading" className="text-lg font-semibold tracking-tight">
          Create a draft lesson
        </h2>
        <p className="mt-1 text-sm text-muted">
          Fill in the three fields below, then click the button at the bottom. You will
          land on a review page where you can fix or delete any question before publishing
          to the section.
        </p>

        <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--bg)]/60 px-4 py-3 text-sm">
          <p className="font-medium text-[var(--text)]">What to put in the rundown</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>
              <strong className="font-medium text-[var(--text)]">Bullet points</strong>{" "}
              (lines starting with <code className="text-xs">-</code> or{" "}
              <code className="text-xs">1.</code>) become fact-based questions.
            </li>
            <li>
              <strong className="font-medium text-[var(--text)]">Vocabulary</strong>{" "}
              on its own line, e.g.{" "}
              <code className="text-xs">Term - short definition</code> or{" "}
              <code className="text-xs">Term: definition</code>.
            </li>
            <li>
              <strong className="font-medium text-[var(--text)]">Full sentences</strong>{" "}
              from your notes can also be turned into questions.
            </li>
          </ul>
          <details className="mt-3">
            <summary className="cursor-pointer font-medium text-[var(--accent)] hover:underline">
              Show example rundown
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-muted">
              {EXAMPLE_RUNDOWN}
            </pre>
            <button
              type="button"
              className="mt-2 text-xs font-medium text-[var(--accent)] hover:underline"
              onClick={() => setRundown(EXAMPLE_RUNDOWN)}
            >
              Use this example in the form
            </button>
          </details>
        </div>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-5" noValidate>
          <div
            ref={statusRef}
            id={statusId}
            role="status"
            aria-live="assertive"
            className="min-h-[1.25rem] space-y-2"
          >
            {error && (
              <p
                className="rounded-lg border border-red-500/50 bg-red-950/50 px-4 py-3 text-sm font-medium text-red-100"
                role="alert"
              >
                {error}
              </p>
            )}
            {loading && (
              <p className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)]">
                Building draft questions from your rundown…
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 text-sm">
            <label htmlFor="lesson-section" className="font-medium">
              1. Section
            </label>
            <p id="lesson-section-hint" className="text-xs text-muted">
              Which class receives this lesson after you publish. Drafts stay private until
              then.
            </p>
            {groups.length === 0 ? (
              <p className="text-sm text-muted">
                No sections yet.{" "}
                <Link href="/teacher" className="font-semibold text-[var(--accent)] underline">
                  Create one on the faculty workspace
                </Link>
                .
              </p>
            ) : (
              <>
                <select
                  id="lesson-section"
                  aria-describedby="lesson-section-hint"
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
              2. Grade level
            </label>
            <p id="lesson-grade-hint" className="text-xs text-muted">
              Wording in generated questions is adjusted to match this grade.
            </p>
            <select
              id="lesson-grade"
              aria-describedby="lesson-grade-hint"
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

          <div className="flex flex-col gap-1.5 text-sm">
            <label htmlFor="lesson-rundown" className="font-medium">
              3. Lesson rundown
            </label>
            <p id="lesson-rundown-hint" className="text-xs text-muted">
              Paste notes from your plan: objectives as bullets, vocabulary lines, and any
              sentences you want quizzed. More structure usually means better drafts.
            </p>
            <textarea
              id="lesson-rundown"
              aria-describedby="lesson-rundown-hint lesson-rundown-count"
              value={rundown}
              onChange={(e) => setRundown(e.target.value)}
              rows={12}
              maxLength={12000}
              placeholder={`Example:\n- Students can explain…\nTerm - definition\nFull sentence from your lesson.`}
              className={`${inputClass} resize-y font-mono text-sm`}
            />
            <span
              id="lesson-rundown-count"
              className={`text-xs ${rundownReady ? "text-muted" : "text-amber-200"}`}
            >
              {rundownLength} / 20 characters minimum
              {rundownReady ? " — ready to generate" : ""}
            </span>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)]/40 px-4 py-3 text-xs text-muted">
            <p className="font-medium text-[var(--text)]">After you click generate</p>
            <p className="mt-1">
              You go to the review screen. Edit or remove questions, then choose{" "}
              <strong className="font-medium text-[var(--text)]">Publish to section</strong>.
              Students do not see drafts.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || groups.length === 0}
            className={primaryButtonClass}
            aria-busy={loading}
          >
            {loading ? "Building draft…" : "Generate draft and open review"}
          </button>
        </form>
      </section>

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="text-lg font-semibold tracking-tight">
          Saved lessons — {selectedGroup?.name ?? "this section"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          <span className="font-medium text-amber-200">Draft</span> = still editing, not
          visible to students.{" "}
          <span className="font-medium text-[var(--accent-2)]">Published</span> = live for
          this section.
        </p>
        {lessonsForSection.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-muted">
            No lessons for this section yet. Generate one above to get started.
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
                    {L.gradeLevel} · {L.questionCount} questions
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
                <p className="mt-1 text-muted">
                  {new Date(L.createdAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <Link
                  href={
                    L.published
                      ? `/teacher/lessons/${L.id}/review`
                      : `/teacher/lessons/${L.id}/review`
                  }
                  className="mt-2 inline-block font-medium text-[var(--accent)] hover:underline"
                >
                  {L.published ? "View lesson" : "Continue review →"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
