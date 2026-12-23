# NEW PROJECT: Indhu Sengunther Samudhaya Sangam – Enterprise Management Portal

## 1. Project objective
Create a **completely new enterprise-standard web application** named **Indhu Sengunther Samudhaya Sangam**.

Act as the principal solution architect, full-stack developer, database architect, security engineer, UI/UX designer and QA engineer responsible for the end-to-end implementation.

The platform must provide a unified digital ecosystem for three administrative entities:

1. Indhu Sengunther Samudhaya Sangam — Trust
2. Ambai Mandapam
3. Papanasam Mandapam
The trust manages community initiatives, educational assistance, welfare programmes, community events and marriage halls.

Design the platform to accommodate additional Mandapams, organisations, programmes and users in the future without significant architectural changes.

## 2. Mandatory project isolation
This is a NEW project, not an enhancement of the existing Ambai Mandapam project.

- Use ISSS as the local project directory and repository (user override). Proposed GitHub name: Indhu-Sengunther-Samudhaya-Sangam.
- Never modify, delete, commit, push or deploy anything to the existing Ambai Mandapam project.
- Never execute migrations against the existing Ambai Supabase database.
- Never reuse existing production credentials, deployment configurations or production data.
- Existing Ambai Mandapam functionality may be reused through an explicitly authorised, sanitised, read-only source-code copy into the new project.
- Keep the existing Ambai application fully operational and independently accessible.
- Initially, provide a link to the existing Ambai application from the trust portal.
- Prepare the new architecture to support Ambai administration in the future, but do not activate a competing live booking system or migrate Ambai without separate approval.
Verify these isolation requirements before initiating development.

## 3. Technology and architecture
Use the following technology stack unless a justified alternative is approved:

- React and Vite
- TypeScript
- Supabase PostgreSQL
- Supabase Authentication and Storage
- Supabase Row Level Security
- GitHub for source control
- Cloudflare for low-cost hosting
- Vitest for unit and integration testing
- Playwright for end-to-end testing
Use a modular, maintainable architecture with reusable business services, components and database functions.

Prefer a modular monolith over unnecessary microservices. Minimise implementation, hosting and maintenance costs without compromising security or reliability.

Maintain independently configured development, testing and production environments.

## 4. Enterprise-standard design requirements
Build a professional enterprise portal rather than a collection of basic CRUD screens.

The interface must include:

- Professional public-facing trust website.
- Responsive administration portal.
- Collapsible sidebar and organised module navigation.
- Persistent organisation selector.
- Clearly visible current organisation and user context.
- Role-specific dashboards.
- User profile, notifications and settings.
- Advanced tables with search, filtering, sorting and pagination.
- Consistent forms, validation and confirmation dialogs.
- Loading indicators, empty states and meaningful error messages.
- Accessible navigation and keyboard interactions.
- English and Tamil language switching.
- Consistent design system, typography, spacing and reusable components.
- Desktop, tablet and mobile responsiveness.
- Printable reports and receipts.
Use a professional, culturally appropriate visual identity for the trust. Make logos, branding, colours and organisation details configurable.

Do not hardcode organisation-specific information into reusable components.

## 5. Multi-organisation architecture
Treat the trust and each Mandapam as independent administrative and financial contexts.

Users should be able to access authorised platforms independently or navigate through a central portal.

Provide:

- Central trust portal.
- Independent Mandapam administration URLs.
- Organisation-specific dashboards.
- Organisation-specific branding and settings.
- Separate booking calendars.
- Separate customers and records.
- Separate transactions and financial ledgers.
- Separate receipt and reference-number sequences.
- Separate reports and audit records.
Use a mandatory organisation identifier on all applicable database records.

Enforce organisation ownership through database constraints, composite foreign keys, Row Level Security and protected database functions.

Never rely only on frontend filtering for security.

A user's access to the trust must not automatically grant access to either Mandapam.

## 6. Enterprise identity and access management
Implement a comprehensive user administration module.

Authorised administrators must be able to:

