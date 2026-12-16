import Link from "next/link";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { CartView } from "@/components/CartView";

export const metadata = {
  title: "Shopping Cart — Vegh Studio",
};

type SearchParams = Promise<{ add?: string }>;

export default async function CartPage({ searchParams }: { searchParams: SearchParams }) {
  if (!supabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="font-serif text-3xl text-indigo">Your Cart</h1>
        <div className="mt-6">
          <SupabaseNotConfigured />
        </div>
      </div>
    );
  }

  const sp = await searchParams;
  const addProductId = sp.add ?? null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If user is logged in, fetch customer profile for address summary
  let customerProfile = null;
  if (user) {
    const { data: profile } = await supabase
      .from("customers")
      .select("full_name, phone, address, city, pincode")
      .eq("id", user.id)
      .maybeSingle();
    customerProfile = profile;
  }

  // If searchParam ?add=id, pre-fetch product details so client can append it immediately
  let initialAddProduct = null;
  if (addProductId) {
    const { data: prod } = await supabase
      .from("products")
      .select("id, name, base_price_inr, image_urls, stock, turnaround_days, sizes")
      .eq("id", addProductId)
      .eq("is_active", true)
      .maybeSingle();
    initialAddProduct = prod;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/shop" className="text-xs text-mist hover:text-indigo">
            ← Continue shopping
          </Link>
          <h1 className="mt-2 font-serif text-3xl text-indigo sm:text-4xl">Your Cart</h1>
        </div>
      </div>

      <CartView
        user={user ? { id: user.id, email: user.email ?? "" } : null}
        customerProfile={customerProfile}
        initialAddProduct={initialAddProduct}
      />
    </div>
  );
}
