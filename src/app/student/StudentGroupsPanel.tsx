"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export type StudentGroupRosterMember = {
  id: string;
  name: string;
  email: string;
  isYou: boolean;
};

export type StudentEnrollmentRow = {
  enrollmentId: string;
  joinedAt: string;
  group: {
    id: string;
    name: string;
    description: string | null;
    joinCode: string;
    faculty: { name: string; email: string };
    classmates: StudentGroupRosterMember[];
  };
};

export function StudentGroupsPanel({
  enrollments,
}: {
  enrollments: StudentEnrollmentRow[];
}) {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinInfo, setJoinInfo] = useState<string | null>(null);

  async function onJoin(e: FormEvent) {
    e.preventDefault();
    setJoinError(null);
    setJoinInfo(null);
    setJoinLoading(true);
    try {
      const res = await fetch("/api/student/groups/join", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode }),
      });
      const data = (await res.json()) as {
        error?: string;
        ok?: boolean;
        alreadyMember?: boolean;
      };
      if (!res.ok) {
        setJoinError(data.error ?? "Could not join the group.");
        return;
      }
      if (data.alreadyMember) {
        setJoinInfo("You are already enrolled in that section.");
      } else {
        setJoinInfo("You have joined the section.");
      }
      setJoinCode("");
      router.refresh();
    } catch {
      setJoinError("Network error. Check your connection and try again.");
    } finally {
      setJoinLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6 shadow-lg">
        <h2 className="text-lg font-semibold tracking-tight">Join a section</h2>
        <p className="mt-1 text-sm text-muted">
          Enter the join code your instructor provided. Codes are not case-sensitive,
          and spaces are ignored.
        </p>
        <form onSubmit={onJoin} className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
            <span className="font-medium">Join code</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="e.g. AB12CD34"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[var(--text)] outline-none transition focus:border-[var(--accent-2)]"
            />
          </label>
          <button
            type="submit"
            disabled={joinLoading}
            className="shrink-0 rounded-xl bg-[var(--accent-2)] px-5 py-2.5 text-sm font-semibold text-[#0b1020] transition hover:brightness-110 disabled:opacity-60"
          >
            {joinLoading ? "Joining…" : "Join section"}
          </button>
        </form>
        {joinError && (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {joinError}
          </p>
        )}
        {joinInfo && (
          <p className="mt-3 text-sm text-[var(--accent-2)]" role="status">
            {joinInfo}
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-tight">Your sections</h2>
        <p className="mt-1 text-sm text-muted">
          Faculty of record and classmates listed for each section you have joined.
        </p>

        {enrollments.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/40 px-4 py-8 text-center text-sm text-muted">
            You are not enrolled in any sections yet. Use a join code above.
          </p>
        ) : (
          <ul className="mt-6 flex flex-col gap-6">
            {enrollments.map((row) => (
              <li
                key={row.enrollmentId}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6 shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{row.group.name}</h3>
                    {row.group.description ? (
                      <p className="mt-2 text-sm text-muted">{row.group.description}</p>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted">
                    Joined{" "}
                    {new Date(row.joinedAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>

                <div className="mt-6 border-t border-[var(--border)] pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Faculty of record
                  </p>
                  <p className="mt-2 text-sm font-medium text-[var(--text)]">
                    {row.group.faculty.name}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{row.group.faculty.email}</p>
                </div>

                <div className="mt-6 border-t border-[var(--border)] pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Students in this section ({row.group.classmates.length})
                  </p>
                  <ul className="mt-3 flex flex-col gap-2">
                    {row.group.classmates.map((m) => (
                      <li
                        key={m.id}
                        className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-[var(--border)]/60 bg-[var(--bg)]/50 px-3 py-2 text-sm"
                      >
                        <span className="font-medium text-[var(--text)]">
                          {m.name}
                          {m.isYou ? (
                            <span className="ml-2 text-xs font-normal text-[var(--accent-2)]">
                              (you)
                            </span>
                          ) : null}
                        </span>
                        <span className="text-muted">{m.email}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="mt-4 text-xs text-muted">
                  Section code:{" "}
                  <span className="font-mono tracking-wider text-[var(--accent-2)]">
                    {row.group.joinCode}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
