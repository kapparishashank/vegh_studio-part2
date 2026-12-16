import { requireAdmin } from "@/utils/supabase/admin";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { ProductCard, ProductForm } from "@/components/admin/ProductManager";
import type { Database } from "@/types/database";

type ProductRow = Database["public"]["Tables"]["products"]["Row"];

export const metadata = {
  title: "Admin — Products · Vegh Studio",
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

type AddOnRow = {
  id: string;
  product_id: string;
  type: string;
  description: string;
  price_inr: number;
  is_active: boolean;
  turnaround_days: number;
};

export default async function AdminProductsPage() {
  if (!supabaseConfigured()) {
    return <SupabaseNotConfigured />;
  }

  const { supabase, profile } = await requireAdmin();

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
        <p className="font-medium">Couldn&apos;t load products.</p>
        <p className="mt-1 text-mist">{error.message}</p>
      </div>
    );
  }

  const products = (data ?? []) as unknown as ProductRow[];

  // Add-ons fetched separately (typed client has no relations), grouped by product.
  const addOnsByProduct: Record<string, AddOnRow[]> = {};
  if (products.length > 0) {
    const ids = products.map((p) => p.id);
    const { data: addOnRows, error: addOnsError } = await supabase
      .from("customizations")
      .select("*")
      .in("product_id", ids);
    if (!addOnsError && addOnRows) {
      for (const addOn of addOnRows as unknown as AddOnRow[]) {
        (addOnsByProduct[addOn.product_id] ??= []).push(addOn);
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
        <h2 className="font-serif text-lg text-ink">New product</h2>
        <p className="mt-1 text-xs text-mist">
          Fill in the details and save. Customizable add-ons are attached to a
          product once it&apos;s created.
        </p>
        <div className="mt-4">
          <ProductForm supabaseUrl={supabaseUrl} />
        </div>
      </div>

      <div>
        <h2 className="font-serif text-lg text-ink">
          Products ({products.length})
        </h2>
        {products.length === 0 ? (
          <p className="mt-3 rounded-lg border border-sand bg-white/60 p-6 text-center text-sm text-mist">
            No products yet. Create one above.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                addOns={addOnsByProduct[product.id] ?? []}
                supabaseUrl={supabaseUrl}
              />
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-mist">
        Viewing as {profile?.full_name || "team member"} · {products.length} product
        {products.length === 1 ? "" : "s"} shown.
      </p>
    </div>
  );
}
