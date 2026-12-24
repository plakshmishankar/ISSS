# Independent Mandapam applications

## Approved change

The owner explicitly requested Papanasam as a duplicate of the existing Mandapam application, retaining the same booking and operational functionality under the Papanasam name. This replaces the earlier assumption that the public Papanasam administration link must lead to the embedded ISSS PAP workspace.

| Application | Local checkout | Local address | Database boundary |
|---|---|---|---|
| ISSS trust portal | `../` | http://127.0.0.1:4173/ | Existing sangam-dev; unchanged |
| Ambai Mandapam | `../../Mandapam/` | http://localhost:5173/ | Original configuration and data untouched |
| Papanasam Mandapam | `../../Papanasam/` | http://localhost:5174/ | New independent project required; setup-required until configured |

The source copy was authorised directly by the owner; it did not involve reading environment files, accessing any backend or copying business records. Original source was not modified. Papanasam has the same routes/components/services for bookings, calendar, customers, transactions, receipts, reversals/refunds, reports, approvals, notifications, users, settings and logs. English/Tamil identity, page/manifest metadata, settings/SQL defaults and launcher state differ. Existing source photographs/emblems are inherited layout assets, not verified Papanasam photographs; approved replacements remain necessary.

## Portal links

The public Mandapams page links directly to the respective independent applications. The footer's Ambai link also points directly to Mandapam. Ambai links navigate in the same tab; Papanasam opens separately. The `/ambai` and `/papanasam` information pages retain administration links. No session/token parameters are appended.

`VITE_AMBAI_URL` and `VITE_PAPANASAM_URL` override the destinations. Development defaults target local ports 5173/5174; only loopback HTTP is allowed in development. Production requires explicitly configured HTTPS URLs and never falls back to localhost. Local public URL overrides are in the ignored development environment file; no Supabase values were changed.

Run the original Mandapam launcher yourself if it is stopped; this task did not alter or restart the existing service. For Papanasam run `npm start` in its new checkout after `npm ci`. Papanasam's launcher/stopper use separate process identity, PID state and port so they do not stop Ambai.

## Functional/data boundary

Papanasam is a source-complete standalone copy, not a second frontend for the Ambai database. Its login is intentionally unavailable until a new Papanasam-only Supabase project and owner-approved administrator are configured. Follow [Papanasam setup](../../Papanasam/README.md); the new app rejects known existing Ambai/ISSS references. No migration, user provisioning or financial operation was executed during copying.

Copied prices, timing and refund rules preserve source behaviour but require explicit Papanasam operational approval. Separate apps mean separate accounts, permissions, sessions, bookings and ledgers. ISSS's existing PAP workspace/records were not deleted; it remains accessible by its prior direct routes. No data migration, SSO or automatic independent-app financial consolidation was implemented or claimed. Any future integration needs a separately reviewed data/permission design.
