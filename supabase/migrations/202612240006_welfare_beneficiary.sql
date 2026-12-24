begin;
create function public.isss_welfare_beneficiary(application_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare source isss.welfare_applications;
begin
 select * into strict source from isss.welfare_applications a
 where a.org='iss' and a.id=application_id and a.status in ('approved','provided') and a.retain_until>now() and a.purged_at is null;
 if isss.welfare_role(source.programme) is null then raise exception 'Denied'; end if;
 -- Related applications are suggestions, never merged into a permanent identity.
 return (select coalesce(jsonb_agg(jsonb_build_object(
   'reference',a.reference,'programme',p.title,'status',a.status,'amount',a.assistance,
   'submitted',a.submitted,'current',a.id=application_id)
   order by a.submitted desc),'[]'::jsonb)
 from isss.welfare_applications a join isss.welfare_programmes p on p.org=a.org and p.id=a.programme
 where a.org=source.org and a.status in ('approved','provided') and a.purged_at is null and a.retain_until>now()
 and a.email=source.email and lower(a.applicant)=lower(source.applicant)
 and isss.welfare_role(a.programme) is not null);
end $$;
revoke all on function public.isss_welfare_beneficiary(uuid) from public,anon,authenticated;
grant execute on function public.isss_welfare_beneficiary(uuid) to authenticated;
commit;
