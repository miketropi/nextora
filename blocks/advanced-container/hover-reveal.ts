/**
 * Hover ink-reveal mask (inspired by MiMo Code hero).
 * A solid or gradient canvas cover is erased along the cursor path to reveal a hidden background image.
 *
 * Performance architecture:
 * - The solid/gradient cover is pre-rendered once per resize into an offscreen buffer
 *   (zero DOM probes or `getComputedStyle` calls inside the animation loop).
 * - Organic ink brush stamps are pre-rendered into 4 offscreen sprites and composited
 *   via `drawImage` at 1x DPR for smooth 60fps hover interaction.
 */

import { paintGradientMask, resolveSectionGradientCss } from './hover-reveal-gradient';

const HOVER_REVEAL_ATTR = 'data-nextora-ac-hover-reveal';
const INIT_ATTR = 'data-nextora-ac-hover-reveal-init';
const MASK_VAR = '--nextora-ac-hover-mask-color';

const R_START = 8;
const R_END = 128;
const R_VARY = 0.45;
const LIFETIME = 520;
const STAMP_STEP = 12;
const MAX_STAMPS = 150;
const BRUSH_VARIANTS = 6;
const BRUSH_SIZE = 256;

type Stamp = {
  x: number;
  y: number;
  born: number;
  angle: number;
  variant: number;
  rmax: number;
};

type HoverRevealState = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  maskBuffer: HTMLCanvasElement;
  maskCtx: CanvasRenderingContext2D;
  stamps: Stamp[];
  lastX: number | null;
  lastY: number | null;
  running: boolean;
  width: number;
  height: number;
  rectLeft: number;
  rectTop: number;
  rectDirty: boolean;
  maskRgb: string;
  isGradient: boolean;
  gradientCss: string;
  rafId: number;
  onResize: () => void;
  onScroll: () => void;
  onHoverChange: (event: MediaQueryListEvent) => void;
  onMouseEnter: (event: MouseEvent) => void;
  onMouseMove: (event: MouseEvent) => void;
  onMouseLeave: () => void;
};

const stateByRoot = new WeakMap<HTMLElement, HoverRevealState>();
let sharedBrushSprites: HTMLCanvasElement[] | null = null;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getBrushSprites(): HTMLCanvasElement[] {
  if (sharedBrushSprites) {
    return sharedBrushSprites;
  }

  const sprites: HTMLCanvasElement[] = [];
  const half = BRUSH_SIZE / 2;
  const maxR = half;
  const segments = 32;

  for (let v = 0; v < BRUSH_VARIANTS; v += 1) {
    const sprite = document.createElement('canvas');
    sprite.width = BRUSH_SIZE;
    sprite.height = BRUSH_SIZE;
    const sctx = sprite.getContext('2d');
    if (sctx) {
      const seed = (v / BRUSH_VARIANTS) * Math.PI * 2 + 0.7;
      const gradient = sctx.createRadialGradient(half, half, maxR * 0.25, half, half, maxR);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.88)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = gradient;
      sctx.beginPath();

      for (let i = 0; i <= segments; i += 1) {
        const angle = (i / segments) * Math.PI * 2;
        const wobble =
          0.78 +
          0.14 * Math.sin(angle * 3 + seed) +
          0.08 * Math.sin(angle * 7 + seed * 2.1) +
          0.05 * Math.sin(angle * 13 + seed * 0.7);
        const radius = maxR * wobble;
        const px = half + Math.cos(angle) * radius;
        const py = half + Math.sin(angle) * radius;
        if (i === 0) {
          sctx.moveTo(px, py);
        } else {
          sctx.lineTo(px, py);
        }
      }

      sctx.closePath();
      sctx.fill();
    }
    sprites.push(sprite);
  }

  sharedBrushSprites = sprites;
  return sprites;
}

let colorParserCtx: CanvasRenderingContext2D | null | undefined;

function parseCssColorFast(color: string): string | null {
  const trimmed = color.trim();
  if (!trimmed || trimmed.includes('var(')) {
    return null;
  }
  if (colorParserCtx === undefined) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    colorParserCtx = c.getContext('2d');
  }
  if (!colorParserCtx) {
    return null;
  }
  colorParserCtx.fillStyle = '#010203';
  colorParserCtx.fillStyle = trimmed;
  const parsed = colorParserCtx.fillStyle;
  if (typeof parsed !== 'string') {
    return null;
  }
  if (parsed.startsWith('#') && parsed.length === 7) {
    const r = parseInt(parsed.slice(1, 3), 16);
    const g = parseInt(parsed.slice(3, 5), 16);
    const b = parseInt(parsed.slice(5, 7), 16);
    return `${r}, ${g}, ${b}`;
  }
  const m = parsed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? `${m[1]}, ${m[2]}, ${m[3]}` : null;
}

