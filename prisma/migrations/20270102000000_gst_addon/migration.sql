-- GST is a paid add-on. Without it no GST is added to guest prices and no guest invoice is issued.
alter table subscription add column gst_addon boolean not null default false;

-- What a host's GST invoice to a guest must carry, besides the GSTIN the organization already has.
alter table organization add column legal_name text not null default '';
alter table organization add column gst_address text not null default '';

-- Invoices a host issues to guests. Kept as written: no link to the booking row, so removing a booking keeps its invoice.
create table guest_invoice (
  id text primary key,
  organization_id text not null default nullif(current_setting('app.organization_id'::text, true), ''::text) references organization(id) on delete cascade on update cascade,
  reservation_id text not null,
  number text not null,
  financial_year text not null,
  sequence integer not null,
  data jsonb not null,
  issued_at timestamp(3) not null
);
create unique index guest_invoice_organization_id_reservation_id_key on guest_invoice (organization_id, reservation_id);
create unique index guest_invoice_organization_id_financial_year_sequence_key on guest_invoice (organization_id, financial_year, sequence);

alter table guest_invoice enable row level security;
alter table guest_invoice force row level security;
create policy tenant_isolation on guest_invoice
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
-- Insert and read only: an issued invoice is never edited.
grant select, insert on guest_invoice to occupi_app;
