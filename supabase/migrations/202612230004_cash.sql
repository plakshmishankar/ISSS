begin;
create table isss.cash_items (
 org text, request_id uuid, kind text not null check(kind in ('payment','refund','income','expense','reversal')),
 channel text not null check(channel in ('cash','bank')), booking uuid,
 reference text not null check(length(trim(reference)) between 1 and 120),
 direction smallint not null check(direction in (-1,1)),
 primary key(org,request_id), unique(org,reference),
 foreign key(org,request_id) references isss.requests,
 foreign key(org,booking) references isss.bookings,
 check(kind='reversal' or (booking is not null)=(kind in ('payment','refund')))
);
create table isss.matches (
 org text, request_id uuid, actor uuid not null, evidence text not null check(length(trim(evidence)) between 1 and 200),
 matched_at timestamptz not null default now(), primary key(org,request_id),
 foreign key(org,request_id) references isss.cash_items,
 foreign key(org,request_id) references isss.journals,
 foreign key(org,actor) references isss.assignments
);
alter table isss.cash_items enable row level security;
alter table isss.matches enable row level security;
revoke all on isss.cash_items,isss.matches from public,anon,authenticated;
create trigger immutable before update or delete or truncate on isss.cash_items for each statement execute function isss.immutable();
create trigger immutable before update or delete or truncate on isss.matches for each statement execute function isss.immutable();

create function isss.paid(scope text, target uuid) returns numeric
language sql stable set search_path='' as $$
 select coalesce(sum(c.direction*r.amount),0) from isss.cash_items c
 join isss.requests r using(org,request_id) join isss.journals j using(org,request_id)
 where c.org=scope and c.booking=target
$$;

-- Every posting path, including a direct isss_post call, must validate the balance.
create function isss.check_cash() returns trigger language plpgsql set search_path='' as $$
declare c isss.cash_items; b isss.bookings; balance numeric;
begin
 select * into c from isss.cash_items where org=new.org and request_id=new.request_id;
 if not found then
  if exists(select from isss.organisations where code=new.org and 'bookings'=any(modules)) then
   raise exception 'Hall entry required';
  end if;
  return new;
 end if;
 if c.booking is not null then
  select * into strict b from isss.bookings where org=c.org and id=c.booking for update;
  select isss.paid(c.org,c.booking)+c.direction*amount into balance from isss.requests
   where org=c.org and request_id=c.request_id;
  if balance<0 or balance>b.total or (c.kind='payment' and b.status<>'confirmed')
   then raise exception 'Invalid booking balance or status'; end if;
 end if;
 return new;
end $$;
create trigger check_cash before insert on isss.journals for each row execute function isss.check_cash();

