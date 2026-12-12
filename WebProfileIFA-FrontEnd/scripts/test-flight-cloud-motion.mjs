import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = readFileSync(
  new URL("../src/app/(public)/(root)/about/flight-cloud-motion.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { cityCloudDepth, CITY_CLOUD_RANGE, celestialOverscanScale } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
for (const seed of [1200, 5000, 18000, 30000]) {
  const far = cityCloudDepth(seed, 0),
    near = cityCloudDepth(seed, 500);
  assert.equal(near - far, 500, "Scenery approaches +Z as the aircraft advances toward -Z");
  assert(1 / -near > 1 / -far, "Perspective cloud size grows on approach");
}
assert(
  cityCloudDepth(33000, 1600) > 0,
  "A passed cloud continues behind the observer before recycling",
);
for (const travel of [0, 100, 36500, 1234567, -200]) {
  const depth = cityCloudDepth(1234, travel);
  assert(depth >= -CITY_CLOUD_RANGE.far && depth < CITY_CLOUD_RANGE.near);
}
for (const cover of [1.22, 1.4, 1.8, 2.4, 3.2])
  assert(
    Math.abs(cover * celestialOverscanScale(cover) - 1.22) < 1e-12,
    "Bank overscan cannot magnify or translate celestial framing",
  );
console.log(
  "PASS cloud approach, foreground expansion, passing behind, invisible wrap bounds and bank-independent celestial size.",
);

// Check the production volume field on the CPU. Shader compilation is checked in Chrome.
const THREE = await import("three");
const { pathToFileURL } = await import("node:url");
const { createRequire } = await import("node:module");
const require = createRequire(import.meta.url);
const threeModule = pathToFileURL(
  require.resolve("three").replace("/build/three.cjs", "/build/three.module.js"),
).href;
const volumeSource = readFileSync(
  new URL("../src/app/(public)/(root)/about/flight-clouds.ts", import.meta.url),
  "utf8",
);
const motionUrl = `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`;
const densitySource = readFileSync(
  new URL("../src/app/(public)/(root)/about/cloud-density.ts", import.meta.url),
  "utf8",
);
const densityJs = ts.transpileModule(densitySource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const densityUrl = `data:text/javascript;base64,${Buffer.from(densityJs).toString("base64")}`;
const densityModule = await import(densityUrl);
const density = densityModule.createCloudDensity();
const side = densityModule.CLOUD_VOLUME_SIZE,
  variantSize = side ** 3;
assert.equal(density.length, variantSize * densityModule.CLOUD_VOLUME_VARIANTS);
for (let variant = 0; variant < densityModule.CLOUD_VOLUME_VARIANTS; variant++) {
  const slice = density.slice(variant * variantSize, (variant + 1) * variantSize);
  assert(
    slice.some((value) => value > 200),
    "Each bank has a dense core",
  );
  assert(
    slice.some((value) => value > 0 && value < 50),
    "Each bank retains thin turbulent edges",
  );
  if (variant)
    assert.notDeepEqual(slice, density.slice(0, variantSize), "Independent cloud silhouettes");
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      assert.equal(slice[y * side + x], 0, "Near face is transparent");
      assert.equal(slice[((side - 1) * side + y) * side + x], 0, "Far face is transparent");
    }
}
console.log(
  "PASS distinct cumulus volumes, dense cores, fine edges and invisible volume boundaries.",
);
const volumeJs = ts
  .transpileModule(volumeSource, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  .outputText.replace('from "three"', `from ${JSON.stringify(threeModule)}`)
  .replace(
    /import \{ ATMOSPHERE_GLSL \} from "\.\/atmosphere-shaders";/,
    'const ATMOSPHERE_GLSL = "";',
  )
  .replace('from "./cloud-density"', `from ${JSON.stringify(densityUrl)}`)
  .replace('from "./flight-cloud-motion"', `from ${JSON.stringify(motionUrl)}`);
const { createCloudLayer } = await import(
  `data:text/javascript;base64,${Buffer.from(volumeJs).toString("base64")}`
);
const field = createCloudLayer({ atmoCloud: { value: new THREE.Vector4(0.9, 0, 0, 2600) } });
const random = (n) => {
  const x = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};
const crossing = CITY_CLOUD_RANGE.far - random(2) * (CITY_CLOUD_RANGE.far + CITY_CLOUD_RANGE.near);
field.update(crossing, 0, 1, 0, new THREE.Vector3(0, 914.4, 0));
assert(field.immersion > 0.5, "Entering a low cloud builds a soft veil over the aircraft");
const snapshot = Array.from(field.mesh.geometry.getAttribute("iPos").array);
field.update(crossing, 0, 1, 0, new THREE.Vector3(0, 914.4, 0));
assert.deepEqual(
  Array.from(field.mesh.geometry.getAttribute("iPos").array),
  snapshot,
  "Paused travel does not animate the volume",
);
field.update(crossing, 0, 1, 0, new THREE.Vector3(0, 15000, 0));
assert.equal(field.immersion, 0, "Flying clear of cloud altitude removes the veil");
field.dispose();
console.log(
  "PASS actual cloud-volume entry, altitude clearance, deterministic pause and disposal.",
);
