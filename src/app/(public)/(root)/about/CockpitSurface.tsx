"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { WeatherScene } from "@/lib/local-weather";
import { dampFlight, flightScenery, FLIGHT_VIEW_HORIZON, projectAerialWater, type FlightCameraRig, type PilotState } from "./cockpit-flight";
import styles from "./AboutCockpit.module.css";
import type { FrameClock, FrameInfo } from "../render-clock";
import { FLIGHT_STAGE } from "./use-pilot-flight";

const vertex = `attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}`;
const fragment = `
precision highp float;
uniform vec2 resolution;
uniform float time, travel, altitude, night, dusk, vanish, density, presence, immersion, horizon, storm;
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
float fbm(vec2 p){
  float n=0.,a=.54;
  mat2 turn=mat2(.8,-.6,.6,.8);
  for(int i=0;i<4;i++){n+=noise(p)*a;p=turn*p*2.07+13.7;a*=.48;}
  return n;
}
vec3 seaNormal(vec2 p,float footprint){
  vec2 slope=vec2(0.);
  // Seeded, incommensurate wind-wave spectrum. Unresolved short waves contribute
  // no oversized highlights: a metre-scale ripple cannot span a cruise pixel.
  for(int i=0;i<14;i++){
    float seed=float(i)+1.;
    float r=hash(vec2(seed,17.));
    float wavelength=18.+pow(r,1.5)*290.;
    float angle=-.6+(hash(vec2(seed,43.))-.5)*2.8;
    vec2 direction=vec2(cos(angle),sin(angle));
    float k=6.2831853/wavelength;
    float amplitude=.12+pow(r,1.2)*1.35;
    float filter=1.-smoothstep(wavelength*.2,wavelength*.75,footprint);
    float phase=dot(p,direction)*k-sqrt(9.81*k)*time+hash(vec2(seed,91.))*6.283
      +(noise(p*.0011+seed*7.+time*.007)-.5)*2.;
    float envelope=.65+.35*noise(p*.0008+seed*13.);
    slope+=direction*cos(phase)*k*amplitude*filter*envelope;
  }
  return normalize(vec3(-slope.x,1.,-slope.y));
}
float cloudTop(vec2 p){
  // Metres: broad banks and smaller cauliflower tops, never one flat sheet.
  vec2 q=p*.00042;
  vec2 warp=vec2(noise(q*.7),noise(q*.7+19.))*1.7;
  float bank=fbm(q*.38+warp);
  float billow=fbm(q*1.6+warp*.65);
  return min(9050.,5300.+bank*4200.+billow*800.);
}
void main(){
  vec2 uv=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);
  float eyeHeight=max(304.8,altitude*.3048);
  float focal=resolution.x*.72;
  vec3 ray=normalize(vec3((uv.x-vanish)*resolution.x/focal,
    (horizon-uv.y)*resolution.y/focal,1.));
  vec3 eye=vec3(0.,eyeHeight,travel*.55);
  float oceanAlpha=smoothstep(.485,.58,uv.y);
  vec3 water=vec3(0.);
  if(oceanAlpha>0.){
  float range=eyeHeight/max(.012,-ray.y);
  vec2 p=(eye+ray*range).xz;
  float footprint=range/focal;
  vec3 normal=seaNormal(p,footprint);
  vec3 light=normalize(vec3(-.25,.65,.72));
  vec3 view=-ray;
  float diffuse=max(0.,dot(normal,light));
  float spec=pow(max(0.,dot(normal,normalize(light+view))),80.);
  float fresnel=.025+.4*pow(1.-max(0.,dot(normal,view)),5.);
  float swell=noise(p*.006+vec2(time*.018,-time*.012));
  float shadow=fbm(p*.00014+vec2(time*.002,0.));
  vec3 deep=mix(vec3(.012,.12,.21),vec3(.025,.24,.34),diffuse*.65+swell*.08);
  vec3 sky=mix(vec3(.35,.54,.69),vec3(.6,.44,.36),dusk*.55);
  water=mix(deep,sky,fresnel)+vec3(.82,.88,.91)*spec*.12;
  // Shadows are broad and soft at this altitude; no sharp stamped foam patches.
  water*=.91+shadow*.14;
  float haze=1.-exp(-range*.000011);
  water=mix(water,sky*.79,clamp(haze,0.,.72));
  water=mix(water,water*vec3(1.16,.9,.81),dusk*.4);
  water=mix(water,vec3(.008,.025,.055)+water*.18+vec3(.25,.34,.48)*spec*.2,night);
  }
  // Integrate soft depth through a height-varying cloud bank. Unlike a displaced
  // sheet, this has no hard contour/mesh ridges when flying near its top.
  float approach=smoothstep(horizon+.018,horizon+.1,uv.y);
  float deckAlpha=0.; vec3 cloud=vec3(0.);
  if(approach>0. && presence>0. && ray.y<-.001){
    float start=max(0.,(eyeHeight-9400.)/-ray.y);
    float end=max(start,(eyeHeight-5400.)/-ray.y);
    float stepSize=min(12000.,(end-start)/18.);
    float transmit=1.;
    vec3 accumulated=vec3(0.);
    float jitter=hash(floor(gl_FragCoord.xy))*.7;
    for(int i=0;i<18;i++){
      float t=start+(float(i)+jitter)*stepSize;
      vec3 p=eye+ray*t;
      float top=cloudTop(p.xz);
      float penetration=top-p.y;
      float mass=smoothstep(-100.,650.,penetration);
      if(mass<.001)continue;
      float pockets=mix(.8,1.,noise(p.xz*.001+p.y*.0003));
      float opacity=1.-exp(-mass*pockets*stepSize*.0014);
      float neighbor=cloudTop(p.xz+vec2(-450.,-180.));
      float shadow=smoothstep(-100.,700.,neighbor-p.y-380.);
      float lighting=(.5+.48*exp(-max(0.,penetration)*.0011))*(1.-shadow*.3);
      vec3 lit=mix(vec3(.49,.6,.72),vec3(1.,.995,.97),lighting);
      lit=mix(lit,vec3(.73,.82,.9),min(.5,t*.000003));
      accumulated+=lit*opacity*transmit;
      transmit*=1.-opacity;
      if(transmit<.01)break;
    }
    cloud=accumulated/max(.0001,1.-transmit);
    cloud=mix(cloud,cloud*vec3(1.08,.85,.72),dusk*.65);
    cloud=mix(cloud,cloud*vec3(.2,.28,.4),night);
    cloud=mix(cloud,cloud*.48,storm);
    vec2 coveragePoint=(eye+ray*(start+stepSize*3.)).xz;
    float coverage=mix(smoothstep(.5-density*.4,.66-density*.4,noise(coveragePoint*.00025)),1.,smoothstep(.65,.85,density)*.98);
    deckAlpha=approach*coverage*(1.-transmit)*presence*(1.-immersion*.92)*min(1.,density*1.22);
  }
  float alpha=deckAlpha+oceanAlpha*(1.-deckAlpha);
  vec3 color=(cloud*deckAlpha+water*oceanAlpha*(1.-deckAlpha))/max(.0001,alpha);
  gl_FragColor=vec4(color,alpha);
}`;