-- Preserve the existing trust API, but hall account roles must be derived server-side.
alter function public.isss_submit(text,uuid,text,date,text,text,numeric,text,boolean,uuid) set schema isss;
create function public.isss_submit(scope text, token uuid, fy text, booked date,
 debit_account text, credit_account text, value numeric, description text,
 issue_receipt boolean default false, original_id uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
begin
 if exists(select from isss.organisations where code=scope and 'bookings'=any(modules))
 then raise exception 'Denied: use hall cash entry'; end if;
 return isss.isss_submit(scope,token,fy,booked,debit_account,credit_account,value,description,issue_receipt,original_id);
end $$;

create function public.isss_cash(scope text, token uuid, fy text, booked date, kind text,
 channel text, value numeric, description text, reference text, booking uuid default null,
 original_id uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare c isss.cash_items; prior isss.cash_items; r isss.requests; dr text; cr text; b isss.bookings;
begin
 if not exists(select from isss.organisations where code=scope and 'bookings'=any(modules))
 or not public.isss_can(scope,'finance.view')
 or not public.isss_can(scope,case when kind in ('refund','reversal') then 'finance.reverse' else 'finance.create' end)
 then raise exception 'Denied'; end if;
 if (original_id is not null)<>(kind='reversal') then raise exception 'Invalid source'; end if;
 c:=row(scope,token,kind,channel,booking,lower(trim(reference)),case when kind in ('payment','income') then 1 else -1 end);
 if kind='reversal' then
  select * into strict prior from isss.cash_items i where i.org=scope and i.request_id=original_id;
  select * into strict r from isss.requests where org=scope and request_id=original_id;
  if prior.channel is distinct from channel or prior.booking is distinct from booking or prior.kind='reversal'
   then raise exception 'Invalid source'; end if;
  c.direction:=-prior.direction; dr:=r.credit; cr:=r.debit;
 elsif kind='expense' then dr:='expense'; cr:=channel;
 elsif kind='refund' then dr:='income'; cr:=channel;
 else dr:=channel; cr:='income';
 end if;
 perform isss.isss_submit(scope,token,fy,booked,dr,cr,value,description,kind in ('payment','income'),original_id);
 select * into prior from isss.cash_items where org=scope and request_id=token;
 if found then
  if prior is distinct from c then raise exception 'Request key reused'; end if;
  return token;
 end if;
 if exists(select from isss.decisions where org=scope and request_id=token) then raise exception 'Already decided'; end if;
 if booking is not null then
  select * into strict b from isss.bookings where org=scope and id=booking;
  if kind='payment' and b.status<>'confirmed' then raise exception 'Not confirmed'; end if;
  if isss.paid(scope,booking)+c.direction*value not between 0 and b.total then raise exception 'Invalid booking balance'; end if;
 end if;
 insert into isss.cash_items select c.*;
 return token;
end $$;

create function public.isss_match(scope text, token uuid, evidence text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.execute') or not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 insert into isss.matches(org,request_id,actor,evidence) values(scope,token,auth.uid(),trim(evidence));
end $$;

create function public.isss_cashbook(scope text, fy text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') or not exists(select from isss.organisations where code=scope and 'bookings'=any(modules))
 then raise exception 'Denied'; end if;
 return jsonb_build_object(
 'periods',array(select period from isss.fiscal_periods where org=scope order by starts desc),
 'bookings',array(select jsonb_build_object('id',id,'label',period||'-'||number,'status',status,'total',total::text,
 'paid',isss.paid(scope,id)::text,'due',(total-isss.paid(scope,id))::text) from isss.bookings where org=scope order by first_day desc),
 'items',array(select jsonb_build_object('id',r.request_id,'date',r.entry_date,'amount',r.amount::text,'memo',r.memo,
 'maker',r.maker,'kind',c.kind,'channel',c.channel,'reference',c.reference,'booking',c.booking,'direction',c.direction,
 'approved',d.approved,'reason',d.reason,'journal',j.journal_no,'receipt',j.receipt_no,'original',r.reverses,
 'reversed',exists(select from isss.journals x where x.org=scope and x.reverses=r.request_id),'match',m.evidence)
 from isss.cash_items c join isss.requests r using(org,request_id)
 left join isss.decisions d using(org,request_id) left join isss.journals j using(org,request_id)
 left join isss.matches m using(org,request_id)
 where c.org=scope and r.period=fy order by r.entry_date desc,j.journal_no desc));
end $$;

create function public.isss_receipt(scope text,token uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.print') or not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return (select jsonb_build_object('org',scope,'period',j.period,'number',j.receipt_no,'date',r.entry_date,
 'amount',r.amount::text,'memo',r.memo,'channel',c.channel,'reference',c.reference,'booking',b.period||'-'||b.number,
 'reversed',exists(select from isss.journals x where x.org=scope and x.reverses=token))
 from isss.cash_items c join isss.requests r using(org,request_id) join isss.journals j using(org,request_id)
 left join isss.bookings b on b.org=c.org and b.id=c.booking
 where c.org=scope and c.request_id=token and j.receipt_no is not null);
end $$;
revoke all on all functions in schema isss from public,anon,authenticated;
revoke all on function public.isss_submit(text,uuid,text,date,text,text,numeric,text,boolean,uuid),
 public.isss_cash(text,uuid,text,date,text,text,numeric,text,text,uuid,uuid),public.isss_cashbook(text,text),
 public.isss_match(text,uuid,text),public.isss_receipt(text,uuid) from public,anon;
grant execute on function public.isss_submit(text,uuid,text,date,text,text,numeric,text,boolean,uuid),
 public.isss_cash(text,uuid,text,date,text,text,numeric,text,text,uuid,uuid),public.isss_cashbook(text,text),
 public.isss_match(text,uuid,text),public.isss_receipt(text,uuid) to authenticated;
commit;
