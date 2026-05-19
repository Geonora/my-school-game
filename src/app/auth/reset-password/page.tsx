import { Suspense } from "react";
import { ResetPasswordForm } from "./ResetPasswordForm";

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-16">
      <Suspense
        fallback={
          <div className="mx-auto h-64 w-full max-w-md animate-pulse rounded-2xl bg-[var(--surface)]/60" />
        }
      >
        <ResetPasswordForm />
      </Suspense>
      <p className="mx-auto mt-8 max-w-md text-center text-xs text-muted">
        Password hashes are stored in the server database only; plain-text passwords
        are never stored.
      </p>
    </main>
  );
}
