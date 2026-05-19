import { NextResponse } from "next/server";
import { buildRewardsApiPayload, purchaseReward } from "@/lib/student-rewards";
import { getSessionFromCookies } from "@/lib/session";

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { rewardId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { rewardId } = body;
  if (!rewardId || typeof rewardId !== "string") {
    return NextResponse.json({ error: "Missing rewardId." }, { status: 400 });
  }

  const result = await purchaseReward(session.sub, rewardId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ...buildRewardsApiPayload(result.loadout),
    message: "Unlocked!",
  });
}
