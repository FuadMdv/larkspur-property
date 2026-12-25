-- What vendors billed in each closed month and how much of it was held back. The home screen compares the year with it.

create table month_totals (
  id text primary key check (id ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  billed_cents int not null check (billed_cents >= 0),
  held_cents int not null check (held_cents between 0 and billed_cents)
);

alter table month_totals enable row level security;

-- Totals across all owners, so only the manager reads them.
create policy read_month_totals on month_totals for select to authenticated using (claim('app_role') = 'manager');

grant select on month_totals to authenticated;
