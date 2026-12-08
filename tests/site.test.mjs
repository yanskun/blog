import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "..", "public");
const GA_ID = "G-9Y288YBFZ1";

test("required static files exist in public/", async () => {
  for (const file of [
    "index.html",
    "about/index.html",
    "404.html",
    "style.css",
    "graphic.css",
    "graphic.js",
    "sitemap.xml",
    "favicon.ico",
    "_redirects",
  ]) {
    await assert.doesNotReject(fs.access(path.join(publicDir, file)));
  }
});

test("index.html contains profile, links, career, local assets, and analytics", async () => {
  const html = await fs.readFile(path.join(publicDir, "index.html"), "utf8");

  assert.match(html, /<h1>yanskun<\/h1>/);
  assert.match(html, /href="\/about\/"/);
  assert.match(html, /data-mode-toggle/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /https:\/\/github\.com\/yanskun/);
  assert.match(html, /https:\/\/x\.com\/yanskun/);
  assert.match(html, /https:\/\/zenn\.dev\/yanskun/);
  assert.match(html, /https:\/\/qiita\.com\/yanskun/);
  assert.match(html, /株式会社Finswer/);
  assert.match(html, /WED株式会社/);
  assert.match(html, /シアトルコンサルティング株式会社/);
  assert.match(html, /href="\.\/style\.css"/);
  assert.match(html, /href="\.\/graphic\.css"/);
  assert.match(html, /src="\.\/graphic\.js"/);
  assert.match(html, /href="\.\/favicon\.ico"/);
  assert.match(html, new RegExp(GA_ID));
});

test("about/index.html contains profile sections, canonical URL, navigation, and analytics", async () => {
  const html = await fs.readFile(
    path.join(publicDir, "about", "index.html"),
    "utf8"
  );

  assert.match(html, /<h1>About<\/h1>/);
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/yanskun\.com\/about\/">/
  );
  assert.match(html, /How I Work/);
  assert.match(html, /Likes/);
  assert.match(html, /Tech &amp; Workflow/);
  assert.match(html, /Experience/);
  assert.match(html, /href="\/"/);
  assert.match(html, /data-mode-toggle/);
  assert.match(html, /href="\/style\.css"/);
  assert.match(html, /href="\/graphic\.css"/);
  assert.match(html, /src="\/graphic\.js"/);
  assert.match(html, new RegExp(GA_ID));
});

test("404.html links back to top and includes analytics", async () => {
  const html = await fs.readFile(path.join(publicDir, "404.html"), "utf8");
  assert.match(html, /href="\/"/);
  assert.match(html, /data-mode-toggle/);
  assert.match(html, /href="\/graphic\.css"/);
  assert.match(html, /src="\/graphic\.js"/);
  assert.match(html, new RegExp(GA_ID));
});

test("sitemap.xml and _redirects define canonical and legacy routes", async () => {
  const sitemap = await fs.readFile(path.join(publicDir, "sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/yanskun\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/yanskun\.com\/about\/<\/loc>/);

  const redirects = await fs.readFile(path.join(publicDir, "_redirects"), "utf8");
  assert.match(redirects, /\/blog\/\*\s+\/\s+301/);
});

test("netlify.toml publishes public/ with an explicit build command override", async () => {
  const netlifyToml = await fs.readFile(
    path.resolve(publicDir, "..", "netlify.toml"),
    "utf8"
  );
  assert.match(netlifyToml, /^command\s*=\s*"[^"]+"/m);
  assert.match(netlifyToml, /^publish\s*=\s*"public"/m);
});
