import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {
	DEFAULT_SCROLL_START,
	SCROLL_REVEAL_ONCE,
	SCROLL_REVEAL_TRIGGER_ID,
} from "./constants";
import { parseScrollAnimationOptions } from "./parse-options";
import { revertElementTextSplit, splitElementText } from "./split-text";
import { initTextTypewriter, skipTypewriterText } from "./typewriter-text";
import { afterInitialLayout } from "./initial-layout";
import { isBatchInInitialViewport, observeOneShotReveal } from "./helpers";
import type { ScrollAnimationOptions } from "./types";

type MarkInitialized = (el: HTMLElement) => void;

function withSpecialDefaults(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	defaults: Partial<ScrollAnimationOptions>,
): ScrollAnimationOptions {
	const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
	const hasDelayOverride =
		el.hasAttribute("data-delay") ||
		Array.from(el.classList).some((cls) => /^(?:animation-)?delay-\d+/.test(cls));

	const defaultDuration = isMegaMenu ? 0.38 : (defaults.duration ?? options.duration);
	const defaultDistance = isMegaMenu ? 14 : (defaults.distance ?? options.distance);
	const defaultStagger = isMegaMenu ? 0.02 : (defaults.stagger ?? options.stagger);
	const defaultDelay = isMegaMenu ? 0 : (defaults.delay ?? options.delay);
	const defaultEase = isMegaMenu ? "power2.out" : (defaults.ease ?? options.ease);

	return {
		delay: hasDelayOverride ? options.delay : defaultDelay,
		duration: el.hasAttribute("data-duration") ? options.duration : defaultDuration,
		ease: el.hasAttribute("data-ease") ? options.ease : defaultEase,
		stagger: el.hasAttribute("data-stagger") ? options.stagger : defaultStagger,
		distance: el.hasAttribute("data-distance") ? options.distance : defaultDistance,
		parallaxSpeed: options.parallaxSpeed,
	};
}


function buildRevealScrollTrigger(
	trigger: HTMLElement,
	start: string,
	once = SCROLL_REVEAL_ONCE,
): ScrollTrigger.Vars {
	return {
		trigger,
		start,
		once,
		id: SCROLL_REVEAL_TRIGGER_ID,
	};
}

function getImageTargets(el: HTMLElement): HTMLImageElement[] {
	if (el instanceof HTMLImageElement) {
		return [el];
	}

	return Array.from(el.querySelectorAll<HTMLImageElement>("img"));
}

/** `animation-image-clip-reveal` — horizontal clip-path wipe on nested `img`. */
export function initImageClipReveal(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	markInitialized: MarkInitialized,
): void {
	const resolved = withSpecialDefaults(el, options, {
		duration: 1.5,
		ease: "power2.out",
	});
	const images = getImageTargets(el);
	if (!images.length) {
		markInitialized(el);
		return;
	}

	el.classList.remove("nextora-scroll-animation--pending");

	images.forEach((img) => {
		img.classList.add("nextora-scroll-animation--pending");
		gsap.set(img, { clipPath: "inset(0 100% 0 0)" });
		const revealImmediately = isBatchInInitialViewport(img);

		const play = (): void => {
			gsap.to(img, {
				clipPath: "inset(0 0% 0 0)",
				autoAlpha: 1,
				duration: resolved.duration,
				delay: resolved.delay,
				ease: resolved.ease,
				onComplete: () => {
					img.classList.remove("nextora-scroll-animation--pending");
					img.classList.add("nextora-scroll-animation--ready");
					gsap.set(img, { clearProps: "clipPath,opacity,visibility" });
				},
			});
		};

		const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
		if (revealImmediately) {
			if (isMegaMenu) {
				play();
			} else {
				afterInitialLayout(play);
			}
		} else {
			const tween = gsap.to(img, {
				clipPath: "inset(0 0% 0 0)",
				autoAlpha: 1,
				duration: resolved.duration,
				delay: resolved.delay,
				ease: resolved.ease,
				paused: true,
				onComplete: () => {
					img.classList.remove("nextora-scroll-animation--pending");
					img.classList.add("nextora-scroll-animation--ready");
					gsap.set(img, { clearProps: "clipPath,opacity,visibility" });
				},
			});
			observeOneShotReveal(img, "top 90%", () => {
				tween.play();
			});
		}
	});

	markInitialized(el);
}

