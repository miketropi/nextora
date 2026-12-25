import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {
	ANIMATION_CLASS_NAMES,
	DEFAULT_SCROLL_START,
	INIT_ATTR,
	SCROLL_REVEAL_ONCE,
	SCROLL_REVEAL_TRIGGER_ID,
	SPECIAL_ANIMATION_CLASS_NAMES,
} from "./constants";
import { animationPresets } from "./presets";
import { parseScrollAnimationOptions } from "./parse-options";
import { initSpecialScrollAnimation, skipSpecialScrollAnimation } from "./special-animations";
import { afterInitialLayout, isInInitialRevealViewport } from "./initial-layout";
import type { AnimationClassName } from "./constants";
import type { ScrollAnimationOptions } from "./types";

let pluginRegistered = false;

/** Tweens already handed off from ScrollTrigger to time-based playback at page bottom. */
const bottomRevealPlayed = new WeakSet<gsap.core.Animation>();
const bottomTriggerPlayed = new WeakSet<ScrollTrigger>();

/**
 * Shared IntersectionObserver-based reveal registry for one-shot (`once: true`) scroll
 * animations. Eliminates 50+ synchronous `ScrollTrigger.create()` layout thrushes during
 * boot and drops `DOMContentLoaded` / `window.load` refresh overhead to near zero.
 */
type PendingIoReveal = {
	trigger: HTMLElement;
	play: () => void;
	observer: IntersectionObserver;
};

const pendingIoReveals = new Set<PendingIoReveal>();
const ioByRootMargin = new Map<string, IntersectionObserver>();
const ioCallbacksByEl = new WeakMap<Element, Set<PendingIoReveal>>();
let bottomScrollCheckBound = false;
let bottomScrollRafId = 0;

function rootMarginForStart(start: string): string {
	const match = start.match(/top\s+(\d+(?:\.\d+)?)%/i);
	if (match) {
		const pct = Math.max(0, Math.min(100, parseFloat(match[1])));
		const bottomInset = Math.round(100 - pct);
		return `0px 0px -${bottomInset}% 0px`;
	}
	return "0px 0px -15% 0px";
}

function firePendingIoReveal(entry: PendingIoReveal): void {
	if (!pendingIoReveals.has(entry)) {
		return;
	}
	pendingIoReveals.delete(entry);
	const set = ioCallbacksByEl.get(entry.trigger);
	if (set) {
		set.delete(entry);
		if (set.size === 0) {
			entry.observer.unobserve(entry.trigger);
		}
	} else {
		entry.observer.unobserve(entry.trigger);
	}
	entry.play();
}

function getRevealObserver(rootMargin: string): IntersectionObserver {
	let io = ioByRootMargin.get(rootMargin);
	if (io) {
		return io;
	}
	io = new IntersectionObserver(
		(entries) => {
			for (const ioEntry of entries) {
				if (!ioEntry.isIntersecting && ioEntry.boundingClientRect.top > (ioEntry.rootBounds?.bottom ?? window.innerHeight)) {
					continue;
				}
				const set = ioCallbacksByEl.get(ioEntry.target);
				if (!set) {
					continue;
				}
				// Copy because firing mutates the set.
				for (const pending of Array.from(set)) {
					if (pending.observer === io) {
						firePendingIoReveal(pending);
					}
				}
			}
		},
		{ rootMargin, threshold: 0 },
	);
	ioByRootMargin.set(rootMargin, io);
	return io;
}

function bindBottomScrollCheck(): void {
	if (bottomScrollCheckBound || typeof window === "undefined") {
		return;
	}
	bottomScrollCheckBound = true;
	window.addEventListener(
		"scroll",
		() => {
			if (pendingIoReveals.size === 0 || bottomScrollRafId) {
				return;
			}
			bottomScrollRafId = window.requestAnimationFrame(() => {
				bottomScrollRafId = 0;
				if (pendingIoReveals.size === 0) {
					return;
				}
				forcePlayInViewIoReveals();
				if (pendingIoReveals.size === 0) {
					return;
				}
				const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
				if (window.scrollY >= maxScroll - 8) {
					forcePlayAllIoReveals();
				}
			});
		},
		{ passive: true },
	);
}

/**
 * Observe a one-shot reveal trigger with a shared IntersectionObserver (zero boot reflow).
 */
