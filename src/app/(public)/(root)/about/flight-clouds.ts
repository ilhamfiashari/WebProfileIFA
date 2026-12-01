import * as THREE from "three";
import { createCloudDensity, createCloudDensitySteps, CLOUD_VOLUME_SIZE, CLOUD_VOLUME_VARIANTS } from "./cloud-density";
import { ATMOSPHERE_GLSL, type AtmosphereUniforms } from "./atmosphere-shaders";
import { CITY_CLOUD_RANGE as RANGE, cityCloudDepth, FLIGHT_MOON } from "./flight-cloud-motion";

/** World-space clouds: a close density volume and distant photographic detail. */
const COUNT = 38;
// The coast can be viewed in any direction. Two periods fit its 96 km terrain tile.
const COAST_SPAN = 48000;
const wrapCoast = (d: number) => d - Math.round(d / COAST_SPAN) * COAST_SPAN;
const hash = (n: number) => {
  const x = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};

const VERTEX = /* glsl */ `
attribute vec3 iPos;
attribute vec4 iData;
attribute float iDepth;
varying vec3 vWorld, vCenter, vSize;
varying float vAlpha, vSeed;
void main(){
  vSize=vec3(iData.x,iData.y,iDepth);
  vCenter=iPos; vAlpha=iData.w; vSeed=iData.z;
  vWorld=iPos+position*vSize;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

const FRAGMENT = /* glsl */ `
uniform highp sampler3D cloudNoise;
uniform mat4 projectionMatrix;
uniform int cloudSteps;
uniform float cloudAtlasReady;
varying vec3 vWorld, vCenter, vSize;
varying float vAlpha, vSeed;
${ATMOSPHERE_GLSL}
float mass(vec3 p){
  // Wind shears the crown more than the condensation base. The light rays
  // sample the same evolving shape as the viewing ray.
  float time=atmoSky.w*.038+vSeed;
  float loft=smoothstep(-.75,.8,p.y);
  p.x+=loft*(sin(time+p.y*2.8+p.z)*.082+sin(time*.63+p.z*3.)*.034);
  p.z+=loft*cos(time*.71+p.x*2.-p.y)*.055;
  if(max(max(abs(p.x),abs(p.y)),abs(p.z))>.99)return 0.;
  // Independent morphology per bank; trilinear filtering preserves wispy edges.
  float variant=mod(floor(vSeed),${CLOUD_VOLUME_VARIANTS}.);
  vec3 uv=p*.5+.5;
  uv.xy=uv.xy*(${CLOUD_VOLUME_SIZE - 1}./${CLOUD_VOLUME_SIZE}.)+.5/${CLOUD_VOLUME_SIZE}.;
  uv.z=(variant*${CLOUD_VOLUME_SIZE}.+.5+uv.z*${CLOUD_VOLUME_SIZE - 1}.)/${CLOUD_VOLUME_SIZE * CLOUD_VOLUME_VARIANTS}.;
  return texture(cloudNoise,uv).r;
}
void main(){
  vec3 ray=normalize(vWorld-cameraPosition);
  vec3 inverse=1./mix(vec3(.00001),ray,step(vec3(.00001),abs(ray)));
  vec3 a=(vCenter-vSize*.5-cameraPosition)*inverse;
  vec3 b=(vCenter+vSize*.5-cameraPosition)*inverse;
  vec3 lo=min(a,b),hi=max(a,b);
  float enter=max(max(lo.x,lo.y),lo.z),leave=min(min(hi.x,hi.y),hi.z);
  float nearPlane=projectionMatrix[3][2]/(projectionMatrix[2][2]-1.);
  float start=max(enter,nearPlane/max(-(viewMatrix*vec4(ray,0.)).z,.001));
  if(leave<=start)discard;
  // Back faces also cover the eye while inside a cloud. Test depth at entry,
  // rather than at the far face, so a foreground cloud can veil a distant tower.
  vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+ray*start,1.);
  gl_FragDepth=clamp(clip.z/clip.w*.5+.5,0.,1.);
  float stepLength=(leave-start)/float(cloudSteps);
  float jitter=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
  float transmission=1.;vec3 sum=vec3(0.);
  vec3 moon=normalize(vec3(${FLIGHT_MOON.x},${FLIGHT_MOON.y},${FLIGHT_MOON.z}.));
  vec3 light=normalize(mix(atmoSunDir,moon,atmoPhase.y));
  vec3 lightStep=light/vSize*220.;
  for(int i=0;i<32;i++){
    if(i>=cloudSteps||transmission<.015)break;
    float range=start+(float(i)+.25+jitter*.5)*stepLength;
    vec3 p=(cameraPosition+ray*range-vCenter)/vSize*2.;
    float density=mass(p);
    if(density<.001)continue;
    float shadow=mass(p+lightStep)*.38+mass(p+lightStep*2.4)*.37+mass(p+lightStep*5.6)*.25;
    float skyFill=smoothstep(-.65,.65,p.y);
    float sunlit=.12*skyFill+exp(-shadow*3.7)*(.53+.35*skyFill);
    vec3 color=mix(atmoCloudShade,atmoCloudLit,sunlit);
    color+=vec3(.025,.036,.055)*atmoPhase.y*sunlit;
    float forward=pow(max(dot(ray,light),0.),5.);
    color+=mix(atmoSunColor*.055,vec3(.08,.11,.16),atmoPhase.y)*forward*(1.-density);
    color+=vec3(.6,.66,.85)*atmoFlash.w*.5;
    float opacity=1.-exp(-density*stepLength*.0024);
    sum+=color*opacity*transmission;
    transmission*=1.-opacity;
  }
  float detail=smoothstep(5000.,11000.,distance(cameraPosition,vCenter));
  float alpha=(1.-transmission)*vAlpha*(1.-detail*cloudAtlasReady);
  if(alpha<.003)discard;
  vec3 color=sum/max(1.-transmission,.001);
  vec3 rel=ray*max(start,1.);
  float haze=1.-exp(-atmoOptical(atmoEyeHeight,rel.y,length(rel)));
  color=mix(color,atmoFogColor(ray),haze);
  gl_FragColor=vec4(color,alpha*(1.-haze*.4));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Photographic microstructure for far banks; the volume takes over before entry.
