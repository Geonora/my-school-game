import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/jwt-session";

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const path = request.nextUrl.pathname;

  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("from", path);
    return NextResponse.redirect(url);
  }

  let session: Awaited<ReturnType<typeof verifySessionToken>> = null;
  try {
    session = await verifySessionToken(token);
  } catch {
    session = null;
  }

  if (!session) {
    const res = NextResponse.redirect(new URL("/sign-in", request.url));
    res.cookies.set(SESSION_COOKIE_NAME, "", { maxAge: 0, path: "/" });
    return res;
  }

  if (path.startsWith("/account")) {
    return NextResponse.next();
  }

  if (path.startsWith("/teacher") && session.role !== "TEACHER") {
    return NextResponse.redirect(new URL("/student", request.url));
  }
  if (path.startsWith("/student") && session.role !== "STUDENT") {
    return NextResponse.redirect(new URL("/teacher", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/teacher/:path*", "/student/:path*", "/account/:path*"],
};
