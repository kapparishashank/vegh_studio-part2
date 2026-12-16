import Link from "next/link";
import { requireAdmin } from "@/utils/supabase/admin";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";

const TABS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/requests", label: "Requests" },
  { href: "/admin/products", label: "Products" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!supabaseConfigured()) {
    return <SupabaseNotConfigured />;
  }

  const { user, profile } = await requireAdmin();

  const isAdmin = profile?.role === "admin";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-indigo">Admin</h1>
          <p className="mt-1 text-sm text-mist">
            {isAdmin
              ? `Signed in as ${profile?.full_name || user.email || user.phone || "team member"}`
              : user
                ? "You are signed in, but this area is team-only."
                : "Sign in with a team account to continue."}
          </p>
        </div>
        {isAdmin && (
          <nav className="flex flex-wrap gap-1 rounded-lg border border-sand bg-cream-deep p-1">
            {TABS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-mist transition-colors hover:bg-sand/50 hover:text-ink"
              >
                {t.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {isAdmin ? (
        <div className="mt-6">{children}</div>
      ) : (
        <div className="mt-6 rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
          <p className="font-medium">Team access required.</p>
          <p className="mt-1 text-mist">
            {user
              ? "Your account does not have the admin role. Ask the team to update your role in the customers table."
              : "Please sign in — the admin area is only for team members."}
          </p>
          <div className="mt-3 flex gap-4">
            {user ? (
              <Link href="/account" className="font-medium text-indigo underline">
                Back to your details
              </Link>
            ) : (
              <Link href="/login?redirect=/admin" className="font-medium text-indigo underline">
                Sign in
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
