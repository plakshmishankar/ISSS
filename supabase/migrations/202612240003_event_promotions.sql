begin;
alter table isss.event_revisions
 add column header text not null default '' check(length(header)<=100),
 add column logo text check(logo ~ '^[0-9a-f-]{36}[.](png|jpg)$'),
 add column gallery text[] not null default '{}' check(cardinality(gallery)<=8);

create or replace function public.isss_events() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'slug',slug,'title',title,
 'description',description,'venue',venue,'starts',starts,'ends',ends,'sponsors',sponsors,
 'header',header,'logo',logo,'gallery',case when ends<=now() then gallery else '{}'::text[] end,
 'registration_open',registration_open and starts>now()) order by starts),'[]'::jsonb)
 from isss.event_revisions where state='published'
$$;

create or replace function public.isss_event_write(action text, payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare r isss.event_revisions; photos text[]; image text;
begin
 if not public.isss_can('iss','events.view') then raise exception 'Denied'; end if;
 if action='save' then
   if not public.isss_can('iss',case when exists(select from isss.event_revisions where slug=payload->>'slug') then 'events.edit' else 'events.create' end)
   then raise exception 'Denied'; end if;
   photos:=array(select jsonb_array_elements_text(coalesce(payload->'gallery','[]'::jsonb)));
   if cardinality(photos)>8 then raise exception 'Too many gallery images'; end if;
   foreach image in array array_remove(array_prepend(nullif(payload->>'logo',''),photos),null) loop
     if image !~ '^[0-9a-f-]{36}[.](png|jpg)$' or not exists(
       select from storage.objects o where o.bucket_id='isss-content' and o.name=image
       and (o.owner_id=auth.uid()::text or exists(select from isss.event_revisions e
         where e.slug=payload->>'slug' and (e.logo=image or image=any(e.gallery))))
     ) then raise exception 'Unavailable event image'; end if;
   end loop;
   insert into isss.event_revisions(slug,title,description,venue,starts,ends,sponsors,budget,registration_open,author,header,logo,gallery)
   values(payload->>'slug',payload->>'title',payload->>'description',payload->>'venue',
   (payload->>'starts')::timestamptz,(payload->>'ends')::timestamptz,coalesce(payload->>'sponsors',''),
   (payload->>'budget')::numeric,coalesce((payload->>'registration_open')::boolean,false),auth.uid(),coalesce(payload->>'header',''),nullif(payload->>'logo',''),photos)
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

create policy isss_event_image_upload on storage.objects for insert to authenticated with check(
 bucket_id='isss-content' and name ~ '^[0-9a-f-]{36}[.](png|jpg)$' and owner_id=auth.uid()::text
 and public.isss_can('iss','events.view')
 and (public.isss_can('iss','events.create') or public.isss_can('iss','events.edit'))
);

create or replace function public.isss_media_allowed(asset text) returns boolean
language sql stable security definer set search_path='' as $$
 select asset ~ '^[0-9a-f-]{36}[.](jpg|png|pdf)$' and (
 (auth.uid() is not null and public.isss_can('iss','content.view')) or
 exists(select from isss.live_pages p,jsonb_array_elements(p.blocks) b
 where b->>'kind' in ('image','document') and b->>'url'=asset) or
 exists(select from isss.event_revisions e where
   (public.isss_can('iss','events.view') and (e.logo=asset or asset=any(e.gallery)))
   or (e.state='published' and (e.logo=asset or (e.ends<=now() and asset=any(e.gallery)))))
 )
$$;
commit;