/** `animation-image-border-reveal` — chasing-light conic-gradient border around nested `img`. */
export function initImageBorderReveal(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	markInitialized: MarkInitialized,
): void {
	const resolved = withSpecialDefaults(el, options, {
		duration: 1.5,
		ease: "power2.out",
	});
	const images = getImageTargets(el);
	if (!images.length) {
		markInitialized(el);
		return;
	}

	el.classList.remove("nextora-scroll-animation--pending");

	if (getComputedStyle(el).position === "static") {
		el.style.position = "relative";
	}

	images.forEach((img) => {
		const br = getComputedStyle(img).borderRadius;
		if (br && br !== "0px" && br !== "0px 0px 0px 0px") {
			el.style.borderRadius = br;
		}

		img.classList.add("nextora-scroll-animation--pending");
		const revealImmediately = isBatchInInitialViewport(img);

		const play = (): void => {
			gsap.fromTo(el,
				{ "--nextora-border-opacity": 0 },
				{
					"--nextora-border-opacity": 1,
					duration: resolved.duration,
					delay: resolved.delay,
					ease: resolved.ease,
				},
			);
			gsap.fromTo(img, { autoAlpha: 0 }, {
				autoAlpha: 1,
				duration: resolved.duration,
				delay: resolved.delay,
				ease: resolved.ease,
				onComplete: () => {
					img.classList.remove("nextora-scroll-animation--pending");
					img.classList.add("nextora-scroll-animation--ready");
					gsap.set(img, { clearProps: "opacity,visibility" });
				},
			});
		};

		const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));
		if (revealImmediately) {
			if (isMegaMenu) {
				play();
			} else {
				afterInitialLayout(play);
			}
		} else {
			const st = buildRevealScrollTrigger(img, "top 90%");

			gsap.fromTo(el,
				{ "--nextora-border-opacity": 0 },
				{
					"--nextora-border-opacity": 1,
					duration: resolved.duration,
					delay: resolved.delay,
					ease: resolved.ease,
					scrollTrigger: st,
				},
			);

			gsap.fromTo(img, { autoAlpha: 0 }, {
				autoAlpha: 1,
				duration: resolved.duration,
				delay: resolved.delay,
				ease: resolved.ease,
				scrollTrigger: st,
				onComplete: () => {
					img.classList.remove("nextora-scroll-animation--pending");
					img.classList.add("nextora-scroll-animation--ready");
					gsap.set(img, { clearProps: "opacity,visibility" });
				},
			});
		}
	});

	markInitialized(el);
}

function initTextWordReveal(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	markInitialized: MarkInitialized,
): void {
	const revealImmediately = isBatchInInitialViewport(el);
	const resolved = withSpecialDefaults(el, options, {
		duration: 1,
		delay: revealImmediately ? 0.2 : 0.5,
		stagger: 0.05,
		distance: 20,
	});
	const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));

	const splitAndPlay = (delay: number): void => {
		revertElementTextSplit(el);
		const split = splitElementText(el, "words");
		if (!split.words.length) {
			el.classList.remove("nextora-scroll-animation--pending");
			el.classList.add("nextora-scroll-animation--ready");
			return;
		}

		el.classList.remove("nextora-scroll-animation--pending");
		gsap.from(split.words, {
			duration: resolved.duration,
			delay,
			x: resolved.distance,
			autoAlpha: 0,
			stagger: resolved.stagger ?? 0.05,
			ease: resolved.ease,
			onComplete: () => {
				el.classList.add("nextora-scroll-animation--ready");
				split.words.forEach((word) => {
					gsap.set(word, { clearProps: "opacity,transform,translate,visibility" });
				});
			},
		});
	};

	if (revealImmediately) {
		const initialDelay = el.hasAttribute("data-delay")
			? resolved.delay
			: (isMegaMenu ? resolved.delay : 0.2);
		if (isMegaMenu) {
			splitAndPlay(initialDelay);
		} else {
			afterInitialLayout(() => splitAndPlay(initialDelay));
		}
		markInitialized(el);
		return;
	}

	// Defer splitting below-the-fold text until intersection (avoids hundreds of boot DOM nodes & style recalcs).
	el.setAttribute("data-nextora-scroll-animation-init", "1");
	el.classList.add("nextora-scroll-animation--pending");
	observeOneShotReveal(el, DEFAULT_SCROLL_START, () => {
		splitAndPlay(resolved.delay);
	});
}

