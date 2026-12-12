# Panorama desktop theme

The Beranda hero has two selectable desktop themes. **Studio klasik** is the
previous default. **Studio panorama** is now the default interactive workspace overlooking
a fictional cyberpunk waterfront. The change-theme button sits beside the desk
lamp and channel navigation in the classic studio, and in the panorama controls
when the panorama is active. The browser remembers the selected theme;
`/?studio=panorama` also opens its shareable preview. No backend setting or account
data is changed. The hero's profile link opens `/about`.

The supplied reference determined this section's composition: the IFA identity
and profile introduction at left, a large city window, and a walnut desk with a
silver MacBook Pro, mechanical keyboard, lamp, plants, mug, clock, and robot.
No direction draw or seed was used because this is a single section following
the user's explicit visual direction. The frontend design skill guided the
screenshot review and the fixes to object placement, light intensity, modal
placement, and mobile composition.

## Animation and controls

### Living workspace (2026-11-11)

This revision supersedes the older notes below wherever they differ. No image
file and no package was added; everything is cut or derived from the three
registered plates and `panorama-robot.webp`.

**State.** `panorama-store.ts` holds the visitor's choices (pause, quality,
lamp, keyboard, laptop, robot) and saves them in `localStorage`. Canvases read
`panoramaEnv` while drawing, so no layer needs a React render to follow
another. The existing `FrameClock` is still the only canvas loop. GSAP runs
short timelines only: the laptop zoom, the robot, the mouse settling.

**Behind the glass.** All outdoor layers sit in one group clipped to the window
opening (minus the plant and laptop in front of it). The view does not follow
the pointer; only the robot does.

- *River* (`StudioRiver.tsx`): one small WebGL layer. It refracts the plate in
  ground-plane coordinates, so ripples grow toward the window, and takes wake
  crests, foam and cabin light from an effect texture painted by the fleet.
  Rain adds ring ripples. Without WebGL the earlier 2D strip refraction is used.
- *Ships* (`studio-fleet.ts`): six vessels (ferry, cruise boat, container
  barge, two water taxis, speedboat), about 1.6-2x the old size, on splines
  along the river bends at constant world speed. Hulls are drawn by code from
  boxes in the plate's perspective and lit per plate, then softened and graded
  toward the photograph. A photographic cut-out could replace `drawShip`
  without touching anything else.
- *Rail bridge* (`StudioBridge.tsx`): the photographed girder span is only
  about five plate pixels above the water. Over the channel (x 627-803) it is
  painted out with neighbouring water and replaced by a span that rises to
  about 21 pixels of clearance; the original deck remains on the bank. Ships
  pass under it and fade into the distance there.
- *Traffic* (`StudioTraffic.tsx`): cars on three photographed roads (measured
  centre lines with occlusion ranges, left-hand traffic), as lamps at dusk and
  night and small bodies by day. A six-car train crosses the rail bridge in
  each direction, following the gradient of the raised span.
- *Buildings*: lit rooms are the night plate's own window pixels, revealed in
  5 px blocks inside the daylight silhouette. Arriving at dusk, about a third
  come on over the next minute; at night a few switch off and on. Signs, the
  LED wall, running contour lights and beacons keep their earlier treatment at
  calmer rates.
- *Sky*: two cloud textures in three bands with different speeds; irregular
  lightning in a storm.
- *Glass* (`StudioGlass.tsx`): in drizzle, rain and storm, beads form on the
  pane and runners slide down at uneven speeds. A faint reflection of the lamp
  and the laptop appears against a dark sky.

**Laptop** (`StudioLaptop.tsx`, `laptop-screen.ts`, `mini-computer.ts`). The
display is one 640x390 canvas projected onto the photographed panel and
painted from the studio clock about twenty times a second, never through
React. Screens: Kali desktop (a terminal session, then a pointer opens the file
manager, enters a folder and previews a note), secure terminal, steganography
(LSB hide and read-back), network lab (TCP handshake and a sample route),
analytics dashboard, IoT sensors, research view. Auto rotates every 30 s.
Clicking the screen grows a viewer out of the panel (GSAP) and folds it back on
close.

