import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getTrustedProjectUrl } from "../src/security.js";

test("only canonical HTTPS repositories in the approved owner allowlist are accepted", () => {
  assert.equal(
    getTrustedProjectUrl("https://github.com/PatilPranav13-coder/Medha"),
    "https://github.com/PatilPranav13-coder/Medha"
  );
  assert.equal(getTrustedProjectUrl("https://github.com/PatilPranav13-coder/not-approved"), null);
});

test("unsafe protocols, origins, credentials, ports, query strings and fragments are rejected", () => {
  const invalid = [
    "javascript:alert(1)",
    "http://github.com/PatilPranav13-coder/Medha",
    "https://evil.example/PatilPranav13-coder/Medha",
    "https://github.com.evil.example/PatilPranav13-coder/Medha",
    "https://user:password@github.com/PatilPranav13-coder/Medha",
    "https://github.com:444/PatilPranav13-coder/Medha",
    "https://github.com/attacker/Medha",
    "https://github.com/PatilPranav13-coder/Medha?redirect=evil",
    "https://github.com/PatilPranav13-coder/Medha#fragment",
    "https://github.com/PatilPranav13-coder/Medha/issues",
    "data:text/html,<script>alert(1)</script>",
    null,
    {},
    "x".repeat(301)
  ];
  for (const input of invalid) assert.equal(getTrustedProjectUrl(input), null, String(input));
});

test("HTML ships a restrictive CSP without inline script or import maps", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /default-src 'self'/);
  assert.match(html, /object-src 'none'/);
  assert.match(html, /frame-src 'none'/);
  assert.doesNotMatch(html, /<script\s+type="importmap"/i);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i);
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/i);
});

test("game source contains no unsafe HTML injection or eval sinks", async () => {
  const game = await readFile(new URL("../src/game.js", import.meta.url), "utf8");
  assert.doesNotMatch(game, /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\.write\s*\(/);
  assert.doesNotMatch(game, /\beval\s*\(|new\s+Function\s*\(/);
  assert.doesNotMatch(game, /\.style\.[A-Za-z_$][\w$]*\s*=/);
});

test("Three.js and GitHub Actions dependencies use fixed versions and immutable action SHAs", async () => {
  const game = await readFile(new URL("../src/game.js", import.meta.url), "utf8");
  const workflow = await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
  assert.match(game, /three@0\.187\.0\/build\/three\.module\.js/);
  assert.match(workflow, /actions\/checkout@[0-9a-f]{40}/);
  assert.match(workflow, /actions\/setup-node@[0-9a-f]{40}/);
});
