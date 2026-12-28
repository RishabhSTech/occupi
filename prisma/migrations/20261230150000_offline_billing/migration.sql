alter table subscription drop column razorpay_subscription_id;
alter table invoice rename column razorpay_payment_id to payment_reference;
alter index invoice_organization_id_razorpay_payment_id_key rename to invoice_organization_id_payment_reference_key;

-- Gapless invoice numbers per financial year. Not a tenant table: one platform-wide counter.
create table invoice_counter (fy text primary key, last integer not null);
revoke all on invoice_counter from public;

create function next_invoice_number(p_fy text) returns integer
  language sql security definer set search_path = public as $$
  insert into invoice_counter (fy, last) values (p_fy, 1)
  on conflict (fy) do update set last = invoice_counter.last + 1
  returning last
$$;
revoke all on function next_invoice_number(text) from public;
grant execute on function next_invoice_number(text) to occupi_app;
