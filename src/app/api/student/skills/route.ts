import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/session";
import {
  buildSkillsApiPayload,
  getStudentSkillLoadout,
} from "@/lib/student-skills";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loadout = await getStudentSkillLoadout(session.sub);
  return NextResponse.json(buildSkillsApiPayload(loadout));
}
