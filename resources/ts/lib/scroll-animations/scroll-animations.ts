/**
 * Class-driven scroll animations for any Gutenberg block wrapper.
 *
 * Add utility classes via block → Advanced → Additional CSS class(es). No per-block JS required.
 *
 * @see docs/scroll-animations.md
 */
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";

import { INIT_ATTR, MUTATION_DEBOUNCE_MS, PARALLAX_SELECTOR, SCROLL_REVEAL_TRIGGER_ID, SPECIAL_ANIMATION_CLASS_NAMES } from "./constants";
import {
	beginScrollAnimationBatch,
	ensureGsapPlugins,
	flushScrollAnimationBatch,
	forcePlayAllIoReveals,
	forcePlayInViewIoReveals,
	getFadeListGridItems,
	getInnerFadeTargets,
	getRevealGen,
	initElementAnimations,
	isElementHidden,
	nextRevealGen,
	prefersReducedMotion,
	revealBottomAnchoredTriggers,
	resolveAnimationClass,
} from "./helpers";
import { isInInitialRevealViewport } from "./initial-layout";
import { animationPresets, getAnimationSelector, registerScrollAnimationPreset } from "./presets";
import { parseScrollAnimationOptions } from "./parse-options";

let observer: MutationObserver | null = null;
let deferredObserver: IntersectionObserver | null = null;
const trackedDeferredNodes = new Set<HTMLElement>();
const visibilityState = new WeakMap<HTMLElement, boolean>();
let deferredSyncQueued = false;
let debounceTimer = 0;
let booted = false;

function refreshScrollTriggers(): void {
	ScrollTrigger.refresh();
	revealBottomAnchoredTriggers();
}

/** Force-play any reveal triggers whose element is already past the start point. */
function forcePlayInViewTriggers(): void {
	forcePlayInViewIoReveals();
	ScrollTrigger.getAll().forEach((st) => {
		if (st.vars?.id !== SCROLL_REVEAL_TRIGGER_ID) return;
		const tween = st.animation;
		if (!tween || st.progress > 0) return;
		// Element is already past the trigger start — play immediately
		if (st.start !== undefined && window.scrollY >= st.start) {
			st.kill(false);
			tween.play();
		}
	});
}

function collectTargets(root: ParentNode = document): HTMLElement[] {
	const selector = `${getAnimationSelector()}, ${PARALLAX_SELECTOR}`;
	const nodes = root.querySelectorAll<HTMLElement>(selector);
	return Array.from(nodes).filter((el) => {
		if (el.getAttribute(INIT_ATTR) === "1") {
			return false;
		}

		// Defer if inside a hidden container (e.g. mega menu)
		if (isElementHidden(el)) {
			if (!el.hasAttribute("data-scroll-deferred")) {
				el.setAttribute("data-scroll-deferred", "1");
			}
			return false;
		}

		return resolveAnimationClass(el) !== null || parseScrollAnimationOptions(el).parallaxSpeed !== null;
	});
}

function markPending(el: HTMLElement, skipHiddenCheck = false): void {
	const animationClass = resolveAnimationClass(el);
	if (prefersReducedMotion() || animationClass === null || (!skipHiddenCheck && isElementHidden(el))) {
		return;
	}

	if (animationClass === "animation-fade-list-grid") {
		getFadeListGridItems(el).forEach((item) => {
			item.classList.add("nextora-scroll-animation--pending");
		});
		return;
	}

	if (animationClass === "animation-inner-fade") {
		getInnerFadeTargets(el).forEach((target) => {
			target.classList.add("nextora-scroll-animation--pending");
		});
		return;
	}

	if ((SPECIAL_ANIMATION_CLASS_NAMES as readonly string[]).includes(animationClass)) {
		el.classList.add("nextora-scroll-animation--pending");
		return;
	}

	el.classList.add("nextora-scroll-animation--pending");
}

