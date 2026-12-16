-- ============================================================================
-- Clothing App — Supabase schema (Phase 0)
-- ----------------------------------------------------------------------------
-- How to run:
--   1. Supabase dashboard → SQL Editor → new query → paste this file → Run.
--   2. Re-running is safe: tables use IF NOT EXISTS, policies drop+recreate,
--      enums are created only if missing, triggers use IF NOT EXISTS.
--   3. After running, promote the founders/admins:
--        UPDATE public.customers SET role = 'admin'
--        WHERE id = '<auth-users-id>';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enums
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('customer', 'admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'order_status') then
    create type public.order_status as enum (
      'pending_payment','paid','in_production','shipped','delivered','cancelled','refund_requested'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'order_request_status') then
    create type public.order_request_status as enum (
      'open','accepted','declined','in_progress','completed'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'revision_status') then
    create type public.revision_status as enum (
      'requested','in_progress','resolved','cancelled'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'order_channel') then
    create type public.order_channel as enum ('ready_made','own_garment');
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 2. Tables
--    Money is ALWAYS integer rupees. Never use numeric/float for money.
-- ----------------------------------------------------------------------------

-- customers mirrors auth.users and carries profile + role for RLS.
create table if not exists public.customers (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  phone       text not null default '',
  role        public.user_role not null default 'customer',
  created_at  timestamptz not null default now()
);

create table if not exists public.products (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  description     text not null default '',
  category        text not null,
  base_price_inr  bigint not null default 0,   -- integer rupees
  image_urls      text[] not null default '{}',
  sizes           text[] not null default '{}',
  is_customizable boolean not null default false,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.customizations (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  type         text not null,                  -- hand-painting | print | embroidery | thread_work | other
  description  text not null default '',
  price_inr    bigint not null default 0,       -- integer rupees
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

create table if not exists public.orders (
  id                   uuid primary key default gen_random_uuid(),
  customer_id          uuid not null references public.customers (id) on delete restrict,
  channel              public.order_channel not null default 'ready_made',
  status               public.order_status not null default 'pending_payment',
  subtotal_inr         bigint not null default 0,   -- integer rupees
  shipping_inr         bigint not null default 0,    -- integer rupees
  total_inr            bigint not null default 0,    -- integer rupees
  shipping_address     text not null default '',
  notes                text not null default '',
  razorpay_payment_id  text not null default '',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Order line items (a customer buys one or more products per order).
create table if not exists public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid not null references public.products (id) on delete restrict,
  size          text not null default '',
  quantity      integer not null default 1 check (quantity > 0),
  unit_price_inr bigint not null default 0          -- integer rupees (snapshot)
);

-- Which customizations apply to which order line item.
create table if not exists public.order_customizations (
  id                uuid primary key default gen_random_uuid(),
  order_item_id     uuid not null references public.order_items (id) on delete cascade,
  customization_id  uuid not null references public.customizations (id) on delete restrict
);

-- Customer ships their OWN garment for customization.
create table if not exists public.order_requests (
  id                   uuid primary key default gen_random_uuid(),
  customer_id          uuid not null references public.customers (id) on delete cascade,
  garment_description  text not null default '',
  image_urls           text[] not null default '{}',
  customization_type   text not null,
  status               public.order_request_status not null default 'open',
  notes                text not null default '',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Post-order change requests (color/pattern/fit) on an order.
create table if not exists public.revisions (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders (id) on delete cascade,
  request_type   text not null,      -- color | pattern | fit | other
  description    text not null default '',
  status         public.revision_status not null default 'requested',
  created_at     timestamptz not null default now(),
  resolved_at    timestamptz
);

-- Testimonials tied to an order (rating 1..5).
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references public.orders (id) on delete cascade,
  rating      integer not null check (rating between 1 and 5),
  comment     text not null default '',
  created_at  timestamptz not null default now()
);

-- Handmade work gallery.
create table if not exists public.showcase (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  caption     text not null default '',
  image_urls  text[] not null default '{}',
  is_featured boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_customizations_product  on public.customizations (product_id);
create index if not exists idx_orders_customer          on public.orders (customer_id);
create index if not exists idx_orders_status            on public.orders (status);
create index if not exists idx_order_items_order        on public.order_items (order_id);
create index if not exists idx_order_items_product      on public.order_items (product_id);
create index if not exists idx_order_cust_order_item    on public.order_customizations (order_item_id);
create index if not exists idx_order_requests_customer  on public.order_requests (customer_id);
create index if not exists idx_revisions_order          on public.revisions (order_id);
create index if not exists idx_reviews_order            on public.reviews (order_id);

-- ----------------------------------------------------------------------------
-- 4. updated_at maintenance
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated on public.products;
create trigger trg_products_updated
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated
before update on public.orders
for each row execute function public.set_updated_at();

drop trigger if exists trg_order_requests_updated on public.order_requests;
create trigger trg_order_requests_updated
before update on public.order_requests
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Auto-create a customer profile row for every new auth user
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.customers (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 6. RLS helper: is the current user an admin?
--    security definer => bypasses RLS so it can read the role without recursion.
-- ----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.customers
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security
--    Rule: customers see their own data; admins see (and manage) everything.
-- ----------------------------------------------------------------------------
alter table public.customers          enable row level security;
alter table public.products           enable row level security;
alter table public.customizations     enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.order_customizations enable row level security;
alter table public.order_requests    enable row level security;
alter table public.revisions         enable row level security;
alter table public.reviews           enable row level security;
alter table public.showcase          enable row level security;

-- ---- customers ----
drop policy if exists "customers_select" on public.customers;
create policy "customers_select" on public.customers
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- inserts happen via the auth trigger; admin may also create rows.
drop policy if exists "customers_admin_insert" on public.customers;
create policy "customers_admin_insert" on public.customers
  for insert to authenticated
  with check (public.is_admin());

-- ---- products (public read, admin write) ----
drop policy if exists "products_select" on public.products;
create policy "products_select" on public.products
  for select to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "products_admin_write" on public.products;
create policy "products_admin_write" on public.products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- customizations (public read, admin write) ----
drop policy if exists "customizations_select" on public.customizations;
create policy "customizations_select" on public.customizations
  for select to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "customizations_admin_write" on public.customizations;
create policy "customizations_admin_write" on public.customizations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- orders (customer reads own; admin reads/writes all) ----
drop policy if exists "orders_select" on public.orders;
create policy "orders_select" on public.orders
  for select to authenticated
  using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "orders_insert" on public.orders;
create policy "orders_insert" on public.orders
  for insert to authenticated
  with check (customer_id = auth.uid() or public.is_admin());

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update" on public.orders
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- order_items (read via owning order; admin writes) ----
drop policy if exists "order_items_select" on public.order_items;
create policy "order_items_select" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.customer_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "order_items_admin_write" on public.order_items;
create policy "order_items_admin_write" on public.order_items
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- order_customizations (read via order_item -> order; admin writes) ----
drop policy if exists "order_customizations_select" on public.order_customizations;
create policy "order_customizations_select" on public.order_customizations
  for select to authenticated
  using (
    exists (
      select 1 from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where oi.id = order_customizations.order_item_id
        and (o.customer_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "order_customizations_admin_write" on public.order_customizations;
create policy "order_customizations_admin_write" on public.order_customizations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- order_requests (customer manages own; admin all) ----
drop policy if exists "order_requests_select" on public.order_requests;
create policy "order_requests_select" on public.order_requests
  for select to authenticated
  using (customer_id = auth.uid() or public.is_admin());

drop policy if exists "order_requests_insert" on public.order_requests;
create policy "order_requests_insert" on public.order_requests
  for insert to authenticated
  with check (customer_id = auth.uid() or public.is_admin());

drop policy if exists "order_requests_admin_update" on public.order_requests;
create policy "order_requests_admin_update" on public.order_requests
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- revisions (customer can request on own order; admin drives status) ----
drop policy if exists "revisions_select" on public.revisions;
create policy "revisions_select" on public.revisions
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = revisions.order_id
        and (o.customer_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "revisions_insert" on public.revisions;
create policy "revisions_insert" on public.revisions
  for insert to authenticated
  with check (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = revisions.order_id and o.customer_id = auth.uid()
    )
  );

drop policy if exists "revisions_admin_update" on public.revisions;
create policy "revisions_admin_update" on public.revisions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- reviews (public read for testimonials; owner/admin can post) ----
drop policy if exists "reviews_select" on public.reviews;
create policy "reviews_select" on public.reviews
  for select to anon, authenticated
  using (true);

drop policy if exists "reviews_insert" on public.reviews;
create policy "reviews_insert" on public.reviews
  for insert to authenticated
  with check (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = reviews.order_id and o.customer_id = auth.uid()
    )
  );

drop policy if exists "reviews_admin_delete" on public.reviews;
create policy "reviews_admin_delete" on public.reviews
  for delete to authenticated
  using (public.is_admin());

-- ---- showcase (public read, admin write) ----
drop policy if exists "showcase_select" on public.showcase;
create policy "showcase_select" on public.showcase
  for select to anon, authenticated
  using (public.is_admin() or true);

drop policy if exists "showcase_admin_write" on public.showcase;
create policy "showcase_admin_write" on public.showcase
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 8. Storage buckets + policies
--    Product & showcase images: public read.
--    Order-request & review images: customer uploads their own, admin reads all.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('products',        'products',       true),
  ('showcase',        'showcase',       true),
  ('order_requests',  'order_requests', false),
  ('reviews',         'reviews',        true)
on conflict (id) do nothing;

drop policy if exists "products_public_read" on storage.objects;
create policy "products_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'products');

drop policy if exists "products_admin_write" on storage.objects;
create policy "products_admin_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'products' and public.is_admin());

drop policy if exists "showcase_public_read" on storage.objects;
create policy "showcase_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'showcase');

drop policy if exists "showcase_admin_write" on storage.objects;
create policy "showcase_admin_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'showcase' and public.is_admin());

drop policy if exists "order_requests_upload_own" on storage.objects;
create policy "order_requests_upload_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'order_requests'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

drop policy if exists "order_requests_read_own" on storage.objects;
create policy "order_requests_read_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'order_requests'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

-- ----------------------------------------------------------------------------
-- Done. Promote your admins, then run `npm run db:gen` style type sync if you
-- adopt the Supabase CLI later (optional).
-- ----------------------------------------------------------------------------
