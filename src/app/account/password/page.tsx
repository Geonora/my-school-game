import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/session";
import { AccountPasswordForm } from "./AccountPasswordForm";

export default async function AccountPasswordPage() {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/sign-in");
  }

  const workspaceHref = session.role === "TEACHER" ? "/teacher" : "/student";

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-12">
      <div>
        <Link
          href={workspaceHref}
          className="text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Return to workspace
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Account security</h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Passwords are never stored in plain text. Only a one-way hash is kept in
          the application database file configured by{" "}
          <code className="rounded bg-[var(--surface-2)] px-1 py-0.5 text-xs">
            DATABASE_URL
          </code>
          . Back up that database in production so credentials are not lost if the
          server disk is replaced.
        </p>
      </div>

      <AccountPasswordForm />
    </main>
  );
}