/** Scan the document (or a subtree) and initialize unmatched animation targets. */
export function scanScrollAnimations(root: ParentNode = document): number {
	const targets = collectTargets(root);
	if (!targets.length) {
		return 0;
	}

	ensureGsapPlugins();

	// Phase 1 (pure DOM reads): measure viewport intersection for all targets before any DOM writes.
	const viewportCache = new WeakMap<HTMLElement, boolean>();
	for (const el of targets) {
		viewportCache.set(el, isInInitialRevealViewport(el));
		if (
			el.classList.contains("animation-image-clip-reveal") ||
			el.classList.contains("animation-image-border-reveal")
		) {
			el.querySelectorAll<HTMLElement>("img").forEach((img) => {
				viewportCache.set(img, isInInitialRevealViewport(img));
			});
		}
	}

	// Phase 2 (pure DOM writes) -> Phase 3 (batched ScrollTrigger.create calls with zero DOM writes).
	beginScrollAnimationBatch(viewportCache);
	try {
		targets.forEach((el) => {
			markPending(el, true);
			initElementAnimations(el);
		});
	} finally {
		flushScrollAnimationBatch();
	}

	refreshScrollTriggers();
	return targets.length;
}

function scheduleRescan(): void {
	window.clearTimeout(debounceTimer);
	debounceTimer = window.setTimeout(() => {
		// scanScrollAnimations() already calls refreshScrollTriggers() when targets are initialized.
		scanScrollAnimations();
		registerDeferredElements();
	}, MUTATION_DEBOUNCE_MS);
}

function getRelevantMutationSelector(): string {
	return `${getAnimationSelector()}, ${PARALLAX_SELECTOR}, [${DEFERRED_ATTR}], [${REPLAY_ATTR}], [data-nextora-scroll-reveal]`;
}

function isRelevantMutationNode(node: Node, selector: string): boolean {
	if (!(node instanceof HTMLElement)) {
		return false;
	}
	return node.matches(selector) || node.querySelector(selector) !== null;
}

function observeDynamicContent(): void {
	if (observer || typeof MutationObserver === "undefined") {
		return;
	}

	observer = new MutationObserver((records) => {
		const selector = getRelevantMutationSelector();
		for (const record of records) {
			if (record.type === "childList" && record.addedNodes.length > 0) {
				for (let i = 0; i < record.addedNodes.length; i++) {
					if (isRelevantMutationNode(record.addedNodes[i], selector)) {
						scheduleRescan();
						return;
					}
				}
			}
		}
	});

	// Watch DOM insertions only — observing `class` on document.body fires on every slider/lazy-image toggle.
	observer.observe(document.body, {
		childList: true,
		subtree: true,
	});
}

const DEFERRED_ATTR = "data-scroll-deferred";
const REPLAY_ATTR = "data-scroll-replay";

function syncDeferredElements(): void {
	deferredSyncQueued = false;
	if (!trackedDeferredNodes.size) {
		return;
	}

	let needsRefresh = false;

	trackedDeferredNodes.forEach((el) => {
		if (!el.isConnected) {
			trackedDeferredNodes.delete(el);
			deferredObserver?.unobserve(el);
			return;
		}

		if (el.getAttribute(DEFERRED_ATTR) === "1") {
			if (!isElementHidden(el)) {
				el.removeAttribute(DEFERRED_ATTR);
				el.setAttribute(REPLAY_ATTR, "1");
				visibilityState.set(el, false);
				markPending(el);
				initElementAnimations(el);
				needsRefresh = true;
			}
			return;
		}

		if (el.getAttribute(REPLAY_ATTR) === "1") {
			const hidden = isElementHidden(el);
			const wasHidden = visibilityState.get(el);

			if (hidden && !wasHidden) {
				gsap.killTweensOf(el);
				Array.from(el.children).forEach((child) => {
					if (child instanceof HTMLElement) {
						gsap.killTweensOf(child);
						gsap.set(child, { clearProps: "opacity,transform,translate,rotate,scale" });
						child.classList.remove("nextora-scroll-animation--pending");
						child.classList.remove("nextora-scroll-animation--ready");
					}
				});
				gsap.set(el, { clearProps: "opacity,transform,translate,rotate,scale" });
				el.removeAttribute(INIT_ATTR);
				el.removeAttribute("data-scroll-reveal-gen");
				el.classList.remove("nextora-scroll-animation--ready");
				el.classList.add("nextora-scroll-animation--pending");
			} else if (!hidden && wasHidden) {
				el.removeAttribute(INIT_ATTR);
				markPending(el);
				initElementAnimations(el);
				needsRefresh = true;
			}

			visibilityState.set(el, hidden);
		}
	});

	if (needsRefresh) {
		refreshScrollTriggers();
		forcePlayInViewTriggers();
	}
}

