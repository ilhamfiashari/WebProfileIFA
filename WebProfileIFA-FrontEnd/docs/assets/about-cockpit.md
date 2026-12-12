# About cockpit

## Revision: city traffic, balloons and a larger canal fleet (2026-11-11/12)

The cyberpunk city gains moving traffic in 3D (`city-traffic.ts`), hot-air
balloons, and ten more vessels on the canal (`canal-ships.ts`). Layout, towers
and the flight are unchanged.

- *Roads*: cars, buses and light-trail bikes on the two avenues nearest each
  bank and across the canal bridges, including their ramps. Vehicles in one
  lane keep its pace, so they never run into one another, but the gaps between
  them are irregular (bunches, long empty stretches, near-empty lanes), and
  every lane has its own length before it repeats. The shader-painted cars of
  the street grid remain as far-field traffic.
- *Sky*: hover cars and freighters in sky lanes between the towers and across
  the canal above some cross streets; cargo drones as couriers, crossers and on
  station, each with a strobe; four tilt-rotor transports above the sky lanes;
  two advertising airships; the existing distant airliners.
- *Hot-air balloons*: five, over the canal. Dark gores with neon seams and
  rings, a wicker basket, and a burner that fires in irregular bursts; they
  drift with the wind, rise and sink slowly and turn gently. Each has its own
  lane 19 m from the next, clear of the flight line, the sky lanes, the
  airships and the transports.
- *Canal fleet*: twenty vessels instead of ten. New kinds: cruise liner, gas
  carrier with spherical tanks, car carrier, research vessel with helipad,
  hydrofoil water bus, party catamaran, neon market boat, fishing boat and two
  speedboats. Each ship has its own voyage length and about one voyage in four
  never comes, so arrivals are irregular; the decision falls at the wrap,
  behind the camera or deep in the haze. Ships sharing a lane sail half a
  voyage apart and never meet.

Each kind is one instanced body and one instanced set of lights. Positions are
functions of time and district scroll only. Anything reaching the end of its
run shrinks away over the last few hundred metres rather than vanishing.
Counts were cut back on the user's request ("jangan terlalu banyak, nanti
berat"): about 200 road vehicles, 64 hover cars, 6 freighters, 30 drones,
4 transports, 2 airships and 5 balloons are placed per frame.

**Checks on 2026-11-12** (Chrome, Apple M1 Pro, 1600 px): 60 fps with 16.7 ms
median and 16.7-16.8 ms 95th-percentile frames at dusk and at night, High
render tier; 117 draw calls and 1.30 million triangles; no console errors.
`tsc` and ESLint pass.

**Limits.** From cruise altitude road vehicles are still only a few pixels
long and read mainly as moving lights. Vehicles do not stop at junctions.
Balloons pass the jet at a distance, so they appear small. Mobile devices
were not profiled.

## Revision: tropical coast replaces the open ocean (2026-11-11)

The "ocean" environment (label now **Pesisir tropis / Tropical coast**; the
setting key is unchanged) is a continuous 3D world in `TropicalCoast.tsx`. It
opens at 480 KTS / 9,000 FT. The cyberpunk city is untouched.

**One world.** `coast-world.ts` builds a periodic 96 km height field once: a
mainland coast of plains and hill country, five lowland lakes, a 2,900 m
stratovolcano, two smaller volcanic islands and islets, with a shallow shelf at
every shore. Sea level is y = 0; each lake stores its own water level in the
map's second channel. The flight starts down the shoreline, land to the left
and the strait to the right. Land and sea
are a single camera-centred clipmap (55 m cells doubling to the horizon, with
earth curvature); the shader in `coast-shaders.ts` reads the same height field
for both, so shoreline, shallows and surf always agree with the terrain. The
camera's position is integrated from the pilot state: speed moves it, heading
turns it. Islands never move; only perspective does. The landscape is artistic
and is not a map of Lampung or any real place.

**What altitude shows.** Nothing is switched by altitude. Low down, wave trains,
surf lines, village roofs and ships resolve; higher up, wave detail fades into
a wider sun glitter, haze separates near from far, and above 10,000 FT the
cockpit's cumulus field appears, becoming a deck below the aircraft by
30,000 FT with the coast visible through its gaps.

- *Sea*: six bent wave trains plus chop, each fading when smaller than a
  pixel; Fresnel reflection of the analytic sky; sun glitter and a moon path;
  turquoise shallows; surf that follows depth contours to the beach; whitecaps
  in strong wind; rain roughens the surface.
- *Land*: rainforest to a tree line, volcanic scree above it, rock on steep
  ground, sand at the water; relief shadows toward the sun; coastal villages as
  roofs by day and lamps at night. On the plains, plots of maize, rice, bare
  soil, palm groves and pasture lie between hedges and tracks, with planting
  rows visible from close above. Forest resolves into separate tree crowns
  near the aircraft. Lakes are calm, greener than the sea and have no surf.
  Reef and seagrass darken patches of the shallows.
- *Ships*: eighteen vessels of eight kinds (container ship, tanker, cruise
  ship, coal barge behind a tug, ferry, speedboat, fishing boat, yacht) on
  fixed lanes: big hulls in mid-channel, small craft near the shore. Each has
  its own speed, pitch and roll, lights after dark, and a wake drawn by the sea
  shader (long and thin behind a speedboat). A ship whose position falls on
  land or a lake is hidden.
- *Canopy rain* (`CanopyRain.tsx`, cockpit view only): drops land as beads on
  the glass, cling while small, and are driven away from the nose by the
  airflow, faster with airspeed and with a downward pull when slow. A moving
  drop sweeps up the beads in its path and leaves a track that breaks into
  droplets. The layer sits under the cockpit frame and stays dry above the
  cloud tops.
- *Sky, time and weather*: the shared atmosphere of the city scene (sun, moon,
  stars, haze, rain and snow particles, lightning). Rain falls only below the
  cloud deck's top.
- *Clouds*: the cumulus field of the previous open-ocean scene
  (`CockpitAtmosphere.tsx`), kept at the visitor's request and drawn over the
  3D world. An experimental height-field cloud layer was removed. On
  2026-11-12 the density slider was made proportional (`flightCloudDensity` in
  `cockpit-flight.ts`): the field now holds 960 clouds instead of 448, the
  slider sets the share present (density^1.25, so 20 % is a scattering and
  100 % every cloud), and dense cloud is slightly more opaque and wider so
  neighbours merge. At 100 % above the deck top (30,000 FT) the view is a sea
  of cloud to the horizon. Clouds now gather from 6,000 FT and are fully
  developed by 15,000 FT, instead of appearing only above 10,000 FT. Measured
  at 60 fps (16.7 ms median, 16.8 ms 95th percentile) at 20, 60 and 100 %.

Over high ground the camera rides at least 140 m above the terrain, so it never
passes through a hillside; the HUD keeps showing the pilot's altitude.

**Reference pictures.** The three supplied images (`coast-low.webp`,
`coast-mid.webp`, `coast-high.webp`) set the visual target. They contain their
own jets, so they cannot sit behind the live 3D aircraft; they are shown only
when WebGL is unavailable or lost, crossfaded by altitude band (below 5,000,
5,000-20,000, above 20,000 FT).

**Removed.** `CockpitSurface.tsx` (the old projected water canvas) and the CSS
of the old photographic landscape layers.

**Checks on 2026-11-11** (Chrome, Apple M1 Pro, 1600 px): 60 fps with 16.7 ms
median and 95th-percentile frames in clear daylight and in a night storm; 11-12
draw calls and about 134-142 thousand triangles. Viewed at 1,500, 2,000, 9,000
and 32,000 FT, by day, dusk and night, in clear weather, rain (cockpit view)
and storm, with no console errors. Holding a turn changed heading and moved the
camera off its lane. `tsc` and ESLint pass.

**Limits.** This is procedural real-time 3D, not the photoreal look of the
reference pictures: terrain texture is colour and noise, not photographs, and
ships are simple prisms. Fields and tree crowns are shader patterns on the
ground, not standing 3D trees. The clouds are sprites and do not cast shadows
on the land or hide mountains with true depth. Canopy drops are drawn sprites
that follow a simple airflow model; they do not refract the view behind them.
Mobile devices were not profiled.

## Revision: live cyberpunk city district

The hero defaults to the open-ocean scene at 800 KTS / 38,000 FT. Cyberpunk city
mode begins at 400 KTS / 1,500 FT.
`CyberpunkCity.tsx` renders stepped towers, an observation spire, structural fins,
clustered illuminated windows, local IFA billboards, elevated transit decks,
canal promenades and moving aerial traffic. The canal reflects the actual scene
with a low-resolution planar reflection and animated surface distortion. Sky
environment lighting, daytime shadows, distance fog and restrained neon bloom
give the geometry depth. This is illustrative real-time 3D, not filmed footage
or photorealistic architecture; the skyline is fictional, not a model of Jakarta.

The environment selector switches between the existing open ocean and the city,
applying the appropriate starting flight profile on every switch.
The existing time/weather selectors provide morning/clear, dusk/drizzle,
night/rain and night/storm combinations, as well as automatic local conditions.
Flight distance drives city approach and recycling; altitude sets camera height.
Changing time, weather or camera does not reset flight progress; changing
environment deliberately resets flight progress to its scene profile.
The optional initial-flight parameter is local to this hero; the shared flight
engine's 800 KTS / 40,000 FT defaults are unchanged. FPS/TPS, HUD, NAV, throttle,
altitude, pause, offscreen suspension and reduced motion retain their controls.

The renderer reuses instanced geometry/materials, caps pixel ratio at 1.25,
targets 30 renders per second and uses a 512px reflection target. These are
rendering limits, not a guaranteed device frame rate. Geometry, textures,
postprocessing buffers, shadow maps and observers are disposed on unmount.
A local SVG skyline appears if WebGL is unavailable/lost. All new artwork is
procedural; no new photographs, video, remote models or dependencies were added.
The IFA/Jakarta signs are fictional set dressing. Existing asset credits remain.

