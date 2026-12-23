begin;
create table isss.revisions (
 org text not null default 'iss' check(org='iss'),
 id uuid default gen_random_uuid(), slug text not null check(slug ~ '^[a-z][a-z0-9-]{0,59}$' and slug not in ('admin','assets')),
 locale text not null check(locale in ('en','ta')),
 title text not null check(length(trim(title)) between 1 and 150),
 summary text not null check(length(trim(summary)) between 1 and 350),
 blocks jsonb not null, author uuid not null, reviewer uuid,
 created timestamptz not null default clock_timestamp(),
 state text not null default 'draft' check(state in ('draft','review','approved','published','withdrawn','archived')),
 starts timestamptz, expires timestamptz,
 primary key(org,id), foreign key(org,author) references isss.assignments,
 foreign key(org,reviewer) references isss.assignments,
 check(reviewer<>author), check(expires>starts),
 check(state<>'published' or (reviewer is not null and starts is not null))
);
create index revision_lookup on isss.revisions(slug,locale,starts desc);
create table isss.content_log(
 org text not null default 'iss', revision uuid not null, actor uuid not null,
 action text not null, at_time timestamptz not null default clock_timestamp(),
 foreign key(org,revision) references isss.revisions, foreign key(org,actor) references isss.assignments
);
alter table isss.revisions enable row level security;
alter table isss.content_log enable row level security;
revoke all on isss.revisions,isss.content_log from public,anon,authenticated;
create trigger immutable before update or delete or truncate on isss.content_log for each statement execute function isss.immutable();

-- Rank before filtering so that an expired or withdrawn replacement cannot resurrect its predecessor.
create view isss.live_pages with (security_invoker=true) as
 select slug,locale,title,summary,blocks,expires from (
 select distinct on (slug,locale) * from isss.revisions
 where starts<=now() and reviewer is not null order by slug,locale,starts desc,created desc
 ) latest where state='published' and (expires is null or expires>now());

create function public.isss_page(page_slug text,lang text) returns jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(p) from isss.live_pages p where slug=page_slug and locale=lang
$$;
create function public.isss_revisions() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can('iss','content.view') then raise exception 'Denied'; end if;
 return coalesce((select jsonb_agg(r order by created desc) from isss.revisions r),'[]'::jsonb);
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('isss-content','isss-content',false,5242880,array['image/png','image/jpeg','application/pdf']);
create policy isss_upload on storage.objects for insert to authenticated with check(
 bucket_id='isss-content' and name ~ '^[0-9a-f-]{36}[.](png|jpg|pdf)$'
 and public.isss_can('iss','content.view') and (public.isss_can('iss','content.create') or public.isss_can('iss','content.edit'))
);
-- No browser SELECT or signed URL creation. The media function checks this on every read.
create function public.isss_media_allowed(asset text) returns boolean
language sql stable security definer set search_path='' as $$
 select asset ~ '^[0-9a-f-]{36}[.](png|jpg|pdf)$' and (
 (auth.uid() is not null and public.isss_can('iss','content.view')) or
 exists(select from isss.live_pages p,jsonb_array_elements(p.blocks) b
 where b->>'kind' in ('image','document') and b->>'url'=asset))
$$;

create function public.isss_content(action text, payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare r isss.revisions; b jsonb; k text; u text; start_at timestamptz; end_at timestamptz;
begin
 if not public.isss_can('iss','content.view') then raise exception 'Denied'; end if;
 if action='save' then
  if not public.isss_can('iss',case when exists(select from isss.revisions where slug=payload->>'slug' and locale=payload->>'locale')
    then 'content.edit' else 'content.create' end) then raise exception 'Denied'; end if;
  if jsonb_typeof(payload->'blocks') is distinct from 'array' or jsonb_array_length(payload->'blocks') not between 1 and 40
   or octet_length(payload::text)>100000 then raise exception 'Invalid blocks'; end if;
  for b in select jsonb_array_elements(payload->'blocks') loop
   k:=b->>'kind'; u:=b->>'url';
   if k is null or k not in ('heading','text','image','document','link','video')
    or jsonb_typeof(b->'text') is distinct from 'string' or length(trim(b->>'text')) not between 1 and 8000
    or jsonb_typeof(b->'url') is distinct from 'string' or b-array['text','kind','url']<>'{}'::jsonb
    or (k in ('heading','text') and u<>'')
    or (k='link' and u !~ '^https://[a-zA-Z0-9.-]+(/[a-zA-Z0-9_./?&=%+#~-]*)?$')
    or (k='video' and u !~ '^https://www[.]youtube-nocookie[.]com/embed/[A-Za-z0-9_-]{11}$')
    or (k='image' and u !~ '^[0-9a-f-]{36}[.](jpg|png)$')
    or (k='document' and u !~ '^[0-9a-f-]{36}[.]pdf$')
    or (k in ('image','document') and not exists(select from storage.objects where bucket_id='isss-content' and name=u))
   then raise exception 'Invalid block'; end if;
  end loop;
  insert into isss.revisions(slug,locale,title,summary,blocks,author)
  values(payload->>'slug',payload->>'locale',payload->>'title',payload->>'summary',payload->'blocks',auth.uid()) returning * into r;
 else
  select * into strict r from isss.revisions where id=(payload->>'id')::uuid for update;
  if action='review' and r.state='draft' and (public.isss_can('iss','content.edit') or
   (r.author=auth.uid() and public.isss_can('iss','content.create'))) then r.state:='review';
  elsif action='approve' and r.state='review' and r.author<>auth.uid() and public.isss_can('iss','content.approve')
   then r.state:='approved'; r.reviewer:=auth.uid();
  elsif action='reject' and r.state='review' and r.author<>auth.uid() and public.isss_can('iss','content.reject')
   then r.state:='draft';
  elsif action='publish' and r.state='approved' and public.isss_can('iss','content.publish') then
   start_at:=greatest(now(),(payload->>'starts')::timestamptz); end_at:=(payload->>'expires')::timestamptz;
   if end_at<=start_at then raise exception 'Invalid window'; end if;
   r.starts:=start_at; r.expires:=end_at; r.state:='published';
  elsif action='withdraw' and r.state='published' and public.isss_can('iss','content.publish') then
   if r.starts>now() then r.starts:=null; end if;
   r.state:='withdrawn';
  elsif action='archive' and r.state not in ('published','archived') and public.isss_can('iss','content.publish') then
   r.state:='archived';
  else raise exception 'Denied or stale revision'; end if;
  update isss.revisions set state=r.state,reviewer=r.reviewer,starts=r.starts,expires=r.expires where id=r.id;
 end if;
 insert into isss.content_log(revision,actor,action) values(r.id,auth.uid(),action);
 return r.id;
end $$;
revoke all on function public.isss_content(text,jsonb),public.isss_revisions() from public,anon;
grant execute on function public.isss_content(text,jsonb),public.isss_revisions() to authenticated;
grant execute on function public.isss_page(text,text),public.isss_media_allowed(text) to anon,authenticated;
commit;
