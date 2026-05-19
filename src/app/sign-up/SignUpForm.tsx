"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";

type RoleChoice = "TEACHER" | "STUDENT";

function parseRole(param: string | null): RoleChoice | null {
  if (param === "teacher") return "TEACHER";
  if (param === "student") return "STUDENT";
  return null;
}

export function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = useMemo(
    () => parseRole(searchParams.get("role")),
    [searchParams],
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RoleChoice>(initialRole ?? "STUDENT");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = (await res.json()) as { error?: string; user?: { role: string } };
      if (!res.ok) {
        setError(data.error ?? "Could not create account");
        return;
      }
      const dest =
        data.user?.role === "TEACHER" ? "/teacher" : "/student";
      router.push(dest);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/90 p-8 shadow-xl backdrop-blur"
    >
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account registration</h1>
        <p className="mt-1 text-sm text-muted">
          Indicate whether you are registering as faculty or as a student. You
          may sign in later from the home page.
        </p>
      </div>

      {error && (
        <p
          className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-sm text-red-200"
          role="alert"
        >
          {error}
        </p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Account type</legend>
        <div className="flex gap-3">
          <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm has-[:checked]:border-[var(--accent)]">
            <input
              type="radio"
              name="role"
              value="TEACHER"
              checked={role === "TEACHER"}
              onChange={() => setRole("TEACHER")}
            />
            Faculty
          </label>
          <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm has-[:checked]:border-[var(--accent-2)]">
            <input
              type="radio"
              name="role"
              value="STUDENT"
              checked={role === "STUDENT"}
              onChange={() => setRole("STUDENT")}
            />
            Student
          </label>
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Full name</span>
        <input
          type="text"
          autoComplete="name"
          required
          minLength={2}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">School email</span>
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Password</span>
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
        />
        <span className="text-xs text-muted">At least 8 characters.</span>
      </label>

      <button
        type="submit"
        disabled={loading}
        className="rounded-xl bg-[var(--accent-2)] px-4 py-2.5 text-sm font-semibold text-[#0b1020] transition hover:brightness-110 disabled:opacity-60"
      >
        {loading ? "Submitting…" : "Submit registration"}
      </button>

      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link
          href={
            role === "TEACHER"
              ? "/sign-in?role=teacher"
              : "/sign-in?role=student"
          }
          className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
