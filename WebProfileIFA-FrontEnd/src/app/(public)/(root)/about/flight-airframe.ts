import * as THREE from "three";

/**
 * The source mesh shares vertices across the control surfaces. Bend only the
 * trailing panels around hinges measured on this particular display mesh.
 */
const AIRFRAME = /* glsl */ `
uniform mat4 airframeBind, airframeUnbind;
uniform vec4 airframePanels;
uniform float airframeRudder;

vec2 hingeRotate(vec2 point, float angle) {
  float c = cos(angle), s = sin(angle);
  return mat2(c, s, -s, c) * point;
}

void poseAirframe(vec3 neutral, inout vec3 vertex, inout vec3 normal, float isNormal) {
  vec3 p = (airframeBind * vec4(neutral, 1.0)).xyz;
  float side = sign(p.x), span = abs(p.x);
  float wingHinge = 1.20 + 0.065 * (span - 2.3);
  float flapWeight = smoothstep(1.36, 1.75, span) * (1.0 - smoothstep(3.64, 3.82, span))
    * smoothstep(wingHinge - 0.06, wingHinge + 0.17, p.z) * (1.0 - smoothstep(2.89, 3.14, p.z));
  float tailWeight = smoothstep(0.88, 1.30, span) * smoothstep(3.09, 3.67, p.z)
    * (1.0 - smoothstep(0.27, 0.49, p.y));
  float pitch = (side < 0.0 ? airframePanels.x : airframePanels.y) * flapWeight
    + (side < 0.0 ? airframePanels.z : airframePanels.w) * tailWeight;
  float tailHinge = mix(3.35, 3.78, smoothstep(1.0, 2.5, span));
  vec2 pitchPivot = vec2(0.14, mix(wingHinge, tailHinge, smoothstep(2.9, 3.28, p.z)));
  float finHinge = 3.51 + (p.y - 0.32) * 0.27;
  float fin = smoothstep(0.38, 0.76, p.y) * smoothstep(0.86, 1.14, span)
    * (1.0 - smoothstep(1.78, 2.01, span)) * smoothstep(finHinge - 0.04, finHinge + 0.19, p.z);
  float yaw = airframeRudder * fin;
  vec2 yawPivot = vec2(side * (1.08 + (p.y - 0.28) * 0.34), finHinge);
  if (isNormal > 0.5) {
    normal.yz = hingeRotate(normal.yz, pitch);
    normal.xz = hingeRotate(normal.xz, yaw);
  } else {
    p.yz = pitchPivot + hingeRotate(p.yz - pitchPivot, pitch);
    p.xz = yawPivot + hingeRotate(p.xz - yawPivot, yaw);
    vertex = (airframeUnbind * vec4(p, 1.0)).xyz;
  }
}
`;

export function bindFlightAirframe(
  model: THREE.Object3D,
  panels: THREE.IUniform<THREE.Vector4>,
  rudder: THREE.IUniform<number>,
) {
  model.updateMatrixWorld(true);
  const candidates: THREE.Mesh[] = [];
  model.traverse(object => {
    if (object instanceof THREE.Mesh && !Array.isArray(object.material) &&
      (object.material.name === "skin" || object.material.name === "formation")) candidates.push(object);
  });
  for (const mesh of candidates) {
    const material = mesh.material as THREE.Material;
    const bind = { value: mesh.matrixWorld.clone() };
    const unbind = { value: bind.value.clone().invert() };
    material.customProgramCacheKey = () => "chase-airframe";
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        airframeBind: bind, airframeUnbind: unbind, airframePanels: panels, airframeRudder: rudder,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${AIRFRAME}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
          vec3 unusedAirframeVertex;
          poseAirframe(position, unusedAirframeVertex, objectNormal, 1.0);`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vec3 unusedAirframeNormal;
          poseAirframe(position, transformed, unusedAirframeNormal, 0.0);`);
    };
    material.needsUpdate = true;
  }
  return candidates.length;
}
