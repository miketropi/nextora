/**
 * Equalize only TEC Havsula title areas. Text is never truncated.
 * Shared by the front end and the server-rendered editor preview.
 */
export function observeHavsulaTitleHeights(container: HTMLElement): () => void {
	const selector = '.nextora-event-tec.nextora-event--template-havsula';
	const property = '--nextora-event-havsula-title-height';
	const win = container.ownerDocument.defaultView;
	if (!win) return () => {};

	let disposed = false;
	let frame = 0;
	const widths = new WeakMap<Element, number>();
	const observed = new Set<HTMLElement>();
	const roots = (): HTMLElement[] => container.matches(selector)
		? [container]
		: Array.from(container.querySelectorAll<HTMLElement>(selector));

	const measure = (): void => {
		frame = 0;
		if (disposed) return;
		const titles = new Set<HTMLElement>();
		for (const root of roots()) {
			const headings = Array.from(root.querySelectorAll<HTMLElement>('.nextora-event__havsula-title'));
			root.style.setProperty(property, '0px');
			const height = Math.max(0, ...headings.map(title => {
				titles.add(title);
				// Computed layout height is unaffected by scroll-reveal transforms.
				return Math.ceil(Number.parseFloat(win.getComputedStyle(title).height) || 0);
			}));
			root.style.setProperty(property, `${height}px`);
		}
		for (const title of observed) {
			if (!titles.has(title)) {
				resize?.unobserve(title);
				observed.delete(title);
			}
		}
		for (const title of titles) {
			if (!observed.has(title)) {
				observed.add(title);
				resize?.observe(title);
			}
		}
	};
	const schedule = (): void => {
		if (!disposed && !frame) frame = win.requestAnimationFrame(measure);
	};
	const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(entries => {
		let changed = false;
		for (const entry of entries) {
			// Ignore height changes caused by our own min-height assignment.
			if (widths.get(entry.target) !== entry.contentRect.width) {
				widths.set(entry.target, entry.contentRect.width);
				changed = true;
			}
		}
		if (changed) schedule();
	}) : undefined;
	resize?.observe(container);
	const mutation = new MutationObserver(schedule);
	mutation.observe(container, { childList: true, characterData: true, subtree: true });
	win.addEventListener('resize', schedule);
	const fonts = container.ownerDocument.fonts;
	void fonts?.ready.then(schedule);
	fonts?.addEventListener('loadingdone', schedule);
	schedule();

	return () => {
		disposed = true;
		win.cancelAnimationFrame(frame);
		resize?.disconnect();
		mutation.disconnect();
		win.removeEventListener('resize', schedule);
		fonts?.removeEventListener('loadingdone', schedule);
		for (const root of roots()) root.style.removeProperty(property);
	};
}
