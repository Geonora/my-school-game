"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import type { LessonAudienceMode } from "@/lib/lesson-audience";
import { audienceLabel } from "@/lib/lesson-audience";

export type ReviewQuestion = {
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

export type ReviewLesson = {
  id: string;
  gradeLevel: string;
  rundown: string;
  published: boolean;
  audienceMode: LessonAudienceMode;
  assignedStudentIds: string[];
  sectionStudents: SectionStudent[];
  groupName: string;
  questions: ReviewQuestion[];
};

const inputClass =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";

const btnPrimary =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-6 py-3 text-base font-semibold text-[#0b1020] disabled:opacity-50";

const btnSecondary =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50";

export function LessonReviewPanel({ lesson: initial }: { lesson: ReviewLesson }) {
  const router = useRouter();
  const [lesson, setLesson] = useState(initial);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const questionsLocked = lesson.published;
  const [audienceMode, setAudienceMode] = useState<LessonAudienceMode>(lesson.audienceMode);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(
    lesson.assignedStudentIds,
  );

  function toggleStudent(studentId: string) {
    setSelectedStudentIds((ids) =>
      ids.includes(studentId) ? ids.filter((id) => id !== studentId) : [...ids, studentId],
    );
  }

  async function saveAudience() {
    if (lesson.questions.length === 0) {
      setError("Add at least one question before publishing or assigning.");
      return;
    }
    if (audienceMode === "individual" && selectedStudentIds.length === 0) {
      setError("Select at least one student.");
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
        setError(data.error ?? "Could not save assignment.");
        return;
      }
      setLesson((L) => ({
        ...L,
        published: true,
        audienceMode: data.audienceMode ?? audienceMode,
        assignedStudentIds: data.assignedStudentIds ?? selectedStudentIds,
      }));
      setMessage(
        data.message ??
          (audienceMode === "section"
            ? "Lesson published to the entire section."
            : "Lesson assigned to selected students."),
      );
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!window.confirm("Delete this lesson and all its questions?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/teacher/lessons/${lesson.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Could not delete.");
        return;
      }
      router.push("/teacher/lessons");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeQuestion(questionId: string) {
    if (!window.confirm("Remove this question?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/teacher/lessons/${lesson.id}/questions/${questionId}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Could not remove question.");
        return;
      }
      setLesson((L) => ({
        ...L,
        questions: L.questions.filter((q) => q.id !== questionId),
      }));
      if (editingId === questionId) setEditingId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6">
        <p className="text-sm text-muted">
          Section: <span className="text-[var(--text)]">{lesson.groupName}</span> ·{" "}
          {lesson.gradeLevel}
          {lesson.published ? (
            <span className="ml-2 rounded-full bg-[var(--accent-2)]/20 px-2 py-0.5 text-xs font-semibold text-[var(--accent-2)]">
              Live · {audienceLabel(lesson.audienceMode, lesson.assignedStudentIds.length)}
            </span>
          ) : (
            <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
              Draft — edit questions, then assign below
            </span>
          )}
        </p>
        <p className="mt-3 max-h-32 overflow-y-auto text-xs text-muted">{lesson.rundown}</p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6">
        <h2 className="text-lg font-semibold">Who can access this lesson?</h2>
        <p className="mt-1 text-sm text-muted">
          Choose the whole section or pick individual students. You can change this after
          publishing.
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
                Every student enrolled in {lesson.groupName} can see this lesson.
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

        <button
          type="button"
          className={`${btnPrimary} mt-4`}
          disabled={busy || lesson.questions.length === 0}
          onClick={() => void saveAudience()}
        >
          {busy
            ? "Saving…"
            : lesson.published
              ? "Update who can access"
              : audienceMode === "section"
                ? "Publish to entire section"
                : `Assign to ${selectedStudentIds.length || "…"} student(s)`}
        </button>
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

      <ol className="flex list-decimal flex-col gap-8 pl-5">
        {lesson.questions.map((q) => (
          <li key={q.id} className="pl-1">
            {editingId === q.id && !questionsLocked ? (
              <QuestionEditor
                question={q}
                lessonId={lesson.id}
                onCancel={() => setEditingId(null)}
                onSaved={(updated) => {
                  setLesson((L) => ({
                    ...L,
                    questions: L.questions.map((x) =>
                      x.id === updated.id ? updated : x,
                    ),
                  }));
                  setEditingId(null);
                  setMessage("Question saved.");
                  setError(null);
                }}
                onError={setError}
              />
            ) : (
              <QuestionView
                question={q}
                readOnly={questionsLocked}
                onEdit={() => setEditingId(q.id)}
                onDelete={() => removeQuestion(q.id)}
                busy={busy}
              />
            )}
          </li>
        ))}
      </ol>

      {lesson.questions.length === 0 && (
        <p className="text-sm text-muted">
          No questions left.{" "}
          <Link href="/teacher/lessons" className="text-[var(--accent)] underline">
            Generate a new lesson
          </Link>
          .
        </p>
      )}

      <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-6">
        {!questionsLocked && (
          <button
            type="button"
            className={btnSecondary}
            disabled={busy}
            onClick={discard}
          >
            Discard lesson
          </button>
        )}
        <Link href="/teacher/lessons" className={`${btnSecondary} inline-flex`}>
          Back to generator
        </Link>
      </div>
    </div>
  );
}

function QuestionView({
  question: q,
  readOnly,
  onEdit,
  onDelete,
  busy,
}: {
  question: ReviewQuestion;
  readOnly: boolean;
  onEdit: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const labels = ["A", "B", "C", "D"] as const;
  return (
    <>
      <p className="font-medium text-[var(--text)]">{q.prompt}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {q.choices.map((c, i) => (
          <li
            key={i}
            className={
              i === q.correctIndex
                ? "rounded-lg border border-[var(--accent-2)]/50 bg-[var(--accent-2)]/10 px-3 py-2 text-sm"
                : "rounded-lg border border-[var(--border)]/60 px-3 py-2 text-sm text-muted"
            }
          >
            <span className="font-mono text-xs text-[var(--accent-2)]">{labels[i]}.</span>{" "}
            {c}
            {i === q.correctIndex ? (
              <span className="ml-2 text-xs font-semibold text-[var(--accent-2)]">
                (correct)
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className={btnSecondary}
            disabled={busy}
            onClick={onEdit}
          >
            Edit
          </button>
          <button
            type="button"
            className="rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-300 disabled:opacity-50"
            disabled={busy}
            onClick={onDelete}
          >
            Remove
          </button>
        </div>
      )}
    </>
  );
}

function QuestionEditor({
  question: q,
  lessonId,
  onCancel,
  onSaved,
  onError,
}: {
  question: ReviewQuestion;
  lessonId: string;
  onCancel: () => void;
  onSaved: (q: ReviewQuestion) => void;
  onError: (msg: string) => void;
}) {
  const [prompt, setPrompt] = useState(q.prompt);
  const [choices, setChoices] = useState<[string, string, string, string]>([
    ...q.choices,
  ]);
  const [correctIndex, setCorrectIndex] = useState(q.correctIndex);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    onError("");
    try {
      const res = await fetch(
        `/api/teacher/lessons/${lessonId}/questions/${q.id}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, choices, correctIndex }),
        },
      );
      const data = (await res.json()) as {
        error?: string;
        question?: {
          id: string;
          prompt: string;
          choices: string[];
          correctIndex: number;
        };
      };
      if (!res.ok || !data.question) {
        onError(data.error ?? "Could not save.");
        return;
      }
      onSaved({
        id: data.question.id,
        orderIndex: q.orderIndex,
        prompt: data.question.prompt,
        choices: data.question.choices as [string, string, string, string],
        correctIndex: data.question.correctIndex,
      });
    } catch {
      onError("Network error.");
    } finally {
      setSaving(false);
    }
  }

  const labels = ["A", "B", "C", "D"] as const;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--surface)]/60 p-4">
      <label className="text-sm font-medium">
        Question
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          className={`${inputClass} mt-1`}
        />
      </label>
      {labels.map((label, i) => (
        <label key={i} className="flex flex-col gap-1 text-sm">
          <span className="flex items-center gap-2">
            <input
              type="radio"
              name={`correct-${q.id}`}
              checked={correctIndex === i}
              onChange={() => setCorrectIndex(i)}
            />
            Choice {label} (correct answer)
          </span>
          <input
            value={choices[i]}
            onChange={(e) => {
              const next = [...choices] as [string, string, string, string];
              next[i] = e.target.value;
              setChoices(next);
            }}
            className={inputClass}
          />
        </label>
      ))}
      <div className="flex gap-2">
        <button type="button" className={btnPrimary} disabled={saving} onClick={save}>
          {saving ? "Saving…" : "Save question"}
        </button>
        <button type="button" className={btnSecondary} disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
