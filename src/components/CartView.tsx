"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatINR, resolveStorageUrl } from "@/lib/status";
import { createShopOrder } from "@/app/cart/actions";

export type CartItem = {
  productId: string;
  name: string;
  basePriceInr: number;
  size: string;
  quantity: number;
  imageUrl: string;
  turnaroundDays: number;
  stock: number;
};

type CustomerProfile = {
  full_name: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
} | null;

type Props = {
  user: { id: string; email: string } | null;
  customerProfile: CustomerProfile;
  initialAddProduct: {
    id: string;
    name: string;
    base_price_inr: number;
    image_urls: string[];
    stock: number;
    turnaround_days: number;
    sizes: string[];
  } | null;
};

const STORAGE_KEY = "vegh_cart";

function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCart(items: CartItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function CartView({ user, customerProfile, initialAddProduct }: Props) {
  const router = useRouter();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

  const [items, setItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Mount + load cart from localStorage
  useEffect(() => {
    let current = loadCart();

    if (initialAddProduct && initialAddProduct.stock > 0) {
      const existingIdx = current.findIndex((i) => i.productId === initialAddProduct.id);
      const defaultSize = initialAddProduct.sizes?.[0] || "Standard";
      const img = initialAddProduct.image_urls?.[0] || "";

      if (existingIdx >= 0) {
        current[existingIdx].quantity += 1;
      } else {
        current.push({
          productId: initialAddProduct.id,
          name: initialAddProduct.name,
          basePriceInr: Math.round(Number(initialAddProduct.base_price_inr)),
          size: defaultSize,
          quantity: 1,
          imageUrl: img,
          turnaroundDays: initialAddProduct.turnaround_days ?? 7,
          stock: initialAddProduct.stock,
        });
      }
      saveCart(current);
      // Clean query string
      router.replace("/cart");
    }

    setItems(current);
    setMounted(true);
  }, [initialAddProduct, router]);

  function updateQuantity(productId: string, delta: number) {
    const next = items
      .map((item) => {
        if (item.productId === productId) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter((i): i is CartItem => i !== null);

    setItems(next);
    saveCart(next);
  }

  function removeItem(productId: string) {
    const next = items.filter((i) => i.productId !== productId);
    setItems(next);
    saveCart(next);
  }

  function clearCart() {
    setItems([]);
    saveCart([]);
  }

  const subtotal = items.reduce((acc, item) => acc + item.basePriceInr * item.quantity, 0);

  const addressIncomplete =
    !customerProfile?.full_name?.trim() ||
    !customerProfile?.phone?.trim() ||
    !customerProfile?.address?.trim() ||
    !customerProfile?.city?.trim() ||
    !customerProfile?.pincode?.trim();

  // Load Razorpay checkout SDK dynamically
  function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handleCheckout() {
    setPaymentError(null);

    if (!user) {
      router.push("/login?redirect=/cart");
      return;
    }

    if (addressIncomplete) {
      setPaymentError(
        "Your delivery address is incomplete. Please update your profile before checking out."
      );
      return;
    }

    if (items.length === 0) {
      setPaymentError("Your cart is empty.");
      return;
    }

    // Check stock
    const outOfStockItems = items.filter((i) => i.stock <= 0);
    if (outOfStockItems.length > 0) {
      setPaymentError(
        `Some items in your cart are out of stock: ${outOfStockItems.map((i) => i.name).join(", ")}. Please remove them before continuing.`
      );
      return;
    }

    setPaying(true);

    const sdkLoaded = await loadRazorpayScript();
    if (!sdkLoaded) {
      setPaymentError("Could not load Razorpay SDK. Please check your internet connection.");
      setPaying(false);
      return;
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_test_veghstudio";

    const options = {
      key: keyId,
      amount: subtotal * 100, // Razorpay amount in paise
      currency: "INR",
      name: "Vegh Studio",
      description: `Purchase of ${items.length} item(s)`,
      prefill: {
        name: customerProfile?.full_name || "",
        email: user.email,
        contact: customerProfile?.phone || "",
      },
      theme: {
        color: "#2c2a52", // Vegh Studio indigo
      },
      handler: async function (response: { razorpay_payment_id?: string }) {
        const paymentId = response.razorpay_payment_id || `pay_test_${Date.now()}`;
        const cartPayload = items.map((i) => ({
          productId: i.productId,
          size: i.size,
          quantity: i.quantity,
        }));

        const result = await createShopOrder(cartPayload, paymentId);
        if (result.success) {
          clearCart();
          router.push("/my-orders?order_placed=1");
        } else {
          setPaymentError(result.error);
          setPaying(false);
        }
      },
      modal: {
        ondismiss: function () {
          setPaying(false);
          setPaymentError("Payment was cancelled or closed. Your cart items are preserved.");
        },
      },
    };

    try {
      if (window.Razorpay) {
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        throw new Error("Razorpay SDK initialization failed");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Payment initialization failed";
      setPaymentError(msg);
      setPaying(false);
    }
  }

  if (!mounted) {
    return (
      <div className="py-12 text-center text-sm text-mist">
        Loading cart...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-sand bg-white/60 p-8 text-center text-sm text-mist">
        <p className="text-base text-ink font-medium">Your shopping cart is empty.</p>
        <p className="mt-1">Explore our ready-made collection or request a custom garment.</p>
        <div className="mt-6 flex justify-center gap-4">
          <Link
            href="/shop"
            className="rounded-md bg-indigo px-5 py-2 text-sm font-medium text-white hover:bg-indigo-deep"
          >
            Explore shop
          </Link>
          <Link
            href="/customize"
            className="rounded-md border border-indigo px-5 py-2 text-sm font-medium text-indigo hover:bg-indigo/5"
          >
            Customize a piece
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Cart items listing */}
      <div className="lg:col-span-7 space-y-4">
        {paymentError && (
          <div className="rounded-md border border-terracotta/40 bg-terracotta/10 p-3 text-sm text-terracotta-deep">
            {paymentError}
          </div>
        )}

        <div className="rounded-lg border border-sand bg-white/70 divide-y divide-sand/60">
          {items.map((item) => (
            <div key={item.productId} className="flex gap-4 p-4 sm:p-5">
              <div className="h-20 w-16 shrink-0 overflow-hidden rounded-md border border-sand bg-cream-deep">
                {item.imageUrl ? (
                  <img
                    src={resolveStorageUrl(item.imageUrl, supabaseUrl)}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-mist">
                    No img
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex justify-between gap-2">
                    <h3 className="font-serif text-base text-ink">{item.name}</h3>
                    <span className="font-medium text-ink">{formatINR(item.basePriceInr * item.quantity)}</span>
                  </div>
                  <p className="text-xs text-mist mt-0.5">
                    Size: {item.size} · Turnaround {item.turnaroundDays} days
                  </p>
                  {item.stock <= 0 && (
                    <span className="mt-1 inline-block text-xs font-medium text-terracotta">
                      Out of stock
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 rounded-md border border-sand bg-white px-2 py-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, -1)}
                      className="px-1 text-xs text-mist hover:text-ink font-bold"
                    >
                      −
                    </button>
                    <span className="text-xs font-medium text-ink min-w-[1.25rem] text-center">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, 1)}
                      className="px-1 text-xs text-mist hover:text-ink font-bold"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.productId)}
                    className="text-xs text-terracotta hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Checkout summary sidebar */}
      <div className="lg:col-span-5 space-y-4">
        {/* Address Summary Box */}
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg text-indigo">Delivery address</h2>
            {user && (
              <Link href="/account" className="text-xs text-indigo hover:underline font-medium">
                {addressIncomplete ? "Add address" : "Edit address"}
              </Link>
            )}
          </div>

          {!user ? (
            <p className="mt-2 text-xs text-mist">
              <Link href="/login?redirect=/cart" className="text-indigo underline font-medium">
                Sign in
              </Link>{" "}
              to view your delivery address and complete checkout.
            </p>
          ) : addressIncomplete ? (
            <div className="mt-3 rounded-md border border-terracotta/30 bg-terracotta/5 p-3 text-xs text-terracotta-deep">
              <p className="font-medium">Incomplete delivery address</p>
              <p className="mt-0.5">Please add your address, city, pincode, and phone number in your profile.</p>
              <Link
                href="/account"
                className="mt-2 inline-block font-medium underline text-terracotta-deep"
              >
                Go to Profile →
              </Link>
            </div>
          ) : customerProfile ? (
            <div className="mt-3 text-xs text-ink space-y-0.5 border-t border-sand/60 pt-3">
              <p className="font-medium">{customerProfile.full_name}</p>
              <p className="text-mist">{customerProfile.phone}</p>
              <p className="text-mist">{customerProfile.address}</p>
              <p className="text-mist">
                {customerProfile.city} - {customerProfile.pincode}
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-mist">No address details found.</p>
          )}
        </div>

        {/* Order Totals & Payment CTA */}
        <div className="rounded-lg border border-sand bg-white/70 p-4 sm:p-5">
          <h2 className="font-serif text-lg text-indigo">Order summary</h2>

          <dl className="mt-4 divide-y divide-sand/60 text-sm">
            <div className="flex justify-between py-2 text-ink">
              <dt className="text-mist">Subtotal</dt>
              <dd>{formatINR(subtotal)}</dd>
            </div>
            <div className="flex justify-between py-2 text-ink">
              <dt className="text-mist">Shipping</dt>
              <dd className="text-sage font-medium">FREE</dd>
            </div>
            <div className="flex justify-between py-2 text-base font-medium text-indigo">
              <dt>Total payable</dt>
              <dd>{formatINR(subtotal)}</dd>
            </div>
          </dl>

          <div className="mt-6">
            <button
              type="button"
              onClick={handleCheckout}
              disabled={paying || items.length === 0}
              className="w-full rounded-md bg-indigo py-3 text-sm font-medium text-white shadow-sm hover:bg-indigo-deep disabled:opacity-50 transition"
            >
              {paying ? "Processing payment..." : "Pay with Razorpay (TEST mode)"}
            </button>
            <p className="mt-2 text-center text-[11px] text-mist">
              🔒 Safe TEST-mode transaction. Creates a verified order immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
