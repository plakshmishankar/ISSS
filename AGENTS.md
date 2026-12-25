# ISSS working rules

Read docs/PROJECT_CONTEXT.md and docs/PROGRESS.md at task start, then only the relevant section of docs/MASTER_PLAN.md. Consult docs/ARCHITECTURE.md, docs/OPERATIONS.md or docs/REQUIREMENTS.md only when needed. Work one approved scope at a time; stop at phase gates. Keep changes targeted and follow the user's global development instructions.

Verify git rev-parse --show-toplevel resolves to this ISSS checkout before changes. Never inspect or modify the original Ambai checkout, service, credentials, data or deployment. Only inventory an explicitly authorised sanitised snapshot. No AMB writes or competing bookings. Never inherit linked projects or environment files.

Use synthetic fixtures and verified isolated targets. Stop on unknown targets. Keep secrets server-side. Require separate approval for destructive database actions, production changes and pushes. Run affected tests and full regression for shared business changes; record results/blockers in docs/PROGRESS.md and current handoff in docs/PROJECT_CONTEXT.md. Do not mark untested gates passed.

Keep docs limited to the six essentials above. Consolidate current facts instead of appending repeated history. Do not create separate build logs, session files or per-phase reports unless the user requests them. Preserve original requirements and unresolved acceptance/security/recovery obligations; use Git for historical detail.

## Owner-authorised independent hall apps (2026-12-24)

The owner explicitly authorised reading the Mandapam source and duplicating its application into the independent sibling Papanasam project, with Papanasam branding, and linking both apps from ISSS. This narrow authorisation supersedes the earlier snapshot-only restriction for that source-copy task. Original Mandapam remains read-only; no original environment files, linked metadata, credentials or data may be copied. Papanasam requires its own new database; never use Ambai or sangam-dev. Existing ISSS PAP workflows/data remain preserved; no automatic cross-database consolidation or SSO is implied.
