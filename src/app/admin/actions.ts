"use server";

import { revalidatePath } from "next/cache";
import type { Database, OrderRequestStatus, OrderStatus } from "@/types/database";
import { requireAdmin } from "@/utils/supabase/admin";

type Result = { ok: boolean; message: string };
type OrdersUpdate = Database["public"]["Tables"]["orders"]["Update"];
type RequestsUpdate = Database["public"]["Tables"]["order_requests"]["Update"];

// Advance (or move to a terminal) an order's status, optionally logging a note
// and attaching stage photos whose storage paths were uploaded client-side.
// Only the team may do this; RLS on the orders table backs the check up.
export async function transitionOrder(formData: FormData): Promise<Result> {
  const orderId = String(formData.get("orderId") ?? "");
  const newStatus = String(formData.get("newStatus") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!orderId || !newStatus) {
    return { ok: false, message: "Missing order or target status." };
  }

  const { supabase, profile } = await requireAdmin();
  if (profile?.role !== "admin") {
    return { ok: false, message: "Team access is required to update orders." };
  }

  const { data: order, error } = await supabase
    .from("orders")
    .select("status, status_history, status_photos")
    .eq("id", orderId)
    .single();

  if (error || !order) {
    return { ok: false, message: "Couldn't load that order." };
  }

  const update: OrdersUpdate = {
    status: newStatus as OrderStatus,
    status_history: [
      ...(order.status_history ?? []),
      { status: newStatus, at: new Date().toISOString(), ...(note ? { note } : {}) },
    ],
  };

  const newPhotoPaths = Array.from(formData.getAll("photo"))
    .map((v) => String(v))
    .filter(Boolean);
  if (newPhotoPaths.length) {
    update.status_photos = [...(order.status_photos ?? []), ...newPhotoPaths];
  }

  const { error: updateErr } = await supabase
    .from("orders")
    .update(update)
    .eq("id", orderId);

  if (updateErr) {
    return { ok: false, message: updateErr.message };
  }

  revalidatePath("/admin/orders");
  return { ok: true, message: "Order updated." };
}

// Move a customization request to a new status, optionally sending the quote.
export async function updateRequest(
  formData: FormData
): Promise<Result> {
  const requestId = String(formData.get("requestId") ?? "");
  const newStatus = String(formData.get("newStatus") ?? "");
  const quotedPrice = formData.get("quotedPrice");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId || !newStatus) {
    return { ok: false, message: "Missing request or target status." };
  }

  const { supabase, profile } = await requireAdmin();
  if (profile?.role !== "admin") {
    return { ok: false, message: "Team access is required to update requests." };
  }

  const { data: req, error } = await supabase
    .from("order_requests")
    .select("status, quoted_price_inr, notes")
    .eq("id", requestId)
    .single();

  if (error || !req) {
    return { ok: false, message: "Couldn't load that request." };
  }

  const update: RequestsUpdate = { status: newStatus as OrderRequestStatus };
  if (quotedPrice !== null && quotedPrice !== "") {
    const n = Number(quotedPrice);
    if (Number.isNaN(n)) {
      return { ok: false, message: "Quote price must be a whole rupee amount." };
    }
    update.quoted_price_inr = Math.round(n);
  }
  if (note) {
    update.notes = req.notes ? `${req.notes}\n[${newStatus}] ${note}` : `[${newStatus}] ${note}`;
  }

  const { error: updateErr } = await supabase
    .from("order_requests")
    .update(update)
    .eq("id", requestId);

  if (updateErr) {
    return { ok: false, message: updateErr.message };
  }

  revalidatePath("/admin/requests");
  return { ok: true, message: "Request updated." };
}
