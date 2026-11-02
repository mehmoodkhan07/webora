# Raven Forge — cinematic 3D leather atelier site

A single-page, scroll-driven 3D site for a made-to-order leather atelier. Everything
ships in **one self-contained `index.html`**: markup, styles and the whole WebGL
experience inline. The only external requests are CDN libraries and Google Fonts.

---

## 1. Run it locally

```bash
bun install
bun run dev      # http://localhost:3000
```

Production build (exactly what Vercel runs):

```bash
bun run build    # -> dist/
bun run preview  # serve dist/ locally
```

## 2. Deploy to Vercel

**Option A — dashboard (no config needed)**

1. Push this repo to GitHub.
2. vercel.com → **Add New… → Project** → import the repo.
3. Vercel detects Vite. Leave the defaults (`bun install`, `bun run build`, output `dist`).
4. **Deploy**.

**Option B — CLI**

```bash
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production
```

`vercel.json` already pins the framework, build command, install command and output
directory, so both routes behave identically.

### Deploy gotchas already handled

| Symptom | Cause | Status |
| --- | --- | --- |
| `Cannot find package '@vitejs/plugin-react'` | `vite.config.ts` imported a React plugin the project never used | removed — the site is vanilla, no React |
| `lockfile had changes, but lockfile is frozen` | `bun.lock` out of sync with `package.json` | regenerated and verified with `bun install --frozen-lockfile` |
| `Top-level await is not available in the configured target environment` | `await` at module top level vs Vite's es2020 target | loader rewritten as a promise chain |
| Blank scene / "nothing renders" | WebGL unavailable or CDN blocked | in-page fallback card + second CDN for Three.js |

## 3. Open it on Windows

1. Download the project (or clone it) and unzip it so `index.html` sits in a folder.
2. In that folder, hold **Shift**, right-click empty space → **"Open PowerShell window here"**,
   then run `bun install` and `bun run dev` (or, no tooling: double-click `index.html`
   — it works straight from `file://` too, since nothing is bundled).
3. Open <http://localhost:3000> in Chrome or Edge. Scroll slowly: the camera, lighting
   and product pose are driven by scroll position.

## 4. Change the product, copy and colours

Everything user-facing lives in the `CONFIG` object at the top of the inline script
(`index.html`, section "1. CONFIG").

```js
const CONFIG = {
  brand: { name: 'Raven Forge', since: '1998' },
  hero: { hide: 'Full-grain Tuscan hide', note: 'Made to order · 6–8 weeks' },
  products: [
    {
      id: 'nocturne',
      name: 'Weekender',
      title: 'The Nocturne',
      price: '£1,480',
      hide: 'Full-grain Tuscan hide',
      hideLabel: 'Noir Walnut',
      swatch: '#6B3F26',   // chip colour in the collection card
      leather: '#7a4a2c',  // body colour (animated on selection)
      strap: '#4a2a18',    // strap / trim colour
      blurb: 'The original. Unlined, cabin-legal, six litres of quiet space.',
    },
    /* … add a fourth object and a matching <li> in #collectionList … */
  ],
};
```

* **Add a product:** append an object above, then duplicate one `<li>` inside
  `<ul id="collectionList">` and bump its `aria-label` / price text. Selection is
  wired by index (`data-index` order), so keep them in the same order.
* **Re-tint instantly from the console:** `RavenScene.setLeather('#7a4a2c', '#4a2a18')`.
* **Copy:** every heading is plain HTML in the `<section>` blocks — search for the
  text you want to change.
* **Prices, currency, lead times:** `CONFIG.products[].price` and `CONFIG.hero.note`.

## 5. Swap the procedural bag for a real `.glb` / `.gltf` model

The bag is generated procedurally (extruded leather panels + canvas-generated
leather/bump/roughness maps) so the page has zero binary assets. To use a sculpted
model instead:

1. Export your model as **`.glb`** (single file, textures embedded). Put it in `public/`
   — e.g. `public/models/weekender.glb` — so Vercel serves it at `/models/weekender.glb`.
2. Load `GLTFLoader` from the same Three.js version already imported. It is a separate
   module, so import it next to the Three.js import in the inline module script:

   ```js
   const { GLTFLoader } = await import(
     'https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/loaders/GLTFLoader.js'
   );
   ```

   (On a bundler this is `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'`.)
3. Replace the `product` group's children with the loaded scene, inside `bootScene()`:

   ```js
   const gltf = await new GLTFLoader().loadAsync('/models/weekender.glb');
   const model = gltf.scene;

   // Centre and scale to the existing footprint (bag is ~2.5 × 1.6 × 0.86 world units)
   const box = new THREE.Box3().setFromObject(model);
   const size = box.getSize(new THREE.Vector3());
   const s = 2.52 / size.x;
   model.scale.setScalar(s);
   box.setFromObject(model);
   const centre = box.getCenter(new THREE.Vector3());
   model.position.sub(centre);          // centre on the origin
   model.position.y += 0.02;

   product.add(model);                  // keep the same group → camera keys still work
   ```

4. **Keep the tinting working.** `setLeather()` animates `leatherMat` / `strapMat`.
   Collect the model's materials instead:

   ```js
   const leatherMats = [];
   model.traverse(o => {
     if (!o.isMesh) return;
     o.material = Array.isArray(o.material)
       ? o.material.map(m => m.clone())
       : o.material.clone();
     (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
       m.envMapIntensity = 1.15;
       leatherMats.push(m);
     });
     o.castShadow = o.receiveShadow = true;
   });
   ```

   then point `setLeather` at `leatherMats` instead of `leatherMat.color`.
5. Nothing else changes: the seven camera keys (`KEYS`), lights, dust, scroll mapping
   and all copy stay exactly as they are. Delete the helper functions
   (`roundedShape`, `addStitches`, `buildProduct`, …) once you no longer need them.

## 6. Where the motion lives

| Piece | Location |
| --- | --- |
| Camera keys, per-section framing | `const KEYS = [...]` (`p`, `pos`, `tgt`, `rot`, `fov`, `px`) |
| Scroll → progress mapping | `readProgress()` — measured in **panel units** so each section lands on its key |
| Product X offset per section | `px` on each key (`product.position.x`) |
| Smooth scroll | Lenis |
| Loader, reveals, HUD | GSAP + ScrollTrigger |

## 7. Known limits

* The bag is a procedural approximation, not a scanned asset — swap in a `.glb` (see §5)
  for photoreal leather.
* Three.js, GSAP and Lenis come from CDNs; the page needs network access on first load.
  A WebGL-less browser shows the fallback card instead of a blank screen.
* No commerce backend: "Commission" collects details client-side and shows a
  confirmation view. Wire it to Stripe/Formspree/a serverless route to take real orders.