The viewer's **mini computer** is a file explorer beside a terminal over one
in-memory machine. Clicking a folder or file types the matching command.
Commands are matched against a fixed table: `ls cd pwd cat tree mkdir touch
rm`, `caesar`, `base64`, `hash` (browser Web Crypto, local), `stego hide|reveal`,
`ping`, `traceroute server`, `hosts`, `scan --demo`, `iot status`,
`mqtt sub lab/#`, `mode`, and a few system commands. Network-looking commands
print prepared sample output with documentation addresses. Nothing is
evaluated or executed, no request is made, and files exist only in the page's
memory (at most twelve of the visitor's own).

**Desk.**

- *Robot*: blinks, glances and shifts its weight at uneven intervals instead
  of looping; head and drawn eyes follow the pointer within limits; a click
  waves from the shoulder, nods and speaks. The first click greets by the hour,
  then 22 lines play in a shuffled order. Sound only starts from a click.
- *Keyboard*: lighting recolours only the pixels where the plate shows LED
  light, per column in the board's perspective. Modes: static, rainbow wave,
  breathing, reactive typing (keys light as the laptop or the visitor types),
  off. Clicking the keys opens a card for mode, colour and brightness.
- *Lamp*: clicking the shade switches it and opens a card for brightness and
  warm, neutral or cool light. A cone of light follows the head; at night an
  unlit lamp leaves its corner dark.
- *Plant*: seven leaves turn on their stems by about a pixel in passing
  draughts. *Mouse*: dragged through refs with a small yaw; hidden on touch
  devices. *Steam* leans with the draught and shows best in cool hours. *Clock*
  digits glow more in a dark room. *Headphones* take a highlight on hover.

**Quality and motion.** High, Balanced (default), Low and Off in the settings.
Off, Pause and reduced motion leave one still frame; the clock keeps time.

**Checks on 2026-11-11** (Chrome, Apple M1 Pro, 1600 px wide, night with rain):
59-60 fps with a 16.7 ms median and 16.8 ms 95th-percentile frame at High,
Balanced and Low; single frames of 100-170 ms occur right after a quality
switch. The mini computer refused shell operators, HTML, path traversal and
inherited-property names, and made no network request. `tsc` and ESLint pass
for the home route.

### Latest revision: fitted facade trails, guest login and shared studio menu

Running trails render onto a separate offscreen layer, inside their own tower
regions. A daylight-derived roofline, inset by two source pixels, and a
per-pixel sky rejection mask clip that entire layer (including its halo) before
compositing. The trails can no longer float above a roof or in the adjacent sky.

Coffee now fills a wider, higher ellipse inside the mug, with a dark liquid
surface, crema/meniscus and small window reflections. Eight wider, softly
dispersing steam strands rise up to 145 source pixels, with additional vapor
puffs. The robot moved left to 42.4% of the scene, beside the mug; its shadow
moved with it.

The MacBook first shows a Kali-inspired guest-login illustration for 5.6 active
seconds. Its username and masked dots are static artwork, with **no input or
password fields, form submission or real authentication**. The readable viewer
offers “Mulai demo” / “Start demo”, including for reduced-motion users. After
the opening, the terminal plays hardcoded fictional sessions labeled DEMO.
It imports only React and its CSS. There is no shell, file/environment reader,
network request, server action, terminal bridge, dynamic evaluation, or access
to credentials or the visitor's system. No login data is collected. This is a
review of this presentation feature, not an audit of the complete application.

`studio-atmosphere.ts` shares the automatic/preview model across both themes;
`StudioSceneControls.tsx` shares the toolbar and scenery fields. The classic
theme now has the same time/weather, change-theme, pause and settings menu, plus
lamp, computer power, screen color and channel controls in its dialog. Global
pause persists independently of the classic channel carousel's temporary pause.
The change-theme action sits in the toolbar immediately above channel navigation.

Automatic scenery uses the weather location's time zone and forecast sunrise/
sunset through the existing solar-phase model. Manual overrides are explicitly
marked “Pratinjau” / “Preview”. The live desk clock stays independent. Dawn,
morning, noon and afternoon now use the daylight plate with distinct dawn/
morning/afternoon exposure and color grades; dusk uses the sunset plate, and
night the night plate. A separate sun follows solar progress behind the skyline
mask and moving clouds; it is suppressed during overcast/fog/rain/storm/snow.
Cloud coverage and drift respond to actual cloud-cover/wind data. This remains
three registered photographic plates with procedural lighting/motion, not six
separate filmed scenes. Device geolocation permission and service availability
determine the weather location; existing ITERA fallback behavior is preserved.

Validation: `/private/tmp/ifa-studio-revision/results.json` verifies the login,
no credential fields or terminal network requests, all six manual phases,
eight steam strands, robot placement, both themes' controls, persistent pause,
responsive classic dialogs and no runtime exceptions. A fixed-clock/forecast
test verifies automatic phases at 05:20, 08:00, 12:00, 16:00, 18:10 and 20:00
with sunrise 05:38 and sunset 18:11, plus actual overcast and 85% cloud cover.
`security-results.json` also verifies that the existing classic demo rejects
shell operators, private route navigation, HTML payloads and arbitrary code;
the code exercise parses its fixed rule rather than evaluating JavaScript.
Those interactions trigger no fetches. Reduced-motion users can enter the
visual guest session explicitly. TypeScript, targeted ESLint and production
build pass; no dependencies, remote assets or real authentication were added.

The final focused browser check found zero light alpha in seven samples of
the formerly floating strip beside the slanted tower, while trail offsets
continued advancing. It also verified that the classic analog clock's label
matches the weather time zone and only one change-theme action remains.
Final inspections: panorama 0 FAIL / 8 WARN, classic 0 FAIL / 9 WARN. All
eighteen final screenshots were opened. Classic additionally retains its
existing numbered channel controls, CRT text/button effects and multiline
typewriter headline via explicit inspection allowances; these were not
redesigned as part of adding the studio menu. Remaining warnings concern the
existing homepage typography, compact media controls, margins and channel row.

Review notes for this revision:
Seen in one second: a research desk beside a neon city with a guest demo laptop.
Idea: IFA's workspace is an interactive scene whose atmosphere follows local time.
Live thing: shared weather/time controls, moving city objects and a safe guest demo.
Layout: hero=tableau / teaching=records / skills=topics / agenda=calendar.
Scores: design 7.5 · usability 8 · creativity 8 · content 8 → overall 7.8 raw.
Caps: 6.5 for retained reference effects and existing homepage ornament.
Top three fixes: clip the floating facade trail; distinguish coffee from an
empty mug and increase vapor; expose both themes' controls with explicit preview
labels and an unmistakably fictional login/terminal session.

### Current revision: interactive desk and moving city

`StudioDeskObjects.tsx` supplies independent keyboard, mouse and coffee-steam
canvases. Keyboard lighting now recolors the actual photographed keycaps in
their original perspective. The floating glow dots and front light stripe were
removed. Clicking the keys cycles wave, spectrum, cyan, amber and off.

The photographed desk mouse supports pointer capture, touch dragging and arrow
keys, with bounds inside its mat. An edge-matched fabric reconstruction removes
the baked mouse before its silhouette and contact shadow move. The mug contains
a dark coffee surface; four translucent vapor strands rise, curl and dissipate
above its rim. The foreground mug still occludes the robot behind it.

`StudioRobot.tsx` gives the robot independent breathing/swaying and periodic arm
waves by default. Its head smoothly follows the pointer within the scene.
Clicking waves and requests a localized greeting through the browser's native
speech synthesis. Voice availability depends on the browser and installed
voices; a speech bubble remains the visual feedback. No audio service is used.

The desk clock centers `HH:MM:SS` above the weather location. Live ticks align
to system-second boundaries in the weather location's time zone; manual time
also includes seconds and advances from its selected value. Scenery, animation
pause and reduced motion do not stop the clock.

The MacBook keeps its measured four-corner projection. Terminal text is larger,
more contrasting, and shows a three-line moving output window instead of six
small lines. Clicking opens a native readable display viewer, starting at the
physical screen's current session time; Escape or Close dismisses it. Display
modes remain available in both the viewer and studio settings.

The waterfront now has ten independently routed vessels based on three
photographic hulls. Four architectural paths carry running light trails. The
measured tower billboard shows the existing local `cyber-map-loop.mp4`, mapped
onto its facade with fine LED rows. The clip pauses with the other animations
and when hidden/offscreen. Clouds now use three more visible drift layers
behind the daylight-derived skyline silhouette.

Current browser evidence: `/private/tmp/ifa-desk-browser/` and
`/private/tmp/ifa-desk-refined/`. The functional run verifies eight separate
object canvases, real frame changes to water/ships/lights/facade video/clouds/
keyboard/steam, pointer-driven head tracking, actual mouse dragging, RGB
switching, advancing clock seconds, and a robot-click speech request. The
speech API was stubbed to inspect its text/language; audible device output was
not automatically tested. The expanded terminal fits at 1440/768/390 widths;
pause freezes all object pixels and reduced motion stays still. No browser
runtime exceptions occurred. TypeScript, targeted ESLint and the production
build (229 pages) pass. No new packages or raster assets were introduced.

Final desk review: `/private/tmp/ifa-desk-final/` reports 0 FAIL / 8 WARN with
the established reference-style allowances. All nine screenshots were opened.
The remaining warnings concern existing agenda labels, the room's warm lamp,
retained homepage typography/margins, small scene controls, and the compact
mobile profile. The no-footage heuristic cannot see the actual local video
because its frames are projected onto a canvas. This does not justify changing
the rest of the existing homepage during this object-interaction revision.

Desk review, current round:
Seen in one second: a security workspace overlooking a moving neon harbor.
Idea (one sentence): the photograph becomes a desk the visitor can touch.
Live thing: draggable mouse, pointer-aware robot, coffee vapor and live seconds.
Layout words: hero=tableau / teaching=records / skills=topics / agenda=calendar.
Scores: design 7.5 · usability 8 · creativity 8 · content 8 → overall 7.8 raw.
Caps applied: 6.5 for retained reference effects and existing page ornament.
Top three problems and fixes:
1. User's keyboard crop: floating glow obscures keycaps. Remove additive light
   dots/stripe and tint the photographed keys in their own perspective.
2. First `mouse-drag.jpg`: a bright rectangle remains on the mat. Reconstruct
   just its occluded fabric with feathered edges, and place desk canvases under
   the shared weather/lamp illumination so they match the room's exposure.
3. User's laptop report: dense small text requires browser zoom. Increase text
   contrast/size, bound output to three lines, and add a readable native viewer.

The sections below retain earlier implementation and review history; the
current behavior above supersedes the older click-to-cycle screen and additive
keyboard descriptions.

### Independent waterfront objects

Lighting visibility revision: the previous afternoon strength was only .06 even
though its plate depicts sunset. The current strengths are .28 day, .36 morning,
.9 afternoon, .95 dawn, 1.2 dusk, and 1.4 night. Eighteen facade layouts now place
windows by floor/column, with stable lit offices, stable dark offices and grouped
9–27 second occupancy cycles with 1.3 second fades. Soft local spill surrounds
each window rather than uniformly flashing an entire building. A daylight-derived
silhouette rejects windows in sky gaps and beyond sloping roofs. Neon animation
reuses saturated light pixels from four actual sign/architecture regions and
travels through their alpha silhouettes; mast beacons remain independent.

The updated `/private/tmp/ifa-waterfront-browser/` run captures afternoon and
night lighting plus an enlarged skyline. One afternoon sample contained 542
active windows; over 17,000 light-layer channel values changed across 1.9 seconds.
Pause froze the actual layer pixels, reduced motion remained static, responsive
checks and runtime-error checks passed. The production build (229 pages),
TypeScript and targeted ESLint passed. No image asset or page layout changed.
Visual review corrected the initially overflowing sky lights and softened the
window glow; the existing composition and documented design-style allowances
continue to apply.

`StudioWaterfront.tsx` now owns separate **water**, **boats**, **building-lights**
and **mug** canvases. `studio-scene-layers.ts` provides their shared source-image
cache, source-coordinate placement, 30fps sampling, pause, offscreen suspension,
hidden-tab handling and disposal. Each object has its own time and renderer.

The river refracts the matching day/sunset/night reflection texture in thin,
depth-scaled strips, with irregular moving glints. Three photographic hulls are
sampled from the registered scene, silhouetted individually, and moved along
separate routes with perspective scaling, stern wakes and navigation lights.
Soft water patches replace their baked hulls before the water is animated;
moored background vessels and the harbor structures remain part of the plate.
The moving boats use photographed details rather than the previous triangular
canvas markers. The independently rendered facade windows, mast beacons and
neon panel vary in intensity, with stronger illumination at night.

The robot moved from beside the laptop to behind the mug. A separate photographed
ceramic silhouette renders in front of it; handle openings remain transparent.
The robot's bounding box clears the laptop and its animation stays interactive.
This remains a layered photographic scene, not a fully modeled 3D harbor.

Browser evidence: `/private/tmp/ifa-waterfront-browser/`. Checks verify four
separate canvases, changing actual water/boat/light RGBA samples, advancing ship
coordinates, complete per-object pixel/time freeze when paused, mug-in-front
ordering, robot/laptop clearance, responsive widths, reduced motion and no runtime
exceptions. No new image assets, remote models or dependencies were introduced.
Production build (229 pages), TypeScript, targeted ESLint, and source design lint
pass. The final inspection in `/private/tmp/ifa-waterfront-final/` is 0 FAIL /
7 existing-page WARN with the previously documented allowances. All nine final
screenshots were opened and reviewed; the object review fixed the hull ghosting
and confirmed the robot's foreground occlusion.

Waterfront review, round 1:
Seen in one second: a security workspace with a living harbor and robot behind its mug.
Idea (one sentence): the IFA desk looks out onto a harbor with its own moving objects.
Live thing: independently animated water, ships and city lights, controlled by the shared pause.
Layout words by section: hero=tableau / teaching=records / skills=topics / agenda=calendar.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7 raw.
Caps applied: 6.5 for retained reference effects and existing homepage ornament.
Top three problems and fixes:
1. User's river crop: the water reads as a still photograph. Animate a separate
   reflection-texture layer across the actual river contour.
2. First `river-and-robot.jpg`: old hull edges remain behind a moving vessel.
   Make each replacement patch opaque across the entire baked hull, feathering
   only outside its bounds.
3. User's robot crop: the robot collides with the laptop. Move it behind the mug
   and render the mug as a foreground occluder with open handles.

- Time: automatic local sunrise/sunset, sunrise, morning, day, afternoon, dusk,
  and night. Automatic uses the existing shared weather/daylight model.
- Weather: current conditions or manual clear, drizzle, rain, and thunderstorm.
- Outside: drifting cloud layers, twinkling nighttime facade windows and tower
  beacons, river shimmer, independent boats and wakes,
  a small maglev on the photographed waterfront corridor, falling rain, and
  occasional thunderstorm illumination.
- Robot: autonomous movement, pointer-following head, periodic waving, or still.
  Clicking waves and speaks a greeting; settings provide all movement modes.
- MacBook: animated cybersecurity terminal, animated globe, or screen off.
  Clicking the screen opens its readable viewer. The terminal types and displays local
  audit, network telemetry, and offline analysis demonstrations; its commands
  are presentation text and do not launch scans.
- Keyboard: clickable photographed RGB wave, spectrum cycle, cyan, amber, or off.
- Desk mouse: drag it inside its mat, or use arrow keys when focused.
- Coffee: dark coffee surface and independent animated steam above the rim.
- Lamp: 0–100% brightness; clicking the shade toggles the lamp.
- Clock: centered live weather-location time with seconds, or an editable ticking manual time. Clicking the
  clock opens settings. The clock is independent of the scenery preview selector.
- Global pause freezes canvas time and CSS animations. Reduced motion also
  freezes movement; the real clock continues telling time. Outdoor drawing
  suspends when out of view or the browser tab is hidden.

The scene is photographic layered artwork with canvas/CSS motion, not filmed
video or a fully modeled 3D room. Time changes crossfade three registered
photographic plates. Sun/moon lighting is part of those plates. The weather shade
and precipitation respond to conditions, but do not simulate full atmospheric
occlusion or physically render every object. No external models, image hosts,
video services, or new package dependencies were added.

## Generated assets and prompt set

Created with the built-in image-generation tool, then converted to local WebP
with Sharp. Source PNGs remain in the tool's generated-images directory. No
third-party photographs or clips were used; no external attribution is required.
The map texture inside the laptop globe is a small local vector drawing.

| Final file under `public/images/home/` | Purpose | Bytes |
| --- | --- | ---: |
| `panorama-studio-sunset.webp` | Registered base room, sunset | 276888 |
| `panorama-studio-day.webp` | Daylight variant | 270914 |
| `panorama-studio-night.webp` | Night variant | 247314 |
| `panorama-robot.webp` | Transparent robot, articulated in layers | 105920 |
| `panorama-world.svg` | Local illustrative globe texture | — |

Final prompt set (production briefs):

1. **Base / photorealistic-natural:** wide 16:9 developer home office,
   front-on 35mm architectural photography, walnut desk, large rectangular
   cyberpunk waterfront window, believable dense Jakarta-inspired futuristic
   high-rises with restrained cyan/magenta neon, peach sunset and fine clouds.
   Silver open MacBook Pro with dark code editor, RGB mechanical keyboard,
   articulated black desk lamp, IFA mug, notebook, plants, headphones, pegboard,
   partial leather chair. Blank black clock face for live digits. Leave room
   for a separately animated robot. Soft bright curtain at left for profile copy.
   Brushed metal, grain, leather, realistic reflections and contact shadows.
   No website UI, watermark, captions, or robot baked into the room.
2. **Day / lighting-weather edit:** preserve exact dimensions, locked camera,
   all object positions, silhouettes, perspective and black clock face. Change
   only lighting to morning/midday blue sky with wispy clouds, blue river,
   subdued neon, neutral daylight and warm task lamp. Remove the sunset sun.
   Do not add robot, digits, objects, or website UI.
3. **Night / lighting-weather edit:** preserve the same registered room and city
   geometry. Dark navy moonlit sky, sparse clouds, small moon, remove sunset sun,
   cyan/magenta city lights and reflections, warm task lamp, softly illuminated
   desk, RGB keys, legible natural shadows. No added objects, robot, clock digits,
   or website UI.
4. **Robot / product-mockup:** one isolated full-body desk companion robot on
   genuine transparent background. Photorealistic champagne brushed aluminum,
   graphite joints and actuators, black glass face, two cyan eyes, friendly
   articulated arms and legs, one hand raised to wave. Front three-quarter view
   from slightly above; warm sunset key light and amber task light. All limbs
   visible, no floor, text, watermark, cables, or other objects.

## Review and validation

### Revision: projected MacBook display, visible sky motion, and dark theme

`StudioLaptop.tsx` now projects a complete 640×390 display into four measured
corners of the photographic screen: `(1002,453)`, `(1284,459)`, `(1279,632)`,
`(989,617)` in the 1672×941 source plate. A projective matrix updates on resize,
so the toolbar, text, status bar, and globe all follow the photographed tilt and
perspective. Both screen modes fit their virtual display with no overflow.

The cybersecurity terminal types a command, reveals six complete output lines,
advances a progress bar, and cycles between three local demonstration sessions.
The global pause stops its time and reduced motion displays a complete session.
Hidden tabs and an offscreen terminal do not advance its timer.

Clouds use a periodic five-octave noise texture with two independent drift
speeds. A feathered roofline mask is extracted once from the registered daylight
image and reused in all lighting modes. This replaces the visibly rectangular
tower exclusions found during screenshot review. Night windows vary at different
rates and warm/cyan/magenta intensities; the three mast beacons pulse separately.

The hero background, profile text, neutral reading scrim, action, and scene
buttons now inherit site theme tokens. Dark mode therefore has a dark reading
area and light text, while the outdoor time-of-day selector remains independent.

The targeted browser evidence is in `/private/tmp/ifa-panorama-fit/`, including
enlarged terminal/globe captures. It checks the projected screen corners at
1440/768/390px (computed-matrix rounding error below 0.04 CSS px), no screen or
descendant overflow, animated terminal time, actual changes to sky and facade
pixels, paused terminal/canvas time, the complete reduced-motion session, both
site color themes, and absence of browser runtime exceptions.

Final revision validation: production build passes (229 pages), targeted ESLint
and source design lint pass with 0 FAIL / 0 WARN. The rendered inspection in
`/private/tmp/ifa-panorama-fit-final/` reports 0 FAIL / 7 existing-page WARN with
the seven documented reference-style allowances. All nine final inspection
screenshots and the dark-mode/close-up evidence were opened and reviewed. The
terminal chrome uses the site's text face; monospace is confined to actual
`code`/`pre` command content. No additional raster assets were generated for
this revision.

ROUND 3
Seen in one second: IFA's desk, a fitted live security terminal and a city window.
Idea (one sentence): the profile's desk becomes a security lab whose surroundings follow local conditions.
Live thing: typed security sessions, moving clouds, independent night lights and object controls.
Layout words by section: hero=tableau / teaching=records / skills=topics / agenda=calendar.
Scores: design 7.5 · usability 8 · creativity 7.5 · content 8 → overall 7.7 raw.
Caps applied: 6.5 for retained reference effects and existing homepage ornament.
Top three problems, screenshot and fix:
1. User's MacBook crop: rectangular content ignored the bezel perspective and
   clipped the last lines. Project the whole display with four measured corners
   and use a fixed-size terminal with a complete bounded six-line session.
2. User's dark-theme screenshot: the profile's white scrim stayed white. Replace
   fixed foreground/background colors with inherited theme tokens.
3. First `/private/tmp/ifa-panorama-fit/dark-night.jpg`: rectangular empty patches
   surround tall towers in the moving cloud overlay. Extract and feather the
   photographed roofline instead of subtracting rectangles.

Browser evidence is stored locally under `/private/tmp/ifa-panorama-browser/`.
The functional browser run checks both theme choices, persistence, image loading,
actual advancing canvas time, morning/clear, dusk/clear, night/rain, night/storm,
robot/laptop/RGB settings, lamp=0%, a manual 20:45 clock, pause, three viewport
widths, and reduced motion. Both browser pages reported no console exceptions.
No permanent tests mirroring presentation code were added.

The first whole-homepage design inspection reported 7 FAIL / 8 WARN. The repeated
failures concern the retained site's outlined cards, small text, hairlines,
calendar eyebrow and gradients, plus the new scene's intentional physical lamp
and keyboard lighting. The final inspection explicitly allows those seven rule
categories; it is not a claim that the whole pre-existing homepage follows the
skill's default house style. Source exceptions explain the physical lighting,
neutral photo scrim, actual code typography and floating modal shadow.

Final production build generated all 229 pages successfully. TypeScript,
targeted ESLint, whitespace checks and new-scene source design lint pass.
The final rendered inspection is **0 FAIL / 8 WARN** with the stated allowances,
at 1440, 768 and 390px. All nine final screenshots under
`/private/tmp/ifa-panorama-final/` were opened and reviewed. Remaining warnings
cover retained homepage font sizes, card descriptions and navigation margins;
the 30px tablet title and compact mobile description are deliberate scale
choices for the small photographic scene. The no-footage warning is expected:
the requested interactive weather/object motion is rendered locally instead.

ROUND 1
Seen in one second: IFA's workspace looking out over a neon waterfront.
Idea (one sentence): IFA's existing interactive desk opens into a day-and-night research workspace.
Live thing: change the light, weather and desk objects while the outdoor scene moves.
Layout words by section: hero=photographic tableau / teaching=records / skills=topics / agenda=calendar.
Scores: design 7.5 · usability 8 · creativity 7 · content 8 → overall 7.6 raw.
Caps applied: 6.5 for preserved reference/photo lighting effects and existing homepage ornament.
Top three problems (most visible first), screenshot and fix:
1. `ifa-panorama-browser/dusk-clear.jpg`: robot's feet sit on the mug. Move the
   robot beside the laptop and make the laptop occlude its farther edge.
2. Same screenshot: RGB keys look like floating fuzzy bulbs. Reduce the additive
   light from .68 to .25 and let the detailed photographed keycaps dominate.
3. `ifa-panorama-browser/settings.jpg`: native dialog opens at the top left due
   to the site's reset. Give the dialog explicit centered insets and auto margin.

ROUND 2
Seen in one second: a warm developer studio with a living city beyond the window.
Idea (one sentence): IFA's interactive desk follows the visitor's local day and weather.
Live thing: scenery and objects respond to native, keyboard-accessible controls.
Layout words by section: hero=tableau / teaching=records / skills=topics / agenda=calendar.
Scores: design 7.5 · usability 8 · creativity 7 · content 8 → overall 7.6 raw.
Caps applied: 6.5 for retained reference effects and existing homepage ornament.
Remaining limitations: layered photographic motion rather than volumetric 3D,
small object targets on phones (all have larger settings-dialog equivalents),
and a shared sunrise/sunset plate rather than a separate photograph for every hour.
