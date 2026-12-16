import Link from "next/link";
import { requireAdmin } from "@/utils/supabase/admin";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { OrderControls } from "@/components/admin/OrderControls";
import {
  ORDER_STAGES,
  ORDER_STATUS_LABEL,
  formatINR,
  formatDate,
  shortId,
  resolveStorageUrl,
} from "@/lib/status";
import type { OrderStatus } from "@/types/database";

export const metadata = {
  title: "Admin — Orders · Vegh Studio",
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

const FILTERS: (OrderStatus | "all")[] = [
  "all",
  ...ORDER_STAGES,
  "pending_payment",
  "refund_requested",
  "cancelled",
];

type OrderRow = {
  id: string;
  status: OrderStatus;
  total_inr: number;
  deposit_amount_inr: number;
  balance_amount_inr: number;
  channel: string;
  garment_source: string;
  ship_in_tracking: string;
  status_photos: string[];
  customer_name: string | null;
  created_at: string;
};

type ItemRow = {
  order_id: string;
  id: string;
  size: string;
  quantity: number;
  unit_price_inr: number;
  product: { name: string } | null;
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  if (!supabaseConfigured()) {
    return <SupabaseNotConfigured />;
  }

  const { supabase, profile } = await requireAdmin();

  // Only admins reach here (the layout gates children on the role).
  const filter = String((await searchParams).status ?? "all");

  const q = supabase
    .from("orders")
    .select("id, status, total_inr, deposit_amount_inr, balance_amount_inr, channel, garment_source, ship_in_tracking, status_photos, customer:customers(full_name), created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (filter !== "all") {
    q.eq("status", filter as OrderStatus);
  }

  const { data, error } = await q;

  if (error) {
    return (
      <div className="rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
        <p className="font-medium">Couldn&apos;t load orders.</p>
        <p className="mt-1 text-mist">{error.message}</p>
      </div>
    );
  }

  const orders = (data ?? []) as unknown as OrderRow[];

  // Line items fetched separately (typed client has no relations), grouped by order.
  const itemsByOrder: Record<string, ItemRow[]> = {};
  if (orders.length > 0) {
    const ids = orders.map((o) => o.id);
    const { data: itemRows, error: itemsError } = await supabase
      .from("order_items")
      .select("order_id, id, size, quantity, unit_price_inr, product:products(name)")
      .in("order_id", ids);
    if (!itemsError && itemRows) {
      for (const item of itemRows as unknown as ItemRow[]) {
        (itemsByOrder[item.order_id] ??= []).push(item);
      }
    }
  }

  return (
    <div>
      {/* Status filter */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/admin/orders" : `/admin/orders?status=${f}`}
            className={[
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              filter === f
                ? "bg-indigo text-white"
                : "border border-sand bg-white/70 text-mist hover:text-ink",
            ].join(" ")}
          >
            {f === "all" ? "All" : ORDER_STATUS_LABEL[f]}
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <p className="mt-6 rounded-lg border border-sand bg-white/60 p-6 text-center text-sm text-mist">
          {filter === "all"
            ? "No orders yet."
            : `No orders in "${ORDER_STATUS_LABEL[filter as OrderStatus]}" right now.`}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const items = itemsByOrder[order.id] ?? [];
            return (
              <article
                key={order.id}
                className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-medium text-ink">
                      {shortId(order.id)}
                    </span>
                    <span className="rounded-full bg-sage/15 px-2 py-0.5 text-xs font-medium text-ink">
                      {ORDER_STATUS_LABEL[order.status]}
                    </span>
                    <span className="rounded-full bg-sand/60 px-2 py-0.5 text-xs text-mist">
                      {order.channel === "ready_made" ? "Ready-made" : "Own garment"}
                      {order.garment_source === "ship_in" ? " · ship-in" : ""}
                    </span>
                  </div>
                  <span className="text-xs text-mist">
                    {order.customer_name || "Unknown customer"} ·{" "}
                    {formatDate(order.created_at)}
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-sand/60 text-sm">
                  {items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 py-1.5">
                      <span className="text-ink">
                        {item.product?.name ?? "Item"}
                        {item.size ? <span className="text-mist"> · {item.size}</span> : null}
                        {item.quantity > 1 ? (
                          <span className="text-mist"> × {item.quantity}</span>
                        ) : null}
                      </span>
                      <span className="text-mist">{formatINR(item.unit_price_inr)}</span>
                    </li>
                  ))}
                </ul>

                <dl className="mt-2 grid grid-cols-3 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-mist">Total</dt>
                    <dd className="text-ink">{formatINR(order.total_inr)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-mist">Deposit</dt>
                    <dd className="text-ink">{formatINR(order.deposit_amount_inr)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-mist">Balance</dt>
                    <dd className="text-ink">{formatINR(order.balance_amount_inr)}</dd>
                  </div>
                  {order.ship_in_tracking && (
                    <div>
                      <dt className="text-xs text-mist">Ship-in tracking</dt>
                      <dd className="font-mono text-xs text-ink">{order.ship_in_tracking}</dd>
                    </div>
                  )}
                </dl>

                {(order.status_photos?.length ?? 0) > 0 && (
                  <div className="mt-3">
                    <h4 className="text-xs font-medium uppercase tracking-wide text-mist">
                      Stage photos
                    </h4>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {order.status_photos.map((p, i) => (
                        <img
                          key={`${p}-${i}`}
                          src={resolveStorageUrl(p, supabaseUrl)}
                          alt={`Stage photo ${i + 1}`}
                          className="h-20 w-20 rounded-md border border-sand object-cover"
                          loading="lazy"
                        />
                      ))}
                    </div>
                  </div>
                )}

                <OrderControls order={order} supabaseUrl={supabaseUrl} />
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-xs text-mist">
        Viewing as {profile?.full_name || "team member"} · {orders.length} order
        {orders.length === 1 ? "" : "s"} shown.
      </p>
    </div>
  );
}
