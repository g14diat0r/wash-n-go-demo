const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SITE = path.join(ROOT, "site");
const STUDIO_URL = "https://mitchellmanelius.studio/portfolio/mock-businesses/";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const RETURN_TEXT = "Return to mitchellmanelius.studio";
const DEMO_LABEL = "DEMO MOCKUP · Built by mitchellmanelius.studio";
const FORM_NOTICE = "Demo mockup: forms and checkout are disabled.";

const REQUIRED_PAGES = [
  "index.html",
  "live-floor/index.html",
  "reserve/index.html",
  "pricing/index.html",
  "visit/index.html",
  "account/index.html",
  "404.html",
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else {
      files.push(full);
    }
  }
  return files;
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function htmlPages() {
  return walk(SITE).filter((file) => file.endsWith(".html"));
}

function textFiles() {
  return walk(ROOT).filter((file) => {
    if (file.startsWith(path.join(ROOT, "tests"))) {
      return false;
    }
    return /\.(html|css|js|svg|txt|md|json)$/i.test(file) || path.basename(file) === "_headers";
  });
}

function attrValues(html, attr) {
  const values = [];
  const pattern = new RegExp(attr + "\\s*=\\s*[\"']([^\"']+)[\"']", "gi");
  let match;
  while ((match = pattern.exec(html))) {
    values.push(match[1]);
  }
  return values;
}

function resolveInternal(fromFile, href) {
  const clean = href.split("#")[0].split("?")[0];
  if (!clean) {
    return fromFile;
  }
  const resolved = clean.startsWith("/") ? path.join(SITE, clean) : path.resolve(path.dirname(fromFile), clean);
  if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
    return path.join(resolved, "index.html");
  }
  return resolved;
}

function parseImages(html) {
  return [...html.matchAll(/<img\b([^>]*)>/gi)].map((match) => {
    const attrs = {};
    const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
    for (const attr of match[1].matchAll(pattern)) {
      attrs[attr[1].toLowerCase()] = attr[2] ?? attr[3] ?? attr[4] ?? "";
    }
    return attrs;
  });
}

