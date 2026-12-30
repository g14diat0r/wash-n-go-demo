# Wash N' Go

Standalone static demo site for **Wash N' Go**, a fictional neighborhood laundromat. This is a portfolio mockup by mitchellmanelius.studio. It is a clean local-business website: easy to scan, honest about prices, and quiet about the fact that it is a demo.

The shop name is written exactly as **Wash N' Go**. The mark is a puffy soap-bubble cloud with stacked lettering: Wash / N' / GO.

## What this repo is

This repository holds a complete static site. There is no build step, no package install, and no server-side code. Open the files in `site/` or serve that folder with any static file server.

The Live Floor is the signature page. It uses a two-column airport-departure layout: washers on the left, dryers on the right. Each row shows machine number, size, status (Open, Running, or Reserved), and minutes remaining. Filters and Refresh board only change sample data in the browser.

## Repo structure

```
.
  README.md
  SECURITY.md
  package.json
  .github/workflows/ci.yml
  tests/
    site.test.js
    security.test.js
  site/
    index.html
    404.html
    robots.txt
    _headers
    .well-known/security.txt
    live-floor/index.html
    reserve/index.html
    pricing/index.html
    visit/index.html
    account/index.html
    styles/
      tokens.css
      layout.css
      components.css
    scripts/
      live-floor.js
    assets/
      logo-cloud.svg
      mark.svg
      favicon.svg
      map-visit.svg
      renders/
        wash-n-go-across-street.webp
        wash-n-go-storefront.webp (retired straight-on view, kept but no longer used)
        wash-n-go-interior.webp
        wash-n-go-laundromat-hero.webp
        wash-n-go-low-row.webp
        wash-n-go-fold-counter.webp
        wash-n-go-screen-detail.webp
```

- `site/` is the public web root.
- `site/styles/tokens.css` holds color, type, space, and radius tokens.
- `site/styles/layout.css` holds page chrome, grids, and the utility bar.
- `site/styles/components.css` holds buttons, cards, forms, tables, and the Live Floor board.
- `site/scripts/live-floor.js` handles local board filters, a local refresh, home snapshot text, and demo form guards.
- `tests/site.test.js` and `tests/security.test.js` use Node's built-in test runner. There are no npm dependencies.
- `.github/workflows/ci.yml` runs `npm test` with read-only contents permission and SHA-pinned actions.

## Pages

| Page | Path | Role |
| --- | --- | --- |
| Home | `site/index.html` | Hours, live snapshot, how it works, price teaser |
| Live Floor | `site/live-floor/index.html` | Two-column washer and dryer board |
| Reserve | `site/reserve/index.html` | Disabled hold form and plain-language hold rules |
| Pricing | `site/pricing/index.html` | Posted washer, dryer, fold, and supply prices |
| Visit | `site/visit/index.html` | Fictional address, hours, access notes, illustrated map |
| Account | `site/account/index.html` | Disabled sign-in and a sample loyalty card |

Every page carries a slim top utility bar. The left side is a return link to mitchellmanelius.studio/portfolio/mock-businesses/. The right side is the label `DEMO MOCKUP · Built by mitchellmanelius.studio`.

## Design choices

The brief asked for a practical neighborhood laundromat site, not a flashy agency piece. The layout stays bright and quiet: white ground, Wash Blue for primary actions, Foam for section bands, Deep Navy for text, and Pop Red only for reserve actions, the logo accent bubble, and running-status emphasis.

Type uses a system stack (`Inter`, `Segoe UI`, `Trebuchet MS`, and common sans fallbacks). No font files are downloaded. That keeps the Content Security Policy at `default-src 'none'` and keeps the site fast on a phone in a laundromat doorway.

Artwork is pure SVG: the bubble-cloud logo, a single-bubble favicon, a compact header mark, and a simple illustrated visit map. There are no photos, no icon fonts, and no third-party widgets.

The Live Floor stays two columns on desktop and on a narrow phone. Rows compress so both Washers and Dryers remain visible, matching the wall TV described for the shop.

Copy is short and local. The street address, phone number, and map are fictional. Payment notes match the shop story: QR or Bluetooth at the machine, with quarters still accepted.

## Security and demo guarantees

This mockup is built so a visitor cannot send data, buy anything, or wander off to another site except the studio return link.

- The only external URL in the project is `https://mitchellmanelius.studio/portfolio/mock-businesses/`. SVG files also declare the standard SVG namespace so browsers can render them. That namespace is a vocabulary name, not a fetched link.
- There are no CDNs, no Google Fonts, no map embeds, and no analytics.
- Forms have no `action` URL. Inputs and submit buttons are `disabled`. Pages that show a form also show: `Demo mockup: forms and checkout are disabled.`
- JavaScript never calls `fetch` or `XMLHttpRequest`. Live Floor refresh only rewrites local sample rows.
- Every HTML page includes `<meta name="robots" content="noindex, nofollow">`.
- `site/robots.txt` sets `User-agent: *` and `Disallow: /`.
- `site/_headers` sets a deny-by-default Content Security Policy plus HSTS, `X-Robots-Tag`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy: no-referrer`, Permissions-Policy, and cross-origin policy headers (COOP and CORP).
- HTML, CSS, and scripts contain no inline `<script>` blocks and no `style=` attributes.
- Favicons and SVG graphics are local files under `site/assets/`. HTML and CSS contain no `data:` URIs.
- `SECURITY.md` and `site/.well-known/security.txt` publish the reporting contact.

`default-src 'none'`, `connect-src 'none'`, and `form-action 'none'` back up the same rule in the browser: the page may load its own files, and it may not submit or call out.

## Preview locally

From the repo root:

```bash
python3 -m http.server 4173 --directory site
```

Then open the local server in a browser on port 4173. Use a local static server so relative CSS, SVG, and script paths resolve the same way they would on a host.

## Tests

Node 18 or newer is enough. From the repo root:

```bash
npm test
```

The suite checks that every page is marked `noindex, nofollow`, that `robots.txt` disallows `/`, that every page has the return link and demo label, that no other web URL appears, that forms have no action URL and scripts make no network calls, that there is no inline script or inline style, that em dashes are absent, and that internal relative links resolve. The security tests also parse `_headers`, reject CSP wildcards and unsafe tokens, scan HTML for event handlers, scan JavaScript for DOM XSS sinks, confirm SHA-pinned CI, and require `SECURITY.md` plus `security.txt`.

## Hosting notes

Serve `site/` as the document root. If the host reads a `_headers` file, the included policy is applied as written. If the host ignores `_headers`, set the same headers in the host config. Keep the site out of search indexes.

This demo is not a real laundromat, payment system, or account service.
