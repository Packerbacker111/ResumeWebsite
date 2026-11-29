# Samuel Regelbrugge — Cybersecurity Portfolio

**Calm in the critical moments.**

My personal portfolio, bringing together security operations, offensive testing, and practical automation. Alongside my experience and projects, an interactive Response Lab gives visitors a hands-on look at investigating an alert and making an evidence-based decision.

[Explore the website →](https://samuel.regelbrugge.net/)

## What’s inside

- **Selected work.** The homepage leads with the observed endpoint investigation result and links to case studies on endpoint telemetry, Microsoft Entra automation, and vulnerability validation.
- **Project stories.** The endpoint case includes an illustrative evidence walkthrough. The other stories cover Entra routing, bug bounty report validation, and RPM’s development and interface preview.
- **Professional background:** work history, education, certifications, cybersecurity competitions, and a downloadable résumé.
- **Interactive design.** Light and dark themes, a Response Lab built for desktop and mobile, and a searchable quick-jump palette. Open Quick jump from the navigation with a click, tap, or Tab then Enter.
- **Shareable lab cases.** Open the endpoint, sign-in, and mailbox investigations from the homepage with `#lab-endpoint`, `#lab-identity`, and `#lab-mailbox`.
- **Independent projects.** RPM — Real Password Manager, the Trump countdown site, and CCDC red teaming.
- **Experiments.** The Field Lab and the server-backed cookie challenge are linked under Independent projects.
- **Blog:** static notes, with a LinkedIn archive importer that creates drafts for review.
- **Accessibility.** Keyboard navigation, reduced-motion support, and core portfolio content available without JavaScript.

## Field Lab & product walkthrough

`field-lab.html` focuses on two browser-only break/fix exercises: object
authorization and client-controlled roles, with reversible fixes and verification
feedback. The original server-backed cookie puzzle remains linked. Incident
investigation stays in the Response Lab, where visitors gather evidence and make
response decisions.

The Entra case study includes a fictional branching workflow demo: high risk,
familiar context, or missing context. Its rules illustrate routing rather than
reproduce an employer playbook. RPM’s preview now includes a four-stop product
walkthrough; Windows health/detail views use fictional entries, while YubiKey and
Android biometric unlock are explicitly conceptual illustrations.

All new interactions use local scripts with no external calls or added dependencies.
The Azure staging list includes the new pages and assets.

## Response Lab

Investigate three fictional alerts covering suspicious endpoint execution, impossible travel, and external mailbox forwarding. Collect simulated telemetry and decide whether to contain the threat or close the alert as benign. The mailbox case uses audit records, session context, and message trace to distinguish confirmed deliveries from rejected attempts.

The lab includes an activity trail, feedback on decisions, recovery steps, and replayable cases. Each completed case ends with an evidence debrief and the reasoning behind the response.

All cases and telemetry are fictional. The lab runs entirely in the browser, makes no connections to live security systems, and does not expose employer data or tooling.

## Built with

- **HTML, CSS, and vanilla JavaScript** — no frontend framework; a small Python step optimizes the portrait.
- **Separate investigation logic and interface code** — the case model drives the interactive workbench.
- **Node.js’s built-in test runner** — automated checks for case logic, interactions, accessibility-related behavior, links, and color contrast.
- **Azure Static Web Apps and GitHub Actions** — hosting and automated deployment from `master`.

## Run locally

With Python 3 installed, run this command from the repository directory:

```sh
python tools/preview.py
```

Open [localhost:4173](http://127.0.0.1:4173/) in your browser. The preview server runs locally and serves fresh assets without caching.

To run the automated checks with Node.js:

```sh
npm ci --prefix api
python tools/blog.py build
node --test tests/*.test.cjs
python -m unittest discover -s tests -p 'test_*.py'
```

## Replacing the portrait

Replace `images/pfp3.jpg` with the new original, keeping that filename. Install the image dependency once, then regenerate the variants:

```sh
python -m pip install -r tools/requirements.txt
python tools/optimize_portrait.py
```

The script applies the photo’s orientation, makes a centered square crop, removes source metadata, and writes WebP sizes from 96 to 1080 pixels plus JPEG fallbacks. It preserves the original. Both portrait locations already select an appropriate size for the screen, so no image paths need changing. Update the about-photo alt text if the photo’s context changes.

Review the crop in the local preview before committing the original and generated files. To check that the variants match the current original without changing files:

```sh
python tools/optimize_portrait.py --check
```

Deployment regenerates the variants and excludes the full-size original from the published site. `images/portrait/manifest.json` records the source fingerprint and generated file sizes and hashes.

## Editorial homepage

The home page keeps the mint-on-dark identity, leads with the analyst’s role,
résumé and portrait, and offers three ways into the case studies. A dedicated
Response Lab example shows the existing fictional endpoint timeline immediately,
with an optional note about what to check next. It is not employer telemetry and
does not suggest a verdict. The note works without JavaScript, and its reveal
does not run under reduced motion. The full Response Lab and Field Lab remain
separate destinations.

Open a same-repository draft PR against `master` to request an Azure
Static Web Apps review environment. The PR build marks the staged content
`noindex`; the production build is unchanged. Preview URLs are not private,
so use only information already intended for the public portfolio. Closing
the PR removes the preview. Merging is a separate production decision.

## RPM interface preview

`public/rpm-preview.html` illustrates RPM’s Windows password-health and credential-detail views with fictional entries. Its colors, logo, labels, and checks are based on the RPM repository’s `BRAND.md`, `PasswordHealthView.xaml`, and `CredentialDetailView.xaml`. It is a browser illustration of those layouts, not a native-app screenshot or a working vault.

The portfolio thumbnail is an optimized capture of the health overview from that page. When RPM’s design changes, update the preview HTML/CSS, capture the health overview again, and replace the 480/960-pixel WebP images and 960-pixel JPEG in `images/rpm`. Keep its example data and illustration caption visible. The preview supports click and keyboard tab selection, including arrow keys, Home, and End.

## Blog publishing

The browser editor is staged at `/blog/editor.html`. Azure Static Web Apps must
assign your Microsoft Entra account the `blog_editor` role through Role Management
before it can be opened. Both that page and `/api/blog/admin/*` require the role;
the API checks the principal again before reading drafts or accepting changes.
Create a Standard GPv2 Azure Storage account with a private blob container and
set `BLOG_STORAGE_CONNECTION_STRING` as a Static Web Apps API application setting.
The API creates a private `blog-posts` container on first use. Do not put the
connection string in the repository or browser. The editor can create and update
posts, save drafts, publish, and unpublish. Publishing makes a post available
immediately through the public blog API. To publish later, choose **Publish at**
in your device’s timezone and click **Schedule / reschedule**. Scheduled posts
and their images stay private until that instant; the API checks the UTC release
time on every request, so no timer service or open editor is required. The Date
field controls the displayed post date, not publication. **Save changes** preserves
the current status and schedule (use Schedule to apply a changed time).
**Save draft** or **Unpublish / cancel schedule** cancels publication;
**Publish now** removes the schedule and publishes immediately. Leave the optional
LinkedIn URL blank until the LinkedIn post is live, then add it with Save changes. Existing repository posts continue to
render as static pages. The browser editor is not active until storage and the
role invitation are configured.

Public API listing requests share a 30-second, 2 MB summary cache per Functions
worker. Concurrent cache misses share one storage scan; failed scans back off for
one second. Drafts and full bodies are not retained in the cache. Successful
editor saves and deletions invalidate that worker's cache. Other workers can
retain an older listing summary for up to 30 seconds. Individual post and image
authorization always read fresh post data, and scheduled release times are
checked on every response, including cached listings.

Public listing, post, and image GET requests share a worker-wide token bucket:
120 requests in a burst, replenishing at two requests per second. Excess requests
receive HTTP 429 with `Retry-After: 1` before accessing storage. Admin routes are
exempt. This bounds work without trusting forwarded IP headers; it is not a
distributed or per-visitor limit. For a strict site-wide quota across scaled
workers, configure rate limiting at the gateway. The first listing scan after a
cold start or expiry still reads all stored posts. A public summary index larger
than 2 MB returns 503 and needs pagination or a persistent index.

New photo uploads are decoded and re-encoded with Sharp before storage, applying
orientation and stripping EXIF, GPS, XMP, IPTC, and color-profile metadata.
PNG, JPEG, GIF, and WebP remain supported, including GIF/WebP animation. Images
are limited to 5 MB before and after processing and 40 million decoded pixels
across frames. Existing stored images must be downloaded and re-uploaded to strip
their metadata.

Write a post in `blog/posts.json` with `slug`, `title`, `date` (`YYYY-MM-DD`),
`body`, and `published: true`, then run `python tools/blog.py build`. A published
post gets its own page at `/blog/<slug>.html`. Treat `blog/posts.json` as public
source code and keep private drafts outside it.
Builds remove obsolete generated HTML after a post is unpublished, deleted, or
scheduled for the future. Deployment uses `python tools/blog.py build --output
.blog-build` and stages only that generated HTML plus the explicit editor and
post UI files. Old committed HTML and local draft reviews are excluded. Static
scheduled posts require a new deployment after their release time; use the API
editor for automatic scheduled publication.

To backfill from LinkedIn, request your account archive and locate `Shares.csv`.
Run `python tools/blog.py import-linkedin path/to/Shares.csv`. The importer saves
new entries in git-ignored `blog/drafts.json`. Review them, then copy only the
selected entries into `blog/posts.json` and set `published: true`. Re-importing
the same archive skips existing links. Keep the original archive outside this
repository; it may contain private data.
If you only have copied LinkedIn activity text, run
`python tools/blog.py import-paste path/to/activity.txt`. This extracts your own
post excerpts and skips reposts, but the pasted view provides approximate ages
instead of exact dates or post links. Open the generated, git-ignored
`blog/draft-review.html` to review them. Check those details before publishing.
LinkedIn currently restricts the API permission for reading member posts, so
future posts require another export/import or manual entry. The importer does
not scrape LinkedIn or publish anything automatically.

## Cookie challenge deployment

The challenge endpoint is `/api/cookie-challenge`. Its flag is generated with
cryptographic randomness when a Function instance starts, so no Azure setting
is required. It may change after a cold start; that is fine for a standalone
puzzle without scoring. For a scored event that needs one stable flag, set the
optional Azure application setting `COOKIE_CTF_FLAG` to a private value. Never
commit that value or put it in `api/local.settings.json`.
The API is intentionally a small vulnerable exercise: it trusts the editable
`show-flag` cookie only for this one endpoint. The page initializes a site-wide
`show-flag=false` cookie before its first request if none exists, preserving any
visitor-edited value and retiring the former API-scoped cookie. The API also
sets the same site-wide default on requests without the cookie.
The page needs the live Azure API;
the local static preview cannot run it. `api/` is deployed as a managed Function,
while only the staged public files in `_site/` are served as site assets.

## Security maintenance

The site has no authentication or visitor-submitted content. The cookie challenge
has one isolated backend endpoint; it is not an access-control mechanism. Lab data is
fictional and rendered as text. `staticwebapp.config.json` sets browser security
headers, including a Content Security Policy that allows local scripts and the
Google Fonts stylesheet/font origins, and blocks inline scripts, network APIs,
embedding, and form submission. Only the cookie challenge page allows same-origin
API requests. The local preview uses the global headers.

Deployment runs the tests and stages only the listed public files and images in
`_site`; repository metadata, tests, and development tools are excluded. Add new
public assets to the staging step when needed. Keep credentials in GitHub Secrets.

After deploying, verify the response headers on the live site and check the theme,
Response Lab, fonts, and résumé link in a browser. Local checks do not verify Azure
account permissions, DNS/TLS configuration, or the deployed site's headers.

See [Azure's configuration reference](https://learn.microsoft.com/en-us/azure/static-web-apps/configuration)
for the hosting header settings.

## Credits

The [CompTIA wordmark](https://commons.wikimedia.org/wiki/File:Comptia-logo.svg) is sourced from Wikimedia Commons and attributed to CompTIA. Company and certification marks identify their respective organizations and do not imply endorsement.
