const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const SITE = path.join(ROOT, "site");
const STUDIO_URL = "https://mitchellmanelius.studio/portfolio/mock-businesses/";
const SECURITY_CONTACT = "founder@mitchellmanelius.studio";

const REQUIRED_HEADERS = {
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Permitted-Cross-Domain-Policies": "none",
  "X-Robots-Tag": "noindex, nofollow",
};

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) {
    return files;
  }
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

function trackedFiles() {
  const listed = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
  return listed
    .split("\0")
    .filter(Boolean)
    .map((relative) => path.join(ROOT, relative));
}

function htmlFiles() {
  return walk(SITE).filter((file) => file.endsWith(".html"));
}

function svgFiles() {
  return walk(SITE).filter((file) => file.endsWith(".svg"));
}

function cssFiles() {
  return walk(SITE).filter((file) => file.endsWith(".css"));
}

function jsFiles() {
  return walk(SITE).filter((file) => file.endsWith(".js"));
}

function parseAttrs(source) {
  const attrs = {};
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = pattern.exec(source))) {
    const name = match[1].toLowerCase();
    if (name === "/") {
      continue;
    }
    attrs[name] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attrs;
}

function findTags(markup, names) {
  const tags = [];
  const pattern = new RegExp("<(" + names.join("|") + ")\\b([^>]*)>", "gi");
  let match;
  while ((match = pattern.exec(markup))) {
    tags.push({
      name: match[1].toLowerCase(),
      raw: match[0],
      attrs: parseAttrs(match[2]),
    });
  }
  return tags;
}

function isDisabled(attrs) {
  return Object.prototype.hasOwnProperty.call(attrs, "disabled");
}

function parseHeadersFile(text) {
  const lines = text.split(/\r?\n/);
  const headers = {};
  const jsHeaders = {};
  const seen = new Set();
  const jsSeen = new Set();
  let routeCount = 0;
  let jsRouteCount = 0;
  let current = null;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    if (trimmed.startsWith("!") || /^\s*!\s*/.test(raw)) {
      assert.equal(trimmed, "! Access-Control-Allow-Origin", "unexpected _headers detach line: " + trimmed);
      assert.equal(current, "root", "_headers has a detach line outside the /* route block");
      continue;
    }
    if (!/^\s/.test(raw)) {
      if (trimmed === "/*") {
        routeCount += 1;
        current = "root";
        continue;
      }
      if (trimmed === "/*.js") {
        jsRouteCount += 1;
        current = "js";
        continue;
      }
      assert.equal(trimmed, "/*", "_headers may only declare the /* route block and the exact /*.js Content-Type rule");
      continue;
    }
    assert.equal(current === "root" || current === "js", true, "_headers has a header outside the allowed route blocks");
    const match = trimmed.match(/^([^:]+):\s*(.+)$/);
    assert.equal(Boolean(match), true, "unparsed _headers line: " + trimmed);
    const name = match[1].trim();
    const key = name.toLowerCase();
    const value = match[2].trim();
    if (current === "root") {
      assert.equal(seen.has(key), false, "duplicate header name: " + name);
      seen.add(key);
      headers[name] = value;
      continue;
    }
    assert.equal(key, "content-type", "the /*.js rule may only set Content-Type");
    assert.equal(jsSeen.has(key), false, "duplicate header name: " + name);
    jsSeen.add(key);
    jsHeaders[name] = value;
  }

  assert.equal(routeCount, 1, "_headers must contain exactly one /* route block");
  assert.equal(jsRouteCount, 1, "_headers must contain exactly one /*.js Content-Type rule");
  headers.__js = jsHeaders;
  return headers;
}

function parseCsp(csp) {
  return csp
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const bits = part.split(/\s+/);
      return { name: bits[0], values: bits.slice(1) };
    });
}

function checkoutStepBlock(workflow) {
  const lines = workflow.split(/\r?\n/);
  let start = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (/^[ \t]*-?[ \t]*uses:[ \t]*actions\/checkout@[0-9a-f]{40}\b/.test(lines[i])) {
      start = i;
      break;
    }
  }
  assert.equal(start >= 0, true, "checkout step is missing");
  const block = [lines[start]];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^[ \t]*-[ \t]+/.test(lines[i])) {
      break;
    }
    block.push(lines[i]);
  }
  return block.join("\n");
}

