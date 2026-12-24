begin;
alter table isss.finance_entry_meta drop constraint finance_entry_meta_org_opening_key_key;
create index finance_entry_opening_key on isss.finance_entry_meta(org,opening_key) where opening_key is not null;

create function isss.finance_unique_opening() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.opening_key is null then return new; end if;
 perform pg_advisory_xact_lock(hashtext(new.org),hashtext(new.opening_key));
 if exists(select from isss.finance_entry_meta m left join isss.decisions d using(org,request_id)
   where m.org=new.org and m.opening_key=new.opening_key and m.request_id<>new.request_id
    and d.approved is distinct from false
    and not exists(select from isss.journals j where j.org=m.org and j.reverses=m.request_id))
 then raise exception 'Opening balance already requested for this account and period' using errcode='23505'; end if;
 return new;
end $$;
create trigger finance_unique_opening before insert on isss.finance_entry_meta
for each row execute function isss.finance_unique_opening();

create function public.isss_finance_opening(scope text, token uuid, terms jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare debit text:=terms->>'debit'; credit text:=terms->>'credit'; period_code text:=terms->>'period';
 booked date:=(terms->>'date')::date; debit_kind text; credit_kind text; balance_key text;
 original uuid:=nullif(terms->>'original_id','')::uuid; entry_category text:='Opening balance';
begin
 if scope is distinct from 'pap' or not public.isss_can(scope,'finance.view')
  or not public.isss_can(scope,case when original is null then 'finance.create' else 'finance.reverse' end)
  or not public.isss_can(scope,'settings.manage')
 then raise exception 'Denied'; end if;
 debit_kind:=isss.finance_kind(scope,debit);credit_kind:=isss.finance_kind(scope,credit);
 if not ((debit_kind='equity' and credit_kind in ('liability','asset','bank','cash'))
      or (credit_kind='equity' and debit_kind in ('liability','asset','bank','cash')))
 then raise exception 'Opening entries must balance to equity'; end if;
 if original is null then
  if not exists(select from isss.fiscal_periods where org=scope and period=period_code and starts=booked)
  then raise exception 'Use the first day of the period'; end if;
  balance_key:=period_code||':'||case when debit_kind='equity' then credit else debit end;
 else
  if not exists(select from isss.finance_entry_meta m where m.org=scope and m.request_id=original and m.opening_key is not null)
  then raise exception 'Only a posted opening can be reversed here'; end if;
  entry_category:='Opening reversal';
 end if;
 -- The normal immutable request, independent decision and post still apply.
 perform isss.isss_submit(scope,token,period_code,booked,debit,credit,(terms->>'amount')::numeric,terms->>'memo',false,original);
 insert into isss.finance_entry_meta(org,request_id,category,opening_key)
 values(scope,token,entry_category,balance_key) on conflict(org,request_id) do nothing;
 if not found and not exists(select from isss.finance_entry_meta m where m.org=scope and m.request_id=token
      and m.category=entry_category and m.opening_key is not distinct from balance_key)
 then raise exception 'Entry classification changed'; end if;
 return token;
end $$;

create or replace function isss.check_cash() returns trigger language plpgsql set search_path='' as $$
declare c isss.cash_items; b isss.bookings; balance numeric;
begin
 select * into c from isss.cash_items where org=new.org and request_id=new.request_id;
 if not found then
  if exists(select from isss.organisations where code=new.org and 'bookings'=any(modules))
     and not exists(select from isss.finance_transfer_legs l where l.org=new.org and l.request_id=new.request_id)
     and not exists(select from isss.finance_entry_meta m where m.org=new.org and m.request_id=new.request_id
           and (m.opening_key is not null or m.category='Opening reversal'))
  then raise exception 'Hall entry required'; end if;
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

revoke all on function isss.finance_unique_opening(),public.isss_finance_opening(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.isss_finance_opening(text,uuid,jsonb) to authenticated;

create or replace function public.isss_finance_budgets(scope text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.isss_can(scope,'finance.view') then raise exception 'Denied'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b)||jsonb_build_object('approved',d.approved,'reason',d.reason,
  'amount',b.amount::text,'committed',u.committed::text,'actual',u.actual::text,
  'available',(b.amount-u.committed-u.actual)::text,'variance',(b.amount-u.actual)::text)
  order by b.period,b.title)
 from isss.finance_budgets b left join isss.finance_budget_decisions d on d.org=b.org and d.budget=b.id
 cross join lateral isss.finance_budget_usage(b.org,b.id) u where b.org=scope),'[]'::jsonb);
end $$;
commit;
