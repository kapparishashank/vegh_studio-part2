import { type NextRequest, NextResponse } from "next/server";
import { createSupabaseMiddlewareClient } from "@/utils/supabase/middleware";

// Pages that require a signed-in customer. Admin-only checks happen
// server-side in server components/actions, not here.
const protectedPaths = ["/account", "/my-orders"];

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const supabase = createSupabaseMiddlewareClient(request, response);

  // Read (and refresh) the session. The client writes updated auth cookies onto
  // `response`, so we MUST return that same object — never a fresh one.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isProtected = protectedPaths.some((p) => pathname.startsWith(p));

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)).*)",
  ],
};
