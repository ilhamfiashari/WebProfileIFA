import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/app/(public)/(root)/studio-globe-motion.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { advanceGlobeRotation } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

assert.equal(advanceGlobeRotation(1, 0), 1, "A static redraw leaves the globe in place");
assert(Math.abs(advanceGlobeRotation(0, 60) - Math.PI * 2) < 1e-10, "The globe completes one revolution in 60 seconds");
assert(Math.abs(advanceGlobeRotation(0, 1) - advanceGlobeRotation(advanceGlobeRotation(0, 0.4), 0.6)) < 1e-10, "Rotation is independent of frame rate");
console.log("PASS studio globe rotation");
