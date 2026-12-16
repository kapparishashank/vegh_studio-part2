"use client";

import { useActionState, useState } from "react";
import { updateRequest } from "@/app/admin/actions";
import { whatsappLink } from "@/lib/site";
import {
  ORDER_REQUEST_STATUS_LABEL,
  formatINR,
  shortId,
  resolveStorageUrl,
} from "@/lib/status";
import type { OrderRequestStatus } from "@/types/database";

type Request = {
  id: string;
  customer_name: string | null;
  garment_description: string;
  technique: string;
  size: string;
  customization_type: string;
  image_urls: string[];
  quoted_price_inr: number | null;
  status: OrderRequestStatus;
};

type ActionResult = { ok: boolean; message: string };

// The statuses a team member realistically moves a request to, in flow order.
const REQUEST_STATUSES: OrderRequestStatus[] = [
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

function buildWaMessage(req: Request, target: OrderRequestStatus, quote: string) {
  const name = req.customer_name ? ` ${req.customer_name}` : "";
  if (target === "quoted" && quote) {
    return `Hi${name}! We've quoted ${formatINR(quote)} for customizing your ${req.garment_description}. Reply to confirm. — Vegh Studio`;
  }
  return `Hi${name}! Update on your Vegh Studio customization (${shortId(req.id)}): it's now "${ORDER_REQUEST_STATUS_LABEL[target]}".`;
}

export function RequestControls({
  request,
  supabaseUrl,
}: {
  request: Request;
  supabaseUrl: string;
}) {
  const [target, setTarget] = useState<OrderRequestStatus>(request.status);
  const [quote, setQuote] = useState(
    request.quoted_price_inr ? String(request.quoted_price_inr) : ""
  );
  const [note, setNote] = useState("");

  const [result, dispatch, isPending] = useActionState<ActionResult, FormData>(
    async (_: ActionResult | null, fd: FormData) => {
      const res: ActionResult = await updateRequest(fd);
      if (res.ok) {
        setNote("");
      }
      return res;
    },
    { ok: true, message: "" }
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("requestId", request.id);
    fd.append("newStatus", target);
    if (quote.trim()) fd.append("quotedPrice", quote.trim());
    if (note.trim()) fd.append("note", note.trim());
    dispatch(fd);
  }

  const changed =
    target !== request.status ||
    (quote !== "" && quote !== String(request.quoted_price_inr ?? "")) ||
    note.trim() !== "";

  return (
    <div>
      <form onSubmit={submit} className="mt-4 rounded-md border border-sand bg-cream-deep/40 p-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs">
            <span className="mb-1 block font-medium text-mist">Move to status</span>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value as OrderRequestStatus)}
              className="rounded-md border border-sand bg-white px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/40"
            >
              {REQUEST_STATUSES.map((s) => (
                <option key={s} value={s} disabled={s === request.status}>
                  {ORDER_REQUEST_STATUS_LABEL[s]}
                  {s === request.status ? " (current)" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs">
            <span className="mb-1 block font-medium text-mist">Quote (₹, whole rupees)</span>
            <input
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              inputMode="numeric"
              placeholder="e.g. 1500"
              className="w-28 rounded-md border border-sand bg-white px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/40"
            />
          </label>

          <label className="min-w-40 flex-1 text-xs">
            <span className="mb-1 block font-medium text-mist">Note</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Sending fabric options"
              className="w-full rounded-md border border-sand bg-white px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/40"
            />
          </label>

          <button
            type="submit"
            disabled={isPending || !changed}
            className="rounded-md bg-terracotta px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-terracotta-deep disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? "Saving…" : "Save"}
          </button>
        </div>

        {result.message && (
          <p
            className={[
              "mt-3 text-sm",
              result.ok ? "text-sage" : "text-terracotta-deep",
            ].join(" ")}
          >
            {result.ok ? "✓ " : ""}
            {result.message}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-sand/60 pt-3 text-xs">
          <a
            href={whatsappLink(buildWaMessage(request, target, quote.trim()))}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-sage hover:underline"
          >
            {target === "quoted" ? "Send quote on WhatsApp" : "Notify customer on WhatsApp"}
          </a>
          {request.quoted_price_inr != null && (
            <span className="text-mist">
              Quoted: <span className="text-ink">{formatINR(request.quoted_price_inr)}</span>
            </span>
          )}
        </div>

        {request.image_urls.length > 0 && (
          <div className="mt-3">
            <h4 className="text-xs font-medium uppercase tracking-wide text-mist">
              Reference images
            </h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {request.image_urls.map((p, i) => (
                <img
                  key={`${p}-${i}`}
                  src={resolveStorageUrl(p, supabaseUrl)}
                  alt={`Reference ${i + 1}`}
                  className="h-20 w-20 rounded-md border border-sand object-cover"
                  loading="lazy"
                />
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
