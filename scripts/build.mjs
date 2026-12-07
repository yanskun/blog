import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, "..");

export const SITE = {
  url: "https://yanskun.com",
  title: "yanskun",
  author: "Naoya Yasuda",
  role: "Software Engineer",
  description: "Naoya Yasuda (yanskun) のサイト",
  gaId: "G-9Y288YBFZ1",
  links: [
    { label: "GitHub", href: "https://github.com/yanskun" },
    { label: "X", href: "https://x.com/yanskun" },
    { label: "Resume", href: "https://yanskun.github.io/resume/" },
  ],
  externalWriting: [
    { label: "Zenn", href: "https://zenn.dev/yanskun" },
    { label: "Qiita", href: "https://qiita.com/yanskun" },
  ],
  career: [
    {
      company: "株式会社Finswer",
      period: "2024-07 – Present",
      role: "Software Engineer",
    },
    {
      company: "WED株式会社",
      period: "2020-12 – 2024-06",
      role: "Software Engineer → Engineering Manager",
    },
    {
      company: "シアトルコンサルティング株式会社",
      period: "2018-10 – 2020-11",
      role: "Web Engineer",
    },
  ],
};

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function unquote(str) {
  if (
    (str.startsWith('"') && str.endsWith('"')) ||
    (str.startsWith("'") && str.endsWith("'"))
  ) {
    return str.slice(1, -1);
  }
  return str;
}

export function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, content: raw };
  }

  const [, yamlBlock, content] = match;
  const data = {};
  let currentArrayKey = null;

  for (const line of yamlBlock.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;

    const listItem = line.match(/^\s*-\s*(.*)$/);
    if (listItem && currentArrayKey) {
      const val = unquote(listItem[1].trim());
      if (val) data[currentArrayKey].push(val);
      continue;
    }

    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;

    const [, key, rawVal] = kv;
    const trimmed = rawVal.trim();
    if (trimmed === "") {
      data[key] = [];
      currentArrayKey = key;
    } else if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      currentArrayKey = null;
      data[key] = trimmed
        .slice(1, -1)
        .split(",")
        .map((s) => unquote(s.trim()))
        .filter(Boolean);
    } else {
      currentArrayKey = null;
      const unquoted = unquote(trimmed);
      if (unquoted === "true") data[key] = true;
      else if (unquoted === "false") data[key] = false;
      else data[key] = unquoted;
    }
  }

  return { data, content };
}

export function normalizeDate(rawDate) {
  const match = String(rawDate ?? "").match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/
  );
  if (!match) {
    throw new Error(`Invalid date format: "${rawDate}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const timestamp = Date.UTC(year, month - 1, day);
  return { iso, timestamp };
}

function extractDescription(markdown, maxLength = 120) {
  const plain = markdown
    .replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/^[#>\-*+\s]+/gm, "")
    .replace(/[*_~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength).trim()}…`;
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, "").trim();
}

