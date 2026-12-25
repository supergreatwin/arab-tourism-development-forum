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
- Operational accounts, domain, provider settings, deployment ownership and legal readiness are unverified. The available non-CASA-labelled Supabase connections were checked by project name only; no identifiable CASA project was found. No project or database was modified. A dedicated CASA connection must be selected or created under the confirmed forum identity. Obtain organiser-approved ownership before creating integrations or collecting participant data.

## Prioritised backlog
| ID | Priority | Milestone | Dependencies | State / acceptance gate |
| --- | --- | --- | --- | --- |
| O01 | P0 | Dedicated organisational identity and ownership inventory | Organiser approval, account access/verification | Blocked until approved identity and ownership confirmed. Inventory Google, GitHub, Cloudflare, both Supabase projects, Beehiiv, Tally, Resend, analytics and social accounts; no new duplicate accounts or paid services. |
| D01 | P0 | Paid Supabase project A | O01 | Signups closed. Implement invitation-only access, row-level security and private administration. Test payment status, cross-user isolation and revocation. |
| D02 | P0 | Public Supabase project B | O01 | Provisioned. Protect lead and consent records. Verify isolated authentication and prevent access to project A. |
| A01 | P0 | Auth and roles | D01,D02 | Not started. Email/OTP, recovery, rate limiting, appropriate verification, session revocation and least-privilege roles; end-to-end tests. |
| P01 | P0 | Registration, payment verification and lead conversion | A01, approved policy/provider | Blocked on commercial decisions. Server-verified payment, idempotency, audited approvals, no active paid accounts before verification. |
| U01 | P1 | Branded attendee, sponsor, public and administrator dashboards | A01,P01 | Not started. Test all permitted and denied user journeys, accessible RTL/LTR mobile/desktop. |
| I01 | P1 | Newsletter/forms/transactional email/analytics/search | O01,D02, approved domain and consent | Not started. Verify delivery, deduplication, withdrawal, unsubscribe, private route indexing, and absence of participant data in analytics. |
| N01 | P1 | Consolidate sponsorship navigation | F01 | Verified in local Chrome on the foundation branch. See N01b below. Hosting checks pending. |
| Q01 | P0 | QA, privacy and security review | D01,D02,A01,P01,U01,I01,N01 | Not started. Verify provider policies and runtime controls; authorise lawful data handling before launch. |
| R01 | P0 | Production deployment and handover | Q01, approval | Not started. Deploy only after verified release gate, smoke tests, rollback and operational documentation. |

## Pending human decisions
Confirm/recover the dedicated organisational Google identity (preferred address subject to availability), authorised account administrators, official domain and hosting ownership, project/region and approved data handling, payment method, pricing and refund policy, sponsor benefits, and formal policy for revocation/refunds. Keep administration separate from personal projects, require individual permissions and two-factor authentication, and use a password manager. No sensitive values belong in this repository.

## Previous checkpoint
Create or recover the dedicated forum Google account with organiser-controlled recovery and any required human verification; do not create service accounts under an unrelated identity. N01 source changes are already committed on this non-production branch; perform browser QA before considering release. No production deployment, payment processing or personal data collection has been performed.

## N01 — Sponsorship consolidation checkpoint
Priority P1 · Depends on F01 · Status: Tested (source-level), not runtime-verified or deployed.

