type SunbeamsOrigin = 'top-left' | 'top-right' | 'top-center';

interface WindowSunbeamsConfig {
  origin: SunbeamsOrigin;
  color: string;
  speed: number;
  intensity: number;
  dustMotes: boolean;
  moteCount: number;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  warm: boolean;
  bokeh: boolean;
  alpha: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function parseRgbString(raw: string): [number, number, number] | null {
  const m = raw.match(/[\d.]+/g);
  if (!m || m.length < 3) {
    return null;
  }
  return [
    Math.max(0, Math.min(255, Math.round(parseFloat(m[0])))),
    Math.max(0, Math.min(255, Math.round(parseFloat(m[1])))),
    Math.max(0, Math.min(255, Math.round(parseFloat(m[2])))),
  ];
}

function resolveColorToRgb255(raw: string): [number, number, number] | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const hexMatch = /^#([a-f\d]{3}|[a-f\d]{6})$/i.exec(trimmed);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
      ];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }

  if (trimmed.startsWith('rgb')) {
    return parseRgbString(trimmed);
  }

  if (typeof document !== 'undefined' && document.body) {
    const probe = document.createElement('div');
    probe.style.color = trimmed;
    probe.style.display = 'none';
    document.body.appendChild(probe);
    const computed = window.getComputedStyle(probe).color;
    document.body.removeChild(probe);
    return parseRgbString(computed);
  }

  return null;
}

function blendWithWhite(rgb: [number, number, number], ratio: number): [number, number, number] {
  return [
    Math.round(rgb[0] + (255 - rgb[0]) * ratio),
    Math.round(rgb[1] + (255 - rgb[1]) * ratio),
    Math.round(rgb[2] + (255 - rgb[2]) * ratio),
  ];
}

export class WindowSunbeams {
  private container: HTMLElement;
  private config: WindowSunbeamsConfig;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private motes: DustMote[] = [];
  private width = 0;
  private height = 0;
  private dpr = 1;
  private animationId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;
  private isVisible = true;
  private destroyed = false;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private onWindowResize: (() => void) | null = null;
  private onVisibilityChange: (() => void) | null = null;
  private primaryRgb: string;
  private secondaryRgb: string;
  private haloRgb: string;

  constructor(container: HTMLElement, config: WindowSunbeamsConfig) {
    this.container = container;
    this.config = config;

    const customRgb = resolveColorToRgb255(config.color);
    if (customRgb) {
      const highlight = blendWithWhite(customRgb, 0.35);
      const soft = blendWithWhite(customRgb, 0.15);
      this.primaryRgb = `${highlight[0]}, ${highlight[1]}, ${highlight[2]}`;
      this.secondaryRgb = `${customRgb[0]}, ${customRgb[1]}, ${customRgb[2]}`;
      this.haloRgb = `${soft[0]}, ${soft[1]}, ${soft[2]}`;
    } else {
      this.primaryRgb = '255, 252, 240';
      this.secondaryRgb = '255, 212, 128';
      this.haloRgb = '255, 204, 118';
    }

    if (this.config.dustMotes && !prefersReducedMotion()) {
      this.init();
    }
  }

