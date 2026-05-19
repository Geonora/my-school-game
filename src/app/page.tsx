import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-16 sm:px-10">
      <header className="mb-16 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--accent-2)]">
            Secure instructional access
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
            Strategic Learning Platform
          </h1>
          <p className="mt-3 max-w-xl text-lg text-muted">
            Faculty manage courses and enrollment. Students access assigned
            materials and assessments. This release provides authenticated access
            for faculty and students.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/sign-up"
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] shadow-sm transition hover:border-[var(--accent)] hover:bg-[var(--surface-2)]"
          >
            Register
          </Link>
        </div>
      </header>

      <section className="grid gap-6 md:grid-cols-2">
        <Link
          href="/sign-in?role=teacher"
          className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-8 shadow-lg backdrop-blur transition hover:border-[var(--accent)] hover:shadow-[0_0_0_1px_rgba(108,140,255,0.35)]"
        >
          <div className="flex items-center gap-4">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-sm font-semibold tracking-wide text-[var(--accent)]"
              aria-hidden
            >
              T
            </span>
            <div>
              <h2 className="text-xl font-semibold">Faculty sign in</h2>
              <p className="mt-1 text-sm text-muted">
                Manage courses, rosters, instructional content, and student
                progress.
              </p>
            </div>
          </div>
          <p className="mt-6 text-sm font-medium text-[var(--accent)] group-hover:underline">
            Open faculty sign-in
          </p>
        </Link>

        <Link
          href="/sign-in?role=student"
          className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-8 shadow-lg backdrop-blur transition hover:border-[var(--accent-2)] hover:shadow-[0_0_0_1px_rgba(79,209,197,0.35)]"
        >
          <div className="flex items-center gap-4">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-sm font-semibold tracking-wide text-[var(--accent-2)]"
              aria-hidden
            >
              S
            </span>
            <div>
              <h2 className="text-xl font-semibold">Student sign in</h2>
              <p className="mt-1 text-sm text-muted">
                Access enrolled courses, assignments, and structured learning
                activities.
              </p>
            </div>
          </div>
          <p className="mt-6 text-sm font-medium text-[var(--accent-2)] group-hover:underline">
            Open student sign-in
          </p>
        </Link>
      </section>

      <p className="mt-12 text-center text-sm text-muted">
        New to the platform?{" "}
        <Link href="/sign-up" className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline">
          Register for an account
        </Link>{" "}
        as faculty or as a student.
      </p>
    </main>
  );
}
