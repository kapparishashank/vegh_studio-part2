"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/utils/supabase/server";

export type ProfileInput = {
  full_name: string;
  phone: string;
  city: string;
  address: string;
  pincode: string;
  payment_method: string;
};

export type ProfileResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateProfile(
  input: ProfileInput,
): Promise<ProfileResult> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { ok: false, error: "You must be signed in." };

  const payload = {
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    pincode: input.pincode.trim(),
    payment_method: input.payment_method,
  };

  if (!payload.full_name) return { ok: false, error: "Your name is required." };

  // The signup trigger creates the customer row, so an update is the normal
  // path (RLS: customers update only their own row). Fall back to insert for
  // the edge case where no row exists yet.
  const { data: rows, error } = await supabase
    .from("customers")
    .update(payload)
    .eq("id", user.id)
    .select();

  if (error) return { ok: false, error: error.message };

  if (!rows || rows.length === 0) {
    const { error: insertError } = await supabase
      .from("customers")
      .insert({ id: user.id, ...payload });
    if (insertError) return { ok: false, error: insertError.message };
  }

  revalidatePath("/account");
  revalidatePath("/my-orders");
  return { ok: true };
}
