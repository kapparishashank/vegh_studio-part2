"use server";

import { revalidatePath } from "next/cache";
import type { Database, ProductStyle } from "@/types/database";
import { requireAdmin } from "@/utils/supabase/admin";

type Result = { ok: boolean; message: string };
type ProductInsert = Database["public"]["Tables"]["products"]["Insert"];
type ProductUpdate = Database["public"]["Tables"]["products"]["Update"];
type CustomizationInsert = Database["public"]["Tables"]["customizations"]["Insert"];

function parseSizes(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Whole, non-negative value. Blank input yields null so the caller can apply a
// default (or reject, for required amounts); a non-blank input that isn't a
// whole non-negative number also yields null.
function wholeNumber(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = Math.round(Number(raw));
  return Number.isNaN(n) || n < 0 ? null : n;
}

function assertAdmin(profile: { role?: string } | null) {
  return profile?.role === "admin";
}

// Create (no id) or update (with id) a product. The client sends the FULL image
// list (kept + newly uploaded) so removals are handled too. Money stays whole
// rupees; RLS on the products table backs the role check up.
export async function saveProduct(formData: FormData): Promise<Result> {
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const sizesRaw = String(formData.get("sizes") ?? "").trim();
  const style = (String(formData.get("style") ?? "") || "") as ProductStyle;
  const care = String(formData.get("care_instructions") ?? "").trim();
  const isCustomizable = Boolean(formData.get("is_customizable"));
  const isActive = Boolean(formData.get("is_active"));
  const images = Array.from(formData.getAll("image"))
    .map((v) => String(v))
    .filter(Boolean);

  if (!name || !category) {
    return { ok: false, message: "Name and category are required." };
  }

  const price = wholeNumber(String(formData.get("base_price_inr") ?? ""));
  if (price === null) {
    return { ok: false, message: "Base price must be a whole rupee amount." };
  }
  const stock = wholeNumber(String(formData.get("stock") ?? "")) ?? 0;
  const turnaround = wholeNumber(String(formData.get("turnaround_days") ?? "")) ?? 0;

  const { supabase, profile } = await requireAdmin();
  if (!assertAdmin(profile)) {
    return { ok: false, message: "Team access is required to manage products." };
  }

  const payload: ProductUpdate = {
    name,
    category,
    base_price_inr: price,
    description,
    sizes: parseSizes(sizesRaw),
    style,
    stock,
    turnaround_days: turnaround,
    care_instructions: care,
    is_customizable: isCustomizable,
    is_active: isActive,
    image_urls: images,
  };

  if (id) {
    const { error } = await supabase.from("products").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
    revalidatePath("/admin/products");
    return { ok: true, message: "Product updated." };
  }

  const { error: insertErr } = await supabase
    .from("products")
    .insert(payload as ProductInsert);
  if (insertErr) return { ok: false, message: insertErr.message };
  revalidatePath("/admin/products");
  return { ok: true, message: "Product created." };
}

export async function deleteProduct(formData: FormData): Promise<Result> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, message: "Missing product id." };

  const { supabase, profile } = await requireAdmin();
  if (!assertAdmin(profile)) {
    return { ok: false, message: "Team access is required to manage products." };
  }

  // customizations cascade; order_items restrict, so a product still referenced
  // by an order will surface an error here instead of silently breaking the order.
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/products");
  return { ok: true, message: "Product deleted." };
}

// Add a customization add-on (hand-painting / print / embroidery / thread work).
export async function saveCustomization(formData: FormData): Promise<Result> {
  const productId = String(formData.get("product_id") ?? "");
  const type = String(formData.get("type") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const priceRaw = String(formData.get("price_inr") ?? "").trim();
  const turnaroundRaw = String(formData.get("turnaround_days") ?? "").trim();

  if (!productId || !type) {
    return { ok: false, message: "Pick the product and the technique." };
  }

  const price = wholeNumber(priceRaw);
  if (price === null) {
    return { ok: false, message: "Add-on price must be a whole rupee amount." };
  }
  const turnaround = wholeNumber(turnaroundRaw) ?? 0;

  const { supabase, profile } = await requireAdmin();
  if (!assertAdmin(profile)) {
    return { ok: false, message: "Team access is required to manage add-ons." };
  }

  const payload: CustomizationInsert = {
    product_id: productId,
    type,
    description,
    price_inr: price,
    turnaround_days: turnaround,
  };

  const { error } = await supabase.from("customizations").insert(payload);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/products");
  return { ok: true, message: "Add-on added." };
}

export async function deleteCustomization(formData: FormData): Promise<Result> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, message: "Missing add-on id." };

  const { supabase, profile } = await requireAdmin();
  if (!assertAdmin(profile)) {
    return { ok: false, message: "Team access is required to manage add-ons." };
  }

  const { error } = await supabase.from("customizations").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  revalidatePath("/admin/products");
  return { ok: true, message: "Add-on removed." };
}
