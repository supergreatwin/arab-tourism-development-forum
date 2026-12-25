# الملتقى العربي للتنمية السياحية

Casablanca, Morocco · 22–25 March 2027

[العربية](https://supergreatwin.github.io/arab-tourism-development-forum/) · [English](https://supergreatwin.github.io/arab-tourism-development-forum/en.html)

This bilingual static website covers the forum, speakers, five participation tracks, subscription fees, research requirements and sponsorship. The secretariat handles registration and payment enquiries directly.

## Local preview

Serve the repository root with `python3 -m http.server 4173 --bind 127.0.0.1`. Open [the Arabic homepage](http://127.0.0.1:4173/) or [the English homepage](http://127.0.0.1:4173/en.html). No build step is required.

## Design and credits

The [signature tile](assets/identity/signature.svg) repeats over the active theme. The background switches from chalk white to pure black while the ten motifs retain their colours. Each page opens with the same pattern. Switching themes reveals the new palette from the appearance button on supported browsers. Reduced motion disables both transitions.

Mirza sets the Arabic display text and controls. Longer Arabic passages use Noto Naskh Arabic. English uses Source Serif 4, with Inter for contact details. Font and icon licences are in [assets/licenses](assets/licenses).

Portrait sources are [AASTMT](https://aast.edu/cv.php?ser=34100) and [UWE Bristol](https://people.uwe.ac.uk/Person/AmirGohar). The wide and portrait views of Hassan II Mosque on the homepage are AI-assisted illustrations based on the supplied Casablanca reference. Headings and buttons are live text.

## CASA on Cloudflare Pages

The root HTML remains usable on GitHub Pages. The independent Cloudflare preview is built from an explicit list of HTML and static assets. Only `dist/` belongs on Pages. The build supplies Cloudflare hosting and cookie disclosures, clean canonical paths, HTTP sponsor redirects, a bilingual 404 page and restrictive [static response headers](https://developers.cloudflare.com/pages/configuration/headers/). Both markup and headers request no indexing. Anyone with the preview URL can still access the site.

### Local verification

From a clean checkout with Python 3.9+, Node.js and the Wrangler CLI available, run the following commands. Use a fresh build for every test or upload.

```sh
python3 tests/check_sponsorship.py
node --check main.js
python3 cloudflare/build.py
wrangler pages dev dist --local --ip 127.0.0.1 --port 8792
```

In another terminal with Playwright CLI and Chrome installed, run the HTTP and browser checks.

```sh
python3 tests/check_pages.py
playwright-cli open http://127.0.0.1:8792/ --browser=chrome
playwright-cli run-code --filename=tests/browser.cjs
playwright-cli close
```

Add approved assets to `cloudflare/assets.txt`. Update the exact appearance snippet in the builder if its source changes. The script pins a content security policy hash and fails on unknown inline scripts. Review any future forms, tracking or remote resources separately. The current headers intentionally prevent them.

### Free MVP handover

1. Use only the verified forum identity. Check for an existing CASA project and confirm the free tier before proceeding. Keep project access, recovery and second factors in the organisation's secure inventory. Never publish them in this repository.
2. Request `casaforum2027` and record the exact assigned Pages hostname. A DNS lookup cannot establish name availability. For manual publishing, [Cloudflare Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) accepts a ZIP with `index.html` at its root. Direct Upload cannot be converted in place to automatic Git integration. If Git integration is selected at creation, restrict it to this repository, set the build command to `python3 cloudflare/build.py` and output directory to `dist`. Avoid automatically deploying the unprepared main branch.
3. Publish only the tested information site. Leave analytics, accounts, payments, email routing and optional add-ons off. Check for provider-injected scripts and altered contact links. Retest the assigned URL with `python3 tests/check_pages.py https://<assigned-host>` from the same build, then repeat phone and desktop checks. Never call a local test a live verification.
4. Keep the last known-good release. If verification fails, roll back to the prior verified release or take down the first preview. The GitHub Pages site stays separate. Before enabling indexing, choose the canonical public origin, review the mirror, hreflang links, sitemap, data notices and search configuration.

For the current milestone and remaining approvals see [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).
