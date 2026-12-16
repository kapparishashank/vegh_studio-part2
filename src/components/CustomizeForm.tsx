"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/utils/supabase/client";
import { resolveStorageUrl } from "@/lib/status";

type ProductOption = {
  id: string;
  name: string;
  category: string;
  image_urls: string[];
  base_price_inr: number;
  stock: number;
  sizes: string[];
};

type Props = {
  user: { id: string; email: string } | null;
  products: ProductOption[];
  preselectedProduct: ProductOption | null;
};

const TECHNIQUES = [
  { id: "hand-painting", label: "Hand-painting", desc: "Artistic brushwork directly on fabric" },
  { id: "embroidery", label: "Embroidery", desc: "Intricate needlework & motif design" },
  { id: "print", label: "Custom Print", desc: "Block printing, screen printing, or custom motifs" },
  { id: "thread_work", label: "Thread Work", desc: "Traditional zardozi, kantha, or decorative stitching" },
  { id: "other", label: "Other / Combination", desc: "Mixed media or bespoke request" },
];

export function CustomizeForm({ user, products, preselectedProduct }: Props) {
  const router = useRouter();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  const [currentStep, setCurrentStep] = useState(1);
  const [garmentSource, setGarmentSource] = useState<"from_shop" | "ship_in">(
    preselectedProduct ? "from_shop" : "ship_in"
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(
    preselectedProduct?.id ?? (products[0]?.id || "")
  );
  const [technique, setTechnique] = useState<string>("hand-painting");
  const [color, setColor] = useState<string>("");
  const [size, setSize] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quoteStatus, setQuoteStatus] = useState<"fixed" | "quote" | null>(null);
  const [confirmStep, setConfirmStep] = useState<"pending" | "completed" | "error">("pending");

  const activeProduct = products.find((p) => p.id === selectedProductId) ?? null;

  // Helper functions for quote and confirm steps
  const getFixedPrice = () => {
    return activeProduct?.base_price_inr || 1000;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (!user) {
      setError("Please sign in before uploading reference images.");
      return;
    }

    setUploading(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const newUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${user.id}/${Date.now()}-${i}.${ext}`;
        const { data, error: uploadErr } = await supabase.storage
          .from("reference-images")
          .upload(path, file);

        if (uploadErr) {
          throw uploadErr;
        }
        newUrls.push(data.path);
      }
      setUploadedUrls((prev) => [...prev, ...newUrls]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(`Image upload error: ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  // Progress steps mapping
  const steps = [
    {
      id: 1,
      title: "Select Source",
      component: (
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <label className="block text-xs font-medium uppercase tracking-wide text-mist">
            1. Which garment are we customizing?
          </label>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setGarmentSource("from_shop")}
              className={[
                "flex flex-col items-start rounded-md border p-4 text-left transition",
                garmentSource === "from_shop"
                  ? "border-indigo bg-indigo/5 ring-2 ring-indigo/30"
                  : "border-sand bg-white hover:border-mist",
              ].join(" ")}
            >
              <span className="font-medium text-ink">A Vegh Studio product</span>
              <span className="mt-1 text-xs text-mist">
                Choose a piece from our catalog as your canvas
              </span>
            </button>

            <button
              type="button"
              onClick={() => setGarmentSource("ship_in")}
              className={[
                "flex flex-col items-start rounded-md border p-4 text-left transition",
                garmentSource === "ship_in"
                  ? "border-indigo bg-indigo/5 ring-2 ring-indigo/30"
                  : "border-sand bg-white hover:border-mist",
              ].join(" ")}
            >
              <span className="font-medium text-ink">Ship in my own garment</span>
              <span className="mt-1 text-xs text-mist">
                Send your jacket, saree, or denim to our studio
              </span>
            </button>
          </div>

          {/* Product selector when from_shop */}
          {garmentSource === "from_shop" && (
            <div className="mt-4">
              <label className="block text-xs font-medium text-ink">Select product</label>
              {products.length === 0 ? (
                <p className="mt-1 text-xs text-mist">No shop items available currently.</p>
              ) : (
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category}) — ₹{p.base_price_inr}
                    </option>
                  ))}
                </select>
              )}

              {activeProduct && (
                <div className="mt-3 flex items-center gap-3 rounded-md border border-sand/60 bg-cream/50 p-2.5">
                  {activeProduct.image_urls?.[0] ? (
                    <img
                      src={resolveStorageUrl(activeProduct.image_urls[0], supabaseUrl)}
                      alt={activeProduct.name}
                      className="h-12 w-12 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded bg-cream-deep text-[10px] text-mist">
                      No img
                    </div>
                  )}
                  <div className="text-xs">
                    <p className="font-medium text-ink">{activeProduct.name}</p>
                    <p className="text-mist">
                      Base price ₹{activeProduct.base_price_inr} · Category: {activeProduct.category}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ),
    },
    {
      id: 2,
      title: "Choose Technique",
      component: (
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <label className="block text-xs font-medium uppercase tracking-wide text-mist">
            2. Choose a technique
          </label>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {TECHNIQUES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTechnique(t.id)}
                className={[
                  "flex flex-col items-start rounded-md border p-3 text-left transition",
                  technique === t.id
                    ? "border-terracotta bg-terracotta/5 ring-2 ring-terracotta/20"
                    : "border-sand bg-white hover:border-mist",
                ].join(" ")}
              >
                <span className="text-sm font-medium text-ink">{t.label}</span>
                <span className="mt-0.5 text-xs text-mist">{t.desc}</span>
              </button>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 3,
      title: "Design Details",
      component: (
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <label className="block text-xs font-medium uppercase tracking-wide text-mist">
            3. Garment details & requirements
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink">
                Preferred color / shade
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Off-white, Indigo, Emerald green"
                className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink">
                Size
              </label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="e.g. M, L, or custom measurements"
                className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink">
              Garment & design description <span className="text-terracotta">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your design vision: motifs, placement (back, cuffs, collar), style reference, or any special requests..."
              className="mt-1 block w-full rounded-md border border-sand bg-white p-3 text-sm text-ink focus:border-indigo focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink">
              Additional notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Needed before Oct 24th for a wedding"
              className="mt-1 block w-full rounded-md border border-sand bg-white px-3 py-2 text-sm text-ink focus:border-indigo focus:outline-none"
            />
          </div>

          {/* Reference image uploads */}
          <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
            <label className="block text-xs font-medium uppercase tracking-wide text-mist">
              4. Reference images (optional)
            </label>
            <p className="mt-1 text-xs text-mist">
              Upload sketches, moodboards, or photos of similar work.
            </p>

            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              disabled={uploading}
              className="mt-3 block w-full text-xs text-mist file:mr-3 file:rounded-md file:border-0 file:bg-sand/70 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:bg-sand"
            />

            {uploading && <p className="mt-2 text-xs text-sage">Uploading images...</p>}

            {uploadedUrls.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {uploadedUrls.map((url, i) => (
                  <div key={`${url}-${i}`} className="relative group">
                    <img
                      src={resolveStorageUrl(url, supabaseUrl)}
                      alt={`Reference ${i + 1}`}
                      className="h-16 w-16 rounded-md border border-sand object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 4,
      title: "Quote",
      component: (
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <label className="block text-xs font-medium uppercase tracking-wide text-mist">
            4. Quote
          </label>
          <p className="mt-1 text-sm text-mist">
            We offer fixed price combinations or a custom quote. Select your preferred option:
          </p>
          <div className="flex flex-col space-y-2 mt-3">
            <button
              type="button"
              onClick={() => setQuoteStatus("fixed")}
              className="flex items-center justify-between px-6 py-2 rounded-md bg-indigo text-sm font-medium text-white hover:bg-indigo-deep transition"
            >
              <span>Fixed Price Option</span>
              <span>₹{getFixedPrice()} {getFixedPrice() ? "deposit required" : "no deposit"}</span>
            </button>
            <button
              type="button"
              onClick={() => setQuoteStatus("quote")}
              className="flex items-center justify-between px-6 py-2 rounded-md bg-sand border border-sand text-sm font-medium text-ink hover:bg-sand/50 transition"
            >
              <span>Get a Quote</span>
              <span>Request custom pricing</span>
            </button>
          </div>
          <div className="mt-3 text-sm text-mist" id="quoteStatusMessage">
            {/* Will be updated based on quote status */}
          </div>
        </div>
      ),
    },
    {
      id: 5,
      title: "Confirm",
      component: (
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <label className="block text-xs font-medium uppercase tracking-wide text-mist">
            5. Confirm & Pay Deposit
          </label>
          <p className="mt-1 text-sm text-mist">
            A 40% deposit is required to confirm your request. We'll process this via Razorpay test mode.
          </p>
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setConfirmStep("completed")}
              className="flex items-center justify-between px-6 py-3 rounded-md bg-indigo text-sm font-medium text-white hover:bg-indigo-deep transition"
            >
              <span>Confirm & Pay 40% Deposit</span>
              <span>Proceed to payment</span>
            </button>
          </div>
          <div className="mt-3 text-sm text-mist" id="confirmStatusMessage">
            {/* Will show payment success or error */}
          </div>
        </div>
      ),
    },
  ];

  const getStepContent = () => steps[currentStep]?.component;

  const handleNext = () => {
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      router.push(`/login?redirect=/customize`);
      return;
    }

    // Validate current step requirements
    if (currentStep === 1 && garmentSource !== "from_shop" && !selectedProductId) {
      setError("Please select a product from our catalog");
      return;
    }

    if (currentStep === 3 && !description.trim()) {
      setError("Please provide a description of your design");
      return;
    }

    if (currentStep === 4 && !quoteStatus) {
      setError("Please select a quote option");
      return;
    }

    if (currentStep === 5 && confirmStep !== "completed") {
      setError("Please confirm and proceed to payment");
      return;
    }

    setSubmitting(true);
    const supabase = createSupabaseBrowserClient();

    try {
      const payload = {
        customer_id: user.id,
        product_id: garmentSource === "from_shop" ? selectedProductId : null,
        garment_description: description.trim(),
        technique,
        color: color.trim(),
        size: size.trim(),
        notes: notes.trim(),
        image_urls: uploadedUrls,
        quote_requested: quoteStatus === "quote",
      };

      const { error: insertErr } = await supabase.from("order_requests").insert(payload);

      if (insertErr) {
        throw insertErr;
      }

      // Update step status based on submission
      if (currentStep === 5) {
        setConfirmStep("completed");
      } else if (currentStep === 4 && quoteStatus === "fixed") {
        // For fixed price, we can proceed to confirm
        setCurrentStep(5);
      }

      router.push(`/my-orders?request_submitted=1`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit request";
      setError(msg);
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-md border border-terracotta/40 bg-terracotta/10 p-3 text-sm text-terracotta-deep">
          {error}
        </div>
      )}

      {/* Progress indicator */}
      <div className="mb-6">
        <ol className="flex flex-col sm:flex-row justify-between items-start gap-2 text-sm">
          {steps.map((step, index) => (
            <li
              key={step.id}
              className={[
                "flex flex-col items-center justify-center rounded-full text-[10px] font-medium",
                currentStep === step.id
                  ? "bg-terracotta text-white ring-2 ring-terracotta/30"
                  : "border border-sand bg-white text-mist",
              ].join(" ")}
            >
              <span className="h-5 w-5 items-center justify-center">{index + 1}</span>
              <span className="text-xs">{step.title}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Current step content */}
      <div className="rounded-lg border border-sand bg-white/70 p-4">
        {getStepContent()}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <button
          type="button"
          onClick={currentStep > 1 ? handleBack : undefined}
          disabled={currentStep === 1}
          className="flex items-center gap-2 px-3 py-2 rounded-md border border-sand text-sm text-ink hover:border-indigo hover:text-indigo-deep disabled:opacity-50"
        >
          <span>{currentStep > 1 ? "← Back" : "←"}</span>
        </button>

        <button
          type="button"
          onClick={currentStep < 5 ? handleNext : handleSubmit}
          className="flex items-center gap-2 px-6 py-3 rounded-md bg-indigo text-sm font-medium text-white shadow-sm hover:bg-indigo-deep disabled:opacity-50"
        >
          {currentStep < 5 ? "Next →" : "Confirm & Pay →"}
        </button>
      </div>
    </form>
  );
}

function Router() {
  return useRouter();
}