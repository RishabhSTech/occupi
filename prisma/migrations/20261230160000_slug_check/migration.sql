-- Lets the sign-up form ask "is this address taken?" without being able to read other organizations (row-level security hides them).
create function slug_taken(p_slug text) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization where slug = lower(p_slug))
$$;
revoke all on function slug_taken(text) from public;
grant execute on function slug_taken(text) to occupi_app;