function initTextCharReveal(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	markInitialized: MarkInitialized,
): void {
	const revealImmediately = isBatchInInitialViewport(el);
	const resolved = withSpecialDefaults(el, options, {
		duration: 1,
		delay: 0.1,
		stagger: 0.03,
		distance: 20,
		ease: "power2.out",
	});
	const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));

	const splitAndPlay = (delay: number): void => {
		revertElementTextSplit(el);
		const split = splitElementText(el, "chars");
		if (!split.chars.length) {
			el.classList.remove("nextora-scroll-animation--pending");
			el.classList.add("nextora-scroll-animation--ready");
			return;
		}

		el.classList.remove("nextora-scroll-animation--pending");
		gsap.from(split.chars, {
			duration: resolved.duration,
			delay,
			x: resolved.distance,
			autoAlpha: 0,
			stagger: resolved.stagger ?? 0.03,
			ease: resolved.ease,
			onComplete: () => {
				el.classList.add("nextora-scroll-animation--ready");
				split.chars.forEach((char) => {
					gsap.set(char, { clearProps: "opacity,transform,translate,visibility" });
				});
			},
		});
	};

	if (revealImmediately) {
		const initialDelay = el.hasAttribute("data-delay")
			? resolved.delay
			: (isMegaMenu ? resolved.delay : 0.15);
		if (isMegaMenu) {
			splitAndPlay(initialDelay);
		} else {
			afterInitialLayout(() => splitAndPlay(initialDelay));
		}
		markInitialized(el);
		return;
	}

	// Defer splitting below-the-fold text until intersection.
	el.setAttribute("data-nextora-scroll-animation-init", "1");
	el.classList.add("nextora-scroll-animation--pending");
	observeOneShotReveal(el, DEFAULT_SCROLL_START, () => {
		splitAndPlay(resolved.delay);
	});
}

const activeWordRiseAnimations = new WeakMap<HTMLElement, Animation[]>();

const WORD_RISE_DEFAULT_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

