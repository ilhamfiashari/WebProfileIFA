import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Exercise the production projection without a test runner or browser dependency.
const source = readFileSync(new URL('../src/app/(public)/(root)/about/cockpit-flight.ts', import.meta.url), 'utf8');
const solarSource = readFileSync(new URL('../src/lib/solar-phase.ts', import.meta.url), 'utf8');
const solarCompiled = ts.transpileModule(solarSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const solarModule = `data:text/javascript;base64,${Buffer.from(solarCompiled).toString('base64')}`;
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText.replace('"@/lib/solar-phase"', JSON.stringify(solarModule));
const { advanceFlightCloud, projectFlightCloud, createFlightClouds, cockpitPhase, createPilotState, advancePilot, leadFromPilot, dampFlight, dampAttitude, flightScenery, flightControlSurfaces, flightCloudFade, flightExhaust, flightOpticalSpeed, flightManeuverPose, MANEUVER_LABELS, MANEUVER_SECONDS, projectAerialWater, FLIGHT_VIEW_HORIZON, FLIGHT_CLOUD_DEPTH, FLIGHT_CLOUDS, FLIGHT_LIMITS, FLIGHT_DEFAULTS } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

for (const x of [-750, -200, 0, 200, 750]) {
 const start = { x, y: 140, z: 1600, width: 500, opacity: .6 };
 const near = advanceFlightCloud(start, 5);
 assert.equal(near.x, start.x, 'No sideways translation in world space');
 assert.equal(near.y, start.y, 'No vertical translation in world space');
 assert(near.z < start.z, 'Depth approaches the camera');
 const a = projectFlightCloud(start, 1200, 440);
 const b = projectFlightCloud(near, 1200, 440);
 assert(b.width > a.width, 'Approaching clouds grow rather than shrink');
 assert(b.y > a.y, 'Clouds below the horizon flow toward the foreground');
 assert(Math.abs(b.x - 768) >= Math.abs(a.x - 768), 'Projection expands away from the vanishing point');
}
const clouds = createFlightClouds(42);
assert(clouds.every(c=>c.y>=c.width*(276/840)/2), 'Cloud tops, not just their centers, sit below the forward viewing corridor');
assert(Math.abs(projectFlightCloud({x:0,y:0,z:1000,width:500,opacity:1},1200,440,.68).x - 816) < 1e-8,'Desktop vanishing point matches integrated cockpit optical center');
assert.equal(projectFlightCloud({x:0,y:0,z:1000,width:500,opacity:1},1000,440,.543).x,543,'Responsive vanishing point follows transparent-margin crop');
assert.deepEqual(clouds, createFlightClouds(42), 'Deterministic initial field');
for (const cloud of clouds) {
 for (const seconds of [0, 1, 60, 3600]) {
  const next = advanceFlightCloud(cloud, seconds);
  assert(next.z >= FLIGHT_CLOUD_DEPTH.near && next.z < FLIGHT_CLOUD_DEPTH.far, 'Recycled cloud stays ahead of camera');
  assert(Number.isFinite(projectFlightCloud(next, 390, 230).width));
 }
}
const seed = clouds[4];
const oneStep = advanceFlightCloud(seed, 1);
let sixtySteps = seed;
for (let i = 0; i < 60; i++) sixtySteps = advanceFlightCloud(sixtySteps, 1 / 60);
assert(Math.abs(oneStep.z - sixtySteps.z) < 1e-8, 'Frame-rate independent speed');
console.log('PASS forward projection, foreground expansion, no lateral drift, recycling, deterministic field and frame-rate independent speed');

for (const [hour, expected] of [[0,'night'],[5,'dawn'],[6,'dawn'],[8,'morning'],[12,'day'],[16,'afternoon'],[17,'dusk'],[18,'dusk'],[23,'night']]) {
 assert.equal(cockpitPhase('auto', hour), expected);
}
for (const phase of ['dawn','morning','day','afternoon','dusk','night']) assert.equal(cockpitPhase(phase, 12), phase);
const rise=Date.parse('2026-10-24T22:40:00Z'),set=Date.parse('2026-10-25T10:50:00Z');
for(const [iso,phase] of [['2026-10-24T21:00:00Z','night'],['2026-10-24T22:30:00Z','dawn'],['2026-10-25T01:00:00Z','morning'],['2026-10-25T05:00:00Z','day'],['2026-10-25T09:00:00Z','afternoon'],['2026-10-25T10:30:00Z','dusk'],['2026-10-25T12:00:00Z','night']]) assert.equal(cockpitPhase('auto',12,Date.parse(iso),rise,set),phase,'Absolute location solar schedule overrides arbitrary local hour');
assert.equal(cockpitPhase('auto',12,Date.parse('2026-10-28T05:00:00Z'),rise,set),'day','Stale solar schedule falls back safely');
assert.equal(cockpitPhase('auto',12,Date.now(),NaN,Infinity),'day','Invalid solar data never leaks into the scene');
const defaults=createPilotState(-5.36,105.31);
assert.equal(defaults.speed,800);assert.equal(defaults.altitude,40000);assert.equal(defaults.mach,800/592.6);
assert.equal(FLIGHT_DEFAULTS.speed,800);assert.equal(FLIGHT_DEFAULTS.altitude,40000);
// Keep the established lower-altitude regression fixture as well as new cruise defaults.
const start={...defaults,speed:480,altitude:28000,mach:480/592.6};
let straight=start,left=start,right=start,up=start,down=start;
for(let i=0;i<300;i++){
 straight=advancePilot(straight,{x:0,y:0},1/30);left=advancePilot(left,{x:-1,y:0},1/30);right=advancePilot(right,{x:1,y:0},1/30);up=advancePilot(up,{x:0,y:-1},1/30);down=advancePilot(down,{x:0,y:1},1/30);
}
assert.equal(straight.bank,0);assert.equal(straight.pitch,0);assert(Math.abs(straight.heading-278)<1e-8);assert.equal(straight.altitude,28000);
assert(straight.longitude<start.longitude&&straight.latitude>start.latitude,'West-northwest forward geodesic travel');
assert(left.bank<-17&&right.bank>17);assert(left.heading<278&&right.heading>278);assert(up.pitch>6&&down.pitch<-6);assert(up.altitude>28000&&down.altitude<28000);assert(right.g>1);
assert.equal(advancePilot(start,{x:1,y:-1},0).elapsed,0,'Paused model does not advance');
assert.deepEqual(leadFromPilot(start),leadFromPilot({...start,bank:15,pitch:0}),'Bank command does not steer wingman; only observer heading changes relative bearing');
const leftContact=leadFromPilot(left),rightContact=leadFromPilot(right);
assert(leftContact.bearing>rightContact.bearing&&leftContact.radarX>rightContact.radarX,'Radar contact moves opposite ownship heading as expected');
for(const heading of [0,90,278,359]){const lead=leadFromPilot({...start,heading});assert(Number.isFinite(lead.bearing));assert(lead.range>2&&lead.range<3);assert(Math.hypot(lead.radarX-50,lead.radarY-50)<45);}
let smooth = 0;
for (let i = 0; i < 60; i++) smooth = dampFlight(smooth,1,1/60);
assert(Math.abs(smooth - dampFlight(0,1,1)) < 1e-12);
assert.equal(dampFlight(.5, 1, 0), .5);
assert.deepEqual(createPilotState(-5.36,105.31),defaults,'Deterministic initial snapshot');
console.log('PASS location solar phases, ownship control/dynamics/geodesic travel, independent wingman, relative radar, pause and pointer damping');

let fast=start,slow=start,climb=start,descend=start;
for(let i=0;i<600;i++){
 fast=advancePilot(fast,{x:0,y:0,targetSpeed:1043},1/30);
 slow=advancePilot(slow,{x:0,y:0,targetSpeed:180},1/30);
 climb=advancePilot(climb,{x:0,y:0,targetAltitude:32000},1/30);
 descend=advancePilot(descend,{x:0,y:0,targetAltitude:18000},1/30);
}
assert(fast.speed>1000&&slow.speed<200,'Throttle smoothly reaches bounded selected speed');
assert(fast.distance>slow.distance*1.8,'Faster aircraft travels farther, driving clouds and terrain');
assert(climb.altitude>28000&&descend.altitude<28000&&climb.altitudeHold&&descend.altitudeHold,'Altitude selector commands climb/descent');
let hold=start;for(let i=0;i<5400;i++)hold=advancePilot(hold,{x:0,y:0,targetAltitude:30000},1/30);
assert(Math.abs(hold.altitude-30000)<25,'ALT HOLD captures the target without sustained overshoot');
const override=advancePilot(climb,{x:0,y:1,targetAltitude:32000},1/30);assert(!override.altitudeHold,'Direct pilot pitch temporarily overrides ALT HOLD');
assert.equal(advancePilot(fast,{x:0,y:0,targetSpeed:180,targetAltitude:1000},0).distance,fast.distance,'Pause freezes traveled distance despite control changes');
const limited=advancePilot(start,{x:0,y:0,targetSpeed:99999,targetAltitude:-99999},1/30);assert(limited.speed<=start.speed+32/30+.001&&limited.pitch<0);
console.log('PASS throttle spool/limits, speed-linked distance, altitude capture, pilot override and pause');

const low = flightScenery({...start, altitude:18000}), high = flightScenery({...start, altitude:40000});
assert(low.groundScale > high.groundScale && low.groundDrop < high.groundDrop, 'Climbing visibly shrinks and lowers the ground plane');
assert(high.cloudHeight > low.cloudHeight, 'Climbing moves the camera above the cloud deck');
const slowOptics = flightScenery(slow), fastOptics = flightScenery(fast);
assert(fastOptics.travel > slowOptics.travel * 1.8, 'Foreground cloud traversal follows real traveled distance');
assert(fastOptics.airflow > slowOptics.airflow + .8 && fastOptics.lensScale < slowOptics.lensScale, 'Speed changes airflow length/strength and lens response');
const cloudBelow = {x:100, y:150, z:900, width:400, opacity:.6};
const projectAt = height => projectFlightCloud({...cloudBelow, y:cloudBelow.y + height},1200,440,.68);
assert(projectAt(high.cloudHeight).y > projectAt(low.cloudHeight).y, 'Cloud deck moves in the correct altitude direction');
for (const altitude of [1000,5000,18000,28000,35000,50000]) {
 const optics=flightScenery({...start,altitude});
 assert(optics.groundScale>=.98&&optics.groundScale<=1.04&&Math.abs(optics.groundDrop)<=2&&optics.cloudHeight>=-80&&optics.cloudHeight<=104,'Ground optics stay gentle while the separate cloud deck moves below high-altitude flight');
}
assert(flightOpticalSpeed(1043)>flightOpticalSpeed(180)*15,'High and low airspeed have clearly distinct foreground traversal rates');
console.log('PASS perceptible speed optics and altitude-dependent ground/cloud projection');

assert.equal(FLIGHT_LIMITS.maxSpeed,1043);assert.equal(FLIGHT_LIMITS.maxAltitude,50000);
let ceiling={...start,speed:1043,altitude:49990},floor={...start,speed:180,altitude:1010};
for(let i=0;i<1500;i++){
 ceiling=advancePilot(ceiling,{x:0,y:-1,targetSpeed:9999,targetAltitude:99999},1/30);
 floor=advancePilot(floor,{x:0,y:1,targetSpeed:-1},1/30);
 assert(ceiling.speed<=1043&&ceiling.altitude<=50000&&floor.speed>=180&&floor.altitude>=1000);
}
assert.equal(ceiling.altitude,50000);assert.equal(ceiling.verticalSpeed,0);assert.equal(floor.altitude,1000);assert.equal(floor.verticalSpeed,0);
const neutral=flightControlSurfaces(0,0),rightSurfaces=flightControlSurfaces(24,0),leftSurfaces=flightControlSurfaces(-24,0),pitchUp=flightControlSurfaces(0,8),pitchDown=flightControlSurfaces(0,-8);
assert(Object.values(neutral).every(v=>v===0));
assert(rightSurfaces.leftFlaperon>0&&rightSurfaces.rightFlaperon<0&&leftSurfaces.leftFlaperon<0&&leftSurfaces.rightFlaperon>0,'Flaperons move oppositely and reverse for opposite turns');
assert(pitchUp.leftStabilator<0&&pitchUp.rightStabilator<0&&pitchDown.leftStabilator>0&&pitchDown.rightStabilator>0,'Stabilators move together for pitch and reverse on descent');
assert(rightSurfaces.rudder>0&&leftSurfaces.rudder<0);assert(Object.values(flightControlSurfaces(999,999,999,999)).every(v=>Math.abs(v)<=20));
console.log('PASS 1043 KTS / 50000 FT hard limits, level at bounds and articulated control-surface mixing');

let cruise=defaults;
for(let i=0;i<300;i++)cruise=advancePilot(cruise,{x:0,y:0,targetSpeed:800,targetAltitude:40000},1/30);
assert.equal(cruise.speed,800);assert.equal(cruise.altitude,40000);assert.equal(cruise.pitchRate,0);
const initialRoll=advancePilot(defaults,{x:1,y:0,targetSpeed:800},1/30);
assert(initialRoll.bank>0&&initialRoll.bank<.15&&initialRoll.bankRate>0,'Angular rate builds before the aircraft banks');
let banked=defaults;
for(let i=0;i<15;i++)banked=advancePilot(banked,{x:1,y:0,targetSpeed:800},1/30);
const reversed=advancePilot(banked,{x:-1,y:0,targetSpeed:800},1/30);
assert(reversed.bankRate>0&&reversed.bankRate<banked.bankRate,'Reversal brakes existing angular momentum before changing direction');
let angular30={angle:0,rate:0},angular60={angle:0,rate:0};
for(let i=0;i<60;i++)angular30=dampAttitude(angular30.angle,angular30.rate,28,1/30);
for(let i=0;i<120;i++)angular60=dampAttitude(angular60.angle,angular60.rate,28,1/60);
assert(Math.abs(angular30.angle-angular60.angle)<1e-10&&Math.abs(angular30.rate-angular60.rate)<1e-10,'Angular damping is frame-rate independent');
assert.deepEqual(dampAttitude(2,3,28,0),{angle:2,rate:3});
console.log('PASS consistent 800 KTS / 40000 FT cruise default, inertia on reversal and frame-rate independent angular motion');

for(const distance of [0,500,1500,3000,6000]) {
 const optics=flightScenery({...defaults,distance,opticalDistance:distance*1.1});
 for(const cloud of createFlightClouds(128)) {
  const moved=advanceFlightCloud(cloud,optics.travel/180);
  const projected=projectFlightCloud({...moved,y:moved.y+optics.cloudHeight},1200,440,.68);
  const top=projected.y-projected.width*(276/840)/2*(moved.heightScale??1);
  assert(top>440*.36,'At 40000 FT, approaching billows stay below the TPS viewing horizon');
 }
}
assert(flightScenery({...defaults,altitude:20000}).cloudHeight<flightScenery(defaults).cloudHeight,'Descending approaches the cloud deck; climbing clears it');
console.log('PASS 40000 FT mountain corridor remains clear across cloud cycles, cloud deck responds to actual altitude');

const formation = Array.from({length:1201},(_,i)=>leadFromPilot({...defaults,elapsed:i/10}));
assert(Math.max(...formation.map(s=>s.offsetX))-Math.min(...formation.map(s=>s.offsetX))>.09,'Independent wingman visibly traverses left and right');
assert(Math.max(...formation.map(s=>s.offsetY))-Math.min(...formation.map(s=>s.offsetY))>.08,'Independent wingman climbs and descends without pilot input');
assert(formation.some(s=>s.bank>5)&&formation.some(s=>s.bank<-5),'Wingman banks into opposite legs of its own path');
for(let i=1;i<formation.length;i++){
 assert(Math.abs(formation[i].offsetX-formation[i-1].offsetX)<.003,'Formation path has no position snaps');
 assert(Math.abs(formation[i].offsetY-formation[i-1].offsetY)<.003,'Formation climb/descent stays continuous');
 assert(Math.hypot(formation[i].radarX-50,formation[i].radarY-50)<45,'Same formation path stays on the radar');
}
assert.deepEqual(leadFromPilot(defaults),leadFromPilot({...defaults,bank:20,bankRate:10}),'Pointer bank does not command the wingman');
let previousCover=flightScenery({...defaults,altitude:1000}).cloudCover,previousHeight=-80,previousImmersion=0;
for(let altitude=1000;altitude<=50000;altitude+=100){
 const {cloudCover,cloudImmersion,cloudHeight}=flightScenery({...defaults,altitude});
 assert(cloudCover>=previousCover&&cloudCover>=0&&cloudCover<=1,'Cloud density increases monotonically with actual altitude');
 assert(cloudCover-previousCover<.046,'Cloud band eases across its 3000 FT lower-base transition');
 previousCover=cloudCover;
 assert(Math.abs(cloudImmersion-previousImmersion)<.08,'Crossing the cloud top smoothly changes immersion, without an altitude switch');
 assert(cloudHeight>=previousHeight&&cloudHeight-previousHeight<=.601,'Cloud deck moves continuously down as the aircraft climbs');
 previousHeight=cloudHeight;previousImmersion=cloudImmersion;
 if(altitude>=FLIGHT_CLOUDS.top)assert.equal(cloudImmersion,0,'Above the 30000 FT deck, no near-camera cloud wall covers the aircraft');
 if(altitude<=FLIGHT_CLOUDS.base){assert.equal(cloudCover,0);assert.equal(cloudImmersion,0);assert.equal(flightScenery({...defaults,altitude}).cloudPresence,0,'Below the cloud base even distant clouds disappear');}
}
assert.equal(flightScenery(defaults).cloudImmersion,0);
assert(flightScenery({...defaults,altitude:27000}).cloudImmersion>.99,'Below the cloud top the aircraft flies through billows, not a vanished deck');
assert(flightScenery({...defaults,altitude:29900}).cloudImmersion>0,'Entry starts immediately below 30000 FT');
assert(flightScenery({...defaults,altitude:10100}).cloudImmersion>0,'Cloud exit eases above 10000 FT without popping');
assert.equal(FLIGHT_CLOUDS.density,5);assert.equal(FLIGHT_CLOUDS.minDensity,0);assert.equal(FLIGHT_CLOUDS.maxDensity,100);
assert.equal(flightScenery({...defaults,altitude:FLIGHT_CLOUDS.base}).cloudImmersion,0,'The aircraft can clear the lower cloud base too');
for(const foreground of [true,false]){
 for(let z=100;z<FLIGHT_CLOUD_DEPTH.far;z++){
  const fade=flightCloudFade(z,foreground);
  assert(fade>=0&&fade<=1);
  assert(Math.abs(flightCloudFade(z+1,foreground)-fade)<.005,'Cloud near/far boundaries have no visibility pop');
 }
 assert.equal(flightCloudFade(100,foreground),0);
 assert.equal(flightCloudFade(FLIGHT_CLOUD_DEPTH.far,foreground),0);
 assert(flightCloudFade(1000,foreground)>.9);
}
let priorJet=flightExhaust(FLIGHT_LIMITS.minSpeed);
for(let speed=181;speed<=1043;speed++){
 const jet=flightExhaust(speed);
 assert(jet.length>priorJet.length&&jet.width>priorJet.width&&jet.coreScale>priorJet.coreScale&&jet.glow>priorJet.glow,'Actual airspeed monotonically increases jet length, diameter and emission');
 priorJet=jet;
}
assert.deepEqual(flightExhaust(-100),flightExhaust(180));
assert.deepEqual(flightExhaust(9999),flightExhaust(1043));
assert(flightExhaust(1043).length>flightExhaust(180).length*7,'Full-speed jet growth is clearly visible');
console.log('PASS independent formation/radar, 30000/6000 FT cloud band, density defaults, smooth recycling and actual-speed jet growth');

for(const speed of [180,400,800,1043]){
 let s={...defaults,speed};
 for(let i=0;i<60;i++)s=advancePilot(s,{x:0,y:0,targetSpeed:speed},1/60);
 assert(Math.abs(s.opticalDistance-flightOpticalSpeed(speed))<1e-8,'Optical distance integrates the actual speed over time');
 const before=s.opticalDistance;
 s=advancePilot(s,{x:0,y:0,targetSpeed:speed===180?1043:180},1/60);
 assert(s.opticalDistance>before&&s.opticalDistance-before<=flightOpticalSpeed(1043)/60+.001,'Changing throttle advances depth continuously, never rescales traveled distance');
 assert.equal(advancePilot(s,{x:0,y:0,targetSpeed:1043},0).opticalDistance,s.opticalDistance,'Pause freezes integrated optical travel');
}
let optical30=defaults,optical60=defaults;
for(let i=0;i<30;i++)optical30=advancePilot(optical30,{x:0,y:0,targetSpeed:800},1/30);
for(let i=0;i<60;i++)optical60=advancePilot(optical60,{x:0,y:0,targetSpeed:800},1/60);
assert(Math.abs(optical30.opticalDistance-optical60.opticalDistance)<1e-8);
console.log('PASS speed-linked continuous optical integration, strong slow/fast contrast, pause and frame-rate independence');

assert(FLIGHT_CLOUD_DEPTH.far>=12000,'Clouds originate far ahead, not inside the cockpit viewing window');
const ahead={x:0,y:240,z:FLIGHT_CLOUD_DEPTH.far-1,width:650,opacity:.6};
assert(flightCloudFade(ahead.z)<.000001,'Cloud recycling is invisible at the far horizon');
let priorWidth=0,priorY=0;
for(const z of [13999,13000,12000,10000,8000,6000,4000,2500]){
 const p=projectFlightCloud({...ahead,z},1200,488,.68,.31);
 assert(p.width>priorWidth&&p.y>priorY,'The same front cloud grows continuously and approaches downward through the FPS windshield');
 if(z>=4000)assert(p.y<488*.53,'Approaching clouds are visible above the physical FPS instrument sill');
 priorWidth=p.width;priorY=p.y;
}
assert(flightCloudFade(12500)>0&&flightCloudFade(12500)<.5,'Clouds become visible gradually while still far ahead');
for(const c of createFlightClouds(24,FLIGHT_CLOUD_DEPTH.mistFar)){
 const moved=advanceFlightCloud(c,100,180,FLIGHT_CLOUD_DEPTH.mistFar);
 assert(moved.z>=100&&moved.z<FLIGHT_CLOUD_DEPTH.mistFar,'In-cloud foreground mist keeps its own near range');
}
console.log('PASS distant-front cloud origin, smooth approach, FPS windshield visibility and independent near mist range');

for(const horizon of Object.values(FLIGHT_VIEW_HORIZON)){
 for(const [width,height] of [[1200,488],[702,402],[326,186]]){
  const low=projectAerialWater(9500,width,height,horizon),high=projectAerialWater(40000,width,height,horizon);
  assert(high.range>high.cameraHeight*3,'Cruise sea is kilometres below/in front, not a near-camera wave plane');
  assert(Math.abs(high.range/low.range-40000/9500)<1e-10,'Aerial projection scales continuously with actual altitude');
  assert(high.footprint>low.footprint*4,'Unresolved ripples are filtered more at cruise than at lower altitude');
  const resized=projectAerialWater(40000,width*2,height*2,horizon);
  assert(Math.abs(resized.range-high.range)<1e-8,'Viewport pixel density cannot change the physical ocean distance');
  assert(Math.abs(resized.footprint-high.footprint/2)<1e-8,'Wave LOD follows the rendered pixel footprint');
 }
}
console.log('PASS metre-scaled aerial ocean distance, altitude continuity and resolution-aware wave filtering');
const banks=createFlightClouds(448);
assert(new Set(banks.map(c=>c.heightScale)).size>30,'Cloud banks have varied billow heights rather than identical repeated profiles');
assert(Math.max(...banks.map(c=>c.y))-Math.min(...banks.map(c=>c.y))>350,'Textured cloud banks occupy distinct height tiers');


for (const kind of ['roll-left', 'roll-right', 'climb', 'dive']) {
 const start = flightManeuverPose(kind, 0);
 const middle = flightManeuverPose(kind, MANEUVER_SECONDS / 2);
 const end = flightManeuverPose(kind, MANEUVER_SECONDS);
 assert(Math.abs(start.x) < 1e-8 && Math.abs(start.y) < 1e-8);
 assert(Math.abs(end.x) < 1e-8 && Math.abs(end.y) < 1e-8);
 if (kind === 'roll-left' || kind === 'roll-right') {
  const sign = kind === 'roll-left' ? -1 : 1;
  assert.equal(middle.roll, 180 * sign);
  assert.equal(end.roll, 360 * sign);
 } else {
  assert.equal(end.roll, 0);
  assert.equal(Math.sign(middle.y), kind === 'climb' ? -1 : 1);
  let pilot = {...defaults, altitude: 10000, speed: 480};
  for (let frame = 1; frame <= MANEUVER_SECONDS * 60; frame++) {
   pilot = advancePilot(pilot, {...flightManeuverPose(kind, frame / 60), targetSpeed: 480}, 1 / 60);
  }
  assert(kind === 'climb' ? pilot.altitude > 10000 : pilot.altitude < 10000);
 }
}
console.log('PASS visual rolls, climbs and dives ease in and out');

// Every show pose must join ordinary chase flight without a visible cut.
for (const kind of Object.keys(MANEUVER_LABELS)) {
  for (const time of [0, MANEUVER_SECONDS]) {
    const { roll, pitch, yaw, side, lift } = flightManeuverPose(kind, time);
    const halfAngle = Math.PI / 360;
    const [a, b, c] = [-yaw, pitch, -roll].map(angle => angle * halfAngle);
    const w = Math.cos(a) * Math.cos(b) * Math.cos(c) + Math.sin(a) * Math.sin(b) * Math.sin(c);
    assert(Math.abs(Math.abs(w) - 1) < 1e-6, kind + ' endpoint rotation');
    assert(Math.hypot(side, lift) < 1e-6, kind + ' endpoint translation');
  }
  const frames = Array.from({length: 151}, (_, i) => flightManeuverPose(kind, i / 30));
  assert(frames.every(frame => Object.values(frame).every(Number.isFinite)), kind);
  assert(frames.some(({x, y, yaw, pitch, roll}) => Math.max(...[x,y,yaw,pitch,roll].map(Math.abs)) > 0.5), kind);
}
console.log('PASS all show poses return to level chase view');