function maskRgbFromRoot(root: HTMLElement): string {
  const raw = getComputedStyle(root).getPropertyValue(MASK_VAR).trim();
  if (!raw) {
    return '251, 247, 240';
  }

  const fast = parseCssColorFast(raw);
  if (fast) {
    return fast;
  }

  const probe = document.createElement('span');
  probe.style.color = raw;
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();

  const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) {
    return '251, 247, 240';
  }

  return `${match[1]}, ${match[2]}, ${match[3]}`;
}

function renderStaticMaskBuffer(state: HoverRevealState): void {
  const { maskCtx, width, height, maskRgb, isGradient, gradientCss } = state;
  if (width <= 0 || height <= 0) {
    return;
  }

  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.clearRect(0, 0, width, height);

  if (isGradient && gradientCss && paintGradientMask(maskCtx, width, height, gradientCss)) {
    return;
  }

  maskCtx.fillStyle = `rgb(${maskRgb})`;
  maskCtx.fillRect(0, 0, width, height);
}

function paintMaskFromBuffer(state: HoverRevealState): void {
  const { ctx, maskBuffer, width, height } = state;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (maskBuffer.width > 0 && maskBuffer.height > 0) {
    ctx.drawImage(maskBuffer, 0, 0, width, height);
  }
}

function addStamp(state: HoverRevealState, x: number, y: number): void {
  if (state.stamps.length >= MAX_STAMPS) {
    state.stamps.shift();
  }

  state.stamps.push({
    x,
    y,
    born: performance.now(),
    angle: Math.random() * Math.PI * 2,
    variant: Math.floor(Math.random() * BRUSH_VARIANTS),
    rmax: R_END * (1 - R_VARY + Math.random() * R_VARY),
  });
}

function stampAlong(state: HoverRevealState, x: number, y: number): void {
  if (state.lastX === null || state.lastY === null) {
    addStamp(state, x, y);
  } else {
    const dx = x - state.lastX;
    const dy = y - state.lastY;
    const distance = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(distance / STAMP_STEP));
    for (let i = 1; i <= steps; i += 1) {
      addStamp(state, state.lastX + (dx * i) / steps, state.lastY + (dy * i) / steps);
    }
  }

  state.lastX = x;
  state.lastY = y;
}

function loop(state: HoverRevealState): void {
  const now = performance.now();
  const { ctx, stamps } = state;
  const sprites = getBrushSprites();

  paintMaskFromBuffer(state);

  ctx.globalCompositeOperation = 'destination-out';
  for (let i = stamps.length - 1; i >= 0; i -= 1) {
    const stamp = stamps[i];
    const progress = (now - stamp.born) / LIFETIME;
    if (progress >= 1) {
      stamps.splice(i, 1);
      continue;
    }

    const ease = 1 - (1 - progress) ** 3;
    const radius = R_START + (stamp.rmax - R_START) * ease;
    const alpha = 1 - progress * progress;
    const sprite = sprites[stamp.variant] ?? sprites[0];

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(stamp.x, stamp.y);
    ctx.rotate(stamp.angle);
    ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  if (stamps.length) {
    state.rafId = requestAnimationFrame(() => loop(state));
  } else {
    state.running = false;
    state.rafId = 0;
  }
}

function startLoop(state: HoverRevealState): void {
  if (!state.running) {
    state.running = true;
    state.rafId = requestAnimationFrame(() => loop(state));
  }
}

function refreshRect(state: HoverRevealState, root: HTMLElement): void {
  const rect = root.getBoundingClientRect();
  state.rectLeft = rect.left;
  state.rectTop = rect.top;
  state.rectDirty = false;
}

function resize(state: HoverRevealState, root: HTMLElement): void {
  const rect = root.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));

  state.width = width;
  state.height = height;
  state.rectLeft = rect.left;
  state.rectTop = rect.top;
  state.rectDirty = false;
  state.isGradient = root.classList.contains('nextora-advanced-container--hover-reveal-gradient');
  state.gradientCss = state.isGradient ? resolveSectionGradientCss(root) : '';
  state.maskRgb = maskRgbFromRoot(root);

  // Soft radial ink mask looks identical at 1x DPR while cutting per-frame fill work by 4x on Retina displays.
  state.canvas.width = width;
  state.canvas.height = height;
  state.canvas.style.width = `${width}px`;
  state.canvas.style.height = `${height}px`;
  state.ctx.setTransform(1, 0, 0, 1, 0, 0);

  state.maskBuffer.width = width;
  state.maskBuffer.height = height;
  renderStaticMaskBuffer(state);
  paintMaskFromBuffer(state);
}

