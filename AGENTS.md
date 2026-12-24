# ISSS working rules

Read docs/PROJECT_CONTEXT.md, docs/PROGRESS.md, docs/SESSION_CONTEXT.md and the approved section of docs/MASTER_PLAN.md. Work one phase at a time; stop for approval at each gate. Keep changes targeted and follow the user's global development instructions.

Verify git rev-parse --show-toplevel resolves to this ISSS checkout before changes. Never inspect or modify the original Ambai checkout, service, credentials, data or deployment. Only inventory an explicitly authorised sanitised snapshot. No AMB writes or competing bookings. Never inherit linked projects or environment files.

Use synthetic fixtures and verified isolated targets. Stop on unknown targets. Keep secrets server-side. Require separate approval for destructive database actions, production changes and pushes. Run affected tests and full regression for shared changes; record commands, results, blockers and next task in progress and handoff. Do not mark untested gates passed.

## Owner-authorised independent hall apps (2026-12-24)

The owner explicitly authorised reading the Mandapam source and duplicating its application into the independent sibling Papanasam project, with Papanasam branding, and linking both apps from ISSS. This narrow authorisation supersedes the earlier snapshot-only restriction for that source-copy task. Original Mandapam remains read-only; no original environment files, linked metadata, credentials or data may be copied. Papanasam requires its own new database; never use Ambai or sangam-dev. Existing ISSS PAP workflows/data remain preserved; no automatic cross-database consolidation or SSO is implied.
