# Stillwater

Standalone WebGL2 prototype for the three.js fork. It lives outside the public gallery index and uses the fork's own module build, server and Puppeteer installation. The brand, project names and descriptions are sample content.

## Run locally

From the repository root, run `npm ci` and `npm start`. Open [the prototype](http://localhost:8080/examples/water-dream/) with the trailing slash. The development server rebuilds the module entry points. To use the checked-in build without modifying it, run `node utils/server.js -p 8080`. If your environment disallows network interface enumeration, use the loopback-only server below.

```sh
node --input-type=module -e "import { createServer } from './utils/server.js'; createServer().listen(8080, '127.0.0.1')"
```

Open [the loopback URL](http://127.0.0.1:8080/examples/water-dream/) in that case. The source entry point uses relative imports and requires HTTP.

## Preview controls

| Query | Result |
| --- | --- |
| `?intro=full` | Start in the garden. The 4.38 s shot crosses the surface between 1.60 and 2.22 s. |
| `?intro=short` | Ease through the last part of the dive in 0.8 s. |
| `?intro=reduced` | Open the studio with motion paused. The OS motion preference takes precedence over a forced replay. |
| `?quality=high` | Cap at 1.65 DPR, 2.4 MP, 1024 px shadows and 330 particles. Include a short reflection trace, soft sampling and grain. |
| `?quality=mobile` | Cap at 1.35 DPR, 1.1 MP, 512 px shadows and 180 particles. Use lighter geometry and sampling. |
| `?quality=low` | Cap at 1 DPR, 0.58 MP and 96 particles. Disable shadows and film effects. Keep the waterline and depth-dependent focus. |
| `?fail=asset` | Simulate a failed resource during setup. |
| `?fail=webgl` | Exercise the static homepage without initializing WebGL. |
| `?remember=off` | Ignore the session flag and leave it untouched. |

Combine parameters such as [full introduction with low quality](http://localhost:8080/examples/water-dream/?intro=full&quality=low). A normal visit records `stillwater:visited:v1` in sessionStorage after startup. Later visits in that tab use the short shot. Explicit intro modes do not change the flag. Denied storage falls back to full playback.

Press Escape or activate **Skip intro** to jump to the studio. **Replay intro** restarts the same scene and **Pause motion** stops the render loop. Sound is opt-in. Switch sound on and replay to hear the filter follow the immersion. Navigate to Work or Studio with the keyboard, then use Escape or the close control to return. The sections are ordinary HTML with hash links, so they remain reachable even without scripts.

## Structure

| Files | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `mark.svg` | Replace sample content and the custom mark here. Keep the heading and anchors in the DOM. |
| `main.js`, `sound.js` | Session policy, focus, motion preference, progress, navigation, fallback, optional Web Audio and teardown. |
| `experience.js` | One perspective camera, one world, lighting, resource initialization, quality profiles, resize, visibility and disposal. |
| `timeline.js` | Timed cubic Hermite tracks and the separate portrait framing. The fruit and lens share the same beat times. |
| `geometry.js`, `garden.js`, `apple.js`, `studio.js` | Reusable meshes, seeded canvas textures, instancing, the actor and both environments. The studio exists before the shot begins. |
| `water.js`, `particles.js` | A color/depth target, reconstructed world coordinates, ripples, refraction, a curved lens meniscus, distance blur, caustics, suspended specks and bubbles. |
| `garden.webp`, `studio.webp`, `studio-portrait.webp` | Original poster frames rendered from the scene, without navigation or type. CSS gradients remain if an image fails. |
| `smoke.js` | Standalone browser checks using the repository's own server and Puppeteer. |

The glass uses a Fresnel approximation, and reflections sample the visible frame and a procedural sky. Off-screen reflections and physically simulated fluid interactions are outside this prototype. The final studio remains live, with the red apple gently bobbing inside the bowl. A static view is used on context loss. Reload to request a new WebGL context.

## Art replacement

1. Supply a licensed, self-contained, uncompressed, Y-up GLB. Keep the apple upright, the mesh centered near its local origin and the leaf close to the fruit. Place it beside `apple.js` and change `appleURL` to `new URL( './apple.glb', import.meta.url ).href`.
2. `loadActor()` imports GLTFLoader only for that path. It centers the bounding box and scales its X extent to 0.612 world units. Keep animation on the outer group. If the leaf extends far beyond the fruit, fit the fruit body alone. Check the rim clearance and red under the underwater key light.
3. Preserve the water plane at Y = 0, the desktop at Y = −6, and the bowl center at X = 0, Z = −0.88 when replacing furniture. Keep the window and lamp clear of the text in landscape and above the controls in portrait. Update the poster frames after final art direction.
4. Test the asset failure query and an actual missing GLB before rollout. Record the model license and attribution here. No external model, audio file, generated-image layer or environment map is required by the default scene.

## Checks

Run these commands at the repository root.

```sh
npx eslint examples/water-dream
node examples/water-dream/smoke.js
npm test
npm run test-e2e-cov
npm run build
```

The repository has no typecheck script. The unit pages normally load QUnit 2.25.0 from jsDelivr. Use the same version locally when the CDN is unavailable. The smoke checks cover keyboard skip, replay, repeat visits, touch, reduced motion, the pixel ratio limit and failure paths. For release, measure frame pacing on a real phone and desktop GPU. A software WebGL run only establishes functional rendering. Keep generated build files and browser profiles out of any commit.

## Credits

Three.js is distributed under the repository's [MIT license](../../LICENSE). The existing Inter Regular font is copyright 2019 The Inter project authors, licensed under the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/). All scene geometry, painted textures, mark, poster renders and synthesized sounds were made for this prototype.
