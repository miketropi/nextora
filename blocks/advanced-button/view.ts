/**
 * Scroll reveal for `nextora/advanced-button` (front end).
 *
 * When Animate on scroll is off, opts out of parent theme class-driven animations too.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { afterInitialLayout, isInInitialRevealViewport } from '../../resources/ts/lib/scroll-animations/initial-layout';
import { resolveDelay } from '../../resources/ts/lib/scroll-animations/parse-options';

gsap.registerPlugin( ScrollTrigger );

const BLOCK_SELECTOR = '.wp-block-nextora-advanced-button.nextora-advanced-button';
const BLOCK_INIT_ATTR = 'data-nextora-advanced-button-scroll-init';
const GLOBAL_INIT_ATTR = 'data-nextora-scroll-animation-init';

function prefersReducedMotion(): boolean {
	return (
		typeof window !== 'undefined' &&
		window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches === true
	);
}

function optOutScrollAnimation( root: HTMLElement ): void {
	root.setAttribute( BLOCK_INIT_ATTR, '1' );
	root.setAttribute( GLOBAL_INIT_ATTR, '1' );
	root.classList.remove( 'nextora-scroll-animation--pending' );
	root.classList.remove( 'nextora-advanced-button--reveal-pending' );
	root.classList.add( 'nextora-scroll-animation--ready' );
	root.classList.add( 'nextora-advanced-button--reveal-ready' );
	gsap.killTweensOf( root );
	gsap.set( root, { clearProps: 'opacity,transform,translate,rotate,scale' } );
}

function playReveal( root: HTMLElement, useScrollTrigger: boolean ): void {
	const delay = resolveDelay( root );
	const vars: gsap.TweenVars = {
		opacity: 1,
		y: 0,
		duration: 0.95,
		ease: 'power3.out',
		onComplete: () => {
			root.classList.remove( 'nextora-advanced-button--reveal-pending' );
			root.classList.add( 'nextora-advanced-button--reveal-ready' );
		},
	};

	if ( delay > 0 ) {
		vars.delay = delay;
	}

	if (useScrollTrigger) {
		vars.scrollTrigger = {
			trigger: root,
			start: 'top 88%',
			once: true,
		};
	}

	gsap.fromTo( root, { opacity: 0, y: 28 }, vars );
}

function initReveal( root: HTMLElement ): void {
	if ( root.getAttribute( 'data-nextora-scroll-reveal' ) !== '1' ) {
		optOutScrollAnimation( root );
		return;
	}

	if ( root.getAttribute( BLOCK_INIT_ATTR ) === '1' ) {
		return;
	}

	if ( prefersReducedMotion() ) {
		optOutScrollAnimation( root );
		return;
	}

	root.setAttribute( BLOCK_INIT_ATTR, '1' );
	root.setAttribute( GLOBAL_INIT_ATTR, '1' );
	root.classList.add( 'nextora-advanced-button--reveal-pending' );

	if ( isInInitialRevealViewport( root ) ) {
		afterInitialLayout( () => playReveal( root, false ) );
		return;
	}

	playReveal( root, true );
}

function initAll(): void {
	const roots = Array.from( document.querySelectorAll< HTMLElement >( BLOCK_SELECTOR ) );
	if ( ! roots.length ) {
		return;
	}

	const reduced = prefersReducedMotion();
	const toReveal: Array< { root: HTMLElement; immediate: boolean } > = [];

	// Phase 1 (reads): check viewport intersection before any DOM writes.
	for ( const root of roots ) {
		if ( root.getAttribute( 'data-nextora-scroll-reveal' ) !== '1' || reduced ) {
			continue;
		}
		if ( root.getAttribute( BLOCK_INIT_ATTR ) === '1' ) {
			continue;
		}
		toReveal.push( { root, immediate: isInInitialRevealViewport( root ) } );
	}

	// Phase 2 (writes): opt-out non-revealed buttons and set initial hidden state.
	for ( const root of roots ) {
		if ( root.getAttribute( 'data-nextora-scroll-reveal' ) !== '1' || reduced ) {
			optOutScrollAnimation( root );
		}
	}

	const pendingMap = new WeakMap< Element, gsap.core.Tween >();
	let revealObserver: IntersectionObserver | null = null;
	if ( typeof IntersectionObserver !== 'undefined' ) {
		revealObserver = new IntersectionObserver(
			( entries ) => {
				for ( const entry of entries ) {
					if ( ! entry.isIntersecting && entry.boundingClientRect.top > ( entry.rootBounds?.bottom ?? window.innerHeight ) ) {
						continue;
					}
					const tween = pendingMap.get( entry.target );
					if ( tween ) {
						pendingMap.delete( entry.target );
						revealObserver?.unobserve( entry.target );
						tween.play();
					}
				}
			},
			{ rootMargin: '0px 0px -12% 0px', threshold: 0 },
		);
	}

	for ( const { root, immediate } of toReveal ) {
		root.setAttribute( BLOCK_INIT_ATTR, '1' );
		root.setAttribute( GLOBAL_INIT_ATTR, '1' );
		root.classList.add( 'nextora-advanced-button--reveal-pending' );

		if ( immediate ) {
			gsap.set( root, { opacity: 0, y: 28 } );
			afterInitialLayout( () => playReveal( root, false ) );
		} else {
			const delay = resolveDelay( root );
			gsap.set( root, { opacity: 0, y: 28 } );
			const tweenVars: gsap.TweenVars = {
				opacity: 1,
				y: 0,
				duration: 0.95,
				ease: 'power3.out',
				paused: true,
				onComplete: () => {
					root.classList.remove( 'nextora-advanced-button--reveal-pending' );
					root.classList.add( 'nextora-advanced-button--reveal-ready' );
				},
			};
			if ( delay > 0 ) {
				tweenVars.delay = delay;
			}
			const tween = gsap.to( root, tweenVars );
			if ( revealObserver ) {
				pendingMap.set( root, tween );
				revealObserver.observe( root );
			} else {
				tween.play();
			}
		}
	}
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', initAll );
} else {
	initAll();
}

window.addEventListener( 'nextora-advanced-button-reinit', () => {
	initAll();

	document.querySelectorAll< HTMLElement >( BLOCK_SELECTOR ).forEach( ( root ) => {
		if ( root.closest( '.nextora-primary-nav-portal__mount' ) ) {
			root.classList.remove( 'nextora-advanced-button--reveal-ready' );
			root.removeAttribute( BLOCK_INIT_ATTR );
			optOutScrollAnimation( root );
		}
	});
} );