ROUND 15
Seen in one second: IFA profile beside a jet approaching a neon city canal.
Idea (one sentence): IFA's existing flight experience becomes a journey through
a fictional technology district carrying its own initials.
Live thing: fly past actual 3D buildings and traffic while selecting time/weather.
Layout words by section: hero=brand/flight split / education=record / research=topics.
Scores: design 6.5 · usability 7.5 · creativity 7 · content 8 → overall 7.0 raw.
Caps applied: 6.5 for the preserved reference typography, long mobile statement,
circuit decoration, instrument labels and procedural imagery rather than photos.
No direction draw/seed/redraw: this is a scene within the supplied composition,
not a redesign of the page. Remaining limitation: procedural buildings still
read as rendered architecture rather than cinema-quality footage.
Top three problems (most visible first), each with its screenshot and fix:
1. First city render (`/private/tmp/ifa-city-first/desktop-fold.jpg`, overwritten
   by final inspection): uniformly bright windows resemble visual noise. Reduce
   emissive intensity/occupancy and cluster lit offices into groups.
2. Initial daylight scenario: dark flat facades lack reflected illumination.
   Add sky environment reflections, physical sun shadows, structural fins,
   mechanical floors and stepped upper volumes.
3. Initial skyline: similarly shaped office towers repeat. Add tapered
   observation towers, antennae, setbacks, signs and elevated transit decks.

Browser validation: shared-clock city travel advances, all four time/weather
scenarios render, pause freezes travel/time, paused scenario changes redraw,
FPS/TPS and ocean/city remount work, controls remain onscreen with no page
overflow at 1440/768/390px, reduced motion freezes time, WebGL loss reveals the
fallback, and no runtime exceptions occur. Results and scenario screenshots:
`/private/tmp/ifa-city-browser/`. Production build (229 generated pages),
TypeScript, targeted ESLint, city taste-source lint and diff whitespace checks
pass. The sandboxed build stalled during compilation; rerunning with approved
host permissions completed successfully.

Final visual inspection: opened all six inspector screenshots and scenario/
responsive captures. Inspector reports 0 FAIL / 6 WARN with nine explicit
reference-style allowances (mono, gradients, shadows, text shadows, hairlines,
outlined boxes, picture count, instrument text size and long supplied headline).
Without allowances, the first run reported 9 FAIL / 6 WARN; these measurements
are not a claim that the existing page meets the skill's default house style.
The remaining warnings concern preserved fonts/sizes, the existing logo title,
copy/margins and real-time canvas rather than footage. No new direction, photos,
clip credits or sample editorial copy need approval.

The existing flight regression script fails at line 121: its stale assertion
expects every control surface to stay within 20 degrees, while the unchanged
production function permits 24–32 degrees. The flight engine file matches HEAD;
this unrelated assertion was not changed as part of the city work.

## Revision: dense low-altitude cyberpunk traversal

Cyberpunk city mode no longer displays the CSS sun and removes the cloud-density
control completely. Its actual flight envelope is now 1,000–3,000 FT: the slider,
buttons, altitude hold and manual pitch share the same bounded pilot dynamics, so
the aircraft cannot climb through the city ceiling. Ocean mode retains its original
50,000 FT envelope and cloud-density control.

City travel combines geographic distance with speed-sensitive optical distance,
so a 400 KTS cruise moves the district about 596 units/second in the final browser
test, while full throttle at 1,043 KTS moves it about 2,858 units/second. City-mode
engine response reaches the selected throttle faster and FOV opens modestly at high
speed. This makes throttle changes visible without claiming a physically calibrated
camera or city scale.

The district now includes two elevated maglev corridors, lit guide rails, support
piers and seven four-car trains with glazing and cabin illumination. Buildings,
railway and traffic remain local procedural geometry. Rendering samples at up to
60 fps, retains instancing, and increases the pixel-ratio ceiling to 1.4 to reduce
visible stepping without adding model files or remote assets.

## Revision: aerial ocean scale, irregular wave spectrum and cloud-bank relief

The water camera now intersects the sea plane in metres using actual altitude,
viewport aspect and the shared FPS/TPS horizon. Previously a small arbitrary
heightScale made swells appear close to the aircraft. At 40,000 FT the lower
central sample now lies about 51 km (FPS) / 57 km (TPS) along the viewing ray,
rather than reading as a near-camera surface. Pixel footprint filters waves that
cannot be resolved from that height; distance haze and subtler reflection also
reduce the oversized stamped white patches. Geographic geometry is illustrative,
but the altitude/distance/LOD relation is continuous and dimensionally consistent.

The four repeated sine directions are replaced by 14 seeded wind-wave modes,
with different wavelengths, directions, phases, amplitudes, slow phase warping
and spatial envelopes. Randomness is stable in world space, not reseeded every
frame. The sea still evolves with time and follows the flight's optical travel.
Reflections and broad, low-contrast shadows replace prominent foam-like stamps.

Cloud banks now have varying tops (broad banks plus smaller billows, capped below
30,000 FT). The shader integrates soft opacity/light through up to 18 depth
samples, with neighboring-bank occlusion and early exit. A displaced hard-surface
prototype was rejected after its near-top contour ridges were visible in the
browser. Textured billboards are less dominant and have varied height profiles
and a wider vertical distribution, retaining a clear forward corridor at cruise.
The existing density control and smooth 30k entry / 10k exit remain unchanged.
No new assets, dependencies, page copy or layout changes were introduced.

ROUND 14
Seen in one second: IFA flight profile with a cloud sea below the ownship.
Idea (one sentence): altitude determines the scale of the scenery, not only a HUD number.
Live thing: actual-altitude projection, depth-varying cloud banks and moving water.
Layout words by section: hero=brand/flight split / profile=cards / research=index.
Scores: design 7 · usability 8 · creativity 7.5 · content 8 → overall 7.5 raw.
Caps applied: strict 6.5 for preserved circuit/mono/reference typography styling.
The design skill guided the screenshot look/fix loop, without drawing a new
direction or changing the supplied composition.
Top three problems (most visible first), screenshot and fix:
1. Earlier low-altitude sea captures in the conversation: large bright swells
   make the aircraft appear close to water. Use altitude-scaled ray/plane distance,
   pixel-footprint wave filtering and aerial haze instead of small visual units.
2. The same sea captures: regular crossing highlights resemble a printed texture.
   Seed a larger irregular spectrum, vary phases/envelopes and restrain glints.
3. `/private/tmp/ifa-aerial-depth-before/desktop-fold.jpg`: the underlying cloud
   deck reads as a flat sheet. Add soft depth integration, variable bank heights,
   neighboring shadows and distinct textured-billow profiles, without mesh ridges.

Validation: final production build/TypeScript, targeted ESLint and flight tests
passed. New unit coverage verifies metre-scaled distance, altitude continuity,
resolution-aware footprint and distinct billboard height tiers. Browser tests
again passed the 40k/30k/28.5k/24k/11.5k/9.5k scenario in both views, density
editing, moving wave pixels, pause, night and reduced motion, with no hydration
or runtime errors. FPS timed captures confirm forward cloud movement within the
exposed windshield. Cruise/HUD/articulated-surfaces/seven-width regression also
passed. A separate local 3-second check measured 91/92 live updates (TPS/FPS),
with the flight clock tracking wall time; this is not a cross-device benchmark.

All six final sheets in `/private/tmp/ifa-aerial-depth-final2/` were opened and
reviewed, plus low-sea and near-cloud-top captures. Inspector retains 0 failures /
6 existing reference-layout warnings. The existing source taste-style exceptions
are unchanged. The ocean/clouds are still procedural illustrative rendering,
not photography or a certified full atmospheric/flight model. No commit, push
or deployment was performed.

## Revision: adjustable continuous cloud deck, 30,000/10,000 FT band and crossed ocean swells

This supersedes the earlier 25,000 FT cloud-top scenario. At/above 30,000 FT,
foreground immersion is zero and the ownship flies above the textured deck.
Descent through 30,000–27,000 FT eases forward billows across the windshield;
the 13,000–10,000 FT lower transition smoothly clears them. At/below 10,000 FT,
main billows, foreground mist and procedural deck have zero cloud presence. The
source landscape photograph contains clouds too, so it fades out with the same
lower transition, revealing clear sky/water rather than leaving static clouds.
These heights are the requested illustrative scenario, not surface-weather data.

The bottom NAV panel adds a keyboard-accessible, labelled density slider (ID/EN),
20–100%, default 85%. It controls active billboard coverage and a continuous lit
cloud-top underlayer, not merely global fog opacity. Density eases while flying;
paused edits redraw without advancing the aircraft or resetting optical travel.
The cloud-top coverage approaches continuous at the default to close the large
blue holes; the top remains textured by domain-warped multi-scale noise and lit
slopes. It uses the existing ocean WebGL surface, not another GPU context. Main
billboards now have 448 fixed members; near eye-line billows 36. Forward depth
recycling, perspective expansion and shared actual-speed optics remain intact.

Water replaces the stretched-noise wave function with crossing swell/ripple
directions, paired normal samples, Fresnel sky reflection, narrow glints and
restrained crest foam. Day/dusk/night colors and wave motion persist when clouds
clear. Rendering remains capped at 1,100px / 30fps, with cleanup, pause and a blue
fallback if WebGL is unavailable. No assets, dependencies or external writes.

ROUND 13
Seen in one second: IFA flight profile, ownship above a fuller cloud blanket.
Idea (one sentence): the visitor adjusts a coherent altitude-dependent atmosphere.
Live thing: cloud density, altitude crossing and speed-driven clouds/water.
Layout words by section: hero=brand/flight split / profile=cards / research=index.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7 raw.
Caps applied: strict 6.5 for retained requested circuits, long copy and mono avionics.
No draw/redraw: component work retains the supplied layout, imagery and brand;
the design skill guided the density-control fit and screenshot look/fix loop.
Top three problems (most visible first), screenshot and fix:
1. Before desktop/tablet: blue gaps split the cloud deck into isolated patches.
   Add a continuous shaded underlayer, with adjustable density and textured tops.
