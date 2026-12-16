"use client";

import { useActionState, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/utils/supabase/client";
import {
  deleteProduct,
  deleteCustomization,
  saveCustomization,
  saveProduct,
} from "@/app/admin/products/actions";
import { formatINR, resolveStorageUrl, shortId } from "@/lib/status";
import type { ProductStyle } from "@/types/database";

type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  base_price_inr: number;
  image_urls: string[];
  sizes: string[];
  is_customizable: boolean;
  is_active: boolean;
  style: ProductStyle;
  stock: number;
  care_instructions: string;
  turnaround_days: number;
};

type AddOn = {
  id: string;
  product_id: string;
  type: string;
  description: string;
  price_inr: number;
  is_active: boolean;
  turnaround_days: number;
};

type ActionResult = { ok: boolean; message: string };

const TECHNIQUES = ["hand-painting", "print", "embroidery", "thread_work", "other"];
const STYLES: (ProductStyle | "")[] = ["", "ethnic", "western"];

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024; // 5MB per file

const fieldClass =
  "w-full rounded-md border border-sand bg-white px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/40";

function ResultLine({ result }: { result: ActionResult }) {
  if (!result.message) return null;
  return (
    <p className={["mt-3 text-sm", result.ok ? "text-sage" : "text-terracotta-deep"].join(" ")}>
      {result.ok ? "✓ " : ""}
      {result.message}
    </p>
  );
}

