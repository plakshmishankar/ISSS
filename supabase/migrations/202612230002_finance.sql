begin;

create table isss.ledger_accounts (
 org text references isss.organisations, code text check (trim(code) <> ''),
 active boolean not null default true, primary key(org,code)
);
create table isss.fiscal_periods (
 org text references isss.organisations, period text check(period ~ '^[A-Za-z0-9_-]+$'),
 starts date not null, ends date not null, closed boolean not null default false,
 primary key(org,period), check(starts <= ends)
);
create table isss.counters (
 org text, period text, series text check(series in ('booking','journal','receipt')),
 last_number bigint not null check(last_number>0), primary key(org,period,series),
 foreign key(org,period) references isss.fiscal_periods
);
create table isss.requests (
 org text, request_id uuid, maker uuid not null, period text not null,
 entry_date date not null, debit text not null, credit text not null,
 amount numeric(18,2) not null check(amount>0 and amount< 'Infinity'::numeric),
 memo text not null check(length(trim(memo)) between 1 and 500),
 receipt boolean not null, reverses uuid, primary key(org,request_id),
 foreign key(org,maker) references isss.assignments,
 foreign key(org,period) references isss.fiscal_periods,
 foreign key(org,debit) references isss.ledger_accounts,
 foreign key(org,credit) references isss.ledger_accounts,
 check(debit<>credit), check(reverses is null or not receipt),
 unique(org,request_id,period), unique(org,request_id,maker)
);
create table isss.decisions (
 org text, request_id uuid, maker uuid not null, checker uuid not null,
 approved boolean not null, reason text not null check(length(trim(reason)) between 1 and 500),
 primary key(org,request_id), check(maker<>checker),
 foreign key(org,request_id,maker) references isss.requests(org,request_id,maker),
 foreign key(org,checker) references isss.assignments,
 unique(org,request_id,approved)
);
create table isss.journals (
 org text, request_id uuid, period text not null, executor uuid not null,
 approved boolean not null default true check(approved),
 journal_no bigint not null check(journal_no>0), receipt_no bigint check(receipt_no>0),
 reverses uuid, primary key(org,request_id), unique(org,period,journal_no),
 unique(org,period,receipt_no), unique(org,reverses),
 foreign key(org,executor) references isss.assignments,
 foreign key(org,request_id,period) references isss.requests(org,request_id,period),
 foreign key(org,request_id,approved) references isss.decisions(org,request_id,approved),
 foreign key(org,reverses) references isss.journals
);
alter table isss.requests add foreign key(org,reverses) references isss.journals;
create table isss.finance_audit (
 id bigint generated always as identity primary key,
 org text not null, request_id uuid not null, actor uuid not null,
 event text not null check(event in ('submitted','approved','rejected','posted')),
 occurred_at timestamptz not null default clock_timestamp(),
 unique(org,request_id,event),
 foreign key(org,actor) references isss.assignments,
 foreign key(org,request_id) references isss.requests
);

-- A single immutable amount produces both legs; no independently editable lines.
create view isss.journal_lines with (security_invoker=true) as
 select j.org,j.request_id,j.period,j.journal_no,r.entry_date,leg.account,leg.amount
 from isss.journals j join isss.requests r using(org,request_id)
 cross join lateral (values(r.debit,r.amount),(r.credit,-r.amount)) leg(account,amount);

create function isss.immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Append only'; end $$;
do $$
declare t text;
begin
 foreach t in array array['requests','decisions','journals','finance_audit','history'] loop
  execute format('create trigger immutable before update or delete or truncate on isss.%I for each statement execute function isss.immutable()',t);
 end loop;
 foreach t in array array['ledger_accounts','fiscal_periods','counters','requests','decisions','journals','finance_audit'] loop
  execute format('alter table isss.%I enable row level security',t);
  execute format('revoke all on isss.%I from public, anon, authenticated',t);
 end loop;
end $$;

-- Internal only. Allocation and the consuming insert share a transaction.
create function isss.next_number(scope text, fy text, kind text) returns bigint
language sql set search_path='' as $$
 insert into isss.counters as c values(scope,fy,kind,1)
 on conflict(org,period,series) do update set last_number=c.last_number+1
 returning last_number
$$;

