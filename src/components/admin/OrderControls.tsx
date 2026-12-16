"use client";

import { useActionState, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/utils/supabase/client";
import { transitionOrder } from "@/app/admin/actions";
import { whatsappLink } from "@/lib/site";
import {
  ORDER_STATUS_LABEL,
  ORDER_STAGES,
  formatINR,
  shortId,
  resolveStorageUrl,
} from "@/lib/status";
import type { OrderStatus } from "@/types/database";

type Order = {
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
};

type ActionResult = { ok: boolean; message: string };

const ALL_STATUSES: OrderStatus[] = [
  ...ORDER_STAGES,
  "cancelled",
  "refund_requested",
  "pending_payment",
  "paid",
];

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024; // 5MB per file

function buildWaMessage(order: Order, target: OrderStatus) {
  const name = order.customer_name ? ` for ${order.customer_name}` : "";
  return `Hi${name}! Quick update on your Vegh Studio order ${shortId(order.id)} — it's now "${ORDER_STATUS_LABEL[target]}".`;
}

export function OrderControls({
  order,
  supabaseUrl,
}: {
  order: Order;
  supabaseUrl: string;
}) {
  const supabase = useRef<ReturnType<typeof createSupabaseBrowserClient> | null>(null);
  if (!supabase.current) {
    supabase.current = createSupabaseBrowserClient();
  }

  const [target, setTarget] = useState<OrderStatus>(order.status);
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]); // uploaded, not yet saved
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [result, dispatch, isPending] = useActionState<ActionResult, FormData>(
    async (_: ActionResult | null, fd: FormData) => {
      const res: ActionResult = await transitionOrder(fd);
      if (res.ok) {
        setNote("");
        setPhotos([]);
      }
      return res;
    },
    { ok: true, message: "" }
  );

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    if (list.length > MAX_FILES) {
      setUploadMsg(`You can attach up to ${MAX_FILES} files at once.`);
      return;
    }
    const tooBig = list.find((f) => f.size > MAX_BYTES);
    if (tooBig) {
      setUploadMsg(`"${tooBig.name}" is over 5MB. Please use a smaller file.`);
      return;
    }

    setUploading(true);
    setUploadMsg(null);
    const added: string[] = [];
    for (const file of list) {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `orders/${order.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.current!.storage.from("order-photos").upload(path, file);
      if (error) {
        setUploadMsg(`Couldn't upload a photo: ${error.message}`);
        setUploading(false);
        if (added.length) setPhotos((p) => [...p, ...added]);
        return;
      }
      added.push(`order-photos/${path}`);
    }
    setPhotos((p) => [...p, ...added]);
    setUploading(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append("orderId", order.id);
    fd.append("newStatus", target);
    if (note.trim()) fd.append("note", note.trim());
    for (const p of photos) fd.append("photo", p);
    dispatch(fd);
  }

  const changed = target !== order.status || note.trim() || photos.length > 0;

  return (
    <form onSubmit={submit} className="mt-4 rounded-md border border-sand bg-cream-deep/40 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs">
          <span className="mb-1 block font-medium text-mist">Move to status</span>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value as OrderStatus)}
            className="rounded-md border border-sand bg-white px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/40"
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s} disabled={s === order.status}>
                {ORDER_STATUS_LABEL[s]}
                {s === order.status ? " (current)" : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-40 flex-1 text-xs">
          <span className="mb-1 block font-medium text-mist">Note (logged to history)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Sent for hand-painting"
            className="w-full rounded-md border border-sand bg-white px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-terracotta/40"
          />
        </label>

        <button
          type="submit"
          disabled={isPending || uploading || !changed}
          className="rounded-md bg-terracotta px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-terracotta-deep disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save"}
        </button>
      </div>

      {/* Stage photo attach */}
      <div className="mt-3">
        <label className="text-xs font-medium text-mist">
          Attach stage photos (up to 5, 5MB each)
        </label>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          disabled={uploading}
          className="mt-1 block text-xs text-mist file:mr-3 file:rounded-md file:border-0 file:bg-sage file:px-3 file:py-1.5 file:text-white hover:file:bg-sage/90"
        />
        {uploading && <p className="mt-1 text-xs text-mist">Uploading…</p>}
        {uploadMsg && <p className="mt-1 text-xs text-terracotta-deep">{uploadMsg}</p>}
        {photos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <span key={i} className="relative">
                <img
                  src={resolveStorageUrl(p, supabaseUrl)}
                  alt="Selected"
                  className="h-16 w-16 rounded-md border border-sand object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-terracotta text-xs text-white"
                  aria-label="Remove"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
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
          href={whatsappLink(buildWaMessage(order, target))}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-sage hover:underline"
        >
          Notify customer on WhatsApp
        </a>
        <span className="text-mist">
          Balance due: <span className="text-ink">{formatINR(order.balance_amount_inr)}</span>
        </span>
      </div>
    </form>
  );
}
