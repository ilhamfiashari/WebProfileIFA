# Reed Richards desk miniature

Procedurally built Three.js collectible, not an imported photorealistic character scan. Geometry, materials, emblem and lighting are generated locally in `reed-richards-scene.ts`. No external character asset or texture service is required.

The two sleeve meshes deform along independent curves. Each hand follows its sleeve endpoint and tangent; the sleeve radius decreases during extension. Arms stretch alternately with eased, delayed bends. The display base and body remain fixed.

The scene loads on first visibility, renders at up to 30 FPS with capped pixel density, pauses offscreen/in background tabs, and releases GPU resources on unmount. Reduced-motion prevents automatic animation; the model's play button can explicitly enable motion. If WebGL initialization fails, this decorative model hides without affecting the landing page.

Camera placement in the surrounding hero has been moved beside the keyboard to keep it clear of the new collectible.

The figure canvas is anchored to the artwork from the outer hero frame. On desktop it straddles the studio's left boundary; on narrow screens it stays inside the hero. The orthographic camera reserves at least 2.55 world units on each side to contain hands and fingers at full extension. The neutral head faces the viewer; mouse movement inside the hero drives smoothed, clamped head yaw (±17°) and pitch (±9°). Leaving the hero or blurring the window resets the gaze.

API reference: [Three.js documentation](https://threejs.org/docs/).
