import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const moduleUrl = (name, imports = {}) => {
  const src = readFileSync(new URL(`../src/app/(public)/(root)/${name}.ts`, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  for (const [path, url] of Object.entries(imports)) {
    outputText = outputText.replace(JSON.stringify(path), JSON.stringify(url));
  }
  return "data:text/javascript;base64," + Buffer.from(outputText).toString("base64");
};

const { maneuvers, sampleMove } = await import(moduleUrl("robot-maneuvers"));
const { createMotionSound } = await import(moduleUrl("robot-motion-sound", {
  "./studio-audio": moduleUrl("studio-audio"),
}));

function renderScore(move, frames, enabled = true) {
  const cues = [];
  const sound = createMotionSound({
    getRobotEnabled: () => enabled,
    updateRobotMotor() {},
    updateRobot() {},
    playRobotMotion: (...args) => cues.push(args),
  });
  for (let i = 0; i <= frames; i++) {
    const frame = sampleMove(move, i / frames);
    // Drawing the same frame twice must not replay an accent.
    for (let repeat = 0; repeat < 2; repeat++) sound.update(frame, 0, 0, false, 0, 0, 0);
  }
  return cues;
}

const ids = new Set();
for (const [level, choices] of Object.entries(maneuvers)) {
  assert.equal(choices.length, 4);
  for (const move of choices) {
    ids.add(move.id);
    const frames = Array.from({ length: 101 }, (_, i) => sampleMove(move, i / 100));
    for (const f of frames) assert(f.joints.every(Number.isFinite));
    assert.equal(frames[0].weight, 0);
    assert.equal(frames[100].weight, 0);
    if (level === "2") assert(frames[48].y < -1, move.id);
    // Each arm and leg must articulate independently even in the middle
    // of a maneuver, when global translation/rotation is most noticeable.
    for (const index of [0, 2, 4, 6]) {
      const span = frames.slice(20, 81);
      const angles = span.map(f => f.joints[index]);
      assert(Math.max(...angles) - Math.min(...angles) > 12, move.id + " joint " + index);
      for (let i = 0; i <= 45; i++) {
        const variation = span.slice(i, i + 16).some(f =>
          Math.abs(f.joints[index] - span[i].joints[index]) +
          Math.abs(f.joints[index + 1] - span[i].joints[index + 1]) > 3);
        assert(variation, move.id + " static limb " + index + " at " + (i + 20) + "%");
      }
    }
    const cues = renderScore(move, 180);
    assert(cues.length >= 3);
    assert.deepEqual(renderScore(move, 24), cues, move.id + " skipped or repeated cues");
    assert.deepEqual(renderScore(move, 60, false), []);
  }
}
assert.equal(ids.size, 12);
console.log("PASS all 12 Panorama maneuvers, joint travel, cue timing and mute");
