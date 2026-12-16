import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { CustomizeForm } from "@/components/CustomizeForm";

export const metadata = {
  title: "Customize a garment — Vegh Studio",
  description: "Request custom hand-painting, embroidery, print, or thread work on a studio piece or your own garment.",
};

type SearchParams = Promise<{ product?: string }>;

export default async function CustomizePage({ searchParams }: { searchParams: SearchParams }) {
  if (!supabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="font-serif text-3xl text-indigo">Customize a garment</h1>
        <div className="mt-6">
          <SupabaseNotConfigured />
        </div>
      </div>
    );
  }

  const sp = await searchParams;
  const preselectedId = sp.product;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch active products so the user can select one as their base
  const { data: products } = await supabase
    .from("products")
    .select("id, name, category, image_urls, base_price_inr, stock, sizes")
    .eq("is_active", true)
    .order("name");

  const preselectedProduct = preselectedId
    ? (products ?? []).find((p) => p.id === preselectedId) ?? null
    : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6">
        <Link href="/shop" className="text-xs text-mist hover:text-indigo">
          ← Back to shop
        </Link>
        <h1 className="mt-2 font-serif text-3xl text-indigo sm:text-4xl">
          Customize a garment
        </h1>
        <p className="mt-2 text-sm text-mist">
          Bring your vision to life. Customize one of our studio pieces or ship in your own favorite
          garment for hand-painting, print, embroidery, or thread work.
        </p>
      </div>

      <CustomizeForm
        user={user ? { id: user.id, email: user.email ?? "" } : null}
        products={products ?? []}
        preselectedProduct={preselectedProduct}
      />
    </div>
  );
}
