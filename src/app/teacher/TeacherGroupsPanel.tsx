"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export type TeacherGroupRosterStudent = {
  id: string;
  name: string;
  email: string;
};

export type TeacherGroupFacultyMember = {
  id: string;
  name: string;
  email: string;
};

export type TeacherGroupRow = {
  id: string;
  name: string;
  description: string | null;
  joinCode: string;
  createdAt: string;
  isOwner: boolean;
  faculty: TeacherGroupFacultyMember;
  coFaculty: TeacherGroupFacultyMember[];
  students: TeacherGroupRosterStudent[];
};

function CopyJoinCode({ code }: { code: string }) {
  const [label, setLabel] = useState("Copy code");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setLabel("Copied");
      setTimeout(() => setLabel("Copy code"), 2000);
    } catch {
      setLabel("Copy failed");
      setTimeout(() => setLabel("Copy code"), 2000);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
    >
      {label}
    </button>
  );
}

function FacultyInviteSection({
  groupId,
  isOwner,
  coFaculty,
  currentUserId,
  onChanged,
}: {
  groupId: string;
  isOwner: boolean;
  coFaculty: TeacherGroupFacultyMember[];
  currentUserId: string;
  onChanged: () => void;
}) {
  const [email, setEmail] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function onInvite(e: FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setInviteLoading(true);
    try {
      const res = await fetch(`/api/teacher/groups/${encodeURIComponent(groupId)}/faculty`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setInviteError(data.error ?? "Could not invite faculty member.");
        return;
      }
      setEmail("");
      onChanged();
    } catch {
      setInviteError("Network error. Check your connection and try again.");
    } finally {
      setInviteLoading(false);
    }
  }

  async function removeCoFaculty(teacherId: string, label: string) {
    const isSelf = currentUserId === teacherId;
    const msg = isSelf
      ? "Leave this group as a co-assistant? You will lose access to its lessons and insights."
      : `Remove ${label} as co-assistant?`;
    if (!window.confirm(msg)) return;
    setRemovingId(teacherId);
    try {
      const res = await fetch(
        `/api/teacher/groups/${encodeURIComponent(groupId)}/faculty?teacherId=${encodeURIComponent(teacherId)}`,
        { method: "DELETE", credentials: "include" },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        window.alert(data.error ?? "Could not update co-assistants.");
        return;
      }
      onChanged();
    } catch {
      window.alert("Network error. Check your connection and try again.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        Co-assisting faculty ({coFaculty.length})
      </p>
      {coFaculty.length === 0 ? (
        <p className="mt-2 text-sm italic text-muted">
          No co-assistants yet. Invite another faculty member by email.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {coFaculty.map((f) => {
            const isSelf = currentUserId === f.id;
            const canRemove = isOwner || isSelf;
            return (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)]/60 bg-[var(--bg)]/50 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium text-[var(--text)]">{f.name}</span>
                  <span className="ml-2 text-muted">{f.email}</span>
                </span>
                {canRemove && (
                  <button
                    type="button"
                    disabled={removingId === f.id}
                    onClick={() => removeCoFaculty(f.id, f.name)}
                    className="text-xs font-semibold text-red-300 hover:underline disabled:opacity-50"
                  >
                    {removingId === f.id
                      ? "Removing…"
                      : isSelf
                        ? "Leave group"
                        : "Remove"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={onInvite} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="font-medium">Invite faculty by email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="colleague@school.edu"
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
          />
        </label>
        <button
          type="submit"
          disabled={inviteLoading}
          className="shrink-0 rounded-lg border border-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)]/10 disabled:opacity-60"
        >
          {inviteLoading ? "Inviting…" : "Send invite"}
        </button>
      </form>
      {inviteError && (
        <p className="mt-2 text-sm text-red-300" role="alert">
          {inviteError}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        They must already have a faculty account. Co-assistants can build lessons and view
        insights; only the faculty of record can edit or delete         the group.
      </p>
    </div>
  );
}

function GroupRoster({
  groupId,
  isOwner,
  faculty,
  coFaculty,
  students,
  currentUserId,
  onFacultyChanged,
}: {
  groupId: string;
  isOwner: boolean;
  faculty: TeacherGroupFacultyMember;
  coFaculty: TeacherGroupFacultyMember[];
  students: TeacherGroupRosterStudent[];
  currentUserId: string;
  onFacultyChanged: () => void;
}) {
  return (
    <div className="mt-6 space-y-6 border-t border-[var(--border)] pt-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Faculty of record
        </p>
        <p className="mt-2 text-sm font-medium text-[var(--text)]">{faculty.name}</p>
        <p className="mt-0.5 text-sm text-muted">{faculty.email}</p>
      </div>
      <FacultyInviteSection
        groupId={groupId}
        isOwner={isOwner}
        coFaculty={coFaculty}
        currentUserId={currentUserId}
        onChanged={onFacultyChanged}
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Students enrolled ({students.length})
        </p>
        {students.length === 0 ? (
          <p className="mt-3 text-sm italic text-muted">
            No students have joined this section yet.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {students.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-[var(--border)]/60 bg-[var(--bg)]/50 px-3 py-2 text-sm"
              >
                <span className="font-medium text-[var(--text)]">{s.name}</span>
                <span className="text-muted">{s.email}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function TeacherGroupsPanel({
  groups,
  currentUserId,
}: {
  groups: TeacherGroupRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const refreshFaculty = () => router.refresh();
  const [createError, setCreateError] = useState<string | null>(null);
  const [createLoading, setCreateLoading] = useState(false);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "");
    const description = String(fd.get("description") ?? "");
    setCreateLoading(true);
    try {
      const res = await fetch("/api/teacher/groups", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCreateError(data.error ?? "Could not create the group.");
        return;
      }
      e.currentTarget.reset();
      router.refresh();
    } catch {
      setCreateError("Network error. Check your connection and try again.");
    } finally {
      setCreateLoading(false);
    }
  }

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [pendingEdit, setPendingEdit] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  async function onUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEditError(null);
    const fd = new FormData(e.currentTarget);
    const groupId = String(fd.get("groupId") ?? "");
    const name = String(fd.get("name") ?? "");
    const description = String(fd.get("description") ?? "");
    setPendingEdit(true);
    try {
      const res = await fetch(`/api/teacher/groups/${encodeURIComponent(groupId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEditError(data.error ?? "Could not save changes.");
        return;
      }
      setEditingId(null);
      router.refresh();
    } catch {
      setEditError("Network error. Check your connection and try again.");
    } finally {
      setPendingEdit(false);
    }
  }

  async function onDelete(id: string) {
    if (
      !window.confirm(
        "Remove this instructional group? Students will no longer be able to use its join code.",
      )
    ) {
      return;
    }
    setPendingDeleteId(id);
    try {
      const res = await fetch(`/api/teacher/groups/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        window.alert(data.error ?? "Could not remove the group.");
        return;
      }
      if (editingId === id) setEditingId(null);
      router.refresh();
    } catch {
      window.alert("Network error. Check your connection and try again.");
    } finally {
      setPendingDeleteId(null);
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6 shadow-lg">
        <h2 className="text-lg font-semibold tracking-tight">
          Create instructional group
        </h2>
        <p className="mt-1 text-sm text-muted">
          Each group receives a unique join code. You will share this code with
          students when enrollment is enabled.
        </p>
        <form onSubmit={onCreate} className="mt-6 flex flex-col gap-4">
          {createError && (
            <p className="text-sm text-red-300" role="alert">
              {createError}
            </p>
          )}
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Group name</span>
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              placeholder="e.g. Period 3 Biology"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Description (optional)</span>
            <textarea
              name="description"
              rows={3}
              maxLength={500}
              placeholder="Brief purpose or meeting schedule"
              className="resize-y rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </label>
          <button
            type="submit"
            disabled={createLoading}
            className="w-fit rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#0b1020] transition hover:brightness-110 disabled:opacity-60"
          >
            {createLoading ? "Creating…" : "Create group"}
          </button>
        </form>
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-tight">Your groups</h2>
        <p className="mt-1 text-sm text-muted">
          Manage names, descriptions, and join codes. View faculty of record and
          enrolled students for each section.
        </p>

        {groups.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/40 px-4 py-8 text-center text-sm text-muted">
            No groups yet. Create one above to organize a class section.
          </p>
        ) : (
          <ul className="mt-6 flex flex-col gap-4">
            {groups.map((g) => (
              <li
                key={g.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-5 shadow-md"
              >
                {editingId === g.id ? (
                  <form onSubmit={onUpdate} className="flex flex-col gap-4">
                    <input type="hidden" name="groupId" value={g.id} />
                    {editError && (
                      <p className="text-sm text-red-300" role="alert">
                        {editError}
                      </p>
                    )}
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-medium">Group name</span>
                      <input
                        name="name"
                        required
                        minLength={2}
                        maxLength={80}
                        defaultValue={g.name}
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-medium">Description</span>
                      <textarea
                        name="description"
                        rows={3}
                        maxLength={500}
                        defaultValue={g.description ?? ""}
                        className="resize-y rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={pendingEdit}
                        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#0b1020] disabled:opacity-60"
                      >
                        {pendingEdit ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditError(null);
                        }}
                        className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-muted transition hover:bg-[var(--surface-2)]"
                      >
                        Cancel
                      </button>
                    </div>
                    <GroupRoster
                      groupId={g.id}
                      isOwner={g.isOwner}
                      faculty={g.faculty}
                      coFaculty={g.coFaculty}
                      students={g.students}
                      currentUserId={currentUserId}
                      onFacultyChanged={refreshFaculty}
                    />
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold">
                          {g.name}
                          {!g.isOwner && (
                            <span className="ml-2 rounded-md bg-[var(--accent)]/15 px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
                              Co-assisting
                            </span>
                          )}
                        </h3>
                        {g.description ? (
                          <p className="mt-2 text-sm text-muted">{g.description}</p>
                        ) : (
                          <p className="mt-2 text-sm italic text-muted">
                            No description
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {g.isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(g.id);
                                setEditError(null);
                              }}
                              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={pendingDeleteId === g.id}
                              onClick={() => onDelete(g.id)}
                              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:border-red-500/60 disabled:opacity-50"
                            >
                              {pendingDeleteId === g.id ? "Removing…" : "Remove"}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted">
                          Join code
                        </p>
                        <p className="mt-1 font-mono text-lg tracking-widest text-[var(--accent-2)]">
                          {g.joinCode}
                        </p>
                      </div>
                      <CopyJoinCode code={g.joinCode} />
                    </div>
                    <GroupRoster
                      groupId={g.id}
                      isOwner={g.isOwner}
                      faculty={g.faculty}
                      coFaculty={g.coFaculty}
                      students={g.students}
                      currentUserId={currentUserId}
                      onFacultyChanged={refreshFaculty}
                    />
                    <p className="mt-3 text-xs text-muted">
                      Created{" "}
                      {new Date(g.createdAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
