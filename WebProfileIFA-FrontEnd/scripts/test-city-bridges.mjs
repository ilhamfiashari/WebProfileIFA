// Run with node --experimental-strip-types scripts/test-city-bridges.mjs
import assert from "node:assert/strict";
import { Box3, Mesh, Raycaster, Triangle, Vector3 } from "three";
import { BRIDGE_STYLES, bridgeLayout, bridgeDeck, bridgeGeometry, DECK, DECK_HALF, RAMP, STREET, roadHeight } from "../src/app/(public)/(root)/about/city-bridges.ts";

const clearances = {
  eastbound: new Box3(new Vector3(-DECK_HALF, DECK + 0.1, -8.6), new Vector3(DECK_HALF, DECK + 6, -0.5)),
  westbound: new Box3(new Vector3(-DECK_HALF, DECK + 0.1, 0.5), new Vector3(DECK_HALF, DECK + 6, 8.6)),
  flight: new Box3(new Vector3(-55, 95, -50), new Vector3(55, 300, 50)),
};
for (const [name, left, right, low, high] of [
  ["canal", -173, 174, 0, 51],
  ["west quay", -246, -196, 0, 51],
  ["east quay", 195, 246, 0, 51],
  ["west rail", -315, -285, 28, 45],
  ["east rail", 285, 315, 28, 45],
]) {
  clearances[name] = new Box3(new Vector3(left, low, -50), new Vector3(right, high, 50));
}

const sites = bridgeLayout(22);
assert.equal(new Set(sites.map(site => site.block)).size, 15);
assert.equal(new Set(BRIDGE_STYLES).size, 15);
assert(sites.every(site => site.block >= 0 && site.block < 22 && site.z === -285));
const deck = bridgeDeck();
const mesh = new Mesh(deck);
const extent = DECK_HALF + RAMP;
for (const lane of [-6.5, -2.5, 2.5, 6.5]) {
  const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (let x = -extent + 1; x < extent; x += 3) {
    const y = roadHeight(x);
    down.ray.origin.set(x, y + 6, lane);
    const hit = down.intersectObject(mesh)[0];
    assert(hit && Math.abs(hit.point.y - y) < 0.08, `road at ${x},${lane}`);
  }
}
assert.equal(roadHeight(extent), STREET);
assert.equal(roadHeight(0), DECK);

const silhouettes = new Set();
for (const style of ["deck", ...BRIDGE_STYLES]) {
  const geometry = style === "deck" ? deck : bridgeGeometry(style);
  const profile = new Uint16Array(64);
  const strips = [[], []];
  const { position, aGround } = geometry.attributes;
  const indices = geometry.index.array;
  const triangle = new Triangle();
  for (let i = 0; i < indices.length; i += 3) {
    triangle.setFromAttributeAndIndices(position, indices[i], indices[i + 1], indices[i + 2]);
    for (const [name, box] of Object.entries(clearances)) {
      assert(!box.intersectsTriangle(triangle), `${style} intersects ${name}`);
    }
  }

  // CityGround IDs 8–12 are architectural lights. ID 13 marks the tower beacons.
  const lights = new Set();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const column = Math.floor((x + 320) / 10);
    if (column >= 0 && column < profile.length) profile[column] = Math.max(profile[column], position.getY(i));
    const kind = aGround.getX(i);
    if (kind < 8 || kind > 13) continue;
    const y = position.getY(i);
    if (kind === 13) lights.add("beacon");
    else if (y > 100) {

      lights.add("structure");
    } else if (Math.abs(position.getZ(i)) < 10 && Math.abs(y - roadHeight(x) - 9.65) < 1) lights.add("lamp");
    else if (Math.abs(y - 65) < 1) lights.add("deck");
    if (Math.abs(y-roadHeight(x)+1.1) < 0.8) strips[Number(position.getZ(i)>0)].push(x);
  }
  if (style === "deck") {
    assert(lights.has("lamp"));
  } else {
    assert.deepEqual(lights, new Set(["structure", "beacon", "deck"]), style);
    for (const strip of strips) assert(Math.min(...strip) <= -extent && Math.max(...strip) >= extent, style);
    silhouettes.add(profile.join(","));
  }
  geometry.dispose();
}
assert.equal(silhouettes.size, BRIDGE_STYLES.length);
console.log("PASS 15 distinct bridge profiles, lighting, road alignment and clearances");