export function observeOneShotReveal(trigger: HTMLElement, start: string, play: () => void): void {
	if (typeof IntersectionObserver === "undefined") {
		play();
		return;
	}
	const rootMargin = rootMarginForStart(start);
	const observer = getRevealObserver(rootMargin);
	const entry: PendingIoReveal = { trigger, play, observer };
	pendingIoReveals.add(entry);
	let set = ioCallbacksByEl.get(trigger);
	if (!set) {
		set = new Set();
		ioCallbacksByEl.set(trigger, set);
	}
	set.add(entry);
	observer.observe(trigger);
	bindBottomScrollCheck();
}

export function forcePlayAllIoReveals(): void {
	for (const entry of Array.from(pendingIoReveals)) {
		firePendingIoReveal(entry);
	}
}

export function forcePlayInViewIoReveals(): void {
	const vh = window.innerHeight || document.documentElement.clientHeight || 800;
	for (const entry of Array.from(pendingIoReveals)) {
		if (!entry.trigger.isConnected) {
			pendingIoReveals.delete(entry);
			continue;
		}
		const rect = entry.trigger.getBoundingClientRect();
		if (rect.top <= vh * 0.92) {
			firePendingIoReveal(entry);
		}
	}
}

/**
 * Batch state used during `scanScrollAnimations()` to separate DOM reads, DOM writes,
 * and observer/ScrollTrigger registrations into distinct passes (zero forced layout thrashing).
 */
let batchViewportCache: WeakMap<HTMLElement, boolean> | null = null;
let batchTriggerQueue: Array<() => void> | null = null;

export function beginScrollAnimationBatch(viewportCache: WeakMap<HTMLElement, boolean>): void {
	batchViewportCache = viewportCache;
	batchTriggerQueue = [];
}

export function flushScrollAnimationBatch(): void {
	const queue = batchTriggerQueue;
	batchViewportCache = null;
	batchTriggerQueue = null;
	if (!queue?.length) {
		return;
	}
	for (const setup of queue) {
		setup();
	}
}

export function isBatchInInitialViewport(el: HTMLElement): boolean {
	if (batchViewportCache?.has(el)) {
		return batchViewportCache.get(el) === true;
	}
	return isInInitialRevealViewport(el);
}

export function queueBatchedScrollTrigger(setup: () => void): void {
	if (batchTriggerQueue) {
		batchTriggerQueue.push(setup);
	} else {
		setup();
	}
}

export function ensureGsapPlugins(): void {
	if (pluginRegistered) {
		return;
	}
	gsap.registerPlugin(ScrollTrigger);
	pluginRegistered = true;
}

export function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" &&
		!!window.matchMedia &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

export function isElementHidden(el: HTMLElement): boolean {
	if (el.offsetWidth === 0 && el.offsetHeight === 0) {
		return true;
	}
	// CSS `visibility` is inherited, so a single computed check on `el` covers hidden ancestors too.
	return window.getComputedStyle(el).visibility === "hidden";
}

const REVEAL_GEN_ATTR = "data-scroll-reveal-gen";

export function nextRevealGen(el: HTMLElement): number {
	const raw = el.getAttribute(REVEAL_GEN_ATTR);
	const gen = raw ? parseInt(raw, 10) + 1 : 1;
	el.setAttribute(REVEAL_GEN_ATTR, String(gen));
	return gen;
}

export function getRevealGen(el: HTMLElement): number {
	const raw = el.getAttribute(REVEAL_GEN_ATTR);
	return raw ? parseInt(raw, 10) : 0;
}

/**
 * Top-level list rows for {@link animation-fade-list-grid}: `ul > li` whose `ul`
 * is not inside another `li` (excludes category/tag sub-lists in post cards).
 */
export function getFadeListGridItems(el: HTMLElement): HTMLElement[] {
	if (el.tagName === "UL" || el.tagName === "OL") {
		return Array.from(el.children).filter((child): child is HTMLElement => child.tagName === "LI");
	}

	return Array.from(el.querySelectorAll<HTMLElement>("ul > li, ol > li")).filter((li) => {
		const parentUl = li.parentElement;
		if (!parentUl || (parentUl.tagName !== "UL" && parentUl.tagName !== "OL")) {
			return false;
		}

		if (parentUl.closest("nav") !== null) {
			return false;
		}

		const ulInsideListItem = parentUl.closest("li");
		return !(ulInsideListItem && el.contains(ulInsideListItem));
	});
}

