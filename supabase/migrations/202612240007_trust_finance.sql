begin;
create or replace function isss.catalog(scope text) returns text[] language sql stable set search_path='' as $$
 select array['users.manage','audit.view','settings.manage'] ||
 array(select m||'.'||a from isss.organisations o, unnest(o.modules) m,
 unnest(array['view','create','edit','approve','reject','execute','reverse','cancel','print','export','publish','consolidate']) a
 where o.code=scope and (a<>'publish' or m in ('content','events','committee'))
 and (a<>'consolidate' or m='finance'))
$$;

create table isss.finance_accounts (
 org text not null, code text not null, label text not null check(length(btrim(label)) between 1 and 120),
 kind text not null check(kind in ('cash','bank','asset','liability','equity','income','expense','clearing')),
 primary key(org,code), foreign key(org,code) references isss.ledger_accounts
);
create table isss.finance_control_audit (
 org text not null references isss.organisations, actor uuid not null, action text not null,
 target text not null, prior jsonb, updated jsonb, at_time timestamptz not null default now(),
 foreign key(org,actor) references isss.assignments
);
create table isss.finance_budgets (
 org text not null default 'iss' check(org='iss'), id uuid not null default gen_random_uuid(),
 period text not null, title text not null check(length(btrim(title)) between 1 and 120),
 kind text not null check(kind in ('annual','programme','event')),
 programme uuid, event uuid references isss.event_revisions,
 parent uuid, amount numeric(18,2) not null check(amount>0 and amount<'Infinity'::numeric),
 allow_exception boolean not null default false, maker uuid not null,
 primary key(org,id), foreign key(org,period) references isss.fiscal_periods,
 foreign key(org,programme) references isss.welfare_programmes,
 foreign key(org,parent) references isss.finance_budgets,
 foreign key(org,maker) references isss.assignments,
 check((kind='programme')=(programme is not null) and (kind='event')=(event is not null)),
 check((kind='annual')=(parent is null))
);
create table isss.finance_budget_decisions (
 org text not null, budget uuid not null, checker uuid not null, approved boolean not null,
 reason text not null check(length(btrim(reason)) between 1 and 500),
 primary key(org,budget), foreign key(org,budget) references isss.finance_budgets,
 foreign key(org,checker) references isss.assignments
);
create table isss.finance_entry_meta (
 org text not null, request_id uuid not null, category text not null check(length(btrim(category)) between 1 and 100),
 reference text check(length(btrim(reference)) between 1 and 120),
 opening_key text, budget uuid, primary key(org,request_id), unique(org,opening_key),
 foreign key(org,request_id) references isss.requests,
 foreign key(org,budget) references isss.finance_budgets
);
create unique index finance_entry_reference on isss.finance_entry_meta(org,lower(btrim(reference))) where reference is not null;
create table isss.finance_executions (
 org text not null, request_id uuid not null, executor uuid not null,
 payment_reference text not null check(length(btrim(payment_reference)) between 1 and 120),
 asset text unique check(asset ~ '^[0-9a-f-]{36}[.](pdf|jpg|png)$'),
 recorded_at timestamptz not null default now(),
 primary key(org,request_id), foreign key(org,request_id) references isss.requests,
 foreign key(org,executor) references isss.assignments
);
create unique index finance_execution_reference on isss.finance_executions(org,lower(btrim(payment_reference)));
create table isss.finance_vouchers (
 org text not null, request_id uuid not null, period text not null, number bigint not null check(number>0),
 primary key(org,request_id), unique(org,period,number),
 foreign key(org,request_id) references isss.journals, foreign key(org,period) references isss.fiscal_periods
);
alter table isss.counters drop constraint counters_series_check;
alter table isss.counters add constraint counters_series_check check(series in ('booking','journal','receipt','voucher'));
create table isss.finance_reconciliation (
 org text not null, request_id uuid not null, account text not null, reconciler uuid not null,
 statement_date date not null, reference text not null check(length(btrim(reference)) between 1 and 120),
 at_time timestamptz not null default now(), primary key(org,request_id,account),
 foreign key(org,request_id) references isss.journals, foreign key(org,account) references isss.ledger_accounts,
 foreign key(org,reconciler) references isss.assignments
);
create unique index finance_reconciliation_reference on isss.finance_reconciliation(org,account,lower(btrim(reference)));

create table isss.finance_transfers (
 id uuid primary key, source text not null check(source in ('iss','pap')),
 destination text not null check(destination in ('iss','pap') and source<>destination),
 source_period text not null, destination_period text not null,
 source_cash text not null, source_clearing text not null,
 destination_cash text not null, destination_clearing text not null,
 entry_date date not null, amount numeric(18,2) not null check(amount>0 and amount<'Infinity'::numeric),
 reason text not null check(length(btrim(reason)) between 1 and 500),
 maker uuid not null, reverses uuid references isss.finance_transfers,
 created timestamptz not null default now(),
 foreign key(source,maker) references isss.assignments,foreign key(destination,maker) references isss.assignments,
 foreign key(source,source_period) references isss.fiscal_periods,
 foreign key(destination,destination_period) references isss.fiscal_periods,
 foreign key(source,source_cash) references isss.ledger_accounts,
 foreign key(source,source_clearing) references isss.ledger_accounts,
 foreign key(destination,destination_cash) references isss.ledger_accounts,
 foreign key(destination,destination_clearing) references isss.ledger_accounts
);
create table isss.finance_transfer_decisions (
 transfer uuid not null references isss.finance_transfers,
 org text not null, checker uuid not null, approved boolean not null,
 note text not null check(length(btrim(note)) between 1 and 500), at_time timestamptz not null default now(),
 primary key(transfer,org), foreign key(org,checker) references isss.assignments
);
create table isss.finance_transfer_postings (
 transfer uuid primary key references isss.finance_transfers,
 source text not null, destination text not null, source_leg uuid not null, destination_leg uuid not null,
 executor uuid not null, reference text not null check(length(btrim(reference)) between 1 and 120),
 reverses uuid unique references isss.finance_transfer_postings, at_time timestamptz not null default now(),
 unique(source,source_leg), unique(destination,destination_leg),
 foreign key(source,source_leg) references isss.journals,
 foreign key(destination,destination_leg) references isss.journals,
 foreign key(source,executor) references isss.assignments,
 foreign key(destination,executor) references isss.assignments
);
create unique index finance_transfer_reference on isss.finance_transfer_postings(lower(btrim(reference)));

