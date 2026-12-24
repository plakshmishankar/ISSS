begin;
create table isss.event_revisions (
 id uuid primary key default gen_random_uuid(),
 slug text not null check(slug ~ '^[a-z][a-z0-9-]{0,59}$'),
 title text not null check(length(btrim(title)) between 1 and 150),
 description text not null check(length(btrim(description)) between 1 and 4000),
 venue text not null check(length(btrim(venue)) between 1 and 200),
 starts timestamptz not null,
 ends timestamptz not null check(ends>starts),
 sponsors text not null default '' check(length(sponsors)<=1200),
 budget numeric(12,2) check(budget>=0),
 registration_open boolean not null default false,
 state text not null default 'draft' check(state in ('draft','published','superseded','withdrawn')),
 author uuid not null,
 created timestamptz not null default now()
);
create unique index event_one_public_revision on isss.event_revisions(slug) where state='published';
create table isss.event_audit (
 revision uuid not null references isss.event_revisions,
 actor uuid not null,
 action text not null,
 at_time timestamptz not null default now()
);
create trigger immutable before update or delete or truncate on isss.event_audit
for each statement execute function isss.immutable();
create table isss.event_requests (
 id uuid primary key default gen_random_uuid(),
 revision uuid not null references isss.event_revisions,
 kind text not null check(kind in ('registration','venue')),
 name text not null check(length(btrim(name)) between 1 and 120),
 email text not null check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 created timestamptz not null default now(),
 unique(revision,kind,email)
);
alter table isss.event_revisions enable row level security;
alter table isss.event_audit enable row level security;
alter table isss.event_requests enable row level security;

create function public.isss_events() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'slug',slug,'title',title,
 'description',description,'venue',venue,'starts',starts,'ends',ends,'sponsors',sponsors,
 'registration_open',registration_open and starts>now()) order by starts),'[]'::jsonb)
 from isss.event_revisions where state='published'
$$;

create function public.isss_event_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can('iss','events.view') then raise exception 'Denied'; end if;
 return coalesce((select jsonb_agg(r order by created desc) from isss.event_revisions r),'[]'::jsonb);
end $$;

create function public.isss_event_write(action text, payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare r isss.event_revisions;
begin
 if not public.isss_can('iss','events.view') then raise exception 'Denied'; end if;
 if action='save' then
   if not public.isss_can('iss',case when exists(select from isss.event_revisions where slug=payload->>'slug') then 'events.edit' else 'events.create' end)
   then raise exception 'Denied'; end if;
   insert into isss.event_revisions(slug,title,description,venue,starts,ends,sponsors,budget,registration_open,author)
   values(payload->>'slug',payload->>'title',payload->>'description',payload->>'venue',
   (payload->>'starts')::timestamptz,(payload->>'ends')::timestamptz,coalesce(payload->>'sponsors',''),
   (payload->>'budget')::numeric,coalesce((payload->>'registration_open')::boolean,false),auth.uid())
   returning * into r;
 elsif action in ('publish','withdraw') and public.isss_can('iss','events.publish') then
   -- Serialize the publication pointer and registrations within the trust.
   perform 1 from isss.organisations where code='iss' for update;
   select * into strict r from isss.event_revisions where id=(payload->>'id')::uuid for update;
   if action='publish' and r.state='draft' then
     update isss.event_revisions set state='superseded' where slug=r.slug and state='published';
     update isss.event_revisions set state='published' where id=r.id;
   elsif action='withdraw' and r.state='published' then
     update isss.event_revisions set state='withdrawn' where id=r.id;
   else raise exception 'Stale event revision'; end if;
 else raise exception 'Denied'; end if;
 insert into isss.event_audit(revision,actor,action) values(r.id,auth.uid(),action);
 return r.id;
end $$;

create function public.isss_event_request(event_id uuid, request_kind text, applicant text, contact text)
returns void language plpgsql security definer set search_path='' as $$
declare r isss.event_revisions;
begin
 select * into strict r from isss.event_revisions where id=event_id for share;
 if r.state<>'published' or r.starts<=now() or request_kind not in ('registration','venue')
 or (request_kind='registration' and not r.registration_open) then
   raise exception 'This event is not accepting that request';
 end if;
 -- Private intake only: no booking, finance, or membership writes.
 insert into isss.event_requests(revision,kind,name,email) values(event_id,request_kind,btrim(applicant),lower(btrim(contact)))
 on conflict(revision,kind,email) do nothing;
end $$;
revoke all on function public.isss_events(), public.isss_event_admin(), public.isss_event_write(text,jsonb),
 public.isss_event_request(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.isss_events(),public.isss_event_request(uuid,text,text,text) to anon,authenticated;
grant execute on function public.isss_event_admin(),public.isss_event_write(text,jsonb) to authenticated;
commit;
