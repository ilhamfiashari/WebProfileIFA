// Run with node --experimental-strip-types scripts/test-city-bridges.mjs
import assert from "node:assert/strict";
import { Box3, Triangle, Vector3 } from "three";
import { BRIDGE_STYLES, bridgeGeometry, DECK, DECK_HALF } from "../src/app/(public)/(root)/about/city-bridges.ts";

const clearances = {
  traffic: new Box3(new Vector3(-DECK_HALF, DECK + 0.1, -8.6), new Vector3(DECK_HALF, DECK + 6, 8.6)),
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

assert.equal(new Set(BRIDGE_STYLES).size, 5);
const accents = new Set();
for (const style of BRIDGE_STYLES) {
  const geometry = bridgeGeometry(style);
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
    const kind = aGround.getX(i);
    if (kind < 8 || kind > 13) continue;
    const y = position.getY(i);
    if (kind === 13) lights.add("beacon");
    else if (y > 100) {
      accents.add(kind);
      lights.add("structure");
    } else if (y > 75 && Math.abs(position.getZ(i)) < 10) lights.add("lamp");
    else if (Math.abs(y - 65) < 1) lights.add("deck");
  }
  assert.deepEqual(lights, new Set(["lamp", "structure", "beacon", "deck"]), style);
  geometry.dispose();
}
assert.equal(accents.size, BRIDGE_STYLES.length);
console.log("PASS five bridge designs, lighting and traffic clearances");
