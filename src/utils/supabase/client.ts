import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

// Browser Supabase client for client components. Uses the publishable key and
// the auth cookies managed by the middleware.
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
