import Link from "next/link";
import { requireAdmin } from "@/utils/supabase/admin";
import { SupabaseNotConfigured, supabaseConfigured } from "@/components/SupabaseNotConfigured";
import { RequestControls } from "@/components/admin/RequestControls";
import {
  ORDER_REQUEST_STATUS_LABEL,
  formatINR,
  formatDate,
  shortId,
} from "@/lib/status";
import type { OrderRequestStatus } from "@/types/database";

export const metadata = {
  title: "Admin — Requests · Vegh Studio",
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

const FILTERS: (OrderRequestStatus | "all")[] = [
  "all",
  "open",
  "awaiting_quote",
  "quoted",
  "confirmed",
  "accepted",
  "in_progress",
  "completed",
  "declined",
  "rejected",
];

type RequestRow = {
  id: string;
  customer_id: string;
  garment_description: string;
  technique: string;
  size: string;
  customization_type: string;
  image_urls: string[];
  quoted_price_inr: number | null;
  status: OrderRequestStatus;
  notes: string;
  created_at: string;
  customer_name: string | null;
};

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  if (!supabaseConfigured()) {
    return <SupabaseNotConfigured />;
  }

  const { supabase, profile } = await requireAdmin();
  const filter = String((await searchParams).status ?? "all");

  const q = supabase
    .from("order_requests")
    .select(
      "id, customer_id, garment_description, technique, size, customization_type, image_urls, quoted_price_inr, status, notes, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (filter !== "all") {
    q.eq("status", filter as OrderRequestStatus);
  }

  const { data, error } = await q;

  if (error) {
    return (
      <div className="rounded-lg border border-terracotta/30 bg-terracotta/5 p-4 text-sm text-ink">
        <p className="font-medium">Couldn&apos;t load requests.</p>
        <p className="mt-1 text-mist">{error.message}</p>
      </div>
    );
  }

  const requests = (data ?? []) as unknown as Omit<RequestRow, "customer_name">[];

  // Customer names fetched separately (typed client has no relations).
  const nameById: Record<string, string | null> = {};
  const customerIds = [...new Set(requests.map((r) => r.customer_id))];
  if (customerIds.length > 0) {
    const { data: custRows } = await supabase
      .from("customers")
      .select("id, full_name")
      .in("id", customerIds);
    for (const c of (custRows ?? []) as unknown as Array<{ id: string; full_name: string | null }>) {
      nameById[c.id] = c.full_name;
    }
  }

  const rows: RequestRow[] = requests.map((r) => ({
    ...r,
    customer_name: nameById[r.customer_id] ?? null,
  }));

  return (
    <div>
      {/* Status filter */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/admin/requests" : `/admin/requests?status=${f}`}
            className={[
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              filter === f
                ? "bg-indigo text-white"
                : "border border-sand bg-white/70 text-mist hover:text-ink",
            ].join(" ")}
          >
            {f === "all" ? "All" : ORDER_REQUEST_STATUS_LABEL[f]}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-lg border border-sand bg-white/60 p-6 text-center text-sm text-mist">
          {filter === "all"
            ? "No customization requests yet."
            : `No requests in "${ORDER_REQUEST_STATUS_LABEL[filter as OrderRequestStatus]}" right now.`}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {rows.map((req) => (
            <article
              key={req.id}
              className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-medium text-ink">
                    {shortId(req.id)}
                  </span>
                  <span className="rounded-full bg-sage/15 px-2 py-0.5 text-xs font-medium text-ink">
                    {ORDER_REQUEST_STATUS_LABEL[req.status]}
                  </span>
                  {req.quoted_price_inr != null && (
                    <span className="rounded-full bg-terracotta/10 px-2 py-0.5 text-xs font-medium text-terracotta-deep">
                      Quoted {formatINR(req.quoted_price_inr)}
                    </span>
                  )}
                </div>
                <span className="text-xs text-mist">
                  {req.customer_name || "Unknown customer"} · {formatDate(req.created_at)}
                </span>
              </div>

              <p className="mt-3 text-sm text-ink">
                <span className="font-medium">{req.garment_description}</span>
                {req.customization_type && (
                  <span className="text-mist"> · {req.customization_type}</span>
                )}
                {req.technique && <span className="text-mist"> · {req.technique}</span>}
                {req.size && <span className="text-mist"> · {req.size}</span>}
              </p>

              {req.notes && (
                <p className="mt-2 whitespace-pre-line rounded-md bg-cream-deep/40 p-2 text-xs text-mist">
                  {req.notes}
                </p>
              )}

              <RequestControls request={req} supabaseUrl={supabaseUrl} />
            </article>
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-mist">
        Viewing as {profile?.full_name || "team member"} · {rows.length} request
        {rows.length === 1 ? "" : "s"} shown.
      </p>
    </div>
  );
}
