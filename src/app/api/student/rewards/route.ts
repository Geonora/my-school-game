import { NextResponse } from "next/server";
import {
  buildRewardsApiPayload,
  getOrCreateStudentRewardProfile,
  profileToLoadout,
} from "@/lib/student-rewards";
import { getSessionFromCookies } from "@/lib/session";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await getOrCreateStudentRewardProfile(session.sub);
  const loadout = profileToLoadout(profile);
  return NextResponse.json(buildRewardsApiPayload(loadout));
}