function secretPatterns() {
  const begin = "BE" + "GIN";
  const priv = "PRI" + "VATE";
  const key = "K" + "EY";
  return [
    new RegExp(begin + " [A-Z0-9 ]*" + priv + " " + key),
    new RegExp("gh" + "p_[A-Za-z0-9]{20,}"),
    new RegExp("github" + "_pat_[A-Za-z0-9_]{20,}"),
    new RegExp("AK" + "IA[0-9A-Z]{16}"),
    new RegExp("xo" + "x[baprs]-[A-Za-z0-9-]{10,}"),
    new RegExp("sk" + "_live_[A-Za-z0-9]+"),
    new RegExp("(?:api[_-]?key|secret[_-]?key|access[_-]?token)\\s*[:=]\\s*['\"][^'\"]+['\"]", "i"),
  ];
}

function localPathNeedles() {
  return ["C:" + "\\", "/" + "Users" + "/", "/" + "home" + "/", "/" + "cursor" + "/"];
}

describe("Wash N' Go security hardening", () => {
  it("parses _headers as one route block with unique required headers", () => {
    const rawHeaders = read(path.join(SITE, "_headers"));
    assert.match(rawHeaders, /^\s*! Access-Control-Allow-Origin\s*$/m);
    assert.equal(/Access-Control-Allow-Origin\s*:/i.test(rawHeaders), false, "Access-Control-Allow-Origin must not be set");
    const headers = parseHeadersFile(rawHeaders);
    assert.equal(Object.prototype.hasOwnProperty.call(headers, "Access-Control-Allow-Origin"), false);
    for (const [name, value] of Object.entries(REQUIRED_HEADERS)) {
      assert.equal(headers[name], value, "missing or incorrect header: " + name);
    }

    const csp = headers["Content-Security-Policy"];
    assert.equal(typeof csp, "string");
    const directives = parseCsp(csp);
    assert.equal(directives.length > 0, true);

    for (const directive of directives) {
      for (const token of directive.values) {
        assert.equal(token === "*", false, "CSP wildcard in " + directive.name);
        assert.equal(token.includes("*"), false, "CSP wildcard token in " + directive.name + ": " + token);
        assert.equal(/unsafe-inline/i.test(token), false, "unsafe-inline in CSP");
        assert.equal(/unsafe-eval/i.test(token), false, "unsafe-eval in CSP");
        assert.equal(/data:/i.test(token), false, "data: token in CSP");
      }
    }

    assert.equal(/unsafe-inline|unsafe-eval|data:/i.test(csp), false);
    assert.equal(headers["Strict-Transport-Security"].includes("preload"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(headers, "Content-Type"), false, "the /* block must not set Content-Type");
  });

  it("sets a single JavaScript Content-Type without joining or duplicating it", () => {
    const rawHeaders = read(path.join(SITE, "_headers"));
    const headers = parseHeadersFile(rawHeaders);
    const jsHeaders = headers.__js;
    assert.equal(jsHeaders["Content-Type"], "text/javascript; charset=utf-8");
    assert.equal(Object.keys(jsHeaders).length, 1);
    assert.equal(jsHeaders["Content-Type"].includes(","), false, "Content-Type must not be comma-joined");
    assert.equal((rawHeaders.match(/^[ \t]*Content-Type:/gim) || []).length, 1);
    assert.match(rawHeaders, /^\/\*\.js\n  Content-Type: text\/javascript; charset=utf-8\n?$/m);
    const scripts = jsFiles();
    assert.equal(scripts.length > 0, true, "site must ship at least one .js file");
    for (const file of scripts) {
      const rel = "/" + path.relative(SITE, file).split(path.sep).join("/");
      assert.equal(rel.endsWith(".js"), true, rel);
    }
  });

  it("keeps HTML and SVG free of inline script, style, handlers, and dangerous embeds", () => {
    for (const file of [...htmlFiles(), ...svgFiles()]) {
      const markup = read(file);
      const scripts = markup.match(/<script\b[^>]*>/gi) || [];
      if (file.endsWith(".svg")) {
        assert.equal(scripts.length, 0, file + " has a script tag");
      } else {
        for (const tag of scripts) {
          assert.match(tag, /\ssrc\s*=/i, file + " has an inline script tag");
        }
      }
      assert.equal(/<style[\s>]/i.test(markup), false, file + " has a style block");
      assert.equal(/\sstyle\s*=\s*["']/i.test(markup), false, file + " has a style attribute");
      assert.equal(/\son[a-z]+\s*=/i.test(markup), false, file + " has an inline event handler");
      assert.equal(/<iframe\b[^>]*\bsrcdoc\b/i.test(markup), false, file + " has an iframe srcdoc");
      assert.equal(/\bformaction\s*=/i.test(markup), false, file + " has a formaction attribute");
    }
  });

  it("rejects protocol-relative CSS imports", () => {
    for (const file of cssFiles()) {
      const css = read(file);
      assert.equal(/@import\b[^;]*\/\//i.test(css), false, file + " has a protocol-relative CSS import");
    }
  });

  it("keeps site JavaScript free of DOM XSS and exfil sinks", () => {
    const sinks = [
      "innerHTML",
      "outerHTML",
      "insertAdjacentHTML",
      "document.write",
      "eval(",
      "new Function",
      "javascript:",
      "navigator.sendBeacon",
    ];
    for (const file of jsFiles()) {
      const js = read(file);
      for (const sink of sinks) {
        assert.equal(js.includes(sink), false, path.relative(ROOT, file) + " contains " + sink);
      }
      assert.equal(/\.setAttribute\s*\(\s*['"]on/i.test(js), false, file + " sets an on* event attribute");
      assert.equal(/\bsetTimeout\s*\(\s*['"`]/.test(js), false, file + " passes a string to setTimeout");
      assert.equal(/\bsetInterval\s*\(\s*['"`]/.test(js), false, file + " passes a string to setInterval");
      assert.equal(/\bnew\s+Image\b/.test(js), false, file + " constructs Image");
      assert.equal(/\.src\s*=\s*['"`](?:https?:)?\/\//i.test(js), false, file + " assigns an external src");
    }
  });

  it("pins CI actions and keeps permissions read-only", () => {
    const workflowPath = path.join(ROOT, ".github/workflows/ci.yml");
    assert.equal(fs.existsSync(workflowPath), true, "ci.yml is missing");
    const workflow = read(workflowPath);

    assert.equal(/pull_request_target/.test(workflow), false, "workflow must not use pull_request_target");
    assert.equal(/write-all/.test(workflow), false, "workflow must not grant write-all");
    assert.match(workflow, /^permissions:\n  contents: read\n/m);

    const permissionBlocks = [...workflow.matchAll(/^[ \t]*permissions:[ \t]*(.*)$/gm)];
    assert.equal(permissionBlocks.length, 1, "permissions must appear only once at the top level");
    const inline = permissionBlocks[0][1].trim();
    if (inline) {
      assert.equal(inline, "{ contents: read }", "top-level permissions must be strictly contents: read");
    } else {
      assert.match(workflow, /^permissions:\n  contents: read(?:\n|$)/m);
      assert.equal(/^[ \t]+(?!contents: read)[A-Za-z0-9_-]+:/m.test(workflow.split(/^permissions:\n/m)[1].split(/^jobs:/m)[0]), false);
    }

    const jobPermission = workflow.match(/^jobs:[\s\S]*^[ \t]+permissions:/m);
    assert.equal(jobPermission, null, "job-level permissions are not allowed");

    const uses = [...workflow.matchAll(/^[ \t]*-?[ \t]*uses:[ \t]*(\S+)/gm)].map((match) => match[1]);
    assert.equal(uses.length >= 2, true, "expected checkout and setup-node");
    for (const action of uses) {
      assert.match(
        action,
        /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[0-9a-f]{40}$/,
        "action is not pinned to a full commit SHA: " + action
      );
    }
    assert.equal(uses.some((action) => action.startsWith("actions/checkout@")), true);
    assert.equal(uses.some((action) => action.startsWith("actions/setup-node@")), true);
    assert.match(workflow, /npm test/);

    const checkout = checkoutStepBlock(workflow);
    assert.match(checkout, /persist-credentials:\s*false/);
    assert.match(checkout, /fetch-depth:\s*0/);
  });

  it("ships SECURITY.md and a current RFC 9116 security.txt", () => {
    const securityMd = path.join(ROOT, "SECURITY.md");
    const securityTxt = path.join(SITE, ".well-known/security.txt");
    assert.equal(fs.existsSync(securityMd), true);
    assert.equal(fs.existsSync(securityTxt), true);
    const txt = read(securityTxt);
    assert.match(txt, /^Contact:\s*mailto:founder@mitchellmanelius\.studio\s*$/m);
    assert.match(txt, /^Preferred-Languages:\s*en\s*$/m);

    const expiresMatch = txt.match(/^Expires:\s*(\S+)\s*$/m);
    assert.equal(Boolean(expiresMatch), true, "security.txt is missing Expires");
    const expires = Date.parse(expiresMatch[1]);
    assert.equal(Number.isNaN(expires), false, "Expires is not a valid ISO-8601 date");
    const now = Date.now();
    const oneYear = 365 * 24 * 60 * 60 * 1000;
    assert.equal(expires > now, true, "Expires must be in the future");
    assert.equal(expires < now + oneYear, true, "Expires must be less than 1 year from now");
  });

  it("parses form controls and requires the disabled attribute", () => {
    for (const file of htmlFiles()) {
      const html = read(file);
      const forms = html.match(/<form\b[\s\S]*?<\/form>/gi) || [];
      for (const form of forms) {
        assert.equal(/\saction\s*=/.test(form), false, file + " form has an action");
        const controls = findTags(form, ["input", "select", "textarea", "button"]);
        assert.equal(controls.length > 0, true, file + " form has no controls");
        for (const control of controls) {
          assert.equal(isDisabled(control.attrs), true, file + " has an enabled form control: " + control.raw);
        }
      }

      for (const control of findTags(html, ["input", "select", "textarea"])) {
        assert.equal(isDisabled(control.attrs), true, file + " has an enabled field: " + control.raw);
      }
      for (const control of findTags(html, ["button"])) {
        if ((control.attrs.type || "submit").toLowerCase() === "submit") {
          assert.equal(isDisabled(control.attrs), true, file + " has an enabled submit button: " + control.raw);
        }
      }
    }
  });

  it("keeps noindex, robots.txt, and studio link hardening intact", () => {
    for (const file of htmlFiles()) {
      const html = read(file);
      assert.match(html, /<meta\s+name=["']robots["']\s+content=["']noindex,\s*nofollow["']/i);
      const studioLinks = html.match(/<a\b[^>]*href=["']https:\/\/mitchellmanelius\.studio\/portfolio\/mock-businesses\/["'][^>]*>/gi) || [];
      assert.equal(studioLinks.length > 0, true, file + " is missing the studio return link");
      for (const link of studioLinks) {
        assert.match(link, /rel=["']noopener noreferrer["']/, file + " studio link is missing rel=noopener noreferrer");
      }
    }
    const robots = read(path.join(SITE, "robots.txt"));
    assert.match(robots, /User-agent:\s*\*/);
    assert.match(robots, /Disallow:\s*\//);
  });

  it("has zero data URIs in HTML and CSS, and zero runtime dependencies", () => {
    for (const file of walk(SITE).filter((item) => /\.(html|css)$/i.test(item))) {
      assert.equal(/data:/i.test(read(file)), false, path.relative(ROOT, file) + " contains a data: URI");
    }
    const pkg = JSON.parse(read(path.join(ROOT, "package.json")));
    assert.equal(pkg.dependencies, undefined);
    assert.deepEqual(pkg.devDependencies, { wrangler: "4.177.0" });
    assert.equal(pkg.optionalDependencies, undefined);
  });

  it("scans every tracked file for secrets, personal emails, and local paths", () => {
    const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
    const secrets = secretPatterns();
    const paths = localPathNeedles();

    for (const file of trackedFiles()) {
      const relative = path.relative(ROOT, file);
      let text = "";
      try {
        text = read(file);
      } catch (error) {
        assert.fail("unable to read tracked file " + relative + ": " + error.message);
      }

      assert.equal(text.includes("\u2014"), false, relative + " contains an em dash");

      for (const needle of paths) {
        assert.equal(text.includes(needle), false, relative + " contains a local filesystem path");
      }
      for (const pattern of secrets) {
        assert.equal(pattern.test(text), false, relative + " contains a secret-like pattern");
        pattern.lastIndex = 0;
      }

      const emails = text.match(emailPattern) || [];
      for (const email of emails) {
        assert.equal(
          email.toLowerCase() === SECURITY_CONTACT,
          true,
          relative + " contains a personal email: " + email
        );
      }
    }
  });
});
