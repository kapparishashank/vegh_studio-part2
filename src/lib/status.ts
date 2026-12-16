import type { OrderRequestStatus, OrderStatus } from "@/types/database";

// Production pipeline stages, in order. Other statuses (pending_payment,
// paid, cancelled, refund_requested) sit outside this pipeline.
export const ORDER_STAGES: OrderStatus[] = [
  "received",
  "designing",
  "in_production",
  "quality_check",
  "shipped",
  "delivered",
];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Received",
  designing: "Designing",
  in_production: "In production",
  quality_check: "Quality check",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refund_requested: "Refund requested",
  pending_payment: "Awaiting payment",
  paid: "Paid",
};

export const ORDER_REQUEST_STATUS_LABEL: Record<OrderRequestStatus, string> = {
  open: "Open",
  awaiting_quote: "Awaiting quote",
  quoted: "Quoted",
  confirmed: "Confirmed",
  accepted: "Accepted",
  declined: "Declined",
  rejected: "Rejected",
  in_progress: "In progress",
  completed: "Completed",
};

// Bigint money columns can arrive as numbers or strings; always normalize.
export function formatINR(amount: number | string | null | undefined) {
  if (amount === null || amount === undefined || amount === "") return "—";
  const n = Number(amount);
  if (Number.isNaN(n)) return String(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatDate(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function shortId(id: string) {
  return id.slice(0, 8);
}

// status_photos / image_urls may hold absolute public URLs or
// bucket-relative paths; normalize the latter to the public storage URL.
export function resolveStorageUrl(pathOrUrl: string, supabaseUrl: string) {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  if (!supabaseUrl) return pathOrUrl;
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${pathOrUrl.replace(/^\/+/, "")}`;
}
