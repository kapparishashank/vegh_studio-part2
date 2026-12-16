import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { formatINR, resolveStorageUrl } from "@/lib/status";
import { ProductGallery } from "@/components/ProductGallery";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

type ProductRow = Database["public"]["Tables"]["products"]["Row"];

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!supabaseConfigured()) {
    return <SupabaseNotConfigured />;
  }

  const { id } = await params;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
          <p className="font-medium">Couldn&apos;t load this product.</p>
          <p className="mt-1 text-mist">{error.message}</p>
        </div>
      </div>
    );
  }

  if (!data) notFound();

  const p = data as ProductRow;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const images = p.image_urls.map((u) => resolveStorageUrl(u, supabaseUrl));
  const out = p.stock <= 0;
  const sizes = p.sizes ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link href="/shop" className="text-sm text-mist hover:text-ink">
        ← Back to shop
      </Link>

      <div className="mt-4 grid gap-8 sm:grid-cols-2">
        <div>
          <ProductGallery images={images} name={p.name} />
        </div>

        <div>
          <h1 className="font-serif text-3xl text-indigo">{p.name}</h1>
          <p className="mt-1 text-sm text-mist">
            {p.category}
            {p.style ? ` · ${p.style}` : ""}
          </p>
          <p className="mt-3 text-2xl font-medium text-ink">
            {formatINR(p.base_price_inr)}
          </p>

          <p className="mt-2 text-sm text-mist">
            {out ? (
              <span className="font-medium text-terracotta">
                Currently out of stock
              </span>
            ) : (
              <>
                In stock · turnaround{" "}
                <span className="text-ink">
                  {p.turnaround_days} day{p.turnaround_days === 1 ? "" : "s"}
                </span>
              </>
            )}
          </p>

          {p.description && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">
              {p.description}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2">
            <Link
              href={`/cart?add=${p.id}`}
              className={
                out
                  ? "rounded-md bg-sand px-4 py-3 text-center text-sm font-medium text-mist"
                  : "rounded-md bg-terracotta px-4 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-terracotta-deep"
              }
            >
              {out ? "Out of stock — add to customize instead" : "Add to cart"}
            </Link>
            <Link
              href={`/customize?product=${p.id}`}
              className="rounded-md border border-indigo px-4 py-3 text-center text-sm font-medium text-indigo transition-colors hover:bg-indigo hover:text-cream"
            >
              Customize this garment
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <section className="rounded-lg border border-sand bg-white/60 p-4">
          <h2 className="text-xs font-medium uppercase tracking-wide text-mist">
            Size guide
          </h2>
          {sizes.length === 0 ? (
            <p className="mt-2 text-sm text-mist">
              No size guide for this item — ask us on WhatsApp for fit help.
            </p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {sizes.map((s) => (
                <li
                  key={s}
                  className="rounded-full bg-cream-deep px-2.5 py-1 text-xs text-ink"
                >
                  {s}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-sand bg-white/60 p-4">
          <h2 className="text-xs font-medium uppercase tracking-wide text-mist">
            Care
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm text-ink">
            {p.care_instructions?.trim() ||
              "Gentle hand wash or dry clean. No bleach; iron on reverse."}
          </p>
        </section>
      </div>
    </div>
  );
}
