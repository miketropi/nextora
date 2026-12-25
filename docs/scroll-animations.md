# Scroll animations (class-driven GSAP)

Utility-class scroll reveals for **any** Gutenberg block — no per-block JavaScript. Add classes under **Advanced → Additional CSS class(es)** and optional `data-*` attributes on the block wrapper (HTML block or `render.php`).

Source: `resources/ts/lib/scroll-animations/` (bundled in `assets/js/main.js` via `initScrollAnimations()`). Styles: `resources/css/modules/components/scroll-animations.css`.

## Animation classes

The built-in utility inventory contains **20 classes**. The first 18 are handled by
the GSAP scroll-animation scanner; parallax and the video-button ripple are
additional utilities implemented outside the preset registry. Custom classes
registered with `window.nextoraRegisterScrollAnimation` are not part of this
built-in list.

| Class | Effect |
|-------|--------|
| `animation-fade-in` | Fade in |
| `animation-fade-in-up` | Fade + move up |
| `animation-fade-in-down` | Fade + move down |
| `animation-fade-in-left` | Fade + move from left |
| `animation-fade-in-right` | Fade + move from right |
| `animation-zoom-in` | Fade + scale up |
| `animation-zoom-out` | Fade + scale down |
| `animation-fade-list-grid` | Each `ul > li` fades in up (`animation-fade-in-up`) when **that item** enters the viewport |
| `animation-inner-fade` | Each **direct child** (`> p`, `> div`, `> h4`, …) fades in up when it enters the viewport |
| `animation-parallax` | Vertical parallax while scrolling (use with `data-parallax-speed`) |
| `animation-image-clip-reveal` | Image wipe reveal via `clip-path` (targets nested `img`, or the `img` itself) |
| `animation-image-border-reveal` | Gradient border wipe around `img` — animated gradient runs around a 2px border at image edge |
| `animation-text-reveal-words` | Split heading into words; stagger fade + slide in on scroll |
| `animation-text-reveal-chars` | Split heading into characters; stagger fade + slide in on scroll |
| `animation-text-reveal-chars-rise` | Words rise up sequentially on GPU (`translateY` + `opacity` via Web Animations API; preserves class name) |
| `animation-text-reveal-chars-scrub` | Characters brighten and slide in while scrolling (scrubbed) |
| `animation-text-typewriter` | Character-by-character typewriter with blinking caret on scroll (inspired by [MiMo Code] hero subtitle) |
| `animation-scroll-reveal` | Scrubbed container rotation + word opacity + optional blur — container tilts from a start angle to straight as you scroll, words fade/blur in (inspired by React Bits `ScrollReveal`) |
| `animation-svg-draw` | SVG stroke drawing animation with stagger (identical to Lucide icon animation in `advanced-icon`) |
| `animation-video-button-ripple` | Expanding concentric ripple for video play buttons (CSS-only, no scroll trigger) |

### Implementation groups

| Group | Classes |
|-------|---------|
| GSAP preset registry | `animation-fade-in`, `animation-fade-in-up`, `animation-fade-in-down`, `animation-fade-in-left`, `animation-fade-in-right`, `animation-zoom-in`, `animation-zoom-out`, `animation-fade-list-grid`, `animation-inner-fade` |
| GSAP special handlers | `animation-image-clip-reveal`, `animation-image-border-reveal`, `animation-text-reveal-words`, `animation-text-reveal-chars`, `animation-text-reveal-chars-rise`, `animation-text-reveal-chars-scrub`, `animation-text-typewriter`, `animation-scroll-reveal`, `animation-svg-draw` |
| Parallax utility | `animation-parallax` (also activated by `data-parallax-speed`) |
| CSS-only utility | `animation-video-button-ripple` |

## Image, text & SVG reveal presets

These map from utility classes to theme-native GSAP reveals. Add the class on a **Heading**, **Image**, **Icon**, or **Group** block wrapper via **Advanced → Additional CSS class(es)**.

