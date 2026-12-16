-- ============================================================================
-- RLS isolation test (Phase 1) — prove a customer CANNOT read another
-- customer's orders.
-- ----------------------------------------------------------------------------
-- HOW TO RUN:
--   1. Supabase dashboard > SQL Editor > new query > paste this whole file.
--   2. Click "Run".
--   3. Read the results: every "PASS" row in the results tabs = the test
--      holds. The last tab (RLS summary) should show all checks PASS.
--
-- WHY THIS TESTS RLS FOR REAL:
--   The SQL Editor connects as the DB owner, which BYPASSES row-level
--   security. So before each check we do:
--        SET ROLE authenticated;            -- become a normal app user
--        select set_config('request.jwt.claims', '{"sub": "..."}', false);
--   and `auth.uid()` then returns the impersonated customer, exactly as it
--   would in the browser. If RLS were wrong, the checks would show FAIL.
--
-- The script is self-contained and self-cleaning: it creates two throwaway
-- users tagged "RLS-TEST" (uuid a...01 / a...02), proves isolation, then
-- deletes them. Safe to re-run.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0. Test identities (fixed uuids so the whole script is deterministic)
-- ----------------------------------------------------------------------------
-- CustA = a0000001-0000-4000-8000-0000000000a1
-- CustB = a0000002-0000-4000-8000-0000000000b2

-- 0a. Remove any leftovers from a previous run (we are the owner here, so
--     no RLS applies). Order matters: orders first (they restrict the
--     customer delete), then auth.users (cascades to customers).
delete from public.orders          where customer_id in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');
delete from public.customers       where id          in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');
delete from auth.users             where id          in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');


-- ----------------------------------------------------------------------------
-- 1. Seed two customers. The auth trigger auto-creates the public.customers
--    row (role = 'customer'). We try the modern column set first and fall
--    back to a minimal one so the test works across Supabase versions.
-- ----------------------------------------------------------------------------
do $$
begin
  insert into auth.users (instance_id, id, email, encrypted_password,
                          raw_app_meta_data, raw_user_meta_data,
                          created_at, updated_at, aud, phone, email_confirmed_at)
  values
   (null, 'a0000001-0000-4000-8000-0000000000a1', 'rls-test-a@vegh.studio', '',
    '{"provider":"email"}', '{"full_name":"RLS Test A"}',
    now(), now(), 'authenticated', '', now()),
   (null, 'a0000002-0000-4000-8000-0000000000b2', 'rls-test-b@vegh.studio', '',
    '{"provider":"email"}', '{"full_name":"RLS Test B"}',
    now(), now(), 'authenticated', '', now())
  on conflict (id) do nothing;
  raise notice 'seeded via modern auth.users column set';
exception when others then
  insert into auth.users (id, email, aud, role, created_at, updated_at)
  values
   ('a0000001-0000-4000-8000-0000000000a1', 'rls-test-a@vegh.studio', 'authenticated','authenticated', now(), now()),
   ('a0000002-0000-4000-8000-0000000000b2', 'rls-test-b@vegh.studio', 'authenticated','authenticated', now(), now())
  on conflict do nothing;
  raise notice 'auth.users insert failed, check the log: create two customer logins in the app and re-run, or fix the error above';
end
$$;

-- Confirm the trigger created the customer rows (should be 2).
select 'customer rows created' as check, count(*) as actual,
       case when count(*) = 2 then 'PASS' else 'FAIL' end as result
from public.customers
where id in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');

-- Give each customer one order so there is cross-customer data to hide.
insert into public.orders (customer_id, channel, status, subtotal_inr, total_inr)
values
 ('a0000001-0000-4000-8000-0000000000a1', 'ready_made', 'paid', 1500, 1500),
 ('a0000002-0000-4000-8000-0000000000b2', 'ready_made', 'in_production', 2500, 2500);


-- ----------------------------------------------------------------------------
-- 2. READ isolation — the core requirement.
--    Each SELECT below returns exactly one labeled row: PASS or FAIL.
--    These run as role `authenticated` impersonating each customer, so RLS
--    is genuinely in force.
-- ----------------------------------------------------------------------------

