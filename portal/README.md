# CASA portal preview

Local test build only. The verified Pages site stays separate. The database migrations in the two hosted projects are live. This front end has not been connected to them.

## Run locally

From the repository root with Node 24 and Python 3, run the following commands.

```sh
python3 cloudflare/build.py
npm --prefix database ci --ignore-scripts
npm --prefix portal ci --ignore-scripts
npm --prefix database test
npm --prefix portal test
npm --prefix portal run build
npm --prefix portal run preview
```

Open [Arabic](http://127.0.0.1:41793/portal/) or [English](http://127.0.0.1:41793/portal/?lang=en). The preview serves loopback only. Use fictional information only. The accounts below exist exclusively in the in-memory simulation. Each accepts the test value `123456` with the authenticator field empty. No mail is sent. Tests change the sample data. Restart the process to reset it.

| Area | Fictional account | Journey |
| --- | --- | --- |
| Attendees and sponsors | attendee@example.invalid | Personal record, profile and attendee updates |
| Attendees and sponsors | sponsor@example.invalid | Organisation, profile and sponsor updates |
| Attendees and sponsors | pending@example.invalid | No registration or resource access |
| Visitors | visitor@example.invalid | Enquiry, consent, withdrawal |
| Either | staff@example.invalid | Separate pre-authorised test administrators in each database |

For the browser suite use a fresh preview. From the repository root, open the local Arabic URL in Playwright CLI, then run `playwright-cli run-code --filename=portal/tests/browser.cjs`. This test uses the local adapter, real SQL functions inside PGlite, and synthetic sessions. The separate worker tests use controlled provider responses. Neither suite proves hosted authentication or email delivery.

## Configuration before any pilot

1. Confirm control and recovery of both projects, current site ownership, private credential storage, approved administrators, package and review policies, data handling, privacy notices and a tested backup restore. Configure separate Auth settings in each project. Keep new signups disabled in Casa. Create a paid Auth identity by invitation only after a verified payment and recorded approval. Verify the user's email before binding its UUID. Staff are appointed separately by the owner and require a verified authenticator factor and MFA session.
2. The site uses passwordless email codes, so a new code replaces password recovery. Configure email confirmation and magic link templates with the Supabase token placeholder. Test registration, email delivery, expired and reused codes, a lost authenticator, invitation acceptance, user revocation and global sign-out in Safari. Review SMTP sender, domain, quotas, secure redirects and revocation. Configure and test server-side Turnstile checking in both Supabase Auth projects and rate limits before enabling real sign-in. Critical security rules must also work at the database level when the gateway is bypassed.
3. `npm run build` inside portal produces a private candidate with a browser directory and a separate gateway module. Serve only the three files inside the candidate portal directory under /portal/ alongside the existing assets. Mount gateway.mjs as server code at /portal/api/* on the same HTTPS origin. Never upload the gateway as a public asset or publish the tests. A separate Cloudflare deployment configuration is needed. Keep the existing public-site CSP. For the portal only, allow scripts and frames from https://challenges.cloudflare.com, scripts and connections to self, self-hosted fonts, styles and images, no external forms, no embedding, no indexing, no referrer and no caching. Test the actual headers in a separate staging release. Do not upload the candidate as the current Pages release.
4. Supply independent PUBLIC and PAID project origins, PUBLIC_KEY and PAID_KEY publishable keys, ORIGIN matching the exact host, TURNSTILE_SITE_KEY and an edge rate-limit binding named LIMIT. No service-role key is used. Never log raw request bodies, email, tokens, cookies or full errors. Pass OPEN=enabled only after completing the preceding gates. The gateway issues a 15-minute maximum, project-specific, HTTP-only secure cookie. It retains no refresh token. The access token and provider-side session have their own expiry. Verify server-side revocation and expiry independently. Confirm code and invitation delivery for both projects with approved test recipients before linking these screens publicly.
5. Set NOTICE to the approved policy version only after enabling the matching visitor intake row and retention plan. Leave it absent to suppress new portal signup and intake. REVIEW=enabled controls the gateway's manual review endpoints. These variables alone do not block direct provider access. Keep real administrators, intake and packages disabled at the database until approved. This portal never initiates payments, refunds, invites or newsletter delivery. Verify the external ledger and record references only. Keep the approved public site available for rollback. If a check fails, close intake, disable portal routes, revoke sessions as necessary and restore the last verified static deployment.

## Remaining scope

The release still needs real provider integration tests, hosted rate limiting and CAPTCHA, MFA enrolment and recovery, verified onboarding, a private file submission pipeline, administrator package and resource editing, audit review UI, a consent-aware messaging service, downstream withdrawal handling and a tested backup process. There is no automated payment gateway, automatic lead transfer, live newsletter synchronisation or production administrator provisioned.
