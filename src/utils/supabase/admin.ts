import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/utils/supabase/server";

/**
 * Gate for admin pages. Throws a redirect to login if signed out; renders
 * nothing (returns null) — see the caller — for non-admins. Returns the
 * server client and the customer row once the caller is an admin.
 */
export async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/admin");

  const { data: profile } = await supabase
    .from("customers")
    .select("role, full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile };
}
