-- Larkspur Property: maintenance requests, estimates and invoices.
-- Every signed-in person carries three claims in their token: app_role, person_id and, for a vendor link, order_id.

create type urgency as enum ('emergency', 'urgent', 'routine');
create type estimate_status as enum ('approved', 'waiting_owner', 'declined', 'replaced');
create type invoice_status as enum ('to_check', 'approved', 'held');

create table owners (id text primary key, name text not null, contact text not null, email text not null unique);

create table buildings (
  id text primary key,
  name text not null unique,
  street text not null,
  district text not null,
  owner_id text not null references owners,
  floors int[] not null check (cardinality(floors) > 0 and 0 < all (floors))
);
create index on buildings (owner_id);

-- Apart from buildings, because a vendor may read the address but never the owner's limit.
create table building_terms (
  building_id text primary key references buildings on delete cascade,
  approval_limit_cents int not null check (approval_limit_cents >= 0),
  monthly_budget_cents int not null check (monthly_budget_cents >= 0)
);

create table tenants (
  id text primary key,
  name text not null,
  building_id text not null references buildings,
  unit text not null,
  one_bathroom boolean not null default true,
  unique (building_id, unit)
);

create table vendors (
  id text primary key,
  name text not null unique,
  trades text[] not null check (cardinality(trades) > 0),
  building_ids text[] not null,
  insured_until date not null,
  after_hours boolean not null,
  capacity int not null check (capacity > 0),
  labor_warranty_days int not null check (labor_warranty_days >= 0),
  part_warranty_days int not null check (part_warranty_days >= 0)
);

create table orders (
  id text primary key,
  tenant_id text not null references tenants,
  building_id text not null references buildings,
  unit text not null,
  item text not null,
  problem text not null,
  summary text not null check (char_length(summary) between 3 and 140),
  message text not null check (char_length(message) <= 2000),
  location text,
  may_enter boolean not null,
  pets text,
  photo text,
  source text not null check (source in ('Tenant page', 'Text', 'Email', 'Phone')),
  reported_at timestamptz not null,
  urgency urgency not null,
  urgency_reason text not null,
  due_at timestamptz not null check (due_at > reported_at),
  tenant_caused boolean not null default false,
  vendor_id text references vendors,
  visit_from timestamptz,
  visit_to timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  closed_reason text,
  check ((visit_from is null) = (visit_to is null) and visit_to > visit_from),
  check (vendor_id is not null or (visit_from is null and started_at is null)),
  check (finished_at is null or finished_at >= started_at),
  check (closed_reason is null or started_at is null)
);
create index on orders (building_id, unit, item);
create index on orders (tenant_id);
create index on orders (vendor_id);
create index on orders (due_at) where finished_at is null and closed_reason is null;

create table estimates (
  id text primary key,
  order_id text not null references orders,
  vendor_id text not null references vendors,
  lines jsonb not null check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) > 0),
  sent_at timestamptz not null,
  status estimate_status not null,
  owner_asked_at timestamptz,
  decided_at timestamptz,
  decided_by text check (decided_by in ('rule', 'owner')),
  check (status <> 'waiting_owner' or decided_at is null)
);
-- One estimate counts at a time; the older ones are kept as replaced.
create unique index one_current_estimate on estimates (order_id) where status <> 'replaced';
create index on estimates (vendor_id);

create table invoices (
  id text primary key,
  number text not null,
  order_id text not null unique references orders,
  vendor_id text not null references vendors,
  lines jsonb not null check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) > 0),
  received_at timestamptz not null,
  status invoice_status not null default 'to_check',
  approved_cents int check (approved_cents >= 0),
  decided_at timestamptz,
  note text,
  unique (vendor_id, number),
  check ((status = 'to_check') = (decided_at is null))
);

create table events (
  id text primary key,
  order_id text not null references orders,
  at timestamptz not null,
  actor text not null check (actor in ('Tenant', 'Rules', 'Manager', 'Vendor', 'Owner')),
  text text not null
);
create index on events (order_id, at);

-- ---------- Rules the database keeps even when the app has a bug ----------

create function refuse_change() returns trigger language plpgsql as $$
begin raise exception 'The history can only be added to'; end $$;
create trigger events_are_append_only before update or delete on events for each row execute function refuse_change();

create function check_start() returns trigger language plpgsql as $$
begin
  if new.started_at is not null and not exists (select 1 from estimates where order_id = new.id and status = 'approved') then
    raise exception 'Work cannot start without an approved estimate';
  end if;
  return new;
end $$;
create trigger start_needs_approval before update of started_at on orders for each row execute function check_start();

-- ---------- Who may read what. All changes go through the server, so there are no write policies. ----------

create function claim(name text) returns text language sql stable as
$$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> name $$;

-- These look past row level security on purpose, so that policies on two tables do not call each other in a circle.
create function owns_building(building text) returns boolean language sql stable security definer set search_path = public as
$$ select claim('app_role') = 'owner' and exists (select 1 from buildings where id = building and owner_id = claim('person_id')) $$;

create function may_read_order(target text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from orders o where o.id = target and case claim('app_role')
      when 'manager' then true
      when 'tenant' then o.tenant_id = claim('person_id')
      when 'owner' then owns_building(o.building_id)
      when 'vendor' then o.vendor_id = claim('person_id') and o.id = claim('order_id')
      else false
    end)
$$;

create function link_order_is_in(building text, apartment text) returns boolean language sql stable security definer set search_path = public as $$
  select claim('app_role') = 'vendor' and exists (
    select 1 from orders where id = claim('order_id') and vendor_id = claim('person_id') and building_id = building and (apartment is null or unit = apartment))
$$;

alter table owners enable row level security;
alter table buildings enable row level security;
alter table building_terms enable row level security;
alter table tenants enable row level security;
alter table vendors enable row level security;
alter table orders enable row level security;
alter table estimates enable row level security;
alter table invoices enable row level security;
alter table events enable row level security;

create policy read_owners on owners for select to authenticated
  using (claim('app_role') = 'manager' or (claim('app_role') = 'owner' and id = claim('person_id')));
create policy read_buildings on buildings for select to authenticated
  using (claim('app_role') in ('manager', 'tenant') or owns_building(id) or link_order_is_in(id, null));
create policy read_terms on building_terms for select to authenticated
  using (claim('app_role') = 'manager' or owns_building(building_id));
create policy read_tenants on tenants for select to authenticated
  using (claim('app_role') = 'manager' or (claim('app_role') = 'tenant' and id = claim('person_id')) or link_order_is_in(building_id, unit));
create policy read_vendors on vendors for select to authenticated
  using (claim('app_role') = 'manager' or (claim('app_role') = 'vendor' and id = claim('person_id')));
create policy read_orders on orders for select to authenticated using (may_read_order(id));
-- Money and history: never for tenants, and a vendor sees only their own papers.
create policy read_estimates on estimates for select to authenticated
  using (claim('app_role') <> 'tenant' and may_read_order(order_id) and (claim('app_role') <> 'vendor' or vendor_id = claim('person_id')));
create policy read_invoices on invoices for select to authenticated
  using (claim('app_role') <> 'tenant' and may_read_order(order_id) and (claim('app_role') <> 'vendor' or vendor_id = claim('person_id')));
create policy read_events on events for select to authenticated using (claim('app_role') = 'manager');

grant select on all tables in schema public to authenticated;
