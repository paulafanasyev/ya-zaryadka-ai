#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);

(async () => {
  const source = path.resolve("assets/gurnov-2d/gurnov-head-view-switch-review-v1.39.svg");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 840, height: 570 },
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
  });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto(pathToFileURL(source).href, { waitUntil: "load" });

  const initial = await page.evaluate(() => ({
    view: document.documentElement.getAttribute("data-head-view"),
    neckVisible: getComputedStyle(document.getElementById("review-neck")).visibility,
    collarVisible: getComputedStyle(document.getElementById("review-jacket-collar-left")).visibility,
  }));
  assert.equal(initial.view, "front", "Front must be the default selected view");
  assert.equal(initial.neckVisible, "visible", "Neck must remain visible");
  assert.equal(initial.collarVisible, "visible", "Collar must remain visible");

  const results = [];
  for (const view of ["left", "right", "front", "right", "left"]) {
    await page.evaluate(next => document.documentElement.setAttribute("data-head-view", next), view);
    await page.waitForTimeout(240);
    const state = await page.evaluate(() => {
      const groups = ["front", "left", "right"].map(name => {
        const element = document.getElementById("review-" + name + "-head-placement");
        const css = getComputedStyle(element);
        return {
          view: name,
          opacity: Number(css.opacity),
          visibility: css.visibility,
          anchor: {
            x: element.getAttribute("data-chin-x"),
            y: element.getAttribute("data-chin-y"),
          },
        };
      });
      return {
        selected: document.documentElement.getAttribute("data-head-view"),
        groups,
        neckVisibility: getComputedStyle(document.getElementById("review-neck")).visibility,
        collarVisibility: getComputedStyle(document.getElementById("review-jacket-collar-left")).visibility,
      };
    });
    assert.equal(state.selected, view, "Selected view attribute did not update");
    assert.equal(state.neckVisibility, "visible", "Neck unexpectedly disappeared during head switching");
    assert.equal(state.collarVisibility, "visible", "Collar unexpectedly disappeared during head switching");
    const active = state.groups.filter(g => g.visibility === "visible" && g.opacity > 0.99);
    assert.equal(active.length, 1, "Exactly one head view must be fully visible");
    assert.equal(active[0].view, view, "The visible head does not match the selected view");
    assert.ok(state.groups.every(g => g.anchor.x === "210" && g.anchor.y === "183"),
      "Chin anchor changed between views");
    results.push({ selected: view, fullyVisible: active[0].view, sharedAnchor: "210,183" });

    const output = process.env.HEAD_SWITCH_SCREENSHOT_DIR;
    if (output) {
      fs.mkdirSync(output, { recursive: true });
      await page.screenshot({ path: path.join(output, view + ".png") });
    }
  }

  const reduced = await browser.newPage({
    viewport: { width: 840, height: 570 },
    reducedMotion: "reduce",
  });
  await reduced.goto(pathToFileURL(source).href, { waitUntil: "load" });
  const reducedDuration = await reduced.evaluate(() =>
    getComputedStyle(document.getElementById("review-front-head-placement")).transitionDuration
  );
  assert.ok(reducedDuration === "0s" || reducedDuration === "0s, 0s",
    "Reduced motion must disable head-view transition");
  assert.equal(pageErrors.length, 0, "Browser errors: " + pageErrors.join("; "));

  console.log(JSON.stringify({
    status: "PASS",
    browser: "Chromium",
    transitions: results,
    reducedMotionTransitionDuration: reducedDuration,
    pageErrors
  }, null, 2));
  await reduced.close();
  await page.close();
  await browser.close();
})().catch(error => {
  console.error(error.stack || error.message || String(error));
  process.exitCode = 1;
});
