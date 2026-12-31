import { CedarbrookSettings } from '../event/cedarbrook-settings';
import type { CSSProperties } from 'react';
import { CardAnimationSettings } from '../event/card-animation-settings';
import { AwakenurSettings } from '../event/awakenur-settings';
import { SomoniSettings } from '../event/somoni-settings';
import ChangtseSettings from '../event/changtse-settings';
import { TabocheSettings } from '../event/taboche-settings';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	FontSizePicker,
	InspectorControls,
	PanelColorSettings,
	useBlockProps,
	useSettings,
} from '@wordpress/block-editor';

const BlockFontSizePicker = FontSizePicker as unknown as React.ComponentType<any>;
import {
	BaseControl,
	Button,
	PanelBody,
	SelectControl,
	RangeControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import ServerSideRender from '@wordpress/server-side-render';
import { observeHavsulaTitleHeights } from './havsula-title-height';
import CompactColorSettings from '../event/compact-settings';
import type { EventTecAttributes, EventTecColorAttribute } from './types';
import {
	colorValueForPicker,
	getMergedPaletteEntries,
	normalizeColorForStorage,
	useThemeColorPalette,
} from '../advanced-icon/color-utils';
import { buildEventColorStyleVars } from './event-color-map';
import { IconPicker } from '../advanced-icon/icon-picker';
import { EventButtonIcon } from '../event/button-icon';

function normalizeFontSizeAttribute(
	value: number | string | undefined,
	selectedItem?: { slug?: string },
): string {
	if (value === undefined || value === '') {
		return '';
	}
	if (selectedItem?.slug) {
		return selectedItem.slug;
	}
	const str = String(value).trim();
	const raw = str.toLowerCase();
	const map: Record<string, string> = {
		sm: 'small',
		small: 'small',
		base: 'base',
		normal: 'base',
		md: 'medium',
		medium: 'medium',
		'medium-plus': 'medium-plus',
		lg: 'large',
		large: 'large',
		xl: 'x-large',
		'x-large': 'x-large',
		'2xl': 'xx-large',
		'xx-large': 'xx-large',
	};
	if (map[raw]) {
		return map[raw];
	}
	if (/^\d+(\.\d+)?$/.test(str)) {
		return `${str}px`;
	}
	return str;
}

const PRESET_FONT_SIZE_SLUGS = new Set([
	'small',
	'base',
	'medium',
	'medium-plus',
	'large',
	'x-large',
	'xx-large',
]);

function isPresetFontSize(
	val: string | undefined,
	fontSizes: Array<{ slug?: string }> = [],
): boolean {
	if (!val) return false;
	const lower = val.trim().toLowerCase();
	if (/^[\d.]+(?:px|rem|em|vw|vh|%)?$/i.test(lower) || /^clamp\(/i.test(lower)) {
		return false;
	}
	return (
		PRESET_FONT_SIZE_SLUGS.has(lower) ||
		fontSizes.some((item) => item.slug?.toLowerCase() === lower)
	);
}

interface EditProps {
	attributes: EventTecAttributes;
	setAttributes: (attrs: Partial<EventTecAttributes>) => void;
}

export default function Edit({ attributes, setAttributes }: EditProps): JSX.Element {
	const [buttonIconPickerOpen, setButtonIconPickerOpen] = useState(false);
	const [themeFontSizes = []] = (useSettings('typography.fontSizes') as [
		Array<{ name: string; size: number | string; slug: string }> | undefined,
	]) || [[]];

	const {
		template,
		template3Alternating,
		postsPerPage,
		category,
		timeframe,
		orderBy,
		order,
		excludeIds,
		showRegisterButton = true,
		showDate = true,
		showImage = true,
		showLocation = true,
		showTime = true,
		showDescription = true,
		registerButtonText,
		registerButtonIcon = 'calendar-days',
		cardBackgroundColor,
		cardBorderColor,
		dateBackgroundColor,
		dateDayColor,
		dateAccentColor,
		titleColor,
		titleFontSize = '',
		descriptionFontSize = '',
		metaFontSize = '',
		itemGap = 8,
		metaColor,
		metaIconColor,
		registerBackgroundColor,
		registerTextColor,
		registerBorderColor,
		registerHoverTextColor,
		registerHoverBackgroundColor,
		registerHoverBorderColor,
		paginationColor,
		paginationActiveColor,
		enableScrollAnimation,
		enableAnimation = false,
		animationStyle = 'sequential',
		autoplay,
		autoplayDelay,
		loop,
		speed,
		showArrows,
		showPagination,
		hideArrowsOnMobile = false,
		hidePaginationOnMobile = false,
		slidesPerView = 3,
		spaceBetween = 24,
		tabletSlides = 2,
		mobileSlides = 1,
		edgeFadeColor = '',
	} = attributes;

	const containerRef = useRef<HTMLDivElement>(null);
	const previewDevice = useSelect((select) => {
		const editor = select('core/editor' as never) as unknown as { getDeviceType?: () => string };
		return editor?.getDeviceType?.()?.toLowerCase() || 'desktop';
	}, []);
	const previewSlides = previewDevice === 'mobile' ? mobileSlides : previewDevice === 'tablet' ? tabletSlides : slidesPerView;
	const isHavsula = template === 'template-havsula';
	const isEvergrove = template === 'template10';
	const isAwakenur = template === 'template8';
	const isCedarbrook = template === 'cedarbrook';
	const isStillwater = template === 'stillwater';
	const isCompactPresetTemplate = isCedarbrook || isStillwater;
	const isSliderTemplate = template === 'template1' || template === 'template2' || template === 'template5' || isHavsula;
	const blockProps = useBlockProps({
		ref: containerRef,
		'data-event-controls-device': previewDevice,
		className: [
			'nextora-event-tec-editor-wrapper',
			template === 'template4' ? ['nextora-event--template4', enableAnimation ? `nextora-event--animation-${animationStyle || 'sequential'}` : ''].filter(Boolean).join(' ') : '',
			template === 'template1' ? 'nextora-event--template1-editor' : '',
			template === 'template2' || isHavsula ? 'nextora-event--template2-editor' : '',
			template === 'template3' ? 'nextora-event--template3-editor' : '',
			(slidesPerView % 1) !== 0 ? 'has-edge-fade-desktop' : '',
			(tabletSlides % 1) !== 0 ? 'has-edge-fade-tablet' : '',
			(mobileSlides % 1) !== 0 ? 'has-edge-fade-mobile' : '',
		].filter(Boolean).join(' '),
		style: {
			...(buildEventColorStyleVars({
				cardBackgroundColor,
				cardBorderColor,
				dateBackgroundColor,
				dateDayColor,
				dateAccentColor,
				titleColor,
				evergroveTitleHoverColor: isEvergrove ? attributes.evergroveTitleHoverColor : undefined,
				metaColor,
				metaIconColor,
				registerBackgroundColor,
				registerTextColor,
				registerBorderColor,
				registerHoverTextColor,
				registerHoverBackgroundColor,
				registerHoverBorderColor,
				paginationColor,
				paginationActiveColor,
			}) as CSSProperties),
			...(template === 'template4' ? ({ '--nextora-event-item-gap': `${itemGap}px` } as CSSProperties) : {}),
			...(edgeFadeColor ? { '--nextora-event-edge-fade-color': edgeFadeColor } as CSSProperties : {}),
			...(isSliderTemplate
				? ({
						'--nextora-event-editor-slides': String(previewSlides),
						'--nextora-event-editor-gap': `${spaceBetween}px`,
				  } as CSSProperties)
				: {}),
		},
	});

	useEffect(() => {
		if (!isHavsula || !containerRef.current) return;
		return observeHavsulaTitleHeights(containerRef.current);
	}, [isHavsula, previewSlides]);

	// Enable slider interactions in editor (arrow navigation and drag-to-scroll)
	useEffect(() => {
		const root = containerRef.current;
		if (!root || !isSliderTemplate) return;

		const onRootClick = (e: MouseEvent) => {
			const target = e.target as HTMLElement | null;
			if (!target) return;

			const prevBtn = target.closest<HTMLElement>('.nextora-event__arrow--prev');
			const nextBtn = target.closest<HTMLElement>('.nextora-event__arrow--next');
			const swiper = root.querySelector<HTMLElement>('.swiper-wrapper');
			if (!swiper) return;

			const slide = swiper.querySelector<HTMLElement>('.swiper-slide');
			const scrollStep = slide ? slide.offsetWidth + spaceBetween : 320;
			const dot = target.closest<HTMLElement>('[data-nextora-tec-preview-index]');
			if (dot) {
				e.preventDefault();
				e.stopPropagation();
				const reduced = root.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
				swiper.scrollTo({ left: Number(dot.dataset.nextoraTecPreviewIndex) * scrollStep, behavior: reduced ? 'auto' : 'smooth' });
				root.querySelectorAll<HTMLElement>('[data-nextora-tec-preview-index]').forEach(button => {
					const active = button === dot;
					button.classList.toggle('swiper-pagination-bullet-active', active);
					button.setAttribute('aria-current', String(active));
				});
				return;
			}

			if (prevBtn) {
				e.preventDefault();
				e.stopPropagation();
				swiper.scrollBy({ left: -scrollStep, behavior: 'smooth' });
			} else if (nextBtn) {
				e.preventDefault();
				e.stopPropagation();
				swiper.scrollBy({ left: scrollStep, behavior: 'smooth' });
			}
		};

		let isDown = false;
		let startX = 0;
		let scrollStart = 0;

		const onMouseDown = (e: MouseEvent) => {
			if (e.button !== 0) return;
			const target = e.target as HTMLElement | null;
			if (!target || target.closest('.nextora-event__arrow')) return;

			const swiper = root.querySelector<HTMLElement>('.swiper-wrapper');
			if (!swiper) return;

			const rect = swiper.getBoundingClientRect();
			if (e.clientY > rect.bottom - 16) return;

			isDown = true;
			startX = e.pageX;
			scrollStart = swiper.scrollLeft;
		};

		const onMouseMove = (e: MouseEvent) => {
			if (!isDown) return;
			const swiper = root.querySelector<HTMLElement>('.swiper-wrapper');
			if (!swiper) return;

			const dx = e.pageX - startX;
			if (Math.abs(dx) > 3) {
				swiper.scrollLeft = scrollStart - dx;
				swiper.style.cursor = 'grabbing';
				swiper.style.userSelect = 'none';
			}
		};

		const onMouseUp = () => {
			if (!isDown) return;
			isDown = false;
			const swiper = root.querySelector<HTMLElement>('.swiper-wrapper');
			if (swiper) {
				swiper.style.cursor = '';
				swiper.style.removeProperty('user-select');
			}
		};

		const doc = root.ownerDocument || document;
		const win = doc.defaultView || window;
		// SSR previews do not load Swiper; show opt-in dots after each SSR refresh.
		const refreshPreviewDots = () => {
			if (!showPagination) return;
			const pagination = root.querySelector<HTMLElement>('.nextora-event__pagination');
			const count = Math.max(1, root.querySelectorAll('.swiper-slide').length - Math.ceil(previewSlides) + 1);
			if (!pagination || pagination.children.length === count) return;
			pagination.replaceChildren(...Array.from({ length: count }, (_, index) => {
				const dot = doc.createElement('button');
				dot.type = 'button';
				dot.className = `swiper-pagination-bullet${index === 0 ? ' swiper-pagination-bullet-active' : ''}`;
				dot.dataset.nextoraTecPreviewIndex = String(index);
				dot.setAttribute('aria-label', `${__('Go to event slide', 'nextora')} ${index + 1}`);
				dot.setAttribute('aria-current', String(index === 0));
				return dot;
			}));
		};
		const observer = new MutationObserver(refreshPreviewDots);
		if (showPagination) {
			observer.observe(root, { childList: true, subtree: true });
			refreshPreviewDots();
		}

		root.addEventListener('click', onRootClick);
		root.addEventListener('mousedown', onMouseDown);
		win.addEventListener('mousemove', onMouseMove);
		win.addEventListener('mouseup', onMouseUp);

		return () => {
			observer.disconnect();
			root.removeEventListener('click', onRootClick);
			root.removeEventListener('mousedown', onMouseDown);
			win.removeEventListener('mousemove', onMouseMove);
			win.removeEventListener('mouseup', onMouseUp);
		};
	}, [template, previewSlides, spaceBetween, isSliderTemplate, showPagination]);

	const themePalette = useThemeColorPalette();
	const lookupPalette = useMemo(
		() => getMergedPaletteEntries(themePalette),
		[themePalette]
	);

	// Fetch event categories for taxonomy tribe_events_cat
	const categories = useSelect((select) => {
		const core = (select as (storeName: string) => Record<string, Function>)('core');
		if (!core || typeof core.getEntityRecords !== 'function') {
			return null;
		}
		return core.getEntityRecords('taxonomy', 'tribe_events_cat', {
			per_page: -1,
		}) as Array<{ id: number; name: string; slug: string }> | null;
	}, []);

	const categoryOptions = useMemo(() => {
		const base: Array<{ label: string; value: string }> = [
			{ label: __('All Categories', 'nextora'), value: '' },
		];
		if (!categories || !Array.isArray(categories)) {
			return base;
		}
		return base.concat(
			categories.map((cat) => ({
				label: cat.name,
				value: String(cat.id),
			}))
		);
	}, [categories]);

	const savedCategory = isEvergrove ? category.trim() : category;
	const evergroveCategory = isEvergrove && Array.isArray(categories)
		? categories.find((term) => String(term.id) === savedCategory || term.slug === savedCategory)
		: undefined;
	const missingEvergroveCategory = isEvergrove && savedCategory !== ''
		&& Array.isArray(categories) && !evergroveCategory;
	const selectedCategory = evergroveCategory ? String(evergroveCategory.id) : savedCategory;

	const colorProps = (
		attrKey: EventTecColorAttribute,
		label: string
	) => ({
		value: colorValueForPicker(attributes[attrKey] || '', themePalette, lookupPalette),
		onChange: (next: string | undefined) =>
			setAttributes({
				[attrKey]: normalizeColorForStorage(next || '', lookupPalette),
			} as Partial<EventTecAttributes>),
		label,
	});

	return (
		<>
			<InspectorControls>
				{/* ── Query Settings ── */}
				<PanelBody title={__('Query Settings', 'nextora')} initialOpen={true}>
					<RangeControl
						label={__('Number of Events', 'nextora')}
						value={postsPerPage}
						onChange={(val) => setAttributes({ postsPerPage: val ?? 4 })}
						min={1}
						max={20}
					/>
					<SelectControl
						label={__('Event Category', 'nextora')}
						value={missingEvergroveCategory ? '' : selectedCategory}
						options={categoryOptions}
						onChange={(val) => setAttributes({ category: val })}
						help={missingEvergroveCategory
							? __('The saved category no longer exists on this site. Events from all categories are shown.', 'nextora')
							: undefined}
					/>
					{isEvergrove && Boolean(selectedCategory) && !missingEvergroveCategory && (
						<ToggleControl
							label={__('Include events hidden from listings', 'nextora')}
							help={__('Applies only to the selected category in this block.', 'nextora')}
							checked={Boolean(attributes.evergroveIncludeHidden)}
							onChange={(value) => setAttributes({ evergroveIncludeHidden: value })}
						/>
					)}
					<SelectControl
						label={__('Timeframe', 'nextora')}
						value={timeframe as 'all' | 'upcoming' | 'past'}
						options={[
							{ label: __('Upcoming Events', 'nextora'), value: 'upcoming' },
							{ label: __('Past Events', 'nextora'), value: 'past' },
							{ label: __('All Events', 'nextora'), value: 'all' },
						]}
						onChange={(val) => setAttributes({ timeframe: val })}
					/>
					<SelectControl
						label={__('Order By', 'nextora')}
						value={orderBy as 'title' | 'date' | 'rand' | 'event_date'}
						options={[
							{ label: __('Event Start Date', 'nextora'), value: 'event_date' },
							{ label: __('Publish Date', 'nextora'), value: 'date' },
							{ label: __('Event Title', 'nextora'), value: 'title' },
							{ label: __('Random', 'nextora'), value: 'rand' },
						]}
						onChange={(val) => setAttributes({ orderBy: val })}
					/>
					<SelectControl
						label={__('Order', 'nextora')}
						value={order as 'desc' | 'asc'}
						options={[
							{ label: __('Ascending (ASC)', 'nextora'), value: 'asc' },
							{ label: __('Descending (DESC)', 'nextora'), value: 'desc' },
						]}
						onChange={(val) => setAttributes({ order: val })}
					/>
					<TextControl
						label={__('Exclude Event IDs', 'nextora')}
						value={excludeIds}
						help={__('Comma-separated event IDs to exclude (e.g. 102, 105).', 'nextora')}
						onChange={(val) => setAttributes({ excludeIds: val })}
					/>
				</PanelBody>

				{/* ── Layout & Template ── */}
				<PanelBody title={__('Layout & Template', 'nextora')} initialOpen={true}>
					<SelectControl
						label={__('Template', 'nextora')}
						value={template as 'default' | 'template1' | 'template2' | 'template3' | 'template4' | 'template5' | 'template6' | 'template7' | 'cedarbrook' | 'stillwater' | 'template8' | 'template-havsula' | 'template10'}
						options={[
							{ label: __('Default (List)', 'nextora'), value: 'default' },
							{ label: __('Template 1 (Card Slider)', 'nextora'), value: 'template1' },
							{ label: __('Template 2 (Horizontal Card Slider)', 'nextora'), value: 'template2' },
							{ label: __('Template 3 (Editorial Alternating)', 'nextora'), value: 'template3' },
							{ label: __('Template 4 — Compact List', 'nextora'), value: 'template4' },
							{ label: __('Template 5 — Somoni Card Slider', 'nextora'), value: 'template5' },
							{ label: __('Template 6 — Changtse List', 'nextora'), value: 'template6' },
							{ label: __('Template 7 — Taboche Editorial Row', 'nextora'), value: 'template7' },
							{ label: __('Template 9 - Havsula', 'nextora'), value: 'template-havsula' },
							{ label: __('Template 8 - Gracewell', 'nextora'), value: 'template8' },
							{ label: __('Template 10 — Evergrove', 'nextora'), value: 'template10' },
							{ label: __('Cedarbrook', 'nextora'), value: 'cedarbrook' },
							{ label: __('Stillwater', 'nextora'), value: 'stillwater' },
						]}
						onChange={(val) => setAttributes({ template: val, ...(val === 'template-havsula' ? { showDescription: false, showTime: false, showOrganizer: false, showRegisterButton: false, autoplay: false, loop: false, titleFontSize: 'medium', metaFontSize: 'small' } : {}) })}
					/>
					{template === 'template3' && (
						<ToggleControl
							label={__('Alternating Layout', 'nextora')}
							help={__('Alternates the direction of odd/even items.', 'nextora')}
							checked={Boolean(template3Alternating)}
							onChange={(val) => setAttributes({ template3Alternating: val })}
						/>
					)}
				</PanelBody>

				{isHavsula && <PanelBody title={__('Havsula Card Content', 'nextora')} initialOpen>
					<ToggleControl label={__('Show categories', 'nextora')} checked={attributes.havsulaShowCategories !== false} onChange={(value) => setAttributes({ havsulaShowCategories: value })} />
					<ToggleControl label={__('Show image', 'nextora')} checked={showImage} onChange={(value) => setAttributes({ showImage: value })} />
					<ToggleControl label={__('Show location', 'nextora')} checked={showLocation} onChange={(value) => setAttributes({ showLocation: value })} />
					<ToggleControl label={__('Show date range', 'nextora')} checked={showDate} onChange={(value) => setAttributes({ showDate: value })} />
					<ToggleControl label={__('Show time', 'nextora')} checked={showTime} onChange={(value) => setAttributes({ showTime: value })} />
					<ToggleControl label={__('Show organizer', 'nextora')} checked={attributes.showOrganizer !== false} onChange={(value) => setAttributes({ showOrganizer: value })} />
					<ToggleControl label={__('Show description', 'nextora')} checked={showDescription} onChange={(value) => setAttributes({ showDescription: value })} />
				</PanelBody>}
				{isEvergrove && (
					<PanelBody title={__('Evergrove Borders', 'nextora')} initialOpen={false}>
						<RangeControl
							label={__('Button Border Width (px)', 'nextora')}
							value={attributes.evergroveButtonBorderWidth ?? 2}
							onChange={(value) => setAttributes({ evergroveButtonBorderWidth: value ?? 2 })}
							min={0}
							max={6}
							step={0.5}
							allowReset
							resetFallbackValue={2}
							__nextHasNoMarginBottom
						/>
					</PanelBody>
				)}
				{isHavsula && <PanelColorSettings title={__('Havsula Category Colors', 'nextora')} colorSettings={[
					{ label: __('Category text', 'nextora'), value: colorValueForPicker(attributes.havsulaCategoryColor || '', themePalette, lookupPalette), onChange: (value?: string) => setAttributes({ havsulaCategoryColor: normalizeColorForStorage(value || '', lookupPalette) }) },
					{ label: __('Category background', 'nextora'), value: colorValueForPicker(attributes.havsulaCategoryBackgroundColor || '', themePalette, lookupPalette), onChange: (value?: string) => setAttributes({ havsulaCategoryBackgroundColor: normalizeColorForStorage(value || '', lookupPalette) }) },
				]} />}

				{/* ── Settings / Button Settings ── */}
				{isCompactPresetTemplate && <CedarbrookSettings attributes={attributes} setAttributes={setAttributes} />}
				{isAwakenur && <AwakenurSettings attributes={attributes} setAttributes={setAttributes} />}
				{isAwakenur && <CardAnimationSettings attributes={attributes} setAttributes={setAttributes} />}
				{isEvergrove && (
					<PanelBody title={__('Evergrove Card Content', 'nextora')} initialOpen>
						<ToggleControl label={__('Show date badge', 'nextora')} checked={showDate} onChange={(value) => setAttributes({ showDate: value })} />
						<ToggleControl label={__('Show time', 'nextora')} checked={showTime} onChange={(value) => setAttributes({ showTime: value })} />
						<ToggleControl label={__('Show image', 'nextora')} checked={showImage} onChange={(value) => setAttributes({ showImage: value })} />
						<ToggleControl label={__('Show location', 'nextora')} checked={showLocation} onChange={(value) => setAttributes({ showLocation: value })} />
						<ToggleControl label={__('Show description', 'nextora')} checked={showDescription} onChange={(value) => setAttributes({ showDescription: value })} />
						<ToggleControl label={__('Show event button', 'nextora')} checked={showRegisterButton} onChange={(value) => setAttributes({ showRegisterButton: value })} />
						{showRegisterButton && <TextControl label={__('Button text', 'nextora')} value={registerButtonText} onChange={(value) => setAttributes({ registerButtonText: value })} />}
					</PanelBody>
				)}
				{!isEvergrove && !isCompactPresetTemplate && !isAwakenur && template !== 'template5' && template !== 'template6' && template !== 'template7' && <PanelBody title={template === 'template4' ? __('Settings', 'nextora') : __('Register Button', 'nextora')} initialOpen={template === 'template4'}>
					{template === 'template4' ? (
						<>
							<RangeControl
								label={__('Item gap (px)', 'nextora')}
								value={itemGap}
								onChange={(val) => setAttributes({ itemGap: val ?? 8 })}
								min={0}
								max={60}
								step={1}
							/>
							<ToggleControl
								label={__('Show date badge', 'nextora')}
								checked={showDate !== false}
								onChange={(val) => setAttributes({ showDate: val })}
							/>
							<ToggleControl
								label={__('Show image', 'nextora')}
								checked={showImage !== false}
								onChange={(val) => setAttributes({ showImage: val })}
							/>
							<ToggleControl
								label={__('Show location', 'nextora')}
								checked={showLocation !== false}
								onChange={(val) => setAttributes({ showLocation: val })}
							/>
							<ToggleControl
								label={__('Show time', 'nextora')}
								checked={showTime !== false}
								onChange={(val) => setAttributes({ showTime: val })}
							/>
							<ToggleControl
								label={__('Show description', 'nextora')}
								checked={showDescription !== false}
								onChange={(val) => setAttributes({ showDescription: val })}
							/>
							<ToggleControl
								label={__('Show event arrow', 'nextora')}
								checked={showRegisterButton !== false}
								onChange={(val) => setAttributes({ showRegisterButton: val })}
							/>
						</>
					) : (
						<>
							<ToggleControl
								label={__('Show Register Button', 'nextora')}
								checked={showRegisterButton !== false}
								onChange={(val) => setAttributes({ showRegisterButton: val })}
							/>
							{showRegisterButton && (
								<>
									<TextControl
										label={__('Default Button Text', 'nextora')}
										value={registerButtonText}
										onChange={(val) => setAttributes({ registerButtonText: val })}
									/>
									<BaseControl
										label={__('Button icon', 'nextora')}
										help={__(
											'Choose an icon before the button label (e.g. calendar-days for Register, ticket for Get ticket).',
											'nextora',
										)}
									>
										<div
											style={{
												display: 'flex',
												alignItems: 'center',
												gap: '10px',
												marginTop: '6px',
												flexWrap: 'wrap',
											}}
										>
											<Button
												variant="secondary"
												onClick={() => setButtonIconPickerOpen(true)}
											>
												{__('Choose icon', 'nextora')}
											</Button>
											<div
												style={{
													display: 'inline-flex',
													alignItems: 'center',
													gap: '8px',
													padding: '4px 10px',
													background: '#f0f0f1',
													borderRadius: '4px',
												}}
											>
												<EventButtonIcon
													iconName={registerButtonIcon || 'calendar-days'}
													size={16}
												/>
												<code style={{ fontSize: '13px', background: 'transparent' }}>
													{registerButtonIcon || 'calendar-days'}
												</code>
											</div>
											{registerButtonIcon && registerButtonIcon !== 'calendar-days' ? (
												<Button
													variant="link"
													isDestructive
													onClick={() => setAttributes({ registerButtonIcon: 'calendar-days' })}
												>
													{__('Reset', 'nextora')}
												</Button>
											) : null}
										</div>
									</BaseControl>
									{buttonIconPickerOpen ? (
										<IconPicker
											currentIcon={registerButtonIcon || 'calendar-days'}
											onSelect={(iconName) => {
												setAttributes({ registerButtonIcon: iconName });
												setButtonIconPickerOpen(false);
											}}
											onClose={() => setButtonIconPickerOpen(false)}
										/>
									) : null}
								</>
							)}
						</>
					)}
				</PanelBody>

				}
				{/* ── Slider Settings ── */}
				{isSliderTemplate && (
					<PanelBody title={__('Slider Settings', 'nextora')} initialOpen={false}>
						<RangeControl
							label={__('Slides Per View (Desktop)', 'nextora')}
							value={slidesPerView}
							onChange={(val) => setAttributes({ slidesPerView: val !== undefined ? Math.round(val * 100) / 100 : 3 })}
							min={1}
							max={6}
							step={0.1}
						/>
						<RangeControl
							label={__('Slides Per View (Tablet)', 'nextora')}
							value={tabletSlides}
							onChange={(val) => setAttributes({ tabletSlides: val !== undefined ? Math.round(val * 100) / 100 : 2 })}
							min={1}
							max={4}
							step={0.1}
						/>
						<RangeControl
							label={__('Slides Per View (Mobile)', 'nextora')}
							value={mobileSlides}
							onChange={(val) => setAttributes({ mobileSlides: val !== undefined ? Math.round(val * 100) / 100 : 1 })}
							min={1}
							max={3}
							step={0.1}
						/>
						<RangeControl
							label={__('Space Between Slides (px)', 'nextora')}
							value={spaceBetween}
							onChange={(val) => setAttributes({ spaceBetween: val ?? 24 })}
							min={0}
							max={60}
						/>
						<ToggleControl
							label={__('Autoplay', 'nextora')}
							checked={autoplay}
							onChange={(val) => setAttributes({ autoplay: val })}
						/>
						{autoplay && (
							<RangeControl
								label={__('Autoplay Delay (ms)', 'nextora')}
								value={autoplayDelay}
								onChange={(val) => setAttributes({ autoplayDelay: val ?? 5000 })}
								min={2000}
								max={15000}
								step={500}
							/>
						)}
						<ToggleControl
							label={__('Loop', 'nextora')}
							checked={loop}
							onChange={(val) => setAttributes({ loop: val })}
						/>
						<RangeControl
							label={__('Transition Speed (ms)', 'nextora')}
							value={speed}
							onChange={(val) => setAttributes({ speed: val ?? 600 })}
							min={200}
							max={2000}
							step={50}
						/>
					</PanelBody>
				)}

				{isSliderTemplate && (
					<PanelBody title={__('Pagination & Arrows', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Show pagination dots', 'nextora')}
							checked={showPagination}
							onChange={(val) => setAttributes({ showPagination: val })}
						/>
						<ToggleControl
							label={__('Show arrows', 'nextora')}
							checked={showArrows}
							onChange={(val) => setAttributes({ showArrows: val })}
						/>
						<ToggleControl
							label={__('Hide Arrows on Mobile', 'nextora')}
							help={__('Hide arrows below 768px without changing Show arrows.', 'nextora')}
							checked={hideArrowsOnMobile}
							onChange={(val) => setAttributes({ hideArrowsOnMobile: val })}
						/>
						<ToggleControl
							label={__('Hide Pagination on Mobile', 'nextora')}
							help={__('Hide pagination dots below 768px without changing Show pagination dots.', 'nextora')}
							checked={hidePaginationOnMobile}
							onChange={(val) => setAttributes({ hidePaginationOnMobile: val })}
						/>
					</PanelBody>
				)}

				{/* ── Color Settings ── */}
				{isCompactPresetTemplate || isAwakenur ? null : template === 'template6' ? (
					<ChangtseSettings attributes={attributes} setAttributes={setAttributes} />
				) : template === 'template7' ? (
					<TabocheSettings attributes={attributes} setAttributes={setAttributes} />
				) : template === 'template5' ? (
					<SomoniSettings attributes={attributes} setAttributes={setAttributes} />
				) : template === 'template4' ? (
					<CompactColorSettings attributes={attributes} setAttributes={setAttributes} />
				) : (
					<PanelColorSettings
						title={__('Color Settings', 'nextora')}
						colorSettings={[
							colorProps('cardBackgroundColor', __('Card background', 'nextora')),
							colorProps('cardBorderColor', __('Card border', 'nextora')),
							...(!isHavsula ? [
								colorProps('dateBackgroundColor', __('Date badge background', 'nextora')),
								colorProps('dateDayColor', __('Date day text', 'nextora')),
								colorProps('dateAccentColor', __('Date label', 'nextora')),
							] : []),
							colorProps('titleColor', __('Event title', 'nextora')),
							...(isEvergrove ? [colorProps('evergroveTitleHoverColor', __('Title Hover Color', 'nextora'))] : []),
							colorProps('metaColor', __('Details meta text', 'nextora')),
							...(!isEvergrove ? [colorProps('metaIconColor', __('Details icon color', 'nextora'))] : []),
							colorProps('registerBackgroundColor', __('Register button background', 'nextora')),
							colorProps('registerTextColor', __('Register button text', 'nextora')),
							colorProps('registerBorderColor', __('Register button border', 'nextora')),
							colorProps('registerHoverBackgroundColor', __('Register button hover background', 'nextora')),
							colorProps('registerHoverTextColor', __('Register button hover text', 'nextora')),
							colorProps('registerHoverBorderColor', __('Register button hover border', 'nextora')),
							...(isSliderTemplate
								? [
										...(showPagination ? [
										colorProps('paginationColor', __('Pagination dot', 'nextora')),
										colorProps('paginationActiveColor', __('Pagination dot active', 'nextora')),
										] : []),
										colorProps('edgeFadeColor', __('Edge fade color', 'nextora')),
									]
								: []),
						]}
					/>
				)}

				{/* ── Animation Settings ── */}
				{template === 'template4' && (
					<PanelBody
						title={__('Animation', 'nextora')}
						initialOpen={Boolean(enableAnimation)}
					>
						<ToggleControl
							label={__('Enable Sequential Animation', 'nextora')}
							help={__(
								'Sequential: cards appear one by one with a gentle upward motion.',
								'nextora',
							)}
							checked={Boolean(enableAnimation)}
							onChange={(val) => setAttributes({ enableAnimation: val })}
						/>
						{enableAnimation && (
							<SelectControl
								label={__('Animation Style', 'nextora')}
								value={animationStyle || 'sequential'}
								options={[
									{
										label: __(
											'Sequential (Cards appear one by one)',
											'nextora',
										),
										value: 'sequential',
									},
									{
										label: __(
											'Fade Up (All items together)',
											'nextora',
										),
										value: 'default',
									},
								]}
								onChange={(val) =>
									setAttributes({
										animationStyle: val as 'sequential' | 'default',
									})
								}
								help={__(
									'Default: all items fade up together. Sequential: cards appear one by one with a gentle upward motion.',
									'nextora',
								)}
							/>
						)}
					</PanelBody>
				)}

				{/* ── Typography Settings ── */}
				{!isCompactPresetTemplate && !isAwakenur && template !== 'template6' && template !== 'template5' && <PanelBody title={__('Typography', 'nextora')} initialOpen={template === 'template3' || template === 'template4'}>
					<BaseControl
						label={__('Card title font size', 'nextora')}
						id="nextora-event-tec-title-font-size"
						help={isEvergrove ? __('Default: Medium.', 'nextora') : template === 'template4' ? __('Default: 14px for Compact List.', 'nextora') : __('Default inherits global heading size.', 'nextora')}
					>
						<BlockFontSizePicker
							fontSizes={themeFontSizes}
							value={titleFontSize || undefined}
							valueMode={isPresetFontSize(titleFontSize, themeFontSizes) ? 'slug' : 'literal'}
							onChange={(value: any, selectedItem: any) =>
								setAttributes({
									titleFontSize: normalizeFontSizeAttribute(value, selectedItem),
								})
							}
						/>
					</BaseControl>
					{(template === 'template4' || isHavsula || isEvergrove) && (
						<BaseControl
							label={__('Meta font size (Location & Time)', 'nextora')}
							id="nextora-event-tec-meta-font-size"
							help={isEvergrove ? __('Default: Small.', 'nextora') : __('Default: 12px for Compact List.', 'nextora')}
						>
							<BlockFontSizePicker
								fontSizes={themeFontSizes}
								value={metaFontSize || undefined}
								valueMode={isPresetFontSize(metaFontSize, themeFontSizes) ? 'slug' : 'literal'}
								onChange={(value: any, selectedItem: any) =>
									setAttributes({
										metaFontSize: normalizeFontSizeAttribute(value, selectedItem),
									})
								}
							/>
						</BaseControl>
					)}
					<BaseControl
						label={__('Card description font size', 'nextora')}
						id="nextora-event-tec-description-font-size"
						help={isEvergrove ? __('Default: Small.', 'nextora') : template === 'template4' ? __('Default: 12px for Compact List.', 'nextora') : __('Default inherits global body size.', 'nextora')}
					>
						<BlockFontSizePicker
							fontSizes={themeFontSizes}
							value={descriptionFontSize || undefined}
							valueMode={isPresetFontSize(descriptionFontSize, themeFontSizes) ? 'slug' : 'literal'}
							onChange={(value: any, selectedItem: any) =>
								setAttributes({
									descriptionFontSize: normalizeFontSizeAttribute(value, selectedItem),
								})
							}
						/>
					</BaseControl>
				</PanelBody>

				}
				{/* ── Animation Settings ── */}
				{!isCompactPresetTemplate && !isAwakenur && template !== 'template4' && (
					<PanelBody title={__('Animation', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Enable scroll reveal animation', 'nextora')}
							checked={enableScrollAnimation}
							onChange={(val) => setAttributes({ enableScrollAnimation: val })}
						/>
					</PanelBody>
				)}
			</InspectorControls>

			<div {...blockProps}>
				<ServerSideRender
					block="nextora/event-the-events-calendar"
					attributes={(isSliderTemplate ? { ...attributes, slidesPerView: previewSlides } : attributes) as unknown as Record<string, unknown>}
				/>
			</div>
		</>
	);
}