export function ProductForm({
  product,
  supabaseUrl,
}: {
  product?: Product;
  supabaseUrl: string;
}) {
  const isEdit = Boolean(product);
  const supabase = useRef<ReturnType<typeof createSupabaseBrowserClient> | null>(null);
  if (!supabase.current) supabase.current = createSupabaseBrowserClient();

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [sizes, setSizes] = useState((product?.sizes ?? []).join(", "));
  const [style, setStyle] = useState<ProductStyle | "">(product?.style ?? "");
  const [basePrice, setBasePrice] = useState(
    product ? String(product.base_price_inr) : ""
  );
  const [stock, setStock] = useState(product ? String(product.stock) : "");
  const [turnaround, setTurnaround] = useState(
    product ? String(product.turnaround_days) : ""
  );
  const [care, setCare] = useState(product?.care_instructions ?? "");
  const [isCustomizable, setIsCustomizable] = useState(product?.is_customizable ?? false);
  const [isActive, setIsActive] = useState(product?.is_active ?? true);

  const [images, setImages] = useState<string[]>(product?.image_urls ?? []);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const [result, dispatch, isPending] = useActionState<ActionResult, FormData>(
    async (_: ActionResult | null, fd: FormData) => saveProduct(fd),
    { ok: true, message: "" }
  );

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    if (images.length + list.length > MAX_FILES) {
      setUploadMsg(`Up to ${MAX_FILES} images per product.`);
      return;
    }
    const tooBig = list.find((f) => f.size > MAX_BYTES);
    if (tooBig) {
      setUploadMsg(`"${tooBig.name}" is over 5MB. Please use a smaller file.`);
      return;
    }
    setUploading(true);
    setUploadMsg(null);
    const prefix = product ? `products/${product.id}/` : "products/new/";
    const added: string[] = [];
    for (const file of list) {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.current!.storage.from("products").upload(path, file);
      if (error) {
        setUploadMsg(`Couldn't upload an image: ${error.message}`);
        setUploading(false);
        if (added.length) setImages((prev) => [...prev, ...added]);
        return;
      }
      added.push(path);
    }
    setImages((prev) => [...prev, ...added]);
    setUploading(false);
  }

  const allImages = images;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    if (product) fd.append("id", product.id);
    fd.append("name", name);
    fd.append("category", category);
    fd.append("description", description);
    fd.append("sizes", sizes);
    fd.append("style", style);
    fd.append("base_price_inr", basePrice);
    fd.append("stock", stock);
    fd.append("turnaround_days", turnaround);
    fd.append("care_instructions", care);
    if (isCustomizable) fd.append("is_customizable", "on");
    if (isActive) fd.append("is_active", "on");
    for (const img of allImages) fd.append("image", img);
    dispatch(fd);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Name *</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={fieldClass}
            placeholder="Banarasi silk kurti"
            required
          />
        </label>
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Category *</span>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={fieldClass}
            placeholder="Kurtis"
            required
          />
        </label>
      </div>

      <label className="block text-xs">
        <span className="mb-1 block font-medium text-mist">Description</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className={fieldClass}
        />
      </label>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Base price (₹) *</span>
          <input
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
            inputMode="numeric"
            className={fieldClass}
            required
          />
        </label>
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Stock</span>
          <input
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            inputMode="numeric"
            className={fieldClass}
          />
        </label>
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Turnaround (days)</span>
          <input
            value={turnaround}
            onChange={(e) => setTurnaround(e.target.value)}
            inputMode="numeric"
            className={fieldClass}
          />
        </label>
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Style</span>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as ProductStyle | "")}
            className={fieldClass}
          >
            {STYLES.map((s) => (
              <option key={s || "any"} value={s}>
                {s ? s : "any"}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block text-xs">
        <span className="mb-1 block font-medium text-mist">Sizes (comma-separated)</span>
        <input
          value={sizes}
          onChange={(e) => setSizes(e.target.value)}
          className={fieldClass}
          placeholder="S, M, L, XL"
        />
      </label>

      <label className="block text-xs">
        <span className="mb-1 block font-medium text-mist">Care instructions</span>
        <textarea
          value={care}
          onChange={(e) => setCare(e.target.value)}
          rows={2}
          className={fieldClass}
        />
      </label>

      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={isCustomizable}
            onChange={(e) => setIsCustomizable(e.target.checked)}
            className="h-4 w-4 accent-terracotta"
          />
          <span className="text-ink">Customizable</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-terracotta"
          />
          <span className="text-ink">Active (shown in store)</span>
        </label>
      </div>

      {/* Images */}
      <div>
        <span className="mb-1 block text-xs font-medium text-mist">
          Images (up to {MAX_FILES}, 5MB each)
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={uploading || allImages.length >= MAX_FILES}
          onChange={(e) => handleFiles(e.target.files)}
          className="block text-xs text-mist file:mr-3 file:rounded-md file:border-0 file:bg-sage file:px-3 file:py-1.5 file:text-white hover:file:bg-sage/90"
        />
        {uploading && <p className="mt-1 text-xs text-mist">Uploading…</p>}
        {uploadMsg && <p className="mt-1 text-xs text-terracotta-deep">{uploadMsg}</p>}
        {allImages.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {allImages.map((img, i) => (
              <span key={img} className="relative">
                <img
                  src={resolveStorageUrl(img, supabaseUrl)}
                  alt="Product"
                  className="h-16 w-16 rounded-md border border-sand object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setImages((prev) => prev.filter((_, j) => j !== i))
                  }
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-terracotta text-xs text-white"
                  aria-label="Remove image"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending || uploading}
        className="rounded-md bg-terracotta px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-terracotta-deep disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Saving…" : isEdit ? "Save changes" : "Create product"}
      </button>
      <ResultLine result={result} />
    </form>
  );
}

function AddOnForm({ productId }: { productId: string }) {
  const [type, setType] = useState(TECHNIQUES[0]);
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [turnaround, setTurnaround] = useState("");

  const [result, dispatch, isPending] = useActionState<ActionResult, FormData>(
    async (_: ActionResult | null, fd: FormData) => {
      const res = await saveCustomization(fd);
      if (res.ok) {
        setDescription("");
        setPrice("");
        setTurnaround("");
      }
      return res;
    },
    { ok: true, message: "" }
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("product_id", productId);
    fd.append("type", type);
    fd.append("description", description);
    fd.append("price_inr", price);
    fd.append("turnaround_days", turnaround);
    dispatch(fd);
  }

  return (
    <form
      onSubmit={submit}
      className="mt-2 grid grid-cols-1 gap-2 rounded-md border border-sand bg-cream-deep/40 p-3 sm:grid-cols-2"
    >
      <label className="text-xs">
        <span className="mb-1 block font-medium text-mist">Technique</span>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={fieldClass}
        >
          {TECHNIQUES.map((t) => (
            <option key={t} value={t}>
              {t.replace("_", "-")}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-medium text-mist">Price (₹)</span>
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          inputMode="numeric"
          className={fieldClass}
          required
        />
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-medium text-mist">Description</span>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={fieldClass}
          placeholder="e.g. Single-side hand-painting"
        />
      </label>
      <label className="text-xs">
        <span className="mb-1 block font-medium text-mist">Turnaround (days)</span>
        <input
          value={turnaround}
          onChange={(e) => setTurnaround(e.target.value)}
          inputMode="numeric"
          className={fieldClass}
        />
      </label>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending || !price}
          className="rounded-md bg-sage px-3 py-1.5 text-sm font-medium text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Adding…" : "Add add-on"}
        </button>
        <ResultLine result={result} />
      </div>
    </form>
  );
}

function RemoveAddOn({ addOn }: { addOn: AddOn }) {
  const [result, dispatch, isPending] = useActionState<ActionResult, FormData>(
    async (_: ActionResult | null, fd: FormData) => deleteCustomization(fd),
    { ok: true, message: "" }
  );

  function remove() {
    const fd = new FormData();
    fd.append("id", addOn.id);
    dispatch(fd);
  }

  return (
    <>
      <button
        type="button"
        onClick={remove}
        disabled={isPending}
        className="text-xs text-terracotta-deep hover:underline disabled:opacity-50"
      >
        {isPending ? "Removing…" : "remove"}
      </button>
      {!isPending && result.message && (
        <span className={["text-xs", result.ok ? "text-sage" : "text-terracotta-deep"].join(" ")}>
          {result.message}
        </span>
      )}
    </>
  );
}

export function ProductCard({
  product,
  addOns,
  supabaseUrl,
}: {
  product: Product;
  addOns: AddOn[];
  supabaseUrl: string;
}) {
  const [editing, setEditing] = useState(false);
  const [showAddOnForm, setShowAddOnForm] = useState(false);

  const [delResult, delDispatch, delPending] = useActionState<ActionResult, FormData>(
    async (_: ActionResult | null, fd: FormData) => deleteProduct(fd),
    { ok: true, message: "" }
  );

  function removeProduct() {
    if (!confirm(`Delete "${product.name}"? This can't be undone.`)) return;
    const fd = new FormData();
    fd.append("id", product.id);
    delDispatch(fd);
  }

  return (
    <article className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {product.image_urls[0] && (
            <img
              src={resolveStorageUrl(product.image_urls[0], supabaseUrl)}
              alt={product.name}
              className="h-14 w-14 rounded-md border border-sand object-cover"
            />
          )}
          <div>
            <h3 className="font-serif text-lg text-ink">{product.name}</h3>
            <p className="text-xs text-mist">
              {product.category}
              {product.style ? ` · ${product.style}` : ""} · {formatINR(product.base_price_inr)}
              {product.sizes.length ? ` · ${product.sizes.join(", ")}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={[
              "rounded-full px-2 py-0.5 text-xs font-medium",
              product.is_active ? "bg-sage/15 text-ink" : "bg-sand/60 text-mist",
            ].join(" ")}
          >
            {product.is_active ? "Active" : "Hidden"}
          </span>
          {product.is_customizable && (
            <span className="rounded-full bg-terracotta/10 px-2 py-0.5 text-xs text-terracotta-deep">
              Customizable
            </span>
          )}
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded-md border border-sand bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-cream-deep"
          >
            {editing ? "Close" : "Edit"}
          </button>
          <button
            type="button"
            onClick={removeProduct}
            disabled={delPending}
            className="rounded-md border border-terracotta/30 px-2.5 py-1 text-xs font-medium text-terracotta-deep hover:bg-terracotta/10 disabled:opacity-50"
          >
            {delPending ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-mist">
        Stock: {product.stock} · Turnaround: {product.turnaround_days} days
      </p>
      {product.care_instructions && (
        <p className="mt-1 text-xs text-ink">{product.care_instructions}</p>
      )}
      {delResult.message && !delPending && (
        <p className={["mt-2 text-sm", delResult.ok ? "text-sage" : "text-terracotta-deep"].join(" ")}>
          {delResult.message}
        </p>
      )}

      {editing && (
        <div className="mt-4 border-t border-sand/60 pt-4">
          <ProductForm product={product} supabaseUrl={supabaseUrl} />
        </div>
      )}

      {/* Add-ons */}
      <div className="mt-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-medium uppercase tracking-wide text-mist">
            Customization add-ons ({addOns.length})
          </h4>
          <button
            type="button"
            onClick={() => setShowAddOnForm((v) => !v)}
            className="text-xs font-medium text-sage hover:underline"
          >
            {showAddOnForm ? "Hide form" : "Add add-on"}
          </button>
        </div>
        {addOns.length > 0 && (
          <ul className="mt-2 space-y-1">
            {addOns.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-md border border-sand/60 bg-cream-deep/30 px-2.5 py-1.5 text-sm"
              >
                <span className="text-ink">
                  {a.type.replace("_", "-")}
                  {a.description ? <span className="text-mist"> · {a.description}</span> : null}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-mist">{formatINR(a.price_inr)}</span>
                  <RemoveAddOn addOn={a} />
                </span>
              </li>
            ))}
          </ul>
        )}
        {showAddOnForm && <AddOnForm productId={product.id} />}
      </div>

      <p className="mt-3 text-[11px] text-mist">id {shortId(product.id)}</p>
    </article>
  );
}