- Retained `sponsorship.html` and `sponsorship-en.html` as the canonical bilingual pages, with a single sponsorship navigation link in each of the 20 regular pages.
- Merged confirmed-sponsor status content into matching `#sponsors` sections; preserved both original graphics, the original secretariat sponsorship contact and all substantive copy. Consolidated repetitive cross-links and enquiries. No sponsor names, packages or pricing were invented.
- Retained `sponsors.html` and `sponsors-en.html` as lightweight same-language legacy redirect pages with explicit fallback links and canonical metadata. Redirect method is static meta refresh, because the current site has no server redirect configuration. Convert to HTTP redirects if hosting migrates.
- Shared JavaScript now moves only the single sponsorship link into the small-screen menu; CSS references the single link. Updated asset cache versions. Other navigation, fonts, palette, assets and legal content remain unchanged.
- Files: 22 HTML files, `main.js`, `styles.css`, `tests/check_sponsorship.py`, this status file. Commit for F01: `a92b859589b0c636325006d25b50688a9087ab43`. N01 is recorded in the commit containing this checkpoint.
- Source regression test: `python3 tests/check_sponsorship.py` passed against all 22 HTML files and the complete copied local asset tree; canonical links, legacy destinations, sponsor content, unique IDs, and local file/fragment targets validated. `node --check main.js` passed.
- Browser QA was attempted but the local Chromium executable was unavailable. Desktop/mobile menu interaction, language switching, visual layout, dark mode and actual redirect execution still need runtime checks. Do not merge or release until verified.
- Exact next actions: complete organisational identity verification (O01), or use a functional browser to test N01 at 390px, 768px and 1440px in both languages, both appearances, all menus and legacy URLs. Then record the evidence and review the branch before production.

## N01b — Browser verification of the consolidated site

P1 · Verified locally · Depends on N01 (`5a47b52`) and F01. Resumed from `8e03dc2` on the independent `casa/platform-foundation` branch. The live GitHub Pages Arabic homepage matched main `654905f` byte for byte during the audit. The existing release remains unchanged.

- Added `tests/browser.cjs`. Serve the source on loopback, open the root using Playwright CLI with Chrome, then run `playwright-cli run-code --filename=tests/browser.cjs` in that same session.
- Passed `python3 tests/check_sponsorship.py` (22 documents) and `node --check main.js`. Chrome passed 12 sponsorship journeys at 390, 768 and 1440 CSS pixels in Arabic and English, light and dark. Covered single link, menu focus and Escape, sponsor contact, both legacy redirects and changing language at the sponsors section. Also passed 48 supporting page checks including horizontal overflow, track selection across languages and theme reset. No page errors or off-site requests during the run. Visually inspected Arabic mobile and English desktop sponsorship. This scope excludes sending mail and formal accessibility certification.
- Organiser confirms an existing email. Do not register a duplicate. No purchase authorised. O01 still requires confirmation of the dedicated account and secure access.

## Original C01 acceptance criteria

P0 · Verified locally in C01 · Depends on N01b for the local build and O01 for hosting. Preserve site and assets, serve only public files, adapt both privacy notices, redirect legacy sponsor URLs over HTTP, protect preview indexing, send restrictive headers, handle missing routes with a real 404, and repeat browser and HTTP tests in the local Pages runtime. Next, build and validate on loopback. Do not alter main, connect unrelated accounts or enable unapproved data collection.

## C01 — Cloudflare Pages MVP build and QA

P0 · Verified locally at `63f6562` · Depends on N01b (`681fa93`). C02 hosting is **Blocked** on O01. The organiser clarified that a new free Google identity should be started. This supersedes the earlier note about an existing email. The selected Pages project name is `casaforum2027`, subject to assignment. No custom domain, spending, account transfer or provider subscription is approved.

- Added `cloudflare/build.py`, `assets.txt`, `404.html`, `_headers`, `_redirects`, `tests/check_pages.py`, build exclusions and README handover instructions. The GitHub Pages source remains intact. The Cloudflare preview uses the same 50 assets, local fonts, bilingual page structure and email-based enquiries. Only the declared public build is packaged. No forms, authentication, analytics, payment service, user database or remote script is active.
- Passed source regression and JavaScript syntax checks, then built the allowlisted output. Wrangler 4.169.1 on loopback parsed six redirect rules and the headers. HTTP tests passed for 20 content pages, 53 resources, 646 local references, 20 extension redirects, six old sponsor routes, six missing or excluded paths, canonical URLs and preview security headers. A direct local request to Wrangler's reserved configuration path `/_headers` returned a runtime 502. The path is not linked or used by the site. The header rules applied correctly to all tested public resources. Check hosted behaviour separately.
- Chrome repeated 12 sponsorship journeys and 48 supporting page checks in the Pages emulator with no errors. Also reviewed the Arabic desktop and English mobile homepages. No production publication, assigned hostname or hosted test is recorded. GitHub main remains at `654905f`.

