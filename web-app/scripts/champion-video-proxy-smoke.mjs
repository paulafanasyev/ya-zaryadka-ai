#!/usr/bin/env node
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { EventEmitter } from "node:events";
import { Writable } from "node:stream";

const require = createRequire(import.meta.url);
const championVideoHandler = require("../../api/champion-video.js");
const upstreamCalls = [];
const expectedFileUrl = "https://downloader.disk.yandex.ru/disk/mock-IMG_9844";

globalThis.fetch = async (input, options = {}) => {
  const url = new URL(String(input));
  if (url.hostname === "cloud-api.yandex.net") {
    assert.equal(url.searchParams.get("public_key"), "https://disk.yandex.ru/d/aMRqnRdfC2boVA");
    assert.equal(url.searchParams.get("path"), "/IMG_9844.MOV");
    return new Response(JSON.stringify({
      name: "IMG_9844.MOV",
      type: "file",
      mime_type: "video/mp4",
      file: expectedFileUrl
    }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  }
  if (url.href === expectedFileUrl) {
    const method = options.method || "GET";
    const range = options.headers && options.headers.Range;
    upstreamCalls.push({ method, range: range || null });
    const headers = {
      "content-type": "video/mp4",
      "accept-ranges": "bytes",
      "content-length": method === "HEAD" ? "162976182" : "1024",
      etag: "mock-etag"
    };
    if (range) headers["content-range"] = "bytes 0-1023/162976182";
    if (method === "HEAD") return new Response(null, { status: 200, headers });
    const bytes = new Uint8Array(1024);
    bytes.set([0, 0, 0, 28, 102, 116, 121, 112]);
    return new Response(new ReadableStream({
      start(controller) { controller.enqueue(bytes); controller.close(); }
    }), { status: range ? 206 : 200, headers });
  }
  throw new Error("Unexpected upstream URL: " + url.href);
};

class TestResponse extends Writable {
  constructor() {
    super();
    this.headers = {};
    this.chunks = [];
    this.statusCode = 0;
  }
  _write(chunk, _encoding, callback) {
    this.chunks.push(Buffer.from(chunk));
    callback();
  }
  setHeader(name, value) {
    this.headers[String(name).toLowerCase()] = String(value);
  }
  get body() {
    return Buffer.concat(this.chunks);
  }
}

async function call(method, filename, range) {
  const req = new EventEmitter();
  req.method = method;
  req.url = "/api/champion-video?file=" + encodeURIComponent(filename);
  req.query = { file: filename };
  req.headers = {};
  if (range) req.headers.range = range;
  const res = new TestResponse();
  await championVideoHandler(req, res);
  return res;
}

const ranged = await call("GET", "IMG_9844.MOV", "bytes=0-1023");
assert.equal(ranged.statusCode, 206);
assert.equal(ranged.headers["content-type"], "video/mp4");
assert.equal(ranged.headers["accept-ranges"], "bytes");
assert.equal(ranged.headers["content-range"], "bytes 0-1023/162976182");
assert.equal(ranged.body.length, 1024);

const head = await call("HEAD", "IMG_9844.MOV");
assert.equal(head.statusCode, 200);
assert.equal(head.headers["content-length"], "162976182");
assert.equal(head.body.length, 0);

const denied = await call("GET", "not-allowed.mp4");
assert.equal(denied.statusCode, 404);

const unsupported = await call("POST", "IMG_9844.MOV");
assert.equal(unsupported.statusCode, 405);
assert.equal(unsupported.headers.allow, "GET, HEAD");

assert.deepEqual(upstreamCalls, [
  { method: "GET", range: "bytes=0-1023" },
  { method: "HEAD", range: null }
]);

console.log("Champion video proxy smoke: PASS (Range 206, HEAD, allowlist 404, method 405)");
