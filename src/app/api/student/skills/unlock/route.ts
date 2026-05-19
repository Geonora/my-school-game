import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/session";
import { buildSkillsApiPayload, unlockSkillNode } from "@/lib/student-skills";

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { skillId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.skillId?.trim()) {
    return NextResponse.json({ error: "skillId is required." }, { status: 400 });
  }

  const result = await unlockSkillNode(session.sub, body.skillId.trim());
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ...buildSkillsApiPayload(result.loadout),
    message: "Skill unlocked!",
  });
}
