#!/usr/bin/env node
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG = join(ROOT, "assets/coloring/catalog.json");
const OUT = join(ROOT, "assets/coloring/openclipart");
const USER_AGENT = "Ya-Zaryadka-AI-Coloring-Library/1.0 (+https://xn----8sbapnu4bzhe.xn--p1ai)";
const CONCURRENCY = 4;
const MAX_ATTEMPTS = 5;

function safeSvg(input) {
  let svg = String(input || "").replace(/^\uFEFF/, "").trim();
  if (!/<svg\b/i.test(svg) || !/<\/svg\s*>/i.test(svg)) throw new Error("Downloaded content is not a complete SVG document");
  svg = svg
    .replace(/<\?xml-stylesheet[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+(?:href|xlink:href)\s*=\s*(["'])\s*(?:https?:|\/\/|data:|javascript:)[\s\S]*?\1/gi, "")
    .replace(/@import\s+[^;]+;/gi, "")
    .replace(/url\(\s*["']?(?:https?:|\/\/|data:)[^)]*\)/gi, "none");
  if (!/xmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg + "\n";
}

async function download(item) {
  const target = join(OUT, item.id + ".svg");
  try {
    const existing = await readFile(target, "utf8");
    if (/<svg\b/i.test(existing) && /<\/svg\s*>/i.test(existing)) return {id:item.id,status:"cached"};
  } catch {}
  let lastError;
  for (let attempt=1; attempt<=MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(item.downloadUrl, {
        headers: { "user-agent": USER_AGENT, "accept": "image/svg+xml,text/xml;q=0.9,*/*;q=0.5" },
        signal: AbortSignal.timeout(30000),
        redirect: "follow"
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const type = (response.headers.get("content-type") || "").toLowerCase();
      const raw = await response.text();
      if (type.includes("text/html") || /<html\b/i.test(raw.slice(0,500))) throw new Error("Server returned HTML, not SVG");
      const svg = safeSvg(raw);
      await writeFile(target, svg, "utf8");
      const info = await stat(target);
      if (info.size < 100) throw new Error("SVG is unexpectedly small");
      return {id:item.id,status:"downloaded",bytes:info.size};
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, 600 * attempt * attempt));
    }
  }
  throw new Error("Openclipart item " + item.id + " failed: " + (lastError?.message || lastError));
}

const catalog = JSON.parse(await readFile(CATALOG, "utf8"));
if (!Array.isArray(catalog.items) || catalog.items.length < 100) throw new Error("Coloring catalog must contain at least 100 items");
const ids = catalog.items.map(x => String(x.id));
if (new Set(ids).size !== ids.length) throw new Error("Coloring catalog contains duplicate IDs");
await mkdir(OUT, {recursive:true});
let cursor=0, downloaded=0, cached=0, failures=[];
async function worker() {
  while (true) {
    const index=cursor++;
    if (index>=catalog.items.length) return;
    try {
      const result=await download(catalog.items[index]);
      if (result.status==="downloaded") downloaded++;
      else cached++;
      console.log("[coloring] "+result.id+" "+result.status);
    } catch(error) {
      failures.push(error.message);
      console.error("[coloring] "+error.message);
    }
  }
}
await Promise.all(Array.from({length:CONCURRENCY},worker));
if (failures.length) throw new Error(failures.length+" coloring assets failed; first: "+failures[0]);
console.log("Coloring assets: PASS — "+catalog.items.length+" SVG files ready ("+downloaded+" downloaded, "+cached+" cached).");