/** Altitude-scaled aerial ocean and height-varying cloud banks. */
export function CockpitSurface({ running, night, dusk, flightRef, densityRef, densityValue, camera, scene, clock, cameraRef }: {
  running: boolean; night: boolean; dusk: boolean; flightRef: RefObject<PilotState>; clock: FrameClock;
  cameraRef?: RefObject<FlightCameraRig>;
  densityRef: RefObject<number>; camera: "fps" | "tps"; scene: WeatherScene;
  densityValue: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    densityRef.current = densityValue / 100;
    redraw.current?.();
  }, [densityValue, densityRef]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const gl = element.getContext("webgl", { alpha: true, antialias: false,
      premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) { element.dataset.oceanRenderer = "fallback"; return; }
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { gl.deleteShader(shader); return null; }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram(), buffer = gl.createBuffer();
    if (!vs || !fs || !program || !buffer) {
      if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs);
      if (program) gl.deleteProgram(program); if (buffer) gl.deleteBuffer(buffer);
      element.dataset.oceanRenderer = "fallback"; return;
    }
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteProgram(program); gl.deleteBuffer(buffer);
      element.dataset.oceanRenderer = "fallback"; return;
    }
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(["resolution","time","travel","altitude","night","dusk","vanish","density","presence","immersion","horizon","storm"]
      .map(name => [name, gl.getUniformLocation(program, name)]));
    let vanish = .68;
    let density = densityRef.current, lastTime = flightRef.current.elapsed;
    element.dataset.oceanRenderer = "webgl";
    const draw = (frame?: FrameInfo) => {
      if (gl.isContextLost()) return;
      const pilot = flightRef.current;
      const scenery = flightScenery(pilot);
      density = running ? dampFlight(density, densityRef.current, Math.max(0, pilot.elapsed-lastTime)*.5) : densityRef.current;
      lastTime = pilot.elapsed;
      gl.uniform2f(uniforms.resolution, element.width, element.height);
      gl.uniform1f(uniforms.time, pilot.elapsed);
      gl.uniform1f(uniforms.travel, scenery.travel);
      gl.uniform1f(uniforms.altitude, pilot.altitude);
      gl.uniform1f(uniforms.night, night ? 1 : 0); gl.uniform1f(uniforms.dusk, dusk ? 1 : 0);
      gl.uniform1f(uniforms.density, density);
      gl.uniform1f(uniforms.presence, scenery.cloudPresence);
      gl.uniform1f(uniforms.immersion, scenery.cloudImmersion);
      const horizon = cameraRef?.current.horizon ?? FLIGHT_VIEW_HORIZON[camera];
      gl.uniform1f(uniforms.horizon, horizon);
      gl.uniform1f(uniforms.storm, scene === "storm" ? 1 : 0);
      gl.uniform1f(uniforms.vanish, vanish); gl.drawArrays(gl.TRIANGLES, 0, 6);
      // Diagnostics only, at most four times per second while flying.
      if (frame && !frame.report) return;
      element.dataset.surfaceDistance = pilot.opticalDistance.toFixed(2);
      element.dataset.flightTime = pilot.elapsed.toFixed(2);
      element.dataset.density = density.toFixed(4);
      element.dataset.cloudPresence = scenery.cloudPresence.toFixed(4);
      element.dataset.cloudImmersion = scenery.cloudImmersion.toFixed(4);
      const aerial = projectAerialWater(pilot.altitude, element.width, element.height, horizon);
      element.dataset.waterRange = aerial.range.toFixed(1);
      element.dataset.waterFootprint = aerial.footprint.toFixed(2);
    };
    redraw.current = draw;
    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 1.25);
      element.width = Math.max(1, Math.min(1100, Math.round(element.clientWidth * ratio)));
      element.height = Math.max(1, Math.round(element.width * element.clientHeight / Math.max(1, element.clientWidth)));
      vanish = parseFloat(getComputedStyle(element).getPropertyValue("--flight-vanish-x")) || .68;
      gl.viewport(0, 0, element.width, element.height); draw();
    };
    const lost = (event: Event) => { event.preventDefault(); element.dataset.oceanRenderer = "fallback"; };
    element.addEventListener("webglcontextlost", lost);
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    // Presented by the shared flight clock, on the same vsync as the pilot state.
    const removeStage = clock.add(FLIGHT_STAGE.ocean, draw);
    return () => {
      removeStage(); observer.disconnect();
      element.removeEventListener("webglcontextlost", lost);
      gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
      redraw.current = null;
    };
  }, [running, night, dusk, flightRef, densityRef, camera, scene, clock, cameraRef]);
  return <canvas ref={canvas} className={styles.surfaceMotion} aria-hidden="true" data-moving-water />;
}
