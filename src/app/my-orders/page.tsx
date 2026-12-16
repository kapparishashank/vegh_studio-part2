import Link from "next/link";
import { redirect } from "next/navigation";
import type { Database } from "@/types/database";
import { createSupabaseServerClient } from "@/utils/supabase/server";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { whatsappLink } from "@/lib/site";
import {
  ORDER_STAGES,
  ORDER_STATUS_LABEL,
  ORDER_REQUEST_STATUS_LABEL,
  formatINR,
  formatDate,
  formatDateTime,
  shortId,
  resolveStorageUrl,
} from "@/lib/status";

export const metadata = {
  title: "My orders — Vegh Studio",
};

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
type OrderRequestRow = Database["public"]["Tables"]["order_requests"]["Row"];
type OrderItemRow = {
  order_id: string;
  id: string;
  product_id: string;
  size: string;
  quantity: number;
  unit_price_inr: number;
  product: { name: string } | null;
};

function Pipeline({ status }: { status: OrderRow["status"] }) {
  const idx = ORDER_STAGES.indexOf(status);
  const inPipeline = idx >= 0;
  const activeIdx = inPipeline ? idx : -1;

  return (
    <ol className="flex flex-wrap items-center gap-y-3">
      {ORDER_STAGES.map((stage, i) => {
        const done = inPipeline && i < activeIdx;
        const current = i === activeIdx;
        return (
          <li key={stage} className="flex items-center gap-1.5">
            <span
              className={[
                "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium",
                done
                  ? "bg-sage text-white"
                  : current
                    ? "bg-terracotta text-white ring-2 ring-terracotta/30"
                    : "border border-sand bg-white text-mist",
              ].join(" ")}
            >
              {done ? "✓" : i + 1}
            </span>
            <span
              className={
                current ? "text-sm font-medium text-terracotta-deep" : "text-xs text-mist"
              }
            >
              {ORDER_STATUS_LABEL[stage]}
            </span>
            {i < ORDER_STAGES.length - 1 && (
              <span className="h-px w-3 bg-sand sm:w-5" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function PhotoStrip({ photos, supabaseUrl }: { photos: string[]; supabaseUrl: string }) {
  if (!photos.length) return null;
  return (
    <div>
      <h4 className="text-xs font-medium uppercase tracking-wide text-mist">Stage photos</h4>
      <div className="mt-2 flex flex-wrap gap-2">
        {photos.map((p, i) => (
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
  );
}

function OrderCard({
  order,
  items,
  supabaseUrl,
}: {
  order: OrderRow;
  items: OrderItemRow[];
  supabaseUrl: string;
}) {
  const history = (order.status_history ?? []).slice().reverse();
  const isTerminal = order.status === "cancelled" || order.status === "refund_requested";

  return (
    <article className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-medium text-ink">{shortId(order.id)}</span>
          <span
            className={[
              "rounded-full px-2 py-0.5 text-xs font-medium",
              isTerminal
                ? "bg-terracotta/10 text-terracotta-deep"
                : "bg-sage/15 text-ink",
            ].join(" ")}
          >
            {ORDER_STATUS_LABEL[order.status]}
          </span>
          <span className="rounded-full bg-sand/60 px-2 py-0.5 text-xs text-mist">
            {order.channel === "ready_made" ? "Ready-made" : "Own garment"}
            {order.channel === "own_garment" && order.garment_source === "ship_in"
              ? " · ship-in"
              : ""}
          </span>
        </div>
        <span className="text-xs text-mist">Placed {formatDate(order.created_at)}</span>
      </div>

      {order.status === "pending_payment" && (
        <p className="mt-3 rounded-md bg-terracotta/10 p-2 text-sm text-terracotta-deep">
          This order is awaiting payment. Pay or contact us on WhatsApp to confirm.
        </p>
      )}
      {isTerminal && (
        <p className="mt-3 rounded-md bg-terracotta/10 p-2 text-sm text-terracotta-deep">
          This order is {ORDER_STATUS_LABEL[order.status].toLowerCase()}. Message us on
          WhatsApp if you have questions.
        </p>
      )}

      <div className="mt-4">
        <Pipeline status={order.status} />
      </div>

      <ul className="mt-4 divide-y divide-sand/60 text-sm">
        {items.map((item) => (
          <li key={item.id} className="flex justify-between gap-3 py-1.5">
            <span className="text-ink">
              {item.product?.name ?? "Item"}
              {item.size ? <span className="text-mist"> · {item.size}</span> : null}
              {item.quantity > 1 ? <span className="text-mist"> × {item.quantity}</span> : null}
            </span>
            <span className="text-mist">{formatINR(item.unit_price_inr)}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-mist">Subtotal</dt>
          <dd className="text-ink">{formatINR(order.subtotal_inr)}</dd>
        </div>
        <div>
          <dt className="text-xs text-mist">Shipping</dt>
          <dd className="text-ink">{formatINR(order.shipping_inr)}</dd>
        </div>
        <div>
          <dt className="text-xs text-mist">Deposit</dt>
          <dd className="text-ink">{formatINR(order.deposit_amount_inr)}</dd>
        </div>
        <div>
          <dt className="text-xs text-mist">Balance</dt>
          <dd className="text-ink">{formatINR(order.balance_amount_inr)}</dd>
        </div>
      </dl>

      {order.ship_in_tracking && (
        <p className="mt-3 text-sm text-ink">
          <span className="text-mist">Ship-in tracking:</span>{" "}
          <span className="font-mono">{order.ship_in_tracking}</span>
        </p>
      )}

      <PhotoStrip photos={order.status_photos ?? []} supabaseUrl={supabaseUrl} />

      {history.length > 0 && (
        <div className="mt-4">
          <h4 className="text-xs font-medium uppercase tracking-wide text-mist">
            Updates
          </h4>
          <ul className="mt-2 space-y-1 text-sm">
            {history.map((entry, i) => (
              <li key={i} className="flex gap-2 text-ink">
                <span className="shrink-0 text-mist">{formatDateTime(entry.at)}</span>
                <span>
                  {ORDER_STATUS_LABEL[entry.status as OrderRow["status"]] ?? entry.status}
                  {entry.note ? ` — ${entry.note}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <a
        href={whatsappLink(
          `Hi! I have a question about my order ${shortId(order.id)} (status: ${ORDER_STATUS_LABEL[order.status]}).`
        )}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-block text-sm font-medium text-sage hover:underline"
      >
        Ask us about this order on WhatsApp
      </a>
    </article>
  );
}

export default async function MyOrdersPage() {
  if (!supabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="font-serif text-3xl text-indigo">My orders</h1>
        <div className="mt-6">
          <SupabaseNotConfigured />
        </div>
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/my-orders");

  const [ordersRes, requestsRes] = await Promise.all([
    supabase.from("orders").select("*").eq("customer_id", user.id).order("created_at", { ascending: false }),
    supabase
      .from("order_requests")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  let orders: OrderRow[] = ordersRes.data ?? [];
  if (ordersRes.error) {
    // RLS or transient failure: don't 500 the whole page, show what we know.
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="font-serif text-3xl text-indigo">My orders</h1>
        <div className="mt-6 rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
          <p className="font-medium">We couldn&apos;t load your orders right now.</p>
          <p className="mt-1 text-mist">{ordersRes.error.message}</p>
          <p className="mt-2">
            <Link href="/account" className="font-medium text-indigo underline">
              Go to your details
            </Link>{" "}
            or try again later.
          </p>
        </div>
      </div>
    );
  }

  // Fetch line items for each order (own orders only — RLS-scoped join).
  const byOrder: Record<string, OrderItemRow[]> = {};
  if (orders.length > 0) {
    const ids = orders.map((o) => o.id);
    const { data: itemRows, error: itemsError } = await supabase
      .from("order_items")
      .select("order_id, id, product_id, size, quantity, unit_price_inr, product:products(name)")
      .in("order_id", ids);
    if (itemsError || !itemRows) {
      orders = [];
    } else {
      for (const item of itemRows as unknown as OrderItemRow[]) {
        (byOrder[item.order_id] ??= []).push(item);
      }
    }
  }

  const requests: OrderRequestRow[] = requestsRes.data ?? [];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl text-indigo">My orders</h1>
      <p className="mt-1 text-mist">
        Follow your garments through the studio, stage photos and all.
      </p>

      {orders.length === 0 && requests.length === 0 ? (
        <div className="mt-6 rounded-lg border border-sand bg-white/60 p-6 text-center text-sm text-mist">
          <p>You haven&apos;t placed an order yet.</p>
          <div className="mt-4 flex justify-center gap-4">
            <Link href="/" className="font-medium text-indigo hover:text-indigo-deep">
              Browse the collection
            </Link>
            <Link href="/customize" className="font-medium text-sage hover:underline">
              Customize a garment
            </Link>
          </div>
        </div>
      ) : (
        <>
          {orders.length > 0 && (
            <section className="mt-6 space-y-4">
              {orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  items={byOrder[order.id] ?? []}
                  supabaseUrl={supabaseUrl}
                />
              ))}
            </section>
          )}

          {requests.length > 0 && (
            <section className="mt-8">
              <h2 className="font-serif text-xl text-indigo">Customization requests</h2>
              <p className="mt-1 text-sm text-mist">
                Ship-in and quote requests you&apos;ve sent us.
              </p>
              <div className="mt-3 space-y-3">
                {requests.map((req) => (
                  <article key={req.id} className="rounded-lg border border-sand bg-white/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-medium text-ink">
                        {shortId(req.id)}
                      </span>
                      <span className="rounded-full bg-sage/15 px-2 py-0.5 text-xs font-medium text-ink">
                        {ORDER_REQUEST_STATUS_LABEL[req.status] ?? req.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink">
                      {[req.technique, req.size && req.size ? `size ${req.size}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {req.garment_description && (
                      <p className="mt-1 text-sm text-mist">{req.garment_description}</p>
                    )}
                    {req.status === "quoted" && (
                      <p className="mt-2 text-sm font-medium text-ink">
                        Quote: {formatINR(req.quoted_price_inr)}
                      </p>
                    )}
                    {(req.image_urls?.length ?? 0) > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {req.image_urls!.map((p, i) => (
                          <img
                            key={`${p}-${i}`}
                            src={resolveStorageUrl(p, supabaseUrl)}
                            alt={`Reference ${i + 1}`}
                            className="h-16 w-16 rounded-md border border-sand object-cover"
                            loading="lazy"
                          />
                        ))}
                      </div>
                    )}
                    <a
                      href={whatsappLink(
                        `Hi! Quick update on my request ${shortId(req.id)} (${ORDER_REQUEST_STATUS_LABEL[req.status] ?? req.status}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-sm font-medium text-sage hover:underline"
                    >
                      Message us about this request
                    </a>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
