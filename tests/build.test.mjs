import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  SITE,
  buildSite,
  normalizeDate,
  parseFrontmatter,
  renderMarkdown,
} from "../scripts/build.mjs";

test("parseFrontmatter extracts scalar, list, and boolean fields with body", () => {
  const input = `---
title: Sample Post
date: 2023-01-6
draft: false
tags:
  - Neovim
  - LSP
---
Hello world`;

  const { data, content } = parseFrontmatter(input);
  assert.equal(data.title, "Sample Post");
  assert.equal(data.date, "2023-01-6");
  assert.equal(data.draft, false);
  assert.deepEqual(data.tags, ["Neovim", "LSP"]);
  assert.equal(content, "Hello world");
});

test("normalizeDate zero-pads single-digit month and day", () => {
  const { iso, timestamp } = normalizeDate("2023-1-6");
  assert.equal(iso, "2023-01-06");
  assert.equal(timestamp, Date.UTC(2023, 0, 6));
});

test("renderMarkdown supports GFM tables, autolinks, heading ids, and filename code blocks", () => {
  const md = `## 見出し

https://example.com

\`\`\`vue{1,2}[./components/Sample.vue]
<template><div /></template>
\`\`\`

name|value
---|---
a|1
`;

  const html = renderMarkdown(md);
  assert.match(html, /<h2 id="見出し">見出し<\/h2>/);
  assert.match(html, /<a href="https:\/\/example\.com">https:\/\/example\.com<\/a>/);
  assert.match(
    html,
    /<figcaption class="code-filename">\.\/components\/Sample\.vue<\/figcaption>/
  );
  assert.match(html, /<code class="language-vue">&lt;template&gt;/);
  assert.match(html, /<table>[\s\S]*<th>name<\/th>[\s\S]*<td>1<\/td>[\s\S]*<\/table>/);
});

test("buildSite generates index, posts sorted by date desc, sitemap, and static assets", async (t) => {
  const tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), "yanskun-blog-test-"));
  t.after(async () => {
    await fs.rm(tmpOut, { recursive: true, force: true });
  });

  const { posts } = await buildSite({ outDir: tmpOut });
  assert.ok(posts.length >= 7);
  assert.ok(!posts.some((p) => p.slug.startsWith(".")));

  for (let i = 1; i < posts.length; i++) {
    assert.ok(posts[i - 1].timestamp >= posts[i].timestamp);
  }

  const indexHtml = await fs.readFile(path.join(tmpOut, "index.html"), "utf8");
  assert.match(indexHtml, /<h1>yanskun<\/h1>/);
  assert.match(indexHtml, /https:\/\/github\.com\/yanskun/);
  assert.match(indexHtml, /https:\/\/x\.com\/yanskun/);
  assert.match(indexHtml, /https:\/\/yanskun\.github\.io\/resume\//);
  assert.match(indexHtml, /https:\/\/zenn\.dev\/yanskun/);
  assert.match(indexHtml, /https:\/\/qiita\.com\/yanskun/);
  assert.match(indexHtml, new RegExp(SITE.gaId));

  for (const item of SITE.career) {
    assert.match(indexHtml, new RegExp(item.company));
    assert.match(indexHtml, new RegExp(item.period));
  }

  for (const post of posts) {
    assert.match(indexHtml, new RegExp(`/blog/${post.slug}/`));
    const postHtml = await fs.readFile(
      path.join(tmpOut, "blog", post.slug, "index.html"),
      "utf8"
    );
    assert.match(postHtml, /<meta name="description" content="[^"]+">/);
    assert.match(postHtml, new RegExp(SITE.gaId));
  }

  const sitemapXml = await fs.readFile(path.join(tmpOut, "sitemap.xml"), "utf8");
  assert.match(sitemapXml, /<loc>https:\/\/yanskun\.com\/<\/loc>/);
  assert.match(sitemapXml, /<loc>https:\/\/yanskun\.com\/blog\/2022-summary\/<\/loc>/);

  for (const requiredFile of ["404.html", "style.css", "favicon.ico", "_redirects"]) {
    await assert.doesNotReject(fs.access(path.join(tmpOut, requiredFile)));
  }
});