- Create and invite users.
- Activate, suspend and deactivate accounts.
- Assign access to individual organisations.
- Configure permissions separately for each organisation.
- Select role templates.
- Customise every individual capability using checkboxes.
- Copy permissions from existing users or templates.
- Review effective permissions.
- Revoke individual permissions.
- View permission-change history.
Support role templates such as:

- Platform Administrator
- Organisation Administrator
- Mandapam Manager
- President
- Secretary
- Treasurer
- Accountant
- Auditor
- Committee Member
- Welfare Coordinator
- Content Editor
- Content Approver
Role templates should populate permission selections, but the final explicit permissions must determine what a user can do.

Provide a permission matrix with organisational columns and capability rows.

Capabilities must distinguish:

- View
- Create
- Edit
- Approve
- Reject
- Execute
- Reverse
- Cancel
- Print
- Export
- Publish
- Manage settings
- Manage users
- View audit logs
Implement deny-by-default access control, secure user provisioning, scoped permission delegation, privilege-escalation prevention and multi-factor authentication for privileged users.

Never expose database service credentials to the frontend.

Make all operations traceable through audit logs.

## 7. Mandapam management functionality
Build reusable Mandapam administration functionality based on the successful Ambai project.

Include:

- Dashboard
- Booking management
- Booking calendar and availability
- Customer management
- Membership-based pricing
- Full-day bookings
- Slot-based bookings
- Multi-day bookings
- Booking extensions
- Additional charges
- Booking confirmations
- Cancellation requests
- Refund eligibility and approvals
- Income and expenses
- Transaction execution
- Receipt generation and printing
- Transaction reversals
- Financial reports
- Activity logs
- Organisation settings
- User management
Each Mandapam must independently configure:

- Name, address, logo and contact information.
- Booking rates and member/non-member pricing.
- Booking slots and timings.
- Additional charges.
- Cancellation and refund policies.
- Payment accounts.
- Receipt formats and prefixes.
Prevent overlapping bookings within each Mandapam, including simultaneous booking requests from multiple users.

Allow both Mandapams to accept bookings on identical dates and times.

Preserve applicable business rules from the existing Ambai project, but do not assume Papanasam uses identical prices or policies without confirmation.

## 8. Financial management
Maintain independent financial ledgers for each organisation.

Support:

- Income and expenses.
- Cash and bank payment records.
- Donations.
- Membership fees.
- Booking payments.
- Receipts.
- Refunds and reversals.
- Opening balances.
- Financial-year configuration.
- Payment reconciliation.
- Fund transfers.
- Individual and authorised consolidated reports.
Generate organisation-specific booking, transaction and receipt references atomically in the database.

Example prefixes:

- `ISS` — Trust
- `PAP` — Papanasam
- `AMB` — Future Ambai integration only
Prevent duplicate transaction submissions and duplicate receipt numbers.

Do not permit direct deletion or modification of completed financial transactions. Use traceable reversals and corrective records.

Use precise monetary values rather than floating-point calculations.

Implement configurable maker-checker approval workflows for sensitive transactions, reversals, refunds, disbursements and fund transfers.

Inter-organisation transfers must produce separately identifiable, linked ledger entries. Consolidated reports must eliminate internal transfers to avoid double counting.

## 9. Trust public portal
Create a professional, bilingual public website for Indhu Sengunther Samudhaya Sangam.

Include:

- Home
- About Us
- History and objectives
- Trustees and committee members
- Mandapams
- Upcoming events
- Welfare programmes
- Educational initiatives
- Achievements
- Announcements
- Gallery
- Contact information
Provide individual pages for Ambai and Papanasam Mandapams, with their respective facilities, photographs, contact details and administration links.

The existing Ambai link must remain independent.

Support search-engine-friendly public URLs, metadata, accessible content and appropriate sharing previews.

## 10. Content management and promotional designer
Implement an integrated Content Management System that enables authorised users to manage website content without modifying code.

Provide a configurable page builder supporting:

- Page titles and subtitles.
- Headers and hero banners.
- Organisation and event logos.
- Rich text.
- Images and image galleries.
- Embedded videos through approved links.
- Documents and downloads.
- Contact details.
- Programme schedules.
- Sponsors and supporters.
- Registration and application links.
- Configurable and reorderable content sections.
Administrators must be able to create a single event or programme and publish it as:

