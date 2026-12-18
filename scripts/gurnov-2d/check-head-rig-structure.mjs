#!/usr/bin/env node
/**
 * Structural regression check for the drawn 2D Gurnov head rig.
 * No rendering, 3D runtime, video, or network dependency.
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = process.cwd();
const base = "web-app/assets/champions";
const map = JSON.parse(fs.readFileSync(path.join(root, base, "gurnov-puppet-head-profile-layer-map-v1.0.json"), "utf8"));
const views = [
  ["front", "gurnov-puppet-head-layered-v1.22.0.svg", null],
  ["left_profile", "gurnov-puppet-head-profile-left-layered-v1.0.svg", map.views.left_profile],
  ["right_profile", "gurnov-puppet-head-profile-right-layered-v1.0.svg", map.views.right_profile],
];
const results = [];
for (const [view, filename, viewMap] of views) {
  const svg = fs.readFileSync(path.join(root, base, filename), "utf8");
  assert.match(svg, /^<\?xml|^<svg|^\s*<svg/m, `${view}: SVG root missing`);
  assert.match(svg, /<svg\b[\s\S]*?<\/svg>/, `${view}: SVG not closed`);
  assert.doesNotMatch(svg, /<(?:image|foreignObject|video|iframe)\b/i, `${view}: embedded raster/video/HTML is forbidden`);
  assert.match(svg, /data-pivot="\d+(?:\.\d+)?,\d+(?:\.\d+)?"/, `${view}: root pivot missing`);
  const groups = [...svg.matchAll(/<g\b([^>]*)>/g)].map(m => m[1]).filter(a => /data-rig-layer="true"/.test(a));
  const ids = groups.map(a => (a.match(/\bid="([^"]+)"/) || [])[1]);
  assert.ok(groups.length >= (view === "front" ? 10 : 11), `${view}: too few rig groups (${groups.length})`);
  assert.ok(ids.every(Boolean), `${view}: unnamed rig group`);
  assert.equal(new Set(ids).size, ids.length, `${view}: duplicate rig layer id`);
  for (const attrs of groups) {
    assert.match(attrs, /data-pivot="\d+(?:\.\d+)?,\d+(?:\.\d+)?"/, `${view}: layer pivot missing`);
    assert.match(attrs, /data-rig-parent="head"/, `${view}: unexpected parent`);
  }
  if (viewMap) {
    assert.equal(viewMap.asset, filename, `${view}: map asset mismatch`);
    assert.equal(viewMap.layers.length, groups.length, `${view}: map/SVG layer count mismatch`);
    const byId = new Map(groups.map(a => [(a.match(/\bid="([^"]+)"/) || [])[1], a]));
    const orders = [];
    for (const layer of viewMap.layers) {
      const attrs = byId.get(layer.id);
      assert.ok(attrs, `${view}: mapped layer missing: ${layer.id}`);
      const pivot = attrs.match(/data-pivot="([^"]+)"/)?.[1];
      assert.equal(pivot, layer.pivot.join(","), `${view}: pivot mismatch for ${layer.id}`);
      assert.equal(Number(attrs.match(/data-rig-order="(\d+)"/)?.[1]), viewMap.layers.indexOf(layer), `${view}: order mismatch for ${layer.id}`);
      orders.push(viewMap.layers.indexOf(layer));
    }
    assert.deepEqual([...orders].sort((a,b)=>a-b), Array.from({length:groups.length},(_,i)=>i), `${view}: rig order must be contiguous`);
  }
  results.push({view, file: filename, rigLayers: groups.length, status:"PASS"});
}
assert.equal(map.schema, "gurnov.profile-head-rig/v1");
assert.equal(map.version, "1.1.1", "profile map must track the archive-reviewed contour set");
assert.equal(map.views.left_profile.calibrationStatus, "archive-reviewed-provisional");
assert.equal(map.views.right_profile.calibrationStatus, "archive-reviewed-provisional");
assert.equal(map.views.left_profile.asset, "gurnov-puppet-head-profile-left-layered-v1.0.svg");
assert.equal(map.views.right_profile.asset, "gurnov-puppet-head-profile-right-layered-v1.0.svg");
console.log(JSON.stringify({status:"PASS", checks:results, totalRigLayers:results.reduce((n,x)=>n+x.rigLayers,0), limitations:["Structural only; no browser rendering or face-likeness claim."]}, null, 2));