### Ownership and service inventory

| Item | Evidence and remaining work |
| --- | --- |
| Google · O01 · Blocked | The organiser selected an existing institutional email for all CASA sign-ins. Separate Gmail signup discontinued. Recovery, two-step protection and organisational continuity pending. No passwords or codes in chat, Git or logs. |
| GitHub · F01 · Verified | Independent public repository under supergreatwin. Main powers the existing site. The connection reports admin rights. Organisational ownership and team invitations remain pending. |
| Cloudflare · C02 · MVP online | Free Pages deployment verified. See C02 for hosting and test details. |
| Supabase A and B · D01/D02 · In progress | Separate projects created in the designated free organisation. See D01a and D02a for verified settings and remaining tests. |
| Beehiiv, Tally, Resend · I01 · Blocked | No confirmed CASA publication, workspace or sender domain in reviewed listings. Verify with the organiser. No forms, deliveries, DNS changes or subscriptions started. |
| Analytics and Search Console · I01 · Not started | Keep analytics off. Verify the final host and consent design before enabling tracking. |
| Facebook, Instagram, LinkedIn, TikTok, YouTube and X · O01 · Not started | Verify existing pages, rights, public name and administrators. No handles or accounts claimed. |

Record individual administrators, second-factor custody, subscriptions, renewal dates and recovery procedures in a private organisational register once available. Review access after staff changes and before each release. No paid action was taken. A custom domain, extra mailboxes, paid project capacity and higher sending volumes could create future costs. Confirm each price and obtain approval first.

### Privacy and operational dependencies

