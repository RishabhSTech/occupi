-- The month-end statement email: whether the business wants it, and the last month already handled.
alter table organization
  add column statement_email boolean not null default true,
  add column statement_sent_month text not null default '';
