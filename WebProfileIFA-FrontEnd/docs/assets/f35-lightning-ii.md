# F-35 desk display asset

- Generator: built-in imagegen, transparent output.
- Final asset: `public/images/home/f35-lightning-ii-cutout.webp` (1536 × 1024, alpha preserved, approximately 142 KB).
- Component: `src/app/(public)/(root)/F35DeskModel.tsx`.
- Representation: a raster 3D product render with separately animated light, wind and airframe layers; the mount and pedestal are stationary CSS geometry. This is not a GLB mesh or a freely rotatable aircraft model.
- Motion: visible 4.6-second balance about the mount (±3.5° bank and ±4° perspective yaw), red navigation pulse, white double strobe, red beacon, three 2.1-second wind streams. Clicking the model pauses/resumes motion; its plate shows a play/pause indicator. Offscreen/background motion pauses. Reduced-motion disables autoplay; an explicit play click opts this model into animation.

## Generation prompt

Realistic 3D product render of a Lockheed Martin F-35 Lightning II scale-model collectible for a desktop website scene. One gray F-35 on a low black rectangular display pedestal with a slim central support, landing gear visible. Entire plane, wing tips, tail and pedestal fully inside frame. Wide landscape composition, nose points LEFT, tail RIGHT, front left three-quarter view slightly from above, see top surface, canopy, angular wings and twin canted tail fins. Realistic matte gray metal, fine panel lines, subtly gold tinted glass canopy, intricate landing gear, warm soft light from upper right. Small red port navigation light visible on near wing and white tail light. Neutral display collectible, no weapons firing, no explosions, no people. Genuinely transparent background, no scenery, no lettering or watermark. Keep aircraft silhouette and display base sharp, physically plausible detailed miniature, suitable compositing onto a wooden desk.

## Cutout edit prompt

Edit this exact F-35 model product image. Remove ONLY the black pedestal and central vertical support beneath the aircraft. Keep the exact aircraft shape, position, scale, camera angle, gray materials, canopy, red wing-tip and white tail lights, and landing gear completely unchanged. Everything outside the aircraft must be transparent. Same 1536x1024 landscape framing, no crop, no new objects. This is a cutout layer for animating the aircraft independently above its original stationary display stand.
