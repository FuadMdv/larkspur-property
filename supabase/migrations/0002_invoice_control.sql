-- Invoice control: usual prices, repeat repairs and warranties need agreed rates, equipment, and room for a second bill.

create table vendor_rates (
  id text primary key,
  vendor_id text not null references vendors on delete cascade,
  code text not null,
  after_hours boolean not null default false,
  unit_cents int not null check (unit_cents >= 0),
  unique (vendor_id, code, after_hours)
);

create table equipment (
  id text primary key,
  building_id text not null references buildings,
  unit text not null,
  item text not null,
  maker text not null,
  model text not null,
  installed_on date not null,
  labor_until date not null check (labor_until >= installed_on),
  parts_until date not null check (parts_until >= installed_on),
  replacement_cents int not null check (replacement_cents > 0),
  order_id text references orders,
  unique (building_id, unit, item, installed_on)
);
create index on equipment (order_id);

-- A second bill for a job used to be refused here, so nobody saw it. Now it is stored and questioned next to the first.
alter table invoices drop constraint invoices_order_id_key;
alter table invoices drop constraint invoices_vendor_id_number_key;
create index on invoices (order_id);
create index on invoices (vendor_id, number);

-- What the check had found at the moment of the decision. Approving anything but a plain overrun needs a written reason.
alter table invoices add column flags text[] not null default '{}'
  check (flags <@ array['over_estimate', 'repeat', 'warranty', 'price', 'duplicate']);
alter table invoices add constraint questioned_needs_reason
  check (status <> 'approved' or flags <@ array['over_estimate'] or char_length(btrim(coalesce(note, ''))) >= 3);

alter table vendor_rates enable row level security;
alter table equipment enable row level security;

-- A vendor reads their own rates and nobody else's. Owners do not negotiate them, so they do not see them.
create policy read_rates on vendor_rates for select to authenticated
  using (claim('app_role') = 'manager' or (claim('app_role') = 'vendor' and vendor_id = claim('person_id')));
create policy read_equipment on equipment for select to authenticated
  using (claim('app_role') = 'manager' or owns_building(building_id));

grant select on vendor_rates, equipment to authenticated;
