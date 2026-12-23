begin;
create table isss.rooms (
 org text references isss.organisations, id bigint generated always as identity,
 label text not null check(length(trim(label)) between 1 and 100), zone text not null,
 primary key(org,id), unique(id), unique(org,label)
);
create table isss.tariffs (
 org text, id uuid default gen_random_uuid(), room bigint not null,
 label text not null check(length(trim(label)) between 1 and 80),
 opens time not null, closes time not null check(closes>opens),
 standard numeric(14,2) not null check(standard>=0 and standard<'Infinity'::numeric),
 member numeric(14,2) not null check(member>=0 and member<'Infinity'::numeric),
 active boolean not null default true,
 primary key(org,id), unique(org,id,room), foreign key(org,room) references isss.rooms
);
create table isss.customers (
 org text references isss.organisations, id uuid default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 100),
 phone text not null check(phone ~ '^[+0-9 ()-]{6,24}$' and phone ~ '[0-9]'),
 member boolean not null, primary key(org,id)
);
create table isss.bookings (
 org text, id uuid default gen_random_uuid(), customer uuid not null, tariff uuid not null,
 room bigint not null, period text not null, number bigint not null,
 first_day date not null, last_day date not null check(last_day-first_day between 0 and 365),
 member boolean not null, rate numeric(14,2) not null,
 total numeric(18,2) generated always as (rate*(last_day-first_day+1)) stored,
 status text not null default 'confirmed' check(status in ('confirmed','pending','cancelled')),
 requester uuid, reason text,
 primary key(org,id), unique(org,id,room), unique(org,period,number),
 foreign key(org,period) references isss.fiscal_periods,
 foreign key(org,customer) references isss.customers,
 foreign key(org,requester) references isss.assignments,
 foreign key(org,tariff,room) references isss.tariffs(org,id,room)
);
-- Global room identity as a singleton range uses native GiST; no extension required.
create table isss.occupancy (
 org text not null, booking uuid not null, room bigint not null,
 span tstzrange not null check(not isempty(span)),
 foreign key(org,booking,room) references isss.bookings(org,id,room),
 exclude using gist (int8range(room,room,'[]') with &&, span with &&)
);
create table isss.hall_log (
 org text not null, actor uuid not null, action text not null, item text not null,
 at_time timestamptz not null default clock_timestamp(), details jsonb not null,
 foreign key(org,actor) references isss.assignments
);
create trigger immutable before update or delete or truncate on isss.hall_log
 for each statement execute function isss.immutable();
do $$
declare t text;
begin
 foreach t in array array['rooms','tariffs','customers','bookings','occupancy','hall_log'] loop
  execute format('alter table isss.%I enable row level security',t);
  execute format('revoke all on isss.%I from public,anon,authenticated',t);
 end loop;
end $$;