function destroyHoverReveal(root: HTMLElement): void {
  const state = stateByRoot.get(root);
  if (!state) {
    return;
  }

  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
  }

  root.removeEventListener('mouseenter', state.onMouseEnter);
  root.removeEventListener('mousemove', state.onMouseMove);
  root.removeEventListener('mouseleave', state.onMouseLeave);
  window.removeEventListener('resize', state.onResize);
  window.removeEventListener('scroll', state.onScroll);
  window.matchMedia('(any-hover: none)').removeEventListener('change', state.onHoverChange);
  stateByRoot.delete(root);
  root.removeAttribute(INIT_ATTR);
}

export function initHoverReveal(root: HTMLElement): void {
  if (root.getAttribute(HOVER_REVEAL_ATTR) !== '1') {
    return;
  }
  if (root.getAttribute(INIT_ATTR) === '1') {
    return;
  }
  if (prefersReducedMotion()) {
    return;
  }

  const canvas = root.querySelector<HTMLCanvasElement>('.nextora-advanced-container__hover-mask');
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const maskBuffer = document.createElement('canvas');
  const maskCtx = maskBuffer.getContext('2d');
  if (!maskCtx) {
    return;
  }

  const isGradient = root.classList.contains('nextora-advanced-container--hover-reveal-gradient');
  const anyHoverNoneMql = window.matchMedia('(any-hover: none)');

  const state: HoverRevealState = {
    canvas,
    ctx,
    maskBuffer,
    maskCtx,
    stamps: [],
    lastX: null,
    lastY: null,
    running: false,
    width: 0,
    height: 0,
    rectLeft: 0,
    rectTop: 0,
    rectDirty: true,
    maskRgb: maskRgbFromRoot(root),
    isGradient,
    gradientCss: isGradient ? resolveSectionGradientCss(root) : '',
    rafId: 0,
    onResize: () => resize(state, root),
    onScroll: () => {
      state.rectDirty = true;
    },
    onHoverChange: () => {
      resize(state, root);
    },
    onMouseEnter: (event: MouseEvent) => {
      refreshRect(state, root);
      stampAlong(state, event.clientX - state.rectLeft, event.clientY - state.rectTop);
      startLoop(state);
    },
    onMouseMove: (event: MouseEvent) => {
      if (state.rectDirty) {
        refreshRect(state, root);
      }
      stampAlong(state, event.clientX - state.rectLeft, event.clientY - state.rectTop);
      startLoop(state);
    },
    onMouseLeave: () => {
      state.lastX = null;
      state.lastY = null;
    },
  };

  resize(state, root);
  root.setAttribute(INIT_ATTR, '1');
  stateByRoot.set(root, state);

  root.addEventListener('mouseenter', state.onMouseEnter);
  root.addEventListener('mousemove', state.onMouseMove);
  root.addEventListener('mouseleave', state.onMouseLeave);
  window.addEventListener('resize', state.onResize, { passive: true });
  window.addEventListener('scroll', state.onScroll, { passive: true });
  anyHoverNoneMql.addEventListener('change', state.onHoverChange);
}

export function destroyAllHoverReveal(): void {
  document
    .querySelectorAll<HTMLElement>('[data-nextora-ac-hover-reveal-init="1"]')
    .forEach((root) => destroyHoverReveal(root));
}

let schemeRefreshRafId = 0;

/** Repaint masks after client-side theme variables change (coalesced & skipped when unchanged). */
export function refreshAllHoverReveal(): void {
  if (schemeRefreshRafId) {
    return;
  }
  schemeRefreshRafId = window.requestAnimationFrame(() => {
    schemeRefreshRafId = 0;
    document
      .querySelectorAll<HTMLElement>(`[${INIT_ATTR}="1"]`)
      .forEach((root) => {
        const state = stateByRoot.get(root);
        if (!state) {
          return;
        }
        const nextIsGradient = root.classList.contains('nextora-advanced-container--hover-reveal-gradient');
        const nextGradientCss = nextIsGradient ? resolveSectionGradientCss(root) : '';
        const nextMaskRgb = maskRgbFromRoot(root);
        if (
          nextIsGradient === state.isGradient &&
          nextGradientCss === state.gradientCss &&
          nextMaskRgb === state.maskRgb
        ) {
          return;
        }
        state.isGradient = nextIsGradient;
        state.gradientCss = nextGradientCss;
        state.maskRgb = nextMaskRgb;
        renderStaticMaskBuffer(state);
        paintMaskFromBuffer(state);
      });
  });
}
