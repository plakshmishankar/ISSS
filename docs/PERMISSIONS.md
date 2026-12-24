# Effective permissions

Matrix columns = assigned organisations; rows = module × action from requirements §6. Unchecked or absent means deny. Separate view, print, export, execution, approval and administration. Templates listed in §6 and user copies prefill checkboxes only; never grant by title. Show before/after diff and effective rights before saving.

Store assignments(organisation_id,user_id,status), capabilities(module,action), grants(organisation_id,user_id,capability,delegable) and versioned templates. Grants reference the composite assignment. Enforce active global account, active assignment, enabled module, current explicit action, resource restrictions and privileged MFA assurance on each request. No implicit platform bypass. Trust access does not imply PAP access.

Enable RLS with USING and WITH CHECK on tenant tables and equivalent storage policies. Deny anonymous access except approved public projections. Use auth.uid() rather than caller-supplied actor IDs. Restrict elevated functions to explicit callers, fixed search paths and qualified objects. Recheck grants inside sensitive transactions; never trust stale token roles.

Bootstrap first admin via audited operator procedure in a verified new environment. Invitations use server-only Auth administration after scoped checks. Require manage-users plus delegable subset for changes; prevent self-escalation, broader copies and last-admin removal. Lock assignment/version, validate diff, write grants and append actor, timestamp, target, organisation, reason and before/after in one transaction. Revoke immediately on suspension. Prevent direct audit writes or changes by clients.

Test anonymous, inactive, wrong tenant, stale session, forged scope, direct API, template overreach, missing MFA and self-approval denials. Verify permitted counterparts, immediate revocation, audit integrity and assigned-reviewer-only private access. Maker cannot check own request; changed terms invalidate approval.

## Phase 02 implementation and isolated setup

The migration uses a private RLS schema with no client policies (default deny). The assignment composite key owns explicit rights and delegable subsets as text arrays; the catalogue is derived from enabled modules. Templates are source-controlled presets, not stored roles. Clients invoke only the public isss_* RPCs. Always check isss_can inside future protected operations; dashboard filtering and 30-second/focus refresh are not security controls. Admin access requires the assurance level set in the database policy for that environment. Assignment status is per organisation; global disabling is reserved to the trusted operator, never an organisation manager.

1. Verify a new isolated ISSS development project and approved first administrator for each organisation. Do not use any existing Ambai target. Apply [the migration](../supabase/migrations/202612230001_identity.sql) only there. Keep isss out of exposed schemas.
2. Disable public signup, enable email magic links and TOTP, allowlist the exact /admin callback, and set ISSS_ADMIN_URL to that callback for the [invite function](../supabase/functions/invite/index.ts). Serve it with JWT validation. Keep service credentials in the function environment only. Set the two VITE_SUPABASE_* values in the ignored environment-specific local file; restart or rebuild.
3. Independently verify the confirmed Auth user UUID. As database owner call isss.bootstrap('iss', verified_uuid) once; PAP requires its own owner decision and separate call with 'pap'. Do not bootstrap AMB. Check the operator history entry. Users sign in via email then enrol or verify their authenticator.
4. Invite a new synthetic account or link an existing account by exact email. Both paths start inactive. If delivery succeeded but linking failed, check the account and link it rather than sending another invite. Select the user, copy a template or peer, review allowed and delegable rights, activate and save with a reason. Each column saves independently and reloads the page; save before editing another. Audit viewers see the latest 100 entries.
5. Before acceptance, test actual mail delivery, callback, enrolment, challenge, sign-out, rejected anonymous/low-assurance RPCs, forged organisation, revoked sessions and current-grant checks via PostgREST. Confirm recovery and delegated scopes with the owner. Application-specific maker/checker and reviewer policies belong to their respective later modules.

**Phase 06 live status:** Administrator bootstrap, invitation-only signup, invite delivery, and authenticated permission checks remain unverified. The authorized attempt stopped before Auth changes because the hosted project lookup failed. See [build log](BUILD_LOG.md).

Live retry: signup remains enabled (hosted Auth settings); the invite endpoint denied an unauthenticated GET. Authorized delivery and permanent administrator access are unverified.

The permanent administrator identity is now owner-confirmed; the matching confirmed Auth account, ISS/PAP rights and MFA login have not yet been verified.

### Phase 06 manual bootstrap (sangam-dev only)

