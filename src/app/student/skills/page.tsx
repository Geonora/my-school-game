import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { TOTAL_WAVES } from "@/lib/lesson-play-config";
import { getStudentSkillLoadout } from "@/lib/student-skills";
import { getSessionFromCookies } from "@/lib/session";
import { SkillTreesPanel } from "./SkillTreesPanel";

export default async function StudentSkillsPage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    redirect("/sign-in?role=student");
  }

  const loadout = await getStudentSkillLoadout(session.sub);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-10 px-6 py-12">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-8">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--accent-2)]">
            Student · Skill trees
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Tower skill trees</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Finish a full lesson (all {TOTAL_WAVES} waves) to earn{" "}
            <span className="font-semibold text-[var(--accent-2)]">1 skill point</span>. Spend
            points to unlock abilities on each helper&apos;s tree.
          </p>
        </div>
        <SignOutButton />
      </header>

      <SkillTreesPanel initialSkillPoints={loadout.skillPoints} />

      <footer className="border-t border-[var(--border)] pt-6 text-sm text-muted">
        <Link href="/student" className="font-medium text-[var(--accent-2)] hover:underline">
          ← Student dashboard
        </Link>
      </footer>
    </main>
  );
}