create function isss.check_entry(r isss.requests) returns void
language plpgsql set search_path='' as $$
begin
 perform 1 from isss.fiscal_periods where org=r.org and period=r.period
 and not closed and r.entry_date between starts and ends for share;
 if not found then raise exception 'Invalid or closed period'; end if;
 perform 1 from isss.ledger_accounts where org=r.org and code=r.debit and active for share;
 if not found then raise exception 'Invalid debit'; end if;
 perform 1 from isss.ledger_accounts where org=r.org and code=r.credit and active for share;
 if not found then raise exception 'Invalid credit'; end if;
 if r.reverses is not null and not exists(
  select from isss.journals j join isss.requests original using(org,request_id)
  where j.org=r.org and j.request_id=r.reverses and j.reverses is null
  and original.debit=r.credit and original.credit=r.debit and original.amount=r.amount
  and r.entry_date>=original.entry_date
 ) then raise exception 'Invalid reversal'; end if;
end $$;

create function public.isss_submit(scope text, token uuid, fy text, booked date,
 debit_account text, credit_account text, value numeric, description text,
 issue_receipt boolean default false, original_id uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare r isss.requests; existing isss.requests;
begin
 perform 1 from isss.organisations where code=scope for share;
 if not public.isss_can(scope,case when original_id is null then 'finance.create' else 'finance.reverse' end)
 then raise exception 'Denied'; end if;
 if value<>round(value,2) then raise exception 'Invalid precision'; end if;
 r:=row(scope,token,auth.uid(),fy,booked,debit_account,credit_account,value,description,issue_receipt,original_id);
 insert into isss.requests select r.* on conflict(org,request_id) do nothing;
 if not found then
  select * into strict existing from isss.requests where org=scope and request_id=token;
  if existing is distinct from r then raise exception 'Request key reused'; end if;
 else
  perform isss.check_entry(r);
  insert into isss.finance_audit(org,request_id,actor,event) values(scope,token,auth.uid(),'submitted');
 end if;
 return token;
end $$;

create function public.isss_decide(scope text, token uuid, accept boolean, note text) returns void
language plpgsql security definer set search_path='' as $$
declare r isss.requests;
begin
 perform 1 from isss.organisations where code=scope for share;
 if not public.isss_can(scope,case when accept then 'finance.approve' else 'finance.reject' end)
 then raise exception 'Denied'; end if;
 select * into strict r from isss.requests where org=scope and request_id=token for update;
 if accept then perform isss.check_entry(r); end if;
 insert into isss.decisions values(scope,token,r.maker,auth.uid(),accept,note);
 insert into isss.finance_audit(org,request_id,actor,event)
 values(scope,token,auth.uid(),case when accept then 'approved' else 'rejected' end);
end $$;

create function public.isss_post(scope text, token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r isss.requests; j isss.journals;
begin
 perform 1 from isss.organisations where code=scope for share;
 if not public.isss_can(scope,'finance.execute') then raise exception 'Denied'; end if;
 select * into strict r from isss.requests where org=scope and request_id=token for update;
 select * into j from isss.journals where org=scope and request_id=token;
 if found then return to_jsonb(j); end if;
 if not exists(select from isss.decisions where org=scope and request_id=token and approved)
 then raise exception 'Approval required'; end if;
 perform isss.check_entry(r);
 insert into isss.journals(org,request_id,period,executor,journal_no,receipt_no,reverses)
 values(scope,token,r.period,auth.uid(),isss.next_number(scope,r.period,'journal'),
 case when r.receipt then isss.next_number(scope,r.period,'receipt') end,r.reverses)
 returning * into j;
 insert into isss.finance_audit(org,request_id,actor,event) values(scope,token,auth.uid(),'posted');
 return to_jsonb(j);
end $$;

create function public.isss_ledger(scope text, fy text, after_number bigint default 0)
returns table(journal_no bigint, receipt_no bigint, request_id uuid, entry_date date,
 debit text, credit text, amount text, memo text, reverses uuid)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return query
 select j.journal_no,j.receipt_no,j.request_id,r.entry_date,r.debit,r.credit,
        r.amount::text,r.memo,j.reverses
 from isss.journals j join isss.requests r on r.org=j.org and r.request_id=j.request_id
 where j.org=scope and j.period=fy and j.journal_no>after_number
 order by j.journal_no limit 100;
end $$;

revoke all on all functions in schema isss from public,anon,authenticated;
revoke all on function public.isss_ledger(text,text,bigint) from public,anon;
grant execute on function public.isss_ledger(text,text,bigint) to authenticated;
revoke all on function public.isss_submit(text,uuid,text,date,text,text,numeric,text,boolean,uuid),
 public.isss_decide(text,uuid,boolean,text),public.isss_post(text,uuid) from public,anon;
grant execute on function public.isss_submit(text,uuid,text,date,text,text,numeric,text,boolean,uuid),
 public.isss_decide(text,uuid,boolean,text),public.isss_post(text,uuid) to authenticated;
commit;
