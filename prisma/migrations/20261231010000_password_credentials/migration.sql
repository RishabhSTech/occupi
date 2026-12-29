create table password_credential (
  user_id         text not null,
  hash            text not null,
  failed_attempts integer not null default 0,
  locked_until    timestamp(3),
  updated_at      timestamp(3) not null default current_timestamp,
  constraint password_credential_pkey primary key (user_id),
  constraint password_credential_user_id_fkey foreign key (user_id) references app_user (id) on delete cascade on update cascade
);
grant select, insert, update, delete on password_credential to occupi_app;
