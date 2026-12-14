# Kiln Coffee

A small, single-page marketing site for a fictional coffee roastery. It is built
as a static Vite + TypeScript project with no framework. The centerpiece is a
real-time 3D product model (a coffee bag) rendered with Three.js and animated
against scroll using GSAP ScrollTrigger.

## Tech stack

- Vite 6 (dev server and bundler, `root: src`)
- TypeScript 5, strict mode, no emit (`noEmit: true`, checked by `tsc`)
- Three.js 0.187 (WebGL renderer, GLTF loader, decals, image-based lighting)
- GSAP 3.15 (tweening + ScrollTrigger)
- Plain CSS using `@layer`, CSS container queries, and custom properties
- No UI framework, no router library, no state library

## Getting started

This project uses pnpm (a `pnpm-lock.yaml` is committed).

```bash
pnpm install
pnpm dev        # start the dev server (vite --host --open)
pnpm build      # type-check (tsc) then bundle to ../dist
pnpm preview    # serve the production build
```

Scripts:

| Script         | Command               | Purpose                      |
| -------------- | --------------------- | ---------------------------- |
| `pnpm dev`     | `vite --host --open`  | Dev server with HMR          |
| `pnpm build`   | `tsc && vite build`   | Type-check, then build       |
| `pnpm preview` | `vite preview --open` | Preview the production build |

### Viewing on a phone or other device

`vite --host` binds the dev server to all interfaces, so a second device on the
same Wi-Fi can open the printed Network URL. On Windows, inbound connections are
usually blocked by the firewall; set the active network to **Private** (or add an
inbound rule for the dev port) before it will load. Because browsers only treat
`localhost` as a secure context, an `http://` LAN address shows a "not secure"
warning. To silence it permanently on iOS, serve HTTPS with a locally-trusted
certificate (for example via `mkcert` and a `server.https` entry in
`vite.config.ts`).

## Project structure

```
kiln-coffee/
  vite.config.ts        # root: "src", outDir: "../dist"
  tsconfig.json         # strict, bundler resolution, noEmit
  src/
    index.html          # static shell: header, nav, empty <section> placeholders, footer
    vite-env.d.ts
    css/
      style.css         # all styling, organized with @layer
    public/             # served at site root (e.g. /images/kiln.png)
      fonts/            # Alfa Slab One, Bree Serif, Cabin, Righteous (self-hosted)
      images/           # background SVGs, logo, favicon, decal texture (kiln.png)
      models/           # coffee_bag.glb, brewhouse_coffee_bag.glb
    ts/
      main.ts           # entry: imports CSS, builds the route list, calls createSections
      router.ts         # sections renderer, scroll navigation, scroll-spy
      views/
        home.ts         # fills #home (3D coffee bag + hero)
        menu.ts         # fills #menu (menu grid)
        about.ts        # fills #about (prose)
      components/
        coffee-bag.ts   # the <coffee-bag> custom element (Three.js + GSAP)
```

Vite's `publicDir` defaults to `src/public`, so its contents are copied to the
output root and referenced with absolute paths such as `/models/coffee_bag.glb`
and `/images/kiln.png`.

## Architecture

### Single page, no routing

The site is one continuous scrolling document. There is no client-side router and
no hash or History navigation. `src/ts/main.ts` imports the three views and passes
them to `createSections`:

```ts
const routes: Route[] = [home, menu, about];
createSections(routes);
```

Each view declares a `target` (the id of an empty `<section>` already present in
`index.html`), a `title`, a `render()` that returns an HTML string, and an optional
`onMount(container)`. `createSections` fills each section once at load:

```ts
export interface Route {
    target: string;
    title: string;
    render: () => string;
    onMount?: (container: HTMLElement) => void;
}
```

Because every section is in the DOM from the start, the long scroll experience in
`#home` (including the pinned 3D stage) works continuously, which a swap-the-
innerHTML router would break.

### Navigation and scroll-spy

Handled in `src/ts/router.ts`:

- `setupNav` adds a delegated click listener that intercepts in-page anchors
  (`href="#…"`), calls `preventDefault`, and smooth-scrolls to the target section.
  It compensates for the sticky header height, and no hash is written to the URL.
- `setupScrollSpy` uses an `IntersectionObserver` with a middle-band `rootMargin`
  (`-40% 0px -55% 0px`) to toggle `.is-active` on the matching `.nav-link` as you
  scroll.

### Views

- `home.ts` renders the `<coffee-bag>` element (with author-supplied copy steps)
  plus a hero overlay section. The "Explore the menu" CTA is an in-page `#menu`
  anchor that the scroll handler intercepts.
