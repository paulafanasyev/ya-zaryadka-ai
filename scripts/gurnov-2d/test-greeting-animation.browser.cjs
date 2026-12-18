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
        .filter(button => !["idle", "encouragement", "greeting", "male-voice", "side-stretch", "warm-up", "arm-stretch", "pointing", "victory", "goodbye"].includes(button.dataset.scene))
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

    // Side-stretch uses the common upperBody parent to preserve shoulder and torso joins.
    const sideStretchPage = await browser.newPage({
      viewport: { width: 1280, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });
    sideStretchPage.on("pageerror", error => pageErrors.push("side-stretch: " + error.message));
    await sideStretchPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await sideStretchPage.waitForFunction(() => document.querySelector("#rigMount svg") &&
      document.querySelector("#status")?.textContent.includes("SVG загружен"));
    const sideStretchButton = sideStretchPage.locator('button[data-scene="side-stretch"]');
    assert(await sideStretchButton.isEnabled(), "Side-stretch candidate must be enabled for browser validation");
    await sideStretchButton.click();
    await sideStretchPage.waitForFunction(() => document.querySelector("#rigMount svg")?.dataset.scene === "side-stretch");
    const sideStretchSetup = await sideStretchPage.evaluate(() => {
      const svg = document.querySelector("#rigMount svg");
      const upper = svg.querySelector("#upperBody");
      const ids = ["neck", "leftArm", "rightArm", "torso", "head"];
      const items = [
        ["upperBody", "gurnov-side-stretch-torso"],
        ["neck", "gurnov-side-stretch-neck"],
        ["head", "gurnov-side-stretch-head"],
        ["leftArm", "gurnov-side-stretch-left-arm"],
        ["rightArm", "gurnov-side-stretch-right-arm"],
      ];
      return {
        viewBox: svg.getAttribute("viewBox"),
        childAssembly: ids.every(id => upper.contains(svg.querySelector("#" + id))),
        transformBox: getComputedStyle(upper).transformBox,
        transformOrigin: getComputedStyle(upper).transformOrigin,
        animations: items.map(([id, name]) => {
          const animation = svg.querySelector("#" + id).getAnimations().find(entry => entry.animationName === name);
          return { id, expected: name, actual: animation?.animationName || null, state: animation?.playState || null };
        }),
      };
    });
    assert(sideStretchSetup.viewBox === "0 0 420 760", "Side-stretch changed the canonical SVG viewBox");
    assert(sideStretchSetup.childAssembly, "Side-stretch parts must remain inside the common upperBody assembly");
    assert(sideStretchSetup.transformBox === "view-box", "upperBody must use the calibrated SVG viewBox transform box");
    assert(sideStretchSetup.transformOrigin === "210px 430px", "upperBody must pivot at the documented waist anchor");
    assert(sideStretchSetup.animations.every(item => item.actual === item.expected && item.state === "running"),
      "Side-stretch must activate all five intended CSS animations: " + JSON.stringify(sideStretchSetup.animations));

    const sideStretchSamples = [
      { label: "left-bend", timeMs: 1368, body: -7, neck: 3.5, head: 3.5 },
      { label: "center", timeMs: 1800, body: 0, neck: 0, head: 0 },
      { label: "right-bend", timeMs: 2592, body: 7, neck: -3.5, head: -3.5 },
    ];
    const sideStretchResults = [];
    for (const sample of sideStretchSamples) {
      const measured = await sideStretchPage.evaluate(async timeMs => {
        const svg = document.querySelector("#rigMount svg");
        const ids = ["upperBody", "neck", "head", "leftArm", "rightArm"];
        const elements = Object.fromEntries(ids.map(id => [id, svg.querySelector("#" + id)]));
        const names = {
          upperBody: "gurnov-side-stretch-torso",
          neck: "gurnov-side-stretch-neck",
          head: "gurnov-side-stretch-head",
          leftArm: "gurnov-side-stretch-left-arm",
          rightArm: "gurnov-side-stretch-right-arm",
        };
        const animations = {};
        for (const id of ids) {
          animations[id] = elements[id].getAnimations().find(item => item.animationName === names[id]);
          if (!animations[id]) throw new Error("Missing side-stretch animation: " + id);
          animations[id].pause();
          await animations[id].ready;
          animations[id].currentTime = timeMs;
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const angle = id => {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(elements[id]).transform);
          return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
        };
        const screenToSvg = svg.getScreenCTM().inverse();
        const points = [];
        for (const shape of svg.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line")) {
          const computed = getComputedStyle(shape);
          if (computed.display === "none" || computed.visibility === "hidden" || Number(computed.opacity) === 0) continue;
          const box = shape.getBBox();
          if (!box.width && !box.height) continue;
          const ctm = shape.getScreenCTM();
          if (!ctm) continue;
          for (const [x, y] of [[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]]) {
            points.push(new DOMPoint(x,y).matrixTransform(ctm).matrixTransform(screenToSvg));
          }
        }
        const pad = 4;
        const bounds = {
          minX: Math.min(...points.map(point => point.x)) - pad,
          maxX: Math.max(...points.map(point => point.x)) + pad,
          minY: Math.min(...points.map(point => point.y)) - pad,
          maxY: Math.max(...points.map(point => point.y)) + pad,
        };
        return {
          angles: { upperBody: angle("upperBody"), neck: angle("neck"), head: angle("head") },
          bounds,
          activeNames: ids.map(id => animations[id].animationName),
        };
      }, sample.timeMs);
      const tolerance = 1.0;
      assert(Math.abs(measured.angles.upperBody - sample.body) < tolerance,
        sample.label + " upperBody angle mismatch: " + JSON.stringify(measured.angles));
      assert(Math.abs(measured.angles.neck - sample.neck) < tolerance,
        sample.label + " neck counter-rotation mismatch: " + JSON.stringify(measured.angles));
      assert(Math.abs(measured.angles.head - sample.head) < tolerance,
        sample.label + " head counter-rotation mismatch: " + JSON.stringify(measured.angles));
      const bounds = measured.bounds;
      assert(bounds.minX >= -4 && bounds.maxX <= 424 && bounds.minY >= -4 && bounds.maxY <= 764,
        sample.label + " clips the canonical 420x760 viewBox: " + JSON.stringify(bounds));
      const screenshotPath = path.join(OUTPUT_DIR, "gurnov-side-stretch-" + sample.label + ".png");
      await sideStretchPage.locator("#rigMount svg").screenshot({ path: screenshotPath, omitBackground: false });
      sideStretchResults.push({
        label: sample.label,
        timeMs: sample.timeMs,
        expectedAngles: [sample.body, sample.neck, sample.head],
        observedAngles: [measured.angles.upperBody, measured.angles.neck, measured.angles.head].map(value => Number(value.toFixed(2))),
        bounds: Object.fromEntries(Object.entries(bounds).map(([key,value]) => [key, Number(value.toFixed(2))])),
        screenshot: screenshotPath,
      });
    }
    await sideStretchPage.close();

    // Test the two existing arm exercise scenes with calibrated viewBox shoulder pivots.
    const armMotionCases = [
      {
        scene: "warm-up",
        leftName: "gurnov-warmup-left",
        rightName: "gurnov-warmup-right",
        button: 'button[data-scene="warm-up"]',
        samples: [
          { label: "shoulder-open", timeMs: 700, left: -8, right: 8 },
          { label: "center", timeMs: 1400, left: 0, right: 0 },
          { label: "shoulder-close", timeMs: 2100, left: 8, right: -8 },
        ],
      },
      {
        scene: "arm-stretch",
        leftName: "gurnov-arm-stretch-left",
        rightName: "gurnov-arm-stretch-right",
        button: 'button[data-scene="arm-stretch"]',
        samples: [
          { label: "raised", timeMs: 1008, left: -58, right: 58 },
          { label: "hold", timeMs: 1440, left: -58, right: 58 },
          { label: "hold-end", timeMs: 1728, left: -58, right: 58 },
        ],
      },
    ];
    const armMotionResults = [];
    for (const sceneCase of armMotionCases) {
      // Each candidate gets a fresh page so a previous CSSAnimation cannot leak into the next scene.
      const armMotionPage = await browser.newPage({
        viewport: { width: 1280, height: 960 },
        deviceScaleFactor: 1,
        reducedMotion: "no-preference",
      });
      armMotionPage.on("pageerror", error => pageErrors.push("arm-motion/" + sceneCase.scene + ": " + error.message));
      await armMotionPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await armMotionPage.waitForFunction(() => document.querySelector("#rigMount svg") &&
        document.querySelector("#status")?.textContent.includes("SVG загружен"));
      const control = armMotionPage.locator(sceneCase.button);
      assert(await control.isEnabled(), sceneCase.scene + " must be enabled for browser validation");
      await control.click();
      await armMotionPage.waitForFunction(scene =>
        document.querySelector("#rigMount svg")?.dataset.scene === scene, sceneCase.scene);

      const setup = await armMotionPage.evaluate(({ scene, leftName, rightName }) => {
        const svg = document.querySelector("#rigMount svg");
        return {
          scene: svg.dataset.scene,
          viewBox: svg.getAttribute("viewBox"),
          arms: [["leftArm", leftName], ["rightArm", rightName]].map(([id, name]) => {
            const arm = svg.querySelector("#" + id);
            const animation = arm.getAnimations().find(item => item.animationName === name);
            return {
              id,
              expected: name,
              actual: animation?.animationName || null,
              state: animation?.playState || null,
              origin: getComputedStyle(arm).transformOrigin,
              transformBox: getComputedStyle(arm).transformBox,
            };
          }),
        };
      }, sceneCase);
      assert(setup.scene === sceneCase.scene && setup.viewBox === "0 0 420 760",
        sceneCase.scene + " must preserve the canonical SVG scene/viewBox");
      assert(setup.arms.every(item => item.actual === item.expected && item.state === "running"),
        sceneCase.scene + " must activate both expected arm animations: " + JSON.stringify(setup.arms));
      assert(setup.arms.every(item => item.transformBox === "view-box"),
        sceneCase.scene + " must use the calibrated SVG viewBox transform box");
      assert(setup.arms[0].origin.includes("143") && setup.arms[0].origin.includes("224") &&
        setup.arms[1].origin.includes("277") && setup.arms[1].origin.includes("224"),
        sceneCase.scene + " must keep the documented left/right shoulder pivots");

      const samples = [];
      for (const sample of sceneCase.samples) {
        const measured = await armMotionPage.evaluate(async ({ timeMs, leftName, rightName }) => {
          const svg = document.querySelector("#rigMount svg");
          const left = svg.querySelector("#leftArm"), right = svg.querySelector("#rightArm");
          const leftAnimation = left.getAnimations().find(item => item.animationName === leftName);
          const rightAnimation = right.getAnimations().find(item => item.animationName === rightName);
          if (!leftAnimation || !rightAnimation) throw new Error("Missing arm exercise animation");
          leftAnimation.pause(); rightAnimation.pause();
          await Promise.all([leftAnimation.ready, rightAnimation.ready]);
          leftAnimation.currentTime = timeMs; rightAnimation.currentTime = timeMs;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const angle = element => {
            const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
            return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
          };
          const screenToSvg = svg.getScreenCTM().inverse();
          const measureBounds = element => {
            const points = [];
            for (const shape of element.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line")) {
              const style = getComputedStyle(shape);
              if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
              const box = shape.getBBox();
              if (!box.width && !box.height) continue;
              const ctm = shape.getScreenCTM();
              if (!ctm) continue;
              for (const [x,y] of [[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]]) {
                points.push(new DOMPoint(x,y).matrixTransform(ctm).matrixTransform(screenToSvg));
              }
            }
            if (!points.length) throw new Error("No visible geometry in articulated arm");
            const pad=4;
            return {
              minX:Math.min(...points.map(p=>p.x))-pad,
              maxX:Math.max(...points.map(p=>p.x))+pad,
              minY:Math.min(...points.map(p=>p.y))-pad,
              maxY:Math.max(...points.map(p=>p.y))+pad,
            };
          };
          return { angles:[angle(left),angle(right)], bounds:[measureBounds(left),measureBounds(right)] };
        }, { timeMs:sample.timeMs,leftName:sceneCase.leftName,rightName:sceneCase.rightName });

        assert(Math.abs(measured.angles[0]-sample.left)<1.5 && Math.abs(measured.angles[1]-sample.right)<1.5,
          sceneCase.scene+"/"+sample.label+" shoulder angle mismatch: "+JSON.stringify(measured.angles));
        for (const bounds of measured.bounds) {
          assert(bounds.minX>=-4 && bounds.maxX<=424 && bounds.minY>=-4 && bounds.maxY<=764,
            sceneCase.scene+"/"+sample.label+" arm clips the canonical viewBox: "+JSON.stringify(bounds));
        }
        const screenshot=path.join(OUTPUT_DIR,"gurnov-"+sceneCase.scene+"-"+sample.label+".png");
        await armMotionPage.locator("#rigMount svg").screenshot({path:screenshot,omitBackground:false});
        samples.push({
          label:sample.label,timeMs:sample.timeMs,expectedDegrees:[sample.left,sample.right],
          observedDegrees:measured.angles.map(v=>Number(v.toFixed(2))),
          bounds:measured.bounds.map(box=>Object.fromEntries(Object.entries(box).map(([k,v])=>[k,Number(v.toFixed(2))]))),
          screenshot,
        });
      }
      armMotionResults.push({scene:sceneCase.scene,setup,samples});
      await armMotionPage.close();
    }

    // Validate pointing, victory and goodbye on separate pages to prevent CSSAnimation state leaks.
    const gestureCases = [
      {
        scene: "pointing",
        button: 'button[data-scene="pointing"]',
        visibleHand: "right-hand-pointing",
        hiddenHands: ["right-hand-neutral", "right-hand-encouragement"],
        animations: [{ id: "rightArm", name: "gurnov-pointing-arm" }],
        samples: [
          { label: "ready", timeMs: 0, angles: { rightArm: -8 } },
          { label: "point", timeMs: 840, angles: { rightArm: -12 } },
          { label: "hold", timeMs: 1560, angles: { rightArm: -12 } },
        ],
      },
      {
        scene: "victory",
        button: 'button[data-scene="victory"]',
        visibleHand: "right-hand-encouragement",
        hiddenHands: ["right-hand-neutral", "right-hand-pointing"],
        animations: [
          { id: "leftArm", name: "gurnov-victory-left-arm" },
          { id: "rightArm", name: "gurnov-victory-right-arm" },
        ],
        samples: [
          { label: "raised", timeMs: 0, angles: { leftArm: -58, rightArm: -134 } },
          { label: "celebrate", timeMs: 1000, angles: { leftArm: -64, rightArm: -138 } },
          { label: "return", timeMs: 1999, angles: { leftArm: -58, rightArm: -134 } },
        ],
      },
      {
        scene: "goodbye",
        button: 'button[data-scene="goodbye"]',
        visibleHand: "right-hand-neutral",
        hiddenHands: ["right-hand-encouragement", "right-hand-pointing"],
        animations: [{ id: "rightArm", name: "gurnov-goodbye-wave" }],
        samples: [
          { label: "wave-one", timeMs: 440, angles: { rightArm: 68 } },
          { label: "wave-two", timeMs: 836, angles: { rightArm: 54 } },
          { label: "wave-three", timeMs: 1232, angles: { rightArm: 70 } },
          { label: "wave-four", timeMs: 1628, angles: { rightArm: 56 } },
          { label: "wave-five", timeMs: 1936, angles: { rightArm: 66 } },
        ],
      },
    ];
    const gestureResults = [];
    for (const gesture of gestureCases) {
      const gesturePage = await browser.newPage({
        viewport: { width: 1280, height: 960 },
        deviceScaleFactor: 1,
        reducedMotion: "no-preference",
      });
      gesturePage.on("pageerror", error => pageErrors.push("gesture/" + gesture.scene + ": " + error.message));
      await gesturePage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await gesturePage.waitForFunction(() => document.querySelector("#rigMount svg") &&
        document.querySelector("#status")?.textContent.includes("SVG загружен"));
      const button = gesturePage.locator(gesture.button);
      assert(await button.isEnabled(), gesture.scene + " must be enabled for browser validation");
      await button.click();
      await gesturePage.waitForFunction(scene =>
        document.querySelector("#rigMount svg")?.dataset.scene === scene, gesture.scene);

      const handState = await gesturePage.evaluate(({ visibleHand, hiddenHands, animations }) => {
        const svg = document.querySelector("#rigMount svg");
        const display = id => getComputedStyle(svg.querySelector("#" + id)).display;
        return {
          scene: svg.dataset.scene,
          viewBox: svg.getAttribute("viewBox"),
          visibleDisplay: display(visibleHand),
          hidden: hiddenHands.map(id => ({ id, display: display(id) })),
          animations: animations.map(item => {
            const element = svg.querySelector("#" + item.id);
            const animation = element.getAnimations().find(entry => entry.animationName === item.name);
            return { id: item.id, expected: item.name, actual: animation?.animationName || null,
              playState: animation?.playState || null, transformBox: getComputedStyle(element).transformBox };
          }),
        };
      }, { visibleHand: gesture.visibleHand, hiddenHands: gesture.hiddenHands, animations: gesture.animations });
      assert(handState.viewBox === "0 0 420 760" && handState.visibleDisplay !== "none",
        gesture.scene + " must retain its viewBox and intended hand: " + JSON.stringify(handState));
      assert(handState.hidden.every(item => item.display === "none"),
        gesture.scene + " must hide conflicting hand layers: " + JSON.stringify(handState));
      assert(handState.animations.every(item => item.actual === item.expected && item.playState === "running" &&
        item.transformBox === "view-box"),
        gesture.scene + " must activate the intended calibrated animations: " + JSON.stringify(handState.animations));

      const samples = [];
      for (const sample of gesture.samples) {
        const measured = await gesturePage.evaluate(async ({ timeMs, animations }) => {
          const svg = document.querySelector("#rigMount svg");
          const entries = {};
          for (const item of animations) {
            const element = svg.querySelector("#" + item.id);
            const animation = element.getAnimations().find(entry => entry.animationName === item.name);
            if (!animation) throw new Error("Missing gesture animation " + item.name);
            animation.pause();
            await animation.ready;
            animation.currentTime = timeMs;
            entries[item.id] = { element, animation };
          }
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const screenToSvg = svg.getScreenCTM().inverse();
          const result = {};
          for (const [id, entry] of Object.entries(entries)) {
            const matrix = new DOMMatrixReadOnly(getComputedStyle(entry.element).transform);
            const angle = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
            const points = [];
            for (const shape of entry.element.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line")) {
              const style = getComputedStyle(shape);
              if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
              const box = shape.getBBox();
              if (!box.width && !box.height) continue;
              const ctm = shape.getScreenCTM();
              if (!ctm) continue;
              for (const [x,y] of [[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]]) {
                points.push(new DOMPoint(x,y).matrixTransform(ctm).matrixTransform(screenToSvg));
              }
            }
            if (!points.length) throw new Error("No visible geometry in " + id);
            const pad=4;
            result[id]={
              angle,
              bounds:{
                minX:Math.min(...points.map(p=>p.x))-pad,
                maxX:Math.max(...points.map(p=>p.x))+pad,
                minY:Math.min(...points.map(p=>p.y))-pad,
                maxY:Math.max(...points.map(p=>p.y))+pad,
              }
            };
          }
          return result;
        }, { timeMs: sample.timeMs, animations: gesture.animations });
        for (const [id,expected] of Object.entries(sample.angles)) {
          assert(Math.abs(measured[id].angle-expected)<1.5,
            gesture.scene+"/"+sample.label+"/"+id+" angle mismatch: "+JSON.stringify(measured[id]));
          const b=measured[id].bounds;
          assert(b.minX>=-4 && b.maxX<=424 && b.minY>=-4 && b.maxY<=764,
            gesture.scene+"/"+sample.label+"/"+id+" clips the viewBox: "+JSON.stringify(b));
        }
        const screenshot=path.join(OUTPUT_DIR,"gurnov-"+gesture.scene+"-"+sample.label+".png");
        await gesturePage.locator("#rigMount svg").screenshot({path:screenshot,omitBackground:false});
        samples.push({
          label:sample.label,timeMs:sample.timeMs,expectedAngles:sample.angles,
          observed:Object.fromEntries(Object.entries(measured).map(([id,v])=>[id,{
            angle:Number(v.angle.toFixed(2)),
            bounds:Object.fromEntries(Object.entries(v.bounds).map(([key,n])=>[key,Number(n.toFixed(2))]))
          }])),
          screenshot
        });
      }
      gestureResults.push({scene:gesture.scene,handState,samples});
      await gesturePage.close();
    }


    // Squat is intentionally not released: prove the safety gate keeps the unreviewed lower-body rig hidden.
    const squatGatePage = await browser.newPage({
      viewport: { width: 1280, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });
    squatGatePage.on("pageerror", error => pageErrors.push("squat-gate: " + error.message));
    await squatGatePage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await squatGatePage.waitForFunction(() => document.querySelector("#rigMount svg") &&
      document.querySelector("#status")?.textContent.includes("SVG загружен"));

    // Render the experimental lower-body rig only in an isolated SVG copy; production gating remains untouched.
    const squatCandidateMarkup = await squatGatePage.evaluate(() => {
      const source = document.querySelector("#rigMount svg");
      const clone = source.cloneNode(true);
      const style = clone.querySelector("style#head-view-switch");
      const css = style.textContent;
      const gateStart = css.lastIndexOf("/* Shoulder pivots are calibrated in SVG viewBox coordinates");
      if (gateStart < 0) throw new Error("Could not locate the squat production safety-gate block");
      const gateTail = css.slice(gateStart);
      const continuityStart = gateTail.indexOf("/* Arm continuity contract");
      if (continuityStart < 0) throw new Error("Could not preserve the arm pivot calibration rules");
      style.textContent = css.slice(0, gateStart) + gateTail.slice(continuityStart) +
        "\nsvg[data-scene=\"squat\"] #leftArm,svg[data-scene=\"squat\"] #rightArm{animation:none!important;transform:none!important}";
      clone.dataset.scene = "squat";
      clone.dataset.squatPreview = "true";
      clone.setAttribute("width", "420");
      clone.setAttribute("height", "760");
      return "<!doctype html><html><body style=\"margin:0;background:#fff\">" +
        clone.outerHTML + "</body></html>";
    });
    const squatCandidatePage = await browser.newPage({
      viewport: { width: 420, height: 760 },
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });
    squatCandidatePage.on("pageerror", error => pageErrors.push("squat-candidate: " + error.message));
    await squatCandidatePage.setContent(squatCandidateMarkup, { waitUntil: "domcontentloaded" });
    await squatCandidatePage.waitForFunction(() => {
      const svg = document.querySelector("svg");
      return svg && getComputedStyle(svg.querySelector("#squatLegRig")).display !== "none" &&
        getComputedStyle(svg.querySelector("#baseLegs")).display === "none";
    });
    const squatCandidateSetup = await squatCandidatePage.evaluate(() => {
      const svg = document.querySelector("svg");
      const expected = [
        ["legL", "gurnov-squat-left-thigh"],
        ["legR", "gurnov-squat-right-thigh"],
        ["shinL", "gurnov-squat-left-shin"],
        ["shinR", "gurnov-squat-right-shin"],
        ["torso", "gurnov-squat-torso"],
      ];
      const animations = expected.map(([id, name]) => {
        const animation = svg.querySelector("#" + id).getAnimations()
          .find(item => item.animationName === name);
        if (animation) animation.pause();
        return { id, expected: name, actual: animation?.animationName || null, state: animation?.playState || null };
      });
      return {
        viewBox: svg.getAttribute("viewBox"),
        baseLegs: getComputedStyle(svg.querySelector("#baseLegs")).display,
        squatLegRig: getComputedStyle(svg.querySelector("#squatLegRig")).display,
        animations,
      };
    });
    assert(squatCandidateSetup.viewBox === "0 0 420 760",
      "Sandbox squat must preserve the canonical viewBox: " + JSON.stringify(squatCandidateSetup));
    assert(squatCandidateSetup.baseLegs === "none" && squatCandidateSetup.squatLegRig !== "none",
      "Sandbox squat must switch from base legs to the experimental rig: " + JSON.stringify(squatCandidateSetup));
    assert(squatCandidateSetup.animations.every(item => item.actual === item.expected && item.state === "paused"),
      "Sandbox squat must expose all five intended lower-body/torso animations: " +
      JSON.stringify(squatCandidateSetup.animations));

    const squatCandidateSamples = [
      { label: "rest", timeMs: 0, angles: [0, 0, 0, 0, 0] },
      { label: "lowered", timeMs: 936, angles: [8, -8, -18, 18, 3] },
      { label: "hold", timeMs: 1300, angles: [8, -8, -18, 18, 3] },
      { label: "deep-hold", timeMs: 1820, angles: [8, -8, -18, 18, 3] },
      { label: "cycle-wrap", timeMs: 2600, angles: [0, 0, 0, 0, 0] },
    ];
    const squatCandidateResults = [];
    for (const sample of squatCandidateSamples) {
      const measured = await squatCandidatePage.evaluate(async timeMs => {
        const svg = document.querySelector("svg");
        const specs = [
          ["legL", "gurnov-squat-left-thigh"],
          ["legR", "gurnov-squat-right-thigh"],
          ["shinL", "gurnov-squat-left-shin"],
          ["shinR", "gurnov-squat-right-shin"],
          ["torso", "gurnov-squat-torso"],
        ];
        const animations = specs.map(([id, name]) => {
          const animation = svg.querySelector("#" + id).getAnimations()
            .find(item => item.animationName === name);
          if (!animation) throw new Error("Missing sandbox squat animation: " + id);
          animation.currentTime = timeMs;
          return animation;
        });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const angle = id => {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(svg.querySelector("#" + id)).transform);
          return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
        };
        const toViewBox = svg.getScreenCTM().inverse();
        function boundsFor(node) {
          const box = node.getBBox();
          const ctm = node.getScreenCTM();
          const points = [
            [box.x, box.y],
            [box.x + box.width, box.y],
            [box.x, box.y + box.height],
            [box.x + box.width, box.y + box.height],
          ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(ctm).matrixTransform(toViewBox));
          return {
            minX: Math.min(...points.map(point => point.x)),
            maxX: Math.max(...points.map(point => point.x)),
            minY: Math.min(...points.map(point => point.y)),
            maxY: Math.max(...points.map(point => point.y)),
          };
        }
        const kneePairs = [
          ["thigh-left-shape", "shin-left-shape"],
          ["thigh-right-shape", "shin-right-shape"],
        ].map(([thighId, shinId]) => {
          const thigh = boundsFor(svg.querySelector("#" + thighId));
          const shin = boundsFor(svg.querySelector("#" + shinId));
          return {
            thighId,
            shinId,
            overlapX: Math.min(thigh.maxX, shin.maxX) - Math.max(thigh.minX, shin.minX),
            overlapY: Math.min(thigh.maxY, shin.maxY) - Math.max(thigh.minY, shin.minY),
          };
        });
        const visibleShapes = [...svg.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line")]
          .filter(shape => shape.closest("#squatLegRig") || shape.closest("#torso"))
          .filter(shape => getComputedStyle(shape).display !== "none" &&
            getComputedStyle(shape).visibility !== "hidden" && Number(getComputedStyle(shape).opacity) !== 0);
        const allBounds = visibleShapes.map(boundsFor);
        const pad = 5;
        const bounds = {
          minX: Math.min(...allBounds.map(item => item.minX)) - pad,
          maxX: Math.max(...allBounds.map(item => item.maxX)) + pad,
          minY: Math.min(...allBounds.map(item => item.minY)) - pad,
          maxY: Math.max(...allBounds.map(item => item.maxY)) + pad,
        };
        return {
          angles: ["legL", "legR", "shinL", "shinR", "torso"].map(angle),
          kneePairs,
          bounds,
          visibleShapeCount: visibleShapes.length,
        };
      }, sample.timeMs);
      const angleError = Math.max(...measured.angles.map((value, index) =>
        Math.abs(value - sample.angles[index])));
      assert(angleError < 1.5,
        "Squat " + sample.label + " angle mismatch: expected " + sample.angles.join("/") +
        ", received " + measured.angles.map(value => value.toFixed(2)).join("/"));
      assert(measured.kneePairs.every(pair => pair.overlapX > 4 && pair.overlapY > 2),
        "Squat thigh/shin joints must retain visible overlap: " + JSON.stringify(measured.kneePairs));
      assert(measured.bounds.minX >= -4 && measured.bounds.maxX <= 424 &&
        measured.bounds.minY >= -4 && measured.bounds.maxY <= 764,
        "Squat candidate exceeds the canonical SVG viewBox: " + JSON.stringify(measured.bounds));
      const screenshot = path.join(OUTPUT_DIR, "gurnov-squat-sandbox-" + sample.label + ".png");
      await squatCandidatePage.locator("svg").screenshot({ path: screenshot, omitBackground: false });
      squatCandidateResults.push({
        label: sample.label,
        timeMs: sample.timeMs,
        expectedAngles: sample.angles,
        observedAngles: measured.angles.map(value => Number(value.toFixed(2))),
        kneePairs: measured.kneePairs,
        bounds: measured.bounds,
        visibleShapeCount: measured.visibleShapeCount,
        screenshot,
      });
      if (sample.label === "hold") {
        console.log("GURNOV_SQUAT_CANDIDATE_B64:" + (await fs.readFile(screenshot)).toString("base64"));
      }
    }
    await squatCandidatePage.close();


    const squatButton = squatGatePage.locator('button[data-scene="squat"]');
    assert(!(await squatButton.isEnabled()), "Squat must remain disabled until lower-body visual validation passes");
    const squatGate = await squatGatePage.evaluate(() => {
      const svg = document.querySelector("#rigMount svg");
      svg.dataset.scene = "squat";
      const read = id => {
        const node = svg.querySelector("#" + id);
        const style = getComputedStyle(node);
        return {
          display: style.display,
          animationName: style.animationName,
          activeAnimationCount: node.getAnimations().length,
          transform: style.transform,
        };
      };
      return {
        viewBox: svg.getAttribute("viewBox"),
        baseLegs: read("baseLegs"),
        squatLegRig: read("squatLegRig"),
        lowerBody: ["legs", "legL", "legR", "shinL", "shinR", "thighL", "thighR"].map(id => ({ id, ...read(id) })),
        torso: read("torso"),
        arms: ["leftArm", "rightArm"].map(id => ({ id, ...read(id) })),
      };
    });
    assert(squatGate.viewBox === "0 0 420 760", "Squat safety gate must preserve the canonical viewBox");
    assert(squatGate.baseLegs.display !== "none" && squatGate.squatLegRig.display === "none",
      "Squat safety gate must keep the calibrated base legs visible and hide the unreviewed leg rig: " +
      JSON.stringify(squatGate));
    assert(squatGate.lowerBody.every(item => item.animationName === "none" &&
      item.activeAnimationCount === 0 && item.transform === "none"),
      "Squat safety gate must suppress all unreviewed lower-body animations and transforms: " + JSON.stringify(squatGate.lowerBody));
    assert(squatGate.torso.animationName === "none" && squatGate.torso.transform === "none" &&
      squatGate.arms.every(item => item.animationName === "none" && item.transform === "none"),
      "Squat safety gate must suppress torso and arm choreography until review: " + JSON.stringify(squatGate));
    await squatGatePage.locator("#rigMount svg").screenshot({
      path: path.join(OUTPUT_DIR, "gurnov-squat-safety-gate.png"),
      omitBackground: false,
    });
    await squatGatePage.close();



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
          .filter(button => !["idle", "encouragement", "greeting", "male-voice", "side-stretch", "warm-up", "arm-stretch", "pointing", "victory", "goodbye"].includes(button.dataset.scene))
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
      sideStretchRegression: { setup: sideStretchSetup, samples: sideStretchResults },
      armMotionRegression: armMotionResults,
      gestureRegression: gestureResults,
      mobileLayout,
      samples: results,
      reducedMotion: reduced,
      pageErrors,
      clippingFailures,
      note: "CSSAnimation.currentTime sampled in a real browser; validates hand/body keyframes and SVG bounds, not original photo likeness."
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