function queueDeferredSync(): void {
	if (deferredSyncQueued || !trackedDeferredNodes.size) {
		return;
	}
	deferredSyncQueued = true;
	requestAnimationFrame(syncDeferredElements);
}

function registerDeferredElements(): void {
	const candidates = document.querySelectorAll<HTMLElement>(
		`[${DEFERRED_ATTR}="1"], [${REPLAY_ATTR}="1"]`,
	);

	candidates.forEach((el) => {
		if (el.closest(".has-mega-menu, .beplus-vmn-mega-panel")) {
			// Mega menu panels are handled directly and synchronously by playMegaMenuAnimations on hover.
			return;
		}
		if (trackedDeferredNodes.has(el)) {
			return;
		}
		trackedDeferredNodes.add(el);
		visibilityState.set(el, isElementHidden(el));
		deferredObserver?.observe(el);
	});
}

function watchDeferredScrollElements(): void {
	if (typeof IntersectionObserver !== "undefined" && !deferredObserver) {
		deferredObserver = new IntersectionObserver(
			() => {
				queueDeferredSync();
			},
			{ threshold: [0, 0.01] },
		);
	}

	registerDeferredElements();
	if (trackedDeferredNodes.size > 0) {
		queueDeferredSync();
	}

	// Re-check deferred/replay targets after user-driven UI toggles (tabs, accordions, details).
	document.addEventListener("click", queueDeferredSync, { passive: true });
	document.addEventListener("toggle", queueDeferredSync, { capture: true, passive: true });
}

function configureScrollTrigger(): void {
	ensureGsapPlugins();
	ScrollTrigger.config({
		autoRefreshEvents: "visibilitychange,DOMContentLoaded,load,resize",
	});
	ScrollTrigger.addEventListener("refresh", revealBottomAnchoredTriggers);
	ScrollTrigger.addEventListener("scrollEnd", revealBottomAnchoredTriggers);
}

function onWindowLoad(): void {
	scanScrollAnimations();
	refreshScrollTriggers();
}

/**
 * Boot the global animation system once DOM is ready.
 * Safe to call multiple times — only the first call runs setup.
 */
export function initScrollAnimations(): void {
	const boot = (): void => {
		if (booted) {
			scanScrollAnimations();
			return;
		}
		booted = true;

		configureScrollTrigger();
		scanScrollAnimations();
		observeDynamicContent();
		watchDeferredScrollElements();

		window.addEventListener("load", onWindowLoad, { once: true });
	};

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", boot, { once: true });
	} else {
		boot();
	}
}

/** Force-play ALL reveal tweens regardless of scroll position. */
function forcePlayAllRevealTriggers(): void {
	forcePlayAllIoReveals();
	ScrollTrigger.getAll().forEach((st) => {
		if (st.vars?.id !== SCROLL_REVEAL_TRIGGER_ID) return;
		const tween = st.animation;
		if (!tween || st.progress > 0) return;
		st.kill(false);
		tween.play();
	});
}

/**
 * Synchronously play entrance animations for all .animation-* elements inside a mega menu panel.
 * Uses fast 0.38s duration, 14px displacement, and 0.04s stagger matching block standards.
 */