- `menu.ts` renders a grid of `.menu-item` cards from a typed `MenuItem[]`. The
  grid uses CSS container queries to change column count at 48rem and 68rem,
  including `:nth-child` rules for centering leftover items.
- `about.ts` renders prose copy.

## The `<coffee-bag>` custom element

`src/ts/components/coffee-bag.ts` defines a Web Component that renders a GLTF
model in a WebGL canvas and drives a scroll-linked animation. Example usage (from
`home.ts`):

```html
<coffee-bag
    src="/models/coffee_bag.glb"
    decal="/images/kiln.png"
    decal-face="front"
    decal-scale-x="0.85"
    decal-scale-y="0.9"
    decal-offset-x="0"
    decal-offset-y="0"
>
    <div class="intro-steps"><h3>Premium Roasts.</h3></div>
    <div class="intro-steps"><h3>Made in USA.</h3></div>
</coffee-bag>
```

Any child elements you place inside the tag become scroll copy "steps"; if there
are none, the component inserts a spacer so the scroll length stays consistent.

### Attributes

| Attribute        | Default | Meaning                                                                            |
| ---------------- | ------- | ---------------------------------------------------------------------------------- |
| `src`            | -       | URL of the `.glb` / `.gltf` model to load.                                         |
| `decal`          | -       | URL of a texture to project onto the model as a decal.                             |
| `decal-face`     | -       | Which face to aim the decal at: `front`, `back`, `left`, `right`, `top`, `bottom`. |
| `decal-scale`    | -       | Uniform decal scale (overridden by the per-axis values).                           |
| `decal-scale-x`  | -       | Decal width scale.                                                                 |
| `decal-scale-y`  | -       | Decal height scale.                                                                |
| `decal-offset-x` | -       | Horizontal decal offset on the face.                                               |
| `decal-offset-y` | -       | Vertical decal offset on the face.                                                 |

`attributeChangedCallback` re-applies decal-related changes without a full reload.

### Rendering setup

- `THREE.WebGLRenderer` with antialiasing and alpha (`alpha: true` so the page
  background shows through).
- A perspective camera (35 degree FOV) looking at the origin.
- Lighting: a hemisphere fill, a warm key directional light, and a purple rim
  light behind the bag.
- Image-based lighting via `RoomEnvironment` + `PMREMGenerator` for realistic
  metal/roughness reflections.
- ACES filmic tone mapping (exposure 1.1) and sRGB output so highlights roll off
  instead of clipping.
- The model is auto-fitted to the viewport, and the decal is generated by ray
  casting the chosen face and building `DecalGeometry` from only the front-facing
  triangles.

### Scroll animation

`buildScroll` constructs GSAP timelines tied to the component's own scroll region
(`trigger: this`, `scrub: 1`, `invalidateOnRefresh: true`):

- The model rotates, shifts side to side, scales, and carries into the hero.
- Copy steps (`.intro-steps`) fade/slide on their own scrubbed triggers.
- Menu cards slide in from the correct side based on their horizontal position
  relative to the grid.

For the side offset, positions are measured with `offsetLeft`/`offsetWidth` (which
ignore CSS transforms) rather than `getBoundingClientRect`, so left/right stays
correct when the layout reflows. It requires `.menu-grid { position: relative; }`.

### Performance and cleanup

- The render loop only runs while the stage is on screen (an `IntersectionObserver`
  sets a `visible` flag).
- A `ResizeObserver` on the canvas host keeps the renderer sized to its container.
- `disconnectedCallback` fully tears everything down: it kills the GSAP timelines
  and any ScrollTriggers (including the batched menu triggers), disconnects the
  observers, cancels the animation frame, and disposes geometries, materials,
  textures, the environment map, and the WebGL renderer. This prevents GPU memory
  leaks when the element is removed or re-rendered.

## Styling

All styling lives in `src/css/style.css`, organized with CSS `@layer`:

- `base` - reset, fonts, body background.
- `layout` - header/nav, hero, product stage, sections.
- `components` - brand, nav links, buttons, menu cards.

Fonts are self-hosted from `src/public/fonts`. The page background is an SVG
(`background.svg`). The sticky header sits at `top: 0`; scroll targets account for
its height. Menu layout adapts via container queries.

## Notes and current caveats

- The `title` field on `Route` is retained but not used, since the site is a single
  page and the document title stays "Kiln Coffee" (set in `index.html`).
- `src/ts/main.ts` still queries `#app` at the top (`const app = ...`) but no longer
  uses it, since sections are now mounted by id. This can be removed.
- `brewhouse_coffee_bag.glb` is present in `public/models` but is not currently
  referenced by any view.
- Live reload over the network requires the dev server to advertise a reachable
  host (see "Viewing on a phone or other device").
