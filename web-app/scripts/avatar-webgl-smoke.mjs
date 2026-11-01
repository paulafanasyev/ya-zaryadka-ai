import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const browserRoot = process.env.PLAYWRIGHT_ROOT;
if (!browserRoot) throw new Error("PLAYWRIGHT_ROOT is required");
const { chromium } = await import(pathToFileURL(path.join(browserRoot, "index.mjs")).href);

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".onnx": "application/octet-stream"
};

const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    if (pathname.startsWith("/api/champion-video")) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Video preview intentionally disabled in WebGL smoke");
      return;
    }
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const file = path.resolve(root, relative);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      res.writeHead(404).end("Not found");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": mime[path.extname(file).toLowerCase()] || "application/octet-stream",
      "content-length": body.length,
      "cache-control": "no-store"
    });
    res.end(body);
  } catch (error) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
});

await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});

let browser;
try {
  const address = server.address();
  const origin = "http://127.0.0.1:" + address.port;
  browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-gpu-sandbox"
    ]
  });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block"
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto(origin + "/", { waitUntil: "networkidle" });

  await page.locator('button[data-act="ob-next"]').click();
  await page.locator("#obName").fill("Avatar CI");
  await page.locator('button[data-act="ob-age"][data-arg="12"]').click();
  await page.locator('button[data-act="ob-skin"][data-arg="green"]').click();
  await page.locator('button[data-act="ob-name"]').click();

  for (const digit of ["1", "2", "3", "4"]) {
    await page.locator('button[data-act="pin"][data-arg="' + digit + '"]').click();
  }
  for (const digit of ["1", "2", "3", "4"]) {
    await page.locator('button[data-act="pin"][data-arg="' + digit + '"]').click();
  }

  await page.locator("#obConsent").check();
  await page.locator('button[data-act="ob-consent"]').click();
  await page.locator('#tabs button[data-arg="workout"]').click();
  await page.locator('button[data-act="champion-open"]').click();

  const canvas = page.locator("#championAvatarPreview");
  const portraitCanvas = page.locator("#championAvatarPortraitPreview");
  await canvas.waitFor({ state: "visible" });
  await portraitCanvas.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const el = document.querySelector("#championAvatarPreview");
    const portrait = document.querySelector("#championAvatarPortraitPreview");
    return !!el && el.dataset.avatarReady === "true" &&
      !!portrait && portrait.dataset.avatarReady === "true";
  }, { timeout: 20000 });

  const result = await page.evaluate(() => {
    const canvas = document.querySelector("#championAvatarPreview");
    const status = document.querySelector("#championAvatarPreviewStatus");
    const portrait = document.querySelector("#championAvatarPortraitPreview");
    const portraitStatus = document.querySelector("#championAvatarPortraitPreviewStatus");
    const gl = canvas && (canvas.getContext("webgl2") || canvas.getContext("webgl"));
    return {
      profile: window.YZChampionAvatar && window.YZChampionAvatar.profile,
      avatarReady: !!canvas && canvas.dataset.avatarReady === "true",
      portraitReady: !!portrait && portrait.dataset.avatarReady === "true",
      portraitWidth: portrait && portrait.width,
      portraitHeight: portrait && portrait.height,
      portraitCssWidth: portrait && Math.round(portrait.getBoundingClientRect().width),
      portraitCssHeight: portrait && Math.round(portrait.getBoundingClientRect().height),
      portraitStatus: portraitStatus && portraitStatus.textContent,
      canvasWidth: canvas && canvas.width,
      canvasHeight: canvas && canvas.height,
      cssWidth: canvas && Math.round(canvas.getBoundingClientRect().width),
      cssHeight: canvas && Math.round(canvas.getBoundingClientRect().height),
      webglVersion: gl && gl.getParameter(gl.VERSION),
      glVendor: gl && gl.getParameter(gl.VENDOR),
      glRenderer: gl && gl.getParameter(gl.RENDERER),
      status: status && status.textContent
    };
  });

  if (!result.avatarReady || !result.portraitReady) throw new Error("Full-body or portrait avatar did not render its first WebGL frame");
  if (result.profile !== "gurny-photo-reference-v7") throw new Error("Unexpected avatar profile: " + result.profile);
  if (!result.webglVersion) throw new Error("No WebGL context after first avatar frame");
  if (result.canvasWidth < 120 || result.canvasHeight < 180 || result.portraitWidth < 120 || result.portraitHeight < 180) throw new Error("Full-body or portrait canvas dimensions are unexpectedly small");
  if (pageErrors.length) throw new Error("Browser JavaScript errors: " + pageErrors.join(" | "));

  const screenshot = path.join(process.env.RUNNER_TEMP || "/tmp", "gurny-avatar-webgl.png");
  const portraitScreenshot = path.join(process.env.RUNNER_TEMP || "/tmp", "gurny-avatar-portrait-webgl.png");
  await canvas.screenshot({ path: screenshot });
  await portraitCanvas.screenshot({ path: portraitScreenshot });
  console.log(JSON.stringify({ result, pageErrors, screenshot, portraitScreenshot, browser: "Chromium + SwiftShader", acceptance: "PASS" }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
