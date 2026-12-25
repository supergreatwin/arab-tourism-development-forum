# CASA platform implementation status
Updated: 25 December 2026 (Africa/Cairo)
Scope: CASA only. This public-safe checkpoint intentionally omits credentials, personal records and security-sensitive operational details.

## F01 — Foundation and source audit
**Priority:** P0 | **Status:** Verified (source baseline only) | **Dependencies:** none

Audited source at main commit `654905f24646f9573c1ce8f8de5c19959d067ee0`.
The repository is an independent bilingual static GitHub Pages site: 22 HTML pages (11 Arabic/English pairs), one shared stylesheet, one shared JS file, local identity/font/icon/photo assets and README; no application build or installed application dependencies. Public enquiries and payment arrangements currently go through the secretariat by email. No website forms or authenticated portal appear in the audited source. Existing privacy/cookie/legal notices describe this static model and must be updated before new data collection. Live provider settings, ownership, regulatory status and runtime deployment were not audited or verified.

### Existing brand — source of truth
| CSS token | Value |
| --- | --- |
| `--forest` | #004D2B |
| `--gold` | #DCA33D |
| `--clay` | #C96D3D |
| `--green` | #006B35 |
| `--emerald` | #208B46 |
| `--chalk` | #F1F0EB |
| `--blue` | #328DAF |

Dark-mode paper is black (#000000), not an additional brand accent. Arabic headings/UI: Mirza (600/700); Arabic long text: Noto Naskh Arabic (400–700); English: Source Serif 4 (200–900); Inter for contact details. Preserve the existing CSS variables, bilingual document direction and sharp, minimal layout. Brand mark: `assets/emblem.png` plus live bilingual wordmark; `assets/institutions.png` is a separate institutional asset. Motif set under `assets/identity/`: architectural steps, Art Deco curves, Atlantic waves, courtyard, El Hank lighthouse, Moroccan arch, palm frond, radiant fan, solar disc, zellige star. Use the existing signature strip (`signature.svg`), collection and panorama; retain motif colours in both themes. Local font/icon licences are under `assets/licenses/`. Do not substitute unapproved graphics.

### Baseline findings and verification
- All 22 HTML files and shared CSS/JS were read. Source-tree cross-check confirmed local href/src/srcset targets and available referenced page fragments; 0 missing targets after ignoring cache query strings. This does not test external links or render/layout.
- Both Sponsorship and Sponsors navigation entries exist on all 22 pages. Canonical section should be sponsorship in each language, preserving the confirmed-sponsor content and old links.
- Published attendance page states USD 400/person and a 25% discount for accepted research/working papers. Confirm with organisers before using amounts for actual payment processing. Sponsorship pricing, refund terms, provider and payment verification procedure require confirmation.
- Amira's distinct repository was reviewed read-only for its separate portal and editorial authentication structure, server functions for invitations, password recovery and subscriptions, and relevant auth patterns. No Amira configurations, secrets, assets or infrastructure were reused or changed.
- Operational accounts, domain, provider settings, deployment ownership and legal readiness are unverified. Obtain organiser-approved ownership before creating integrations or collecting participant data.

## Prioritised backlog
| ID | Priority | Milestone | Dependencies | State / acceptance gate |
| --- | --- | --- | --- | --- |
| O01 | P0 | Dedicated organisational identity and ownership inventory | Organiser approval, account access/verification | Blocked until approved identity and ownership confirmed. Inventory Google, GitHub, Cloudflare, both Supabase projects, Beehiiv, Tally, Resend, analytics and social accounts; no new duplicate accounts or paid services. |
| D01 | P0 | Paid Supabase project A | O01 | Not started. Independent Auth/database; approved invitations only, RLS and private administrator operations; test paid/unpaid, cross-user and revoked access. |
| D02 | P0 | Public Supabase project B | O01 | Not started. Independent Auth/database, protected lead and consent records; no shared credentials or access to A. |
| A01 | P0 | Auth and roles | D01,D02 | Not started. Email/OTP, recovery, rate limiting, appropriate verification, session revocation and least-privilege roles; end-to-end tests. |
| P01 | P0 | Registration, payment verification and lead conversion | A01, approved policy/provider | Blocked on commercial decisions. Server-verified payment, idempotency, audited approvals, no active paid accounts before verification. |
| U01 | P1 | Branded attendee, sponsor, public and administrator dashboards | A01,P01 | Not started. Test all permitted and denied user journeys, accessible RTL/LTR mobile/desktop. |
| I01 | P1 | Newsletter/forms/transactional email/analytics/search | O01,D02, approved domain and consent | Not started. Verify delivery, deduplication, withdrawal, unsubscribe, private route indexing, and absence of participant data in analytics. |
| N01 | P1 | Consolidate sponsorship navigation | F01 | Not started. Single canonical section per language, preserve contact and sponsor copy, compatibility links, test both menus and old URLs. Safe independent task while ownership is pending. |
| Q01 | P0 | QA, privacy and security review | D01,D02,A01,P01,U01,I01,N01 | Not started. Verify provider policies and runtime controls; authorise lawful data handling before launch. |
| R01 | P0 | Production deployment and handover | Q01, approval | Not started. Deploy only after verified release gate, smoke tests, rollback and operational documentation. |

## Pending human decisions
Confirm/recover the dedicated organisational Google identity (preferred address subject to availability), authorised account administrators, official domain and hosting ownership, project/region and approved data handling, payment method, pricing and refund policy, sponsor benefits, and formal policy for revocation/refunds. Keep administration separate from personal projects, require individual permissions and two-factor authentication, and use a password manager. No sensitive values belong in this repository.

## Next action
Create or recover the dedicated forum Google account with organiser-controlled recovery and any required human verification; do not create service accounts under an unrelated identity. If blocked, complete N01 independently on the non-production branch, validate, and record the checkpoint. No production deployment, payment processing or personal data collection has been authorised through this checkpoint.
