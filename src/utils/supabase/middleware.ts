import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import type { Database } from "@/types/database";

// Refreshes the Supabase session cookies on every request that passes through
// middleware.ts. The `response` passed in is mutated in place (auth cookies are
// written onto it), so the caller MUST return that same response object for the
// refreshed cookies to reach the browser.
export function createSupabaseMiddlewareClient(
  request: NextRequest,
  response: NextResponse,
) {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.delete(name);
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );
}