- A dedicated public page.
- A homepage banner.
- A promotional carousel item.
- An event card.
- A downloadable poster.
- A WhatsApp Status advertisement.
- A social media promotional image.
- A printable PDF.
Implement simple template-based promotional designs rather than an unnecessarily complex graphic-design editor.

Support theme colours, background images, header/footer customisation, logos, text, QR codes and PNG/PDF export.

Content publishing must support:

- Draft.
- Preview.
- Review.
- Approval.
- Scheduled publishing.
- Expiry.
- Unpublishing.
- Revision history.
- Archiving.
Ensure that public website queries expose only approved and published information.

## 11. Trust administration and welfare programmes
Implement the following modules:

### Membership and committee

- Members and membership status.
- Family information where required.
- Membership fees.
- Committee appointments.
- Meetings and resolutions.
- Meeting minutes and documents.

### Event management

- Event creation and publication.
- Event schedules.
- Venue details.
- Participant registrations.
- Sponsors and event budgets.
- Post-event photographs and achievements.

### Education and welfare

- Configurable welfare programmes.
- Scholarship and educational assistance.
- Application forms.
- Eligibility criteria and deadlines.
- Beneficiary management.
- Application review.
- Approval workflows.
- Disbursement tracking.
- Programme expenditure and outcomes.
Provide a configurable application-form builder.

Protect sensitive student and beneficiary information with restricted record-level access, private document storage, consent management and appropriate retention policies.

Creating a trust event must not automatically confirm a Mandapam booking or generate a financial transaction. Venue booking and financial operations must follow their respective approval workflows.

## 12. Phase-wise implementation instructions
Implement the following phases sequentially. Develop detailed tasks, subtasks, dependencies, deliverables and acceptance criteria for every phase in the project documentation.

### Phase 00 — Project initiation and solution design

- Validate that this is a completely new project workspace.
- Establish safeguards protecting the existing Ambai project.
- Assess reusable functionality from an authorised source-code snapshot, if available.
- Define architecture, modules, database design, navigation structure, deployment strategy and security model.
- Create all project planning, context and progress files.
- Identify missing business requirements and record assumptions.
Acceptance: Complete architecture and development roadmap, verified project isolation, initial backlog and documentation.

### Phase 01 — Enterprise application foundation

- Initialise the React, Vite and TypeScript application.
- Establish modular project structure and reusable components.
- Implement public and administration layouts.
- Build navigation, localisation, theming, responsive layouts and common UI components.
- Configure independent environments, linting, type checking, testing and CI.
- Create the initial design system.
Acceptance: Working application shell, bilingual interface, successful local build and automated foundation tests.

### Phase 02 — Authentication, organisations and user permissions

- Implement secure authentication.
- Establish the organisation registry and scoped user assignments.
- Implement individual user creation and management.
- Build the organisation-specific checkbox permission matrix.
- Implement customisable role templates.
- Introduce organisation switching and permission-sensitive navigation.
- Implement database-level authorisation and permission audit history.
Acceptance: Users can access only their explicitly assigned organisations and capabilities. Unauthorised API requests and permission-escalation attempts must fail.

### Phase 03 — Database security and financial foundation

- Implement organisation-scoped database tables.
- Establish Row Level Security policies and composite foreign-key constraints.
- Implement independent ledgers and numbering sequences.
- Establish protected audit logs.
- Implement atomic and idempotent financial operations.
- Add database migrations and security regression tests.
Acceptance: Cross-organisation record associations are rejected, financial sequences remain independently unique, and permission enforcement works at the database level.

### Phase 04 — Papanasam Mandapam administration

- Implement the reusable booking engine.
- Build dashboards, booking forms, calendars and customers.
- Support full-day, slot-based and multi-day bookings.
- Implement configurable member/non-member rates.
- Support extensions, cancellations and booking validation.
- Prevent overlapping and concurrent conflicting bookings.
Acceptance: Complete booking lifecycle works with synthetic test data. Booking conflicts are prevented, and records remain isolated by organisation.

### Phase 05 — Mandapam finance and receipts
