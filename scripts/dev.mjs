import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "./build.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "dist");
const port = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
};

async function rebuild() {
  const start = performance.now();
  const { posts } = await buildSite({ rootDir, outDir });
  const elapsed = (performance.now() - start).toFixed(1);
  console.log(`[build] ${posts.length} posts (${elapsed}ms)`);
}

await rebuild();

let timer = null;
for (const dir of ["content", "src", "public"]) {
  const target = path.join(rootDir, dir);
  if (!fs.existsSync(target)) continue;
  fs.watch(target, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      rebuild().catch((err) => console.error("[build error]", err));
    }, 80);
  });
}

async function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const safePath = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const candidate = path.join(outDir, safePath);

  try {
    const stat = await fsp.stat(candidate);
    if (stat.isDirectory()) {
      return path.join(candidate, "index.html");
    }
    return candidate;
  } catch {
    const indexCandidate = path.join(candidate, "index.html");
    try {
      await fsp.access(indexCandidate);
      return indexCandidate;
    } catch {
      return null;
    }
  }
}

const server = http.createServer(async (req, res) => {
  const filePath = await resolveFile(req.url || "/");
  if (!filePath) {
    const notFound = await fsp.readFile(path.join(outDir, "404.html"));
    res.writeHead(404, { "content-type": MIME_TYPES[".html"] });
    res.end(notFound);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const content = await fsp.readFile(filePath);
  res.writeHead(200, {
    "content-type": MIME_TYPES[ext] || "application/octet-stream",
  });
  res.end(content);
});

server.listen(port, () => {
  console.log(`Preview server running at http://localhost:${port}`);
});