2. Prior altitude captures: the 25k scenario no longer matches the brief. Share
   one smooth 30k/10k presence/immersion envelope, including photo clouds.
3. Before ocean view: noise lanes read as stretched texture. Cross wave directions
   and use view-dependent reflection/crest lighting rather than island silhouettes.

Validation: production build/TypeScript, targeted ESLint, flight unit tests and
the existing browser cruise/control-surface/HUD/seven-width suite passed. The new
browser visual test seeds actual flight states (separate from the dynamics tests)
in FPS and TPS at 40k, 30k, 28.5k, 24k, 11.5k and 9.5k. It confirms immersion
0 above the top, .5 at entry, 1 inside, and 0 with zero main/mist/photo clouds
below the base. Thin/dense settings measured mean billboard alpha 54/127 without
resetting travel. WebGL compilation, changing ocean pixels, pause editing, night
attenuation, reduced motion and runtime/hydration checks passed. FPS timed-pixel
checks also confirmed moving clouds in the exposed windshield at 40,000 FT.

All six final sheets in `/private/tmp/ifa-density-final/` were opened, along with
before views and low-altitude/ocean/night/entry captures. Inspector remains
0 failures / 6 existing warnings (avionics type sizes, image-based title, supplied
copy, scene-edge margins/anchors, live rendering rather than footage). Source
taste lint retains 51 reference-style findings / 9 warnings, not code errors.
The procedural sea/cloud layer is illustrative, not photoreal volumetric weather
or a certified simulator. No commit, push or deployment was performed.

## Revision: clouds approach from ahead and remain visible through the FPS windshield

The main field now spans 100–14,000 depth units instead of 100–3,000. Its far
opacity eases in over 14,000–9,500 units, so billows already have a small visible
footprint ahead before approaching the camera; there is no opaque mid-screen
spawn or lateral reset. Fixed x/y positions, perspective expansion and the shared
actual-speed optical distance drive the approach. A separate 3,000-unit near
mist loop retains the existing smooth cloud-top entry below 25,000 FT.

Main field membership increases from 120/144 to 288/336 (clear/dense); near mist
from 16 to 24. Translucent feathered edges remain. FPS projection uses a 31%
viewing horizon, TPS 36%, rather than placing visible billows below the physical
instrument sill. Camera changes preserve accumulated optical travel. Sunrise and
sunset tint also apply to overcast billows, with night/storm attenuation retained.
The layout, physical cockpit frame, altitude dynamics, blue water and speed
integration are unchanged. No image, package or remote asset was added.

ROUND 12 — a visible forward approach, not a cloud pop
Seen in one second: IFA flight profile with clouds approaching through the windshield.
Idea: make forward travel readable inside both existing camera views.
Live thing: distant billows grow and pass continuously with actual airspeed.
Layout: hero=brand/flight split / profile=cards / research=thumbnail index.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → raw overall 7.7;
strict house cap 6.5 for preserved requested circuits/mono-avionics styling.
No direction draw/redraw: the design skill guided a focused projection repair,
not a replacement for the supplied page design.
Top three problems and fixes:
1. Before: short depth range makes new clouds first become noticeable mid-scene.
   Extend the distant field with zero-alpha recycling and a long smooth approach.
2. Before FPS: the panel hides most moving clouds. Calibrate the viewing horizon
   so the same depth flow crosses exposed windshield pixels before the sill.
3. Before: sparse coverage reads as distant static scenery. Increase layered
   coverage while keeping feathered transparency and the mountain above the deck.

Validation: production build/TypeScript, targeted ESLint and flight unit tests
passed. Added tests cover distant zero-opacity recycling, monotonic perspective
growth, FPS sill clearance, and independent main/near depth ranges. A browser
check sampled six frames through the exposed FPS windshield at actual 40,000 FT
and 800 KTS: all six had changing cloud pixels, 83–97% sampled coverage and
mean alpha 94–115/255. Travel advanced without a camera-switch reset. Pause,
reduced motion and runtime/hydration checks passed. The existing cruise browser
suite also passed TPS default, throttle/altitude controls, articulated surfaces,
HUD toggles and seven viewport widths.

Opened all six final responsive sheets in `/private/tmp/ifa-forward-clouds-final/`
and before/after desktop, plus timed FPS and TPS captures. Inspector reports
0 failures / 6 pre-existing reference-layout warnings: instrument font sizes,
scene-edge margins/anchors, image-based title, supplied long copy and live canvas
rather than footage. The prior 51 source taste-style findings remain reference
exceptions, not ESLint errors. Clouds remain illustrative textured billboards,
not volumetric meteorology; the scene is not a certified flight simulation.
No commit, push or deployment was performed.

## Revision: blue moving ocean instead of island ghosts; perceptible airspeed

The two photographic near-field layers and their scale/opacity cycling have been
removed. They were re-drawing the same islands at different scales, producing
the ghost/sliding-silhouette effect. Only the distant mountain photograph remains;
the lower view is now covered by a single opaque blue ocean, feathered into the
far distance. A local WebGL shader projects domain-warped, multi-scale waves,
normal lighting, crest highlights and reflected sky. Waves move, not island silhouettes.
Day/dusk/night lighting, actual altitude, bank/pitch and shared pause state apply.
If WebGL is unavailable/lost, a blue-ocean fallback still hides the old islands.
No new photo, video, package or remote asset was introduced.

Cloud field size rises from 68/88 to 120/144 members and high-altitude active
coverage from 0.5 to 0.7, retaining the softer opacity/edge/depth fades. Gaps now
reveal water, not static/doubled island cutouts. The mountain corridor and the
25,000 FT cloud-top crossing are unchanged.

`opticalDistance` is integrated per flight step using actual airspeed and a
bounded close-range optical gain. It does not rescale old distance when the
throttle changes, so acceleration changes flow without jumping the cloud field.
Both cloud depth and water traversal use that same accumulated distance.
Geographic distance/coordinates and aircraft dynamics retain their physical
integration; the optical gain is cinematic compensation for a small hero, not
a claim of certified flight-camera scaling. Unit tests compare 30/60Hz travel,
throttle continuity, pause and high/low speed contrast.

ROUND 11 — one ocean surface, moving cloud depth
Seen in one second: IFA flight-lab profile, mountain ahead and clouds over blue water.
Idea (one sentence): control actual aircraft speed and see the near-field flow
change over a coherent ocean rather than repeated photographs.
Live thing: throttle-driven integrated cloud/water traversal and animated waves.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → raw overall 7.7;
strict house cap 6.5 for the retained requested circuit/mono-avionics styling.
No direction draw/redraw: this component repair preserves page layout and brand.
Top three problems and fixes:
1. `/private/tmp/ifa-ocean-speed-before/desktop-fold.jpg`: moving duplicate
   islands look like translucent shadows. Remove those layers entirely and
   render opaque perspective water below the distant mountain instead.
2. Before lower view: sparse clouds expose static photo cutouts. Increase soft
   moving coverage moderately, with blue water visible in any remaining gaps.
3. Before throttle: stationary imagery dominates perceived speed. Integrate
   stronger actual-speed-driven optical depth, shared by visible clouds/water.

Validation: flight unit tests, production build/TypeScript and targeted ESLint
passed. Browser pixel checks confirm an opaque blue ocean with wave-lighting
variation and changing pixels, no duplicate terrain-photo nodes/transforms, and
fuller translucent clouds. Actual throttle tests measured cloud traversal at
65.72 scene units/s near 202 KTS and 1107.13 near 1029 KTS (16.85×), with no
accumulated-depth reset. Ocean/cloud pause, reduced motion, runtime/hydration
checks and a WebGL-context-loss fallback passed. Existing cruise, articulated
surfaces, camera/HUD and seven-width control checks also passed.
The final irregular-wave shader was checked again for changing pixels, night
lighting and pause. Render width is capped at 1,100px to bound fragment cost.
All six final sheets in `/private/tmp/ifa-ocean-speed-final2/` were opened and
reviewed, plus clear-view/night captures. Inspector retains 0 failures / 6 existing
reference-layout warnings: instrument sizes/anchors, image-based title, supplied
long copy, scene-edge NAV label and live rendering rather than footage. Source
taste lint retains 51 reference-style findings, separate from code lint errors.
The ocean and aircraft remain illustrative procedural graphics, not photoreal
CAD/physical-ocean simulation; no user profile content or page layout was changed.
No commit, push or deployment was performed.

## Revision: smooth cloud-top crossing, celestial visibility and speed-linked jets

This supersedes the previous "thin below 25,000 FT" scenario. The visual deck
now has a 25,000 FT top: at/above that altitude the foreground cloud layer is
fully transparent; descending through 25,000–23,000 FT smoothly introduces
billows around the ownship and eye line. Far below the illustrative lower base
(12,000–17,000 FT), the camera clears the mist again. Actual altitude, not the
selected target, drives the geometry and immersion. These are visual-scenario
settings, not measurements of cloud altitude from the surface-weather feed.

The main field is reduced from 168/208 members to 68/88, with smaller, more
translucent billows and slower forward traversal. The mountain stays visible
above the deck. The foreground is rendered behind the physical FPS cockpit but
in front of the TPS ownship, so both camera modes can enter clouds without fog
washing over instruments/profile copy. No hard y clipping or 250/1350 depth
switch remains. Smooth near/far opacity envelopes reach zero on both sides of
the recycling boundary; sprite edges are feathered once and initial appearance
has a reduced-motion-aware fade. Pause/offscreen/reduced-motion behavior remains.

Clear daylight displays the sun. Night shows the textured moon and 52 varied
stars; wet/overcast weather attenuates them and passing clouds can occlude them.
The moon sits away from the formation aircraft/weather label in desktop/mobile
layouts. Its responsive position does not tween across those objects on resize.