describe("Wash N' Go static site", () => {
  it("includes every required page", () => {
    for (const page of REQUIRED_PAGES) {
      assert.equal(fs.existsSync(path.join(SITE, page)), true, page + " is missing");
    }
  });

  it("puts noindex, nofollow on every HTML page", () => {
    for (const file of htmlPages()) {
      const html = read(file);
      assert.match(html, /<meta\s+name=["']robots["']\s+content=["']noindex,\s*nofollow["']/i);
    }
  });

  it("disallows all crawling in robots.txt", () => {
    const robots = read(path.join(SITE, "robots.txt"));
    assert.match(robots, /User-agent:\s*\*/);
    assert.match(robots, /Disallow:\s*\//);
  });

  it("ships the required security headers file", () => {
    const headers = read(path.join(SITE, "_headers"));
    assert.match(headers, /Content-Security-Policy:\s*default-src 'none'/);
    assert.match(headers, /X-Robots-Tag:\s*noindex,\s*nofollow/);
    assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
    assert.match(headers, /X-Frame-Options:\s*DENY/);
    assert.match(headers, /Referrer-Policy:\s*no-referrer/);
  });

  it("shows the return link and demo label on every page", () => {
    for (const file of htmlPages()) {
      const html = read(file);
      assert.equal(html.includes('href="' + STUDIO_URL + '"'), true, file + " is missing the studio href");
      assert.equal(html.includes(RETURN_TEXT), true, file + " is missing the return link text");
      assert.equal(html.includes(DEMO_LABEL), true, file + " is missing the demo label");
    }
  });

  it("allows no external URL except the studio return link", () => {
    const urlPattern = /https?:\/\/[^\s"'<>)]+/gi;
    for (const file of textFiles()) {
      // npm metadata only; never published. Download URLs are checked in francis-gate.test.js.
      if (file === path.join(ROOT, "package-lock.json")) continue;
      const text = read(file);
      const found = text.match(urlPattern) || [];
      for (const url of found) {
        const trimmed = url.replace(/[`'",.;:]+$/, "");
        const allowed = trimmed === STUDIO_URL || (file.endsWith(".svg") && trimmed === SVG_NAMESPACE);
        assert.equal(
          allowed,
          true,
          path.relative(ROOT, file) + " contains a disallowed URL: " + trimmed
        );
      }
    }
  });

  it("keeps forms and network calls inert", () => {
    for (const file of walk(SITE)) {
      const text = read(file);
      assert.equal(/\saction\s*=/.test(text), false, file + " has a form action");
      assert.equal(text.includes("fetch("), false, file + " calls fetch(");
      assert.equal(text.includes("XMLHttpRequest"), false, file + " uses XMLHttpRequest");
    }
    for (const file of htmlPages()) {
      const html = read(file);
      if (/<form[\s>]/i.test(html) || /checkout|sign in|create account|pay \$/i.test(html)) {
        assert.equal(html.includes(FORM_NOTICE) || html.includes("forms and checkout stay disabled") || html.includes("forms and checkout are disabled"), true);
      }
    }
  });

  it("uses no inline script or style attributes", () => {
    for (const file of htmlPages()) {
      const html = read(file);
      assert.equal(/<script(?![^>]*\ssrc=)[^>]*>/i.test(html), false, file + " has an inline script");
      assert.equal(/\sstyle\s*=/.test(html), false, file + " has an inline style");
    }
    for (const file of walk(SITE).filter((item) => item.endsWith(".svg"))) {
      assert.equal(/\sstyle\s*=/.test(read(file)), false, file + " has an inline style");
    }
  });

  it("contains no em dashes", () => {
    for (const file of textFiles()) {
      const text = read(file);
      assert.equal(text.includes("\u2014"), false, path.relative(ROOT, file) + " contains an em dash");
    }
  });

  it("resolves every internal relative link and asset", () => {
    for (const file of htmlPages()) {
      const html = read(file);
      const refs = [...attrValues(html, "href"), ...attrValues(html, "src")];
      for (const ref of refs) {
        if (ref.startsWith("https://") || ref.startsWith("http://") || ref.startsWith("mailto:") || ref.startsWith("tel:")) {
          continue;
        }
        const target = resolveInternal(file, ref);
        assert.equal(fs.existsSync(target), true, path.relative(SITE, file) + " -> " + ref + " does not resolve");
      }
    }
  });

  it("keeps the Live Floor as a two-column washer and dryer board", () => {
    const html = read(path.join(SITE, "live-floor/index.html"));
    assert.match(html, /id=["']washers-heading["']/);
    assert.match(html, /id=["']dryers-heading["']/);
    assert.match(html, /data-kind=["']washer["']/);
    assert.match(html, /data-kind=["']dryer["']/);
    const css = read(path.join(SITE, "styles/components.css"));
    assert.match(css, /\.board\s*\{[^}]*grid-template-columns:\s*1fr 1fr/s);
  });

  it("ships the approved renders and references every one", () => {
    const assets = {
      "wash-n-go-across-street.webp": ["index.html"],
      "wash-n-go-laundromat-hero.webp": ["index.html", "visit/index.html"],
      "wash-n-go-interior.webp": ["index.html"],
      "wash-n-go-low-row.webp": ["index.html"],
      "wash-n-go-fold-counter.webp": ["index.html"],
      "wash-n-go-screen-detail.webp": ["index.html"],
    };
    for (const [name, pages] of Object.entries(assets)) {
      const file = path.join(SITE, "assets/renders", name);
      assert.equal(fs.existsSync(file), true, name + " is missing");
      const data = fs.readFileSync(file);
      assert.equal(data.toString("ascii", 0, 4), "RIFF", name);
      assert.equal(data.toString("ascii", 8, 12), "WEBP", name);
      for (const page of pages) {
        const pageFile = path.join(SITE, page);
        const images = parseImages(read(pageFile));
        assert.equal(
          images.some((img) => resolveInternal(pageFile, img.src) === file),
          true,
          page + " does not reference " + name
        );
      }
    }
    const hero = parseImages(read(path.join(SITE, "index.html"))).find((img) =>
      img.src.endsWith("wash-n-go-interior.webp")
    );
    assert.equal(hero.loading, "eager");
    assert.equal(hero.fetchpriority, "high");
    for (const file of htmlPages()) {
      assert.equal(read(file).includes("wash-n-go-storefront.webp"), false, file + " still references the retired storefront render");
    }
    const lazy = ["wash-n-go-across-street.webp", "wash-n-go-laundromat-hero.webp", "wash-n-go-low-row.webp", "wash-n-go-fold-counter.webp", "wash-n-go-screen-detail.webp"];
    for (const img of htmlPages().flatMap((file) => parseImages(read(file)))) {
      if (lazy.some((name) => img.src.endsWith(name))) {
        assert.equal(img.loading, "lazy", img.src + " should lazy load");
      }
    }
  });

  it("provides a noindex 404 page with the studio return link", () => {
    const html = read(path.join(SITE, "404.html"));
    assert.match(html, /<meta\s+name="robots"\s+content="noindex,\s*nofollow">/);
    assert.equal(
      html.includes('<a href="' + STUDIO_URL + '" rel="noopener noreferrer">' + RETURN_TEXT + "</a>"),
      true
    );
    assert.match(html, /<header class="site-header">/);
    assert.match(html, /<footer class="site-footer">/);
    for (const ref of [...attrValues(html, "href"), ...attrValues(html, "src")]) {
      assert.equal(
        ref === STUDIO_URL || ref.startsWith("#") || (ref.startsWith("/") && !ref.startsWith("//")),
        true,
        "404 reference must work from nested URLs: " + ref
      );
    }
  });

  it("sets accurate width, height, and alt attributes on every image", () => {
    for (const file of htmlPages()) {
      for (const img of parseImages(read(file))) {
        const label = path.relative(SITE, file) + ": " + img.src;
        assert.match(img.width || "", /^[1-9]\d*$/, label + " needs a width");
        assert.match(img.height || "", /^[1-9]\d*$/, label + " needs a height");
        assert.equal(Object.hasOwn(img, "alt"), true, label + " needs an alt attribute");
        if (!img.src.endsWith("assets/mark.svg")) {
          assert.notEqual(img.alt.trim(), "", label + " needs descriptive alt text");
        }
        const target = resolveInternal(file, img.src);
        let expected;
        if (target.endsWith(".svg")) {
          expected = read(target).match(/viewBox="[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)"/).slice(1, 3).map(Number);
        } else {
          const data = fs.readFileSync(target);
          const kind = data.toString("ascii", 12, 16);
          if (kind === "VP8 ") {
            expected = [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
          } else if (kind === "VP8X") {
            expected = [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
          } else if (kind === "VP8L") {
            const bits = data.readUInt32LE(21);
            expected = [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
          }
        }
        assert.deepEqual([Number(img.width), Number(img.height)], expected, label + " dimensions do not match the asset");
      }
    }
  });
});