/** Direct children for {@link animation-inner-fade} (`> p`, `> div`, `> h4`, …). */
export function getInnerFadeTargets(el: HTMLElement): HTMLElement[] {
	return Array.from(el.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
}

function isSpecialAnimationClass(className: string): className is (typeof SPECIAL_ANIMATION_CLASS_NAMES)[number] {
	return (SPECIAL_ANIMATION_CLASS_NAMES as readonly string[]).includes(className);
}

/** First matching animation utility class on the element. */
export function resolveAnimationClass(el: HTMLElement): AnimationClassName | null {
	for (const className of ANIMATION_CLASS_NAMES) {
		if (el.classList.contains(className)) {
			return className;
		}
	}
	const custom = Array.from(el.classList).find((name) => name in animationPresets);
	if (custom) {
		return custom as AnimationClassName;
	}

	// Fallback: If element only has a delay class without explicit animation class, default to animation-fade-in-up
	const hasDelayClass = Array.from(el.classList).some((name) => /^(?:animation-)?delay-\d+/.test(name));
	if (hasDelayClass) {
		return "animation-fade-in-up";
	}

	return null;
}


function markInitialized(el: HTMLElement): void {
	// Never mark as ready if container is currently hidden (reset in progress).
	// During a pre-validated scan batch, visibility was already verified in Phase 1.
	if (!batchViewportCache && isElementHidden(el)) return;
	el.setAttribute(INIT_ATTR, "1");
	el.classList.remove("nextora-scroll-animation--pending");
	el.classList.add("nextora-scroll-animation--ready");
}

function skipAnimation(el: HTMLElement): void {
	if (isElementHidden(el)) return;
	gsap.set(el, { clearProps: "opacity,transform,translate,rotate,scale" });
	markInitialized(el);
}

function createDeferredScrollTween(
	target: gsap.TweenTarget,
	from: gsap.TweenVars,
	to: gsap.TweenVars,
	trigger: HTMLElement,
	options: ScrollAnimationOptions,
	onComplete: () => void,
	stagger?: number,
): void {
	gsap.set(target, from);
	const tweenVars: gsap.TweenVars = {
		...to,
		delay: options.delay,
		duration: options.duration,
		ease: options.ease,
		paused: true,
		onComplete,
	};
	if (stagger !== undefined) {
		tweenVars.stagger = stagger;
	}
	const tween = gsap.to(target, tweenVars);
	if (SCROLL_REVEAL_ONCE) {
		observeOneShotReveal(trigger, DEFAULT_SCROLL_START, () => {
			tween.play();
		});
		return;
	}
	queueBatchedScrollTrigger(() => {
		ScrollTrigger.create({
			trigger,
			start: DEFAULT_SCROLL_START,
			once: SCROLL_REVEAL_ONCE,
			id: SCROLL_REVEAL_TRIGGER_ID,
			animation: tween,
		});
	});
}

/** Each `ul > li` fades in up when it enters the viewport (same motion as `animation-fade-in-up`). */
function initFadeListGridAnimation(el: HTMLElement, options: ScrollAnimationOptions): void {
	const items = getFadeListGridItems(el);
	if (!items.length) {
		markInitialized(el);
		return;
	}

	const { from, to } = animationPresets["animation-fade-list-grid"]({ distance: options.distance });

	el.classList.remove("nextora-scroll-animation--pending");
	const gen = nextRevealGen(el);
	const revealImmediately = isBatchInInitialViewport(el);

	const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
	if (revealImmediately) {
		items.forEach((item) => {
			item.classList.add("nextora-scroll-animation--pending");
			gsap.set(item, from);
		});
		const playFadeList = (): void => {
			gsap.to(items, {
				...to,
				delay: options.delay,
				duration: options.duration,
				ease: options.ease,
				stagger: options.stagger ?? (isMegaMenu ? 0.04 : 0.08),
				onComplete: () => {
					if (getRevealGen(el) !== gen) return;
					items.forEach((item) => {
						item.classList.remove("nextora-scroll-animation--pending");
						item.classList.add("nextora-scroll-animation--ready");
						gsap.set(item, { clearProps: "opacity,transform,translate,rotate,scale" });
					});
				},
			});
		};
		if (isMegaMenu) {
			playFadeList();
		} else {
			afterInitialLayout(playFadeList);
		}
	} else {
		items.forEach((item) => {
			item.classList.add("nextora-scroll-animation--pending");
			nextRevealGen(item);
			createDeferredScrollTween(item, from, to, item, options, () => {
				if (getRevealGen(el) !== gen) return;
				item.classList.remove("nextora-scroll-animation--pending");
				item.classList.add("nextora-scroll-animation--ready");
				gsap.set(item, { clearProps: "opacity,transform,translate,rotate,scale" });
			});
		});
	}

	markInitialized(el);
}

/** Each direct child fades in up when it enters the viewport (same motion as `animation-fade-in-up`). */
function initInnerFadeAnimation(el: HTMLElement, options: ScrollAnimationOptions): void {
	const targets = getInnerFadeTargets(el);
	if (!targets.length) {
		markInitialized(el);
		return;
	}

	const { from, to } = animationPresets["animation-inner-fade"]({ distance: options.distance });

	el.classList.remove("nextora-scroll-animation--pending");
	const gen = nextRevealGen(el);
	const revealImmediately = isBatchInInitialViewport(el);

	const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
	if (revealImmediately) {
		targets.forEach((target) => {
			target.classList.add("nextora-scroll-animation--pending");
			gsap.set(target, from);
		});
		const playInner = (): void => {
			gsap.to(targets, {
				...to,
				delay: options.delay,
				duration: options.duration,
				ease: options.ease,
				stagger: options.stagger ?? (isMegaMenu ? 0.04 : 0.08),
				onComplete: () => {
					if (getRevealGen(el) !== gen) return;
					targets.forEach((target) => {
						target.classList.remove("nextora-scroll-animation--pending");
						target.classList.add("nextora-scroll-animation--ready");
						gsap.set(target, { clearProps: "opacity,transform,translate,rotate,scale" });
					});
				},
			});
		};
		if (isMegaMenu) {
			playInner();
		} else {
			afterInitialLayout(playInner);
		}
	} else {
		targets.forEach((target) => {
			target.classList.add("nextora-scroll-animation--pending");
			nextRevealGen(target);
			createDeferredScrollTween(target, from, to, target, options, () => {
				if (getRevealGen(el) !== gen) return;
				target.classList.remove("nextora-scroll-animation--pending");
				target.classList.add("nextora-scroll-animation--ready");
				gsap.set(target, { clearProps: "opacity,transform,translate,rotate,scale" });
			});
		});
	}

	markInitialized(el);
}

/**
 * Wire one reveal animation (with optional child stagger) + optional parallax on the same node.
 */
export function initElementAnimations(el: HTMLElement): void {
	if (el.getAttribute(INIT_ATTR) === "1") {
		return;
	}

	const animationClass = resolveAnimationClass(el);
	const options = parseScrollAnimationOptions(el);
	const hasParallax = options.parallaxSpeed !== null;

	if (!animationClass && !hasParallax) {
		return;
	}

	el.setAttribute(INIT_ATTR, "1");

	if (prefersReducedMotion()) {
		if (animationClass === "animation-fade-list-grid") {
			getFadeListGridItems(el).forEach((item) => {
				gsap.set(item, { clearProps: "opacity,transform,translate,rotate,scale" });
				item.classList.remove("nextora-scroll-animation--pending");
			});
		} else if (animationClass === "animation-inner-fade") {
			getInnerFadeTargets(el).forEach((target) => {
				gsap.set(target, { clearProps: "opacity,transform,translate,rotate,scale" });
				target.classList.remove("nextora-scroll-animation--pending");
			});
		} else if (animationClass && isSpecialAnimationClass(animationClass)) {
			skipSpecialScrollAnimation(el, animationClass);
		}
		skipAnimation(el);
		return;
	}

	ensureGsapPlugins();

	if (animationClass && isSpecialAnimationClass(animationClass)) {
		initSpecialScrollAnimation(el, animationClass, markInitialized);
		return;
	}

	if (animationClass === "animation-fade-list-grid") {
		initFadeListGridAnimation(el, options);
	} else if (animationClass === "animation-inner-fade") {
		initInnerFadeAnimation(el, options);
		} else if (animationClass) {
			const factory = animationPresets[animationClass];
			if (!factory) {
				markInitialized(el);
			} else {
				const { from, to } = factory({ distance: options.distance });
				const revealImmediately = isBatchInInitialViewport(el);

			if (options.stagger !== null && el.children.length > 0) {
					const targets = Array.from(el.children) as HTMLElement[];
					const stagger = options.stagger;
				el.classList.remove("nextora-scroll-animation--pending");
				const gen = nextRevealGen(el);
				targets.forEach((child) => child.classList.add("nextora-scroll-animation--pending"));
				const onCompleteStagger = (): void => {
					if (getRevealGen(el) !== gen) return;
					targets.forEach((child) => {
						child.classList.remove("nextora-scroll-animation--pending");
						child.classList.add("nextora-scroll-animation--ready");
						gsap.set(child, { clearProps: "opacity,transform,translate,rotate,scale" });
					});
				};
				if (revealImmediately) {
					gsap.set(targets, from);
					const play = (): void => {
						gsap.to(targets, {
							...to,
							delay: options.delay,
							duration: options.duration,
							ease: options.ease,
							stagger,
							onComplete: onCompleteStagger,
						});
					};
					const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
					if (isMegaMenu) {
						play();
					} else {
						afterInitialLayout(play);
					}
				} else {
					createDeferredScrollTween(targets, from, to, el, options, onCompleteStagger, stagger);
				}
				} else {
					const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
					if (revealImmediately) {
						gsap.set(el, from);
						const playSingle = (): void => {
							const hasDelayOverride =
								el.hasAttribute("data-delay") ||
								Array.from(el.classList).some((cls) => /^(?:animation-)?delay-\d+/.test(cls));
							const initialDelay = hasDelayOverride
								? options.delay
								: (!isMegaMenu && el.tagName === "P" ? 0.35 : options.delay);
							gsap.to(el, {
								...to,
								delay: initialDelay,
								duration: options.duration,
								ease: options.ease,
								onComplete: () => gsap.set(el, { clearProps: "opacity,transform,translate,rotate,scale" }),
							});
						};
						if (isMegaMenu) {
							playSingle();
						} else {
							afterInitialLayout(playSingle);
						}
					} else {
						const gen = nextRevealGen(el);
						createDeferredScrollTween(el, from, to, el, options, () => {
							if (getRevealGen(el) !== gen) return;
							gsap.set(el, { clearProps: "opacity,transform,translate,rotate,scale" });
						});
					}
				}
		}
	}

	if (hasParallax && options.parallaxSpeed !== null) {
		const speed = options.parallaxSpeed;
		queueBatchedScrollTrigger(() => {
			gsap.to(el, {
				y: () => speed * 100,
				ease: "none",
				scrollTrigger: {
					trigger: el,
					start: "top bottom",
					end: "bottom top",
					scrub: true,
				},
			});
		});
	}

	markInitialized(el);
}

function getScrollerScrollTop(scroller: Element | Window): number {
	if (scroller === window || scroller === document.documentElement) {
		return window.scrollY;
	}

	return (scroller as Element).scrollTop;
}

function resolveMaxScroll(scroller: Element | Window): number {
	if (scroller === window || scroller === document.documentElement) {
		return ScrollTrigger.maxScroll(window);
	}

	if (scroller instanceof HTMLElement) {
		return ScrollTrigger.maxScroll(scroller);
	}

	return ScrollTrigger.maxScroll(window);
}

function isAtPageBottom(scroller: Element | Window): boolean {
	const maxScroll = resolveMaxScroll(scroller);
	const scrollTop = getScrollerScrollTop(scroller);
	return Math.abs(scrollTop - maxScroll) <= 2;
}

/** Detach scroll control and play the reveal tween with its configured duration/ease. */
function playBottomReveal(st: ScrollTrigger): void {
	if (bottomTriggerPlayed.has(st)) {
		return;
	}
	const tween = st.animation;
	if (tween) {
		if (st.progress > 0 || bottomRevealPlayed.has(tween)) {
			return;
		}
		bottomRevealPlayed.add(tween);
		bottomTriggerPlayed.add(st);
		st.kill(false);
		tween.play();
		return;
	}
	if (typeof st.vars?.onEnter === "function" && st.progress === 0) {
		bottomTriggerPlayed.add(st);
		const onEnter = st.vars.onEnter;
		st.kill(false);
		onEnter(st);
	}
}

/**
 * When the user has scrolled to the page bottom, play any reveal tweens that have
 * not fired yet (footer / last-section blocks where `top 85%` is unreachable).
 */
export function revealBottomAnchoredTriggers(): void {
	if (prefersReducedMotion()) {
		return;
	}

	if (pendingIoReveals.size > 0 && isAtPageBottom(window)) {
		forcePlayAllIoReveals();
	}

	ScrollTrigger.getAll().forEach((st) => {
		if (st.vars?.id !== SCROLL_REVEAL_TRIGGER_ID) {
			return;
		}
		if (bottomTriggerPlayed.has(st) || st.progress > 0) {
			return;
		}
		const tween = st.animation;
		if (tween && bottomRevealPlayed.has(tween)) {
			return;
		}

		const scroller = st.scroller ?? window;
		if (!isAtPageBottom(scroller)) {
			return;
		}

		playBottomReveal(st);
	});
}
