/**
 * Sticky `nextora/header` inside `header.wp-block-template-part`.
 *
 * Pin geometry from the header shell; scroll-up show/hide runs on the block root
 * while pinned (`position: fixed`) so `transform` does not break pre-pin sticky.
 *
 * @package Nextora
 */

declare global {
	interface Window {
		nextoraHeaderSticky?: { hideAfter?: number };
	}
}

const STICKY_SEL =
	".nextora-header-block--sticky-always, .nextora-header-block--sticky-scroll-up";
const SCROLL_UP_SEL = ".nextora-header-block--sticky-scroll-up";
const HEADER_SHELL_SEL = "header.wp-block-template-part, .wp-block-template-part";
const PINNED_CLASS = "nextora-header-block--is-pinned";
const HIDDEN_CLASS = "nextora-header-block--scroll-hidden";
const SPACER_CLASS = "nextora-header-block__sticky-spacer";

const VAR_TOP = "--nextora-header-sticky-top";
const VAR_LEFT = "--nextora-header-sticky-left";
const VAR_WIDTH = "--nextora-header-sticky-width";
const VAR_TRANSLATE_Y = "--nextora-header-sticky-translate-y";

/** Minimum accumulated downward scroll before hiding the header (px). */
const HIDE_DELTA_THRESHOLD = 15;
/** Minimum accumulated upward scroll before revealing the header (px). */
const SHOW_DELTA_THRESHOLD = 15;
const DEFAULT_HIDE_AFTER = 72;

type StickyEntry = {
	el: HTMLElement;
	shell: HTMLElement;
	spacer: HTMLElement | null;
	/** Document scrollY when the block should pin. */
	pinScrollY: number;
	/** Additional scroll distance for headers that first scroll away in their normal position (px). */
	pinOffset: number;
	/** Cached CSS custom property values to avoid redundant style invalidation on scroll. */
	lastTop: string;
	lastLeft: string;
	lastWidth: string;
};

function getHeaderShell(block: HTMLElement): HTMLElement {
	return (
		block.closest<HTMLElement>(HEADER_SHELL_SEL) ??
		block.closest<HTMLElement>("header") ??
		block.parentElement ??
		block
	);
}

/** Viewport Y (px) where the block should stick — below admin bar when visible. */
function measurePinTop(): number {
	const bar = document.getElementById("wpadminbar");
	if (!bar || !document.body.classList.contains("admin-bar")) {
		return 0;
	}
	const rect = bar.getBoundingClientRect();
	if (rect.height <= 0 || rect.bottom <= 0) {
		return 0;
	}
	return Math.round(rect.bottom);
}

/**
 * Document scrollY when the block top reaches the pin line.
 */
function measurePinScrollY(element: HTMLElement, pinTop: number): number {
	const top = element.getBoundingClientRect().top;
	return Math.max(0, Math.round(window.scrollY + top - pinTop));
}

function refreshPinScrollY(entry: StickyEntry, pinTop: number): void {
	if (entry.el.classList.contains(PINNED_CLASS)) {
		if (entry.spacer) {
			entry.pinScrollY = measurePinScrollY(entry.spacer, pinTop);
		}
		return;
	}
	entry.pinScrollY = measurePinScrollY(entry.el, pinTop);
}

function shouldPin(entry: StickyEntry, y: number): boolean {
	if (entry.pinOffset > 0) {
		if (entry.el.classList.contains(PINNED_CLASS)) {
			return y > entry.pinScrollY;
		}
		return y >= entry.pinScrollY + entry.pinOffset;
	}
	return y >= entry.pinScrollY - 1;
}