export function playMegaMenuAnimations(panel: HTMLElement): void {
	if (!panel) return;
	ensureGsapPlugins();

	const selector = getAnimationSelector();
	const allElements = Array.from(panel.querySelectorAll<HTMLElement>(selector));

	// Filter out elements inside blocks that already manage their own sequential animation
	const targets = allElements.filter((el) => {
		if (el.closest(".beplus-vmn-menu-list, .nextora-box-icon[data-nextora-scroll-reveal-style=\"sequential\"]")) {
			return false;
		}
		// If element is a child of another animated container (like inside animation-inner-fade), let the container manage it
		const parentAnim = el.parentElement?.closest<HTMLElement>(".animation-inner-fade, .animation-fade-list-grid");
		if (parentAnim && panel.contains(parentAnim)) {
			return false;
		}
		return resolveAnimationClass(el) !== null;
	});

	if (!targets.length) return;

	// Calculate contextual progressive stagger per column/group
	const containerStaggerMap = new Map<HTMLElement, number>();

	targets.forEach((el) => {
		const animationClass = resolveAnimationClass(el);
		if (!animationClass) return;

		const options = parseScrollAnimationOptions(el);

		// Container for stagger grouping: nearest column or group
		const groupContainer = el.closest<HTMLElement>(".wp-block-column, .wp-block-group, .nextora-container") || panel;
		const groupIndex = containerStaggerMap.get(groupContainer) ?? 0;
		containerStaggerMap.set(groupContainer, groupIndex + 1);

		const staggerDelay = groupIndex * (options.stagger ?? 0.04);
		const totalDelay = options.delay + staggerDelay;

		gsap.killTweensOf(el);

		if (animationClass === "animation-fade-list-grid") {
			const items = getFadeListGridItems(el);
			const { from, to } = animationPresets["animation-fade-list-grid"]({ distance: options.distance });
			items.forEach((item) => {
				gsap.killTweensOf(item);
				gsap.set(item, from);
			});
			gsap.to(items, {
				...to,
				delay: totalDelay,
				duration: options.duration,
				ease: options.ease,
				stagger: options.stagger ?? 0.04,
				onComplete: () => {
					items.forEach((item) => {
						gsap.set(item, { clearProps: "opacity,transform,translate,rotate,scale" });
					});
				},
			});
			return;
		}

		if (animationClass === "animation-inner-fade") {
			const items = getInnerFadeTargets(el);
			const { from, to } = animationPresets["animation-inner-fade"]({ distance: options.distance });
			items.forEach((item) => {
				gsap.killTweensOf(item);
				gsap.set(item, from);
			});
			gsap.to(items, {
				...to,
				delay: totalDelay,
				duration: options.duration,
				ease: options.ease,
				stagger: options.stagger ?? 0.04,
				onComplete: () => {
					items.forEach((item) => {
						gsap.set(item, { clearProps: "opacity,transform,translate,rotate,scale" });
					});
				},
			});
			return;
		}

		const factory = animationPresets[animationClass as keyof typeof animationPresets];
		if (!factory) return;

		const { from, to } = factory({ distance: options.distance });

		gsap.set(el, from);
		el.classList.remove("nextora-scroll-animation--ready");
		el.classList.add("nextora-scroll-animation--pending");

		gsap.to(el, {
			...to,
			delay: totalDelay,
			duration: options.duration,
			ease: options.ease,
			onComplete: () => {
				el.classList.remove("nextora-scroll-animation--pending");
				el.classList.add("nextora-scroll-animation--ready");
				gsap.set(el, { clearProps: "opacity,transform,translate,rotate,scale" });
			},
		});
	});
}

/**
 * Reset animation state for elements inside mega menu panel when closing or unhovering.
 */
export function resetMegaMenuAnimations(panel: HTMLElement): void {
	if (!panel) return;
	const selector = getAnimationSelector();
	const targets = panel.querySelectorAll<HTMLElement>(selector);
	targets.forEach((el) => {
		gsap.killTweensOf(el);
		gsap.set(el, { clearProps: "opacity,transform,translate,rotate,scale" });
		el.classList.remove("nextora-scroll-animation--pending");
		el.classList.add("nextora-scroll-animation--ready");
	});
}

/** Expose preset registration and force-play for child themes / portal reinit. */
export function attachScrollAnimationGlobals(): void {
	(window as any).gsap = gsap;
	window.nextoraRegisterScrollAnimation = registerScrollAnimationPreset;
	window.nextoraForceScrollAnimations = forcePlayAllRevealTriggers;
	window.nextoraScanScrollAnimations = scanScrollAnimations;
	window.nextoraPlayMegaMenuAnimations = playMegaMenuAnimations;
	window.nextoraResetMegaMenuAnimations = resetMegaMenuAnimations;
}

declare global {
	interface Window {
		nextoraRegisterScrollAnimation?: typeof registerScrollAnimationPreset;
		nextoraForceScrollAnimations?: typeof forcePlayAllRevealTriggers;
		nextoraScanScrollAnimations?: typeof scanScrollAnimations;
		nextoraPlayMegaMenuAnimations?: typeof playMegaMenuAnimations;
		nextoraResetMegaMenuAnimations?: typeof resetMegaMenuAnimations;
	}
}
