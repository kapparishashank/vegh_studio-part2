"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/utils/supabase/client";
import { resolveStorageUrl } from "@/lib/status";

type ProductOption = {
  id: string;
  name: string;
  category: string;
  image_urls: string[];
  base_price_inr: number;
  stock: number;
  sizes: string[];
};

type Props = {
  user: { id: string; email: string } | null;
  products: ProductOption[];
  preselectedProduct: ProductOption | null;
};

const TECHNIQUES = [
  { id: "hand-painting", label: "Hand-painting", desc: "Artistic brushwork directly on fabric" },
  { id: "embroidery", label: "Embroidery", desc: "Intricate needlework & motif design" },
  { id: "print", label: "Custom Print", desc: "Block printing, screen printing, or custom motifs" },
  { id: "thread_work", label: "Thread Work", desc: "Traditional zardozi, kantha, or decorative stitching" },
  { id: "other", label: "Other / Combination", desc: "Mixed media or bespoke request" },
];

export function CustomizeForm({ user, products, preselectedProduct }: Props) {
  const router = Router();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  const [garmentSource, setGarmentSource] = useState<"from_shop" | "ship_in">(
    preselectedProduct ? "from_shop" : "ship_in"
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(
    preselectedProduct?.id ?? (products[0]?.id || "")
  );
  const [technique, setTechnique] = useState<string>("hand-painting");
  const [color, setColor] = useState<string>("");
  const [size, setSize] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const [uploading, setUploading] = useState(false);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeProduct = products.find((p) => p.id === selectedProductId) ?? null;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (!user) {
      setError("Please sign in before uploading reference images.");
      return;
    }

    setUploading(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const newUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${user.id}/${Date.now()}-${i}.${ext}`;
        const { data, error: uploadErr } = await supabase.storage
          .from("reference-images")
          .upload(path, file);

        if (uploadErr) {
          throw uploadErr;
        }
        newUrls.push(data.path);
      }
      setUploadedUrls((prev) => [...prev, ...newUrls]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(`Image upload error: ${msg}`);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!user) {
      router.push(`/login?redirect=/customize`);
      return;
    }

    if (!description.trim()) {
      setError("Please provide a brief description of what you'd like customized.");
      return;
    }

    setSubmitting(true);
    const supabase = createSupabaseBrowserClient();

    try {
      const payload = {
        customer_id: user.id,
        product_id: garmentSource === "from_shop" ? selectedProductId : null,
        garment_description: description.trim(),
        technique,
        color: color.trim(),
        size: size.trim(),
        customization_type: technique,
        quote_requested: true,
        notes: notes.trim(),
        image_urls: uploadedUrls,
      };

      const { error: insertErr } = await supabase.from("order_requests").insert(payload);

      if (insertErr) {
        throw insertErr;
      }

      router.push("/my-orders?request_submitted=1");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit request";
      setError(msg);
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div className="rounded-lg border border-sand bg-white/70 p-6 text-center text-sm text-ink">
        <p className="font-medium text-terracotta-deep">Sign in required</p>
        <p className="mt-1 text-mist">
          Please sign in to submit custom garment and quote requests.
        </p>
        <div className="mt-4">
          <Link
            href="/login?redirect=/customize"
            className="inline-block rounded-md bg-indigo px-5 py-2 text-sm font-medium text-white hover:bg-indigo-deep"
          >
            Sign in to continue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-md border border-terracotta/40 bg-terracotta/10 p-3 text-sm text-terracotta-deep">
          {error}
        </div>
      )}

      {/* Garment Source Selection */}
      <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
        <label className="block text-xs font-medium uppercase tracking-wide text-mist">
          1. Which garment are we customizing?
        </label>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setGarmentSource("from_shop")}
            className={[
              "flex flex-col items-start rounded-md border p-4 text-left transition",
              garmentSource === "from_shop"
                ? "border-indigo bg-indigo/5 ring-2 ring-indigo/30"
                : "border-sand bg-white hover:border-mist",
            ].join(" ")}
          >
            <span className="font-medium text-ink">A Vegh Studio product</span>
            <span className="mt-1 text-xs text-mist">
              Choose a piece from our catalog as your canvas
            </span>
          </button>

          <button
            type="button"
            onClick={() => setGarmentSource("ship_in")}
            className={[
              "flex flex-col items-start rounded-md border p-4 text-left transition",
              garmentSource === "ship_in"
                ? "border-indigo bg-indigo/5 ring-2 ring-indigo/30"
                : "border-sand bg-white hover:border-mist",
            ].join(" ")}
          >
            <span className="font-medium text-ink">Ship in my own garment</span>
            <span className="mt-1 text-xs text-mist">
              Send your jacket, saree, or denim to our studio
            </span>
          </button>
        </div>

        {/* Product selector when from_shop */}
        {garmentSource === "from_shop" && (
          <div className="mt-4">
            <label className="block text-xs font-medium text-ink">Select product</label>
            {products.length === 0 ? (
              <p className="mt-1 text-xs text-mist">No shop items available currently.</p>
            ) : (
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category}) — ₹{p.base_price_inr}
                  </option>
                ))}
              </select>
            )}

            {activeProduct && (
              <div className="mt-3 flex items-center gap-3 rounded-md border border-sand/60 bg-cream/50 p-2.5">
                {activeProduct.image_urls?.[0] ? (
                  <img
                    src={resolveStorageUrl(activeProduct.image_urls[0], supabaseUrl)}
                    alt={activeProduct.name}
                    className="h-12 w-12 rounded object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded bg-cream-deep text-[10px] text-mist">
                    No img
                  </div>
                )}
                <div className="text-xs">
                  <p className="font-medium text-ink">{activeProduct.name}</p>
                  <p className="text-mist">
                    Base price ₹{activeProduct.base_price_inr} · Category: {activeProduct.category}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Technique selection */}
      <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
        <label className="block text-xs font-medium uppercase tracking-wide text-mist">
          2. Choose a technique
        </label>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {TECHNIQUES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTechnique(t.id)}
              className={[
                "flex flex-col items-start rounded-md border p-3 text-left transition",
                technique === t.id
                  ? "border-terracotta bg-terracotta/5 ring-2 ring-terracotta/20"
                  : "border-sand bg-white hover:border-mist",
              ].join(" ")}
            >
              <span className="text-sm font-medium text-ink">{t.label}</span>
              <span className="mt-0.5 text-xs text-mist">{t.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Details: color, size, description */}
      <div className="rounded-lg border border-sand bg-white/70 p-4 space-y-4 sm:p-5">
        <label className="block text-xs font-medium uppercase tracking-wide text-mist">
          3. Garment details & requirements
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-ink">Preferred color / shade</label>
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="e.g. Off-white, Indigo, Emerald green"
              className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink">Size</label>
            <input
              type="text"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder="e.g. M, L, or custom measurements"
              className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink">
            Garment & design description <span className="text-terracotta">*</span>
          </label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your design vision: motifs, placement (back, cuffs, collar), style reference, or any special requests..."
            className="mt-1 block w-full rounded-md border border-sand bg-white p-3 text-sm text-ink focus:border-indigo focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-ink">Additional notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Needed before Oct 24th for a wedding"
            className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
          />
        </div>
      </div>

      {/* Reference image uploads */}
      <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
        <label className="block text-xs font-medium uppercase tracking-wide text-mist">
          4. Reference images (optional)
        </label>
        <p className="mt-1 text-xs text-mist">
          Upload sketches, moodboards, or photos of similar work.
        </p>

        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileUpload}
          disabled={uploading}
          className="mt-3 block w-full text-xs text-mist file:mr-3 file:rounded-md file:border-0 file:bg-sand/70 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:bg-sand"
        />

        {uploading && <p className="mt-2 text-xs text-sage">Uploading images...</p>}

        {uploadedUrls.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {uploadedUrls.map((url, i) => (
              <div key={`${url}-${i}`} className="relative group">
                <img
                  src={resolveStorageUrl(url, supabaseUrl)}
                  alt={`Reference ${i + 1}`}
                  className="h-16 w-16 rounded-md border border-sand object-cover"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Submit CTA */}
      <div className="flex flex-col items-end gap-2">
        <button
          type="submit"
          disabled={submitting || uploading}
          className="w-full rounded-md bg-indigo px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-indigo-deep disabled:opacity-50 sm:w-auto"
        >
          {submitting ? "Submitting request..." : "Request a quote"}
        </button>
        <p className="text-xs text-mist">
          We&apos;ll review your request and send a price quote + turnaround timeline on your account.
        </p>
      </div>
    </form>
  );
}

function Router() {
  return useRouter();
}