`flightExhaust(actualSpeed)` now drives ownship jet length, diameter, core size,
opacity and glow. Cone bases remain anchored to the nozzle as they grow; slowing
the aircraft reduces all of them gradually through actual-speed dynamics. The
formation aircraft's exhaust scales too. This is illustrative emission animation,
not a certified relationship between airspeed and engine thrust/afterburner.

ROUND 10 — cloud depth rather than a white blanket
Seen in one second: the same IFA flight-lab profile, with a lighter cloud field.
Idea (one sentence): altitude changes whether the visitor looks down on clouds
or passes through them, while actual speed visibly changes the jet exhaust.
Live thing: pilot the shared aircraft through the cloud top or change airspeed.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → raw overall 7.7;
strict house cap 6.5 for retained reference circuits and mono avionics.
No direction draw/redraw, layout change, new asset or dependency; the existing
reference/brand styling was retained as a focused component repair.
Top three problems and fixes:
1. `/private/tmp/ifa-cloud-band-before/desktop-fold.jpg`: a dense white blanket
   masks the scenery. Reduce overlap and opacity; place the cloud deck relative
   to actual altitude, with foreground mist only below its top.
2. Previous depth cutoff: wisps appear/disappear at a hard threshold. Replace
   it with smooth envelope functions at both near/far clips and feather edges.
3. Previous exhaust: core diameter barely changes with speed, and scaling the
   cone shifts its base. Use a bounded shared response and re-anchor cone bases.

Validation: production build/TypeScript, targeted ESLint and flight unit tests
passed. Unit tests sweep altitude, verify zero foreground immersion at/above
25,000 FT, clear 40,000 FT horizon, smooth clip boundaries and monotonically
increasing engine emission across the full speed range. Browser tests confirm
day sun, night moon/stars, wet-weather attenuation, and actual acceleration/
deceleration: 974 KTS produced a 2.6066-unit jet versus 0.5315 at 297 KTS; both
bases stayed at 4.08. Pause/reduced motion and runtime/hydration checks passed.
Existing cruise/hinged-surface/HUD and seven-width control checks passed too.
The final actual browser descent kept foreground pixels at zero above 25,000 FT
and reached 22,999 FT with immersion 1 and mean foreground alpha 13.85/255,
showing soft passing billows in both TPS and FPS rather than an opaque wall.
The moon's desktop/mobile bounds were checked against both the wingman and
weather label; both settled and immediate responsive positions are unobstructed.
All six final sheets in `/private/tmp/ifa-cloud-band-final2/` were opened and
reviewed, together with clear-day, moon, fast/slow jet and actual-descent TPS/FPS
captures. Inspector before/after retains 0 failures / 6 reference-layout warnings
(instrument sizes/anchors, image title, supplied long statement, live canvas rather
than video and the scene-edge NAV label); no page-margin/layout change was made.
The procedural mesh and photographic terrain remain illustrative, not CAD-grade
photoreal geometry. Source taste lint retains 51 reference-style findings, distinct
from ESLint errors. No commit, push or deployment was performed.

## Revision: independent formation, white cloud deck and NAV visibility

The distant aircraft now follows a continuous, independent lateral/vertical
formation path. Bank and pitch are derived from its path rates; range changes
gently, and the same bearing/range/relative-height feed the radar contact and
track readout. Mouse commands still steer only our aircraft. All motion uses
shared simulated elapsed time, including pause and reduced-motion behavior.

The cloud deck has 168 clear-weather / 208 dense-weather members, larger white
billows, and neutral daylight highlights instead of the previous grey tint.
The forward mountain corridor remains clear. Actual altitude controls both
individual member fades and overall density through a smooth 22,000–33,000 FT
visual band. Below 25,000 FT only sparse thin remnants remain, rather than a
hundred faint overlapping sprites still forming an opaque wall. This threshold
is the requested visual scenario, not a claim about real cloud ceilings; small
clouds already photographed into the landscape remain.

Lower terrain has more visible forward movement without moving the far mountain.
A separate canvas adds depth-projected water glints with changing wave phase;
a cached blue-water mask avoids drawing highlights over islands and clouds.
It uses existing local imagery, caps resolution/frame rate, and freezes with
the same pause/offscreen/reduced-motion state. This remains a photographic
near-field parallax treatment, not navigable 3D geographic terrain.

The NAV button immediately below HUD independently hides/shows the bottom
speed/altitude/camera/weather controls. Hidden controls leave the keyboard tab
order, the toggle retains focus, and the scene/camera does not jump. State is
retained across FPS/TPS. Indonesian and English action labels, expanded state
and a controlled-region ID are provided. Initial navigation remains visible so
the controls are discoverable. Defaults and shared ownship dynamics are unchanged.

ROUND 9 — deeper cloud coverage and an unobstructed viewing option
Seen in one second: IFA profile and an airborne aircraft over a bright cloud deck.
Idea (one sentence): visitors watch or pilot the same flight-lab scene, choosing
whether to keep its instruments and controls visible.
Live thing: independent formation/radar tracking, altitude-dependent atmosphere,
moving near-field water and separate HUD/NAV switches.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → raw overall 7.7;
strict house-style cap 6.5 for the retained reference-specific ornamental circuits
and mono avionics. These were explicitly requested and not redesigned here.
No direction redraw, new bitmap, dependency or invented profile content.
Top three problems and fixes:
1. `/private/tmp/ifa-formation-before/desktop-fold.jpg`: grey, sparse cloud coverage
   leaves lower gaps. Increase/layer white billows while protecting the mountain;
   fade members as well as opacity during an actual descent below 25,000 FT.
2. Before formation: the wingman remains at almost the same point. Add a smooth
   independent four-way path with related attitude and a matching radar contact.
3. Before controls: the bottom panel always obscures the lower view. Add NAV below
   HUD; `/private/tmp/ifa-formation-clear-view.png` shows the unobstructed view.

Verification: flight unit tests include 120 seconds of independent formation,
path continuity, radar bounds and a monotonic, smooth altitude/cloud-density sweep.
Live browser checks confirm white cloud pixels and dense lower coverage, moving
wingman/attitude/radar/water, independent HUD/NAV switches across cameras, no
viewport jump, pause/reduced motion and no runtime/hydration errors. NAV fits
below HUD without weather/control collisions at seven widths (360–1920px).
An actual browser descent reached 24,870 FT with cloud cover 0.1979 and gentle
ground scale 1.0042; low-altitude and night captures were opened and reviewed.
The existing full cruise/control-surface regression also passed. Targeted ESLint,
TypeScript and flight unit tests passed. Source taste lint retains 51 house-style
findings in the requested reference/avionics treatment, distinct from code errors.
Final production builds passed with both webpack and Turbopack. All six final
inspector sheets in `/private/tmp/ifa-formation-final/` were opened and reviewed:
0 failures / 6 warnings, versus 0 / 5 before. The extra margin warning measures
the added NAV instrument label near the scene edge; the enclosing hero retains
equal outer bounds and the existing layout. Other warnings concern retained
instrument size/anchor diversity, supplied long copy, the image-based title and
live canvas rather than footage. No new external image or clip was introduced.
No commit, push or deployment was performed.

## Revision: clear mountain corridor at 40,000 FT

The cloud field previously positioned cloud centers near eye level, allowing
large approaching sprites to cover the mountain even at the requested cruise
altitude. Cloud placement now accounts for sprite height: the upper edge stays
below the horizon, and actual altitude gradually moves the simulated deck below
the camera. Selecting a target altitude alone does not move the scenery.

TPS also has a separate sparse foreground layer: 18 small, low-opacity wisps
pass around the wing/body region, in front of the aircraft but below the forward
view. Both layers use the same distance, attitude, weather tint and pause state.
Canvas projection dimensions no longer include CSS bank/overscan transforms.
Moving terrain is confined to the lower near field, avoiding a duplicate scaled
mountain over the distant peak. Ground scale, pitch gain, maneuver physics,
800 KTS / 40,000 FT defaults, controls and profile layout remain unchanged.
This is an illustrative cloud deck, not measured flight-altitude weather.

ROUND 8 — cloud depth and mountain visibility
Seen in one second: IFA profile beside a cruising aircraft above a visible mountain.
Idea (one sentence): preserve the mountain as a distant reference while nearby
clouds convey forward travel below and around the aircraft.
Live thing: shared flight-distance-driven cloud depth, with thin passing wing wisps.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7.
Caps applied: existing reference/avionics styling exceptions remain; no new
direction draw, layout change, dependency or bitmap was needed for this repair.
Top three problems and fixes:
1. User screenshot / `/private/tmp/ifa-cloud-alt-before/desktop-fold.jpg`:
   approaching clouds obscure the mountain. Position cloud tops, not centers,
   below the horizon; validate an unobstructed forward corridor across five cycles.
2. Prior terrain layer can redraw a scaled mountain over the distant peak.
   Limit moving ground to the lower scene and retain the far mountain silhouette.
3. Behind-aircraft-only clouds do not pass around its body. Add sparse foreground
   wisps, clipped to the lower view, without restoring an opaque wall ahead.

All six final inspector sheets in `/private/tmp/ifa-cloud-alt-after/` were opened
and reviewed. Desktop, tablet and phone retain the mountain and existing layout.
Inspector retains 0 failures / 5 existing warnings (instrument size/anchors,
image-based title, supplied long copy and live canvas rather than video).
The aircraft remains a procedural illustrative mesh, not a photoreal CAD model.

Production build and TypeScript passed. Flight unit tests now check cloud tops,
the actual-altitude deck offset, and the clear 40,000 FT horizon across several
travel distances. Focused browser pixel tests found zero cloud alpha in the
mountain corridor across five frames, changing translucent pixels around the
wings, stable default altitude, shared pause and reduced-motion freeze, and no
runtime/hydration errors. No commit, push or deployment was performed.

## Revision: 800 KTS / 40,000 FT cruise and smooth angular inertia

`FLIGHT_DEFAULTS` now initializes actual flight state, selected controls and the
server-rendered HUD/MFD values to **800 KTS and 40,000 FT** together. Initial Mach
is derived from that same speed; the aircraft does not accelerate/climb from
480 KTS / 28,000 FT after loading. TPS remains the default camera, with the HUD
switch and the approved restrained altitude optics unchanged.

