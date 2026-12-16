import Link from "next/link";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { formatINR, resolveStorageUrl } from "@/lib/status";
import type { Database, ProductStyle } from "@/types/database";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Shop — Vegh Studio",
};

type ProductRow = Database["public"]["Tables"]["products"]["Row"];

type Filter = {
  category?: string | string[];
  style?: string | string[];
  sort?: string | string[];
  q?: string | string[];
};

const CATEGORIES: ("all" | "men" | "women" | "kids")[] = [
  "all",
  "men",
  "women",
  "kids",
];

const STYLES: ("all" | ProductStyle)[] = ["all", "ethnic", "western"];

const SORTS: { value: string; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Filter>;
}) {
  if (!supabaseConfigured()) {
    return <SupabaseNotConfigured />;
  }

  const supabase = await createSupabaseServerClient();
  const sp = await searchParams;

  const category = String(sp.category ?? "all");
  const style = String(sp.style ?? "all");
  const sort = String(sp.sort ?? "newest");
  const q = String(sp.q ?? "").trim().toLowerCase();

  const query = supabase
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (category !== "all") query.eq("category", category);
  if (style !== "all") query.eq("style", style as import("@/types/database").ProductStyle);
  if (q) query.ilike("name", `%${q}%`);
  if (sort === "price_asc") query.order("base_price_inr", { ascending: true });
  if (sort === "price_desc") query.order("base_price_inr", { ascending: false });

  const { data, error } = await query;
  const products = (data ?? []) as ProductRow[];

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const filtersActive =
    category !== "all" || style !== "all" || q !== "" || sort !== "newest";

  // Build a /shop href that keeps the currently-active filters and swaps one
  // key. Used by the chips and the search form's hidden inputs.
  function filterHref(partial: Partial<Record<"category" | "style" | "sort", string>>) {
    const next = new URLSearchParams();
    const values: Record<string, string | undefined> = {
      category: partial.category ?? category,
      style: partial.style ?? style,
      sort: partial.sort ?? sort,
      q: q || undefined,
    };
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && value !== "all") next.set(key, value);
    }
    const s = next.toString();
    return s ? `/shop?${s}` : "/shop";
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl text-indigo">Shop</h1>
      <p className="mt-1 text-mist">
        Ready-made garments from the studio — buy as-is, or take one in for
        hand-painting, print, embroidery or thread work.
      </p>

      {/* Filter bar */}
      <div className="mt-6 space-y-3 rounded-lg border border-sand bg-white/60 p-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <Link
              key={c}
              href={c === "all" ? filterHref({ category: "all" }) : filterHref({ category: c })}
              className={[
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                c === "all" || category === c
                  ? "bg-indigo text-white"
                  : "border border-sand bg-white/70 text-mist hover:text-ink",
              ].join(" ")}
            >
              {c === "all" ? "All" : c}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-mist">Style</span>
          {STYLES.map((s) => (
            <Link
              key={s}
              href={s === "all" ? filterHref({ style: "all" }) : filterHref({ style: s })}
              className={[
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                s === "all" || style === s
                  ? "bg-sage text-white"
                  : "border border-sand bg-white/70 text-mist hover:text-ink",
              ].join(" ")}
            >
              {s === "all" ? "Any" : s}
            </Link>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <form action="/shop" method="get" className="flex-1">
            {category !== "all" && (
              <input type="hidden" name="category" value={category} />
            )}
            {style !== "all" && <input type="hidden" name="style" value={style} />}
            {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
            <input
              type="search"
              name="q"
              placeholder="Search by name — e.g. kurta, blouse, t-shirt"
              defaultValue={q}
              className="w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink placeholder:text-mist focus:border-indigo focus:outline-none"
            />
          </form>
          <form action="/shop" method="get">
            {category !== "all" && (
              <input type="hidden" name="category" value={category} />
            )}
            {style !== "all" && <input type="hidden" name="style" value={style} />}
            {q && <input type="hidden" name="q" value={q} />}
            <select
              name="sort"
              defaultValue={sort}
              className="rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <button type="submit" className="ml-2 rounded-md border border-sand px-3 py-2 text-sm bg-white/70 hover:bg-sand">
              Sort
            </button>
          </form>
        </div>
      </div>

      {error ? (
        <div className="mt-6 rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
          <p className="font-medium">Couldn&apos;t load the shop.</p>
          <p className="mt-1 text-mist">{error.message}</p>
        </div>
      ) : products.length === 0 ? (
        <p className="mt-6 rounded-lg border border-sand bg-white/60 p-6 text-center text-sm text-mist">
          {filtersActive
            ? "Nothing matches those filters. Try clearing a few."
            : "No ready-made products on the shelves just yet — check back soon."}
        </p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const out = p.stock <= 0;
            return (
              <li
                key={p.id}
                className="flex flex-col overflow-hidden rounded-lg border border-sand bg-white/70"
              >
                <Link
                  href={`/product/${p.id}`}
                  className="relative block aspect-[4/5] bg-cream-deep"
                >
                  {p.image_urls?.[0] ? (
                    <img
                      src={resolveStorageUrl(p.image_urls[0], supabaseUrl)}
                      alt={p.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-mist">
                      No image
                    </div>
                  )}
                  {out && (
                    <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-medium text-cream">
                      Out of stock
                    </span>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/product/${p.id}`}
                      className="font-medium text-ink hover:text-indigo"
                    >
                      {p.name}
                    </Link>
                    <span className="whitespace-nowrap text-sm font-medium text-indigo">
                      {formatINR(p.base_price_inr)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-mist">
                    {p.category}
                    {p.style ? ` · ${p.style}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-mist">
                    {out
                      ? "Out of stock — back soon"
                      : `Turnaround ${p.turnaround_days} day${
                          p.turnaround_days === 1 ? "" : "s"
                        }`}
                  </p>

                  <div className="mt-3 flex gap-2">
                    <Link
                      href={`/cart?add=${p.id}`}
                      className={
                        out
                          ? "flex-1 rounded-md bg-sand px-3 py-2 text-center text-sm text-mist"
                          : "flex-1 rounded-md bg-terracotta px-3 py-2 text-center text-sm font-medium text-white transition-colors hover:bg-terracotta-deep"
                      }
                    >
                      Buy now
                    </Link>
                    <Link
                      href={`/customize?product=${p.id}`}
                      className="flex-1 rounded-md border border-indigo px-3 py-2 text-center text-sm font-medium text-indigo transition-colors hover:bg-indigo hover:text-cream"
                    >
                      Customize
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
