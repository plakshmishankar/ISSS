# Handoff — Phase 06

The owner approved live acceptance and scoped fixture cleanup in sangam-dev only. The linked reference matched the ignored ISSS URL, but the Management API project lookup failed twice (including outside the sandbox). No remote writes or new live tests were performed. See [build log](BUILD_LOG.md).

Resume by confirming hosted project identity and obtaining the confirmed permanent administrator identity, an approved callback and controlled test inboxes if not already configured. Verify permanent administrator access and invitation delivery before running the live permission, media and content lifecycle matrix. Clean up only test fixtures and retain required audit records. Do not start Phase 07 without approval.

Retry: the verified target is sangam-dev (seazofttgbqqbvtkcykr). The scoped invite deploy failed at the function-list step; reconcile the deployed version before retrying. The Dashboard requires sign-in. Public signup remains enabled.

The owner supplied the permanent administrator identity in chat; do not substitute a fixture. Resume using an authenticated session for the approved project. Verify the confirmed Auth user and inspect existing ISS and PAP assignments before bootstrap; retain both administrator access and the operator audit entries. AMB is external only.

Owner reports invite deployed manually; the hosted endpoint passed preflight and unauthenticated POST denial. Signup is still enabled. Use the [manual bootstrap runbook](PERMISSIONS.md#phase-06-manual-bootstrap-sangam-dev-only) in the approved dashboard or share the authenticated dashboard to resume. No fixtures yet.

Local auth flow and fixed-port scripts are ready. Configure the [exact sangam-dev Auth URLs](PERMISSIONS.md#fixed-local-development-auth-url) and send a fresh invitation; the old otp_expired link cannot be reused. Hosted acceptance remains open.

Hosted update: permanent administrator already held full ISS/PAP rights and had verified MFA plus an AAL2 session; do not bootstrap again. Development callback and public-signup lockdown have been configured. Resume with controlled ISS editor, ISS reviewer and PAP-only test inboxes and the owner's signed-in app tab. Keep the existing administrator and audit history.

Password-first update: migration and manage-users deployed in sangam-dev. Use the existing permanent administrator password at the local admin route, then provision ISS editor, separate ISS reviewer, and PAP-only fixtures through User access. Temporary passwords must change before scoped access. Live authenticated acceptance and fixture cleanup remain pending; SMTP is optional. Do not start Phase 07 until the revised gate passes.

Owner reports setting the password; a hosted read-only check confirmed its presence, optional MFA and both administrator scopes. The local app tab is still signed out; share it after password sign-in to continue live acceptance. No email delivery gate and no Phase 07 before Phase 06 passes.