function updateGeometry(
	entry: StickyEntry,
	pinTop: number,
	refreshBox: boolean,
): void {
	const { el, shell } = entry;
	const topVal = `${pinTop}px`;
	if (entry.lastTop !== topVal) {
		entry.lastTop = topVal;
		el.style.setProperty(VAR_TOP, topVal);
	}
	if (!refreshBox) {
		return;
	}
	const box = shell.getBoundingClientRect();
	if (box.width > 0) {
		const leftVal = `${Math.round(box.left)}px`;
		const widthVal = `${Math.round(box.width)}px`;
		if (entry.lastLeft !== leftVal) {
			entry.lastLeft = leftVal;
			el.style.setProperty(VAR_LEFT, leftVal);
		}
		if (entry.lastWidth !== widthVal) {
			entry.lastWidth = widthVal;
			el.style.setProperty(VAR_WIDTH, widthVal);
		}
	}
}

function setPinned(
	entry: StickyEntry,
	pinned: boolean,
	hiddenState: Map<StickyEntry, boolean>,
): void {
	const { el } = entry;
	const wasPinned = el.classList.contains(PINNED_CLASS);
	if (wasPinned === pinned) {
		return;
	}

	el.classList.toggle(PINNED_CLASS, pinned);

	if (pinned) {
		if (entry.pinOffset > 0) {
			hiddenState.set(entry, true);
			setHidden(entry, true);
		}
		let spacer = entry.spacer;
		if (!spacer) {
			spacer = document.createElement("div");
			spacer.className = SPACER_CLASS;
			spacer.setAttribute("aria-hidden", "true");
			el.insertAdjacentElement("beforebegin", spacer);
			entry.spacer = spacer;
		}
		spacer.style.height = `${el.offsetHeight}px`;
		return;
	}

	hiddenState.delete(entry);
	el.classList.remove(HIDDEN_CLASS);
	el.style.setProperty(VAR_TRANSLATE_Y, "0px");

	if (entry.spacer) {
		entry.spacer.remove();
		entry.spacer = null;
	}
}

/** Scroll-up show/hide on the block root (`.nextora-header-block`). */
function setHidden(entry: StickyEntry, hidden: boolean): void {
	const { el } = entry;
	if (el.classList.contains(HIDDEN_CLASS) === hidden) {
		return;
	}
	el.classList.toggle(HIDDEN_CLASS, hidden);
}

function collectEntries(): StickyEntry[] {
	return Array.from(document.querySelectorAll<HTMLElement>(STICKY_SEL)).map(
		(el) => ({
			el,
			shell: getHeaderShell(el),
			spacer: null,
			pinScrollY: 0,
			pinOffset: 0,
			lastTop: "",
			lastLeft: "",
			lastWidth: "",
		}),
	);
}

