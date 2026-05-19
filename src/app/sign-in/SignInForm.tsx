"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";

type RoleHint = "teacher" | "student" | null;

function parseRole(param: string | null): RoleHint {
  if (param === "teacher") return "teacher";
  if (param === "student") return "student";
  return null;
}

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleHint = useMemo(
    () => parseRole(searchParams.get("role")),
    [searchParams],
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const expectedRole =
        roleHint === "teacher"
          ? "TEACHER"
          : roleHint === "student"
            ? "STUDENT"
            : undefined;

      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, expectedRole }),
      });
      let data: { error?: string; user?: { role: string } } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        setError(
          res.status >= 500
            ? "The server could not complete sign-in. If this continues, contact your administrator."
            : "Could not read the server response. Check your connection and try again.",
        );
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Could not sign in");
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
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted">
          {roleHint === "teacher" && "Faculty sign-in. Use your institutional email."}
          {roleHint === "student" && "Student sign-in. Use your institutional email."}
          {!roleHint &&
            "Select faculty or student sign-in from the application home page."}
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

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-[var(--text)]">Email</span>
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none ring-0 transition focus:border-[var(--accent)]"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-[var(--text)]">Password</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
        />
      </label>

      <button
        type="submit"
        disabled={loading}
        className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0b1020] transition hover:brightness-110 disabled:opacity-60"
      >
        {loading ? "Signing in…" : "Sign in"}
      </button>

      <p className="text-center text-sm text-muted">
        <Link
          href="/forgot-password"
          className="font-medium text-[var(--accent)] underline-offset-4 hover:underline"
        >
          Forgot password
        </Link>
        {" · "}
        Require an account?{" "}
        <Link
          href={roleHint ? `/sign-up?role=${roleHint}` : "/sign-up"}
          className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
        >
          Register
        </Link>
      </p>
    </form>
  );
}
