"use server";

import { createSupabaseServerClient } from "@/utils/supabase/server";
import type { Database } from "@/types/database";

export type CartItemInput = {
  productId: string;
  size: string;
  quantity: number;
};

export type CreateOrderResult =
  | { success: true; orderId: string }
  | { success: false; error: string };

export async function createShopOrder(
  cartItems: CartItemInput[],
  paymentId: string
): Promise<CreateOrderResult> {
  if (!cartItems || cartItems.length === 0) {
    return { success: false, error: "Cart is empty." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "You must be signed in to place an order." };
  }

  // Fetch customer profile to verify complete delivery address
  const { data: customer, error: customerErr } = await supabase
    .from("customers")
    .select("full_name, phone, address, city, pincode")
    .eq("id", user.id)
    .maybeSingle();

  if (customerErr || !customer) {
    return { success: false, error: "Could not load customer profile." };
  }

  if (
    !customer.full_name?.trim() ||
    !customer.phone?.trim() ||
    !customer.address?.trim() ||
    !customer.city?.trim() ||
    !customer.pincode?.trim()
  ) {
    return {
      success: false,
      error:
        "Incomplete delivery address. Please update your full name, phone, address, city, and pincode in your profile before ordering.",
    };
  }

  // Fetch product prices and verify stock
  const productIds = cartItems.map((ci) => ci.productId);
  const { data: products, error: prodErr } = await supabase
    .from("products")
    .select("id, name, base_price_inr, stock, is_active")
    .in("id", productIds);

  if (prodErr || !products) {
    return { success: false, error: "Could not verify product details." };
  }

  const productMap = new Map(products.map((p) => [p.id, p]));

  let subtotalINR = 0;
  const lineItemsToInsert: Array<{
    product_id: string;
    size: string;
    quantity: number;
    unit_price_inr: number;
  }> = [];

  for (const item of cartItems) {
    const prod = productMap.get(item.productId);
    if (!prod || !prod.is_active) {
      return {
        success: false,
        error: `Product "${prod?.name || item.productId}" is no longer available.`,
      };
    }
    if (prod.stock < item.quantity) {
      return {
        success: false,
        error: `Sorry, "${prod.name}" has only ${prod.stock} unit(s) in stock.`,
      };
    }

    const price = Math.round(Number(prod.base_price_inr));
    subtotalINR += price * item.quantity;
    lineItemsToInsert.push({
      product_id: item.productId,
      size: item.size || "Standard",
      quantity: item.quantity,
      unit_price_inr: price,
    });
  }

  const shippingINR = 0; // Free shipping
  const totalINR = subtotalINR + shippingINR;

  const addressString = `${customer.full_name}, ${customer.phone}\n${customer.address}, ${customer.city} - ${customer.pincode}`;

  // 1. Create order row
  const orderPayload: Database["public"]["Tables"]["orders"]["Insert"] = {
    customer_id: user.id,
    channel: "ready_made",
    garment_source: "from_shop",
    status: "received",
    subtotal_inr: subtotalINR,
    shipping_inr: shippingINR,
    total_inr: totalINR,
    deposit_amount_inr: totalINR,
    balance_amount_inr: 0,
    shipping_address: addressString,
    razorpay_payment_id: paymentId || `pay_mock_${Date.now()}`,
    status_history: [
      {
        status: "received",
        at: new Date().toISOString(),
        note: "Order placed via Shop checkout (Payment verified)",
      },
    ],
  };

  const { data: insertedOrder, error: orderErr } = await supabase
    .from("orders")
    .insert(orderPayload)
    .select("id")
    .single();

  if (orderErr || !insertedOrder) {
    return { success: false, error: `Failed to create order: ${orderErr?.message}` };
  }

  // 2. Insert line items (unblocked by migration 0003)
  const itemsWithOrderId = lineItemsToInsert.map((li) => ({
    ...li,
    order_id: insertedOrder.id,
  }));

  const { error: itemsErr } = await supabase.from("order_items").insert(itemsWithOrderId);

  if (itemsErr) {
    return {
      success: false,
      error: `Order created (${insertedOrder.id}) but adding items failed: ${itemsErr.message}`,
    };
  }

  // 3. Decrement product stock (best effort)
  for (const item of cartItems) {
    const prod = productMap.get(item.productId);
    if (prod) {
      const newStock = Math.max(0, prod.stock - item.quantity);
      await supabase.from("products").update({ stock: newStock }).eq("id", prod.id);
    }
  }

  return { success: true, orderId: insertedOrder.id };
}
