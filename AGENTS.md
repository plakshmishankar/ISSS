# ISSS working rules

Read docs/PROJECT_CONTEXT.md, docs/PROGRESS.md, docs/SESSION_CONTEXT.md and the approved section of docs/MASTER_PLAN.md. Work one phase at a time; stop for approval at each gate. Keep changes targeted and follow the user's global development instructions.

Verify git rev-parse --show-toplevel resolves to this ISSS checkout before changes. Never inspect or modify the original Ambai checkout, service, credentials, data or deployment. Only inventory an explicitly authorised sanitised snapshot. No AMB writes or competing bookings. Never inherit linked projects or environment files.

Use synthetic fixtures and verified isolated targets. Stop on unknown targets. Keep secrets server-side. Require separate approval for destructive database actions, production changes and pushes. Run affected tests and full regression for shared changes; record commands, results, blockers and next task in progress and handoff. Do not mark untested gates passed.
