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

// Statuses where revision can be requested (before QC stage)
const REVISION_ALLOWED_STATUSES: OrderRow["status"][] = [
  "received",
  "designing",
  "in_production",
];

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

// Ship-in tracking input component
function ShipInTrackingInput({ order, supabaseUrl }: { order: OrderRow; supabaseUrl: string }) {
  if (order.channel !== "own_garment" || order.garment_source !== "ship_in") return null;

  return (
    <div className="mt-4 rounded-lg border border-sand/60 bg-cream/30 p-4">
      <label className="block text-xs font-medium uppercase tracking-wide text-mist">
        Ship-in tracking number
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {order.ship_in_tracking ? (
          <>
            <span className="font-mono text-sm text-ink">{order.ship_in_tracking}</span>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Remove tracking number?")) {
                  // This would call a server action to update
                  console.log("Remove tracking:", order.id);
                }
              }}
              className="text-xs text-terracotta hover:underline"
            >
              Remove
            </button>
          </>
        ) : (
          <form
            action={async (formData: FormData) => {
              "use server";
              const supabase = await createSupabaseServerClient();
              const tracking = formData.get("tracking") as string;
              await supabase
                .from("orders")
                .update({ ship_in_tracking: tracking })
                .eq("id", order.id);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              name="tracking"
              type="text"
              placeholder="Enter tracking number from carrier"
              className="flex-1 min-w-[200px] rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
              required
            />
            <button type="submit" className="px-4 py-2 rounded-md bg-indigo text-sm font-medium text-white hover:bg-indigo-deep">
              Save
            </button>
          </form>
        )}
      </div>
      <p className="mt-2 text-xs text-mist">
        Enter the tracking number from your carrier (India Post, Blue Dart, DTDC, etc.)
      </p>
    </div>
  );
}

// Revision request button
function RevisionButton({ order }: { order: OrderRow }) {
  const canRequestRevision = REVISION_ALLOWED_STATUSES.includes(order.status);

  if (!canRequestRevision) return null;

  return (
    <button
      type="button"
      onClick={() => {
        if (window.confirm("Request a revision? This will notify our studio team.")) {
          // This would call a server action to create a revision request
          console.log("Request revision for order:", order.id);
        }
      }}
      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-md border border-sand text-sm font-medium text-ink hover:bg-sand/30 transition"
    >
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
      Request Revision
    </button>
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

      <ShipInTrackingInput order={order} supabaseUrl={supabaseUrl} />

      <PhotoStrip photos={order.status_photos ?? []} supabaseUrl={supabaseUrl} />

      <RevisionButton order={order} />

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

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a
          href={whatsappLink(
            `Hi! I have a question about my order ${shortId(order.id)} (status: ${ORDER_STATUS_LABEL[order.status]}).`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-sage text-sm font-medium text-white hover:bg-sage-deep transition"
        >
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.454.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.472.099-.174.05-.372-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378 9.86 9.86 0 01-.475-1.362 9.88 9.88 0 00-2.95-3.648 9.872 9.872 0 00-3.647-2.95 9.883 9.883 0 01-1.363-.474 9.87 9.87 0 01-1.379-5.03 9.87 9.87 0 015.03-1.378 9.87 9.87 0 011.36-.474c1.965-.004 3.875.325 5.514.913a9.863 9.863 0 012.837 2.538c1.333 1.333 2.127 3.177 2.454 4.995.145.84.243 1.708.274 2.347.023.472-.05.997-.199 1.384-.15.389-.624.889-1.256 1.166-.631.275-1.58.262-2.167.113a95.33 95.33 0 01-2.502-.571 94.32 94.32 0 01-2.312-.923 95.34 95.34 0 01-2.418-1.134" />
          </svg>
          WhatsApp
        </a>

        <a
          href={whatsappLink(
            `Hi! I'd like to share feedback about my order ${shortId(order.id)}.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-sand text-sm font-medium text-ink hover:bg-sand/30 transition"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          Feedback
        </a>
      </div>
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