The earlier 35,000 FT ceiling cannot accommodate the requested cruise altitude.
The simulation ceiling is now 50,000 FT, explicitly communicated to leave room
to climb above the 40,000 FT start; maximum speed remains 1,043 KTS. These are
illustrative simulation settings, not certified aircraft performance claims.

Bank and pitch now use an exact critically damped angular response with persistent
angular velocity. Rotation builds gradually, and changing direction brakes the
existing angular velocity before reversing. No bounce or decorative wobble is
added. The rendered control-surface mix and G-load use these same angular rates,
rather than estimating rates from renderer timing. Existing chase-camera lag
therefore follows a smoother ownship trajectory. Jet length/core modulation is
smaller and lower frequency, avoiding the previous high-frequency sampled flicker.
Pause/reduced motion and FPS/TPS state continuity remain intact. No new asset,
dependency, layout change or external write was introduced.

ROUND 7 — cruise initialization and motion polish
Seen in one second: the same IFA profile with a cruising TPS aircraft.
Idea (one sentence): the flight-lab profile starts already airborne at the
requested cruise condition, with physically coherent-looking maneuver response.
Live thing: steer the shared aircraft with inertia and articulated control surfaces.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7.
Caps applied: no new art direction for this component-only change; existing
reference/avionics exceptions remain. Source taste lint still reports the same
51 house-pattern findings in the preserved branded/instrument styling, not
ESLint or compilation errors. Browser inspector uses explicit exceptions.
Top three problems and fixes:
1. `/private/tmp/ifa-cruise-before/desktop-fold.jpg`: initial readouts still show
   480 KTS / 28,000 FT. Centralize defaults and derive SSR readouts from flight state.
2. Prior maneuver response: angular velocity changes immediately when the pointer
   target reverses. Preserve angular rate with critically damped dynamics; unit
   tests verify braking before reversal and matching 30/60Hz responses.
3. Prior exhaust response: high-frequency modulation aliases in the 30fps renderer.
   Use subtle, lower-frequency engine modulation without a bouncing aircraft.

All six final sheets in `/private/tmp/ifa-cruise-after/` were opened and reviewed,
plus live right-up/left-down maneuver captures and FPS with the HUD hidden.
Inspector before/after: 0 failures / 5 warnings, unchanged. The logo h1, supplied
long statement, instrument size/anchor diversity and live scene without footage
explain the warnings; the procedural mesh still lacks CAD-level photoreal detail.

Validation passed: production build, TypeScript, targeted ESLint and flight unit
tests. New assertions cover consistent neutral 800/40,000 cruise, angular inertia
on reversal, frame-rate independent angular response and the 50,000 FT cap.
Live WebGL browser checks verify actual initial values, selected defaults and all
altitude readouts, climb above the starting altitude, hinge response, exact native
1,043 KTS selection, 50,000 FT controls, HUD switching across FPS/TPS, pause,
reduced motion, no runtime/hydration errors and responsive controls at seven widths.
No commit, push or deployment was performed.

## Revision: HUD switch, TPS default, restrained altitude and hinged surfaces

This revision supersedes the aggressive altitude optics in the preceding entry.
TPS is now the initial camera. An accessible HUD switch at the right edge of the
scene hides the complete green overlay in either camera, without pausing flight,
removing instrument nodes, moving the scene or hiding the physical FPS displays.
Its pressed state, action label and eye icon reflect visibility in Indonesian
and English. The selected visibility survives FPS/TPS switches during the visit.
Existing site layout, margins, logo, copy and animated profile circuits remain.

`FLIGHT_LIMITS` centralizes the **user-requested simulation** range of 180–1,043
KTS and 1,000–35,000 FT. These values are not presented as certified F-35 limits.
Sliders, +/- controls, physics clamps, airflow and engine normalization share the
same bounds. A one-knot slider step allows its exact 1,043 endpoint, including
native keyboard End. Actual airspeed cannot exceed the cap on descent; altitude
cannot exceed the ceiling through mouse controls either. At the floor/ceiling,
vertical speed reflects actual travel and outward pitch commands level off.

Altitude once again uses restrained scenery movement: ground scale stays within
0.98–1.04, ground displacement within ±2%, cloud height offset within ±24 scene
units, and horizon pitch gain returns to the earlier 0.55. Selecting a target
does not directly reposition or resize scenery; actual altitude changes gradually
through the shared flight model. The stronger speed-linked forward traversal is
retained. This removes the excessive zoom/cloud displacement from the last pass.

The procedural TPS aircraft now has actual separate moving surfaces: left/right
trailing flaperons, two all-moving horizontal stabilators and trailing rudders
on both canted vertical fins. Static wing/fin geometry ends at the hinges rather
than drawing a duplicate full fixed surface underneath. Each moving mesh rotates
about its own hinge; rudders follow their canted hinge axes. Bounded mixing uses
bank/pitch plus maneuver rates with damped movement. Flaperons move oppositely
for roll, stabilators combine pitch and differential roll, and rudders coordinate
turns. Pause/reduced motion freeze the same rendered hinge rotations. This is
illustrative flight-control animation, not a certified flight-control law or a
licensed CAD mesh. No new assets, dependencies or remote model requests.

ROUND 6 — controls and altitude correction
Seen in one second: the IFA profile beside a TPS aircraft in moving weather.
Idea (one sentence): visitors choose between instruments and an unobstructed view
of the same controllable aircraft.
Live thing: HUD visibility, camera switches and articulated flight controls.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7.
Caps applied: existing reference-specific branded gradients/hairlines and
functional green mono avionics/glows remain deliberate exceptions. No new
direction was drawn for this focused component update. The inspector's long
statement and font-count exceptions are unchanged and explicit.
Top three problems (most visible first), with screenshot and fix:
1. User attachment / `/private/tmp/ifa-hud-surfaces-before/desktop-fold.jpg`:
   green instrument graphics obstruct the view. Add a right-edge HUD switch;
   `/private/tmp/ifa-hud-off-tps.png` and `ifa-hud-off-fps.png` show both clear views.
2. User feedback on the last altitude pass: ground/cloud layers move too far.
   Restore gentle, bounded optics across the whole permitted altitude range;
   `/private/tmp/ifa-altitude-gentle.png` shows a gradual climb with stable scenery.
3. Before TPS model: fins/wings only moved as one rigid aircraft. Split and hinge
   the relevant surfaces; `ifa-surfaces-right-up.png` and
   `ifa-surfaces-left-down.png` show opposite maneuver poses.

Final inspector: 0 failures / 5 warnings, unchanged from before. Warnings concern
existing instrument font sizes/anchors, image h1, supplied statement length and
no prerecorded video in a live scene. All six final screenshot sheets in
`/private/tmp/ifa-hud-surfaces-after/` were opened and reviewed. Physical controls
remain small on phones and the procedural aircraft still lacks CAD-level detail;
these limitations are not represented as photoreal aircraft accuracy.

Validation passed: production build, TypeScript, targeted ESLint and flight unit
tests (hard speed/altitude bounds, actual vertical speed at bounds, gentle optics
at min/max and out-of-range input, opposite roll/pitch surface mixing). A live
WebGL browser test verifies TPS default; HUD hide/show across cameras without
layout shifts; exact keyboard maximum and clamped +/- controls; gradual actual
climb; rendered hinge quaternion angles reversing for both maneuver directions;
pause/reduced motion; no runtime/hydration errors; and HUD-button bounds without
weather/control collisions at 1920, 1440, 1200, 1024, 768, 390 and 360px.
No commit, push or deployment was performed.

## Revision: perceptible airspeed/altitude and animated profile circuits

User feedback correctly distinguished changing telemetry from perceivable motion.
The previous terrain cycle was 8,500m with only 25% growth; cloud altitude was a
small screen-space offset. More importantly, all generated cloud centers were
below eye level, so most nearby billows moved behind the opaque dashboard.
Numeric state tests alone did not catch this visual defect.

`flightScenery` now supplies explicit optical cues from actual speed, altitude
and traveled distance, not the control selector's target values:

- Foreground cloud depth advances at 2.4× simulated distance (cinematic depth
  compression). Some billows pass above/beside eye level and visibly traverse
  the windshield, rather than remaining hidden under the instrument panel.
- Terrain cycles every 2,200m with 68% expansion, while faster flight also widens
  the view slightly and increases peripheral airflow length/opacity.
- Ground scale varies inversely with actual altitude. Ground and distant scenery
  have separate bounded vertical parallax; cloud camera height is projected in
  depth, so near clouds respond more than distant clouds. Pitch affects the
  exterior horizon more clearly, without transforming the cockpit structure.
- These are illustrative optical gains for a small website scene, not exact
  aeronautical optics, a live camera or a replacement for certified simulation.

`ProfileCircuit` preserves the reference's perimeter paths and moves blue light
segments with small heads along their real path lengths. The logo underline has
a traveling highlight and a timed endpoint response. No text is animated or
hidden. Loops stop offscreen/when the tab is hidden, honor reduced motion, and
share the cockpit's user pause switch. All placement is deterministic during
SSR/hydration. No imagery, dependency, external service or deployment was added.

ROUND 5 — perception correction (two local look/fix passes)
Seen in one second: IFA profile alongside a cockpit passing through clouds.
Idea (one sentence): the IFA flight lab makes changes in its controls visible
in the surrounding atmosphere, not only on the instruments.
Live thing: steer, select speed/altitude, and observe corresponding scenery.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7.
Caps applied: the user's reference explicitly requires blue/purple logo and
animated hairline circuits; existing green mono instruments, physical glows and
panel gradients remain simulator-specific exceptions. The long supplied copy,
image h1 and existing card margins are unchanged. Source-only taste lint still
reports 51 house-pattern findings (gradients, instrument lighting/mono, contact
numbering and unused eyebrow styles); this is not an ESLint or compile failure.
These are recorded, not hidden from the checker. Browser inspector exceptions
remain explicit as in the previous revision.
Top three problems (most visible first), with screenshot and fix:
1. `/private/tmp/ifa-flight-visual-before/desktop-fold.jpg` and the first motion
   captures: most nearby clouds were occluded by the panel. Move some cloud
   centers across eye level; final consecutive fast frames show changing billows
   across the windshield while the structure remains fixed.