The static build uses local storage for appearance and email links for correspondence. Cloudflare can process request metadata as described in its [privacy notice](https://www.cloudflare.com/privacypolicy/) and [cookie documentation](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/). Review the hosting and mailbox arrangements with the responsible organiser. Identify the controller, legal entity, processing locations, recipients, purposes, required fields, retention periods and rights contact. Assess the application of Moroccan Law 09-08 and the [CNDP website requirements](https://www.cndp.ma/conformite-des-sites-web/), [notification procedures](https://www.cndp.ma/procedures-de-notification-process/) and [international transfers](https://www.cndp.ma/transfert-de-donnees-a-letranger/) before collecting participant records. Evaluate any further obligations based on territories served, participant locations and providers. Document required declarations or authorisations, separate marketing consent and deletion procedures. Legal clearance remains unverified.

### C01b — Release archive

P0 · Verified locally · Depends on C01 at `63f656211862b3703ec6bfa9cc73c1d7e60583e3`. The 76 entries in `CASA-Cloudflare-Pages.zip` passed integrity and byte comparisons against the tested build. The archive contains the published files at its root. SHA-256 is `2245ab5b9073d7ac99aa2fef03fdf92a730e397d6d74f261bd936dbc857e566b`. Public GitHub main remains unchanged. No hosted URL has been verified.

### O01b — Revised sign-in instructions

P0 · In progress · Supersedes the earlier Gmail plan. The organiser requested the same existing institutional address across services and Safari for every sign-in. Do not finish the separate Gmail registration. No new Google account was confirmed. Check whether access depends on continued institutional affiliation and establish a recovery and succession plan. The C01b upload archive still matches the recorded digest. Cloudflare ownership and the requested hostname remain unconfirmed.

### Next implementation steps

1. Use Safari for all sign-ins with the organiser-designated institutional address. Check existing sessions and confirm the account before changes. Keep the address private and leave the public secretariat contacts unchanged. Verify recovery access and two-step protection with the organiser.
2. In the dedicated Cloudflare account, check the Pages project list, confirm the free plan, claim the requested name if available and publish only the checked static MVP. Follow the README verification steps and record the assigned URL, release commit and results in C02. Do not publish the full repository.
3. Resume the two separate Supabase projects and the original backlog after ownership and data approvals. Keep participant intake, commercial activation and dashboards disabled until their acceptance tests pass. No approved payment method, pricing rules for transactions, sponsor terms or refund policy are recorded.

## C02 — Hosted MVP

P0 · Deployed · Depends on C01b, O01b (`33cbf52`). Signed in through Safari with the designated account. The Cloudflare dashboard showed Free ($0 current plan) and no previous projects. Direct Upload accepted all 76 files of the verified release from `63f6562`. The [Arabic homepage](https://casaforum2027.pages.dev/) and [English homepage](https://casaforum2027.pages.dev/en) opened successfully in Safari. No domain purchase, upgrade, GitHub Pages change or automated deployment was made.

The hosted browser suite was split by width after the first session closed. All three runs passed at 390, 768 and 1440 px, with 12 bilingual sponsorship journeys across both themes and 12 participation and cookie checks. The homepage serves the restrictive CSP and noindex headers. Hosted requests for /_headers, /_redirects and /admin returned 404. The earlier reserved-path emulator error did not reproduce on the live host. This is a public, unindexed information MVP. The full event platform remains pending. Updates require a new verified Pages upload.

## D01a — Paid project access settings

P0 · Verified in the dashboard · The organiser designated the existing Casa project for verified attendees and sponsors. Safari showed one healthy Free organisation project in Ireland with no public tables or views, no recorded migrations and no recorded backups. In Authentication → Sign In / Providers, disabled new user signups and confirmed the save after reloading. Email confirmation remains enabled. Anonymous sign-in and manual linking remain disabled. No invitation or end-to-end authentication was attempted. These controls alone do not verify payments or grant portal access.

## D02a — Public visitor project

P0 · Provisioned · Created Casa Public separately from Casa in the same free organisation. Enabled automatic row-level security and disabled automatic API grants in the creation form. The dashboard showed both projects healthy in Ireland. No payment, user import, schema migration or website connection was made. Verify credential recovery before direct database work. Project separation and creation settings still require runtime tests.

Next, check the effective grants, identity settings, consent model and backups. Test migrations, public access restrictions and isolation between the projects before connecting the website or storing participant data.

## C02 verification follow-up

The hosted release check passed for 20 pages, 53 resources, 646 internal references, 20 clean URL redirects, six sponsor redirects, six bilingual 404 checks and the preview headers.

## D01b and D02b — Database migrations and local access tests

P0 · Tested locally · Depends on D01a and D02a at `0bb600e`. Both designated dashboards showed zero application tables, zero users and no prior CASA schemas during preflight. Visitor signups and email confirmation were enabled with anonymous access and manual linking off. No hosted backup was recorded.

Added the independent builds in `database/`, the operator guide, pinned PostgreSQL test harness and role simulations. Three local suites passed for member isolation, MFA administrators, session rejection, payment verification, duplicate decisions, activation, sponsor versus attendee resources, suspensions, revocations, dispute and refund denial, visitor enquiries, explicit consent, withdrawal, referral, repeated migration rejection and atomic rollback. No approved prices, payment provider, staff permissions or retention values are seeded. Keep the website independent of the projects. Next, run and verify the migrations in their designated projects and record live grant checks. Auth transport, backups, organiser approvals, privacy review, staff enrolment and external services remain pending.

## D01c and D02c — Hosted database installation and security review

P0 · Deployed · Depends on D01b and D02b at `d0276d5`. Installed each tested migration separately through Safari on the designated free projects. Both transaction guards and the role checks passed. New queries confirmed paid-001 with seven RLS tables and public-001 with eight. Each project had exactly one business schema, no guest-executable CASA procedures, zero administrators and zero Auth users. No records or packages were seeded. The public website again passed all 20 pages, 53 resources, 646 internal references, 20 URL redirects, six sponsor redirects, six 404 checks and preview headers.

Casa Public's built-in automatic RLS event trigger initially raised two client execution warnings. Applied `database/public/002.sql` to Casa Public only. Verified ensure_rls stayed enabled under postgres and both client execution grants were false. Security Advisor showed zero errors and zero warnings on Casa and on the refreshed Casa Public scan. Informational findings reflect intentionally closed administrator and migration tables on both projects and the closed visitor intake policy table. These checks do not verify delivery, recovery, backup restoration, portal access or regulatory clearance.

Next, test the bilingual portal with controlled fixtures before connecting it to either project. Keep intake closed. No commercial terms, administrator assignments or participant data collection have been approved.

## A01a, P01a and U01a — Local bilingual portal and access tests

P0/P1 · Tested locally · Depends on the independent databases at `3ac269e`. Added `portal/worker.js`, `portal/web/`, a separate candidate builder, operator guide and a loopback preview with fictional users. The preview and database suites share `database/tests/project.mjs`. No change to the public release. No provider credentials, actual sign-in, messages or financial actions were used for these tests.

- Three database suites and five gateway tests passed. They cover project separation, session and MFA checks, global sign-out handling, pending access denial, manual payment reviews, profile ownership, input limits, explicit consent and withdrawal. These simulate the Auth provider and do not demonstrate mail delivery.
- Local browser checks passed for Arabic and English, light and dark appearance, 320, 390, 768 and 1440 pixel widths, sponsor edit, pending account denial, attendee view, enquiry and consent withdrawal, lead review, and administrative application entry. The test reported no remote calls. Corrected inherited header and disclosure layout styles and a repeated-tab selection issue. The separate four-file candidate build passed. No portal upload was made.
- Next, confirm the organiser's data policy, account administrator, approved payment review method, email sender and test recipient. Verify backup restoration, invitation, enrolment, MFA recovery, delivery, CAPTCHA, rate limits and cross-project denial on a private staging deployment. Keep the portal off the public host until those tests and approvals pass. See `portal/README.md` for setup and remaining scope. External accounts, marketing, analytics, social channels and full operational tooling remain pending.

## I01a — Newsletter, enquiry drafts and access guide

P1 · Tested · Follows the local portal at `45f5ec2`. The organiser requested general, participation and sponsorship enquiries plus newsletter requests using reviewed email drafts to the existing public secretariat. Added visible homepage shortcuts and menu entries in both languages, a December issue, opt-in and removal requests, the three-topic enquiry form, portal access guidance and corresponding privacy text. Private sign-in remains closed. Visitors review and send their own email. No subscriber database or mailing automation is connected.

Source validation, JavaScript syntax, 26 Pages routes, 53 resources, 920 local references, redirects and 404s passed locally. Browser checks in both languages at 375 and 1440 pixels verified links, opt-in, opt-out, editing, plain text handling, long-message fallback and absence of external requests. The separate release archive has 82 files. Publish through the existing free project and verify all hosted resources.

## I01b — Public release verified

P1 · Deployed · Depends on I01a at `7f60df8`. Cloudflare Pages accepted 82 of 82 files in the reviewed static archive (SHA-256 `0512ba596bc3f5d49708129aed6c87883ecae9ea8f85322248a3bacaa5495c1b`). Safari confirmed the [homepage](https://casaforum2027.pages.dev/) links. Hosted byte comparison and HTTP checks passed for 26 pages, 53 resources, 920 local references, 26 extension redirects, six sponsorship redirects, six excluded paths and the security headers. No private portal files, test users or credentials were uploaded. No emails were sent. The visitor sends the final email and the secretariat handles requests manually. Online sign-in, direct database intake and marketing automation remain off. Next, confirm operational policy, sender and approved test recipients before any automated delivery or authentication pilot.
