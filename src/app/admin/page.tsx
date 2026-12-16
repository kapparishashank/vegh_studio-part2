import { requireAdmin } from "@/utils/supabase/admin";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { ORDER_STAGES, ORDER_STATUS_LABEL, formatINR, formatDate } from "@/lib/status";

export const metadata = {
  title: "Admin — Overview · Vegh Studio",
};

type OrderRow = {
  id: string;
  status: string;
  total_inr: number;
  customer_name: string | null;
  created_at: string;
};

export default async function AdminOverviewPage() {
  if (!supabaseConfigured()) {
    return (
      <div>
        <SupabaseNotConfigured />
      </div>
    );
  }

  const { supabase, user } = await requireAdmin();

  const [
    { data: pipeline, error: pipelineErr },
    { data: attention, error: attentionErr },
    { data: requests, error: requestsErr },
    { data: products, error: productsErr },
  ] = await Promise.all([
    // Active pipeline: every order in one of the production stages.
    supabase
      .from("orders")
      .select("id, status, total_inr, created_at, customer:customers(full_name)")
      .in("status", ORDER_STAGES)
      .order("created_at", { ascending: false })
      .limit(50),
    // Needs attention: refund requests + unpaid.
    supabase
      .from("orders")
      .select("id, status, total_inr, customer:customers(full_name), created_at")
      .in("status", ["refund_requested", "pending_payment"])
      .order("created_at", { ascending: false })
      .limit(50),
    // Open quote pipeline: requests waiting on us.
    supabase
      .from("order_requests")
      .select("count", { count: "exact", head: true })
      .in("status", ["open", "awaiting_quote"]),
    // Active product count.
    supabase
      .from("products")
      .select("count", { count: "exact", head: true })
      .eq("is_active", true),
  ]);

  const err = pipelineErr ?? attentionErr ?? requestsErr ?? productsErr;
  if (err) {
    return (
      <div className="rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
        <p className="font-medium">Couldn&apos;t load the dashboard.</p>
        <p className="mt-1 text-mist">{err.message}</p>
      </div>
    );
  }

  type WithCustomer = { customer: { full_name: string } | null };
  const activeOrders = (pipeline as unknown as Array<OrderRow & WithCustomer>) ?? [];
  const attentionOrders =
    (attention as unknown as Array<OrderRow & WithCustomer>) ?? [];
  const openRequests = (requests as { count: number | null }[])[0]?.count ?? 0;
  const activeProducts = (products as { count: number | null }[])[0]?.count ?? 0;

  // Pipeline distribution by stage.
  const byStage = new Map<string, number>();
  for (const o of activeOrders) byStage.set(o.status, (byStage.get(o.status) ?? 0) + 1);

  const pipelineValue = activeOrders.reduce((sum, o) => sum + Number(o.total_inr), 0);
  const attentionValue = attentionOrders.reduce((sum, o) => sum + Number(o.total_inr), 0);

  return (
    <div>
      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="In production" value={String(activeOrders.length)} sub="active orders" />
        <Tile label="In pipeline value" value={formatINR(pipelineValue)} sub="across active" />
        <Tile label="Needs attention" value={String(attentionOrders.length)} sub={formatINR(attentionValue)} accent />
        <Tile label="Open requests" value={String(openRequests)} sub="awaiting us" />
      </div>

      {/* Pipeline stage breakdown */}
      <section className="mt-6 rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
        <h2 className="font-serif text-lg text-indigo">Production pipeline</h2>
        <ol className="mt-4 space-y-2">
          {ORDER_STAGES.map((stage) => {
            const count = byStage.get(stage) ?? 0;
            const pct = activeOrders.length ? Math.round((count / activeOrders.length) * 100) : 0;
            return (
              <li key={stage} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-sm text-ink">
                  {ORDER_STATUS_LABEL[stage]}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand/50">
                  <div
                    className="h-full rounded-full bg-sage"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-6 text-right text-sm tabular-nums text-mist">{count}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {/* Needs attention */}
        <section className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <h2 className="font-serif text-lg text-indigo">Needs attention</h2>
          {attentionOrders.length === 0 ? (
            <p className="mt-2 text-sm text-mist">Nothing waiting — refunds and unpaid are clear.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {attentionOrders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-mono text-ink">{o.id.slice(0, 8)}</span>
                  <span className="text-mist">{o.customer?.full_name || "—"} · {formatINR(o.total_inr)}</span>
                  <span
                    className={[
                      "rounded-full px-2 py-0.5 text-xs font-medium",
                      o.status === "refund_requested"
                        ? "bg-terracotta/10 text-terracotta-deep"
                        : "bg-sage/15 text-ink",
                    ].join(" ")}
                  >
                    {ORDER_STATUS_LABEL[o.status as keyof typeof ORDER_STATUS_LABEL]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent activity */}
        <section className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <h2 className="font-serif text-lg text-indigo">Latest active orders</h2>
          {activeOrders.length === 0 ? (
            <p className="mt-2 text-sm text-mist">No active orders in the pipeline right now.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {activeOrders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-mono text-ink">{o.id.slice(0, 8)}</span>
                  <span className="text-mist">
                    {o.customer?.full_name || "—"} · {formatDate(o.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="mt-6 text-xs text-mist">
        Signed in as {user.email || user.phone || "team member"} · {activeProducts} active products.
      </p>
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={[
        "rounded-lg border p-4",
        accent ? "border-terracotta/30 bg-terracotta/5" : "border-sand bg-white/70",
      ].join(" ")}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-mist">{label}</p>
      <p
        className={[
          "mt-1 font-serif text-2xl",
          accent ? "text-terracotta-deep" : "text-indigo",
        ].join(" ")}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-mist">{sub}</p>}
    </div>
  );
}
