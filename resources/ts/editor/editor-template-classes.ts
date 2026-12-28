/**
 * Mirror active page/block template body classes onto the Gutenberg editor canvas
 * (both iframe body and non-iframed editor wrapper) so template-scoped CSS rules
 * such as `page-full-width` and `page-container` match the front end 1:1.
 */
import { select, subscribe } from '@wordpress/data';

interface EditorStoreSelectors {
	getCurrentPostType?: () => string | undefined;
	getCurrentPostId?: () => string | number | undefined;
	getEditedPostAttribute?: (attributeName: string) => unknown;
}

interface EditSiteStoreSelectors {
	getEditedPostType?: () => string | undefined;
	getEditedPostId?: () => string | number | undefined;
}

const CANVAS_IFRAME_SELECTOR = 'iframe[name="editor-canvas"]';

const observedIframes = new WeakSet<HTMLIFrameElement>();
const observedBodies = new WeakSet<HTMLElement>();

let rafId = 0;

/**
 * Normalize a raw WordPress template slug or Site Editor compound ID
 * (e.g. `alonepro//page-full-width`, `templates/page-full-width.html`) into a clean slug.
 */
function normalizeTemplateSlug(raw: string): string {
	let slug = raw.trim();
	if (!slug || slug === 'default') {
		return '';
	}

	const separatorIndex = slug.lastIndexOf('//');
	if (separatorIndex !== -1) {
		slug = slug.slice(separatorIndex + 2);
	}

	slug = slug
		.replace(/^templates\//, '')
		.replace(/\.(html|php)$/i, '')
		.toLowerCase()
		.replace(/[^a-z0-9_-]/g, '');

	if (!slug || slug === 'default') {
		return '';
	}

	return slug;
}

/**
 * Resolve frontend-compatible body classes for the given template slug.
 * Mirrors `nextora_get_page_template_body_classes()` in PHP.
 */
function getTemplateBodyClasses(rawTemplate: string): string[] {
	const slug = normalizeTemplateSlug(rawTemplate);
	if (!slug) {
		return [];
	}

	const classes = new Set<string>([`page-template-${slug}`]);

	if (slug === 'page-full-width' || slug === 'full-width') {
		classes.add('page-template-page-full-width');
		classes.add('is-page-template-full-width');
	} else if (slug === 'page-container') {
		classes.add('page-template-page-container');
	}

	return Array.from(classes);
}

/**
 * Read the active template slug from Gutenberg stores.
 * Returns `null` while the editor store has not resolved the current entity yet.
 */
function readActiveTemplateSlug(): string | null {
	const editorStore = select('core/editor') as EditorStoreSelectors | undefined;
	const editSiteStore = select('core/edit-site') as EditSiteStoreSelectors | undefined;

	const postType =
		editSiteStore?.getEditedPostType?.() ||
		editorStore?.getCurrentPostType?.() ||
		'';

	if (!postType) {
		return null;
	}

	if (postType === 'wp_template') {
		const slugAttr = editorStore?.getEditedPostAttribute?.('slug');
		if (typeof slugAttr === 'string' && slugAttr.trim() !== '') {
			return slugAttr;
		}

		const rawId =
			editSiteStore?.getEditedPostId?.() ?? editorStore?.getCurrentPostId?.();
		if (typeof rawId === 'string' && rawId.trim() !== '') {
			return rawId;
		}

		return '';
	}

	const templateAttr = editorStore?.getEditedPostAttribute?.('template');
	if (typeof templateAttr === 'string') {
		return templateAttr;
	}

	return '';
}

function isManagedTemplateClass(className: string): boolean {
	return (
		className === 'is-page-template-full-width' ||
		className.startsWith('page-template-')
	);
}

function syncElementClasses(element: HTMLElement | null, nextClasses: string[]): void {
	if (!element) {
		return;
	}

	const nextSet = new Set(nextClasses);
	const toRemove: string[] = [];
	const toAdd: string[] = [];

	element.classList.forEach((cls) => {
		if (isManagedTemplateClass(cls) && !nextSet.has(cls)) {
			toRemove.push(cls);
		}
	});

	for (const cls of nextClasses) {
		if (!element.classList.contains(cls)) {
			toAdd.push(cls);
		}
	}

	if (toRemove.length > 0) {
		element.classList.remove(...toRemove);
	}
	if (toAdd.length > 0) {
		element.classList.add(...toAdd);
	}
}

function observeCanvasBody(body: HTMLElement | null): void {
	if (!body || observedBodies.has(body)) {
		return;
	}

	observedBodies.add(body);
	const bodyObserver = new MutationObserver(() => {
		scheduleSync();
	});
	bodyObserver.observe(body, {
		attributes: true,
		attributeFilter: ['class'],
	});
}

function attachIframeHooks(iframe: HTMLIFrameElement): void {
	if (!observedIframes.has(iframe)) {
		observedIframes.add(iframe);
		iframe.addEventListener('load', () => {
			scheduleSync();
		});
	}

	try {
		const iframeBody = iframe.contentDocument?.body ?? null;
		observeCanvasBody(iframeBody);
	} catch {
		// Cross-origin iframes are ignored safely.
	}
}

function syncEditorTemplateClasses(): void {
	const rawTemplate = readActiveTemplateSlug();
	if (rawTemplate === null) {
		return;
	}

	const nextClasses = getTemplateBodyClasses(rawTemplate);

	// 1. Outer admin body and any non-iframed editor wrapper.
	syncElementClasses(document.body, nextClasses);
	const outerWrappers = document.querySelectorAll<HTMLElement>('.editor-styles-wrapper');
	outerWrappers.forEach((wrapper) => {
		if (wrapper !== document.body) {
			syncElementClasses(wrapper, nextClasses);
		}
	});

	// 2. Iframed Gutenberg editor canvas body (and wrapper if distinct).
	const iframes = document.querySelectorAll<HTMLIFrameElement>(CANVAS_IFRAME_SELECTOR);
	iframes.forEach((iframe) => {
		attachIframeHooks(iframe);
		try {
			const doc = iframe.contentDocument;
			if (!doc?.body) {
				return;
			}
			syncElementClasses(doc.body, nextClasses);
			const innerWrappers = doc.querySelectorAll<HTMLElement>('.editor-styles-wrapper');
			innerWrappers.forEach((wrapper) => {
				if (wrapper !== doc.body) {
					syncElementClasses(wrapper, nextClasses);
				}
			});
		} catch {
			// Cross-origin iframes are ignored safely.
		}
	});
}

function scheduleSync(): void {
	if (rafId !== 0) {
		return;
	}
	rafId = window.requestAnimationFrame(() => {
		rafId = 0;
		syncEditorTemplateClasses();
	});
}

function initEditorTemplateClassesSync(): void {
	subscribe(() => {
		scheduleSync();
	});

	const startDomObserver = (): void => {
		if (!document.body) {
			return;
		}

		const domObserver = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				for (const node of Array.from(mutation.addedNodes)) {
					if (!(node instanceof HTMLElement)) {
						continue;
					}
					if (
						node.matches(CANVAS_IFRAME_SELECTOR) ||
						node.matches('.editor-styles-wrapper') ||
						node.querySelector(CANVAS_IFRAME_SELECTOR) !== null ||
						node.querySelector('.editor-styles-wrapper') !== null
					) {
						scheduleSync();
						return;
					}
				}
			}
		});

		domObserver.observe(document.body, {
			childList: true,
			subtree: true,
		});

		scheduleSync();
	};

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', startDomObserver, { once: true });
	} else {
		startDomObserver();
	}
}

initEditorTemplateClassesSync();