| Class | Effect | Default timing |
|-------|--------|----------------|
| `animation-image-clip-reveal` | Horizontal clip-path wipe on `img` | `duration: 1.5`, `ease: power2.out`, trigger `top 90%` |
| `animation-image-border-reveal` | Gradient border wipe + fade on `img` | `duration: 1.5`, `ease: power2.out`, trigger `top 90%` |
| `animation-text-reveal-words` | Word stagger, slide from right | `duration: 1`, `delay: 0.5`, `stagger: 0.05`, `distance: 20` |
| `animation-text-reveal-chars` | Character stagger, slide from right | `duration: 1`, `delay: 0.1`, `stagger: 0.03`, `distance: 20`, `ease: power2.out` |
| `animation-text-reveal-chars-rise` | GPU word rise (WAAPI `translate3d` + `opacity`) | `duration: 0.62`, `stagger: 0.045`, `distance: 22`, `ease: cubic-bezier(0.22, 1, 0.36, 1)` |
| `animation-text-reveal-chars-scrub` | Scroll-scrubbed character reveal | `duration: 0.7`, `stagger: 0.2`, scrub between `top 92%` → `top 60%` |
| `animation-text-typewriter` | Typewriter print + caret | `delay: 0.35`, `stagger: 0.055` (seconds per character), trigger `top 85%` |
| `animation-scroll-reveal` | Scrubbed rotation + word opacity + blur | Scrubbed, `start: "top bottom"` (rotation) / `"top bottom-=30%"` (words), `rotationEnd: "bottom bottom"`, `wordAnimationEnd: "bottom 65%"` |
| `animation-svg-draw` | SVG stroke drawing with stagger | `duration: 1.4`, `stagger: 0.22`, `ease: power2.out`, trigger `top 85%` |

All presets honor `data-delay`, `data-duration`, `data-ease`, `data-stagger`, and `data-distance` when set on the same element.

`animation-text-typewriter` uses `data-delay` as the pre-type pause (default `0.35`s) and `data-stagger` as per-character cadence in seconds (default `0.055` ≈ 55ms, matching MiMo). Text wraps naturally to the container width. On viewports ≤700px or when reduced motion is preferred, the full line is shown immediately.

### Image clip reveal

Put the class on an **Image** block or a **Group/Cover** wrapper that contains an `img`:

```html
<!-- wp:image {"className":"animation-image-clip-reveal"} -->
<figure class="wp-block-image animation-image-clip-reveal">
  <img src="…" alt="…" />
</figure>
<!-- /wp:image -->
```

### Image border reveal

Put the class on an **Image** block or a **Group/Cover** wrapper that contains an `img`. A 3px dashed outline draws around the image at 14px distance as you scroll, with colors cycling between `--wp--preset--color--primary` → `--wp--preset--color--secondary` (falls back to coral/cyan). The outline uses CSS `outline-offset: 14px` and `@keyframes nextoraOutlineDash` (3s linear infinite) for the running-color effect.

```html
<!-- wp:image {"className":"animation-image-border-reveal"} -->
<figure class="wp-block-image animation-image-border-reveal">
  <img src="…" alt="…" />
</figure>
<!-- /wp:image -->
```

The outline naturally follows the image's `border-radius` in modern browsers (Chrome 94+, Safari 16+, Firefox 88+).

### Text reveal (headings)

Put the class on the **Heading** block (not a parent Group). Text is split into spans at runtime — no GSAP SplitText plugin required.

```html
<!-- wp:heading {"className":"animation-text-reveal-chars"} -->
<h2 class="wp-block-heading animation-text-reveal-chars">Animated headline</h2>
<!-- /wp:heading -->
```

For scrubbed text, use `animation-text-reveal-chars-scrub` on longer headlines where scroll-linked motion reads well.

### Typewriter (paragraphs / subtitles)