2. Before motion captures: terrain traversal and altitude offsets were too small
   for the hero's viewport. Increase bounded optical gains and add real depth
   parallax; climb/descent captures now show the horizon and ground changing.
3. User attachment / before mobile: profile paths and underline were static.
   Add light segments constrained to their existing routes, with no copy reflow.

Before/after browser inspector: 0 failures / 5 warnings in both. Remaining
warnings are existing instrument size/position diversity, the logo image h1,
the supplied long statement and no prerecorded footage (this is interactive).
All six final sheets in `/private/tmp/ifa-flight-visual-final-trails/` were opened
at desktop/tablet/mobile widths. Consecutive fast-motion, slow, climb/descent,
night and TPS captures were also reviewed. The procedural TPS mesh and small
mobile instrument lettering remain the documented limitations.

Unit tests now cover visible cloud placement above/below eye level, speed-linked
optics, altitude-dependent ground scale and cloud projection, in addition to
flight dynamics. Focused real-browser checks pass for moving circuit segments
and underline, >2× foreground traversal rate at high versus low actual speed,
climb/descent ground size/height/cloud changes, shared pause, reduced motion
and no runtime exceptions. Tests wait for actual airspeed and compare simulated
seconds, not assumed wall-clock acceleration during parallel browser load.
The full existing flight/HUD/responsive/hydration regression, TypeScript,
targeted ESLint and production build also pass. No commit/push/deploy performed.

## Revision: reference profile, flight controls and continuous scenery

The hero now reuses the site's actual `public/images/logo.png`, the requested
Indonesian statement (with an English translation), one profile link, and faint
geometric strokes. The print/save action has been removed. Existing outer card
margins and the research/resource sections remain. No new raster assets,
dependencies, remote models or external writes were introduced in this revision.

The night reading gradient uses a wider series of same-color alpha stops rather
than an abrupt transparent-black edge. A subtle static SVG dither reduces visible
banding; night overscan has a dark backing. Dense cloud sprites are cached after
loading and advance using integrated flight distance. Two overlapping terrain
layers continuously zoom/crossfade using that same distance, with invisible
wraps. This is a layered flight simulation, not recorded video or live aerial
footage. Increasing throttle increases scenery traversal as well as actual KTS.

The two control levers select 180–720 KTS and 1,000–50,000 FT. Speed spools with
bounded acceleration. Selecting an altitude engages ALT HOLD, which commands
gradual climb/descent; manual pointer pitch temporarily overrides it. The toggle
also permits fully manual altitude control. Native ranges, +/- buttons and
localized labels support keyboard input. Pause freezes aircraft, clouds,
terrain, radar and telemetry together. Terrain and clouds do not use a separate
wall-clock animation that could drift away from the instruments.

TPS now uses actual bank/pitch, lagged chase heading and damped displacement,
with throttle-sensitive engine glow and maneuver-sensitive wing vapor. Pointer
up/down commands ownship climb/descent; left/right commands bank and coordinated
turning. Weather text no longer intercepts steering, but the GPS button and
provider link remain clickable. The procedural F-35-inspired mesh is still less
photoreal than the raster cockpit and is not represented as a CAD replica.

All HUD labels and scale geometry now share one SVG coordinate system. The
KTS/altitude scale strokes stop around the numeric readout boxes, while the
rotating pitch ladder is clipped to the center. A browser check samples actual
scale strokes against the readout text bounds at both maneuver extremes and
finds no intersections. Controls sit below the MFD glass; tablet/phone controls
flow below the scene rather than cover the instruments.

### Review and validation

ROUND 4 — reference profile and controllable flight
Seen in one second: the IFA brand and profile statement beside a flight deck.
Idea (one sentence): a profile introduction opens into a weather-aware,
controllable flight simulation.
Live thing: shared distance-driven scenery, ownship attitude and instrument data.
Layout words by section: hero=brand/flight split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.8.
Caps applied: reference-matching blue accents/hairlines and functional green
mono instruments, glows, beveled controls and existing bordered cards are
intentional. The long statement follows the exact user copy, so headline-lines
is explicitly allowed. Font-count is explicitly allowed for existing Norican
site branding, Inter body copy and functional monospace avionics; no decorative
extra font was added. The image-heading/small-title warning reflects the actual
IFA logo in the heading, not concealed replacement text.

Top three problems and fixes:
1. `/private/tmp/ifa-flight-controls-before/desktop-fold.jpg`: the night reading
   fade was too short and the scenery was visually static. Broadened/dithered
   the fade, increased clouds and added distance-driven terrain crossfades.
2. Initial control review: levers touched the bottom of the MFD glass. Moved
   the panel below the glass and reduced its internal lever-row height.
3. Initial maneuver test: upper-right weather text intercepted pointer steering.
   Disabled pointer interception on decorative text, preserving real controls.

All six final desktop/tablet/mobile sheets in
`/private/tmp/ifa-flight-controls-final/` were opened and reviewed, as were
night FPS/TPS, left-down/right-up TPS and 360px captures. Inspector: 0 failures,
5 warnings under the declared reference/instrument exceptions. Remaining
limitations are the procedural TPS surface detail and necessarily small cockpit
readouts on phones; the adjustable controls remain outside the small viewport.

Production build, targeted ESLint, TypeScript and `scripts/test-cockpit-flight.mjs`
pass. Unit coverage includes throttle bounds/acceleration, distance, altitude
capture, manual override and paused state. Browser checks pass for real throttle
and altitude changes, denser moving scenery, both TPS maneuver directions,
matching live coordinates, HUD stroke clearance, pause, reduced motion and no
hydration/runtime errors. Structural checks pass at 1920, 1440, 1200, 1024, 768,
390 and 360px: native aligned frame, full arch/sills, level glass, fitted controls
and no profile-text collision. No commit, push or deployment was performed.

## Revision: ownship controls, F-35 FPS/TPS, location solar lighting

This revision supersedes the earlier pointer-following wingman and fixed
17:00 dusk window. Pointer input now commands **ownship** bank and pitch, not
the distant formation aircraft. FPS is the default; TPS shows a locally built
Three.js F-35-inspired mesh from a chase camera. This is an illustrative
procedural mesh, not a licensed CAD model, an exact F-35 avionics replica, or
certified flight dynamics. No remote model, new dependency, weapons system,
tracking feed, or operational aircraft data is used.

### New cockpit asset

Built-in image generation produced an integrated level F-35-style cockpit with
one wide blank touchscreen, connected canopy pillars and sills. Saved as
`public/images/about/cockpit-f35-level.webp`, 1983 × 793, RGBA, 174,026 bytes;
Sharp quality 92, alpha quality 100. Source is
`/Users/ilhamfirmanashari/.codex/generated_images/01a15371-fa45-7512-a364-55350a06c4a7/exec-d272d722-363a-403c-9b75-de1ce8c0198b.png`.
The earlier cockpit assets remain intact.

Prompt set (built-in image tool, not CLI):

1. Photoreal pilot-eye F-35 Lightning II cockpit foreground, wide 2.5:1 canvas,
   level camera and screen, connected curved black canopy pillars, graphite
   metal/rubber/screws, one broad horizontal empty black panoramic display,
   restrained cyan physical switches, transparent windshield and left text
   margin; no pilot, hands, scenery, readable labels, HUD or displayed maps.
2. Targeted edit of that generated foreground: preserve the arch, right pillar,
   screen coordinates, lighting and native aspect; reconstruct only the lower
   left sill inward so the biography margin remains transparent. Do not make
   a vertical crop or a fade mask. Final physical silhouette begins beyond
   the source's empty 30% margin; responsive layout excludes only that margin.

The dashboard's radar/map/system divisions share a **single level screen** at
51.05% x / 58.4% y / 33.7% width / 19.1% height of the native image. No skew,
independent rotation, detached pillar, or stretched foreground is applied.
Hero height accommodates the complete arch; explicit width prevents the
aspect ratio plus minimum height from enlarging the card beyond its container.
The design skill preserved the existing site grid, biography, card margins,
themes and content while following the user's supplied cockpit reference.

### Flight and lighting behavior

`advancePilot` integrates bounded bank, pitch, coordinated heading change,
climb/descent, speed/Mach, G-load, angle of attack, fuel and geodesic simulated
coordinates. HUD tapes, heading scale, pitch ladder, roll pointer, nav screen,
TPS attitude and radar all read this same persistent ownship state. Switching
FPS/TPS does not restart the flight. Arrow keys are an accessible alternative
when the scene has focus; touch scrolling remains native.

The smaller lead aircraft follows its own steady formation path. Its bearing
is relative to ownship heading, and that same relative bearing/range places
the radar contact. A mouse command cannot directly steer this wingman. FPS
interior geometry stays rigid; the outside horizon moves opposite ownship
attitude. Overscan keeps the scenery covering the viewport during bank/climb.

The existing weather endpoint now requests daily `sunrise,sunset` alongside
current conditions. Provider ISO timestamps are converted using its returned
`utc_offset_seconds`, never the server's timezone. Source documentation:
https://open-meteo.com/en/docs (daily variables and timeformat/timezone).
The hook validates optional absolute solar timestamps. About's automatic mode
uses today's location sunrise/sunset: ±35 minutes around each event for dawn/
dusk, intermediate morning/noon/afternoon, night outside twilight. Sun position
advances along a visual arc across the daylight interval; its disk is hidden
before actual sunrise/after sunset, or behind overcast/rain/storm. Moon/stars
are night-only. Missing/stale solar data falls back to the location-zone clock
with an explicit unavailable-schedule caption. These are illustrative sun
positions, not an astronomical azimuth projection or a live aerial image.
Manual previews do not alter the website theme or other dashboards' clocks.

