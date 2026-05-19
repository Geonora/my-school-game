import Link from "next/link";
import { Suspense } from "react";
import { SignUpForm } from "./SignUpForm";

export default function SignUpPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-6 py-16">
      <Link
        href="/"
        className="mb-10 text-sm font-medium text-[var(--accent)] hover:underline"
      >
        Return to application home
      </Link>
      <Suspense
        fallback={
          <div className="mx-auto h-72 w-full max-w-md animate-pulse rounded-2xl bg-[var(--surface)]/60" />
        }
      >
        <SignUpForm />
      </Suspense>
    </main>
  );
}