  private init(): void {
    const canvas = document.createElement('canvas');
    canvas.className = 'nextora-advanced-container__sunbeams-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.container.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.resize();
    this.seedMotes();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);
    } else {
      this.onWindowResize = () => this.resize();
      window.addEventListener('resize', this.onWindowResize);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          this.isVisible = entry ? entry.isIntersecting : true;
          this.syncLoop();
        },
        { threshold: 0.01 },
      );
      this.intersectionObserver.observe(this.container);
    }

    this.onVisibilityChange = () => this.syncLoop();
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.syncLoop();
  }

  private resize(): void {
    if (!this.canvas || this.destroyed) {
      return;
    }
    const rect = this.container.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.round(rect.width * this.dpr));
    this.height = Math.max(1, Math.round(rect.height * this.dpr));
    if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
  }

  private seedMotes(): void {
    const count = Math.max(10, Math.min(80, Math.round(this.config.moteCount)));
    const horizontalBias =
      this.config.origin === 'top-right'
        ? -1
        : this.config.origin === 'top-center'
          ? 0
          : 1;

    this.motes = Array.from({ length: count }, (_, idx) => {
      const baseDrift = 0.00008 + Math.random() * 0.00018;
      let vx: number;
      if (horizontalBias === 0) {
        vx = baseDrift * (Math.random() > 0.5 ? 0.7 : -0.7);
      } else {
        vx = baseDrift * horizontalBias * (Math.random() > 0.35 ? 1 : -0.6);
      }

      // Mix fine sunlit dust specks, medium luminous dots, and rare soft bokeh orbs.
      const tier = idx % 10;
      const bokeh = tier === 0;
      const medium = !bokeh && tier % 3 === 1;
      const r = bokeh
        ? 3.4 + Math.random() * 1.8
        : medium
          ? 2.2 + Math.random() * 1.2
          : 1.3 + Math.random() * 1.0;
      const alpha = bokeh
        ? 0.22 + Math.random() * 0.16
        : medium
          ? 0.48 + Math.random() * 0.24
          : 0.52 + Math.random() * 0.26;

      return {
        x: Math.random(),
        y: 0.06 + Math.random() * 0.84,
        r,
        vx,
        vy: -(0.00005 + Math.random() * 0.00013),
        phase: Math.random() * Math.PI * 2,
        warm: idx % 2 === 0,
        bokeh,
        alpha,
      };
    });
  }

  private shouldRun(): boolean {
    return !this.destroyed && this.isVisible && !document.hidden;
  }

  private syncLoop(): void {
    if (this.shouldRun()) {
      if (this.animationId === null) {
        this.lastTimestamp = 0;
        this.animationId = window.requestAnimationFrame(this.tick);
      }
    } else if (this.animationId !== null) {
      window.cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  private tick = (timestamp: number): void => {
    if (!this.shouldRun() || !this.ctx) {
      this.animationId = null;
      return;
    }

    const dt = this.lastTimestamp
      ? Math.min(0.05, Math.max(0.004, (timestamp - this.lastTimestamp) * 0.001))
      : 0.016;
    this.lastTimestamp = timestamp;

    const frameScale = dt / 0.016;
    const speed = this.config.speed;
    const intensity = this.config.intensity;
    this.elapsed += dt * speed;

    const ctx = this.ctx;
    const cw = this.width;
    const ch = this.height;
    const dpr = this.dpr;
    const cssWidth = cw / dpr;
    const activeCount =
      cssWidth < 640
        ? Math.max(10, Math.round(this.motes.length * Math.max(0.5, cssWidth / 640)))
        : this.motes.length;
    const sizeScale = cssWidth < 640 ? 0.85 : 1;

    ctx.clearRect(0, 0, cw, ch);

    for (let i = 0; i < activeCount; i++) {
      const m = this.motes[i];
      m.x += (m.vx * speed + Math.sin(this.elapsed * 0.7 + m.phase) * 0.00009) * frameScale;
      m.y += m.vy * speed * frameScale;

      if (m.y < -0.04) {
        m.y = 0.92;
        m.x = Math.random();
      }
      if (m.x > 1.04) {
        m.x = -0.04;
      }
      if (m.x < -0.04) {
        m.x = 1.04;
      }

      const px = m.x * cw;
      const py = m.y * ch;
      const radius = m.r * dpr * sizeScale * (m.bokeh ? 2.4 : 2.2);
      const twinkle = 0.52 + 0.48 * Math.sin(this.elapsed * 1.35 + m.phase);
      const topFade = Math.min(1, Math.max(0, (m.y + 0.02) / 0.12));
      const bottomFade = Math.min(1, Math.max(0, (0.94 - m.y) / 0.16));
      const edgeFade = topFade * bottomFade;
      const alpha = Math.max(0, Math.min(1, m.alpha * twinkle * edgeFade * intensity));
      if (alpha <= 0.005) {
        continue;
      }

      const coreRgb = m.warm ? this.secondaryRgb : this.primaryRgb;
      const gradient = ctx.createRadialGradient(px, py, 0, px, py, radius);
      if (m.bokeh) {
        gradient.addColorStop(0, `rgba(${coreRgb}, ${alpha.toFixed(3)})`);
        gradient.addColorStop(0.35, `rgba(${coreRgb}, ${(alpha * 0.65).toFixed(3)})`);
        gradient.addColorStop(0.68, `rgba(${this.haloRgb}, ${(alpha * 0.24).toFixed(3)})`);
        gradient.addColorStop(1, `rgba(${this.haloRgb}, 0)`);
      } else {
        gradient.addColorStop(0, `rgba(${coreRgb}, ${alpha.toFixed(3)})`);
        gradient.addColorStop(0.28, `rgba(${coreRgb}, ${(alpha * 0.8).toFixed(3)})`);
        gradient.addColorStop(0.58, `rgba(${this.haloRgb}, ${(alpha * 0.3).toFixed(3)})`);
        gradient.addColorStop(1, `rgba(${this.haloRgb}, 0)`);
      }

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    this.animationId = window.requestAnimationFrame(this.tick);
  };

  destroy(): void {
    this.destroyed = true;
    if (this.animationId !== null) {
      window.cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }
    if (this.onWindowResize) {
      window.removeEventListener('resize', this.onWindowResize);
      this.onWindowResize = null;
    }
    if (this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.onVisibilityChange = null;
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
  }
}

export function initWindowSunbeams(root: HTMLElement): WindowSunbeams | null {
  if (!root.classList.contains('nextora-advanced-container--window-sunbeams')) {
    return null;
  }

  const container = root.querySelector<HTMLElement>('.nextora-advanced-container__window-sunbeams');
  if (!container) {
    return null;
  }

  const raw = root.getAttribute('data-nextora-ac-window-sunbeams');
  if (!raw) {
    return null;
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const num = (val: unknown, fallback: number): number => {
    if (typeof val === 'number' && !isNaN(val)) {
      return val;
    }
    if (typeof val === 'string' && val !== '') {
      const next = parseFloat(val);
      if (!isNaN(next)) {
        return next;
      }
    }
    return fallback;
  };

  const rawOrigin = String(parsed.origin || 'top-left');
  const origin: SunbeamsOrigin =
    rawOrigin === 'top-right' || rawOrigin === 'top-center' ? rawOrigin : 'top-left';

  const config: WindowSunbeamsConfig = {
    origin,
    color: String(parsed.color || ''),
    speed: Math.max(0.4, Math.min(2, num(parsed.speed, 1))),
    intensity: Math.max(0.2, Math.min(1.5, num(parsed.intensity, 1))),
    dustMotes: parsed.dustMotes !== false,
    moteCount: Math.max(10, Math.min(80, num(parsed.moteCount, 34))),
  };

  return new WindowSunbeams(container, config);
}
