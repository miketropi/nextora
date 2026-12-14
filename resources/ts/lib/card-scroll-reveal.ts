import {
	SEQUENTIAL_REVEAL_CSS_EASE,
	SEQUENTIAL_REVEAL_DISTANCE,
	SEQUENTIAL_REVEAL_DURATION_MS,
	SEQUENTIAL_REVEAL_STAGGER_MS,
} from './sequential-reveal';

const CARD_PENDING = 'data-nextora-card-scroll-pending';

export function initCardScrollReveal(): void {
	const classes = document.documentElement.classList;
	const booting = 'nextora-card-scroll-booting';
	// The fallback may already have shown the cards if the bundle arrived late.
	if (!classes.contains(booting)) return;
	classes.remove(booting);

	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
	if (reducedMotion.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) {
		return;
	}

	const viewportInset = Math.round(window.innerHeight * 0.16);
	document.querySelectorAll<HTMLElement>('[data-nextora-card-scroll]').forEach((root) => {
		const slider = root.querySelector('.nextora-box-image__swiper');
		const cardSelector = slider
			? '.swiper-wrapper > .swiper-slide > .beplus-card'
			: '.nextora-event-awakenur__grid > .nextora-event-awakenur__card, :scope > [data-nextora-scroll-card]';
		const cards = Array.from(root.querySelectorAll<HTMLElement>(cardSelector));
		if (!cards.length) return;

		const sequential = root.dataset.nextoraCardScroll === 'sequential';
		const distance = sequential ? SEQUENTIAL_REVEAL_DISTANCE : 14;
		const duration = sequential ? SEQUENTIAL_REVEAL_DURATION_MS : 380;
		const easing = sequential ? SEQUENTIAL_REVEAL_CSS_EASE : 'cubic-bezier(0.22, 1, 0.36, 1)';

		const reveal = (visible: HTMLElement[]): void => {
			for (const [index, card] of visible.entries()) {
				card.removeAttribute(CARD_PENDING);
				if (reducedMotion.matches || card.matches(':focus-within')) continue;

				const animation = card.animate(
					[{ opacity: 0, translate: `0 ${distance}px` }, { opacity: 1, translate: 'none' }],
					{
						duration,
						delay: sequential ? SEQUENTIAL_REVEAL_STAGGER_MS * index : 0,
						easing,
						fill: 'backwards',
					},
				);
				const showOnFocus = () => animation.cancel();
				card.addEventListener('focusin', showOnFocus, { once: true });
				const cleanup = () => card.removeEventListener('focusin', showOnFocus);
				void animation.finished.then(cleanup, cleanup);
			}
		};

		const observer = new IntersectionObserver((entries) => {
			const entering = new Set(entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target));
			if (slider) {
				if (!entering.has(slider)) return;

				observer.disconnect();
				// Only animate slides in the carousel's visible area on first entry.
				const viewport = slider.getBoundingClientRect();
				const visible = cards.filter((card) => {
					const rect = card.getBoundingClientRect();
					return rect.right > viewport.left && rect.left < viewport.right && rect.width > 0;
				});
				cards.forEach((card) => card.removeAttribute(CARD_PENDING));
				reveal(visible);
				return;
			}

			const visible = cards.filter((card) => entering.has(card));
			visible.forEach((card) => observer.unobserve(card));
			reveal(visible);
		}, { rootMargin: `0px 0px -${viewportInset}px 0px`, threshold: 0.05 });

		cards.forEach((card) => card.setAttribute(CARD_PENDING, ''));
		if (slider) {
			observer.observe(slider);
		} else {
			cards.forEach((card) => observer.observe(card));
		}
	});
}