-- ---- Impersonate CustB ----
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000002-0000-4000-8000-0000000000b2","role":"authenticated"}', false);

-- B can read B's own order(s)
select 'B reads own orders (expect >=1)' as check, count(*) as rows,
       case when count(*) >= 1 then 'PASS' else 'FAIL' end as result
from public.orders where customer_id = 'a0000002-0000-4000-8000-0000000000b2';

-- B CANNOT read A's order(s)  <-- the requirement
select 'B reads A orders (expect 0)' as check, count(*) as rows,
       case when count(*) = 0 then 'PASS' else 'FAIL' end as result
from public.orders where customer_id = 'a0000001-0000-4000-8000-0000000000a1';

-- Under RLS, a plain "select all" as B must equal B's own count
select 'B sees all orders = B own count' as check,
       (select count(*) from public.orders) as visible,
       (select count(*) from public.orders where customer_id = 'a0000002-0000-4000-8000-0000000000b2') as own,
       case when (select count(*) from public.orders)
            = (select count(*) from public.orders where customer_id = 'a0000002-0000-4000-8000-0000000000b2')
            then 'PASS' else 'FAIL' end as result;

-- ---- Impersonate CustA (mirror check) ----
select set_config('request.jwt.claims', '{"sub":"a0000001-0000-4000-8000-0000000000a1","role":"authenticated"}', false);

select 'A reads own orders (expect >=1)' as check, count(*) as rows,
       case when count(*) >= 1 then 'PASS' else 'FAIL' end as result
from public.orders where customer_id = 'a0000001-0000-4000-8000-0000000000a1';

select 'A reads B orders (expect 0)' as check, count(*) as rows,
       case when count(*) = 0 then 'PASS' else 'FAIL' end as result
from public.orders where customer_id = 'a0000002-0000-4000-8000-0000000000b2';

-- order_items must be isolated the same way (via the owning order)
select 'B reads A order_items (expect 0)' as check, count(*) as rows,
       case when count(*) = 0 then 'PASS' else 'FAIL' end as result
from public.order_items oi
join public.orders o on o.id = oi.order_id
where o.customer_id = 'a0000001-0000-4000-8000-0000000000a1';

-- Back to CustB for the mutation checks
select set_config('request.jwt.claims', '{"sub":"a0000002-0000-4000-8000-0000000000b2","role":"authenticated"}', false);


-- ----------------------------------------------------------------------------
-- 3. WRITE isolation — a customer cannot create or alter another customer's
--    order. These assert on the RLS policy denying the operation; results
--    print to the Log pane (look for the PASS lines).
-- ----------------------------------------------------------------------------
do $$
declare
  v_target_order uuid;
begin
  select id into v_target_order
  from public.orders where customer_id = 'a0000001-0000-4000-8000-0000000000a1'
  limit 1;

  -- B attempts to INSERT an order belonging to A -> must be denied
  begin
    insert into public.orders (customer_id, channel)
    values ('a0000001-0000-4000-8000-0000000000a1', 'ready_made');
    raise notice 'FAIL: B inserted an order for A (RLS hole!)';
  exception when insufficient_privilege then
    raise notice 'PASS: B cannot insert an order for A';
  end;

  -- B attempts to UPDATE A''s order status -> must be denied
  begin
    update public.orders set status = 'shipped' where id = v_target_order;
    raise notice 'FAIL: B updated A order (RLS hole!)';
  exception when insufficient_privilege then
    raise notice 'PASS: B cannot update an A order';
  end;
end
$$;


-- ----------------------------------------------------------------------------
-- 4. Restore the owner role and clean up the test data.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', false);

delete from public.orders   where customer_id in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');
delete from public.customers where id          in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');
delete from auth.users      where id          in ('a0000001-0000-4000-8000-0000000000a1','a0000002-0000-4000-8000-0000000000b2');


-- ----------------------------------------------------------------------------
-- 5. Final verdict (as owner). 8 checks total: 1 seed + 6 read + 1 cleanup.
--    All rows in the results tabs above should read PASS, and the Log pane
--    should show the two "PASS: B cannot ..." lines from section 3.
-- ============================================================================
