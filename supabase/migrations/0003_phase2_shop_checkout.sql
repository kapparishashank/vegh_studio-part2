-- ----------------------------------------------------------------------------
-- 0003_phase2_shop_checkout.sql
-- Phase 2: shop + plain-purchase checkout.
--
-- A customer who buys a ready-made item creates their OWN order row
-- (orders_insert already allows customer_id = auth.uid()) and then inserts
-- line items into order_items. Phase 0 gave order_items only an admin write
-- policy, so a customer's own line items would be rejected by RLS.
--
-- This migration adds a customer-owned-insert policy: a customer may insert
-- order_items only when the owning order is theirs (or they are an admin).
-- Reads stay as-is (own orders or admin); deletes/updates stay admin-only.
--
-- Idempotent: safe to re-run.
-- ----------------------------------------------------------------------------

drop policy if exists "order_items_customer_insert" on public.order_items;
create policy "order_items_customer_insert" on public.order_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.customer_id = auth.uid() or public.is_admin())
    )
  );

-- Verify after running:
--   1. As a signed-in customer, an insert into order_items for your own
--      pending order succeeds.
--   2. An insert referencing ANOTHER customer's order id fails with a
--      row-level security violation.
--   3. The existing rls_test.sql still passes (reads are unchanged).