1. In the [approved development project](https://supabase.com/dashboard/project/seazofttgbqqbvtkcykr), open Authentication > Users. If the owner-confirmed email is absent, use Add user > Send invitation. Have the owner accept the link and verify the account is confirmed. Do not set or share a temporary owner password.
2. In that project's SQL Editor, run the following as the database owner. Replace the placeholder with the owner-confirmed email from the handoff conversation. It bootstraps empty ISS and PAP scopes, leaves already-correct assignments alone, and rolls back if either scope requires an access review.

```sql
begin;
do $bootstrap$
declare
  owner_id uuid;
  scope_code text;
begin
  select id into strict owner_id
  from auth.users
  where lower(email) = lower('<owner-confirmed email>')
    and email_confirmed_at is not null and deleted_at is null;

  foreach scope_code in array array['iss', 'pap'] loop
    perform 1 from isss.organisations where code = scope_code for update;
    if not found then
      raise exception 'Missing organisation: %', scope_code;
    end if;
    if not exists (select 1 from isss.assignments where org = scope_code) then
      perform isss.bootstrap(scope_code, owner_id);
    elsif not exists (
      select 1 from isss.assignments
      where org = scope_code and person = owner_id and status = 'active'
        and rights @> isss.catalog(scope_code)
        and delegable @> isss.catalog(scope_code)
    ) then
      raise exception 'Existing assignments require review: %', scope_code;
    end if;
  end loop;
end
$bootstrap$;
commit;
```

3. In Authentication > URL Configuration, allowlist the exact development admin callback (for the currently shared preview: http://127.0.0.1:4173/admin). In Edge Functions > Secrets, set ISSS_ADMIN_URL to the same URL if that preview is the intended invite destination. In the ISSS admin page, request a sign-in link, complete TOTP, and verify both ISS and PAP access before changing signup settings.
4. In Authentication settings, turn off **Allow new users to sign up** and save. Leave email authentication enabled. Verify the owner can still sign in, then send an ISSS admin invitation to a new controlled test inbox and verify delivery, callback, and inactive initial assignment. Use only temporary fixtures for the remaining acceptance checks.

### Fixed local development auth URL

Run `.\start.ps1` from the ISSS checkout after npm ci, and `.\stop.ps1` to stop only that script-managed server. Use the same browser and hostname for the app and email callbacks. In sangam-dev Authentication > URL Configuration, set:

| Setting | Exact value |
|---|---|
| Site URL | http://127.0.0.1:4173/admin |
| Redirect URLs (one entry) | http://127.0.0.1:4173/admin |
| Edge Function secret ISSS_ADMIN_URL | http://127.0.0.1:4173/admin |

Using /admin as the Site URL sends Dashboard invitations without an explicit redirect to the auth screen. The callback is /admin; the root route is not an auth screen. Keep the Supabase email templates on the standard ConfirmationURL flow, not a hard-coded localhost:3000 or a custom token-hash route. See [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls).

An otp_expired link cannot be repaired by changing the URL. After correcting the settings, send a fresh invitation to an unconfirmed invitee and open the newest link once. An already-confirmed user should use Forgot password? instead. Set and confirm the password, then enrol or verify TOTP if the environment requires it. Password and email-link sign-in use the same environment policy; email-link sign-in does not auto-create a user. Once the administrator can log in, turn public signup off in sangam-dev and confirm a controlled new invitation still works.

Hosted status (2026-12-24): permanent administrator confirmed, ISS/PAP assignments and AAL2 verified, exact callback and ISSS_ADMIN_URL configured, and public signup disabled. Successful administrator invitation delivery and scoped acceptance remain pending.

### Password-first operation

Use Create user in User access. Enter a name, email and temporary password (at least 12 characters); select explicit capabilities for each organisation that you administer. The server checks delegation, commits all assignment grants together, and audits the actor and grants. A temporary-password user must change it before any protected DB operation. A failed provision can leave a confirmed Auth account with no ISSS assignments; inspect before retrying instead of overwriting an existing account. Deliver temporary passwords out of band. Change password is available to signed-in users; an authorised manager may request a reset link sent to the user's own mailbox, not choose a replacement password for an existing user. Invite and recovery delivery remain optional.

MFA is controlled by isss.auth_policy.require_mfa, writable only by the database operator. New environments default to true; sangam-dev was explicitly set to false. Existing MFA factors and passwords are unchanged. Public signup remains disabled.

### Phase 08 capabilities

Use individual ISS checkboxes for members, committee, meetings and documents. View is required alongside create/edit, independent approval or rejection, print and authorised export. The committee publish checkbox is separate; service-side checks reject self-approval/publication. Committee titles never grant capabilities. Linked meeting documents need meetings.view as well as documents.view. Linking existing membership receipts requires members.view, members.edit and finance.view; printable receipts also require finance.print. Phase 08 did not change PAP grant catalogs. The development owner received explicit new ISS capabilities in a separate audited operator action; the migration itself does not assign them to any user.

### Phase 09 permissions

ISS programme checkboxes do not grant access to applications on their own. A current programme assignment or named coordinator is required. Coordinators/caseworkers with the appropriate checkboxes can enter and assess applications; an assigned reviewer with approve/reject rights must be independent of intake and assessment. Programme publication likewise needs an assigned independent approver. Download policy checks the programme assignment and retention on every access. Exports require programmes.export and exclude names, contact details, answers, and document keys. A coordinator requires programmes.execute plus finance.view and finance.create to queue a disbursement. Committee titles and PAP permissions do not confer any welfare rights.

### Phase 10 finance capabilities

Finance actions retain the individual view, create, approve/reject, execute, reverse, edit (statement matching), print and export checkboxes. Setup and PAP opening requests also require settings.manage. Independent reviewers cannot approve their own requests. Payment evidence requires finance.view and finance.execute for its organisation and is served from a private Storage bucket. No role, office or programme title grants finance permissions.

Paired transfer requests and posting require authority in both ISS and PAP; each approval is checked within its own organisation. Consolidated reports require finance.view and the new finance.consolidate checkbox in both organisations. Consolidated exports or print also require that operation in both. The new consolidation checkbox is not automatically granted; use an explicitly approved, audited operator grant for the first delegator and then normal individual assignments. Acceptance used temporary grants inside a rolled-back test only.