Pause, offscreen/hidden state and reduced motion stop flight, cloud canvas,
jet effects, radar, telemetry and the TPS renderer. TPS loads Three.js only
when selected. It has a raster fallback if WebGL is unavailable/lost; geometry,
materials, textures, observers and RAFs are disposed on cleanup.

### Review and validation

Unit tests cover local forecast solar phases, invalid/stale schedule fallback,
forward cloud projection, ownship steering/climb/coordinate integration,
independent wingman/relative radar, deterministic initialization and pause.
Real-browser tests verify FPS default, smaller wingman, pointer/keyboard-ready
ownship controls, moving HUD coordinates, rigid glass/frame, live WebGL TPS,
shared attitude, pause, manual night/storm, automatic dawn through night,
reduced motion and no hydration/runtime errors. The live local weather route
also returned valid Lampung Selatan sunrise/sunset epochs.

ROUND 3
Seen in one second: a lecturer's profile beside a level panoramic flight deck.
Idea (one sentence): the lecturer's flight-lab view becomes a controllable,
weather- and location-time-aware window on the About profile.
Live thing: pilot the same simulated F-35 from FPS or TPS with matching HUD.
Layout words by section: hero=split panorama / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 7 → overall 7.6.
Caps applied: user-reference exceptions for green instrument typography,
glows, glass and bordered profile cards; no inspector failures. TPS procedural
surface/detail is less photoreal than the generated cockpit reference and is
not presented as CAD-accurate.
Top three problems and fixes:
1. First FPS capture: simulated coordinates overlapped the screen bezel.
   Raised the coordinate readout into the windshield HUD.
2. First day/tablet capture: sun sat outside the canopy opening. Repositioned
   it on a continuous daylight arc with a responsive coordinate mapping.
3. 1200px geometry check: minimum height plus intrinsic aspect enlarged the
   hero beyond its parent. Fixed explicit width and added a tiny vertical
   allowance for the border so the full arch fits without stretching.

Final inspector folder: `/private/tmp/ifa-ownship-final-round3`. All six
desktop/tablet/mobile sheets are reviewed. Remaining warnings concern the
instrument size scale and physically positioned instrument labels, the
existing card text insets, and no prerecorded video (the scene is interactive).
Final checks passed: targeted ESLint, production build, pure model tests,
pointer/FPS/TPS/solar browser tests, and full-arch/native-aspect/level-screen/
no-biography-collision/control-fit checks at 1920, 1440, 1200, 1024, 768, 390
and 360 pixels. No commit, push or deploy was performed in this revision.

## Revision: formation flight, shared radar contact, and dusk

Added a rear-view lead aircraft inside the existing connected windshield, not
another cockpit layer. The established deck aspect, bezel coordinates, cards,
and margins are unchanged. This is a perspective-styled **2.5D raster + code**
scene, not an imported articulated 3D model or an operational aircraft tracker.

New assets generated with the built-in image tool on 2026-10-24:

- `public/images/about/formation-fighter.webp`: 960 × 640 RGBA, 66,996 bytes,
  converted using Sharp quality 90 from
  `exec-1a32158e-6a59-43f6-be6e-4b5f924c3c4d.png` in the generated-images
  session `01a15371-fa45-7512-a364-55350a06c4a7`. Prompt: a single photoreal
  F-35-style gray stealth fighter, airborne with gear retracted, directly from
  behind and slightly above, flying away; complete wings and canted tails;
  dark centered engine nozzle; actual transparent background; no flames,
  scenery, logos, weapons, text, or motion blur. Flame is rendered separately.
- `public/images/about/aerial-dusk.webp`: 1536 × 1024 RGB, 149,908 bytes,
  converted at quality 85 from `exec-60fa91d2-1e72-44fa-973c-5858ced50e33.png`
  in that same generated-images session. Lighting-edit prompt references the
  existing day landscape: warm golden-hour amber/peach horizon and cloud rims,
  cool blue-violet shadows, blue upper sky, preserve coastline, volcano,
  viewpoint and cloud composition; no sun disk, aircraft, moon, stars or text.

`use-formation-flight.ts` runs one bounded, exponentially damped contact model
at a capped ~30 fps. Its bearing and simulated range drive the visible jet,
bank/pitch/scale, radar contact position, and range readout. The radar beam
brightens that contact on sweep intersection rather than blinking unrelated
random dots. Mouse leave returns toward the formation center; touch scrolling
is not captured. Exhaust core/plume/heat shimmer, navigation strobes, and short
wing vapor are attached to the airframe, so banking cannot detach the flame.
Airframe exposure follows day/dusk/night. Pause, offscreen/hidden state, and
reduced motion stop the aircraft, exhaust, and radar together.

Automatic phase uses the existing location-timezone clock: day 06:00–16:59,
dusk 17:00–17:59, night 18:00–05:59. This is an explicit visual time window,
not a calculated astronomical sunset. Manual AUTO/DAY/DUSK/NIGHT switches do
not alter the site's theme or other dashboards. Dusk warms clouds and the
cockpit, lowers the sun, and retains rain/storm behavior; moon/stars appear
only at night in suitable weather.

Validation: production build, targeted ESLint, projection/model unit checks,
and real-browser formation tests passed. Browser tests cover matching plane/
radar bearings under horizontal/vertical pointer input, bounded silhouette,
moving exhaust/sweep, pause, reduced motion, automatic 17:15 dusk and 18:00
night, manual day/night, and control fit at 1024/768/390/360px. Separate existing
geometry checks retain a single uncut connected frame at six viewport widths.

### Visual critique — formation revision

Reference remains the user's cockpit screenshot; the frontend design skill
kept the approved card grid, margins, and whole cockpit structure intact.
Seen in one second: a personal profile alongside a formation-flight cockpit.
Live thing: pointer-guided lead aircraft detected by the same simulated radar.
Layouts: hero=split panorama / profile=cards / research=thumbnail index /
resources=links. Scores: design 7.5, usability 8, creativity 8, content 7;
weighted overall 7.7. No claim of a fully volumetric flight simulator.

Reviewed all six inspector sheets in `/private/tmp/ifa-formation-after` plus
day/dusk/night/storm and mobile detail captures. Inspector: 0 failures, 5
warnings. Tiny LEAD/SIM and MFD readouts are functional cockpit labels, not
marketing copy; the footage warning is addressed by actual interactive motion.
The existing profile/card insets and instrumental type sizes explain the
remaining heuristic warnings; outer margins are unchanged.

Top three checks/fixes: (1) a fourth time switch could crowd mobile controls;
reduced switch width while retaining 42px height and verified fit at 360px;
(2) independently animated radar dots would not represent the jet; replaced
them with the single shared contact; (3) a flame left outside the aircraft
transform would separate during bank; all engine layers share its transform.

## Artwork provenance

Three independent AI-generated raster layers, created for this project with
the image-generation tool on 2026-10-24. No third-party aircraft photography,
aircraft branding, or externally licensed model is embedded.

- `public/images/about/cockpit-frame.webp`: transparent 1536 × 1024 canopy and
  instrument panel, converted from generated RGBA PNG with Sharp (quality 90,
  alpha quality 100). Prompt: photorealistic first-person modern fighter cockpit;
  curved black metal canopy; upper windshield transparent; lower console with
  three empty dark glass multifunction displays, neutral lighting, cyan buttons;
  no pilot, hands, scenery, logos, or readable labels. Instrument graphics are
  separate, animated HTML/SVG layers aligned to the displays.
- `public/images/about/aerial-day.webp`: generated 1536 × 1024 aerial landscape,
  converted with Sharp (quality 85). Prompt: photorealistic high-altitude view
  above Indonesian volcanic islands and coastline, layered cumulus clouds,
  clear blue sky, horizon around 56%; no aircraft, cockpit, sun, moon, or text.
- `public/images/about/aerial-night.webp`: edit of that day image preserving
  its geometry, converted with Sharp (quality 85). Prompt: transform the exact
  landscape into a deep navy night scene with moonlit clouds, faint coastal
  settlement lights; no moon, stars, cockpit, or text.

The scenery is illustrative, not a live aerial camera or satellite feed.
Surface weather and named location come from the existing local-weather hook;
flight coordinates/altitude/speed/radar are explicitly labelled as a simulation.
The sun, textured moon, stars, cloud motion, precipitation, lightning, HUD,
navigation and radar are independently animated code layers.
Research thumbnails reuse the site's existing course artwork.

## Visual review

Reference: user-provided About composition. Preserve the site's existing
container, margins, border radius, typography, themes, and navigation instead
of applying a different visual identity.

Reviewed real-browser desktop (1440), tablet (768), and mobile (390) screenshots.
The first review caught cropped HUD readouts and a hidden sun at desktop width;
both were repositioned. Hero height was reduced to bring the profile cards
closer to the reference. Mobile stacks the introduction above the complete
cockpit rather than cropping instruments into an unusable sliver. Controls
remain interactive, with a separate caption identifying simulated telemetry.
Education is populated only from the existing API, with an honest empty state
when unavailable; no degrees, dates, or publication counts were fabricated.

Inspector exceptions follow the requested reference and functional cockpit:
existing bordered cards/rounding, small instrument labels and monospace
telemetry, photo gradients, and light/shadow effects. The custom live animated
composition takes the place of a prerecorded footage clip. Container/card
edges are aligned even though inner text starts at different card paddings.

Functional browser checks cover sun/moon exclusivity, automatic local night
despite a stale daytime weather flag, moving clouds/radar/telemetry, drizzle,
heavy rain, lightning, pause, reduced motion, named location, hydration errors,
and horizontal overflow at tablet/mobile widths.

### Critique, final round