function createHeadingSlug(text, seen) {
  const base =
    text
      .toLowerCase()
      .replace(/[\s/\\?%*:|"<>.,()[\]{}!@#$^&+=~`';]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section";

  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

export function renderMarkdown(markdown) {
  const seenHeadings = new Map();
  const instance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const id = createHeadingSlug(stripTags(inner), seenHeadings);
        return `<h${depth} id="${escapeHtml(id)}">${inner}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const info = (lang ?? "").trim();
        const match = info.match(
          /^([a-zA-Z0-9_+-]+)?(?:\{[^}]*\})?(?:\[([^\]]+)\])?/
        );
        const language = match?.[1] ?? "";
        const filename = match?.[2] ?? "";
        const classAttr = language
          ? ` class="language-${escapeHtml(language)}"`
          : "";
        const pre = `<pre><code${classAttr}>${escapeHtml(text)}</code></pre>`;

        if (filename) {
          return `<figure class="code-block"><figcaption class="code-filename">${escapeHtml(filename)}</figcaption>${pre}</figure>\n`;
        }
        return `${pre}\n`;
      },
    },
  });

  return instance.parse(markdown);
}

function renderAnalytics(gaId) {
  if (!gaId) return "";
  const id = escapeHtml(gaId);
  return `  <script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${id}');
  </script>`;
}

function renderLayout({ title, description, canonicalPath, ogType, body }) {
  const pageTitle =
    title === SITE.title ? SITE.title : `${title} - ${SITE.title}`;
  const canonicalUrl = `${SITE.url}${canonicalPath}`;
  const analytics = renderAnalytics(SITE.gaId);

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <link rel="icon" href="/favicon.ico">
  <link rel="stylesheet" href="/style.css">
  <meta property="og:site_name" content="${escapeHtml(SITE.title)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
${analytics}
</head>
<body>
  <main class="container">
${body}
  </main>
</body>
</html>
`;
}

function renderIndexPage(posts) {
  const navLinks = SITE.links
    .map((l) => `        <a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join("\n");

  const postItems = posts
    .map(
      (p) => `        <li>
          <time datetime="${escapeHtml(p.date)}">${escapeHtml(p.date)}</time>
          <a href="/blog/${encodeURIComponent(p.slug)}/">${escapeHtml(p.title)}</a>
        </li>`
    )
    .join("\n");

  const externalLinks = SITE.externalWriting
    .map((l) => `<a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a>`)
    .join(" / ");

  const careerItems = SITE.career
    .map(
      (item) => `        <li>
          <div class="career-head">
            <span class="career-company">${escapeHtml(item.company)}</span>
            <span class="career-period">${escapeHtml(item.period)}</span>
          </div>
          <p class="career-role">${escapeHtml(item.role)}</p>
        </li>`
    )
    .join("\n");

  const body = `    <header class="site-header">
      <h1>${escapeHtml(SITE.title)}</h1>
      <p class="subtitle">${escapeHtml(SITE.author)} — ${escapeHtml(SITE.role)}</p>
      <nav class="links" aria-label="Links">
${navLinks}
      </nav>
    </header>

    <section class="section" aria-labelledby="career-heading">
      <h2 id="career-heading" class="section-title">Career</h2>
      <ul class="career-list">
${careerItems}
      </ul>
    </section>

    <section class="section" aria-labelledby="posts-heading">
      <h2 id="posts-heading" class="section-title">Posts</h2>
      <ul class="post-list">
${postItems}
      </ul>
      <p class="external-note">${externalLinks} にも書いています。</p>
    </section>`;

  return renderLayout({
    title: SITE.title,
    description: SITE.description,
    canonicalPath: "/",
    ogType: "website",
    body,
  });
}

function renderPostPage(post) {
  const tagsHtml =
    post.tags.length > 0
      ? `\n          <span>${post.tags.map((t) => `#${escapeHtml(t)}`).join(" ")}</span>`
      : "";

  const body = `    <nav class="back-nav">
      <a href="/">← ${escapeHtml(SITE.title)}</a>
    </nav>
    <article class="post">
      <header class="post-header">
        <h1>${escapeHtml(post.title)}</h1>
        <div class="post-meta">
          <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>${tagsHtml}
        </div>
      </header>
      <div class="post-body">
${post.html}
      </div>
    </article>
    <footer class="post-footer">
      <a href="/">← Back to top</a>
    </footer>`;

  return renderLayout({
    title: post.title,
    description: post.description || SITE.description,
    canonicalPath: `/blog/${encodeURIComponent(post.slug)}/`,
    ogType: "article",
    body,
  });
}

function renderNotFoundPage() {
  const body = `    <header class="site-header">
      <h1>404 Not Found</h1>
      <p class="subtitle">お探しのページは見つかりませんでした。</p>
      <p><a href="/">← トップページへ戻る</a></p>
    </header>`;

  return renderLayout({
    title: "404 Not Found",
    description: SITE.description,
    canonicalPath: "/404.html",
    ogType: "website",
    body,
  });
}

function renderSitemap(posts) {
  const urls = [
    `  <url>
    <loc>${SITE.url}/</loc>
  </url>`,
    ...posts.map(
      (p) => `  <url>
    <loc>${SITE.url}/blog/${encodeURIComponent(p.slug)}/</loc>
    <lastmod>${escapeHtml(p.date)}</lastmod>
  </url>`
    ),
  ].join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

async function copyDir(srcDir, destDir) {
  const entries = await fs.readdir(srcDir, { withFileTypes: true });
  await fs.mkdir(destDir, { recursive: true });
  for (const entry of entries) {
    if (entry.name === ".DS_Store") continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

export async function loadPosts(blogDir) {
  const entries = await fs.readdir(blogDir, { withFileTypes: true });
  const posts = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (entry.name.startsWith(".") || !entry.name.endsWith(".md")) continue;

    const slug = entry.name.slice(0, -3);
    const raw = await fs.readFile(path.join(blogDir, entry.name), "utf8");
    const { data, content } = parseFrontmatter(raw);
    if (data.draft === true) continue;

    const title = String(data.title || slug).trim();
    const { iso: date, timestamp } = normalizeDate(data.date);
    const tags = Array.isArray(data.tags) ? data.tags.map(String) : [];
    const description =
      typeof data.description === "string" && data.description.trim()
        ? data.description.trim()
        : extractDescription(content);
    const html = renderMarkdown(content);

    posts.push({
      slug,
      title,
      date,
      timestamp,
      tags,
      description,
      html,
    });
  }

  posts.sort((a, b) => b.timestamp - a.timestamp || a.slug.localeCompare(b.slug));
  return posts;
}

export async function buildSite({
  rootDir = DEFAULT_ROOT,
  outDir = path.join(rootDir, "dist"),
} = {}) {
  const blogDir = path.join(rootDir, "content", "blog");
  const publicDir = path.join(rootDir, "public");
  const stylePath = path.join(rootDir, "src", "style.css");

  const posts = await loadPosts(blogDir);

  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(outDir, { recursive: true });

  await copyDir(publicDir, outDir);
  await fs.copyFile(stylePath, path.join(outDir, "style.css"));

  await fs.writeFile(path.join(outDir, "index.html"), renderIndexPage(posts));
  await fs.writeFile(path.join(outDir, "404.html"), renderNotFoundPage());
  await fs.writeFile(path.join(outDir, "sitemap.xml"), renderSitemap(posts));

  for (const post of posts) {
    const postOutDir = path.join(outDir, "blog", post.slug);
    await fs.mkdir(postOutDir, { recursive: true });
    await fs.writeFile(
      path.join(postOutDir, "index.html"),
      renderPostPage(post)
    );
  }

  return { posts, outDir };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const start = performance.now();
  const { posts, outDir } = await buildSite();
  const elapsed = (performance.now() - start).toFixed(1);
  console.log(
    `Built ${posts.length} posts to ${path.relative(process.cwd(), outDir) || "dist"} in ${elapsed}ms`
  );
}
