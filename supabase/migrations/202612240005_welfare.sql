begin;
create table isss.welfare_programmes (
 org text not null default 'iss' references isss.organisations check(org='iss'),
 id uuid not null default gen_random_uuid(), slug text not null unique check(slug ~ '^[a-z][a-z0-9-]{0,59}$'),
 title text not null check(length(btrim(title)) between 1 and 150),
 category text not null check(length(btrim(category)) between 1 and 80),
 header text not null default '' check(length(header)<=120),
 logo text check(logo ~ '^[0-9a-f-]{36}[.](png|jpg)$'),
 description text not null check(length(btrim(description)) between 1 and 6000),
 eligibility text not null check(length(btrim(eligibility)) between 1 and 6000),
 instructions text not null default '' check(length(instructions)<=6000),
 opens timestamptz not null, deadline timestamptz not null check(deadline>opens),
 budget numeric(14,2) not null check(budget>=0 and budget<'Infinity'::numeric),
 retention_days integer not null check(retention_days between 30 and 3650),
 status text not null default 'draft' check(status in ('draft','published','open','closed','review','approval','assistance','completed','archived')),
 version integer not null default 1,
 author uuid not null, coordinator uuid not null, show_outcomes boolean not null default false,
 primary key(org,id), foreign key(org,author) references isss.assignments,
 foreign key(org,coordinator) references isss.assignments
);
create table isss.welfare_forms (
 org text not null default 'iss', programme uuid not null, version integer not null,
 fields jsonb not null, consent text not null check(length(btrim(consent)) between 1 and 2000),
 primary key(org,programme,version), foreign key(org,programme) references isss.welfare_programmes
);
create trigger immutable before update or delete or truncate on isss.welfare_forms
for each statement execute function isss.immutable();
create table isss.welfare_team (
 org text not null default 'iss', programme uuid not null, person uuid not null,
 role text not null check(role in ('caseworker','reviewer')),
 primary key(org,programme,person), foreign key(org,programme) references isss.welfare_programmes,
 foreign key(org,person) references isss.assignments
);
create table isss.welfare_applications (
 org text not null default 'iss', programme uuid not null,
 id uuid not null default gen_random_uuid(), reference bigint generated always as identity unique,
 form_version integer not null,
 applicant text, email text, answers jsonb, consent_at timestamptz not null default now(),
 entered_by uuid, assessed_by uuid, decided_by uuid,
 status text not null default 'received' check(status in ('received','information','verified','recommended','approved','rejected','provided')),
 decision_note text check(length(decision_note)<=1000), decision_reason text check(length(decision_reason)<=1000), assistance numeric(14,2),
 eligible boolean, duplicate boolean not null default false,
 submitted timestamptz not null default now(), retain_until timestamptz not null, purged_at timestamptz,
 unique(org,id), unique(org,programme,id),
 primary key(org,programme,id), foreign key(org,programme,form_version) references isss.welfare_forms,
 foreign key(org,entered_by) references isss.assignments, foreign key(org,assessed_by) references isss.assignments,
 foreign key(org,decided_by) references isss.assignments
);
create index welfare_application_lookup on isss.welfare_applications(org,programme,status,submitted desc);
create index welfare_duplicate_lookup on isss.welfare_applications(org,programme,email);
create table isss.welfare_files (
 org text not null default 'iss', programme uuid not null, application uuid not null,
 field text not null, asset text not null unique check(asset ~ '^[0-9a-f-]{36}[.](pdf|jpg|png)$'),
 verified_by uuid,
 primary key(org,application,field),
 foreign key(org,programme,application) references isss.welfare_applications,
 foreign key(org,verified_by) references isss.assignments
);
create table isss.welfare_finance (
 org text not null default 'iss', programme uuid not null, application uuid not null,
 request_id uuid not null, actor uuid not null,
 primary key(org,application), unique(org,request_id),
 foreign key(org,programme,application) references isss.welfare_applications,
 foreign key(org,request_id) references isss.requests, foreign key(org,actor) references isss.assignments
);
create trigger immutable before update or delete or truncate on isss.welfare_finance
for each statement execute function isss.immutable();
create table isss.welfare_audit (
 org text not null default 'iss', programme uuid not null, application uuid, actor uuid,
 action text not null, at_time timestamptz not null default now(),
 foreign key(org,programme) references isss.welfare_programmes,
 foreign key(org,programme,application) references isss.welfare_applications,
 foreign key(org,actor) references isss.assignments
);
create trigger immutable before update or delete or truncate on isss.welfare_audit
for each statement execute function isss.immutable();
create table isss.welfare_limits (
 programme uuid not null, origin text not null, hour timestamptz not null,
 attempts integer not null check(attempts>0), primary key(programme,origin,hour)
);
do $$
declare name text;
begin
 foreach name in array array['welfare_programmes','welfare_forms','welfare_team','welfare_applications','welfare_files','welfare_finance','welfare_audit','welfare_limits'] loop
  execute format('alter table isss.%I enable row level security',name);
  execute format('revoke all on isss.%I from public,anon,authenticated',name);
 end loop;
