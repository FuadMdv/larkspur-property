-- What an office needs to work on these tables every day: sign-in, and room for its own technician.

-- Everybody with an account. For an owner and a tenant `record_id` names their row in `owners` or `tenants`.
create table people (
  id uuid primary key,
  name text not null check (length(name) between 2 and 120),
  role text not null check (role in ('manager', 'owner', 'tenant')),
  record_id text,
  check ((role = 'manager') = (record_id is null))
);
alter table people enable row level security;
revoke all on people from anon, authenticated;

-- Our own technician starts small repairs without a vendor and without an estimate.
alter table orders drop constraint orders_check2;
alter table orders add constraint visit_needs_vendor check (vendor_id is not null or visit_from is null);

-- The order in which rows were added. The app reads them back in it.
alter table owners add column seq bigint generated always as identity;
alter table buildings add column seq bigint generated always as identity;
alter table building_terms add column seq bigint generated always as identity;
alter table tenants add column seq bigint generated always as identity;
alter table vendors add column seq bigint generated always as identity;
alter table vendor_rates add column seq bigint generated always as identity;
alter table orders add column seq bigint generated always as identity;
alter table estimates add column seq bigint generated always as identity;
alter table invoices add column seq bigint generated always as identity;
alter table events add column seq bigint generated always as identity;
alter table equipment add column seq bigint generated always as identity;
alter table month_totals add column seq bigint generated always as identity;

-- ---------- Sign-in ----------

create table accounts (
  person_id uuid primary key references people on delete cascade,
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  password_hash text not null,               -- scrypt, with a salt of its own
  failed_tries integer not null default 0 check (failed_tries >= 0),
  locked_until timestamptz
);

create table sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'), -- the token itself is only in the browser
  person_id uuid not null references accounts on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (person_id);

-- Only the server reads these: there are no policies and no grants.
alter table accounts enable row level security;
alter table sessions enable row level security;
revoke all on accounts, sessions from anon, authenticated;
