begin;
update isss.organisations set modules=modules||array['committee','meetings','documents'] where code='iss';
create or replace function isss.catalog(scope text) returns text[] language sql stable set search_path='' as $$
 select array['users.manage','audit.view','settings.manage'] ||
 array(select m||'.'||a from isss.organisations o, unnest(o.modules) m,
 unnest(array['view','create','edit','approve','reject','execute','reverse','cancel','print','export','publish']) a
 where o.code=scope and (a<>'publish' or m in ('content','events','committee')))
$$;

create sequence isss.member_number;
create table isss.trust_records (
 org text not null default 'iss' references isss.organisations check(org='iss'),
 id uuid not null default gen_random_uuid(),
 kind text not null check(kind in ('members','committee','meetings','documents','actions')),
 parent uuid,
 member_number bigint unique,
 title text not null check(length(btrim(title)) between 1 and 200),
 status text not null check(status in ('active','inactive','expired','draft','review','approved','archived','open','done')),
 starts date not null,
 ends date check(ends>=starts),
 category text not null check(length(category)<=80),
 details jsonb not null check(jsonb_typeof(details)='object' and octet_length(details::text)<=48000),
 author uuid not null,
 changed_at timestamptz not null default now(),
 version integer not null default 1,
 published boolean not null default false,
 primary key(org,id),
 foreign key(org,parent) references isss.trust_records,
 foreign key(org,author) references isss.assignments,
 check((kind='members')=(member_number is not null)),
 check((kind='actions')=(parent is not null)),
 check(not published or (kind='committee' and status='approved'))
);
create index trust_records_lookup on isss.trust_records(org,kind,status,starts);
create table isss.trust_audit (
 org text not null default 'iss', record_id uuid not null, actor uuid not null,
 action text not null, version integer not null, at_time timestamptz not null default now(),
 foreign key(org,record_id) references isss.trust_records,
 foreign key(org,actor) references isss.assignments
);
create trigger immutable before update or delete or truncate on isss.trust_audit
for each statement execute function isss.immutable();
create table isss.trust_versions (
 org text not null default 'iss', document uuid not null, revision integer not null,
 asset text not null unique check(asset ~ '^[0-9a-f-]{36}[.](pdf|png|jpg)$'),
 actor uuid not null, added timestamptz not null default now(),
 primary key(org,document,revision),
 foreign key(org,document) references isss.trust_records,
 foreign key(org,actor) references isss.assignments
);
create trigger immutable before update or delete or truncate on isss.trust_versions
for each statement execute function isss.immutable();
create table isss.member_fees (
 org text not null default 'iss', member uuid not null, payment uuid not null,
 actor uuid not null, linked_at timestamptz not null default now(),
 primary key(org,payment),
 foreign key(org,member) references isss.trust_records,
 foreign key(org,payment) references isss.journals(org,request_id),
 foreign key(org,actor) references isss.assignments
);
create trigger immutable before update or delete or truncate on isss.member_fees
for each statement execute function isss.immutable();
do $$
declare name text;
begin
 foreach name in array array['trust_records','trust_audit','trust_versions','member_fees'] loop
   execute format('alter table isss.%I enable row level security',name);
   execute format('revoke all on isss.%I from public,anon,authenticated',name);
 end loop;
end $$;

create function isss.trust_module(kind text) returns text language sql immutable set search_path='' as $$
 select case when kind='actions' then 'meetings' else kind end
$$;

