#!/usr/bin/env node
"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const PREVIEW_URL = process.env.PREVIEW_URL || "http://127.0.0.1:8765/web-app/gurnov-editable-rig-preview.html";
const OUTPUT_DIR = process.env.POSE_SCREENSHOT_DIR || "/tmp/gurnov-browser-poses";
const SAMPLES = [
  { label: "rest", timeMs: 0, left: 4, right: -4 },
  { label: "raised", timeMs: 287.5, left: 132, right: -132 },
  { label: "hold", timeMs: 632.5, left: 132, right: -132 },
  { label: "outward-pulse", timeMs: 862.5, left: 136, right: -136 },
];
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
(async () => {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await page.waitForFunction(() => {
      const svg = document.querySelector("#rigMount svg");
      const status = document.querySelector("#status");
      return svg && status && status.textContent.includes("SVG загружен");
    }, { timeout: 15000 });

    const greetingButton = page.locator('button[data-scene="greeting"]');
    const idleButton = page.locator('button[data-scene="idle"]');
    await greetingButton.click();
    await page.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "greeting");
    const greetingControl = await page.evaluate(() => ({
      scene: document.querySelector("#rigMount svg").dataset.scene,
      greetingPressed: document.querySelector('button[data-scene="greeting"]').getAttribute("aria-pressed"),
      greetingDisabled: document.querySelector('button[data-scene="greeting"]').disabled,
      otherUnvalidatedDisabled: [...document.querySelectorAll("button[data-scene]")]
        .filter(button => !["idle", "encouragement", "greeting"].includes(button.dataset.scene))
        .every(button => button.disabled),
    }));
    assert(greetingControl.scene === "greeting" && greetingControl.greetingPressed === "true",
      "Clicking greeting must select the greeting scene and update aria-pressed");
    assert(greetingControl.greetingDisabled === false && greetingControl.otherUnvalidatedDisabled,
      "Greeting must be enabled while all other unvalidated scenes stay disabled");

    await idleButton.click();
    await page.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "idle");
    assert(await idleButton.getAttribute("aria-pressed") === "true",
      "Clicking idle must return the avatar to the neutral scene");

    const encouragementButton = page.locator('button[data-scene="encouragement"]');
    await encouragementButton.click();
    await page.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "encouragement");
    const encouragement = await page.evaluate(() => {
      const svg = document.querySelector("#rigMount svg");
      const display = id => getComputedStyle(svg.querySelector("#" + id)).display;
      const arm = svg.querySelector("#rightArm");
      const animation = arm.getAnimations().find(item => item.animationName === "gurnov-encouragement-arm");
      return {
        scene: svg.dataset.scene,
        selected: encouragementButtonState(),
        neutralHand: display("right-hand-neutral"),
        encouragementHand: display("right-hand-encouragement"),
        neutralMouth: display("front-mouth-neutral"),
        smileMouth: display("front-mouth-smile"),
        animationName: animation?.animationName || null,
        animationPlayState: animation?.playState || null,
      };
      function encouragementButtonState() {
        return document.querySelector('button[data-scene="encouragement"]').getAttribute("aria-pressed");
      }
    });
    assert(encouragement.scene === "encouragement" && encouragement.selected === "true",
      "Clicking support must select the approved encouragement scene");
    assert(encouragement.neutralHand === "none" && encouragement.encouragementHand !== "none",
      "Encouragement scene must switch to the approved thumbs-up hand layer");
    assert(encouragement.neutralMouth === "none" && encouragement.smileMouth !== "none",
      "Encouragement scene must show the smile mouth layer");
    assert(encouragement.animationName === "gurnov-encouragement-arm" && encouragement.animationPlayState === "running",
      "Encouragement scene must retain its working raised-arm animation");

    // Exercise scene-specific hand visibility against the final computed CSS cascade.
    const handSwitchChecks = await page.evaluate(async () => {
      const svg = document.querySelector("#rigMount svg");
      const cases = [
        { scene: "pointing", visible: "right-hand-pointing", hidden: ["right-hand-neutral", "right-hand-encouragement"], animation: "gurnov-pointing-arm" },
        { scene: "victory", visible: "right-hand-encouragement", hidden: ["right-hand-neutral", "right-hand-pointing"], animation: "gurnov-victory-right-arm" },
        { scene: "goodbye", visible: "right-hand-neutral", hidden: ["right-hand-encouragement", "right-hand-pointing"], animation: "gurnov-goodbye-wave" },
        { scene: "idle", visible: "right-hand-neutral", hidden: ["right-hand-encouragement", "right-hand-pointing"], animation: null },
      ];
      const results = [];
      for (const item of cases) {
        svg.dataset.scene = item.scene;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const display = id => getComputedStyle(svg.querySelector("#" + id)).display;
        const animation = item.animation
          ? svg.querySelector("#rightArm").getAnimations().find(entry => entry.animationName === item.animation)
          : null;
        results.push({
          scene: item.scene,
          expectedAnimation: item.animation,
          visibleLayer: item.visible,
          visibleDisplay: display(item.visible),
          hiddenLayers: item.hidden.map(id => ({ id, display: display(id) })),
          animationName: animation?.animationName || null,
          animationPlayState: animation?.playState || null,
        });
      }
      return results;
    });
    for (const check of handSwitchChecks) {
      assert(check.visibleDisplay !== "none",
        check.scene + " must display its intended hand layer: " + JSON.stringify(check));
      assert(check.hiddenLayers.every(layer => layer.display === "none"),
        check.scene + " must hide conflicting hand layers: " + JSON.stringify(check));
      if (check.expectedAnimation) {
        assert(check.animationName === check.expectedAnimation && check.animationPlayState === "running",
          check.scene + " must keep its intended arm animation running: " + JSON.stringify(check));
      }
    }


    await idleButton.click();
    await page.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "idle");
    await greetingButton.click();
    await page.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "greeting");

    const setup = await page.evaluate(async () => {
      const svg = document.querySelector("#rigMount svg");
      const left = svg.querySelector("#leftArm");
      const right = svg.querySelector("#rightArm");
      const leftAnimation = left.getAnimations().find(a => a.animationName === "gurnov-wave");
      const rightAnimation = right.getAnimations().find(a => a.animationName === "gurnov-wave-mirror");
      if (!leftAnimation || !rightAnimation) {
        throw new Error("Both greeting CSS animations must attach after real UI selection");
      }
      leftAnimation.pause();
      rightAnimation.pause();
      await Promise.all([leftAnimation.ready, rightAnimation.ready]);
      return {
        viewBox: svg.getAttribute("viewBox"),
        animationNames: [leftAnimation.animationName, rightAnimation.animationName],
      };
    });
    assert(setup.viewBox === "0 0 420 760", "The browser preview changed the avatar viewBox");
    assert(setup.animationNames.join(",") === "gurnov-wave,gurnov-wave-mirror", "Unexpected CSS animation names");

    const results = [];
    const clippingFailures = [];
    const svgLocator = page.locator("#rigMount svg");
    for (const sample of SAMPLES) {
      const measurement = await page.evaluate(async timeMs => {
        const svg = document.querySelector("#rigMount svg");
        const left = svg.querySelector("#leftArm");
        const right = svg.querySelector("#rightArm");
        const leftAnimation = left.getAnimations().find(a => a.animationName === "gurnov-wave");
        const rightAnimation = right.getAnimations().find(a => a.animationName === "gurnov-wave-mirror");
        leftAnimation.currentTime = timeMs;
        rightAnimation.currentTime = timeMs;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        function rotation(element) {
          const transform = getComputedStyle(element).transform;
          const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
          return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
        }
        function viewBoxBounds(element) {
          const screenToSvg = svg.getScreenCTM().inverse();
          const shapes = [...element.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line")];
          const points = [];
          for (const shape of shapes) {
            if (getComputedStyle(shape).display === "none") continue;
            const box = shape.getBBox();
            if (box.width === 0 && box.height === 0) continue;
            const shapeToScreen = shape.getScreenCTM();
            const corners = [
              new DOMPoint(box.x, box.y),
              new DOMPoint(box.x + box.width, box.y),
              new DOMPoint(box.x, box.y + box.height),
              new DOMPoint(box.x + box.width, box.y + box.height),
            ];
            for (const corner of corners) {
              points.push(corner.matrixTransform(shapeToScreen).matrixTransform(screenToSvg));
            }
          }
          if (points.length === 0) throw new Error("No visible vector geometry found in articulated arm");
          // Conservative expansion for the thickest sleeve/cuff outlines (6 viewBox units).
          const strokeAllowance = 3.5;
          return {
            minX: Math.min(...points.map(p => p.x)) - strokeAllowance,
            maxX: Math.max(...points.map(p => p.x)) + strokeAllowance,
            minY: Math.min(...points.map(p => p.y)) - strokeAllowance,
            maxY: Math.max(...points.map(p => p.y)) + strokeAllowance,
          };
        }
        return {
          leftAngle: rotation(left),
          rightAngle: rotation(right),
          leftBounds: viewBoxBounds(left),
          rightBounds: viewBoxBounds(right),
          leftPivot: new DOMPoint(143, 224).matrixTransform(left.getScreenCTM()).matrixTransform(svg.getScreenCTM().inverse()).toJSON(),
          rightPivot: new DOMPoint(277, 224).matrixTransform(right.getScreenCTM()).matrixTransform(svg.getScreenCTM().inverse()).toJSON(),
          leftTransform: getComputedStyle(left).transform,
          rightTransform: getComputedStyle(right).transform,
          leftTransformOrigin: getComputedStyle(left).transformOrigin,
          rightTransformOrigin: getComputedStyle(right).transformOrigin,
        };
      }, sample.timeMs);

      const angleError = Math.max(
        Math.abs(measurement.leftAngle - sample.left),
        Math.abs(measurement.rightAngle - sample.right),
      );
      assert(angleError < 1.5,
        sample.label + ": rotation mismatch; expected " + sample.left + "/" + sample.right +
        ", got " + measurement.leftAngle.toFixed(2) + "/" + measurement.rightAngle.toFixed(2));
      const screenshotPath = path.join(OUTPUT_DIR, "gurnov-greeting-" + sample.label + ".png");
      await svgLocator.screenshot({ path: screenshotPath, omitBackground: false });
      for (const entry of [["leftArm", measurement.leftBounds], ["rightArm", measurement.rightBounds]]) {
        const name = entry[0];
        const bounds = entry[1];
        if (!(bounds.minX >= -4 && bounds.maxX <= 424 && bounds.minY >= -4 && bounds.maxY <= 764)) {
          clippingFailures.push({ pose: sample.label, arm: name, bounds });
        }
      }
      results.push({
        label: sample.label,
        timeMs: sample.timeMs,
        expectedDegrees: [sample.left, sample.right],
        observedDegrees: [Number(measurement.leftAngle.toFixed(2)), Number(measurement.rightAngle.toFixed(2))],
        leftBounds: Object.fromEntries(Object.entries(measurement.leftBounds).map(([k, v]) => [k, Number(v.toFixed(2))])),
        rightBounds: Object.fromEntries(Object.entries(measurement.rightBounds).map(([k, v]) => [k, Number(v.toFixed(2))])),
        leftPivot: measurement.leftPivot,
        rightPivot: measurement.rightPivot,
        leftTransform: measurement.leftTransform,
        rightTransform: measurement.rightTransform,
        transformOrigins: [measurement.leftTransformOrigin, measurement.rightTransformOrigin],
        screenshot: screenshotPath,
      });
    }

    const reducedPage = await browser.newPage({
      viewport: { width: 1280, height: 960 },
      reducedMotion: "reduce",
    });
    await reducedPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await reducedPage.waitForFunction(() => document.querySelector("#rigMount svg") &&
      document.querySelector("#status")?.textContent.includes("SVG загружен"));
    await reducedPage.locator('button[data-scene="greeting"]').click();
    await reducedPage.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "greeting");
    const reduced = await reducedPage.evaluate(() => {
      const svg = document.querySelector("#rigMount svg");
      const read = id => {
        const node = svg.querySelector("#" + id);
        const matrix = new DOMMatrixReadOnly(getComputedStyle(node).transform);
        return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
      };
      return {
        mediaMatches: matchMedia("(prefers-reduced-motion: reduce)").matches,
        left: read("leftArm"),
        right: read("rightArm"),
        activeAnimations: [
          ...svg.querySelector("#leftArm").getAnimations(),
          ...svg.querySelector("#rightArm").getAnimations(),
        ].length,
      };
    });
    assert(reduced.mediaMatches, "Reduced-motion browser context was not applied");
    assert(Math.abs(reduced.left - 132) < 1.5 && Math.abs(reduced.right + 132) < 1.5,
      "Reduced-motion pose mismatch: " + JSON.stringify(reduced));
    assert(reduced.activeAnimations === 0, "Reduced-motion mode must not run greeting animations");

    const mobilePage = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      reducedMotion: "no-preference",
    });
    mobilePage.on("pageerror", error => pageErrors.push("mobile: " + error.message));
    await mobilePage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await mobilePage.waitForFunction(() => document.querySelector("#rigMount svg") &&
      document.querySelector("#status")?.textContent.includes("SVG загружен"));
    const mobileLayout = await mobilePage.evaluate(() => {
      const stage = document.querySelector(".stage-card").getBoundingClientRect();
      const avatar = document.querySelector("#rigMount svg").getBoundingClientRect();
      const controls = document.querySelector(".controls").getBoundingClientRect();
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        stage: { left: stage.left, right: stage.right, width: stage.width },
        avatar: { left: avatar.left, right: avatar.right, width: avatar.width },
        controls: { left: controls.left, right: controls.right, width: controls.width },
        greetingDisabled: document.querySelector('button[data-scene="greeting"]').disabled,
        otherUnvalidatedDisabled: [...document.querySelectorAll("button[data-scene]")]
          .filter(button => !["idle", "encouragement", "greeting"].includes(button.dataset.scene))
          .every(button => button.disabled),
      };
    });
    assert(mobileLayout.documentWidth <= mobileLayout.viewportWidth + 1,
      "Mobile preview must not overflow horizontally: " + JSON.stringify(mobileLayout));
    assert(mobileLayout.stage.left >= -1 && mobileLayout.stage.width <= mobileLayout.viewportWidth * 0.4,
      "Avatar must stay in the left-quarter mobile column: " + JSON.stringify(mobileLayout.stage));
    assert(mobileLayout.avatar.left >= mobileLayout.stage.left - 1 &&
      mobileLayout.avatar.right <= mobileLayout.stage.right + 1,
      "Mobile avatar must stay inside its preview column: " + JSON.stringify(mobileLayout));
    assert(mobileLayout.controls.right <= mobileLayout.viewportWidth + 1,
      "Mobile controls must remain inside the viewport: " + JSON.stringify(mobileLayout.controls));
    assert(!mobileLayout.greetingDisabled && mobileLayout.otherUnvalidatedDisabled,
      "Mobile preview scene gating is incorrect");
    await mobilePage.locator('button[data-scene="greeting"]').click();
    await mobilePage.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "greeting");
    await mobilePage.screenshot({ path: path.join(OUTPUT_DIR, "gurnov-mobile-preview.png"), fullPage: true });
    await mobilePage.close();

    assert(pageErrors.length === 0, "Browser page errors: " + pageErrors.join("; "));

    console.log(JSON.stringify({
      status: "PASS",
      browser: "Chromium",
      preview: PREVIEW_URL,
      scene: "greeting",
      sampledFrameCount: results.length,
      sceneControls: greetingControl,
      encouragementRegression: encouragement,
      handSwitchRegression: handSwitchChecks,
      mobileLayout,
      samples: results,
      reducedMotion: reduced,
      pageErrors,
      clippingFailures,
      note: "CSSAnimation.currentTime sampled in a real browser; validates keyframes and SVG bounds, not original photo likeness."
    }, null, 2));
    assert(clippingFailures.length === 0, "Arm geometry exceeds viewBox: " + JSON.stringify(clippingFailures));
    await reducedPage.close();
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
