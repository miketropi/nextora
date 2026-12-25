/**
 * Shared GSAP + ScrollTrigger vendor bundle (`assets/js/vendor-gsap.js`).
 *
 * Loaded once per page and consumed by `nextora-main`, `alonepro-main`,
 * and block `view.js` bundles via `window.nextoraVendor`.
 *
 * Coalesces bursts of `ScrollTrigger.refresh()` calls from multiple blocks
 * during boot / load into a single layout pass per animation frame.
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const rawRefresh = ScrollTrigger.refresh.bind(ScrollTrigger);
const rawConfig = ScrollTrigger.config.bind(ScrollTrigger);
let refreshRafId = 0;
let refreshTimerId = 0;
let pendingSafe = false;
let pageLoaded = typeof document !== "undefined" && document.readyState === "complete";

function flushRefresh(): void {
	refreshRafId = 0;
	refreshTimerId = 0;
	const runSafe = pendingSafe;
	pendingSafe = false;
	if (ScrollTrigger.getAll().length === 0) {
		return;
	}
	rawRefresh(runSafe);
}

ScrollTrigger.refresh = ((safe?: boolean): void => {
	if (safe) {
		pendingSafe = true;
	}
	if (!pageLoaded) {
		// During page boot, coalesce burst refresh calls from multiple blocks into 1 pass.
		if (refreshTimerId) {
			return;
		}
		refreshTimerId = window.setTimeout(() => {
			refreshTimerId = 0;
			if (!refreshRafId) {
				refreshRafId = window.requestAnimationFrame(flushRefresh);
			}
		}, 90);
		return;
	}
	if (refreshRafId) {
		return;
	}
	refreshRafId = window.requestAnimationFrame(flushRefresh);
}) as typeof ScrollTrigger.refresh;

/**
 * Disable GSAP's built-in synchronous `DOMContentLoaded` / `load` / `resize` refresh
 * hooks and manage them once here via the coalesced `ScrollTrigger.refresh()`.
 *
 * Also strip `autoRefreshEvents` from subsequent `ScrollTrigger.config()` calls made
 * by individual blocks so 10+ blocks sharing this vendor never stack duplicate
 * `DOMContentLoaded` or `window.load` listeners.
 */
rawConfig({ autoRefreshEvents: "visibilitychange" });

ScrollTrigger.config = ((vars?: ScrollTrigger.ConfigVars): void => {
	if (!vars || typeof vars !== "object") {
		return;
	}
	if ("autoRefreshEvents" in vars) {
		const rest = { ...vars };
		delete rest.autoRefreshEvents;
		if (Object.keys(rest).length === 0) {
			return;
		}
		rawConfig(rest);
		return;
	}
	rawConfig(vars);
}) as typeof ScrollTrigger.config;

if (typeof document !== "undefined" && typeof window !== "undefined") {
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", () => ScrollTrigger.refresh(), { once: true });
	}
	window.addEventListener(
		"load",
		() => {
			pageLoaded = true;
			ScrollTrigger.refresh(true);
		},
		{ once: true },
	);

	let resizeTimer = 0;
	window.addEventListener(
		"resize",
		() => {
			window.clearTimeout(resizeTimer);
			resizeTimer = window.setTimeout(() => {
				ScrollTrigger.refresh();
			}, 150);
		},
		{ passive: true },
	);
}

declare global {
	interface NextoraVendorRegistry {
		gsap?: typeof gsap;
		ScrollTrigger?: typeof ScrollTrigger;
	}
	interface Window {
		gsap?: typeof gsap;
		ScrollTrigger?: typeof ScrollTrigger;
		nextoraVendor?: NextoraVendorRegistry;
	}
}

window.gsap = gsap;
window.ScrollTrigger = ScrollTrigger;
window.nextoraVendor = Object.assign(window.nextoraVendor ?? {}, {
	gsap,
	ScrollTrigger,
});