end $$;

create function isss.welfare_role(programme_id uuid) returns text
language sql stable security definer set search_path='' as $$
 select case when p.coordinator=auth.uid() then 'coordinator' else t.role end
 from isss.welfare_programmes p left join isss.welfare_team t
 on t.org=p.org and t.programme=p.id and t.person=auth.uid()
 where p.org='iss' and p.id=programme_id and public.isss_can('iss','programmes.view')
$$;

-- Staff can only manage their own programme, or operate within an explicit team role.
create function public.isss_welfare_admin() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(p)||jsonb_build_object('role',isss.welfare_role(p.id),
   'fields',f.fields,'consent',f.consent,'team',case when p.coordinator=auth.uid() then
    (select coalesce(jsonb_agg(jsonb_build_object('person',t.person,'role',t.role)), '[]'::jsonb) from isss.welfare_team t where t.org=p.org and t.programme=p.id) end)
   order by p.opens desc),'[]'::jsonb)
 from isss.welfare_programmes p join isss.welfare_forms f on f.org=p.org and f.programme=p.id and f.version=p.version
 where isss.welfare_role(p.id) is not null
$$;

create function public.isss_welfare_public(page_slug text default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'category',p.category,
   'header',p.header,'logo',p.logo,'description',p.description,'eligibility',p.eligibility,'instructions',p.instructions,
   'opens',p.opens,'deadline',p.deadline,'status',p.status,'accepting',p.status='open' and now()>=p.opens and now()<p.deadline,
   'version',p.version,
   'fields',case when p.status='open' and now()>=p.opens and now()<p.deadline then f.fields end,
   'consent',case when p.status='open' and now()>=p.opens and now()<p.deadline then f.consent end,
   'beneficiaries',case when p.status='completed' and p.show_outcomes then
     (select case when count(*)>=5 then count(*) end from isss.welfare_applications a
      where a.org=p.org and a.programme=p.id and a.status='provided') end)
 order by p.deadline desc),'[]'::jsonb)
 from isss.welfare_programmes p join isss.welfare_forms f on f.org=p.org and f.programme=p.id and f.version=p.version
 where p.status not in ('draft','archived') and (page_slug is null or p.slug=page_slug)
$$;

