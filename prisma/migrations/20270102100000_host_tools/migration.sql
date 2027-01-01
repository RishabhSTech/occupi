-- Keys the platform admin types into /platform (the AI key and the file storage keys), stored encrypted.
create table platform_setting (
  key text primary key,
  value text not null,
  updated_by text not null,
  updated_at timestamp(3) not null default current_timestamp
);
-- Read and written only through the owner role (src/lib/platform); the app role has no access.
alter table platform_setting enable row level security;
revoke all on platform_setting from public;
revoke all on platform_setting from occupi_app;

-- What a guest needs during the stay. Kept out of the property table so no public listing query can carry it.
create table stay_info (
  property_id text not null,
  organization_id text not null default nullif(current_setting('app.organization_id'::text, true), ''),
  wifi_name text not null default '',
  wifi_password text not null default '',
  arrival_note text not null default '',
  updated_at timestamp(3) not null default current_timestamp,
  primary key (property_id),
  foreign key (organization_id, property_id) references property (organization_id, id) on delete cascade
);
alter table stay_info enable row level security;
alter table stay_info force row level security;
create policy tenant_isolation on stay_info
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on stay_info to occupi_app;

-- Web check-in: each adult's ID on the booking. The number is encrypted by the app; the photo is a storage key.
alter table reservation_guest
  add column id_type text,
  add column id_number_enc text,
  add column id_photo_key text,
  add column checked_in_at timestamp(3);

-- Guest emails need an address to reply to. Where a business has none, use its owner's sign-in email.
alter table organization no force row level security;
alter table membership no force row level security;
update organization o
   set contact_email = u.email
  from (select distinct on (organization_id) organization_id, user_id from membership where role = 'OWNER' order by organization_id, created_at) m
  join app_user u on u.id = m.user_id
 where m.organization_id = o.id and o.contact_email = '' and u.email is not null;
alter table organization force row level security;
alter table membership force row level security;
