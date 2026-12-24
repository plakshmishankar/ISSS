begin;
-- Bound anonymous intake without relying on client headers or an optional gateway.
create index event_requests_revision_created on isss.event_requests(revision,created);
create or replace function public.isss_event_request(event_id uuid, request_kind text, applicant text, contact text)
returns void language plpgsql security definer set search_path='' as $$
declare r isss.event_revisions;
begin
 select * into strict r from isss.event_revisions where id=event_id for update;
 if r.state<>'published' or r.starts<=now() or request_kind not in ('registration','venue')
 or (request_kind='registration' and not r.registration_open) then
   raise exception 'This event is not accepting that request';
 end if;
 if exists(select from isss.event_requests where revision=event_id and kind=request_kind and email=lower(btrim(contact))) then return; end if;
 if (select count(*) from isss.event_requests where revision=event_id and created>now()-interval '1 hour')>=200 then
   raise exception 'Intake temporarily busy; please try later';
 end if;
 insert into isss.event_requests(revision,kind,name,email) values(event_id,request_kind,btrim(applicant),lower(btrim(contact)));
end $$;
revoke all on function public.isss_event_request(uuid,text,text,text) from public;
grant execute on function public.isss_event_request(uuid,text,text,text) to anon,authenticated;
commit;