do $$
declare t text;
begin
 foreach t in array array['finance_accounts','finance_control_audit','finance_budgets','finance_budget_decisions','finance_entry_meta','finance_executions','finance_vouchers','finance_reconciliation','finance_transfers','finance_transfer_decisions','finance_transfer_postings'] loop
  execute format('alter table isss.%I enable row level security',t);
  execute format('revoke all on isss.%I from public,anon,authenticated',t);
  if t<>'finance_accounts' then
    execute format('create trigger immutable before update or delete or truncate on isss.%I for each statement execute function isss.immutable()',t);
  end if;
 end loop;
end $$;

create function isss.finance_kind(scope text, account text) returns text language sql stable set search_path='' as $$
 select coalesce((select kind from isss.finance_accounts where org=scope and code=account),
  case when account in ('cash','bank','income','expense') then account else 'unclassified' end)
$$;
create function public.isss_finance_setup(scope text, action text, data jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare key text; first_date date; end_date date; previous jsonb; current_row jsonb; kind_value text;
begin
 if scope is null or scope not in ('iss','pap') or not public.isss_can(scope,'finance.view')
 or not public.isss_can(scope,'settings.manage') then raise exception 'Denied'; end if;
 perform 1 from isss.organisations where code=scope for update;
 if action='account' then
   key:=btrim(data->>'code');kind_value:=data->>'kind';
   if not coalesce(key ~ '^[A-Za-z0-9_-]{1,40}$',false) or kind_value is null then raise exception 'Invalid account'; end if;
   select to_jsonb(l)||jsonb_build_object('label',m.label,'kind',isss.finance_kind(scope,key)) into previous
   from isss.ledger_accounts l left join isss.finance_accounts m using(org,code) where l.org=scope and l.code=key;
   if previous is not null and previous->>'kind' not in ('unclassified',kind_value) and exists(
     select from isss.requests where org=scope and (debit=key or credit=key))
   then raise exception 'Used account classifications cannot change'; end if;
   insert into isss.ledger_accounts(org,code,active) values(scope,key,coalesce((data->>'active')::boolean,true))
   on conflict(org,code) do update set active=excluded.active;
   insert into isss.finance_accounts values(scope,key,btrim(data->>'label'),kind_value)
   on conflict(org,code) do update set label=excluded.label,kind=excluded.kind;
   current_row:=jsonb_build_object('code',key,'label',data->>'label','kind',kind_value,'active',coalesce((data->>'active')::boolean,true));
 elsif action='period' then
   key:=btrim(data->>'period');first_date:=(data->>'starts')::date;end_date:=(data->>'ends')::date;
   if exists(select from isss.fiscal_periods where org=scope and starts<=end_date and ends>=first_date)
   then raise exception 'Overlapping fiscal period'; end if;
   insert into isss.fiscal_periods(org,period,starts,ends) values(scope,key,first_date,end_date);
   current_row:=jsonb_build_object('starts',first_date,'ends',end_date);
 elsif action='close' then
   key:=data->>'period';
   if not public.isss_can(scope,'finance.execute') or length(coalesce(btrim(data->>'reason'),'')) not between 1 and 500 then raise exception 'Denied'; end if;
   select to_jsonb(f) into strict previous from isss.fiscal_periods f where org=scope and period=key and not closed for update;
   if exists(select from isss.requests r left join isss.decisions d using(org,request_id) left join isss.journals j using(org,request_id)
      where r.org=scope and r.period=key and j.request_id is null and d.approved is distinct from false)
   then raise exception 'Resolve pending entries first'; end if;
   if exists(select from isss.finance_transfers t
      where ((t.source=scope and t.source_period=key) or (t.destination=scope and t.destination_period=key))
      and not exists(select from isss.finance_transfer_postings x where x.transfer=t.id)
      and not exists(select from isss.finance_transfer_decisions x where x.transfer=t.id and not x.approved))
   then raise exception 'Resolve pending transfers first'; end if;
   update isss.fiscal_periods set closed=true where org=scope and period=key;
   current_row:=jsonb_build_object('closed',true,'reason',btrim(data->>'reason'));
 else raise exception 'Invalid finance setup action'; end if;
 insert into isss.finance_control_audit(org,actor,action,target,prior,updated)
 values(scope,auth.uid(),action,key,previous,current_row);
end $$;

create function public.isss_finance_catalog(scope text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return jsonb_build_object('currency','INR','accounts',coalesce((
  select jsonb_agg(jsonb_build_object('code',l.code,'label',coalesce(m.label,l.code),
    'kind',isss.finance_kind(scope,l.code),'active',l.active) order by l.code)
   from isss.ledger_accounts l left join isss.finance_accounts m using(org,code) where l.org=scope),'[]'::jsonb),
  'periods',coalesce((select jsonb_agg(f order by f.starts desc) from isss.fiscal_periods f where f.org=scope),'[]'::jsonb));
end $$;

create table isss.finance_transfer_legs (
 org text not null, request_id uuid not null, transfer uuid not null references isss.finance_transfers,
 primary key(org,request_id), unique(transfer,org), foreign key(org,request_id) references isss.requests
);
alter table isss.finance_transfer_legs enable row level security;
revoke all on isss.finance_transfer_legs from public,anon,authenticated;
create trigger immutable before update or delete or truncate on isss.finance_transfer_legs
for each statement execute function isss.immutable();

create function public.isss_finance_transfer(token uuid, action text, data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare t isss.finance_transfers; old_transfer isss.finance_transfers; old_post isss.finance_transfer_postings;
 existing isss.finance_transfers; posted isss.finance_transfer_postings; actor uuid:=auth.uid();
 leg record; request isss.requests; leg_id uuid; source_id uuid; dest_id uuid;
 note text:=nullif(btrim(data->>'note'),''); side text;
begin
 if action='request' then
   t.id:=token;t.entry_date:=(data->>'date')::date;t.reason:=note;t.maker:=actor;t.created:=now();
   t.source_period:=data->>'source_period';t.destination_period:=data->>'destination_period';
   t.reverses:=nullif(data->>'reverses','')::uuid;
   if t.reverses is null then
     t.source:=data->>'source';t.destination:=data->>'destination';t.amount:=(data->>'amount')::numeric;
     t.source_cash:=data->>'source_cash';t.source_clearing:=data->>'source_clearing';
     t.destination_cash:=data->>'destination_cash';t.destination_clearing:=data->>'destination_clearing';
     if (data->>'amount')::numeric is distinct from t.amount then raise exception 'Invalid precision'; end if;
   else
     select * into strict old_transfer from isss.finance_transfers where id=t.reverses and reverses is null;
     select * into strict old_post from isss.finance_transfer_postings where transfer=t.reverses;
     t.source:=old_transfer.source;t.destination:=old_transfer.destination;t.amount:=old_transfer.amount;
     t.source_cash:=old_transfer.source_cash;t.source_clearing:=old_transfer.source_clearing;
     t.destination_cash:=old_transfer.destination_cash;t.destination_clearing:=old_transfer.destination_clearing;
     if t.entry_date<old_transfer.entry_date then raise exception 'Invalid reversal date'; end if;
   end if;
   if not public.isss_can(t.source,'finance.view') or not public.isss_can(t.destination,'finance.view')
   or not public.isss_can(t.source,case when t.reverses is null then 'finance.create' else 'finance.reverse' end)
   or not public.isss_can(t.destination,case when t.reverses is null then 'finance.create' else 'finance.reverse' end)
   then raise exception 'Both organisation grants required'; end if;
   perform 1 from isss.organisations where code in (t.source,t.destination) order by code for share;
   if isss.finance_kind(t.source,t.source_cash) not in ('cash','bank') or isss.finance_kind(t.destination,t.destination_cash) not in ('cash','bank')
    or isss.finance_kind(t.source,t.source_clearing)<>'clearing' or isss.finance_kind(t.destination,t.destination_clearing)<>'clearing'
   then raise exception 'Use cash/bank and clearing accounts'; end if;
   perform 1 from isss.fiscal_periods where org=t.source and period=t.source_period and not closed and t.entry_date between starts and ends for share;
   if not found then raise exception 'Invalid source period'; end if;
   perform 1 from isss.fiscal_periods where org=t.destination and period=t.destination_period and not closed and t.entry_date between starts and ends for share;
   if not found then raise exception 'Invalid destination period'; end if;
   insert into isss.finance_transfers select t.* on conflict(id) do nothing;
   if not found then
      select * into strict existing from isss.finance_transfers where id=token;
      if to_jsonb(existing)-'created' is distinct from to_jsonb(t)-'created' then raise exception 'Transfer key reused'; end if;
   end if;
 elsif action in ('approve','reject') then
   select * into strict t from isss.finance_transfers where id=token for update;
   side:=data->>'scope';
   if side is null or side not in (t.source,t.destination) or actor=t.maker or not public.isss_can(side,'finance.view')
   or not public.isss_can(side,'finance.'||action) then raise exception 'Independent approval required'; end if;
   insert into isss.finance_transfer_decisions(transfer,org,checker,approved,note)
   values(token,side,actor,action='approve',note) on conflict(transfer,org) do nothing;
   if not found and not exists(select from isss.finance_transfer_decisions where transfer=token and org=side
    and checker=actor and approved=(action='approve') and finance_transfer_decisions.note=btrim(data->>'note'))
   then raise exception 'Transfer decision already recorded'; end if;
 elsif action='post' then
   -- All transfer posts lock the organisations in the same order, before either leg.
   select * into strict t from isss.finance_transfers where id=token;
   if not public.isss_can(t.source,'finance.view') or not public.isss_can(t.destination,'finance.view')
   or not public.isss_can(t.source,'finance.execute') or not public.isss_can(t.destination,'finance.execute')
   then raise exception 'Both execution grants required'; end if;
   perform 1 from isss.organisations where code in (t.source,t.destination) order by code for share;
   perform 1 from isss.finance_transfers where id=token for update;
   select * into posted from isss.finance_transfer_postings where transfer=token;
   if found then
     if posted.reference is distinct from note then raise exception 'Transfer execution reference changed'; end if;
     return token;
   end if;
   if note is null or not exists(select from isss.finance_transfer_decisions where transfer=token and org=t.source and approved)
     or not exists(select from isss.finance_transfer_decisions where transfer=token and org=t.destination and approved)
   then raise exception 'Both independent approvals required'; end if;
   if t.reverses is not null then
     select * into strict old_post from isss.finance_transfer_postings where transfer=t.reverses for update;
     if exists(select from isss.finance_transfer_postings where reverses=t.reverses) then raise exception 'Transfer already reversed'; end if;
   end if;
   for leg in select * from (values
     (t.source,t.source_period,t.source_clearing,t.source_cash,old_post.source_leg),
     (t.destination,t.destination_period,t.destination_cash,t.destination_clearing,old_post.destination_leg)
   ) x(org,period,debit,credit,prior) order by org loop
     leg_id:=gen_random_uuid();
     request:=row(leg.org,leg_id,t.maker,leg.period,t.entry_date,
       case when t.reverses is null then leg.debit else leg.credit end,
       case when t.reverses is null then leg.credit else leg.debit end,t.amount,'Internal transfer '||t.id,false,leg.prior);
     perform isss.check_entry(request);
     insert into isss.requests select request.*;
     insert into isss.finance_transfer_legs values(leg.org,leg_id,token);
     insert into isss.finance_audit(org,request_id,actor,event) values(leg.org,leg_id,t.maker,'submitted');
     insert into isss.decisions select leg.org,leg_id,t.maker,d.checker,true,d.note
       from isss.finance_transfer_decisions d where d.transfer=token and d.org=leg.org;
     insert into isss.finance_audit(org,request_id,actor,event) select leg.org,leg_id,d.checker,'approved'
       from isss.finance_transfer_decisions d where d.transfer=token and d.org=leg.org;
     perform public.isss_post(leg.org,leg_id);
     if leg.org=t.source then source_id:=leg_id; else dest_id:=leg_id; end if;
   end loop;
   insert into isss.finance_transfer_postings(transfer,source,destination,source_leg,destination_leg,executor,reference,reverses)
    values(token,t.source,t.destination,source_id,dest_id,actor,note,t.reverses);
   insert into isss.finance_control_audit(org,actor,action,target)
    values(t.source,actor,'transfer_posted',token::text),(t.destination,actor,'transfer_posted',token::text);
 else raise exception 'Invalid transfer action'; end if;
 return token;
end $$;

create function public.isss_finance_transfers(scope text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return coalesce((select jsonb_agg(q order by q.created desc) from (
   select t.id,t.source,t.destination,t.entry_date,t.amount::text,t.reason,t.maker,t.reverses,t.created,
     case when p.transfer is not null then 'posted'
          when exists(select from isss.finance_transfer_decisions d where d.transfer=t.id and not d.approved) then 'rejected'
          when 2=(select count(*) from isss.finance_transfer_decisions d where d.transfer=t.id and d.approved) then 'approved'
          else 'awaiting_approval' end as state,
     exists(select from isss.finance_transfer_decisions d where d.transfer=t.id and d.org=scope) as decided_here,
     j.journal_no,
     r.reference as statement_reference,
     exists(select from isss.finance_transfer_postings opposite where opposite.reverses=t.id) as reversed
   from isss.finance_transfers t
   left join isss.finance_transfer_postings p on p.transfer=t.id
   left join isss.journals j on j.org=scope and j.request_id=case when scope=p.source then p.source_leg else p.destination_leg end
   left join isss.finance_reconciliation r on r.org=j.org and r.request_id=j.request_id
    and r.account=case when scope=t.source then t.source_cash else t.destination_cash end
   where scope in (t.source,t.destination) order by t.created desc limit 200
 ) q),'[]'::jsonb);
end $$;

create function public.isss_finance_budget(action text, data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare b isss.finance_budgets; parent_row isss.finance_budgets; id uuid; note text;
begin
 if not public.isss_can('iss','finance.view') then raise exception 'Denied'; end if;
 if action='request' and public.isss_can('iss','finance.create') then
   if (data->>'amount')::numeric<>round((data->>'amount')::numeric,2) then raise exception 'Invalid precision'; end if;
   perform 1 from isss.fiscal_periods where org='iss' and period=data->>'period' and not closed for share;
   if not found then raise exception 'Budget requires open period'; end if;
   if data->>'kind'<>'annual' then
     select * into strict parent_row from isss.finance_budgets where org='iss' and finance_budgets.id=(data->>'parent')::uuid
      and kind='annual' and period=data->>'period';
   end if;
   insert into isss.finance_budgets(period,title,kind,programme,event,parent,amount,allow_exception,maker)
   values(data->>'period',data->>'title',data->>'kind',nullif(data->>'programme','')::uuid,nullif(data->>'event','')::uuid,parent_row.id,
    (data->>'amount')::numeric,coalesce((data->>'allow_exception')::boolean,false),auth.uid()) returning finance_budgets.id into id;
   insert into isss.finance_control_audit(org,actor,action,target) values('iss',auth.uid(),'budget_requested',id::text);
 elsif action in ('approve','reject') and public.isss_can('iss','finance.'||action) then
   select * into strict b from isss.finance_budgets where org='iss' and finance_budgets.id=(data->>'id')::uuid;
   perform 1 from isss.fiscal_periods where org='iss' and period=b.period and not closed for update;
   if not found or b.maker=auth.uid() then raise exception 'Open period and independent checker required'; end if;
   if b.parent is not null then
     select * into strict parent_row from isss.finance_budgets where org='iss' and finance_budgets.id=b.parent for update;
     if action='approve' and (not exists(select from isss.finance_budget_decisions where org='iss' and budget=b.parent and approved)
       or b.amount+(select coalesce(sum(x.amount),0) from isss.finance_budgets x join isss.finance_budget_decisions d
          on d.org=x.org and d.budget=x.id and d.approved where x.org='iss' and x.parent=b.parent)>parent_row.amount)
     then raise exception 'Allocation exceeds approved annual budget'; end if;
   end if;
   perform 1 from isss.finance_budgets where org='iss' and finance_budgets.id=b.id for update;
   if action='approve' and exists(
     select from isss.finance_budgets x join isss.finance_budget_decisions d on d.org=x.org and d.budget=x.id and d.approved
     where x.org='iss' and x.period=b.period and x.kind=b.kind and
       (b.kind='annual' or (b.kind='programme' and x.programme=b.programme) or
        (b.kind='event' and (select slug from isss.event_revisions where id=x.event)=(select slug from isss.event_revisions where id=b.event))))
   then raise exception 'An approved budget already covers this scope'; end if;
   note:=btrim(data->>'note');
   insert into isss.finance_budget_decisions values('iss',b.id,auth.uid(),action='approve',note);
   id:=b.id;
   insert into isss.finance_control_audit(org,actor,action,target,updated)
   values('iss',auth.uid(),'budget_'||action,id::text,jsonb_build_object('reason',note));
 else raise exception 'Denied'; end if;
 return id;
end $$;

create function isss.finance_request_budget(org_code text, entry uuid) returns uuid
language sql stable set search_path='' as $$
 select coalesce(
  (select budget from isss.finance_entry_meta where org=org_code and request_id=entry),
  (select b.id from isss.welfare_finance f join isss.requests r using(org,request_id)
   join isss.finance_budgets b on b.org=f.org and b.period=r.period and b.programme=f.programme
   join isss.finance_budget_decisions d on d.org=b.org and d.budget=b.id and d.approved
   where f.org=org_code and f.request_id=entry),
  (select b.id from isss.requests r join isss.finance_budgets b using(org,period)
   join isss.finance_budget_decisions d on d.org=b.org and d.budget=b.id and d.approved
   where r.org=org_code and r.request_id=entry and b.kind='annual' and r.reverses is null and isss.finance_kind(r.org,r.debit)='expense'))
$$;

create function isss.finance_budget_usage(org_code text, budget_id uuid) returns table(committed numeric,actual numeric)
language sql stable set search_path='' as $$
 select coalesce(sum(r.amount) filter(where j.request_id is null),0),
   coalesce(sum(r.amount) filter(where j.request_id is not null and rev.request_id is null),0)
 from isss.requests r join isss.decisions d using(org,request_id)
 left join isss.journals j using(org,request_id) left join isss.journals rev on rev.org=j.org and rev.reverses=j.request_id
 where r.org=org_code and d.approved and (isss.finance_request_budget(r.org,r.request_id)=budget_id or
 exists(select from isss.finance_budgets child where child.org=r.org and child.parent=budget_id and child.id=isss.finance_request_budget(r.org,r.request_id)))
$$;

create function isss.finance_budget_check() returns trigger language plpgsql set search_path='' as $$
declare b isss.finance_budgets; usage record; requested isss.requests; entry_budget uuid;
begin
 if not new.approved then return new; end if;
 entry_budget:=isss.finance_request_budget(new.org,new.request_id);
 if entry_budget is null then return new; end if;
 select * into strict requested from isss.requests where org=new.org and request_id=new.request_id;
 -- Lock parent before child, then assess both ceilings against committed and posted entries.
 for b in select * from isss.finance_budgets where org=new.org and
   (id=entry_budget or id=(select parent from isss.finance_budgets where org=new.org and id=entry_budget))
   order by (parent is not null),id for update loop
   if not exists(select from isss.finance_budget_decisions where org=b.org and budget=b.id and approved)
   then raise exception 'Budget not approved'; end if;
   select * into usage from isss.finance_budget_usage(b.org,b.id);
   if usage.committed+usage.actual+requested.amount>b.amount then
     if not b.allow_exception or new.reason not like 'Budget exception: %' then raise exception 'Budget exceeded'; end if;
   end if;
 end loop;
 return new;
end $$;
create trigger finance_budget_check before insert on isss.decisions for each row execute function isss.finance_budget_check();

create function public.isss_finance_budgets(scope text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b)||jsonb_build_object('approved',d.approved,'reason',d.reason,
  'amount',b.amount::text,'committed',u.committed::text,'actual',u.actual::text,'available',(b.amount-u.committed-u.actual)::text)
  order by b.period,b.title)
 from isss.finance_budgets b left join isss.finance_budget_decisions d on d.org=b.org and d.budget=b.id
 cross join lateral isss.finance_budget_usage(b.org,b.id) u where b.org=scope),'[]'::jsonb);
end $$;

create function public.isss_finance_budget_targets() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can('iss','finance.view') or not public.isss_can('iss','finance.create') then raise exception 'Denied'; end if;
 return jsonb_build_object('programmes',coalesce((select jsonb_agg(jsonb_build_array(p.id,p.title) order by p.title)
    from isss.welfare_programmes p where p.org='iss' and (p.status not in ('draft','archived') or isss.welfare_role(p.id) is not null)),'[]'::jsonb),
    'events',coalesce((select jsonb_agg(jsonb_build_array(e.id,e.title) order by e.title) from (
      select distinct on (slug) id,title from isss.event_revisions where state='published' or
      (state='draft' and public.isss_can('iss','events.view')) order by slug,created desc
    ) e),'[]'::jsonb));
end $$;

create function public.isss_finance_submit(token uuid, data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare debit text:=data->>'debit'; credit text:=data->>'credit'; category text:=btrim(data->>'category');
  reference text:=nullif(btrim(data->>'reference'),''); amount numeric:=(data->>'amount')::numeric;
  period_code text:=data->>'period'; booked date:=(data->>'date')::date; budget_id uuid:=nullif(data->>'budget','')::uuid;
  opening boolean:=coalesce((data->>'opening')::boolean,false); opening_key text; meta isss.finance_entry_meta; prior isss.finance_entry_meta;
  debit_kind text:=isss.finance_kind('iss',debit); credit_kind text:=isss.finance_kind('iss',credit);
begin
 if not public.isss_can('iss','finance.view') or not public.isss_can('iss','finance.create') then raise exception 'Denied'; end if;
 if debit_kind='clearing' or credit_kind='clearing' then raise exception 'Use the controlled transfer workflow'; end if;
 if opening then
   if budget_id is not null or not ((debit_kind='equity' and credit_kind in ('liability','asset','bank','cash'))
      or (credit_kind='equity' and debit_kind in ('liability','asset','bank','cash')))
    or not exists(select from isss.fiscal_periods where org='iss' and period=period_code and starts=booked)
   then raise exception 'Opening entries must balance to equity on the first day of a period'; end if;
   opening_key:=period_code||':'||case when debit_kind='equity' then credit else debit end;
   category:='Opening balance';
 end if;
 if budget_id is not null and (debit_kind<>'expense' or not exists(select from isss.finance_budgets b
   join isss.finance_budget_decisions d on d.org=b.org and d.budget=b.id and d.approved
   where b.org='iss' and b.id=budget_id and b.period=period_code)) then raise exception 'Select an approved expense budget in this period'; end if;
 perform public.isss_submit('iss',token,period_code,booked,debit,credit,amount,data->>'memo',
    not opening and credit_kind='income' and debit_kind in ('cash','bank'));
 meta:=row('iss',token,category,reference,opening_key,budget_id);
 insert into isss.finance_entry_meta select meta.* on conflict(org,request_id) do nothing;
 if not found then
   select * into strict prior from isss.finance_entry_meta where org='iss' and request_id=token;
   if prior is distinct from meta then raise exception 'Entry classification changed'; end if;
 end if;
 return token;
end $$;

create function isss.finance_post_guard() returns trigger
language plpgsql set search_path='' as $$
declare r isss.requests; award isss.welfare_applications; execution isss.finance_executions;
begin
 select * into strict r from isss.requests where org=new.org and request_id=new.request_id;
 if r.reverses is not null and exists(select from isss.finance_transfer_legs where org=new.org and request_id=r.reverses)
  and not exists(select from isss.finance_transfer_legs l join isss.finance_transfers t on t.id=l.transfer
    join isss.finance_transfer_legs original on original.transfer=t.reverses and original.org=l.org
    where l.org=new.org and l.request_id=new.request_id and original.request_id=r.reverses) then
   raise exception 'Reverse both transfer legs together';
 end if;
 if not exists(select from isss.finance_transfer_legs where org=new.org and request_id=new.request_id)
  and (isss.finance_kind(new.org,r.debit)='clearing' or isss.finance_kind(new.org,r.credit)='clearing') then
   raise exception 'Clearing accounts require a linked transfer';
 end if;
 select a.* into award from isss.welfare_finance f join isss.welfare_applications a
 on a.org=f.org and a.programme=f.programme and a.id=f.application
 where f.org=new.org and f.request_id=new.request_id;
 select * into execution from isss.finance_executions where org=new.org and request_id=new.request_id;
 if award.id is not null and (award.status<>'approved' or award.assistance is distinct from r.amount
    or award.purged_at is not null or award.retain_until<=now() or execution.asset is null
    or not exists(select from isss.welfare_programmes p where p.org=award.org and p.id=award.programme and p.status='assistance')
    or not exists(select from storage.objects where bucket_id='isss-finance-evidence' and name=execution.asset))
 then raise exception 'Approved award and payment evidence required'; end if;
 if new.org='iss' and r.reverses is null and execution.request_id is null
  and (isss.finance_kind(new.org,r.debit)='expense' or isss.finance_kind(new.org,r.credit) in ('cash','bank'))
  and not exists(select from isss.finance_transfer_legs where org=new.org and request_id=new.request_id)
  and not exists(select from isss.finance_entry_meta where org=new.org and request_id=new.request_id and opening_key is not null)
 then raise exception 'Record payment execution before posting'; end if;
 return new;
end $$;
create trigger finance_post_guard before insert on isss.journals for each row execute function isss.finance_post_guard();
create function isss.finance_number_voucher() returns trigger
language plpgsql set search_path='' as $$
begin
 if exists(select from isss.finance_executions where org=new.org and request_id=new.request_id)
  or exists(select from isss.cash_items where org=new.org and request_id=new.request_id and direction=-1 and kind<>'reversal')
 then insert into isss.finance_vouchers values(new.org,new.request_id,new.period,isss.next_number(new.org,new.period,'voucher')); end if;
 return new;
end $$;
create trigger finance_number_voucher after insert on isss.journals for each row execute function isss.finance_number_voucher();

create function public.isss_finance_execute(scope text, token uuid, payment_ref text, evidence text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare previous isss.finance_executions; r isss.requests; award_programme uuid;
begin
 if scope is distinct from 'iss' or not public.isss_can(scope,'finance.view') or not public.isss_can(scope,'finance.execute')
 then raise exception 'Denied'; end if;
 perform 1 from isss.organisations where code=scope for share;
 -- Welfare workflow already takes the programme lock before the application lock.
 select programme into award_programme from isss.welfare_finance where org=scope and request_id=token;
 if award_programme is not null then
   perform 1 from isss.welfare_programmes where org=scope and id=award_programme for share;
   perform 1 from isss.welfare_applications where org=scope and id=token for share;
 end if;
 select * into strict r from isss.requests where org=scope and request_id=token for update;
 if not exists(select from isss.decisions where org=scope and request_id=token and approved)
     or r.reverses is not null
     or not (award_programme is not null or isss.finance_kind(scope,r.debit)='expense' or isss.finance_kind(scope,r.credit) in ('cash','bank'))
     or exists(select from isss.finance_entry_meta where org=scope and request_id=token and opening_key is not null)
     or exists(select from isss.finance_transfer_legs where org=scope and request_id=token)
 then raise exception 'Not an approved payment request'; end if;
 select * into previous from isss.finance_executions where org=scope and request_id=token;
 if found then
   if previous.payment_reference is distinct from btrim(payment_ref) or previous.asset is distinct from evidence
   then raise exception 'Execution record already exists'; end if;
 else
   if (evidence is not null and not exists(select from storage.objects where bucket_id='isss-finance-evidence'
        and name=evidence and owner_id=auth.uid()::text))
    or exists(select from isss.journals where org=scope and request_id=token)
   then raise exception 'Evidence unavailable or request already posted'; end if;
   insert into isss.finance_executions(org,request_id,executor,payment_reference,asset)
    values(scope,token,auth.uid(),btrim(payment_ref),evidence);
   insert into isss.finance_control_audit(org,actor,action,target)
    values(scope,auth.uid(),'payment_recorded',token::text);
 end if;
 return public.isss_post(scope,token);
end $$;

create function public.isss_finance_reconcile(scope text, token uuid, account_code text, statement_day date,
 statement_ref text, statement_amount numeric) returns void language plpgsql security definer set search_path='' as $$
declare expected numeric; prior isss.finance_reconciliation;
begin
 if not public.isss_can(scope,'finance.view') or not public.isss_can(scope,'finance.edit')
 or isss.finance_kind(scope,account_code) not in ('cash','bank') then raise exception 'Denied'; end if;
 select case when r.debit=account_code then r.amount else -r.amount end into strict expected
 from isss.journals j join isss.requests r using(org,request_id)
 where j.org=scope and j.request_id=token and account_code in (r.debit,r.credit) and r.entry_date<=statement_day;
 if expected is distinct from statement_amount then raise exception 'Statement amount does not match the journal leg'; end if;
 insert into isss.finance_reconciliation(org,request_id,account,reconciler,statement_date,reference)
 values(scope,token,account_code,auth.uid(),statement_day,btrim(statement_ref))
 on conflict(org,request_id,account) do nothing;
 if not found then
  select * into strict prior from isss.finance_reconciliation where org=scope and request_id=token and account=account_code;
  if prior.reference is distinct from btrim(statement_ref) or prior.statement_date is distinct from statement_day
  then raise exception 'Already reconciled'; end if;
 else insert into isss.finance_control_audit(org,actor,action,target) values(scope,auth.uid(),'reconciled',token::text);
 end if;
end $$;

create function public.isss_finance_queue(scope text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return coalesce((select jsonb_agg(q order by q.entry_date desc) from (
 select r.request_id,r.period,r.entry_date,r.memo,r.debit,r.credit,r.amount::text,r.maker,d.checker,d.approved,d.reason,r.reverses,
  f.application is not null as welfare, e.category, r.reverses is null and
  (f.application is not null or isss.finance_kind(r.org,r.debit)='expense' or isss.finance_kind(r.org,r.credit) in ('cash','bank'))
  and e.opening_key is null as payment
 from isss.requests r left join isss.decisions d using (org,request_id)
 left join isss.welfare_finance f using (org,request_id) left join isss.finance_entry_meta e using(org,request_id)
 where r.org=scope and not exists(select from isss.journals j where j.org=r.org and j.request_id=r.request_id)
 and not exists(select from isss.finance_transfer_legs l where l.org=r.org and l.request_id=r.request_id)
 order by r.entry_date desc,r.request_id limit 200
 ) q),'[]'::jsonb);
end $$;

create function public.isss_finance_document(scope text, token uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') or not public.isss_can(scope,'finance.print') then raise exception 'Denied'; end if;
 return (select jsonb_build_object('org',j.org,'period',j.period,'journal',j.journal_no,'receipt',j.receipt_no,
  'voucher',v.number,'amount',r.amount::text,'date',r.entry_date,'memo',r.memo,'reference',coalesce(e.payment_reference,m.reference,c.reference),
  'reversed',exists(select from isss.journals x where x.org=j.org and x.reverses=j.request_id),'currency','INR')
 from isss.journals j join isss.requests r using(org,request_id)
 left join isss.finance_vouchers v using(org,request_id) left join isss.finance_executions e using(org,request_id)
 left join isss.finance_entry_meta m using(org,request_id) left join isss.cash_items c using(org,request_id)
 where j.org=scope and j.request_id=token and (j.receipt_no is not null or v.number is not null));
end $$;

create function public.isss_finance_report(scope text, filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare consolidated boolean:=scope='consolidated'; mode text:=coalesce(filters->>'mode','view');
 section text:=coalesce(filters->>'section','general'); first_day date:=nullif(filters->>'from','')::date;
 last_day date:=nullif(filters->>'to','')::date; orgs text[]; org_code text; result jsonb;
 offset_rows integer:=coalesce((filters->>'offset')::integer,0);
begin
 if scope is null or scope not in ('iss','pap','consolidated') or mode not in ('view','print','export')
 or section not in ('general','cash','bank','receipts','payments','donations','membership','welfare','transfers')
 or offset_rows<0 or first_day>last_day then raise exception 'Invalid report'; end if;
 orgs:=case when consolidated then array['iss','pap'] else array[scope] end;
 foreach org_code in array orgs loop
  if not public.isss_can(org_code,'finance.view') or (consolidated and not public.isss_can(org_code,'finance.consolidate'))
   or (mode<>'view' and not public.isss_can(org_code,'finance.'||mode)) then raise exception 'Denied'; end if;
 end loop;
 with source as (
  select r.org,r.period,r.request_id,r.entry_date,j.journal_no,j.receipt_no,v.number as voucher_no,r.debit,r.credit,r.memo,
   r.amount,r.reverses,isss.finance_kind(r.org,r.debit) dk,isss.finance_kind(r.org,r.credit) ck,
   coalesce(m.category,c.kind,'Journal') category,coalesce(e.payment_reference,m.reference,c.reference) reference,
   l.transfer as transfer_id,e.asset as evidence,w.application is not null as welfare,
   w.programme, mf.member is not null or lower(coalesce(m.category,''))='membership fees' as membership,
   exists(select from isss.finance_reconciliation x where x.org=r.org and x.request_id=r.request_id) reconciled
  from isss.journals j join isss.requests r using(org,request_id)
  left join isss.finance_entry_meta m using(org,request_id) left join isss.cash_items c using(org,request_id)
  left join isss.finance_vouchers v using(org,request_id) left join isss.finance_executions e using(org,request_id)
  left join isss.finance_transfer_legs l using(org,request_id)
  left join isss.welfare_finance w using(org,request_id)
  left join isss.member_fees mf on mf.org=j.org and mf.payment=j.request_id
  where r.org=any(orgs) and (nullif(case when consolidated and r.org='pap' then coalesce(filters->>'pap_period',filters->>'period') else filters->>'period' end,'') is null
    or r.period=case when consolidated and r.org='pap' then coalesce(filters->>'pap_period',filters->>'period') else filters->>'period' end)
   and (last_day is null or r.entry_date<=last_day)
 ), categorized as (
  select * from source where (nullif(filters->>'account','') is null or filters->>'account' in (debit,credit))
   and (nullif(filters->>'category','') is null or lower(category)=lower(filters->>'category'))
   and (nullif(filters->>'search','') is null or position(lower(left(filters->>'search',150)) in lower(memo||' '||coalesce(reference,'')))>0)
   and case section when 'cash' then 'cash' in (dk,ck) when 'bank' then 'bank' in (dk,ck)
     when 'receipts' then receipt_no is not null when 'payments' then voucher_no is not null or (category in ('expense','refund') and ck in ('bank','cash'))
     when 'donations' then lower(category) in ('donations','contributions','donations and contributions')
     when 'membership' then membership when 'welfare' then welfare when 'transfers' then transfer_id is not null else true end
 ), in_range as (select * from categorized where first_day is null or entry_date>=first_day),
 pages as (select *, amount::text as exact_amount from in_range order by entry_date desc,org,journal_no desc
              limit case when mode='export' then 5000 else 200 end offset offset_rows),
 legs as (
  select r.org,x.account,x.kind,r.entry_date,x.dr,x.cr
   from categorized r cross join lateral (values(r.debit,r.dk,r.amount,0::numeric),(r.credit,r.ck,0::numeric,r.amount)) x(account,kind,dr,cr)
   where nullif(filters->>'account','') is null or x.account=filters->>'account'
 ), balances as (
  select org,account,kind,coalesce(sum(dr-cr) filter(where entry_date<first_day),0)::text opening,
    coalesce(sum(dr) filter(where first_day is null or entry_date>=first_day),0)::text debit,
    coalesce(sum(cr) filter(where first_day is null or entry_date>=first_day),0)::text credit,sum(dr-cr)::text closing
  from legs group by org,account,kind
 ), summary as (
  select date_trunc('month',entry_date)::date as month_start,
    coalesce(sum((case when ck='income' then amount else 0 end)-(case when dk='income' then amount else 0 end)),0)::text income,
    coalesce(sum((case when dk='expense' then amount else 0 end)-(case when ck='expense' then amount else 0 end)),0)::text expense
   from in_range where not consolidated or transfer_id is null group by 1
 ), programme_totals as (
  select programme,coalesce(sum(amount),0)::text actual from in_range w where programme is not null
   and not exists(select from isss.journals r join isss.requests q using(org,request_id) where r.org=w.org and r.reverses=w.request_id
     and (last_day is null or q.entry_date<=last_day))
  group by programme
 )
 select jsonb_build_object('currency','INR','total',(select count(*) from in_range),
  'rows',coalesce((select jsonb_agg((to_jsonb(p)-'amount') order by p.entry_date desc,p.org,p.journal_no desc) from pages p),'[]'::jsonb),
  'accounts',coalesce((select jsonb_agg(b order by org,account) from balances b),'[]'::jsonb),
  'monthly',coalesce((select jsonb_agg(jsonb_build_object('month',s.month_start,'income',s.income,'expense',s.expense) order by s.month_start) from summary s),'[]'::jsonb),
  'income',coalesce((select sum(s.income::numeric) from summary s),0)::text,
  'expense',coalesce((select sum(s.expense::numeric) from summary s),0)::text,
  'transfer_pairs_eliminated',(select count(*) from (select transfer_id from in_range where consolidated and transfer_id is not null group by transfer_id having count(*)=2) matched),
  'unmatched_transfer_legs',(select count(*) from (select transfer_id from in_range where consolidated and transfer_id is not null group by transfer_id having count(*)=1) unmatched),
  'programmes',coalesce((select jsonb_agg(jsonb_build_object('programme',p.title,'allocated',p.budget::text,'actual',pt.actual,
    'variance',(p.budget-pt.actual::numeric)::text) order by p.title) from programme_totals pt join isss.welfare_programmes p on p.org='iss' and p.id=pt.programme),'[]'::jsonb))
 into result;
 return result;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('isss-finance-evidence','isss-finance-evidence',false,5242880,array['application/pdf','image/png','image/jpeg']);
create function public.isss_finance_evidence_readable(asset_key text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from isss.finance_executions e where e.asset=asset_key and public.isss_can(e.org,'finance.view') and public.isss_can(e.org,'finance.execute'))
$$;
create policy isss_finance_evidence_upload on storage.objects for insert to authenticated with check(
 bucket_id='isss-finance-evidence' and name ~ '^[0-9a-f-]{36}[.](pdf|jpg|png)$'
 and owner_id=auth.uid()::text and public.isss_can('iss','finance.view') and public.isss_can('iss','finance.execute')
);
create policy isss_finance_evidence_read on storage.objects for select to authenticated using(
 bucket_id='isss-finance-evidence' and public.isss_finance_evidence_readable(name)
);
revoke all on function isss.finance_kind(text,text),isss.finance_request_budget(text,uuid),isss.finance_budget_usage(text,uuid),
 isss.finance_budget_check(),isss.finance_post_guard(),isss.finance_number_voucher() from public,anon,authenticated;
revoke all on function public.isss_finance_setup(text,text,jsonb),public.isss_finance_catalog(text),
 public.isss_finance_transfer(uuid,text,jsonb),public.isss_finance_transfers(text),public.isss_finance_budget(text,jsonb),
 public.isss_finance_budgets(text),public.isss_finance_budget_targets(),public.isss_finance_submit(uuid,jsonb),public.isss_finance_execute(text,uuid,text,text),
 public.isss_finance_reconcile(text,uuid,text,date,text,numeric),public.isss_finance_queue(text),public.isss_finance_document(text,uuid),
 public.isss_finance_report(text,jsonb),public.isss_finance_evidence_readable(text) from public,anon,authenticated;
grant execute on function public.isss_finance_setup(text,text,jsonb),public.isss_finance_catalog(text),
 public.isss_finance_transfer(uuid,text,jsonb),public.isss_finance_transfers(text),public.isss_finance_budget(text,jsonb),
 public.isss_finance_budgets(text),public.isss_finance_budget_targets(),public.isss_finance_submit(uuid,jsonb),public.isss_finance_execute(text,uuid,text,text),
 public.isss_finance_reconcile(text,uuid,text,date,text,numeric),public.isss_finance_queue(text),public.isss_finance_document(text,uuid),
 public.isss_finance_report(text,jsonb),public.isss_finance_evidence_readable(text) to authenticated;
commit;