// Both representations have the same world-space depth, wind and perspective.
const DETAIL_VERTEX = /* glsl */ `
attribute vec3 iPos;
attribute vec4 iData;
varying vec2 vUv;
varying vec3 vCenter;
varying float vAlpha, vSeed;
void main(){
  vUv=uv;vCenter=iPos;vAlpha=iData.w;vSeed=iData.z;
  vec3 facing=normalize(cameraPosition-iPos);
  vec3 right=normalize(vec3(facing.z+1e-6,0.,-facing.x));
  vec3 up=cross(facing,right);
  vec3 world=iPos+right*position.x*iData.x+up*position.y*iData.y*1.35;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const DETAIL_FRAGMENT = /* glsl */ `
uniform sampler2D cloudAtlas;
uniform float cloudAtlasReady;
varying vec2 vUv;
varying vec3 vCenter;
varying float vAlpha, vSeed;
${ATMOSPHERE_GLSL}
void main(){
  float range=distance(cameraPosition,vCenter);
  float detail=smoothstep(5000.,11000.,range)*cloudAtlasReady;
  if(detail*vAlpha<.002)discard;
  float variant=mod(floor(vSeed),4.);
  vec2 tile=vec2(mod(variant,2.),1.-floor(variant/2.));
  vec2 uv=vUv;
  float time=atmoSky.w*.038+vSeed;
  float edge=16.*uv.x*(1.-uv.x)*uv.y*(1.-uv.y);
  uv+=edge*vec2(.014*sin(time+uv.y*5.),.009*cos(time*.71+uv.x*6.));
  vec4 cloud=texture2D(cloudAtlas,(tile+clamp(uv,.001,.999))*.5);
  if(cloud.a<.004)discard;
  float luminance=dot(cloud.rgb,vec3(.2126,.7152,.0722));
  vec3 color=mix(atmoCloudShade*.85,atmoCloudLit*1.04,smoothstep(.04,.86,luminance));
  vec3 rel=vCenter-cameraPosition,ray=normalize(rel);
  float haze=1.-exp(-atmoOptical(atmoEyeHeight,rel.y,range));
  color=mix(color,atmoFogColor(ray),haze*.72);
  color+=vec3(.6,.66,.85)*atmoFlash.w*.5;
  gl_FragColor=vec4(color,cloud.a*detail*vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function buildCloudLayer(
  densityData: Uint8Array,
  uniforms: AtmosphereUniforms,
  invalidate?: () => void,
  coastal = false,
) {
  const texture = new THREE.Data3DTexture(
    densityData,
    CLOUD_VOLUME_SIZE,
    CLOUD_VOLUME_SIZE,
    CLOUD_VOLUME_SIZE * CLOUD_VOLUME_VARIANTS,
  );
  texture.format = THREE.RedFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  const clouds = Array.from({ length: COUNT }, (_, i) => ({
    x: coastal ? wrapCoast(6200 + i * 18334 + hash(i + 1) * 1800) : Math.sign(hash(i + 1) - 0.5) * Math.abs(hash(i + 1) * 2 - 1) ** 1.7 * RANGE.x,
    z: coastal ? wrapCoast(-17200 - i * 9940 + hash(i + 2) * 2100) : hash(i + 2) * (RANGE.far + RANGE.near),
    base: 760 + hash(i + 5) * 1350,
    width: 1350 + hash(i + 3) * 2450,
    depth: 900 + hash(i + 9) * 1800,
    height: (580 + hash(i + 7) * 870) * (Math.floor(hash(i + 15) * 37) % 4 === 1 ? 1.32 : 1.05),
    threshold: coastal ? i / COUNT : hash(i + 13),
    seed: hash(i + 15) * 37,
  }));
  const box = new THREE.BoxGeometry(1, 1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = box.index;
  geometry.setAttribute("position", box.getAttribute("position"));
  const positions = new Float32Array(COUNT * 3),
    data = new Float32Array(COUNT * 4),
    depths = new Float32Array(COUNT);
  const iPos = new THREE.InstancedBufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const iData = new THREE.InstancedBufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage);
  const iDepth = new THREE.InstancedBufferAttribute(depths, 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("iPos", iPos);
  geometry.setAttribute("iData", iData);
  geometry.setAttribute("iDepth", iDepth);
  const steps = { value: 16 },
    ready = { value: 0 };
  let disposed = false;
  const atlas =
    typeof document === "undefined"
      ? new THREE.Texture()
      : new THREE.TextureLoader().load("/images/about/cumulus-atlas.webp", () => {
          if (disposed) return;
          ready.value = 1;
          invalidate?.();
        });
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    name: "CloudVolumes",
    uniforms: {
      ...uniforms,
      cloudNoise: { value: texture },
      cloudSteps: steps,
      cloudAtlasReady: ready,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const plane = new THREE.PlaneGeometry(1, 1);
  const detailGeometry = new THREE.InstancedBufferGeometry();
  detailGeometry.index = plane.index;
  detailGeometry.setAttribute("position", plane.getAttribute("position"));
  detailGeometry.setAttribute("uv", plane.getAttribute("uv"));
  detailGeometry.setAttribute("iPos", iPos);
  detailGeometry.setAttribute("iData", iData);
  const detailMaterial = new THREE.ShaderMaterial({
    name: "DistantCumulus",
    uniforms: { ...uniforms, cloudAtlas: { value: atlas }, cloudAtlasReady: ready },
    vertexShader: DETAIL_VERTEX,
    fragmentShader: DETAIL_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const detailMesh = new THREE.Mesh(detailGeometry, detailMaterial);
  detailMesh.frustumCulled = false;
  detailMesh.renderOrder = 1.9;
  const order = Int16Array.from({ length: COUNT }, (_, i) => i);
  const z = new Float32Array(COUNT),
    x = new Float32Array(COUNT),
    rangeSquared = new Float32Array(COUNT),
    alpha = new Float32Array(COUNT);
  let immersion = 0;
  const update = (
    travel: number,
    drift: number,
    cumulus: number,
    storm: number,
    camera?: THREE.Vector3,
    samples = 16,
    lateralTravel = 0,
  ) => {
    steps.value = samples;
    for (let i = 0; i < COUNT; i++) {
      if (coastal) {
        const c = clouds[i];
        x[i] = wrapCoast(c.x + drift - lateralTravel);
        z[i] = wrapCoast(c.z + travel);
        rangeSquared[i] = x[i] * x[i] + z[i] * z[i];
        const edge = 1 - THREE.MathUtils.smoothstep(rangeSquared[i], 20500 ** 2, 23800 ** 2);
        alpha[i] = edge * THREE.MathUtils.smoothstep(cumulus - c.threshold, 0, .025);
        continue;
      }
      z[i] = cityCloudDepth(clouds[i].z, travel);
      x[i] =
        ((((clouds[i].x + drift + RANGE.x) % (2 * RANGE.x)) + 2 * RANGE.x) % (2 * RANGE.x)) -
        RANGE.x;
      const far = THREE.MathUtils.smoothstep(z[i], -RANGE.far, -RANGE.far + 7000);
      const behind = 1 - THREE.MathUtils.smoothstep(z[i], RANGE.near - 700, RANGE.near);
      const edge = THREE.MathUtils.smoothstep(RANGE.x - Math.abs(x[i]), 0, 2500);
      alpha[i] =
        far *
        behind *
        edge *
        THREE.MathUtils.smoothstep(cumulus - clouds[i].threshold * 0.92, 0, 0.2);
    }
    order.sort(coastal ? (a, b) => rangeSquared[b] - rangeSquared[a] : (a, b) => z[a] - z[b]);
    const ceilingDrop = uniforms.atmoCloud.value.x * 520 + storm * 350;
    let count = 0;
    immersion = 0;
    for (const i of order) {
      if (alpha[i] < 0.002) continue;
      const c = clouds[i],
        height = c.height * (1 + storm * 0.45),
        y = Math.max(480, c.base - ceilingDrop) + height * 0.5;
      positions[count * 3] = x[i];
      positions[count * 3 + 1] = y;
      positions[count * 3 + 2] = z[i];
      data[count * 4] = c.width;
      data[count * 4 + 1] = height;
      data[count * 4 + 2] = c.seed;
      data[count * 4 + 3] = alpha[i];
      depths[count] = c.depth;
      if (camera) {
        const dx = (camera.x - x[i]) / (c.width * 0.5),
          dy = (camera.y - y) / (height * 0.5),
          dz = (camera.z - z[i]) / (c.depth * 0.5);
        const distance = Math.hypot(dx, dy, dz);
        immersion = Math.max(
          immersion,
          (1 - THREE.MathUtils.smoothstep(distance, 0.2, 1)) * alpha[i],
        );
      }
      count++;
    }
    geometry.instanceCount = detailGeometry.instanceCount = count;
    iPos.needsUpdate = iData.needsUpdate = iDepth.needsUpdate = true;
  };
  return {
    mesh,
    detailMesh,
    update,
    get immersion() {
      return immersion;
    },
    rebake() {
      texture.needsUpdate = true;
      atlas.needsUpdate = true;
    },
    dispose() {
      disposed = true;
      geometry.dispose();
      box.dispose();
      material.dispose();
      texture.dispose();
      detailGeometry.dispose();
      plane.dispose();
      detailMaterial.dispose();
      atlas.dispose();
    },
  };
}

export function createCloudLayer(uniforms: AtmosphereUniforms, invalidate?: () => void, coastal = false) {
  return buildCloudLayer(createCloudDensity(), uniforms, invalidate, coastal);
}

/** Sliced generator version of `createCloudLayer`: builds/reuses the 3D cumulus volume without blocking a frame. */
export function* createCloudLayerSteps(
  uniforms: AtmosphereUniforms,
  invalidate?: () => void,
  coastal = false,
): Generator<undefined, ReturnType<typeof buildCloudLayer>, unknown> {
  const densityData = yield* createCloudDensitySteps();
  return buildCloudLayer(densityData, uniforms, invalidate, coastal);
}
