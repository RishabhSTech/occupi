-- Two plans: Direct and Pro. Every business from before keeps all features, so it starts on Pro.
-- The old "founding" column is left in place and no longer read.
alter table subscription add column tier text not null default 'PRO' check (tier in ('DIRECT', 'PRO'));
