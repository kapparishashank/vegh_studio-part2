"use client";

import { useState, useTransition } from "react";
import { updateProfile, type ProfileInput } from "@/app/account/actions";

type Props = {
  initial: Partial<ProfileInput>;
};

const PAYMENT_METHODS = [
  { value: "razorpay", label: "Razorpay (online)" },
  { value: "upi", label: "UPI" },
  { value: "cod", label: "Cash on delivery" },
];

export function ProfileForm({ initial }: Props) {
  const [form, setForm] = useState<ProfileInput>({
    full_name: initial.full_name ?? "",
    phone: initial.phone ?? "",
    city: initial.city ?? "",
    address: initial.address ?? "",
    pincode: initial.pincode ?? "",
    payment_method: initial.payment_method ?? "razorpay",
  });

  const [busy, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof ProfileInput>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const result = await updateProfile(form);
      if (result.ok) {
        setSaved(true);
      } else {
        setError(result.error);
      }
    });
  }

  const field =
    "mt-1 w-full rounded-md border border-sand bg-cream px-3 py-2 text-ink outline-none focus:border-indigo";
  const labelCls = "text-sm text-mist";

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          Full name <span className="text-terracotta">*</span>
          <input className={field} value={form.full_name} onChange={(e) => set("full_name", e.target.value)} required placeholder="Your name" />
        </label>
        <label className={labelCls}>
          Phone
          <input className={field} value={form.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" placeholder="+91 …" />
        </label>
      </div>

      <label className={labelCls}>
        Street address
        <input className={field} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="House no, street, area" />
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={labelCls}>
          City
          <input className={field} value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="City" />
        </label>
        <label className={labelCls}>
          Pincode
          <input className={field} value={form.pincode} onChange={(e) => set("pincode", e.target.value)} inputMode="numeric" placeholder="6-digit" />
        </label>
      </div>

      <label className={labelCls}>
        Preferred payment
        <select className={field} value={form.payment_method} onChange={(e) => set("payment_method", e.target.value)}>
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-indigo px-5 py-2.5 font-medium text-cream transition-colors hover:bg-indigo-deep disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save my details"}
        </button>

        {saved && (
          <p className="rounded-md bg-sage/15 px-3 py-2 text-sm text-ink">
            Saved — your details are ready for ordering.{" "}
            <a href="/my-orders" className="font-medium text-indigo underline">
              View your orders
            </a>
          </p>
        )}
        {error && (
          <p className="rounded-md bg-terracotta/10 px-3 py-2 text-sm text-terracotta-deep">{error}</p>
        )}
        {!form.full_name && (
          <p className="text-xs text-mist">
            Only your name is required — the rest can be added later before you place an order.
          </p>
        )}
      </div>
    </form>
  );
}
