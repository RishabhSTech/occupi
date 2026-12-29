alter table subscription add column paid_properties integer not null default 0;
alter table subscription add constraint subscription_paid_properties_check check (paid_properties >= 0);
-- Businesses already on the old flat Pro plan keep the 10 properties it included.
update subscription set paid_properties = 10 where plan = 'PRO';