create function public.isss_hall(scope text, month_start date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 bookings boolean:=public.isss_can(scope,'bookings.view');
 customers boolean:=public.isss_can(scope,'customers.view');
 calendar boolean:=public.isss_can(scope,'calendar.view');
 settings boolean:=public.isss_can(scope,'settings.manage');
begin
 if not exists(select from isss.organisations where code=scope and 'bookings'=any(modules))
 or not (bookings or customers or calendar or settings) then raise exception 'Denied'; end if;
 return jsonb_build_object(
 'rooms',array(select r from isss.rooms r where org=scope order by label),
 'rates',array(select to_jsonb(t)||jsonb_build_object('standard',standard::text,'member',member::text)
  from isss.tariffs t where org=scope and (settings or bookings) order by label),
 'customers',array(select c from isss.customers c where org=scope and customers order by name),
 'entries',array(select case when bookings then to_jsonb(b)||jsonb_build_object('total',total::text,'rate',rate::text)
  else jsonb_build_object('room',room,'first_day',first_day,'last_day',last_day,'status','busy') end
  ||jsonb_build_object('slot',t.label,'opens',t.opens,'closes',t.closes)
  from isss.bookings b join isss.tariffs t using(org,room)
  where b.tariff=t.id and org=scope and (bookings or (calendar and status<>'cancelled'))
  and last_day>=month_start and first_day<month_start+interval '1 month' order by first_day,t.opens));
end $$;

create function public.isss_hall_write(scope text, action text, payload jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare
 capability text; item text; b isss.bookings; t isss.tariffs; zone_name text;
 start_day date; finish date; fy text; is_member boolean;
begin
 perform 1 from isss.organisations where code=scope and 'bookings'=any(modules) for share;
 if not found then raise exception 'Denied'; end if;
 capability:=case action
 when 'room' then 'settings.manage' when 'rate' then 'settings.manage' when 'retire' then 'settings.manage'
 when 'customer' then 'customers.create' when 'update' then 'customers.edit'
 when 'book' then 'bookings.create' when 'extend' then 'bookings.edit'
 when 'cancel' then 'bookings.cancel' when 'approve' then 'bookings.approve' when 'reject' then 'bookings.reject' end;
 if capability is null or not public.isss_can(scope,capability) then raise exception 'Denied'; end if;
 if action='room' then
  if not exists(select from pg_timezone_names where name=payload->>'zone') then raise exception 'Invalid timezone'; end if;
  insert into isss.rooms(org,label,zone) values(scope,trim(payload->>'label'),payload->>'zone') returning id into item;
 elsif action='rate' then
  if (payload->>'standard')::numeric<>round((payload->>'standard')::numeric,2)
  or (payload->>'member')::numeric<>round((payload->>'member')::numeric,2) then raise exception 'Invalid precision'; end if;
  insert into isss.tariffs(org,room,label,opens,closes,standard,member)
  values(scope,(payload->>'room')::bigint,trim(payload->>'label'),(payload->>'opens')::time,
  (payload->>'closes')::time,(payload->>'standard')::numeric,(payload->>'member')::numeric) returning id into item;
 elsif action='retire' then
  update isss.tariffs set active=false where org=scope and id=(payload->>'id')::uuid and active returning id into strict item;
 elsif action='customer' then
  insert into isss.customers(org,name,phone,member) values(scope,trim(payload->>'name'),trim(payload->>'phone'),
  (payload->>'member')::boolean) returning id into item;
 elsif action='update' then
  update isss.customers set name=trim(payload->>'name'),phone=trim(payload->>'phone'),member=(payload->>'member')::boolean
  where org=scope and id=(payload->>'id')::uuid returning id into strict item;
 else
  if action='book' then
   if not public.isss_can(scope,'customers.view') then raise exception 'Denied'; end if;
   start_day:=(payload->>'first_day')::date;
   finish:=(payload->>'last_day')::date;
   select * into strict t from isss.tariffs where org=scope and id=(payload->>'tariff')::uuid and active for share;
   select member into strict is_member from isss.customers where org=scope and id=(payload->>'customer')::uuid for share;
   select period into strict fy from isss.fiscal_periods where org=scope and not closed and start_day between starts and ends for share;
   insert into isss.bookings(org,customer,tariff,room,period,number,first_day,last_day,member,rate)
   values(scope,(payload->>'customer')::uuid,t.id,t.room,fy,isss.next_number(scope,fy,'booking'),start_day,finish,
    is_member,case when is_member then t.member else t.standard end) returning * into b;
  else
   select * into strict b from isss.bookings where org=scope and id=(payload->>'id')::uuid for update;
   if action in ('cancel','extend') and b.status<>'confirmed' then raise exception 'Not confirmed'; end if;
   if action='extend' then
    start_day:=b.last_day+1;
    finish:=(payload->>'last_day')::date;
    if finish<start_day then raise exception 'Invalid extension'; end if;
    select * into strict t from isss.tariffs where org=scope and id=b.tariff;
    update isss.bookings set last_day=finish where org=scope and id=b.id returning * into b;
   elsif action='cancel' then
    if coalesce(length(trim(payload->>'reason')),0) not between 1 and 500 then raise exception 'Reason required'; end if;
    update isss.bookings set status='pending',requester=auth.uid(),reason=trim(payload->>'reason')
     where org=scope and id=b.id returning * into b;
   else
    if b.status<>'pending' or b.requester=auth.uid() then raise exception 'Independent decision required'; end if;
    if action='approve' then delete from isss.occupancy where org=scope and booking=b.id; end if;
    update isss.bookings set status=case when action='approve' then 'cancelled' else 'confirmed' end
     where org=scope and id=b.id returning * into b;
   end if;
  end if;
  if action in ('book','extend') then
   select zone into strict zone_name from isss.rooms where org=scope and id=b.room;
   insert into isss.occupancy(org,booking,room,span)
    select scope,b.id,b.room,tstzrange((start_day+i+t.opens) at time zone zone_name,
     (start_day+i+t.closes) at time zone zone_name,'[)') from generate_series(0,finish-start_day) i;
  end if;
  item:=b.id;
 end if;
 insert into isss.hall_log(org,actor,action,item,details)
 values(scope,auth.uid(),action,item,case when b.id is null then '{}'::jsonb else to_jsonb(b) end);
 return item;
end $$;
revoke all on function public.isss_hall(text,date),public.isss_hall_write(text,text,jsonb) from public,anon;
grant execute on function public.isss_hall(text,date),public.isss_hall_write(text,text,jsonb) to authenticated;
commit;
