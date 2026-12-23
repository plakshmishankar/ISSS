# Effective permissions

Matrix columns = assigned organisations; rows = module × action from requirements §6. Unchecked or absent means deny. Separate view, print, export, execution, approval and administration. Templates listed in §6 and user copies prefill checkboxes only; never grant by title. Show before/after diff and effective rights before saving.

Store assignments(organisation_id,user_id,status), capabilities(module,action), grants(organisation_id,user_id,capability,delegable) and versioned templates. Grants reference the composite assignment. Enforce active global account, active assignment, enabled module, current explicit action, resource restrictions and privileged MFA assurance on each request. No implicit platform bypass. Trust access does not imply PAP access.

Enable RLS with USING and WITH CHECK on tenant tables and equivalent storage policies. Deny anonymous access except approved public projections. Use auth.uid() rather than caller-supplied actor IDs. Restrict elevated functions to explicit callers, fixed search paths and qualified objects. Recheck grants inside sensitive transactions; never trust stale token roles.

Bootstrap first admin via audited operator procedure in a verified new environment. Invitations use server-only Auth administration after scoped checks. Require manage-users plus delegable subset for changes; prevent self-escalation, broader copies and last-admin removal. Lock assignment/version, validate diff, write grants and append actor, timestamp, target, organisation, reason and before/after in one transaction. Revoke immediately on suspension. Prevent direct audit writes or changes by clients.

Test anonymous, inactive, wrong tenant, stale session, forged scope, direct API, template overreach, missing MFA and self-approval denials. Verify permitted counterparts, immediate revocation, audit integrity and assigned-reviewer-only private access. Maker cannot check own request; changed terms invalidate approval.
