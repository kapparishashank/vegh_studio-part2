-- ============================================================================
-- Phase 1 alignment migration (run AFTER setup.sql)
-- ----------------------------------------------------------------------------
-- Idempotent: safe to re-run. Additive where possible; a few policies are
-- dropped + recreated to fix privilege-escalation holes found in review.
-- Run in the Supabase SQL Editor, then refresh the app.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enums: extend order_status with the handmade pipeline, add garment_source,
--    extend order_request_status with the quote lifecycle.
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_status' and e.enumlabel = 'received') then
    alter type public.order_status add value 'received';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_status' and e.enumlabel = 'designing') then
    alter type public.order_status add value 'designing';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_status' and e.enumlabel = 'quality_check') then
    alter type public.order_status add value 'quality_check';
  end if;
  if not exists (select 1 from pg_type where typname = 'garment_source') then
    execute 'create type public.garment_source as enum (''from_shop'', ''ship_in'')';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_request_status' and e.enumlabel = 'awaiting_quote') then
    alter type public.order_request_status add value 'awaiting_quote';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_request_status' and e.enumlabel = 'quoted') then
    alter type public.order_request_status add value 'quoted';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_request_status' and e.enumlabel = 'confirmed') then
    alter type public.order_request_status add value 'confirmed';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on e.enumtypid = t.oid
                 where t.typname = 'order_request_status' and e.enumlabel = 'rejected') then
    alter type public.order_request_status add value 'rejected';
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 2. customers: full shipping profile (completed on first login, Phase 1)
-- ----------------------------------------------------------------------------
alter table public.customers
  add column if not exists address        text not null default '',
  add column if not exists city           text not null default '',
  add column if not exists pincode        text not null default '',
  add column if not exists payment_method text not null default '';

-- ----------------------------------------------------------------------------
-- 3. products: storefront attributes
-- ----------------------------------------------------------------------------
alter table public.products
  add column if not exists style             text not null default '',   -- ethnic | western | ''
  add column if not exists stock             integer not null default 0,
  add column if not exists care_instructions  text not null default '',
  add column if not exists turnaround_days   integer not null default 7;

-- ----------------------------------------------------------------------------
-- 4. customizations: per-technique turnaround
-- ----------------------------------------------------------------------------
alter table public.customizations
  add column if not exists turnaround_days integer not null default 10;

-- ----------------------------------------------------------------------------
-- 5. orders: ship-in support, deposit/balance money split, status pipeline
--    status_history: jsonb array of {status, at, note}
--    status_photos:  text[] of public URLs (order-photos bucket)
-- ----------------------------------------------------------------------------
alter table public.orders
  add column if not exists garment_source    public.garment_source not null default 'from_shop',
  add column if not exists ship_in_tracking text not null default '',
  add column if not exists deposit_amount_inr  bigint not null default 0,  -- integer rupees
  add column if not exists balance_amount_inr  bigint not null default 0,  -- integer rupees
  add column if not exists status_photos       text[] not null default '{}',
  add column if not exists status_history      jsonb not null default '[]';

-- ----------------------------------------------------------------------------
-- 6. order_requests: quote lifecycle fields
--    (garment_description from setup.sql serves as the request description)
-- ----------------------------------------------------------------------------
alter table public.order_requests
  add column if not exists product_id      uuid,
  add column if not exists technique       text not null default '',
  add column if not exists color           text not null default '',
  add column if not exists size            text not null default '',
  add column if not exists quote_requested boolean not null default false,
  add column if not exists quoted_price_inr bigint;                      -- nullable, integer rupees

alter table public.order_requests
  add constraint order_requests_product_fk
  foreign key (product_id) references public.products (id) on delete set null;

create index if not exists idx_order_requests_status on public.order_requests (status);

-- ----------------------------------------------------------------------------
-- 7. reviews: who wrote it + images
-- ----------------------------------------------------------------------------
alter table public.reviews
  add column if not exists customer_id uuid,
  add column if not exists images text[] not null default '{}';

alter table public.reviews
  add constraint reviews_customer_fk
  foreign key (customer_id) references public.customers (id) on delete cascade;

create index if not exists idx_reviews_customer on public.reviews (customer_id);

-- ----------------------------------------------------------------------------
-- 8. SECURITY FIXES (review of setup.sql policies):
--    a) customers_update_own let ANY customer UPDATE their own row, including
--       setting role='admin' -> privilege escalation. Re-create it so the
--       customer's role can never change; admins keep a separate policy.
--    b) order_requests_admin_update was misnamed (created by setup.sql with a
--       customer-or-admin check) — customers could edit requests of other
--       customers. Restricted to admins now.
-- ----------------------------------------------------------------------------
drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers
  for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and (role = 'customer' or public.is_admin())
  );

drop policy if exists "customers_admin_update" on public.customers;
create policy "customers_admin_update" on public.customers
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "order_requests_admin_update" on public.order_requests;
create policy "order_requests_admin_update" on public.order_requests
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. Storage buckets for Phase 1+ uploads
--    order-photos:      status pipeline photos (public read so tracking pages
--                       can render them without auth)
--    reference-images:  customer design references (public read)
--    5MB per file / max 5 files per request is enforced on the client.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('order-photos',     'order-photos',     true),
  ('reference-images', 'reference-images', true)
on conflict (id) do nothing;

drop policy if exists "order_photos_public_read" on storage.objects;
create policy "order_photos_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'order-photos');

drop policy if exists "order_photos_admin_write" on storage.objects;
create policy "order_photos_admin_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'order-photos'
    and public.is_admin()
    and (storage.foldername(name))[1] = 'orders'
  );

drop policy if exists "reference_images_public_read" on storage.objects;
create policy "reference_images_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'reference-images');

drop policy if exists "reference_images_customer_write" on storage.objects;
create policy "reference_images_customer_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'reference-images'
    and (storage.foldername(name))[1] = 'customer-uploads'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "reference_images_admin_write" on storage.objects;
create policy "reference_images_admin_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'reference-images'
    and public.is_admin()
    and (storage.foldername(name))[1] = 'reference-images'
  );

-- ----------------------------------------------------------------------------
-- 10. Promote the 3 team members to admin (edit the 3 email addresses, then
--     run just this last block).
-- ----------------------------------------------------------------------------
-- update public.customers c
-- set role = 'admin'
-- from auth.users u
-- where u.id = c.id
--   and u.email in (
--     'founder-one@vegh.studio',
--     'founder-two@vegh.studio',
--     'founder-three@vegh.studio'
--   );

-- Done. Phase 1 app code assumes all of the above columns exist.
