# ISSS build log

## 2026-12-23 — Phase 06 development verification

Target: sangam-dev, linked project reference matched the ignored local URL. CLI identifies its primary branch as production. No remote changes made. No secrets logged.

| Check | Evidence | Result |
|---|---|---|
| Hosted migration | Revisions, content audit, live view and four CMS RPCs present. Two revision ownership foreign keys and immutable audit trigger found. | Verified objects, not migration history |
| RLS and grants | RLS enabled on revisions, content_log, assignments, accounts and storage.objects. No anonymous table SELECT or authenticated direct UPDATE on the four ISSS tables. Anonymous execution limited to public page/media checks among the four CMS RPCs. | Passed inspection |
| Bucket | isss-content private, 5,242,880 bytes, JPEG/PNG/PDF. Only Storage object policy: authenticated INSERT with path, bucket, trust content.view and create/edit checks. Public bucket request returned 400 NoSuchBucket. | Passed configuration |
| Edge | content-media ACTIVE v1, gateway JWT verification off for public requests. OPTIONS 200. GET, unknown asset, invalid path and invalid-token preview returned 404; private, no-store and nosniff observed. | Negative paths passed |
| Auth | Settings 200; email enabled; missing user token 401, invalid token 403. Public signup enabled contrary to invitation-only setup. No Auth users or assignments. Invite function not listed. | Configuration gap |
| Public reads | English and Tamil home lookups 200 with no published content. Unknown media permission false. Anonymous context, revision list and CMS action 401/42501. Direct revisions REST route 404/PGRST205. Cashbook 401/42501. | Denials passed |
| Live positive paths | Zero revisions, live pages, audit rows and bucket objects at inspection. No existing signed-in fixture. CLI read-only mode disallowed role switch; read-only role lacked isss_can execution. No access controls bypassed. | Pending |
| Local regression | npm run lint; npm run build including TypeScript; npm test -- --no-file-parallelism (13/13); npm run e2e (9/9 after adding upload test). | Passed |

Local PostgreSQL tests use simulated Auth/Storage tables. They cover trust vs hall, publication transitions, self-approval denial, expiry and withdrawal. Browser tests intercept APIs, including the PNG upload and authenticated preview. These results do not prove live upload, MFA, existing-object privacy or publication. No production deployment or legacy access.

## Phase 06 — authorized live acceptance attempt

The linked Supabase project reference matched the ignored ISSS URL. The Supabase Management API project lookup failed with a transport error both inside and outside the sandbox, so the hosted project identity could not be reconfirmed before writes. No function deployment, Auth changes, bootstrap, fixture creation, cleanup, or live acceptance tests were performed. Prior local results above are unchanged.

### Live acceptance retry

The CLI linked project name and reference matched the ignored ISSS URL (sangam-dev, seazofttgbqqbvtkcykr). The scoped invitation deployment exited with FunctionsApiTransportError while listing functions; no deployment was confirmed. The existing invite endpoint returned OPTIONS 200 and unauthenticated GET 403 with {"ok":false}; this proves reachability and GET denial, not source parity or successful authorized delivery. Hosted Auth still reported disable_signup=false. The project Dashboard redirected to sign-in. No Auth, SQL, or fixture mutations were performed.

### CLI authentication recheck

The owner explicitly confirmed sangam-dev (seazofttgbqqbvtkcykr) and provided the permanent administrator identity. The CLI project lookup still failed with a Management API transport error using the alternate HTTPS DNS resolver; authenticated CLI access was not verified. The deployed invite version remains unreconciled. No further remote mutations or live acceptance tests were performed.

### Manual deployment follow-up

Owner reported deploying invite. Against the verified development URL, OPTIONS returned 200 and a credential-free POST returned 403 with {"ok":false}. The endpoint is reachable and rejects that request; the deployed version and authorized invitation path were not verified. Hosted Auth still reported disable_signup=false. No remote changes were made during verification.

## 2026-12-24 - Admin authentication callbacks

The reported localhost:3000 fallback did not match the ISSS callback. The Windows scripts now serve 127.0.0.1:4173; /admin consumes Supabase email callbacks. The invite/recovery flows require a password update before proceeding to MFA, and expired links show fresh-link guidance. Browser acceptance covered invite and recovery password updates, TOTP enrolment start, and an expired-link recovery request with the exact callback, using synthetic Auth responses. Start/HTTP 200/stop, lint, build, 13 Vitest tests and 12 Chromium tests passed. Hosted Auth settings and new invitation acceptance were not changed or verified in this run.
