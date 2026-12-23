begin;
create schema isss;
revoke all on schema isss from public, anon, authenticated;
create table isss.organisations (
 code text primary key, modules text[] not null
);
insert into isss.organisations values
 ('iss','{members,programmes,events,finance,content}'),
 ('pap','{calendar,bookings,customers,finance}');
create table isss.accounts (
 id uuid primary key references auth.users(id), active boolean not null default true
);
create table isss.assignments (
 org text references isss.organisations, person uuid references isss.accounts,
 status text not null check(status in ('active','suspended','inactive')),
 rights text[] not null default '{}', delegable text[] not null default '{}',
 version integer not null default 1, primary key(org,person),
 check(delegable <@ rights)
);
create table isss.history (
 id bigint generated always as identity primary key,
 at_time timestamptz not null default now(), org text not null references isss.organisations,
 actor uuid, target uuid not null, reason text not null, prior jsonb, updated jsonb not null
);
alter table isss.organisations enable row level security;
alter table isss.accounts enable row level security;
alter table isss.assignments enable row level security;
alter table isss.history enable row level security;

create function isss.catalog(scope text) returns text[] language sql stable set search_path='' as $$
 select array['users.manage','audit.view','settings.manage'] ||
 array(select m||'.'||a from isss.organisations o, unnest(o.modules) m,
 unnest(array['view','create','edit','approve','reject','execute','reverse','cancel','print','export','publish']) a
 where o.code=scope and (a<>'publish' or m in ('content','events')))
$$;
create function public.isss_can(scope text, capability text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from isss.assignments g join isss.accounts p on p.id=g.person
 join auth.users u on u.id=p.id where g.org=scope and g.person=auth.uid()
 and auth.jwt()->>'aal'='aal2' and p.active and g.status='active'
 and (u.banned_until is null or u.banned_until<=now()) and u.deleted_at is null
 and capability=any(g.rights) and capability=any(isss.catalog(scope)))
$$;

create function public.isss_context() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('org',g.org,'rights',g.rights,
 'delegable',g.delegable,'catalog',isss.catalog(g.org),
 'people',case when public.isss_can(g.org,'users.manage') then
 (select jsonb_agg(to_jsonb(t)||jsonb_build_object('email',u.email,'enabled',p.active))
 from isss.assignments t join auth.users u on u.id=t.person join isss.accounts p on p.id=t.person where t.org=g.org) end,
 'history',case when public.isss_can(g.org,'audit.view') then
 (select jsonb_agg(h order by h.id desc) from (select * from isss.history where org=g.org order by id desc limit 100) h) end
 ) order by g.org),'[]'::jsonb)
 from isss.assignments g where g.person=auth.uid()
 and exists(select from unnest(g.rights) c where public.isss_can(g.org,c))
$$;

-- Provision a disabled, unprivileged assignment. Never overwrite an existing one.
create function public.isss_attach(scope text, address text) returns void
language plpgsql security definer set search_path='' as $$
declare who uuid; added isss.assignments;
begin
 perform 1 from isss.organisations where code=scope for update;
 if not public.isss_can(scope,'users.manage') then raise exception 'Denied'; end if;
 select id into strict who from auth.users where lower(email)=lower(trim(address)) and deleted_at is null;
 if who=auth.uid() then raise exception 'Self assignment'; end if;
 insert into isss.accounts(id) values(who) on conflict do nothing;
 insert into isss.assignments(org,person,status) values(scope,who,'inactive') returning * into added;
 insert into isss.history(org,actor,target,reason,updated) values(scope,auth.uid(),who,'Account linked',to_jsonb(added));
end $$;

create function public.isss_change(scope text, subject uuid, expected integer, state text,
 permissions text[], delegation text[], note text) returns void
language plpgsql security definer set search_path='' as $$
declare previous isss.assignments; revised isss.assignments; allowed text[];
begin
 perform 1 from isss.organisations where code=scope for update;
 if not public.isss_can(scope,'users.manage') or subject=auth.uid()
 or nullif(trim(note),'') is null or length(note)>500 then raise exception 'Denied'; end if;
 select delegable into strict allowed from isss.assignments where org=scope and person=auth.uid();
 select * into strict previous from isss.assignments where org=scope and person=subject for update;
 if previous.version is distinct from expected or not previous.rights <@ allowed
 or not permissions <@ allowed or not permissions <@ isss.catalog(scope)
 or not delegation <@ permissions then raise exception 'Conflict or forbidden grant'; end if;
 update isss.assignments set status=state,rights=permissions,delegable=delegation,version=version+1
 where org=scope and person=subject returning * into revised;
 if not exists(select from isss.assignments g join isss.accounts p on p.id=g.person
 where g.org=scope and p.active and g.status='active' and 'users.manage'=any(g.rights))
 then raise exception 'Last manager'; end if;
 insert into isss.history(org,actor,target,reason,prior,updated)
 values(scope,auth.uid(),subject,trim(note),to_jsonb(previous),to_jsonb(revised));
end $$;

-- Operator only. Invoke once per organisation after independently verifying the owner.
create function isss.bootstrap(scope text, owner_id uuid) returns void language plpgsql set search_path='' as $$
declare added isss.assignments;
begin
 perform 1 from isss.organisations where code=scope for update;
 if exists(select from isss.assignments where org=scope) or not exists
 (select from auth.users where id=owner_id and email_confirmed_at is not null and deleted_at is null)
 then raise exception 'Bootstrap unavailable'; end if;
 insert into isss.accounts(id) values(owner_id) on conflict do nothing;
 insert into isss.assignments(org,person,status,rights,delegable)
 values(scope,owner_id,'active',isss.catalog(scope),isss.catalog(scope)) returning * into added;
 insert into isss.history(org,target,reason,updated) values(scope,owner_id,'Operator bootstrap',to_jsonb(added));
end $$;
revoke all on all functions in schema isss from public,anon,authenticated;
revoke all on function public.isss_context(), public.isss_can(text,text), public.isss_attach(text,text),
 public.isss_change(text,uuid,integer,text,text[],text[],text) from public,anon;
grant execute on function public.isss_context(), public.isss_can(text,text), public.isss_attach(text,text),
 public.isss_change(text,uuid,integer,text,text[],text[],text) to authenticated;
commit;