const GSAP_TO_CSS_EASING: Record<string, string> = {
	"none": "linear",
	"linear": "linear",
	"power1.out": "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
	"power2.out": "cubic-bezier(0.165, 0.84, 0.44, 1)",
	"power3.out": "cubic-bezier(0.215, 0.61, 0.355, 1)",
	"power4.out": "cubic-bezier(0.16, 1, 0.3, 1)",
	"expo.out": "cubic-bezier(0.16, 1, 0.3, 1)",
	"back.out": "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

function resolveWaapiEasing(ease: string): string {
	const trimmed = ease.trim();
	if (!trimmed) {
		return WORD_RISE_DEFAULT_EASING;
	}
	const lower = trimmed.toLowerCase();
	if (
		lower === "ease" ||
		lower === "ease-in" ||
		lower === "ease-out" ||
		lower === "ease-in-out" ||
		lower === "linear" ||
		lower.startsWith("cubic-bezier(")
	) {
		return trimmed;
	}
	if (lower.startsWith("back.out")) {
		return GSAP_TO_CSS_EASING["back.out"];
	}
	return GSAP_TO_CSS_EASING[lower] ?? WORD_RISE_DEFAULT_EASING;
}

function cancelActiveWordRise(el: HTMLElement): void {
	const active = activeWordRiseAnimations.get(el);
	if (!active) {
		return;
	}
	activeWordRiseAnimations.delete(el);
	active.forEach((anim) => anim.cancel());
}

/**
 * `animation-text-reveal-chars-rise` — lightweight GPU word-rise (Option 1A).
 * Keeps the legacy class name for full content/data compatibility while splitting
 * by words (~85% fewer spans) and animating translateY + opacity on the compositor via WAAPI.
 */
function initTextCharRiseReveal(
	el: HTMLElement,
	options: ScrollAnimationOptions,
): void {
	const resolved = withSpecialDefaults(el, options, {
		duration: 0.62,
		stagger: 0.045,
		distance: 22,
		ease: WORD_RISE_DEFAULT_EASING,
	});
	const revealImmediately = isBatchInInitialViewport(el);
	const isMegaMenu = Boolean(el.closest(".has-mega-menu, .beplus-vmn-mega-panel"));

	const splitAndPlay = (delay: number): void => {
		if (!el.isConnected) {
			return;
		}
		cancelActiveWordRise(el);
		revertElementTextSplit(el);
		const split = splitElementText(el, "words");
		if (!split.words.length) {
			el.classList.remove("nextora-scroll-animation--pending");
			el.classList.add("nextora-scroll-animation--ready");
			return;
		}

		if (typeof split.words[0].animate !== "function") {
			el.classList.remove("nextora-scroll-animation--pending");
			el.classList.add("nextora-scroll-animation--ready");
			return;
		}

		const durationMs = Math.max(0, resolved.duration * 1000);
		const staggerMs = Math.max(0, (resolved.stagger ?? 0.045) * 1000);
		const baseDelayMs = Math.max(0, delay * 1000);
		const distancePx = resolved.distance;
		const easing = resolveWaapiEasing(resolved.ease);

		const animations = split.words.map((word, index) =>
			word.animate(
				[
					{ opacity: 0, transform: `translate3d(0, ${distancePx}px, 0)` },
					{ opacity: 1, transform: "translate3d(0, 0, 0)" },
				],
				{
					duration: durationMs,
					delay: baseDelayMs + index * staggerMs,
					easing,
					fill: "both",
				},
			),
		);

		activeWordRiseAnimations.set(el, animations);
		el.classList.remove("nextora-scroll-animation--pending");

		const lastAnim = animations[animations.length - 1];
		lastAnim.finished
			.then(() => {
				if (activeWordRiseAnimations.get(el) !== animations) {
					return;
				}
				activeWordRiseAnimations.delete(el);
				animations.forEach((anim) => anim.cancel());
				el.classList.add("nextora-scroll-animation--ready");
			})
			.catch(() => {
				// Ignore cancellation when reset/replayed or skipped.
			});
	};

	el.setAttribute("data-nextora-scroll-animation-init", "1");

	if (revealImmediately) {
		const hasDelayOverride =
			el.hasAttribute("data-delay") ||
			Array.from(el.classList).some((cls) => /^(?:animation-)?delay-\d+/.test(cls));
		const initialDelay = hasDelayOverride
			? resolved.delay
			: (isMegaMenu ? resolved.delay : 0.12);

		if (isMegaMenu) {
			splitAndPlay(initialDelay);
		} else {
			el.classList.add("nextora-scroll-animation--pending");
			afterInitialLayout(() => {
				splitAndPlay(initialDelay);
			});
		}
		return;
	}

	// Defer splitting below-the-fold headings until intersection (zero boot DOM churn).
	el.classList.add("nextora-scroll-animation--pending");
	observeOneShotReveal(el, "top 90%", () => {
		splitAndPlay(resolved.delay);
	});
}

function initTextCharScrubReveal(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	markInitialized: MarkInitialized,
): void {
	const resolved = withSpecialDefaults(el, options, {
		duration: 0.7,
		stagger: 0.2,
		ease: "power2.out",
	});
	revertElementTextSplit(el);
	const split = splitElementText(el, "chars");
	if (!split.chars.length) {
		markInitialized(el);
		return;
	}

	el.classList.remove("nextora-scroll-animation--pending");
	gsap.set(split.chars, { opacity: 0.3, x: -7 });

	gsap.to(split.chars, {
		x: 0,
		y: 0,
		opacity: 1,
		duration: resolved.duration,
		ease: resolved.ease,
		stagger: resolved.stagger ?? 0.2,
		scrollTrigger: {
			trigger: el,
			start: "top 92%",
			end: "top 60%",
			scrub: 1,
		},
		onComplete: () => {
			el.classList.add("nextora-scroll-animation--ready");
			split.chars.forEach((char) => {
				gsap.set(char, { clearProps: "opacity,transform,translate" });
			});
		},
	});

	markInitialized(el);
}

/** `animation-scroll-reveal` — scrubbed container rotation + word opacity + optional blur. */
function initScrollReveal(
	el: HTMLElement,
	markInitialized: MarkInitialized,
): void {
	const enableBlur = el.getAttribute("data-enable-blur") !== "false";
	const baseOpacity = parseFloat(el.getAttribute("data-base-opacity") ?? "0.1");
	const baseRotation = parseFloat(el.getAttribute("data-base-rotation") ?? "3");
	const blurStrength = parseFloat(el.getAttribute("data-blur-strength") ?? "4");
	const rotationEnd = el.getAttribute("data-rotation-end") ?? "bottom bottom";
	const wordAnimationEnd = el.getAttribute("data-word-animation-end") ?? "bottom 65%";

	revertElementTextSplit(el);
	const split = splitElementText(el, "words");
	if (!split.words.length) {
		markInitialized(el);
		return;
	}

	el.classList.remove("nextora-scroll-animation--pending");

	gsap.fromTo(el,
		{ transformOrigin: "0% 50%", rotate: baseRotation },
		{
			ease: "none",
			rotate: 0,
			scrollTrigger: {
				trigger: el,
				start: "top bottom",
				end: rotationEnd,
				scrub: true,
			},
			onComplete: () => {
				gsap.set(el, { clearProps: "transformOrigin,rotate" });
			},
		},
	);

	gsap.fromTo(split.words,
		{ opacity: baseOpacity, willChange: "opacity" },
		{
			ease: "none",
			opacity: 1,
			stagger: 0.2,
			scrollTrigger: {
				trigger: el,
				start: "top bottom-=30%",
				end: wordAnimationEnd,
				scrub: true,
			},
			onComplete: () => {
				el.classList.add("nextora-scroll-animation--ready");
				split.words.forEach((word) => {
					gsap.set(word, { clearProps: "opacity,willChange" });
				});
			},
		},
	);

	if (enableBlur) {
		gsap.fromTo(split.words,
			{ filter: `blur(${blurStrength}px)` },
			{
				ease: "none",
				filter: "blur(0px)",
				stagger: 0.2,
				scrollTrigger: {
					trigger: el,
					start: "top bottom-=30%",
					end: wordAnimationEnd,
					scrub: true,
				},
				onComplete: () => {
					split.words.forEach((word) => {
						gsap.set(word, { clearProps: "filter" });
					});
				},
			},
		);
	}

	markInitialized(el);
}

function getSvgStrokeTargets(el: HTMLElement): SVGElement[] {
	const svgs =
		el instanceof SVGElement && el.tagName.toLowerCase() === "svg"
			? [el]
			: Array.from(el.querySelectorAll<SVGElement>("svg"));

	const targets: SVGElement[] = [];
	svgs.forEach((svg) => {
		svg.style.overflow = "visible";
		const nodes = Array.from(
			svg.querySelectorAll<SVGElement>(
				"path, line, polyline, polygon, circle, ellipse, rect",
			),
		);
		if (nodes.length > 0) {
			targets.push(...nodes);
		}
	});

	return targets;
}

function resolveSvgDrawTiming(
	el: HTMLElement,
	options: ScrollAnimationOptions,
): { duration: number; stagger: number; delay: number; ease: string } {
	const speedProfiles: Record<string, { duration: number; stagger: number }> = {
		fast: { duration: 0.7, stagger: 0.12 },
		normal: { duration: 1.4, stagger: 0.22 },
		slow: { duration: 2.2, stagger: 0.35 },
		slower: { duration: 3.2, stagger: 0.5 },
	};

	let profile = speedProfiles.normal;
	const speedAttr = el.getAttribute("data-speed")?.toLowerCase();

	if (
		el.classList.contains("animation-speed-fast") ||
		el.classList.contains("animation-svg-draw--fast") ||
		speedAttr === "fast"
	) {
		profile = speedProfiles.fast;
	} else if (
		el.classList.contains("animation-speed-slower") ||
		el.classList.contains("animation-svg-draw--slower") ||
		speedAttr === "slower"
	) {
		profile = speedProfiles.slower;
	} else if (
		el.classList.contains("animation-speed-slow") ||
		el.classList.contains("animation-svg-draw--slow") ||
		speedAttr === "slow"
	) {
		profile = speedProfiles.slow;
	}

	return {
		duration: el.hasAttribute("data-duration") ? options.duration : profile.duration,
		stagger: el.hasAttribute("data-stagger") ? (options.stagger ?? profile.stagger) : profile.stagger,
		delay: options.delay,
		ease: el.hasAttribute("data-ease") ? options.ease : "power2.out",
	};
}

function classifySvgShape(node: SVGElement): "stroke" | "fill" | "both" {
	const strokeAttr = node.getAttribute("stroke");
	const fillAttr = node.getAttribute("fill");
	const computed = typeof window !== "undefined" ? window.getComputedStyle(node) : null;

	const strokeVal = strokeAttr ?? computed?.stroke ?? "";
	const fillVal = fillAttr ?? computed?.fill ?? "";

	const hasStroke =
		strokeVal !== "" &&
		strokeVal !== "none" &&
		strokeVal !== "transparent" &&
		strokeVal !== "rgba(0, 0, 0, 0)";
	const hasFill =
		fillVal !== "" &&
		fillVal !== "none" &&
		fillVal !== "transparent" &&
		fillVal !== "rgba(0, 0, 0, 0)";

	if (hasStroke && hasFill) return "both";
	if (hasFill && !hasStroke) return "fill";
	return "stroke";
}

/** `animation-svg-draw` — SVG stroke drawing and filled shape reveal animation with configurable speed levels. */
export function initSvgDrawAnimation(
	el: HTMLElement,
	options: ScrollAnimationOptions,
	markInitialized: MarkInitialized,
): void {
	const timing = resolveSvgDrawTiming(el, options);

	const targets = getSvgStrokeTargets(el);
	if (!targets.length) {
		markInitialized(el);
		return;
	}

	el.classList.remove("nextora-scroll-animation--pending");

	const shapeTargets = targets.map((node) => {
		const type = classifySvgShape(node);
		if (type === "stroke" || type === "both") {
			node.setAttribute("pathLength", "1");
			node.style.strokeDasharray = "1.05 3";
			node.style.strokeDashoffset = "1.3";
			if (type === "both") {
				gsap.set(node, { fillOpacity: 0 });
			}
		} else if (type === "fill") {
			node.style.transformBox = "fill-box";
			node.style.transformOrigin = "50% 50%";
			gsap.set(node, { scale: 0, opacity: 0 });
		}
		return { node, type };
	});

	const onComplete = (): void => {
		el.classList.add("nextora-scroll-animation--ready");
		shapeTargets.forEach(({ node, type }) => {
			if (type === "stroke" || type === "both") {
				node.style.strokeDashoffset = "0";
				if (type === "both") {
					gsap.set(node, { clearProps: "fillOpacity" });
				}
			} else if (type === "fill") {
				gsap.set(node, { clearProps: "scale,opacity,transformBox,transformOrigin" });
			}
		});
	};

	const revealImmediately = isBatchInInitialViewport(el);
	const stVars = revealImmediately ? undefined : buildRevealScrollTrigger(el, "top 85%");
	const tl = gsap.timeline({
		scrollTrigger: stVars,
		delay: timing.delay > 0 ? timing.delay : undefined,
		onComplete,
	});

	shapeTargets.forEach(({ node, type }, index) => {
		const pos = index * timing.stagger;
		if (type === "stroke") {
			tl.to(
				node,
				{
					strokeDashoffset: 0,
					duration: timing.duration,
					ease: timing.ease,
				},
				pos,
			);
		} else if (type === "fill") {
			tl.to(
				node,
				{
					scale: 1,
					opacity: 1,
					duration: Math.min(timing.duration, 0.8),
					ease: "back.out(1.7)",
				},
				pos,
			);
		} else if (type === "both") {
			tl.to(
				node,
				{
					strokeDashoffset: 0,
					fillOpacity: 1,
					duration: timing.duration,
					ease: timing.ease,
				},
				pos,
			);
		}
	});

	if (revealImmediately) {
		tl.pause();
		afterInitialLayout(() => {
			tl.play();
		});
	}

	markInitialized(el);
}

/** Route text/image special presets by utility class name. */
export function initSpecialScrollAnimation(
	el: HTMLElement,
	animationClass: string,
	markInitialized: MarkInitialized,
): boolean {
	const options = parseScrollAnimationOptions(el);

	switch (animationClass) {
		case "animation-image-clip-reveal":
			initImageClipReveal(el, options, markInitialized);
			return true;
		case "animation-image-border-reveal":
			initImageBorderReveal(el, options, markInitialized);
			return true;
		case "animation-text-reveal-words":
			initTextWordReveal(el, options, markInitialized);
			return true;
		case "animation-text-reveal-chars":
			initTextCharReveal(el, options, markInitialized);
			return true;
		case "animation-text-reveal-chars-rise":
			initTextCharRiseReveal(el, options);
			return true;
		case "animation-text-reveal-chars-scrub":
			initTextCharScrubReveal(el, options, markInitialized);
			return true;
		case "animation-text-typewriter":
			initTextTypewriter(el, markInitialized);
			return true;
		case "animation-scroll-reveal":
			initScrollReveal(el, markInitialized);
			return true;
		case "animation-svg-draw":
			initSvgDrawAnimation(el, options, markInitialized);
			return true;
		default:
			return false;
	}
}

/** Clear split markup and inline styles when reduced motion is enabled. */
export function skipSpecialScrollAnimation(el: HTMLElement, animationClass: string): void {
	if (animationClass.startsWith("animation-text-reveal-") || animationClass === "animation-scroll-reveal") {
		cancelActiveWordRise(el);
		revertElementTextSplit(el);
	}

	if (animationClass === "animation-text-typewriter") {
		skipTypewriterText(el);
	}

	if (animationClass === "animation-image-clip-reveal") {
		getImageTargets(el).forEach((img) => {
			img.classList.remove("nextora-scroll-animation--pending");
			gsap.set(img, { clearProps: "clipPath,opacity,visibility" });
		});
	}

	if (animationClass === "animation-image-border-reveal") {
		if (getComputedStyle(el).position === "static") {
			el.style.position = "relative";
		}
		getImageTargets(el).forEach((img) => {
			const br = getComputedStyle(img).borderRadius;
			if (br && br !== "0px" && br !== "0px 0px 0px 0px") {
				el.style.borderRadius = br;
			}
			img.classList.remove("nextora-scroll-animation--pending");
			gsap.set(img, { clearProps: "opacity,visibility" });
		});
		gsap.set(el, { "--nextora-border-opacity": 1 });
	}

	if (animationClass === "animation-svg-draw") {
		const targets = getSvgStrokeTargets(el);
		targets.forEach((node) => {
			node.style.strokeDashoffset = "0";
			node.style.strokeDasharray = "";
			gsap.set(node, { clearProps: "scale,opacity,fillOpacity,transformBox,transformOrigin" });
		});
	}
}
