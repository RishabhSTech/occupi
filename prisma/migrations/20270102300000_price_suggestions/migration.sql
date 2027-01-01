-- What a host did with a suggested price, so a skipped one stays away and used ones can be counted later.
create table price_choice (
  property_id text not null,
  organization_id text not null default nullif(current_setting('app.organization_id'::text, true), ''),
  date date not null,
  action text not null check (action in ('USED', 'SKIPPED')),
  price decimal(12,2) not null,
  reason text not null default '',
  created_at timestamp(3) not null default current_timestamp,
  primary key (property_id, date),
  foreign key (organization_id, property_id) references property (organization_id, id) on delete cascade
);
alter table price_choice enable row level security;
alter table price_choice force row level security;
create policy tenant_isolation on price_choice
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on price_choice to occupi_app;

-- Holidays this business does not want price suggestions for.
alter table organization add column off_holidays text[] not null default '{}';
