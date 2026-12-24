begin;
-- Only the private, paired transfer RPC can create a matching leg marker.
-- Unmarked PAP postings still require the existing hall cash entry and checks.
create or replace function isss.check_cash() returns trigger language plpgsql set search_path='' as $$
declare c isss.cash_items; b isss.bookings; balance numeric;
begin
 select * into c from isss.cash_items where org=new.org and request_id=new.request_id;
 if not found then
  if exists(select from isss.organisations where code=new.org and 'bookings'=any(modules))
     and not exists(select from isss.finance_transfer_legs l where l.org=new.org and l.request_id=new.request_id) then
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

create or replace function public.isss_finance_budget(action text, data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare b isss.finance_budgets; parent_row isss.finance_budgets; result_id uuid; note text;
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
    (data->>'amount')::numeric,coalesce((data->>'allow_exception')::boolean,false),auth.uid()) returning finance_budgets.id into result_id;
   insert into isss.finance_control_audit(org,actor,action,target) values('iss',auth.uid(),'budget_requested',result_id::text);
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
   result_id:=b.id;
   insert into isss.finance_control_audit(org,actor,action,target,updated)
   values('iss',auth.uid(),'budget_'||action,result_id::text,jsonb_build_object('reason',note));
 else raise exception 'Denied'; end if;
 return result_id;
end $$;
commit;
