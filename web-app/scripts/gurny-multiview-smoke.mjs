#!/usr/bin/env node
import { readFile } from "node:fs/promises";

const head = await readFile("assets/champions/gurny-head-model.js", "utf8");
const views = await readFile("assets/champions/gurny-multiview-reference.js", "utf8");
const stage = await readFile("assets/champions/avatar-stage.js", "utf8");

const vertexCount = Number(head.match(/const VERTEX_COUNT = (\d+);/)?.[1]);
const triangleCount = Number(head.match(/const TRIANGLE_COUNT = (\d+);/)?.[1]);
const packed = head.match(/const PACKED = "([^"]+)";/)?.[1];
if (!packed || vertexCount !== 468 || triangleCount !== 854) throw new Error("Gurny reconstructed head topology is missing or unexpected");
const bytes = Buffer.from(packed, "base64");
const expectedBytes = vertexCount * 3 * 2 + triangleCount * 3 * 2;
if (bytes.length !== expectedBytes) throw new Error(`Head mesh payload length mismatch: ${bytes.length} != ${expectedBytes}`);
const indexOffset = vertexCount * 3 * 2;
let maxIndex = 0;
for (let i = 0; i < triangleCount * 3; i++) {
  const index = bytes.readUInt16LE(indexOffset + i * 2);
  if (index >= vertexCount) throw new Error(`Head mesh index ${index} exceeds vertex count`);
  if (index > maxIndex) maxIndex = index;
}
if (maxIndex !== vertexCount - 1) throw new Error("Head mesh does not use the complete landmark topology");

const atlas = views.match(/atlas: "data:image\/webp;base64,([^"]+)"/)?.[1];
if (!atlas || !/views: Object\.freeze\(\[/.test(views)) throw new Error("Unified multi-view face/beard atlas or view definitions are missing");
const viewIds = [...views.matchAll(/id: "([^"]+)"/g)].map((m) => m[1]);
for (const id of ["front", "threequarter_left", "threequarter_right"]) {
  if (!viewIds.includes(id)) throw new Error(`Missing calibrated atlas view: ${id}`);
}
if (!stage.includes("GURNY_HEAD_MODEL") || !stage.includes("GURNY_MULTI_VIEW")) throw new Error("Avatar stage is not wired to the reconstructed head and unified atlas");
if (!stage.includes("faceGeometry.setIndex(new THREE.BufferAttribute(GURNY_HEAD_MODEL.indices, 1))") || stage.includes("GURNY_FACE_TRIANGULATION")) throw new Error("Rendered face geometry must use the exact triangle index buffer shipped with the reconstructed head model");
for (const token of [
  "PHOTO_PROFILE_LEFT_DATA_URI", "PHOTO_PROFILE_RIGHT_DATA_URI",
  "buildProfileFaceTexture(PHOTO_PROFILE_LEFT_DATA_URI",
  "buildProfileFaceTexture(PHOTO_PROFILE_RIGHT_DATA_URI",
  "function addTrueProfileOverlay", "multiView.left_profile", "multiView.right_profile",
  "parent.userData.trueProfileTexturesReady"
]) {
  if (!stage.includes(token)) throw new Error(`True profile implementation is incomplete: missing ${token}`);
}
if (!/const multiViewMeshes = \{[^}]*left_profile: null[^}]*right_profile: null/.test(stage)) {
  throw new Error("True profile overlays are not registered as independent mesh views");
}
if (!/gurny-(?:delaunay-photo-projection-2026-v41|illustrated-reference-v12-palette-v42)/.test(stage)) throw new Error("Avatar stage revision does not match the current multi-view projection");
if (/buildFrontFaceTexture\(\)\.then/.test(stage) || stage.includes("skull.material.map =")) {
  throw new Error("Legacy independent frontal texture loader is still active beside the unified atlas");
}
if ((stage.match(/buildProfileFaceTexture\(PHOTO_PROFILE_(LEFT|RIGHT)_DATA_URI/g) || []).length !== 2) {
  throw new Error("Expected exactly two explicit true-profile photo texture sources");
}
const profilePayloads = [...stage.matchAll(/const PHOTO_PROFILE_(LEFT|RIGHT)_DATA_URI = "data:image\/jpeg;base64,([^"]+)";/g)];
if (profilePayloads.length !== 2 || profilePayloads.some((match) => match[2].length < 10000)) {
  throw new Error("Both embedded profile photo payloads must be non-empty JPEG data URIs");
}
for (const token of ["wrappedYaw <= -1.40", "wrappedYaw >= 1.40", "canvas.dataset.avatarTrueProfilesReady"]) {
  if (!stage.includes(token)) throw new Error(`True profile angle/readiness contract is missing: ${token}`);
}
for (const token of [
  "canvas.dataset.avatarSideTexturesReady = String(trueProfilesReady)",
  "canvas.dataset.avatarLeftProfileVisible = String(leftProfileVisible)",
  "canvas.dataset.avatarRightProfileVisible = String(rightProfileVisible)",
  "multiView.left_profile.visible",
  "multiView.right_profile.visible"
]) {
  if (!stage.includes(token)) throw new Error(`True profile telemetry is inaccurate or incomplete: missing ${token}`);
}
if (/avatarSideTexturesReady = String\(photoReady\)/.test(stage)) {
  throw new Error("Side-profile readiness must not be inferred from the frontal atlas readiness");
}
for (const token of [
  "const requestRender = parent.userData.requestRender;",
  "rig.head.userData.requestRender = syncRender;",
  "shoulder.position.set(side * 0.345, 0.73, 0);",
  "new THREE.Vector2(0.315, 0.70)",
  "const collar = new THREE.Mesh(",
  "new THREE.TorusGeometry(0.101, 0.0034, 8, 40), mat.piping",
  "function neckShadow()",
  "new THREE.CylinderGeometry(0.104, 0.148, 0.08, 40, 1, true)"
]) {
  if (!stage.includes(token)) throw new Error(`Main-branch avatar polish regression: missing ${token}`);
}
if (stage.includes("ball(rig.body, mat.jacket, [-0.25, 0.75, 0]")) {
  throw new Error("Detached shoulder caps must remain removed from the v41 body contour");
}
console.log(`Gurny multiview validation: PASS (468 vertices, 854 triangles, ${new Set(viewIds).size} calibrated views, one atlas; main polish guards PASS)`);
