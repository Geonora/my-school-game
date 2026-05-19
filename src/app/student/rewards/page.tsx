import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import {
  getOrCreateStudentRewardProfile,
  profileToLoadout,
} from "@/lib/student-rewards";
import { getSessionFromCookies } from "@/lib/session";
import { StudentRewardsPanel } from "./StudentRewardsPanel";

export default async function StudentRewardsPage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    redirect("/sign-in?role=student");
  }

  const profile = await getOrCreateStudentRewardProfile(session.sub);
  const loadout = profileToLoadout(profile);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-6">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-[var(--accent-2)]">
            Student rewards
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Unlock & equip</h1>
        </div>
        <SignOutButton />
      </header>

      <StudentRewardsPanel initialStudyPoints={loadout.studyPoints} />
    </main>
  );
}
