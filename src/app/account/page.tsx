import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import type { ProfileInput } from "./actions";

export const metadata = {
  title: "Your details — Vegh Studio",
};

function SupabaseNotConfigured() {
  return (
    <div className="rounded-lg border border-sand bg-white/60 p-4 text-sm text-ink">
      <p className="font-medium">Supabase is not connected yet.</p>
      <p className="mt-1 text-mist">
        Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{" "}
        to <code className="font-mono">.env.local</code>, then restart the dev
        server.
      </p>
    </div>
  );
}

export default async function AccountPage() {
  const hasKey =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  if (!hasKey) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <h1 className="font-serif text-3xl text-indigo">Your details</h1>
        <div className="mt-6">
          <SupabaseNotConfigured />
        </div>
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?redirect=/account");

  let profile: (ProfileInput & { role: string }) | null = null;
  try {
    const { data } = await supabase
      .from("customers")
      .select("full_name, phone, city, address, pincode, payment_method, role")
      .eq("id", user.id)
      .maybeSingle();
    profile = (data as ProfileInput & { role: string }) ?? null;
  } catch {
    profile = null;
  }

  const complete = Boolean(profile?.full_name);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl text-indigo">Your details</h1>
      <p className="mt-1 text-mist">
        {complete
          ? "Here is what we know. You can update any time before ordering."
          : "Tell us a bit about yourself so we can deliver your order. You can skip this and just browse."}
      </p>

      {profile?.role === "admin" && (
        <div className="mt-4 rounded-lg border border-indigo/20 bg-indigo/5 p-4 text-sm text-ink">
          You are an <strong>admin</strong>.{" "}
          <Link href="/admin" className="font-medium text-indigo underline">
            Go to the admin dashboard
          </Link>
          .
        </div>
      )}

      <div className="mt-6">
        <ProfileForm
          initial={{
            full_name: profile?.full_name,
            phone: profile?.phone,
            city: profile?.city,
            address: profile?.address,
            pincode: profile?.pincode,
            payment_method: profile?.payment_method || "razorpay",
          }}
        />
      </div>

      <div className="mt-8 flex flex-col gap-2 text-sm">
        <Link href="/my-orders" className="text-indigo hover:text-indigo-deep">
          My orders →
        </Link>
        <Link href="/customize" className="text-mist hover:text-ink">
          Customize a garment
        </Link>
      </div>
    </div>
  );
}