create function public.isss_welfare_write(programme_id uuid, action text, payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare p isss.welfare_programmes; field jsonb; fields jsonb; editor uuid:=auth.uid(); next_state text; team_member uuid; task_role text;
begin
 if not public.isss_can('iss','programmes.view') then raise exception 'Denied'; end if;
 if programme_id is not null then
   select * into strict p from isss.welfare_programmes where org='iss' and id=programme_id for update;
 end if;
 if action='save' then
   if not public.isss_can('iss',case when programme_id is null then 'programmes.create' else 'programmes.edit' end)
   or (programme_id is not null and (isss.welfare_role(programme_id)<>'coordinator' or p.coordinator<>editor or p.status<>'draft'
      or p.version is distinct from (payload->>'version')::integer)) then raise exception 'Denied or stale programme'; end if;
   fields:=payload->'fields';
   if jsonb_typeof(fields) is distinct from 'array' or jsonb_array_length(fields)>24 or octet_length(fields::text)>24000
   then raise exception 'Invalid form'; end if;
   if exists(select from jsonb_array_elements(fields) x group by x->>'id' having count(*)>1)
      or (select count(*) from jsonb_array_elements(fields) x where x->>'type'='file')>3 then raise exception 'Invalid field ids or file count'; end if;
   for field in select * from jsonb_array_elements(fields) loop
     if not coalesce(field->>'id' ~ '^[a-z][a-z0-9_]{0,39}$' and length(btrim(field->>'label')) between 1 and 120
       and field->>'type' in ('text','number','date','select','multiple','file','consent') and jsonb_typeof(field->'required')='boolean',false)
       or field-array['id','type','label','required','options','min','max']<>'{}'::jsonb then raise exception 'Invalid form field'; end if;
     if field->>'type' in ('select','multiple') then
       if jsonb_typeof(field->'options') is distinct from 'array' or jsonb_array_length(field->'options') not between 2 and 20
       or exists(select from jsonb_array_elements(field->'options') x where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}')) not between 1 and 100)
       or exists(select from jsonb_array_elements(field->'options') x group by x having count(*)>1)
       then raise exception 'Invalid options'; end if;
     end if;
     if field ? 'min' or field ? 'max' then
       if field->>'type' not in ('text','number','date')
       or (field->>'type'='date' and ((field ? 'min' and not coalesce(field->>'min' ~ '^\d{4}-\d{2}-\d{2}$' and (field->>'min')::date is not null,false)) or
          (field ? 'max' and not coalesce(field->>'max' ~ '^\d{4}-\d{2}-\d{2}$' and (field->>'max')::date is not null,false)) or
          (field->>'min')::date>(field->>'max')::date))
       or (field->>'type' in ('text','number') and ((field ? 'min' and jsonb_typeof(field->'min') is distinct from 'number') or
          (field ? 'max' and jsonb_typeof(field->'max') is distinct from 'number') or (field->>'min')::numeric>(field->>'max')::numeric))
       or (field->>'type'='text' and (coalesce((field->>'min')::numeric,0)<0 or coalesce((field->>'max')::numeric,2000)>2000))
       then raise exception 'Invalid validation bounds'; end if;
     end if;
   end loop;
   if nullif(payload->>'logo','') is not null and not exists(select from storage.objects where bucket_id='isss-content'
      and name=payload->>'logo' and (owner_id=editor::text or name=p.logo)) then raise exception 'Unavailable logo'; end if;
   if programme_id is null then
     insert into isss.welfare_programmes(slug,title,category,header,logo,description,eligibility,instructions,opens,deadline,budget,retention_days,author,coordinator)
     values(payload->>'slug',payload->>'title',payload->>'category',coalesce(payload->>'header',''),nullif(payload->>'logo',''),
       payload->>'description',payload->>'eligibility',coalesce(payload->>'instructions',''),(payload->>'opens')::timestamptz,
       (payload->>'deadline')::timestamptz,(payload->>'budget')::numeric,(payload->>'retention_days')::integer,editor,editor) returning * into p;
   else
     update isss.welfare_programmes set title=payload->>'title',category=payload->>'category',header=coalesce(payload->>'header',''),
       logo=nullif(payload->>'logo',''),description=payload->>'description',eligibility=payload->>'eligibility',
       instructions=coalesce(payload->>'instructions',''),opens=(payload->>'opens')::timestamptz,deadline=(payload->>'deadline')::timestamptz,
       budget=(payload->>'budget')::numeric,retention_days=(payload->>'retention_days')::integer,author=editor,version=version+1
     where org='iss' and id=programme_id returning * into p;
   end if;
   insert into isss.welfare_forms(programme,version,fields,consent) values(p.id,p.version,fields,payload->>'consent');
 elsif action='team' then
   if p.id is null or p.coordinator<>editor or not public.isss_can('iss','programmes.edit') then raise exception 'Denied'; end if;
   select u.id into strict team_member from auth.users u join isss.accounts a on a.id=u.id join isss.assignments g on g.person=u.id
   where lower(u.email)=lower(btrim(payload->>'email')) and u.deleted_at is null and a.active and g.org='iss' and g.status='active'
   and 'programmes.view'=any(g.rights);
   if team_member=p.coordinator then raise exception 'Already coordinator'; end if;
   task_role:=payload->>'role';
   if task_role='remove' then delete from isss.welfare_team where org='iss' and programme=p.id and person=team_member;
   elsif task_role='coordinator' then
     if not exists(select from isss.assignments where org='iss' and person=team_member and 'programmes.edit'=any(rights))
     then raise exception 'Coordinator requires edit access'; end if;
     update isss.welfare_programmes set coordinator=team_member where org='iss' and id=p.id;
     delete from isss.welfare_team where org='iss' and programme=p.id and person=team_member;
   else insert into isss.welfare_team(programme,person,role) values(p.id,team_member,task_role)
     on conflict(org,programme,person) do update set role=excluded.role;
   end if;
 elsif action='advance' then
   if p.id is null then raise exception 'Invalid programme'; end if;
   next_state:=payload->>'status';
   if p.status='draft' and next_state='published' and isss.welfare_role(p.id)='reviewer' and p.author<>editor
      and public.isss_can('iss','programmes.approve') then null;
   elsif p.coordinator=editor and public.isss_can('iss','programmes.edit') and
     (p.status,next_state) in (('published','open'),('open','closed'),('closed','review'),('review','approval'),
       ('approval','assistance'),('assistance','completed'),('completed','archived')) then null;
   else raise exception 'Denied or invalid stage'; end if;
   if next_state='open' and now()>=p.deadline then raise exception 'Application window expired'; end if;
   if next_state in ('assistance','completed') and exists(select from isss.welfare_applications where org='iss' and programme=p.id
      and status not in ('rejected','provided',case when next_state='assistance' then 'approved' else 'provided' end))
   then raise exception 'Resolve pending applications first'; end if;
   update isss.welfare_programmes set status=next_state,show_outcomes=next_state='completed' and coalesce((payload->>'outcomes')::boolean,false)
    where org='iss' and id=p.id;
   action:='stage:'||next_state;
 else raise exception 'Invalid action'; end if;
 insert into isss.welfare_audit(programme,actor,action) values(p.id,editor,action);
 return p.id;
end $$;

create function public.isss_welfare_manual(programme_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(isss.welfare_role(programme_id) in ('coordinator','caseworker') and public.isss_can('iss','programmes.create'),false)
$$;

create function public.isss_welfare_limit(programme_id uuid, origin_key text) returns boolean
language plpgsql security definer set search_path='' as $$
declare slot timestamptz:=date_trunc('hour',now()); recent integer; aggregate integer;
begin
 if origin_key is null or origin_key !~ '^[a-f0-9]{64}$' or
 not exists(select from isss.welfare_programmes where org='iss' and id=programme_id and status='open' and now()>=opens and now()<deadline)
 then return false; end if;
 delete from isss.welfare_limits where hour<slot-interval '1 day';
 insert into isss.welfare_limits values(programme_id,'all',slot,1)
 on conflict(programme,origin,hour) do update set attempts=least(isss.welfare_limits.attempts+1,201) returning attempts into aggregate;
 if aggregate>200 then return false; end if;
 insert into isss.welfare_limits values(programme_id,origin_key,slot,1)
 on conflict(programme,origin,hour) do update set attempts=least(isss.welfare_limits.attempts+1,11) returning attempts into recent;
 return recent<=10;
end $$;

create function isss.welfare_validate_answers(fields jsonb, answers jsonb, files jsonb) returns void
language plpgsql set search_path='' as $$
declare f jsonb; value jsonb; label text; kind text; scalar text; low text; high text;
begin
 if jsonb_typeof(answers) is distinct from 'object' or octet_length(answers::text)>26000
 or jsonb_typeof(files) is distinct from 'object' or (select count(*) from jsonb_object_keys(files))>3
 then raise exception 'Invalid application responses'; end if;
 if exists(select from jsonb_object_keys(answers) k
   where not exists(select from jsonb_array_elements(fields) definition where definition->>'id'=k and definition->>'type'<>'file')) or
 exists(select from jsonb_object_keys(files) k
   where not exists(select from jsonb_array_elements(fields) definition where definition->>'id'=k and definition->>'type'='file'))
 then raise exception 'Unexpected application field'; end if;
 for f in select * from jsonb_array_elements(fields) loop
   label:=f->>'id'; kind:=f->>'type'; low:=f->>'min'; high:=f->>'max';
   value:=case when kind='file' then files->label else answers->label end;
   if value is null or value='null'::jsonb then
     if (f->>'required')::boolean then raise exception 'Missing required field: %',label; end if;
     continue;
   end if;
   scalar:=value#>>'{}';
   if (case kind
    when 'text' then jsonb_typeof(value)<>'string' or length(btrim(scalar)) not between
        coalesce(low::numeric,1) and coalesce(high::numeric,2000)
    when 'number' then jsonb_typeof(value)<>'number' or (low is not null and scalar::numeric<low::numeric)
        or (high is not null and scalar::numeric>high::numeric)
    when 'date' then jsonb_typeof(value)<>'string' or scalar !~ '^\d{4}-\d{2}-\d{2}$' or
        (low is not null and scalar::date<low::date) or (high is not null and scalar::date>high::date)
        or scalar::date is null
    when 'select' then not ((f->'options') @> jsonb_build_array(value))
    when 'multiple' then jsonb_typeof(value)<>'array' or not (value <@ (f->'options'))
        or value='[]'::jsonb or (select count(distinct x)<>count(*) from jsonb_array_elements(value) x)
    when 'consent' then value<>'true'::jsonb
    when 'file' then jsonb_typeof(value)<>'string' or scalar !~ '^[0-9a-f-]{36}[.](pdf|jpg|png)$'
    else true end) then raise exception 'Invalid application field: %',label; end if;
 end loop;
end $$;

-- Only the intake Edge Function can call this after its rate limit and upload validation.
create function public.isss_welfare_submit(programme_id uuid, form_version integer, applicant_name text, applicant_email text,
 answers jsonb, files jsonb, consent boolean, intake_id uuid, staff_id uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare p isss.welfare_programmes; form isss.welfare_forms; reference_no bigint; normalized text;
 is_duplicate boolean; uploaded record;
begin
 select * into strict p from isss.welfare_programmes where org='iss' and id=programme_id for update;
 normalized:=lower(btrim(applicant_email));
 if p.status<>'open' or now()<p.opens or now()>=p.deadline or p.version is distinct from form_version then raise exception 'Application window closed'; end if;
 if consent is distinct from true or not coalesce(length(btrim(applicant_name)) between 1 and 120,false) or
 not coalesce(length(normalized)<=254 and normalized ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$',false)
 or intake_id is null then raise exception 'Applicant and consent required'; end if;
 if staff_id is not null and not exists(select from isss.assignments g join isss.accounts a on a.id=g.person join auth.users u on u.id=g.person
   where g.org='iss' and g.person=staff_id and g.status='active' and a.active and u.deleted_at is null
   and (u.banned_until is null or u.banned_until<=now()) and array['programmes.view','programmes.create']<@g.rights
   and (p.coordinator=g.person or exists(select from isss.welfare_team t where t.org=g.org and t.programme=p.id and t.person=g.person and t.role='caseworker')))
 then raise exception 'Denied'; end if;
 select * into strict form from isss.welfare_forms where org='iss' and programme=p.id and version=p.version;
 perform isss.welfare_validate_answers(form.fields,answers,files);
 for uploaded in select key,value from jsonb_each_text(files) loop
   if not exists(select from storage.objects where bucket_id='isss-welfare-private' and name=uploaded.value)
   then raise exception 'Missing supporting document'; end if;
 end loop;
 is_duplicate:=exists(select from isss.welfare_applications a where a.org='iss' and a.programme=p.id and a.email=normalized);
 insert into isss.welfare_applications(programme,id,form_version,applicant,email,answers,entered_by,duplicate,retain_until)
 values(p.id,intake_id,p.version,btrim(applicant_name),normalized,answers,staff_id,is_duplicate,
   greatest(p.deadline,now())+make_interval(days=>p.retention_days)) returning reference into reference_no;
 insert into isss.welfare_files(programme,application,field,asset) select p.id,intake_id,key,value from jsonb_each_text(files);
 insert into isss.welfare_audit(programme,application,actor,action) values(p.id,intake_id,staff_id,case when staff_id is null then 'submitted_online' else 'entered_by_staff' end);
 return reference_no;
end $$;

create function public.isss_welfare_cases(programme_id uuid, term text default '', state text default '',
 skip integer default 0, report boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if isss.welfare_role(programme_id) is null or (report and not public.isss_can('iss','programmes.export'))
 or skip<0 or length(term)>150 then raise exception 'Denied'; end if;
 with eligible as (select a.* from isss.welfare_applications a where a.org='iss' and a.programme=programme_id and
  (state='' or a.status=state) and (term='' or a.reference::text=term or (a.retain_until>now() and position(lower(term) in lower(coalesce(a.applicant,'')||' '||coalesce(a.email,'')))>0))),
 paged as (select (to_jsonb(e)-array['applicant','email','answers','decision_note','decision_reason'])||
   (case when e.retain_until>now() then jsonb_build_object('applicant',e.applicant,'email',e.email,'answers',e.answers,'decision_note',e.decision_note,'decision_reason',e.decision_reason) else '{}'::jsonb end)||
   jsonb_build_object('files',(select coalesce(jsonb_agg(jsonb_build_object(
   'field',d.field,'asset',d.asset,'verified',d.verified_by is not null)),'[]'::jsonb)
   from isss.welfare_files d where d.org=e.org and d.application=e.id and e.purged_at is null and e.retain_until>now()),
   'finance_request',(select request_id from isss.welfare_finance f where f.org=e.org and f.application=e.id),
   'form',(select fields from isss.welfare_forms f where f.org=e.org and f.programme=e.programme and f.version=e.form_version)) j
   from eligible e order by submitted desc,id limit case when report then 5000 else 20 end offset skip)
 select jsonb_build_object('total',(select count(*) from eligible),'rows',coalesce((select jsonb_agg(j) from paged),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.isss_welfare_dashboard(programme_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if isss.welfare_role(programme_id) is null then raise exception 'Denied'; end if;
 select jsonb_build_object('received',count(a.id),'pending',count(*) filter(where a.status in ('received','information','verified','recommended')),
 'approved',count(*) filter(where a.status in ('approved','provided')),'rejected',count(*) filter(where a.status='rejected'),
 'beneficiaries',count(*) filter(where a.status='provided'),'allocated',p.budget,
 'assistance',coalesce(sum(a.assistance) filter(where a.status in ('approved','provided')),0),
 'expenditure',coalesce(sum(r.amount) filter(where j.request_id is not null and not exists(
   select from isss.journals rev where rev.org=j.org and rev.reverses=j.request_id)),0)) into result
 from isss.welfare_programmes p left join isss.welfare_applications a on a.org=p.org and a.programme=p.id
 left join isss.welfare_finance f on f.org=a.org and f.application=a.id
 left join isss.requests r on r.org=f.org and r.request_id=f.request_id
 left join isss.journals j on j.org=f.org and j.request_id=f.request_id
 where p.org='iss' and p.id=programme_id group by p.org,p.id;
 return result;
end $$;

create function public.isss_welfare_case(application_id uuid, action text, payload jsonb default '{}') returns void
language plpgsql security definer set search_path='' as $$
declare a isss.welfare_applications; p isss.welfare_programmes; role text; actor uuid:=auth.uid();
  note text:=nullif(btrim(payload->>'note'),''); amount numeric; field_count integer;
begin
 select * into strict a from isss.welfare_applications where org='iss' and id=application_id;
 select * into strict p from isss.welfare_programmes where org='iss' and id=a.programme for update;
 role:=isss.welfare_role(a.programme);
 if role is null then raise exception 'Denied'; end if;
 select * into strict a from isss.welfare_applications where org='iss' and id=application_id for update;
 if a.purged_at is not null or (now()>=a.retain_until and action<>'redact') then raise exception 'Retention expired'; end if;
 if action='information' and role in ('coordinator','caseworker') and public.isss_can('iss','programmes.edit')
   and a.status in ('received','verified') and p.status in ('open','closed','review') and note is not null then
   update isss.welfare_applications set status='information',decision_note=note where org='iss' and id=a.id;
 elsif action='information_received' and role in ('coordinator','caseworker') and public.isss_can('iss','programmes.edit')
   and a.status='information' and p.status in ('open','closed','review') and note is not null then
   update isss.welfare_applications set status='received',decision_note=note where org='iss' and id=a.id;
 elsif action='file_verified' and role in ('coordinator','caseworker') and public.isss_can('iss','programmes.edit')
   and a.status in ('received','information') and p.status in ('open','closed','review') then
   update isss.welfare_files set verified_by=actor where org='iss' and application=a.id and field=payload->>'field';
   get diagnostics field_count=row_count;
   if field_count<>1 then raise exception 'Unknown document'; end if;
 elsif action='verify' and role in ('coordinator','caseworker') and public.isss_can('iss','programmes.edit')
   and a.status in ('received','information') and p.status in ('open','closed','review') and note is not null and
   not exists(select from isss.welfare_files f where f.org='iss' and f.application=a.id and f.verified_by is null) then
   update isss.welfare_applications set status='verified',decision_note=note where org='iss' and id=a.id;
 elsif action='assess' and role in ('coordinator','caseworker') and public.isss_can('iss','programmes.edit')
   and a.status='verified' and p.status='review' and note is not null and jsonb_typeof(payload->'eligible')='boolean' then
   update isss.welfare_applications set status='recommended',assessed_by=actor,eligible=(payload->>'eligible')::boolean,decision_note=note
   where org='iss' and id=a.id;
 elsif action in ('approve','reject') and role='reviewer' and public.isss_can('iss','programmes.'||action)
    and actor is distinct from a.entered_by and actor is distinct from a.assessed_by
    and a.status='recommended' and p.status='approval' and note is not null then
   if action='approve' then
     amount:=(payload->>'amount')::numeric;
     if amount is null or amount<=0 or amount>= 'Infinity'::numeric or amount<>round(amount,2) or
        amount+(select coalesce(sum(assistance),0) from isss.welfare_applications
          where org='iss' and programme=p.id and status in ('approved','provided'))>p.budget then raise exception 'Invalid assistance amount or budget exceeded'; end if;
   end if;
   update isss.welfare_applications set status=case action when 'approve' then 'approved' else 'rejected' end,
      decided_by=actor,assistance=amount,decision_note=note,decision_reason=note where org='iss' and id=a.id;
 elsif action='provided' and role='coordinator' and public.isss_can('iss','programmes.execute')
   and p.status='assistance' and a.status='approved' and note is not null then
   if exists(select from isss.welfare_finance f where f.org='iss' and f.application=a.id and not exists(
     select from isss.journals j where j.org=f.org and j.request_id=f.request_id
     and not exists(select from isss.journals r where r.org=j.org and r.reverses=j.request_id)))
   then raise exception 'Disbursement request has not posted'; end if;
   update isss.welfare_applications set status='provided',decision_note=note where org='iss' and id=a.id;
 elsif action='request_disbursement' and role='coordinator' and public.isss_can('iss','programmes.execute')
   and public.isss_can('iss','finance.create') and public.isss_can('iss','finance.view')
   and p.status='assistance' and a.status='approved' then
   perform public.isss_submit('iss',a.id,payload->>'period',(payload->>'date')::date,payload->>'debit',
      payload->>'credit',a.assistance,'Programme assistance W-'||a.reference,false);
   insert into isss.welfare_finance(programme,application,request_id,actor) values(p.id,a.id,a.id,actor) on conflict do nothing;
 elsif action='redact' and role='coordinator' and public.isss_can('iss','programmes.edit')
   and now()>=a.retain_until and p.status in ('completed','archived') then
   update isss.welfare_applications set applicant=null,email=null,answers=null,decision_note=null,decision_reason=null,purged_at=now() where org='iss' and id=a.id;
 else raise exception 'Denied or invalid case transition'; end if;
 insert into isss.welfare_audit(programme,application,actor,action) values(p.id,a.id,actor,action);
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('isss-welfare-private','isss-welfare-private',false,5242880,array['application/pdf','image/png','image/jpeg']);
create function public.isss_welfare_document_readable(asset_key text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from isss.welfare_files f join isss.welfare_applications a
   on a.org=f.org and a.programme=f.programme and a.id=f.application
   where f.org='iss' and f.asset=asset_key and a.purged_at is null and a.retain_until>now()
   and isss.welfare_role(f.programme) is not null)
$$;
create policy isss_welfare_document_read on storage.objects for select to authenticated using(
 bucket_id='isss-welfare-private' and public.isss_welfare_document_readable(name)
);
create function public.isss_welfare_purge_assets(application_id uuid) returns text[]
language plpgsql stable security definer set search_path='' as $$
declare a isss.welfare_applications;
begin
 select * into strict a from isss.welfare_applications where org='iss' and id=application_id and purged_at is not null;
 if isss.welfare_role(a.programme) is distinct from 'coordinator' or not public.isss_can('iss','programmes.edit') then raise exception 'Denied'; end if;
 return array(select f.asset from isss.welfare_files f where f.org=a.org and f.application=a.id);
end $$;
create policy isss_welfare_logo_upload on storage.objects for insert to authenticated with check(
 bucket_id='isss-content' and name ~ '^[0-9a-f-]{36}[.](png|jpg)$' and owner_id=auth.uid()::text and public.isss_can('iss','programmes.view')
 and (public.isss_can('iss','programmes.create') or public.isss_can('iss','programmes.edit'))
);
create or replace function public.isss_media_allowed(asset text) returns boolean
language sql stable security definer set search_path='' as $$
 select asset ~ '^[0-9a-f-]{36}[.](jpg|png|pdf)$' and (
 (auth.uid() is not null and public.isss_can('iss','content.view')) or
 exists(select from isss.live_pages p,jsonb_array_elements(p.blocks) b
 where b->>'kind' in ('image','document') and b->>'url'=asset) or
 exists(select from isss.event_revisions e where
   (public.isss_can('iss','events.view') and (e.logo=asset or asset=any(e.gallery)))
   or (e.state='published' and (e.logo=asset or (e.ends<=now() and asset=any(e.gallery))))) or
 exists(select from isss.welfare_programmes p where p.logo=asset and
   (p.status not in ('draft','archived') or isss.welfare_role(p.id) is not null))
 )
$$;

revoke all on function isss.welfare_role(uuid),isss.welfare_validate_answers(jsonb,jsonb,jsonb)
 from public,anon,authenticated;
revoke all on function public.isss_welfare_admin(),public.isss_welfare_public(text),public.isss_welfare_write(uuid,text,jsonb),
 public.isss_welfare_manual(uuid),public.isss_welfare_limit(uuid,text),
 public.isss_welfare_submit(uuid,integer,text,text,jsonb,jsonb,boolean,uuid,uuid),
 public.isss_welfare_cases(uuid,text,text,integer,boolean),public.isss_welfare_dashboard(uuid),
 public.isss_welfare_case(uuid,text,jsonb),public.isss_welfare_document_readable(text),public.isss_welfare_purge_assets(uuid) from public,anon,authenticated;
grant execute on function public.isss_welfare_public(text) to anon,authenticated;
grant execute on function public.isss_welfare_admin(),public.isss_welfare_write(uuid,text,jsonb),public.isss_welfare_manual(uuid),
 public.isss_welfare_cases(uuid,text,text,integer,boolean),public.isss_welfare_dashboard(uuid),
 public.isss_welfare_case(uuid,text,jsonb),public.isss_welfare_document_readable(text),public.isss_welfare_purge_assets(uuid) to authenticated;
grant execute on function public.isss_welfare_limit(uuid,text),
 public.isss_welfare_submit(uuid,integer,text,text,jsonb,jsonb,boolean,uuid,uuid) to service_role;
commit;