Seen in one second: a personal profile beside a working aircraft cockpit.
Idea (one sentence): explore an Informatics lecturer's profile through a
weather-aware flight-lab window.
Live thing: local weather, local day/night, moving clouds and instrument
displays, pointer parallax, selectable weather previews.
Layout words by section: hero=split / profile=cards / research=thumbnail index /
resources=links.
Scores: design 7.5 · usability 8 · creativity 8 · content 7 → overall 7.7.
Caps applied: no inspector failures; reference-mandated card borders, About
label, cockpit glow and instrument typography are intentional exceptions to
the skill's generic house style, not a replacement design direction.
Top three problems (most visible first), each with the screenshot and fix:
1. `tablet-fold.jpg`: when Education is hidden, the focus card became a narrow
   four-column row. Fixed to two columns unless that card spans the entire row.
2. Night weather preview: the daytime gray overcast tint lightened the night
   scene. Fixed with a separate navy night tint and darker moving clouds;
   verified again in `/private/tmp/ifa-about-dark.png`.
3. `mobile-fold.jpg`: cockpit controls require scrolling after the readable
   introduction. Keep this deliberate stacked composition rather than shrink
   the biography or crop away the console; the complete cockpit follows
   immediately. Header breakpoints remain the existing site's behavior.

Final inspector: zero failures; the no-video warning is addressed by real-time
layered animation, and the margin heuristic measures unequal inner text insets
instead of the equal outer hero/card bounds. English copy, visible About menu,
print action, light/dark themes, and all weather controls were browser-tested.

## Revision: forward flight and panoramic cockpit

The user's visual review superseded the original self-assessment: lateral cloud
translation, a wandering plane icon, cramped framing and a detached blue toolbar
did not communicate forward flight convincingly. These have been replaced.

### New generated foreground

Built-in image generation (not CLI), saved to
`public/images/about/cockpit-panoramic.webp` (1983 × 793, genuine alpha,
237,590 bytes, WebP quality 92 / alpha quality 100). The original foreground is
retained non-destructively. Generated source:
`/Users/ilhamfirmanashari/.codex/generated_images/01a15371-fa45-7512-a364-55350a06c4a7/exec-e3c1de43-f09a-4f42-a831-c050734cd15b.png`.

Final prompt:

> Photoreal cockpit foreground for an interactive wide website hero, not a
> website screenshot. Seated pilot's eye view looking straight ahead into a
> modern single-seat fighter cockpit. Panoramic curved black metal canopy side
> pillars with rivets, cropped off the upper edge, no complete small arch.
> Windshield fully alpha transparent, no sky or scenery. Wide shallow dashboard
> at the bottom, four empty dark multifunction screens, square physical bezel
> buttons, rotary knobs, small cyan/green LEDs. Navigation near center, radar to
> its right, systems to its left and a small far-right status display. Brushed
> metal, rubber, screw heads, subtle glass reflections, neutral daylight with
> warm light from the right. No pilot, hands, aircraft nose, wings, ground,
> landscape, HUD or readable labels. Only physical cockpit on transparency.

### Motion model and review

`cockpit-flight.ts` projects camera-space cloud positions with `focal / depth`.
Only depth advances; cloud world-space x/y stay fixed. Near clouds therefore
grow and accelerate outward/downward from the vanishing point rather than slide
across the scene. Clouds recycle beyond the far clip with an opacity fade.
`CockpitAtmosphere.tsx` renders 34/52 depth-sorted cloud layers at a capped 30 fps
and 1.5 DPR, plus restrained peripheral condensation/airflow traces. The existing
cloud raster is reused. The horizon no longer rocks or loops in scale. This is
a perspective-rendered 2.5D visual simulation, not a volumetric flight engine.

The aircraft marker stays forward-facing and fixed; the textured navigation map
and route advance beneath it. Radar rotation stays circular inside its bezel.
Hardware-styled view/weather buttons sit below the MFD glass, with keyboard
focus, pressed states and mobile-sized targets. Pause, hidden/offscreen state
and reduced motion stop both canvas and CSS motion.

ROUND 2
Seen in one second: a wide forward cockpit view beside the profile.
Idea (one sentence): the profile opens onto a weather-aware forward flight.
Live thing: projected approaching clouds, radar, moving map, local weather and
time, physical-view controls.
Layout words by section: hero=panoramic split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 7 → overall 7.6.
Caps applied: the supplied reference takes precedence over house-style bans on
blue name accents, physical instrument glows, panel gradients and small mono
instrument labels; no inspector failures remain.
Top three problems (most visible first), each with screenshot and fix:
1. First revision frame: enlarging the panel cropped both canopy pillars and
   looked like an open dashboard. Kept the right physical pillar and composed
   the left pillar at the reference's edge; the full panel spans the scene.
2. First revision frame: the controls overlapped the bottom of the radar glass.
   Moved them below the glass, onto the panel's lower edge.
3. `/private/tmp/ifa-cockpit-after/tablet-fold.jpg`: an adjacent narrow profile
   column still limits the panorama on tablet. Keep the requested site layout;
   on phones the complete cockpit is stacked below the readable introduction.

Before/after inspection: 0 failures in both, measured hero media 45% → 49%;
cockpit scene width 77% → 100%. Warnings for size count/ragged text anchors come
from flight instrument readouts with their own physical positions; no footage
is needed for an interactive scene. Reviewed all desktop/tablet/mobile final
sheets, actual day/night/storm screenshots, and four consecutive motion frames.
Validation: `node scripts/test-cockpit-flight.mjs` checks forward projection,
foreground expansion, no lateral drift, depth wrapping, deterministic placement
and frame-rate independence. Browser checks also verify the fixed plane marker,
moving canvas, pause, automatic night, weather modes and reduced motion.

ESLint on the changed About sources and projection test passes, as does the
production build. The skill's source-only pattern lint reports 34 house-style
findings (physical sun/radar gradients, light/shadow, instrument mono, reference
About label/timeline). These are the explicit reference/simulator exceptions
listed above, not compile or functional failures; the browser inspector passes
with those exceptions declared. No deployment was performed in this revision.

## Structural correction: one connected cockpit

User feedback identified a real defect missed in the prior review: the separate
`windshieldRib` crop ended abruptly above a dashboard from another location.
That element and its CSS are removed. The new foreground is **one continuous
render**, including both canopy pillars, their feet, the instrument panel and
connected sidewalls. No additional pillar crop, mask or independently transformed
structural part is used.

New asset: `public/images/about/cockpit-connected.webp`, 1983 × 793 RGBA WebP,
162,036 bytes, quality 92 / alpha quality 100. Generated with the built-in
imagegen tool by editing `cockpit-panoramic.webp`; the prior assets are retained.
Source: `/Users/ilhamfirmanashari/.codex/generated_images/01a15371-fa45-7512-a364-55350a06c4a7/exec-aa041edb-abb4-44d9-a0fe-c1947fe54bc3.png`.

Final prompt: recompose the reference as one structurally coherent cockpit on a
wide 2.5:1 transparent canvas, left 36% empty for profile text and all aircraft
parts in the right 64%; viewing center x=73%; left canopy pillar from x=56% at
the top to x=43%, y=76%, continuously attaching into the panel shoulder; right
pillar from x=91% at the top to x=97%, y=78%; continuous welded/bolted joints,
one vanishing point, consistent scale and daylight; one curved dashboard and
sidewalls continuing to the bottom; three blank dark MFDs with real bezel
buttons (systems left, navigation center, radar right). Preserve photographic
metal, screws, cyan buttons and actual alpha. No duplicates, floating parts,
rectangular seams, disconnected feet, arbitrary clipping, pilot, scenery,
HUD graphics or readable text.

All physical geometry and MFD overlays share the same `.deck` with the source's
exact 1983:793 ratio. `background-size: contain` prevents stretching. Measured
screen glass coordinates on the source are mapped to that plane, not to
independently sized viewport layers. The reading scrim is now inside the world
background **behind** the aircraft, so it cannot wash out a structural join.
Responsive views crop only the empty source prefix (32%); opaque aircraft pixels
start at x=647/1983 = 32.627%, leaving the complete physical sidewall in view.
Tablet/phone stack the profile above the full cockpit rather than distort it.
The cloud vanishing point follows the same optical center through that crop.

ROUND 1 — structural correction
Seen in one second: a connected cockpit interior beside the profile.
Idea (one sentence): one aircraft structure frames a forward-moving sky.
Live thing: existing forward cloud field, instruments, weather and day/night.
Layout words by section: hero=panoramic split / profile=cards /
research=thumbnail index / resources=links.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 7 → overall 7.6.
Caps applied: user-reference exceptions for instrument styling and existing
cards remain. The previous numeric score did not establish geometric correctness;
the new structural checks below explicitly cover it.
Top three problems (most visible first), each with screenshot and fix:
1. User attachment / before desktop: rectangular cutoff at the pasted left
   pillar foot. Replaced both the pillar and panel with a single connected asset.
2. Before desktop: white profile fade erased the left sidewall. Moved the scrim
   behind the complete aircraft, leaving physical metal fully visible.
3. Before tablet: independently sized image layers stretched geometry. Unified
   native-ratio plane; on narrower screens remove only transparent margin.

Browser geometry checks passed at 1920, 1440, 1200, 1024, 768 and 390 pixels:
one structural frame, matching source aspect within Chrome's 1/64-pixel layout
rounding, full physical left/right bounds, common canopy/MFD plane, screen
coordinates matching the measured glass, no aircraft alpha overlapping profile
text, no horizontal overflow, no runtime or hydration errors.
The inspector's picture-count exception is intentional: removing the duplicated
canopy removes an extra counted background image. Existing four research
thumbnails remain unchanged; no unrelated image was added to replace the
duplicate solely to satisfy that count.

Final structural-revision inspector: 0 failures, four warnings for instrument
type-size/text-position diversity, no video (the scene is live canvas), and
inner text-margin heuristics on tablet. Outer card bounds stay aligned. All six
final desktop/tablet/mobile screenshot sheets were opened and reviewed. The
complete weather/motion browser regression also passes after the asset change,
including moving cloud canvas, stationary forward aircraft marker, day/night,
rain/thunderstorm, pause and reduced motion. ESLint and production build pass.
