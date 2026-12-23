begin;
create table isss.auth_policy (
  singleton boolean primary key default true check (singleton),
  require_mfa boolean not null default true
);
insert into isss.auth_policy default values;
alter table isss.auth_policy enable row level security;

create function public.isss_login_policy() returns boolean
language sql stable security definer set search_path='' as $$
 select require_mfa from isss.auth_policy where singleton
$$;
revoke all on function public.isss_login_policy() from public, anon;
grant execute on function public.isss_login_policy() to authenticated;

create or replace function public.isss_can(scope text, capability text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from isss.assignments g join isss.accounts p on p.id=g.person
 join auth.users u on u.id=p.id where g.org=scope and g.person=auth.uid()
 and (auth.jwt()->>'aal'='aal2'
      or (auth.jwt()->>'aal'='aal1' and public.isss_login_policy() is false))
 and p.active and g.status='active'
 and (u.banned_until is null or u.banned_until<=now()) and u.deleted_at is null
 and (u.raw_app_meta_data->>'isss_temporary_password') is distinct from 'true'
 and capability=any(g.rights) and capability=any(isss.catalog(scope)))
$$;

-- GoTrue writes the password hash; never read it into application code or logs.
create function isss.clear_temporary_password() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.raw_app_meta_data->>'isss_temporary_password' = 'true'
    and new.encrypted_password is distinct from old.encrypted_password then
   new.raw_app_meta_data := new.raw_app_meta_data - 'isss_temporary_password';
 end if;
 return new;
end $$;
revoke all on function isss.clear_temporary_password() from public, anon, authenticated;
create trigger isss_password_changed before update of encrypted_password on auth.users
for each row execute function isss.clear_temporary_password();

-- Reuse the scoped grant checks and audit events, reverting every assignment if any fails.
create function public.isss_provision(subject uuid, address text, grants jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item record;
begin
 if jsonb_typeof(grants) is distinct from 'object' or grants='{}'::jsonb
 or not exists(select from auth.users where id=subject and lower(email)=lower(address)
 and raw_app_meta_data->>'isss_temporary_password'='true')
 then raise exception 'Invalid provisioning request'; end if;
 for item in select key, value from jsonb_each(grants) order by key loop
   perform public.isss_attach(item.key,address);
   perform public.isss_change(item.key,subject,1,'active',
     array(select jsonb_array_elements_text(item.value)), '{}'::text[], 'Administrator provisioned account');
 end loop;
end $$;
revoke all on function public.isss_provision(uuid,text,jsonb) from public, anon;
grant execute on function public.isss_provision(uuid,text,jsonb) to authenticated;
commit;