export function initHeaderSticky(): void {
	const entries = collectEntries();
	if (!entries.length) {
		return;
	}

	const scrollUpEntries = entries.filter((entry) =>
		entry.el.matches(SCROLL_UP_SEL),
	);

	const raw = window.nextoraHeaderSticky?.hideAfter;
	const hideAfter =
		typeof raw === "number" && Number.isFinite(raw) && raw >= 0
			? raw
			: DEFAULT_HIDE_AFTER;

	const hiddenState = new Map<StickyEntry, boolean>();
	const measureMaxScrollY = (): number =>
		Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
	let lastY = Math.max(0, window.scrollY);
	let lastMaxY = measureMaxScrollY();
	let accumulatedDelta = 0;
	let ticking = false;
	let cachedPinTop = measurePinTop();
	let hasAdminBar = document.body.classList.contains("admin-bar");

	const syncLayout = (): void => {
		hasAdminBar = document.body.classList.contains("admin-bar");
		cachedPinTop = measurePinTop();
		lastMaxY = measureMaxScrollY();
		const pinTop = cachedPinTop;
		for (const entry of entries) {
			if (entry.el.matches(SCROLL_UP_SEL)) {
				const offset = getComputedStyle(entry.el).getPropertyValue(
					"--nextora-header-sticky-pin-offset",
				);
				entry.pinOffset = Math.max(0, Number.parseFloat(offset) || 0);
			}
			refreshPinScrollY(entry, pinTop);
			const pinned = shouldPin(entry, window.scrollY);
			// Crucial: ALWAYS refreshBox = true on resize/sync so width/left never freeze!
			updateGeometry(entry, pinTop, true);
			setPinned(entry, pinned, hiddenState);
			if (pinned && entry.spacer) {
				entry.spacer.style.height = `${entry.el.offsetHeight}px`;
			}
			if (hiddenState.get(entry)) {
				setHidden(entry, true);
			}
		}
	};

	const applyScroll = (): void => {
		ticking = false;
		const y = Math.max(0, window.scrollY);
		const maxY = measureMaxScrollY();
		const delta = y - lastY;
		const maxYDelta = maxY - lastMaxY;
		lastY = y;
		lastMaxY = maxY;

		// Ignore downward-to-upward clamps caused purely by shrinking document height near the bottom (e.g. closing an FAQ panel).
		const isBottomShrinkClamp =
			delta < 0 &&
			maxYDelta < 0 &&
			y >= maxY - 2 &&
			Math.abs(delta) <= Math.abs(maxYDelta) + 2;

		// WordPress #wpadminbar only scrolls with the page on narrow viewports (<= 600px).
		const pinTop =
			hasAdminBar && window.innerWidth <= 600 ? measurePinTop() : cachedPinTop;

		for (const entry of entries) {
			const wasPinned = entry.el.classList.contains(PINNED_CLASS);
			const pinned = shouldPin(entry, y);
			const stateChanged = pinned !== wasPinned;
			if (stateChanged) {
				refreshPinScrollY(entry, pinTop);
			}
			updateGeometry(entry, pinTop, stateChanged);
			setPinned(entry, pinned, hiddenState);
		}

		for (const entry of scrollUpEntries) {
			if (!entry.el.classList.contains(PINNED_CLASS)) {
				accumulatedDelta = 0;
				setHidden(entry, false);
				continue;
			}

			const hideThreshold = entry.pinScrollY + hideAfter;

			// Elastic overscroll or near the top: always keep visible.
			if (entry.pinOffset === 0 && y < hideThreshold) {
				accumulatedDelta = 0;
				hiddenState.set(entry, false);
				setHidden(entry, false);
				continue;
			}

			if (isBottomShrinkClamp) {
				accumulatedDelta = 0;
				continue;
			}

			// Accumulate delta for intentional scroll direction detection (no micro-jitter).
			if (delta > 0) {
				accumulatedDelta = accumulatedDelta < 0 ? delta : accumulatedDelta + delta;
				if (accumulatedDelta >= HIDE_DELTA_THRESHOLD) {
					hiddenState.set(entry, true);
					setHidden(entry, true);
				}
			} else if (delta < 0) {
				accumulatedDelta = accumulatedDelta > 0 ? delta : accumulatedDelta + delta;
				if (accumulatedDelta <= -SHOW_DELTA_THRESHOLD) {
					hiddenState.set(entry, false);
					setHidden(entry, false);
				}
			}
		}
	};

	const onScroll = (): void => {
		if (ticking) {
			return;
		}
		ticking = true;
		requestAnimationFrame(applyScroll);
	};

	for (const entry of scrollUpEntries) {
		setHidden(entry, false);
	}

	syncLayout();
	applyScroll();

	window.addEventListener("load", syncLayout, { once: true });
	window.addEventListener("scroll", onScroll, { passive: true });
	window.addEventListener(
		"resize",
		() => {
			lastY = Math.max(0, window.scrollY);
			accumulatedDelta = 0;
			syncLayout();
		},
		{ passive: true },
	);

	if (typeof ResizeObserver !== "undefined") {
		let roRaf: number | null = null;
		const ro = new ResizeObserver(() => {
			if (roRaf !== null) {
				return;
			}
			roRaf = window.requestAnimationFrame(() => {
				roRaf = null;
				syncLayout();
			});
		});
		for (const entry of entries) {
			ro.observe(entry.shell);
		}
		const adminBar = document.getElementById("wpadminbar");
		if (adminBar) {
			ro.observe(adminBar);
		}
	}
}