create function public.isss_trust_write(entity text, action text, payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare r isss.trust_records; target uuid; module text:=isss.trust_module(entity); data jsonb;
 state text; actor uuid:=auth.uid();
begin
 if entity is null or entity not in ('members','committee','meetings','documents','actions')
 or not public.isss_can('iss',module||'.view') then raise exception 'Denied'; end if;
 target:=nullif(payload->>'id','')::uuid;
 if target is not null then
   select * into strict r from isss.trust_records where org='iss' and id=target and kind=entity for update;
   if entity='documents' and coalesce(r.details->>'meeting','')<>'' and not public.isss_can('iss','meetings.view')
   then raise exception 'Denied'; end if;
   if r.version is distinct from (payload->>'version')::integer then raise exception 'Stale record'; end if;
 end if;
 if action='save' then
   if not public.isss_can('iss',module||case when target is null then '.create' else '.edit' end)
   or (target is not null and entity<>'members' and r.status not in ('draft','open','done'))
   then raise exception 'Denied'; end if;
   data:=coalesce(payload->'details','{}'::jsonb);
   state:=case entity when 'members' then coalesce(payload->>'status','active') when 'actions' then coalesce(payload->>'status','open') else 'draft' end;
   if (entity='members' and state not in ('active','inactive','expired'))
   or (entity='actions' and state not in ('open','done')) then raise exception 'Invalid status'; end if;
   if entity='actions' and not exists(select from isss.trust_records where org='iss'
      and id=coalesce(r.parent,(payload->>'parent')::uuid) and kind='meetings' and status='approved') then raise exception 'Approve meeting first'; end if;
   if (entity in ('actions','committee') and nullif(data->>'member','') is not null and not exists(
      select from isss.trust_records where org='iss' and member_number::text=data->>'member' and kind='members'))
   or (entity='documents' and nullif(data->>'meeting','') is not null and
      (not public.isss_can('iss','meetings.view') or not exists(select from isss.trust_records
       where org='iss' and id=(data->>'meeting')::uuid and kind='meetings')))
   then raise exception 'Invalid linked record'; end if;
   if entity='committee' and (length(coalesce(data->>'position','')) not between 1 and 100
      or length(coalesce(data->>'responsibility',''))>500) then raise exception 'Invalid position'; end if;
   if target is null then
     insert into isss.trust_records(kind,parent,member_number,title,status,starts,ends,category,details,author)
     values(entity,nullif(payload->>'parent','')::uuid,
       case when entity='members' then nextval('isss.member_number') end,
       btrim(payload->>'title'),state,(payload->>'starts')::date,nullif(payload->>'ends','')::date,
       coalesce(payload->>'category',''),data,actor) returning * into r;
   else
     update isss.trust_records set title=btrim(payload->>'title'),status=state,starts=(payload->>'starts')::date,
       ends=nullif(payload->>'ends','')::date,category=coalesce(payload->>'category',''),details=data,
       author=actor,version=version+1,changed_at=now() where org='iss' and id=target returning * into r;
   end if;
 elsif entity in ('committee','meetings','documents') and target is not null then
   if action='submit' and r.status='draft' and (r.author=actor or public.isss_can('iss',module||'.edit')) then state:='review';
   elsif action in ('approve','reject') and r.status='review' and r.author<>actor and public.isss_can('iss',module||'.'||action) then
     state:=case action when 'approve' then 'approved' else 'draft' end;
   elsif action='archive' and r.status='approved' and public.isss_can('iss',module||'.edit') then state:='archived';
   elsif action='publish' and entity='committee' and r.status='approved'
       and r.author<>actor and public.isss_can('iss','committee.publish') then state:=r.status;
   else raise exception 'Denied or invalid transition'; end if;
   update isss.trust_records set status=state,published=(action='publish'),version=version+1,changed_at=now()
      where org='iss' and id=target returning * into r;
 else raise exception 'Invalid action'; end if;
 insert into isss.trust_audit(record_id,actor,action,version) values(r.id,actor,action,r.version);
 return r.id;
end $$;

create function public.isss_trust_list(entity text, term text default '', state text default '',
 sort_by text default 'recent', page_from integer default 0, report boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare module text:=isss.trust_module(entity); result jsonb;
begin
 if not public.isss_can('iss',module||'.view') or (report and not public.isss_can('iss',module||'.export'))
 or page_from<0 or length(term)>150 or sort_by not in ('recent','name','number') then raise exception 'Denied'; end if;
 with eligible as (
  select r.* from isss.trust_records r where r.org='iss' and r.kind=entity
  and (entity<>'documents' or coalesce(r.details->>'meeting','')='' or public.isss_can('iss','meetings.view'))
  and (state='' or state=case when r.kind='members' and r.status='active' and r.ends<current_date then 'expired' else r.status end)
  and (term='' or position(lower(term) in lower(r.title||' '||r.category))>0 or r.member_number::text=term
    or r.parent::text=term or r.details->>'meeting'=term)
 ), paged as (
  select to_jsonb(e) j from eligible e order by
  case when sort_by='name' then lower(e.title) end,
  case when sort_by='number' then e.member_number end,
  e.changed_at desc,e.id limit case when report then 5000 else 20 end offset page_from
 )
 select jsonb_build_object('total',(select count(*) from eligible),'rows',
   coalesce((select jsonb_agg(j) from paged),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.isss_trust_dashboard() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_strip_nulls(jsonb_build_object(
 'members',case when public.isss_can('iss','members.view') then (select jsonb_build_object(
    'total',count(*),'active',count(*) filter(where status='active' and (ends is null or ends>=current_date)),
    'new',count(*) filter(where starts between current_date-30 and current_date)) from isss.trust_records where kind='members') end,
 'meetings',case when public.isss_can('iss','meetings.view') then (select count(*) from isss.trust_records
   where kind='meetings' and starts>=current_date and status not in ('archived','draft')) end,
 'committee',case when public.isss_can('iss','committee.view') then (select count(*) from isss.trust_records
   where kind='committee' and status='approved' and starts<=current_date and (ends is null or ends>=current_date)) end,
 'actions',case when public.isss_can('iss','meetings.view') then (select count(*) from isss.trust_records where kind='actions' and status='open') end,
 'approvals',(select count(*) from isss.trust_records r where status='review' and public.isss_can('iss',isss.trust_module(r.kind)||'.approve')),
 'activity',case when public.isss_can('iss','audit.view') then (select coalesce(jsonb_agg(x),'[]'::jsonb)
   from (select a.action,a.at_time,r.kind from isss.trust_audit a join isss.trust_records r on r.org=a.org and r.id=a.record_id
   where public.isss_can('iss',isss.trust_module(r.kind)||'.view')
   and (r.kind<>'documents' or coalesce(r.details->>'meeting','')='' or public.isss_can('iss','meetings.view'))
   order by a.at_time desc limit 10) x) end))
$$;

create function public.isss_committee_public() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('name',title,'position',details->>'position',
   'responsibility',details->>'responsibility') order by starts,title),'[]'::jsonb)
 from isss.trust_records where kind='committee' and published and status='approved'
 and starts<=current_date and (ends is null or ends>=current_date)
$$;

create function public.isss_member_fee(member_id uuid, fiscal_period text, receipt_number bigint) returns void
language plpgsql security definer set search_path='' as $$
declare payment_id uuid;
begin
 if not public.isss_can('iss','members.view') or not public.isss_can('iss','members.edit')
 or not public.isss_can('iss','finance.view') or not exists(select from isss.trust_records where org='iss' and id=member_id and kind='members')
 then raise exception 'Denied'; end if;
 select j.request_id into payment_id from isss.journals j join isss.requests r using(org,request_id)
   where j.org='iss' and j.period=fiscal_period and j.receipt_no=receipt_number and j.reverses is null
   and r.credit in ('income','membership-fees') and r.debit in ('cash','bank') and not exists(
     select from isss.journals x where x.org=j.org and x.reverses=j.request_id);
 if payment_id is null then raise exception 'Eligible posted ISS income receipt required'; end if;
 insert into isss.member_fees(member,payment,actor) values(member_id,payment_id,auth.uid());
 insert into isss.trust_audit(record_id,actor,action,version)
 select id,auth.uid(),'link_fee',version from isss.trust_records where org='iss' and id=member_id;
end $$;
create function public.isss_member_fees(member_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can('iss','members.view') or not public.isss_can('iss','finance.view') then raise exception 'Denied'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',f.payment,'date',r.entry_date,'amount',r.amount,
   'receipt',j.receipt_no,'period',j.period,'reversed',exists(select from isss.journals x where x.org=f.org and x.reverses=f.payment))
   order by r.entry_date desc),'[]'::jsonb)
 from isss.member_fees f join isss.requests r on r.org=f.org and r.request_id=f.payment
 join isss.journals j on j.org=f.org and j.request_id=f.payment where f.org='iss' and f.member=member_id);
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('isss-trust-documents','isss-trust-documents',false,5242880,array['application/pdf','image/png','image/jpeg']);
create policy isss_trust_document_insert on storage.objects for insert to authenticated with check(
 bucket_id='isss-trust-documents' and name ~ '^[0-9a-f-]{36}[.](pdf|png|jpg)$'
 and owner_id=auth.uid()::text and public.isss_can('iss','documents.view')
 and (public.isss_can('iss','documents.create') or public.isss_can('iss','documents.edit'))
);
create function public.isss_document_readable(asset text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.isss_can('iss','documents.view') and exists(
   select from isss.trust_versions v join isss.trust_records r on r.org=v.org and r.id=v.document
   where v.org='iss' and v.asset=isss_document_readable.asset
   and (coalesce(r.details->>'meeting','')='' or public.isss_can('iss','meetings.view')))
$$;
create policy isss_trust_document_read on storage.objects for select to authenticated using(
 bucket_id='isss-trust-documents' and public.isss_document_readable(name)
);
create function public.isss_document_version(document_id uuid, asset_key text) returns integer
language plpgsql security definer set search_path='' as $$
declare r isss.trust_records; next_revision integer;
begin
 if not public.isss_can('iss','documents.view') or not (
    public.isss_can('iss','documents.edit') or public.isss_can('iss','documents.create')) then raise exception 'Denied'; end if;
 select * into strict r from isss.trust_records where org='iss' and id=document_id and kind='documents' for update;
 if r.status not in ('draft','approved') or (coalesce(r.details->>'meeting','')<>'' and not public.isss_can('iss','meetings.view'))
 or (not public.isss_can('iss','documents.edit') and (r.author<>auth.uid() or r.status<>'draft'))
 or not exists(select from storage.objects where bucket_id='isss-trust-documents' and name=asset_key and owner_id=auth.uid()::text)
 then raise exception 'Denied or unavailable asset'; end if;
 select coalesce(max(revision),0)+1 into next_revision from isss.trust_versions where org='iss' and document=document_id;
 insert into isss.trust_versions(document,revision,asset,actor) values(document_id,next_revision,asset_key,auth.uid());
 update isss.trust_records set status='draft',author=auth.uid(),version=version+1,changed_at=now() where org='iss' and id=r.id;
 insert into isss.trust_audit(record_id,actor,action,version) values(document_id,auth.uid(),'document_version',r.version+1);
 return next_revision;
end $$;
create function public.isss_document_versions(document_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('revision',revision,'asset',asset,'added',added) order by revision desc),'[]'::jsonb)
 from isss.trust_versions where org='iss' and document=document_id and public.isss_document_readable(asset)
$$;

revoke all on function isss.trust_module(text) from public,anon,authenticated;
revoke all on function public.isss_trust_write(text,text,jsonb),public.isss_trust_list(text,text,text,text,integer,boolean),
 public.isss_trust_dashboard(),public.isss_committee_public(),public.isss_member_fee(uuid,text,bigint),public.isss_member_fees(uuid),
 public.isss_document_readable(text),public.isss_document_version(uuid,text),public.isss_document_versions(uuid) from public,anon,authenticated;
grant execute on function public.isss_committee_public() to anon,authenticated;
grant execute on function public.isss_trust_write(text,text,jsonb),public.isss_trust_list(text,text,text,text,integer,boolean),
 public.isss_trust_dashboard(),public.isss_member_fee(uuid,text,bigint),public.isss_member_fees(uuid),
 public.isss_document_readable(text),public.isss_document_version(uuid,text),public.isss_document_versions(uuid) to authenticated;
commit;
