"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        emailSent?: boolean;
        notice?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Request could not be completed.");
        return;
      }
      if (data.notice) setNotice(data.notice);
      setDone(true);
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <Link
        href="/sign-in"
        className="mb-10 inline-block text-sm font-medium text-[var(--accent)] hover:underline"
      >
        Return to sign in
      </Link>

      {done ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/90 p-8 shadow-xl backdrop-blur">
          <h1 className="text-xl font-semibold tracking-tight">Request received</h1>
          {notice ? (
            <p className="mt-3 text-sm text-muted">{notice}</p>
          ) : (
            <p className="mt-3 text-sm text-muted">
              If an account exists for that email address, a message was sent with
              a link to choose a new password. The link expires in one hour.
            </p>
          )}
        </div>
      ) : (
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/90 p-8 shadow-xl backdrop-blur"
        >
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Forgot password</h1>
            <p className="mt-1 text-sm text-muted">
              Passwords are stored on the server as secure hashes in the application
              database. Enter your email to receive a one-time reset link when email
              delivery is configured for this deployment.
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-300" role="alert">
              {error}
            </p>
          )}

          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0b1020] transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </div>
  );
}