Put the class on a **Paragraph** or **Heading** block. Text prints left-to-right with a blinking caret when the block enters the viewport — same motion language as the [MiMo Code](https://mimo.xiaomi.com/coder) `.hero__subtitle`.

```html
<!-- wp:paragraph {"className":"animation-text-typewriter"} -->
<p class="animation-text-typewriter" data-delay="0.35" data-stagger="0.055">
  A next-generation AI coding assistant for developers.
</p>
<!-- /wp:paragraph -->
```

### Scroll reveal (headings)

Put the class on a **Heading** block. The container rotates from a starting angle to 0deg as you scroll; words fade in from low opacity and optionally un-blur — all scrubbed to scroll position.

```html
<!-- wp:heading {"className":"animation-scroll-reveal"} -->
<h2 class="wp-block-heading animation-scroll-reveal">When does a man die? When he is hit by a bullet? No!</h2>
<!-- /wp:heading -->
```

**Data attributes** (all optional, add on the same Heading block):

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-enable-blur` | `"true"` | Set to `"false"` to disable the blur effect |
| `data-base-opacity` | `0.1` | Initial opacity of words before reveal |
| `data-base-rotation` | `3` | Starting container rotation in degrees |
| `data-blur-strength` | `4` | Blur strength in pixels at animation start |
| `data-rotation-end` | `"bottom bottom"` | ScrollTrigger end point for container rotation |
| `data-word-animation-end` | `"bottom 65%"` | ScrollTrigger end point for word opacity and blur |

Example with custom values:

```html
<!-- wp:heading {"className":"animation-scroll-reveal"} -->
<h2 class="wp-block-heading animation-scroll-reveal" data-base-opacity="0" data-base-rotation="5" data-blur-strength="10">
  A man dies when he is forgotten!
</h2>
<!-- /wp:heading -->
```

Text is split into words at runtime (no GSAP SplitText plugin required). The animation honours `prefers-reduced-motion: reduce`.

### SVG stroke drawing (`animation-svg-draw`)

Put the class on an **Icon**, **Button**, **Image**, **Group**, or any block containing an `<svg>` (or directly on the `<svg>` element). Each stroke shape (`path`, `line`, `polyline`, `polygon`, `circle`, `ellipse`, `rect`) draws sequentially with staggered cadence when scrolled into view — matching the Lucide icon stroke animation in `nextora/advanced-icon`.

```html
<!-- wp:group {"className":"animation-svg-draw"} -->
<div class="wp-block-group animation-svg-draw">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
</div>
<!-- /wp:group -->
```

#### Speed levels

Control the drawing speed using modifier classes or `data-speed`:

| Speed | Modifier class | Attribute | Timing |
|---|---|---|---|
| **Normal** (default) | `animation-svg-draw` | `data-speed="normal"` | `duration: 1.4s`, `stagger: 0.22s` |
| **Slow** | `animation-speed-slow` (or `animation-svg-draw--slow`) | `data-speed="slow"` | `duration: 2.2s`, `stagger: 0.35s` |
| **Slower** | `animation-speed-slower` (or `animation-svg-draw--slower`) | `data-speed="slower"` | `duration: 3.2s`, `stagger: 0.5s` |
| **Fast** | `animation-speed-fast` (or `animation-svg-draw--fast`) | `data-speed="fast"` | `duration: 0.7s`, `stagger: 0.12s` |

Example with slow speed:
```html
<div class="wp-block-group animation-svg-draw animation-speed-slow">
  <svg ...>...</svg>
</div>
```

Or custom exact timing via data attributes:
```html
<div class="wp-block-group animation-svg-draw" data-duration="2.5" data-stagger="0.3" data-delay="0.2">
  <svg ...>...</svg>
</div>
```

**Legacy class mapping**

| Old (Elementor) | New (Nextora) |
|-----------------|---------------|
| `at-animation-image-style-1` | `animation-image-clip-reveal` |
| `at-animation-heading-style-1` | `animation-text-reveal-words` |
| `at-animation-heading-style-2` | `animation-text-reveal-chars` |
| `at-animation-heading-style-3` | `animation-text-reveal-chars-rise` |
| `at-animation-heading-style-4` | `animation-text-reveal-chars-scrub` |
| `at-animation-typewriter` | `animation-text-typewriter` |


## Data attributes (optional)

Add on the same element as the animation class:

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-delay` | `0` | Seconds (or milliseconds if ≥10) before tween starts |
| `data-duration` | `0.8` | Tween duration (seconds) |
| `data-ease` | `power3.out` | GSAP ease string |
| `data-stagger` | — | When set, animates **direct children** with stagger delay (seconds) |
| `data-distance` | `40` | Pixel offset for fade-in directional presets |
| `data-parallax-speed` | `0.35` (with `animation-parallax`) | Parallax intensity |

### Delay utility classes (`animation-delay-*` / `delay-*`)

Control the reveal delay directly via Gutenberg's **Advanced → Additional CSS class(es)** sidebar without needing `data-delay`:

| Class | Delay | Timing |
|-------|-------|--------|
| `animation-delay-50` / `delay-50` | 50ms | `delay: 0.05s` |
| `animation-delay-100` / `delay-100` | 100ms | `delay: 0.1s` |
| `animation-delay-150` / `delay-150` | 150ms | `delay: 0.15s` |
| `animation-delay-200` / `delay-200` | 200ms | `delay: 0.2s` |
| `animation-delay-300` / `delay-300` | 300ms | `delay: 0.3s` |
| `animation-delay-500` / `delay-500` | 500ms | `delay: 0.5s` |
| `animation-delay-{N}` / `delay-{N}` | {N}ms | Dynamic millisecond support |

Example usage on sibling or layout blocks:
- Tall image: `animation-fade-in-up` (default delay 0)
- Small image 1: `animation-fade-in-up animation-delay-100`
- Small image 2: `animation-fade-in-up animation-delay-200`

If an element has `animation-delay-*` without an explicit animation preset, it automatically defaults to `animation-fade-in-up`.


## Gutenberg usage

### Single block

1. Select a block (Paragraph, Group, Image, theme block, etc.).
2. **Advanced → Additional CSS class(es):** `animation-fade-in-up`
3. (Optional) Switch to **Code editor** on a Group/HTML block to add attributes:

```html
<!-- wp:group {"className":"animation-fade-in-up","metadata":{"name":"Reveal"}} -->
<div class="wp-block-group animation-fade-in-up" data-duration="1" data-distance="56">
  <!-- nested blocks -->
</div>
<!-- /wp:group -->
```

### List grid (`animation-fade-list-grid`)

Put the class on a wrapper that contains a `<ul>`. Only **grid/post rows** animate (`ul > li` whose list is not inside another `li`) — e.g. post cards in `nextora/post-grid`, not category/tag `li` nested inside a card. Each item uses the same motion as **`animation-fade-in-up`** and has its **own** ScrollTrigger: every card already in the viewport reveals together (e.g. three columns), and items farther down reveal when you scroll them into view.

```html
<div class="wp-block-group animation-fade-list-grid" data-duration="0.8" data-distance="40">
  <ul>
    <li>First</li>
    <li>Second</li>
    <li>Third</li>
  </ul>
</div>
```

### Inner wrapper fade (`animation-inner-fade`)

Put the class on a wrapper (e.g. `entry-content`, post content Group). **Every direct child** gets `animation-fade-in-up` motion with its own viewport trigger — paragraphs, headings, lists, quotes, etc.

```html
<div class="entry-content wp-block-post-content animation-inner-fade" data-duration="0.8">
  <p>First paragraph</p>
  <blockquote>Quote</blockquote>
  <h4>Heading</h4>
  <ul class="wp-block-list">…</ul>
</div>
```

### Video button ripple

Put the class on any play-button element for an expanding concentric ripple:

```html
<div class="wp-block-group animation-video-button-ripple">
  <!-- video play button markup -->
</div>
```

Uses `::before` and `::after` pseudo-elements with staggered `animation-delay`. The animation runs as a pure CSS keyframe (no GSAP/ScrollTrigger). Ripple is disabled when `prefers-reduced-motion: reduce`.

### Staggered children (Group / Columns)

Put the animation class on the **parent** and `data-stagger` — each direct child reveals in sequence:

```html
<div class="wp-block-group animation-fade-in-up" data-stagger="0.12">
  <div class="wp-block-group">…</div>
  <div class="wp-block-group">…</div>
  <div class="wp-block-group">…</div>
</div>
```

### Parallax

```html
<div class="wp-block-cover animation-parallax" data-parallax-speed="0.5">
  …
</div>
```

Combine reveal + parallax on one wrapper when needed.

**Theme blocks with built-in GSAP parallax:** `nextora/advanced-container` and `nextora/page-title` each have an **Enable parallax** toggle and a **Parallax speed** slider (0–1). When enabled, the block's background element moves with a smooth GSAP scrub-driven y-translate — no CSS `background-attachment: fixed` required. Both honour `prefers-reduced-motion: reduce`.

## HTML example (non-Gutenberg)

```html
<section class="animation-fade-in-up" data-delay="0.2" data-duration="0.9">
  <h2>Section title</h2>
  <p>Content fades up when the block enters the viewport.</p>
</section>
```

## File structure

```text
resources/ts/lib/scroll-animations/
  constants.ts           # Defaults, class list, selectors
  types.ts               # Shared TypeScript types
  presets.ts             # Animation preset registry + registerScrollAnimationPreset()
  parse-options.ts       # data-* parsing
  split-text.ts          # DOM word/char splitter (no SplitText plugin)
  special-animations.ts  # Image clip + text reveal handlers
  typewriter-text.ts     # MiMo-style typewriter preset
  helpers.ts             # GSAP wiring per element
  scroll-animations.ts   # scan, MutationObserver, boot
  index.ts               # Public exports

resources/css/modules/components/scroll-animations.css  # FOUC guard
resources/ts/main.ts                                    # initScrollAnimations()
```

## GSAP + ScrollTrigger registration

GSAP is a theme dependency (`package.json`). The module registers ScrollTrigger once:

```typescript
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
```

Default ScrollTrigger options per reveal:

- `start: "top 85%"`
- `once: true` — plays once when entering the viewport, then stays visible (no reverse on scroll up)

Parallax uses `scrub: true` with `start: "top bottom"` / `end: "bottom top"`.

## Extending presets

Register new classes after `main.js` loads (child theme or small inline script):

```javascript
window.nextoraRegisterScrollAnimation?.("animation-flip-in", ({ distance }) => ({
  from: { opacity: 0, rotateX: 45, y: distance },
  to: { opacity: 1, rotateX: 0, y: 0 },
}));
```

Then use `animation-flip-in` in Additional CSS class(es). The scanner picks up dynamically registered classes via the preset registry.

## Performance best practices

1. **Prefer classes on block wrappers** — one ScrollTrigger per animated element; avoid hundreds on a single page.
2. **Use `data-stagger` on a parent** instead of duplicating classes on many siblings when the motion is identical.
3. **Images / layout:** the module calls `ScrollTrigger.refresh()` on `load`, `resize`, and after dynamic DOM inserts (MutationObserver, debounced).
4. **`prefers-reduced-motion`:** animations are skipped; content stays visible (no hidden state).
5. **Nested blocks:** classes on inner blocks work independently; parent stagger only affects direct children.
6. **Block-specific GSAP** (e.g. `blocks/page-title/view.ts`) remains separate for bespoke block behavior; use this system for editor-controlled utility animations.

## Dynamic / AJAX content

A `MutationObserver` on `document.body` rescans when nodes or `class` attributes change — compatible with lazy-loaded blocks and front-end injections without manual `init` calls.

Manual rescan (rare):

```typescript
import { scanScrollAnimations } from "./lib/scroll-animations";
scanScrollAnimations(subtreeElement);
```

## Related

- Block-level scroll toggles: [`docs/blocks.md`](./blocks.md) (`enableScrollAnimation` on theme blocks)
- Modal / other front-end libs: [`docs/extensibility.md`](./extensibility.md)
