"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LessonAudienceMode } from "@/lib/lesson-audience";
import { audienceLabel } from "@/lib/lesson-audience";
import { GRADE_LEVELS } from "@/lib/lesson-grade-levels";

export type EditableQuestion = {
  id: string;
  orderIndex: number;
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: number;
};

export type SectionStudent = {
  id: string;
  name: string;
  email: string;
};

export type EditableLesson = {
  id: string;
  title: string;
  gradeLevel: string;
  published: boolean;
  audienceMode: LessonAudienceMode;
  assignedStudentIds: string[];
  sectionStudents: SectionStudent[];
  groupName: string;
  questions: EditableQuestion[];
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 600;

const TILE_PALETTE = [
  {
    name: "Red",
    bg: "#ef4444",
    bgSoft: "rgba(239, 68, 68, 0.15)",
    border: "rgba(239, 68, 68, 0.7)",
    shape: "triangle",
  },
  {
    name: "Blue",
    bg: "#3b82f6",
    bgSoft: "rgba(59, 130, 246, 0.15)",
    border: "rgba(59, 130, 246, 0.7)",
    shape: "diamond",
  },
  {
    name: "Yellow",
    bg: "#eab308",
    bgSoft: "rgba(234, 179, 8, 0.15)",
    border: "rgba(234, 179, 8, 0.7)",
    shape: "circle",
  },
  {
    name: "Green",
    bg: "#22c55e",
    bgSoft: "rgba(34, 197, 94, 0.15)",
    border: "rgba(34, 197, 94, 0.7)",
    shape: "square",
  },
] as const;

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#0b1020] shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:cursor-not-allowed disabled:opacity-50";

const btnSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50";

const btnDanger =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-red-500/40 bg-transparent px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:opacity-50";

function isQuestionComplete(q: EditableQuestion): boolean {
  return (
    q.prompt.trim().length > 0 &&
    q.choices.every((c) => c.trim().length > 0) &&
    q.correctIndex >= 0 &&
    q.correctIndex <= 3
  );
}

export function LessonEditor({ lesson: initial }: { lesson: EditableLesson }) {
  const router = useRouter();
  const [lesson, setLesson] = useState<EditableLesson>(initial);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(
    initial.questions[0]?.id ?? null,
  );
  const [questionSaveStatus, setQuestionSaveStatus] = useState<
    Record<string, SaveStatus>
  >({});
  const [titleSaveStatus, setTitleSaveStatus] = useState<SaveStatus>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [audienceMode, setAudienceMode] = useState<LessonAudienceMode>(
    initial.audienceMode,
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(
    initial.assignedStudentIds,
  );

  const locked = lesson.published;

  const activeQuestion = useMemo(
    () => lesson.questions.find((q) => q.id === activeQuestionId) ?? null,
    [lesson.questions, activeQuestionId],
  );

  const completeCount = useMemo(
    () => lesson.questions.filter(isQuestionComplete).length,
    [lesson.questions],
  );
  const everythingComplete =
    lesson.questions.length > 0 && completeCount === lesson.questions.length;

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const titleDebounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const timers = debounceTimers.current;
    const titleTimer = titleDebounceTimer.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
      if (titleTimer) clearTimeout(titleTimer);
    };
  }, []);

  const setQuestionStatus = useCallback((qid: string, status: SaveStatus) => {
    setQuestionSaveStatus((m) => ({ ...m, [qid]: status }));
  }, []);

  const persistQuestion = useCallback(
    async (q: EditableQuestion) => {
      setQuestionStatus(q.id, "saving");
      try {
        const res = await fetch(
          `/api/teacher/lessons/${lesson.id}/questions/${q.id}`,
          {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: q.prompt,
              choices: q.choices,
              correctIndex: q.correctIndex,
            }),
          },
        );
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? "Could not save question.");
          setQuestionStatus(q.id, "error");
          return;
        }
        setQuestionStatus(q.id, "saved");
        setError(null);
      } catch {
        setError("Network error while saving.");
        setQuestionStatus(q.id, "error");
      }
    },
    [lesson.id, setQuestionStatus],
  );

  const scheduleQuestionSave = useCallback(
    (q: EditableQuestion) => {
      if (debounceTimers.current[q.id]) clearTimeout(debounceTimers.current[q.id]);
      debounceTimers.current[q.id] = setTimeout(() => {
        void persistQuestion(q);
      }, AUTOSAVE_DELAY_MS);
    },
    [persistQuestion],
  );

  function updateQuestion(qid: string, patch: Partial<EditableQuestion>) {
    setLesson((prev) => {
      const next = {
        ...prev,
        questions: prev.questions.map((q) => (q.id === qid ? { ...q, ...patch } : q)),
      };
      const updated = next.questions.find((q) => q.id === qid);
      if (updated) scheduleQuestionSave(updated);
      return next;
    });
  }

  async function addQuestion() {
    if (locked) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/teacher/lessons/${lesson.id}/questions`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not add question.");
        return;
      }
      const data = (await res.json()) as { question: EditableQuestion };
      setLesson((prev) => ({
        ...prev,
        questions: [...prev.questions, data.question],
      }));
      setActiveQuestionId(data.question.id);
    } finally {
      setBusy(false);
    }
  }

  async function removeQuestion(qid: string) {
    if (locked) return;
    if (!window.confirm("Delete this question?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/teacher/lessons/${lesson.id}/questions/${qid}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete question.");
        return;
      }
      setLesson((prev) => {
        const remaining = prev.questions
          .filter((q) => q.id !== qid)
          .map((q, i) => ({ ...q, orderIndex: i }));
        return { ...prev, questions: remaining };
      });
      setQuestionSaveStatus((m) => {
        const next = { ...m };
        delete next[qid];
        return next;
      });
      if (activeQuestionId === qid) {
        const remaining = lesson.questions.filter((q) => q.id !== qid);
        setActiveQuestionId(remaining[0]?.id ?? null);
      }
    } finally {
      setBusy(false);
    }
  }

  async function moveQuestion(qid: string, direction: -1 | 1) {
    if (locked) return;
    setLesson((prev) => {
      const idx = prev.questions.findIndex((q) => q.id === qid);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.questions.length) return prev;
      const next = [...prev.questions];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      const reindexed = next.map((q, i) => ({ ...q, orderIndex: i }));
      void persistReorder(reindexed.map((q) => q.id));
      return { ...prev, questions: reindexed };
    });
  }

  async function persistReorder(orderedIds: string[]) {
    try {
      const res = await fetch(
        `/api/teacher/lessons/${lesson.id}/questions/reorder`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedIds }),
        },
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not save new order.");
      }
    } catch {
      setError("Network error while reordering.");
    }
  }

  function updateTitle(nextTitle: string) {
    setLesson((prev) => ({ ...prev, title: nextTitle }));
    if (titleDebounceTimer.current) clearTimeout(titleDebounceTimer.current);
    setTitleSaveStatus("saving");
    titleDebounceTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/teacher/lessons/${lesson.id}`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: nextTitle }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ?? "Could not save title.");
          setTitleSaveStatus("error");
          return;
        }
        setTitleSaveStatus("saved");
        setError(null);
      } catch {
        setError("Network error while saving title.");
        setTitleSaveStatus("error");
      }
    }, AUTOSAVE_DELAY_MS);
  }

  async function updateGradeLevel(nextGrade: string) {
    setLesson((prev) => ({ ...prev, gradeLevel: nextGrade }));
    try {
      const res = await fetch(`/api/teacher/lessons/${lesson.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gradeLevel: nextGrade }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not save grade level.");
      }
    } catch {
      setError("Network error while saving grade level.");
    }
  }

  async function publish() {
    if (!everythingComplete) {
      setError(
        "Every question needs a prompt, all four answer choices, and a marked correct answer.",
      );
      return;
    }
    if (audienceMode === "individual" && selectedStudentIds.length === 0) {
      setError("Select at least one student before publishing.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/teacher/lessons/${lesson.id}/assignments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: audienceMode,
          studentIds: audienceMode === "individual" ? selectedStudentIds : [],
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        audienceMode?: LessonAudienceMode;
        assignedStudentIds?: string[];
      };
      if (!res.ok) {
        setError(data.error ?? "Could not publish.");
        return;
      }
      setLesson((prev) => ({
        ...prev,
        published: true,
        audienceMode: data.audienceMode ?? audienceMode,
        assignedStudentIds: data.assignedStudentIds ?? selectedStudentIds,
      }));
      setMessage(data.message ?? "Lesson published.");
      router.refresh();
    } catch {
      setError("Network error while publishing.");
    } finally {
      setBusy(false);
    }
  }

  async function discardLesson() {
    if (!window.confirm("Delete this entire lesson and all its questions?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/teacher/lessons/${lesson.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete lesson.");
        return;
      }
      router.push("/teacher/lessons");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function toggleStudent(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-5 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={
              locked
                ? "rounded-full bg-[var(--accent-2)]/20 px-2.5 py-1 text-xs font-semibold text-[var(--accent-2)]"
                : "rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-200"
            }
          >
            {locked
              ? `Live - ${audienceLabel(lesson.audienceMode, lesson.assignedStudentIds.length)}`
              : "Draft"}
          </span>
          <span className="text-xs text-muted">
            {lesson.questions.length} question{lesson.questions.length === 1 ? "" : "s"}
            {!locked && lesson.questions.length > 0 && (
              <>
                {" - "}
                <span
                  className={
                    everythingComplete ? "text-[var(--accent-2)]" : "text-amber-200"
                  }
                >
                  {completeCount}/{lesson.questions.length} complete
                </span>
              </>
            )}
          </span>
          <span className="ml-auto text-xs text-muted">
            <SaveBadge status={titleSaveStatus} idleLabel="Auto-save on" />
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
          <input
            type="text"
            value={lesson.title}
            onChange={(e) => updateTitle(e.target.value)}
            disabled={locked}
            maxLength={200}
            placeholder="Lesson title (e.g. Photosynthesis basics)"
            aria-label="Lesson title"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-lg font-semibold text-[var(--text)] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-70"
          />
          <select
            value={lesson.gradeLevel}
            onChange={(e) => updateGradeLevel(e.target.value)}
            disabled={locked}
            aria-label="Grade level"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-70"
          >
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </section>

      {(error || message) && (
        <div
          role="status"
          aria-live="polite"
          className={
            error
              ? "rounded-lg border border-red-500/50 bg-red-950/50 px-4 py-3 text-sm text-red-100"
              : "rounded-lg border border-[var(--accent-2)]/50 bg-[var(--accent-2)]/10 px-4 py-3 text-sm text-[var(--accent-2)]"
          }
        >
          {error ?? message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="flex flex-col gap-3 lg:sticky lg:top-6 lg:self-start">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Questions
            </h2>
            {!locked && (
              <button
                type="button"
                className={btnPrimary}
                onClick={() => void addQuestion()}
                disabled={busy}
              >
                + Add
              </button>
            )}
          </div>
          {lesson.questions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-muted">
              No questions yet. Click <strong className="text-[var(--text)]">+ Add</strong>{" "}
              to create your first one.
            </p>
          ) : (
            <ol className="flex flex-col gap-2">
              {lesson.questions.map((q, idx) => {
                const isActive = q.id === activeQuestionId;
                const complete = isQuestionComplete(q);
                const status = questionSaveStatus[q.id] ?? "idle";
                return (
                  <li key={q.id}>
                    <button
                      type="button"
                      onClick={() => setActiveQuestionId(q.id)}
                      aria-current={isActive ? "true" : undefined}
                      className={
                        isActive
                          ? "flex w-full flex-col items-start gap-1 rounded-xl border-2 border-[var(--accent)] bg-[var(--accent)]/15 px-3 py-2.5 text-left transition"
                          : "flex w-full flex-col items-start gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 px-3 py-2.5 text-left transition hover:bg-[var(--surface-2)]"
                      }
                    >
                      <span className="flex w-full items-center gap-2 text-xs uppercase tracking-wide text-muted">
                        <span>Q{idx + 1}</span>
                        <span
                          className={
                            complete
                              ? "rounded-full bg-[var(--accent-2)]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-2)]"
                              : "rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200"
                          }
                        >
                          {complete ? "ready" : "draft"}
                        </span>
                        <span className="ml-auto text-[10px]">
                          <SaveBadge status={status} idleLabel="" compact />
                        </span>
                      </span>
                      <span className="line-clamp-2 w-full text-sm font-medium text-[var(--text)]">
                        {q.prompt.trim() || (
                          <span className="text-muted">Untitled question</span>
                        )}
                      </span>
                      {!locked && (
                        <span className="mt-1 flex w-full gap-1">
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              void moveQuestion(q.id, -1);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                e.stopPropagation();
                                void moveQuestion(q.id, -1);
                              }
                            }}
                            aria-label="Move up"
                            aria-disabled={idx === 0}
                            className={
                              idx === 0
                                ? "cursor-not-allowed rounded-md border border-[var(--border)] px-2 py-0.5 text-[11px] text-muted opacity-40"
                                : "cursor-pointer rounded-md border border-[var(--border)] px-2 py-0.5 text-[11px] text-muted hover:bg-[var(--surface-2)]"
                            }
                          >
                            &uarr;
                          </span>
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              void moveQuestion(q.id, 1);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                e.stopPropagation();
                                void moveQuestion(q.id, 1);
                              }
                            }}
                            aria-label="Move down"
                            aria-disabled={idx === lesson.questions.length - 1}
                            className={
                              idx === lesson.questions.length - 1
                                ? "cursor-not-allowed rounded-md border border-[var(--border)] px-2 py-0.5 text-[11px] text-muted opacity-40"
                                : "cursor-pointer rounded-md border border-[var(--border)] px-2 py-0.5 text-[11px] text-muted hover:bg-[var(--surface-2)]"
                            }
                          >
                            &darr;
                          </span>
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              void removeQuestion(q.id);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                e.stopPropagation();
                                void removeQuestion(q.id);
                              }
                            }}
                            aria-label="Delete question"
                            className="ml-auto cursor-pointer rounded-md border border-red-500/40 px-2 py-0.5 text-[11px] text-red-300 hover:bg-red-500/10"
                          >
                            Delete
                          </span>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>

        <section className="min-h-[500px]">
          {activeQuestion ? (
            <QuestionEditorPane
              key={activeQuestion.id}
              question={activeQuestion}
              status={questionSaveStatus[activeQuestion.id] ?? "idle"}
              locked={locked}
              onChange={(patch) => updateQuestion(activeQuestion.id, patch)}
            />
          ) : (
            <div className="flex h-full min-h-[400px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/40 px-6 py-12 text-center">
              <p className="text-base text-muted">
                {locked
                  ? "This lesson has no questions."
                  : "Click + Add to create your first question."}
              </p>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-5 shadow-lg">
        <h2 className="text-lg font-semibold">
          {locked ? "Update who can play" : "Publish to students"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Choose the whole section or pick individual students. Drafts stay private until
          you publish.
        </p>

        <div className="mt-4 flex flex-col gap-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border)] p-3 has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent)]/10">
            <input
              type="radio"
              name="audience"
              checked={audienceMode === "section"}
              onChange={() => setAudienceMode("section")}
              className="mt-1"
            />
            <span>
              <span className="font-medium text-[var(--text)]">Entire section</span>
              <span className="mt-0.5 block text-xs text-muted">
                Every student in {lesson.groupName} can play this lesson.
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border)] p-3 has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--accent)]/10">
            <input
              type="radio"
              name="audience"
              checked={audienceMode === "individual"}
              onChange={() => setAudienceMode("individual")}
              className="mt-1"
            />
            <span>
              <span className="font-medium text-[var(--text)]">Selected students only</span>
              <span className="mt-0.5 block text-xs text-muted">
                Only checked students will see this lesson on their dashboard.
              </span>
            </span>
          </label>
        </div>

        {audienceMode === "individual" && (
          <div className="mt-4">
            {lesson.sectionStudents.length === 0 ? (
              <p className="text-sm text-amber-200">
                No students have joined this section yet. Share the join code from your
                faculty workspace.
              </p>
            ) : (
              <>
                <div className="mb-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() =>
                      setSelectedStudentIds(lesson.sectionStudents.map((s) => s.id))
                    }
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() => setSelectedStudentIds([])}
                  >
                    Clear
                  </button>
                </div>
                <ul className="max-h-48 overflow-y-auto rounded-lg border border-[var(--border)] divide-y divide-[var(--border)]">
                  {lesson.sectionStudents.map((student) => (
                    <li key={student.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-[var(--bg)]">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(student.id)}
                          onChange={() => toggleStudent(student.id)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-[var(--text)]">
                            {student.name}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {student.email}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className={btnPrimary}
            disabled={busy || !everythingComplete}
            onClick={() => void publish()}
          >
            {busy
              ? "Publishing..."
              : locked
                ? "Update who can play"
                : audienceMode === "section"
                  ? "Publish to entire section"
                  : `Assign to ${selectedStudentIds.length || "..."} student(s)`}
          </button>
          {!locked && (
            <button
              type="button"
              className={btnDanger}
              disabled={busy}
              onClick={() => void discardLesson()}
            >
              Discard lesson
            </button>
          )}
        </div>
        {!everythingComplete && lesson.questions.length > 0 && (
          <p className="mt-3 text-xs text-amber-200">
            Finish every question (prompt + 4 answers + correct answer chosen) before
            publishing.
          </p>
        )}
        {lesson.questions.length === 0 && (
          <p className="mt-3 text-xs text-amber-200">
            Add at least one question before publishing.
          </p>
        )}
      </section>
    </div>
  );
}

function QuestionEditorPane({
  question,
  status,
  locked,
  onChange,
}: {
  question: EditableQuestion;
  status: SaveStatus;
  locked: boolean;
  onChange: (patch: Partial<EditableQuestion>) => void;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-5 shadow-lg">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Question {question.orderIndex + 1}
        </h3>
        <SaveBadge status={status} />
      </div>

      <label className="flex flex-col gap-2">
        <span className="sr-only">Question text</span>
        <textarea
          value={question.prompt}
          onChange={(e) => onChange({ prompt: e.target.value })}
          disabled={locked}
          rows={3}
          maxLength={500}
          placeholder="Type your question..."
          className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-lg font-medium text-[var(--text)] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-70"
        />
      </label>

      <p className="text-xs text-muted">
        Tap the round button on a tile to mark it as the correct answer.
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {([0, 1, 2, 3] as const).map((i) => (
          <AnswerTile
            key={i}
            tile={TILE_PALETTE[i]}
            label={`Answer ${i + 1}`}
            value={question.choices[i]}
            isCorrect={question.correctIndex === i}
            locked={locked}
            onValueChange={(v) => {
              const next = [...question.choices] as [string, string, string, string];
              next[i] = v;
              onChange({ choices: next });
            }}
            onMarkCorrect={() => onChange({ correctIndex: i })}
          />
        ))}
      </div>
    </div>
  );
}

function AnswerTile({
  tile,
  label,
  value,
  isCorrect,
  locked,
  onValueChange,
  onMarkCorrect,
}: {
  tile: (typeof TILE_PALETTE)[number];
  label: string;
  value: string;
  isCorrect: boolean;
  locked: boolean;
  onValueChange: (v: string) => void;
  onMarkCorrect: () => void;
}) {
  return (
    <div
      className="flex min-h-[120px] flex-col gap-2 rounded-2xl p-3 transition"
      style={{
        backgroundColor: tile.bg,
        boxShadow: isCorrect
          ? `0 0 0 3px var(--bg), 0 0 0 6px ${tile.bg}`
          : undefined,
      }}
    >
      <div className="flex items-center justify-between gap-2 text-white">
        <span className="flex items-center gap-2">
          <ShapeIcon shape={tile.shape} />
          <span className="text-xs font-semibold uppercase tracking-wide">
            {label}
          </span>
        </span>
        <button
          type="button"
          onClick={onMarkCorrect}
          disabled={locked}
          aria-pressed={isCorrect}
          aria-label={isCorrect ? "Correct answer" : "Mark as correct"}
          className={
            isCorrect
              ? "inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-base font-bold text-[#0b1020] shadow"
              : "inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/70 bg-white/10 text-base text-white transition hover:bg-white/25 disabled:opacity-50"
          }
        >
          {isCorrect ? "\u2713" : ""}
        </button>
      </div>
      <textarea
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        disabled={locked}
        rows={2}
        maxLength={200}
        placeholder="Type an answer..."
        className="w-full flex-1 resize-none rounded-lg border border-white/30 bg-white/95 px-3 py-2 text-sm font-medium text-[#0b1020] outline-none transition placeholder:text-[#0b1020]/50 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-70"
      />
    </div>
  );
}

function ShapeIcon({ shape }: { shape: (typeof TILE_PALETTE)[number]["shape"] }) {
  const common = "h-4 w-4 text-white";
  if (shape === "triangle") {
    return (
      <svg viewBox="0 0 16 16" className={common} aria-hidden="true">
        <polygon points="8,1 15,15 1,15" fill="currentColor" />
      </svg>
    );
  }
  if (shape === "diamond") {
    return (
      <svg viewBox="0 0 16 16" className={common} aria-hidden="true">
        <polygon points="8,1 15,8 8,15 1,8" fill="currentColor" />
      </svg>
    );
  }
  if (shape === "circle") {
    return (
      <svg viewBox="0 0 16 16" className={common} aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={common} aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" fill="currentColor" />
    </svg>
  );
}

function SaveBadge({
  status,
  idleLabel = "",
  compact = false,
}: {
  status: SaveStatus;
  idleLabel?: string;
  compact?: boolean;
}) {
  const base = compact
    ? "rounded-full px-1.5 py-0.5 text-[10px] font-medium"
    : "rounded-full px-2 py-0.5 text-xs font-medium";
  if (status === "saving") {
    return <span className={`${base} bg-[var(--accent)]/15 text-[var(--accent)]`}>Saving...</span>;
  }
  if (status === "saved") {
    return (
      <span className={`${base} bg-[var(--accent-2)]/15 text-[var(--accent-2)]`}>Saved</span>
    );
  }
  if (status === "error") {
    return <span className={`${base} bg-red-500/15 text-red-300`}>Retry</span>;
  }
  if (!idleLabel) return null;
  return <span className={`${base} bg-[var(--surface-2)] text-muted`}>{idleLabel}</span>;
}
