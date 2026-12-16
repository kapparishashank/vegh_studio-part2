import Link from "next/link";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { LogoutButton } from "@/components/LogoutButton";

export async function SiteHeader() {
  let user: { id: string } | null = null;
  let profile: { role?: string; full_name?: string } | null = null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (url && key) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      user = authUser;
      if (user) {
        const { data } = await supabase
          .from("customers")
          .select("role, full_name")
          .eq("id", user.id)
          .maybeSingle();
        profile = data;
      }
    } catch {
      // Supabase unreachable or misconfigured — render anonymous header.
      user = null;
      profile = null;
    }
  }

  const isAdmin = profile?.role === "admin";

  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="font-serif text-xl text-indigo">
          Vegh <span className="text-terracotta">Studio</span>
        </Link>

        <nav className="hidden items-center gap-4 text-sm sm:flex">
          <Link href="/shop" className="text-ink hover:text-indigo">
            Shop
          </Link>
          <Link href="/customize" className="text-ink hover:text-indigo">
            Customize
          </Link>
          <Link href="/cart" className="text-ink hover:text-indigo">
            Cart
          </Link>
        </nav>

        <div className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              {isAdmin ? (
                <Link href="/admin" className="rounded-full bg-indigo px-3 py-1.5 text-cream">
                  Admin
                </Link>
              ) : (
                <Link href="/my-orders" className="text-indigo hover:text-indigo-deep">
                  My orders
                </Link>
              )}
              <span className="hidden text-mist sm:inline">Hi, {profile?.full_name?.split(" ")[0] ?? "there"}</span>
              <LogoutButton />
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-terracotta px-3 py-1.5 text-white transition-colors hover:bg-terracotta-deep"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
