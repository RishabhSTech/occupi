-- The first property a host puts live is free for its first month. This is when that month ends.
alter table subscription add column free_month_ends_at timestamp(3);

-- One free month per person who owns a business, kept even if the property or business goes.
-- Not a tenant table: it is how a second business of the same host is recognised.
create table free_month_claim (
  user_id text primary key,
  business_id text not null,
  claimed_at timestamp(3) not null default current_timestamp
);
-- Only the app uses it. Row level security keeps every other database role out.
alter table free_month_claim enable row level security;
create policy free_month_claim_app on free_month_claim to occupi_app using (true) with check (true);
grant select, insert on free_month_claim to occupi_app;
