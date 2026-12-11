import { CedarbrookSettings } from './cedarbrook-settings';
import type { CSSProperties } from 'react';
import { CardAnimationSettings } from './card-animation-settings';
import { AwakenurSettings } from './awakenur-settings';
import ServerSideRender from '@wordpress/server-side-render';
import { useMemo, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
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
	Modal,
	PanelBody,
	SelectControl,
	RangeControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { IconPicker } from '../advanced-icon/icon-picker';
import { EventButtonIcon } from './button-icon';
import type { EventAttributes, EventItem } from './types';
import { SomoniSettings } from './somoni-settings';
import { TabocheSettings } from './taboche-settings';
import { TabocheList } from './taboche-row';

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

function getGutenbergFontSizeProps(
	fontSize?: string,
	fontSizes: Array<{ slug?: string }> = [],
): { className: string; style?: { fontSize: string } } {
	if (!fontSize) {
		return { className: '' };
	}
	if (isPresetFontSize(fontSize, fontSizes)) {
		return { className: `has-${fontSize}-font-size` };
	}
	return {
		className: '',
		style: { fontSize: /^\d+(\.\d+)?$/.test(fontSize) ? `${fontSize}px` : fontSize },
	};
}
import EventEditForm from './event-edit-form';
import CompactList from './compact-list';
import ChangtseList from './changtse-list';
import ChangtseSettings from './changtse-settings';
import CompactColorSettings from './compact-settings';
import { formatWeekdayAbbrev } from './event-date-utils';
import {
	buildSectionStyleVars,
	createDefaultEventItem,
	normalizeEvents,
	resolveImageUrl,
} from './event-utils';
import {
	colorValueForPicker,
	getMergedPaletteEntries,
	normalizeColorForStorage,
	useThemeColorPalette,
} from '../advanced-icon/color-utils';
import type { EventColorAttribute } from './types';

import { getGutenbergColorProps } from './color-utils';

interface EditProps {
	attributes: EventAttributes;
	setAttributes: (attrs: Partial<EventAttributes>) => void;
}

function DetailIcon({ type, style, className }: { type: 'map-pin' | 'clock' | 'ticket'; style?: CSSProperties; className?: string }): JSX.Element {
	const iconClasses = ['nextora-event__detail-icon', className].filter(Boolean).join(' ');
	if (type === 'map-pin') {
		return (
			<span className={iconClasses} style={style} aria-hidden="true">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-map-pin">
					<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
					<circle cx="12" cy="10" r="3" />
				</svg>
			</span>
		);
	}
	if (type === 'clock') {
		return (
			<span className={iconClasses} style={style} aria-hidden="true">
				<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clock">
					<circle cx="12" cy="12" r="10" />
					<polyline points="12 6 12 12 16 14" />
				</svg>
			</span>
		);
	}
	return (
		<span className={iconClasses} style={style} aria-hidden="true">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-ticket">
				<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
				<path d="M13 5v2" />
				<path d="M13 17v2" />
				<path d="M13 11v2" />
			</svg>
		</span>
	);
}

const ICONS = {
	pencil:
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>',
	chevronUp:
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>',
	chevronDown:
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
	trash:
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
	plus:
		'<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
};

function InlineSvg({ name, className }: { name: keyof typeof ICONS; className?: string }): JSX.Element {
	return (
		<span
			className={className}
			dangerouslySetInnerHTML={{ __html: ICONS[name] }}
			style={{ display: 'inline-flex', alignItems: 'center' }}
		/>
	);
}

function CalendarIcon(): JSX.Element {
	return (
		<span className="nextora-event__register-icon" aria-hidden="true">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
				<path d="M8 2v4" />
				<path d="M16 2v4" />
				<rect width="18" height="18" x="3" y="4" rx="2" />
				<path d="M3 10h18" />
				<path d="M8 14h.01" />
				<path d="M12 14h.01" />
				<path d="M16 14h.01" />
				<path d="M8 18h.01" />
				<path d="M12 18h.01" />
				<path d="M16 18h.01" />
			</svg>
		</span>
	);
}

function DetailRow({
	icon,
	iconStyle,
	children,
}: {
	icon: 'map-pin' | 'clock' | 'ticket';
	iconStyle?: CSSProperties;
	children: string;
}): JSX.Element | null {
	if (!children) {
		return null;
	}
	return (
		<span className="nextora-event__detail">
			<DetailIcon type={icon} style={iconStyle} />
			{children}
		</span>
	);
}

export default function EventEdit({ attributes, setAttributes }: EditProps) {
	const [editingEventId, setEditingEventId] = useState<string | null>(null);
	const [blockIconPickerOpen, setBlockIconPickerOpen] = useState(false);
	const [animKey, setAnimKey] = useState(0);
	const triggerEditorPreview = () => setAnimKey((k) => k + 1);

	const events = normalizeEvents(attributes.events);
	const editingEvent = editingEventId
		? events.find((event) => event.id === editingEventId)
		: undefined;

	const imageIds = events.map((event) => event.imageId).filter((id) => id > 0);

	const mediaRecords = useSelect(
		(select) => {
			const { getMedia } = select('core') as {
				getMedia: (id: number) => { source_url?: string } | undefined;
			};
			return imageIds.map((id) => getMedia(id));
		},
		[imageIds.join(',')],
	);

	const mediaUrlById = new Map<number, string>();
	imageIds.forEach((id, index) => {
		const url = mediaRecords[index]?.source_url;
		if (url) {
			mediaUrlById.set(id, url);
		}
	});

	const [themeFontSizes = []] = (useSettings('typography.fontSizes') as [
		Array<{ name: string; size: number | string; slug: string }> | undefined,
	]) || [[]];

	const {
		template = 'default',
		showRegisterButton = true,
		showDate = true,
		showImage = true,
		showLocation = true,
		showTime = true,
		showDescription = true,
		registerButtonText = __('Register', 'nextora'),
		registerButtonIcon = 'calendar-days',
		template3Alternating = false,
		titleFontSize = '',
		descriptionFontSize = '',
		metaFontSize = '',
		itemGap = 8,
		cardBackgroundColor = '',
		cardBorderColor = '',
		dateBackgroundColor = '',
		dateDayColor = '',
		dateAccentColor = '',
		titleColor = '',
		metaColor = '',
		metaIconColor = '',
		registerBackgroundColor = '',
		registerTextColor = '',
		registerBorderColor = '',
		registerHoverTextColor = '',
		registerHoverBackgroundColor = '',
		registerHoverBorderColor = '',
		paginationColor = '',
		paginationActiveColor = '',
		enableScrollAnimation = true,
		enableAnimation = false,
		animationStyle = 'sequential',
		autoplay = true,
		autoplayDelay = 5000,
		loop = true,
		speed = 600,
		showArrows = false,
		showPagination = true,
		slidesPerView = 3,
		spaceBetween = 24,
		tabletSlides = 2,
		mobileSlides = 1,
		edgeFadeColor = '',
	} = attributes;

	const isAwakenur = template === 'template8';
	const isCedarbrook = template === 'cedarbrook';
	const isStillwater = template === 'stillwater';
	const isCompactPresetTemplate = isCedarbrook || isStillwater;
	const isTemplate7 = template === 'template7';
	const isTemplate5 = template === 'template5';
	const somoniTrack = useRef<HTMLDivElement>(null);
	const [somoniIndex, setSomoniIndex] = useState(0);
	const scrollSomoni = (direction: number): void => {
		const track = somoniTrack.current;
		if (!track) return;
		const slide = track.querySelector<HTMLElement>('.swiper-slide');
		track.scrollBy({ left: direction * ((slide?.offsetWidth || 0) + spaceBetween), behavior: 'auto' });
	};
	const isTemplate1 = template === 'template1' || isTemplate5;
	const isTemplate2 = template === 'template2';
	const isTemplate3 = template === 'template3';
	const isTemplate4 = template === 'template4';
	const isTemplate6 = template === 'template6';
	const normalizedTitleFontSize = normalizeFontSizeAttribute(titleFontSize);
	const normalizedDescFontSize = normalizeFontSizeAttribute(descriptionFontSize);
	const normalizedMetaFontSize = normalizeFontSizeAttribute(metaFontSize);
	const titleFontSizeProps = getGutenbergFontSizeProps(titleFontSize || (isTemplate5 ? 'medium' : ''), themeFontSizes);
	const descFontSizeProps = getGutenbergFontSizeProps(descriptionFontSize, themeFontSizes);

	const colorPalette = useThemeColorPalette();
	const lookupPalette = getMergedPaletteEntries(colorPalette);

	const blockProps = useBlockProps({
		className: [
			'nextora-event',
			'nextora-event--editor',
			isTemplate7 ? 'nextora-event--template7' : '',
			isTemplate5 ? 'nextora-event--template5' : '',
			isTemplate4 ? ['nextora-event--template4', enableAnimation ? `nextora-event--animation-${animationStyle || 'sequential'}` : ''].filter(Boolean).join(' ') : '',
			isTemplate1 ? 'nextora-event--template1 nextora-event--template1-editor' : '',
			isTemplate2 ? 'nextora-event--template2 nextora-event--template2-editor' : '',
			isTemplate3 ? 'nextora-event--template3 nextora-event--template3-editor' : '',
			(slidesPerView % 1) !== 0 ? 'has-edge-fade-desktop' : '',
			(tabletSlides % 1) !== 0 ? 'has-edge-fade-tablet' : '',
			(mobileSlides % 1) !== 0 ? 'has-edge-fade-mobile' : '',
		].filter(Boolean).join(' '),
		style: {
			...buildSectionStyleVars({
				cardBackgroundColor,
				cardBorderColor,
				dateBackgroundColor,
				dateDayColor,
				dateAccentColor,
				titleColor,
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
			}) as CSSProperties,
			...(isTemplate1 || isTemplate2 ? { '--nextora-event-editor-slides': String(slidesPerView), '--nextora-event-editor-gap': `${spaceBetween}px` } as CSSProperties : {}),
			...(isTemplate4 ? ({ '--nextora-event-item-gap': `${itemGap}px` } as CSSProperties) : {}),
			...(edgeFadeColor ? { '--nextora-event-edge-fade-color': edgeFadeColor } as CSSProperties : {}),
		},
	});

	const titleColorProps = useMemo(
		() => getGutenbergColorProps(titleColor, 'color'),
		[titleColor],
	);
	const cardBgProps = useMemo(
		() => getGutenbergColorProps(cardBackgroundColor, 'background'),
		[cardBackgroundColor],
	);
	const cardBorderProps = useMemo(
		() => getGutenbergColorProps(cardBorderColor, 'border'),
		[cardBorderColor],
	);
	const cardStyle: CSSProperties = useMemo(
		() => ({
			...cardBgProps.style,
			...cardBorderProps.style,
		}),
		[cardBgProps.style, cardBorderProps.style],
	);

	const dateBgProps = useMemo(
		() => getGutenbergColorProps(dateBackgroundColor, 'background'),
		[dateBackgroundColor],
	);
	const dateDayProps = useMemo(
		() => getGutenbergColorProps(dateDayColor, 'color'),
		[dateDayColor],
	);
	const dateMonthProps = useMemo(
		() => getGutenbergColorProps(dateAccentColor, 'color'),
		[dateAccentColor],
	);

	const metaColorProps = useMemo(
		() => getGutenbergColorProps(metaColor, 'color'),
		[metaColor],
	);
	const metaIconProps = useMemo(
		() => getGutenbergColorProps(metaIconColor, 'color'),
		[metaIconColor],
	);

	const regBgProps = useMemo(
		() => getGutenbergColorProps(registerBackgroundColor, 'background'),
		[registerBackgroundColor],
	);
	const regTextProps = useMemo(
		() => getGutenbergColorProps(registerTextColor, 'color'),
		[registerTextColor],
	);
	const regBorderProps = useMemo(
		() => getGutenbergColorProps(registerBorderColor, 'border'),
		[registerBorderColor],
	);
	const regBtnStyle: CSSProperties = useMemo(
		() => ({
			...regBgProps.style,
			...regTextProps.style,
			...regBorderProps.style,
		}),
		[regBgProps.style, regTextProps.style, regBorderProps.style],
	);

	const setThemeColor = (key: EventColorAttribute, value: string | undefined): void => {
		setAttributes({
			[key]: normalizeColorForStorage(value, lookupPalette),
		});
	};

	const colorSettings = useMemo(
		() => [
			{
				value: colorValueForPicker(cardBackgroundColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('cardBackgroundColor', v),
				label: __('Card background', 'nextora'),
			},
			{
				value: colorValueForPicker(cardBorderColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('cardBorderColor', v),
				label: __('Card border', 'nextora'),
			},
			{
				value: colorValueForPicker(dateBackgroundColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('dateBackgroundColor', v),
				label: __('Date badge background', 'nextora'),
			},
			{
				value: colorValueForPicker(dateDayColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('dateDayColor', v),
				label: __('Date day number', 'nextora'),
			},
			{
				value: colorValueForPicker(dateAccentColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('dateAccentColor', v),
				label: __('Date label', 'nextora'),
			},
			{
				value: colorValueForPicker(titleColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('titleColor', v),
				label: __('Event title', 'nextora'),
			},
			{
				value: colorValueForPicker(metaColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('metaColor', v),
				label: __('Details text', 'nextora'),
			},
			{
				value: colorValueForPicker(metaIconColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('metaIconColor', v),
				label: __('Details icons', 'nextora'),
			},
			{
				value: colorValueForPicker(registerBackgroundColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('registerBackgroundColor', v),
				label: __('Register background', 'nextora'),
			},
			{
				value: colorValueForPicker(registerTextColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('registerTextColor', v),
				label: __('Register text', 'nextora'),
			},
			{
				value: colorValueForPicker(registerBorderColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('registerBorderColor', v),
				label: __('Register border', 'nextora'),
			},
			{
				value: colorValueForPicker(registerHoverTextColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('registerHoverTextColor', v),
				label: __('Register hover text', 'nextora'),
			},
			{
				value: colorValueForPicker(registerHoverBackgroundColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) =>
					setThemeColor('registerHoverBackgroundColor', v),
				label: __('Register hover background', 'nextora'),
			},
			{
				value: colorValueForPicker(registerHoverBorderColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) =>
					setThemeColor('registerHoverBorderColor', v),
				label: __('Register hover border', 'nextora'),
			},
			{
				value: colorValueForPicker(paginationColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('paginationColor', v),
				label: __('Pagination dot', 'nextora'),
			},
			{
				value: colorValueForPicker(paginationActiveColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('paginationActiveColor', v),
				label: __('Active pagination', 'nextora'),
			},
			{
				value: colorValueForPicker(edgeFadeColor, colorPalette, lookupPalette),
				onChange: (v: string | undefined) => setThemeColor('edgeFadeColor', v),
				label: __('Edge fade color', 'nextora'),
			},
		],
		[
			colorPalette,
			lookupPalette,
			cardBackgroundColor,
			cardBorderColor,
			dateBackgroundColor,
			dateDayColor,
			dateAccentColor,
			titleColor,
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
			edgeFadeColor,
		],
	);

	const setEvents = (next: EventItem[]): void => {
		setAttributes({ events: next });
	};

	const patchEvent = (id: string, patch: Partial<EventItem>): void => {
		setEvents(events.map((event) => (event.id === id ? { ...event, ...patch } : event)));
	};

	const addEvent = (): void => {
		const newEvent = createDefaultEventItem(__('Register', 'nextora'), {
			title: __('Community fundraiser', 'nextora'),
			location: __('Main venue', 'nextora'),
			price: __('Free', 'nextora'),
		});
		setEvents([...events, newEvent]);
		setEditingEventId(newEvent.id);
	};

	const removeEvent = (id: string): void => {
		if (events.length <= 1) {
			return;
		}
		setEvents(events.filter((event) => event.id !== id));
		if (editingEventId === id) {
			setEditingEventId(null);
		}
	};

	const moveEvent = (id: string, delta: number): void => {
		const index = events.findIndex((event) => event.id === id);
		const target = index + delta;
		if (index < 0 || target < 0 || target >= events.length) {
			return;
		}
		const next = [...events];
		const tmp = next[index];
		next[index] = next[target];
		next[target] = tmp;
		setEvents(next);
	};

	const openEventEditor = (id: string): void => {
		setEditingEventId(id);
	};

	return (
		<>
			<InspectorControls>
				<PanelBody title={__('Template', 'nextora')} initialOpen>
					<SelectControl
						label={__('Layout template', 'nextora')}
						value={template as 'default' | 'template1' | 'template2' | 'template3' | 'template4' | 'template5' | 'template6' | 'template7' | 'cedarbrook' | 'stillwater' | 'template8'}
						options={[
							{ label: __('Default — List', 'nextora'), value: 'default' as const },
							{ label: __('Template 1 — Slider', 'nextora'), value: 'template1' as const },
							{ label: __('Template 2 — Event cards', 'nextora'), value: 'template2' as const },
							{ label: __('Template 3 — Editorial list', 'nextora'), value: 'template3' as const },
							{ label: __('Template 4 — Compact List', 'nextora'), value: 'template4' },
							{ label: __('Template 5 — Somoni Card Slider', 'nextora'), value: 'template5' },
							{ label: __('Template 6 — Changtse List', 'nextora'), value: 'template6' },
							{ label: __('Template 7 — Taboche Editorial Row', 'nextora'), value: 'template7' },
							{ label: __('Template 8 - Gracewell', 'nextora'), value: 'template8' },
							{ label: __('Cedarbrook', 'nextora'), value: 'cedarbrook' },
							{ label: __('Stillwater', 'nextora'), value: 'stillwater' },
						]}
						onChange={(value: string) => setAttributes({ template: value })}
					/>
				</PanelBody>

				<PanelBody title={__('Events', 'nextora')} initialOpen>
					{events.length === 0 && (
						<p className="components-base-control__help" style={{ marginBottom: '8px' }}>
							{__('No events yet. Click "Add event" to create one.', 'nextora')}
						</p>
					)}
					{events.map((event, index) => {
						const imageUrl = resolveImageUrl(event, mediaUrlById);
						return (
							<div
								key={event.id}
								style={{
									display: 'flex',
									alignItems: 'center',
									gap: '6px',
									marginBottom: '6px',
									padding: '6px 8px',
									background: '#f9f9f9',
									border: '1px solid #ddd',
									borderRadius: '4px',
								}}
							>
								<div
									style={{
										flex: 1,
										display: 'flex',
										alignItems: 'center',
										gap: '8px',
										overflow: 'hidden',
										minWidth: 0,
									}}
								>
									{imageUrl ? (
										<img
											src={imageUrl}
											alt=""
											style={{
												width: '32px',
												height: '24px',
												objectFit: 'cover',
												borderRadius: '2px',
												flexShrink: 0,
											}}
										/>
									) : null}
									<span
										style={{
											overflow: 'hidden',
											textOverflow: 'ellipsis',
											whiteSpace: 'nowrap',
											fontSize: '12px',
											lineHeight: '1.4',
											fontWeight: 500,
										}}
									>
										{event.title || sprintf(__('Event %d', 'nextora'), index + 1)}
									</span>
								</div>
								<Button
									icon={<InlineSvg name="pencil" />}
									label={__('Edit', 'nextora')}
									onClick={() => openEventEditor(event.id)}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="chevronUp" />}
									label={__('Move up', 'nextora')}
									onClick={() => moveEvent(event.id, -1)}
									disabled={index === 0}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="chevronDown" />}
									label={__('Move down', 'nextora')}
									onClick={() => moveEvent(event.id, 1)}
									disabled={index >= events.length - 1}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="trash" />}
									label={__('Remove', 'nextora')}
									onClick={() => removeEvent(event.id)}
									disabled={events.length <= 1}
									isSmall
									isDestructive
								/>
							</div>
						);
					})}
					<Button
						variant="secondary"
						onClick={addEvent}
						icon={<InlineSvg name="plus" />}
						style={{ width: '100%', justifyContent: 'center', marginTop: events.length > 0 ? '4px' : '0' }}
					>
						{__('Add event', 'nextora')}
					</Button>
				</PanelBody>

				{isCompactPresetTemplate && <CedarbrookSettings attributes={attributes} setAttributes={setAttributes} />}
				{isAwakenur && <AwakenurSettings attributes={attributes} setAttributes={setAttributes} />}
				{isAwakenur && <CardAnimationSettings attributes={attributes} setAttributes={setAttributes} />}
				{!isCompactPresetTemplate && !isAwakenur && !isTemplate5 && !isTemplate6 && !isTemplate7 && <PanelBody title={__('Settings', 'nextora')} initialOpen={isTemplate4}>
					{isTemplate4 ? (
						<>
							<RangeControl
								label={__('Item gap (px)', 'nextora')}
								value={itemGap}
								onChange={(value) => setAttributes({ itemGap: value ?? 8 })}
								min={0}
								max={60}
								step={1}
							/>
							<ToggleControl
								label={__('Show date badge', 'nextora')}
								checked={showDate !== false}
								onChange={(value: boolean) => setAttributes({ showDate: value })}
							/>
							<ToggleControl
								label={__('Show image', 'nextora')}
								checked={showImage !== false}
								onChange={(value: boolean) => setAttributes({ showImage: value })}
							/>
							<ToggleControl
								label={__('Show location', 'nextora')}
								checked={showLocation !== false}
								onChange={(value: boolean) => setAttributes({ showLocation: value })}
							/>
							<ToggleControl
								label={__('Show time', 'nextora')}
								checked={showTime !== false}
								onChange={(value: boolean) => setAttributes({ showTime: value })}
							/>
							<ToggleControl
								label={__('Show description', 'nextora')}
								checked={showDescription !== false}
								onChange={(value: boolean) => setAttributes({ showDescription: value })}
							/>
							<ToggleControl
								label={__('Show event arrow', 'nextora')}
								checked={showRegisterButton !== false}
								onChange={(value: boolean) => setAttributes({ showRegisterButton: value })}
							/>
						</>
					) : (
						<>
							<ToggleControl
								label={__('Show register button', 'nextora')}
								checked={showRegisterButton !== false}
								onChange={(value: boolean) => setAttributes({ showRegisterButton: value })}
							/>
							{showRegisterButton !== false ? (
								<div style={{ marginTop: '12px', marginBottom: '16px' }}>
									<BaseControl
										label={__('Default register button icon', 'nextora')}
										help={__('Default icon displayed before the button in Template 1 cards.', 'nextora')}
									>
										<div
											style={{
												display: 'flex',
												alignItems: 'center',
												gap: '8px',
												marginTop: '6px',
												flexWrap: 'wrap',
											}}
										>
											<Button
												variant="secondary"
												onClick={() => setBlockIconPickerOpen(true)}
											>
												{__('Choose icon', 'nextora')}
											</Button>
											<div
												style={{
													display: 'inline-flex',
													alignItems: 'center',
													gap: '6px',
													padding: '3px 8px',
													background: '#f0f0f1',
													borderRadius: '4px',
												}}
											>
												<EventButtonIcon iconName={registerButtonIcon || 'calendar-days'} size={16} />
												<code style={{ fontSize: '12px', background: 'transparent' }}>
													{registerButtonIcon || 'calendar-days'}
												</code>
											</div>
										</div>
									</BaseControl>
									{blockIconPickerOpen ? (
										<IconPicker
											currentIcon={registerButtonIcon || 'calendar-days'}
											onSelect={(iconName) => {
												setAttributes({ registerButtonIcon: iconName });
												setBlockIconPickerOpen(false);
											}}
											onClose={() => setBlockIconPickerOpen(false)}
										/>
									) : null}
								</div>
							) : null}
							{isTemplate3 ? (
								<ToggleControl
									label={__('Alternate image and content', 'nextora')}
									help={__('Place the image left on odd items and right on even items.', 'nextora')}
									checked={template3Alternating}
									onChange={(value: boolean) => setAttributes({ template3Alternating: value })}
								/>
							) : null}
						</>
					)}
				</PanelBody>

				}
				{isCompactPresetTemplate || isAwakenur ? null : isTemplate6 ? <ChangtseSettings attributes={attributes} setAttributes={setAttributes} /> : isTemplate7 ? <TabocheSettings attributes={attributes} setAttributes={setAttributes} /> : isTemplate5 ? <SomoniSettings attributes={attributes} setAttributes={setAttributes} /> : isTemplate4 ? <CompactColorSettings attributes={attributes} setAttributes={setAttributes} /> : <PanelColorSettings enableAlpha title={__('Colors', 'nextora')} colorSettings={colorSettings} />}

				{isTemplate4 && (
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
							onChange={(value: boolean) => {
								setAttributes({ enableAnimation: value });
								if (value) {
									triggerEditorPreview();
								}
							}}
						/>
						{enableAnimation && (
							<>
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
									onChange={(value: string) => {
										setAttributes({
											animationStyle: value as 'sequential' | 'default',
										});
										triggerEditorPreview();
									}}
									help={__(
										'Default: all items fade up together. Sequential: cards appear one by one with a gentle upward motion.',
										'nextora',
									)}
								/>
								<Button
									variant="secondary"
									onClick={triggerEditorPreview}
									style={{
										width: '100%',
										justifyContent: 'center',
										marginTop: '8px',
									}}
								>
									{__('▶ Replay Animation', 'nextora')}
								</Button>
							</>
						)}
					</PanelBody>
				)}

				{!isCompactPresetTemplate && !isAwakenur && !isTemplate6 && !isTemplate5 && <PanelBody title={__('Typography', 'nextora')} initialOpen={isTemplate3 || isTemplate4}>
					<BaseControl
						label={__('Card title font size', 'nextora')}
						id="nextora-event-title-font-size"
						help={template === 'template4' ? __('Default: 14px for Compact List.', 'nextora') : __('Default inherits global heading size.', 'nextora')}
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
					{isTemplate4 && (
						<BaseControl
							label={__('Meta font size (Location & Time)', 'nextora')}
							id="nextora-event-meta-font-size"
							help={__('Default: 12px for Compact List.', 'nextora')}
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
						id="nextora-event-description-font-size"
						help={template === 'template4' ? __('Default: 12px for Compact List.', 'nextora') : __('Default inherits global body size.', 'nextora')}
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
				{!isCompactPresetTemplate && !isAwakenur && !isTemplate1 && !isTemplate2 && !isTemplate4 ? (
					<PanelBody title={__('Animation', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Animate on scroll', 'nextora')}
							help={__(
								'Fade or move content in when it enters the viewport. Disabled automatically when the visitor prefers reduced motion.',
								'nextora',
							)}
							checked={enableScrollAnimation !== false}
							onChange={(value: boolean) => setAttributes({ enableScrollAnimation: value })}
						/>
					</PanelBody>
				) : null}

				{isTemplate1 || isTemplate2 ? (
					<PanelBody title={__('Slider', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Autoplay', 'nextora')}
							checked={autoplay !== false}
							onChange={(value: boolean) => setAttributes({ autoplay: value })}
						/>
						{autoplay !== false ? (
							<RangeControl
								label={__('Autoplay delay (ms)', 'nextora')}
								value={autoplayDelay}
								onChange={(value: number | undefined) =>
									setAttributes({ autoplayDelay: value ?? 5000 })
								}
								min={2000}
								max={15000}
								step={500}
							/>
						) : null}
						<ToggleControl
							label={__('Loop', 'nextora')}
							checked={loop !== false}
							onChange={(value: boolean) => setAttributes({ loop: value })}
						/>
						<RangeControl
							label={__('Speed (ms)', 'nextora')}
							value={speed}
							onChange={(value: number | undefined) =>
								setAttributes({ speed: value ?? 600 })
							}
							min={200}
							max={2000}
							step={100}
						/>
						<RangeControl
							label={__('Slides per view', 'nextora')}
							value={slidesPerView}
							onChange={(value: number | undefined) =>
								setAttributes({ slidesPerView: value !== undefined ? Math.round(value * 100) / 100 : 3 })
							}
							min={1}
							max={6}
							step={0.1}
							help={__('Desktop columns.', 'nextora')}
						/>
						<RangeControl
							label={__('Tablet slides', 'nextora')}
							value={tabletSlides}
							onChange={(value: number | undefined) =>
								setAttributes({ tabletSlides: value !== undefined ? Math.round(value * 100) / 100 : 2 })
							}
							min={1}
							max={4}
							step={0.1}
						/>
						<RangeControl
							label={__('Mobile slides', 'nextora')}
							value={mobileSlides}
							onChange={(value: number | undefined) =>
								setAttributes({ mobileSlides: value !== undefined ? Math.round(value * 100) / 100 : 1 })
							}
							min={1}
							max={3}
							step={0.1}
						/>
						<RangeControl
							label={__('Space between (px)', 'nextora')}
							value={spaceBetween}
							onChange={(value: number | undefined) =>
								setAttributes({ spaceBetween: value ?? 24 })
							}
							min={0}
							max={60}
							step={4}
						/>
						<ToggleControl
							label={__('Show pagination', 'nextora')}
							checked={showPagination !== false}
							onChange={(value: boolean) => setAttributes({ showPagination: value })}
						/>
						<ToggleControl
							label={__('Show arrows', 'nextora')}
							checked={showArrows === true}
							onChange={(value: boolean) => setAttributes({ showArrows: value })}
						/>
					</PanelBody>
				) : null}
			</InspectorControls>

			{editingEvent ? (
				<Modal
					className="nextora-event__event-modal"
					title={
						editingEvent.title
							? sprintf(__('Edit event: %s', 'nextora'), editingEvent.title)
							: __('Edit event', 'nextora')
					}
					onRequestClose={() => setEditingEventId(null)}
					shouldCloseOnClickOutside={false}
					headerActions={
						<div className="nextora-event__event-modal-header-actions">
							<Button
								size="compact"
								variant="primary"
								onClick={() => setEditingEventId(null)}
							>
								{__('Done', 'nextora')}
							</Button>
						</div>
					}
				>
						<EventEditForm
							event={editingEvent}
							imageUrl={resolveImageUrl(editingEvent, mediaUrlById)}
							showEditorialFields={isTemplate3}
							showDescription={isCompactPresetTemplate || isTemplate2 || isTemplate3 || isTemplate4 || isTemplate5}
							compact={isTemplate4}
							changtse={isTemplate6}
							onPatch={(patch) => patchEvent(editingEvent.id, patch)}
					/>
				</Modal>
			) : null}

			<div {...blockProps}>
				<div className="nextora-event__inner">
					{isCompactPresetTemplate || isAwakenur ? (
						<ServerSideRender
							block="nextora/event"
							attributes={attributes as unknown as Record<string, unknown>}
							httpMethod="POST"
						/>
					) : isTemplate6 ? (
						<ChangtseList attributes={attributes} events={events.map((event) => ({ ...event, imageUrl: resolveImageUrl(event, mediaUrlById) || '' }))} onEdit={openEventEditor} />
					) : isTemplate7 ? (
						<TabocheList attributes={attributes} events={events} onEdit={openEventEditor} />
					) : isTemplate4 ? (
						<CompactList key={animKey} attributes={attributes} events={events.map((event) => ({ ...event, imageUrl: event.imageId > 0 ? (mediaUrlById.get(event.imageId) || event.imageUrl) : event.imageUrl }))} onEdit={openEventEditor} />
					) : isTemplate5 ? (
						<div className="nextora-event__carousel-root">
							<div className="swiper nextora-event__swiper"><div className="swiper-wrapper" ref={somoniTrack} onScroll={() => {
								const track = somoniTrack.current;
								const slide = track?.querySelector<HTMLElement>('.swiper-slide');
								if (track && slide) setSomoniIndex(Math.round(track.scrollLeft / (slide.offsetWidth + spaceBetween)));
							}}>
								{events.map((event) => {
									const time = event.time.trim().replace(/\s*(AM|PM)$/i, '');
									const period = event.time.match(/(AM|PM)$/i)?.[1] || '';
									return <div key={event.id} className="swiper-slide"><article className={['nextora-event-somoni', cardBgProps.className].filter(Boolean).join(' ')} style={cardStyle}>
										<button type="button" className="nextora-event__item-edit" onClick={() => openEventEditor(event.id)}>{__('Edit event', 'nextora')}</button>
										{attributes.showImage !== false ? <div className="nextora-event-somoni__image"><img src={resolveImageUrl(event, mediaUrlById)} alt={event.imageAlt || event.title} /></div> : null}
										<div className="nextora-event-somoni__content">
											<div className="nextora-event-somoni__badge">
												{attributes.showDate !== false ? <div className={['nextora-event-somoni__date', dateBgProps.className].filter(Boolean).join(' ')} style={dateBgProps.style}><b className={dateDayProps.className} style={dateDayProps.style}>{event.day}</b><span className={dateMonthProps.className} style={dateMonthProps.style}>{event.month}</span></div> : null}
												{attributes.showTime !== false && time ? <div className="nextora-event-somoni__time"><b>{time}</b>{period ? <span>{period}</span> : null}</div> : null}
											</div>
											<h4 className={['nextora-event-somoni__title', titleFontSizeProps.className, titleColorProps.className].filter(Boolean).join(' ')} style={{ ...titleColorProps.style, ...titleFontSizeProps.style }}>{event.title}</h4>
											{attributes.showDescription !== false && event.description ? <p className={['nextora-event-somoni__description', descFontSizeProps.className || 'has-small-font-size', getGutenbergColorProps(attributes.compactDescriptionColor || '', 'color').className].join(' ')} style={{ ...descFontSizeProps.style, ...getGutenbergColorProps(attributes.compactDescriptionColor || '', 'color').style }}>{event.description}</p> : null}
											{showRegisterButton ? <span className={['nextora-event-somoni__link', regTextProps.className].join(' ')} style={regTextProps.style}>{event.registerLabel || registerButtonText || __('Join with us', 'nextora')}<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></span> : null}
										</div>
									</article></div>;
								})}
							</div></div>
							{showArrows && events.length > 1 ? <>
								<button type="button" className="nextora-event__arrow nextora-event__arrow--prev" aria-label={__('Previous events', 'nextora')} onClick={() => scrollSomoni(-1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button>
								<button type="button" className="nextora-event__arrow nextora-event__arrow--next" aria-label={__('Next events', 'nextora')} onClick={() => scrollSomoni(1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></button>
							</> : null}
							{showPagination && events.length > 1 ? <div className="nextora-event__pagination swiper-pagination" aria-hidden="true">{events.map((event, i) => <span key={event.id} className={`swiper-pagination-bullet${i === somoniIndex ? ' swiper-pagination-bullet-active' : ''}`} />)}</div> : null}
						</div>
					) : isTemplate1 ? (
						<div className="swiper nextora-event__swiper">
							<div className="swiper-wrapper">
								{events.map((event) => {
									const imageUrl = resolveImageUrl(event, mediaUrlById);
									const registerLabel =
										event.registerLabel.trim() !== ''
											? event.registerLabel
											: registerButtonText || __('Register', 'nextora');
									const displayDay = event.day.trim() !== '' ? event.day : '01';
									const displayMonth =
										event.month.trim() !== '' ? event.month : __('Jan', 'nextora');
									const displayLocation =
										event.location.trim() !== '' ? event.location : __('Main venue', 'nextora');
									const displayTime =
										event.time.trim() !== '' ? event.time : __('10:00 AM', 'nextora');
									const displayPrice =
										event.price.trim() !== '' ? event.price : __('Free', 'nextora');

									return (
										<div key={event.id} className="swiper-slide">
											<article className={['nextora-event__card', 'nextora-event__card--editable', cardBgProps.className].filter(Boolean).join(' ')} style={cardStyle}>
												<button
													type="button"
													className="nextora-event__item-edit"
													onClick={() => openEventEditor(event.id)}
												>
													{__('Edit event', 'nextora')}
												</button>

												<div className="nextora-event__card-thumb">
													<div className={['nextora-event__date', dateBgProps.className].filter(Boolean).join(' ')} style={dateBgProps.style}>
														<b className={['nextora-event__date-day', dateDayProps.className].filter(Boolean).join(' ')} style={dateDayProps.style}>{displayDay}</b>
														<span className={['nextora-event__date-month', dateMonthProps.className].filter(Boolean).join(' ')} style={dateMonthProps.style}>{displayMonth}</span>
													</div>
													{imageUrl ? (
														<img
															src={imageUrl}
															alt=""
															className={`nextora-event__thumb-img${event.imageId === 0 && !event.imageUrl
																	? ' nextora-event__thumb-img--placeholder'
																	: ''
																}`}
														/>
													) : null}
												</div>

												<div className="nextora-event__card-info">
													<h4 className={['nextora-event__title', titleFontSizeProps.className, titleColorProps.className].filter(Boolean).join(' ')} style={{ ...titleColorProps.style, ...titleFontSizeProps.style }}>
														{event.title || __('Community fundraiser', 'nextora')}
													</h4>
													<div className={['nextora-event__details', metaColorProps.className].filter(Boolean).join(' ')} style={metaColorProps.style}>
														<DetailRow icon="map-pin" iconStyle={metaIconProps.style}>{displayLocation}</DetailRow>
														<DetailRow icon="clock" iconStyle={metaIconProps.style}>{displayTime}</DetailRow>
														<DetailRow icon="ticket" iconStyle={metaIconProps.style}>{displayPrice}</DetailRow>
													</div>

													{showRegisterButton ? (
														<button
															type="button"
															className={['nextora-event__register-card', 'nextora-event__register-card--static', 'wp-element-button', regBgProps.className, regTextProps.className].filter(Boolean).join(' ')}
															style={{ ...regBtnStyle, cursor: 'pointer' }}
															onClick={(e) => {
																e.stopPropagation();
																openEventEditor(event.id);
															}}
															title={__('Click to edit event & button settings', 'nextora')}
														>
															<EventButtonIcon
																iconName={
																	event.buttonIcon ||
																	event.registerButtonIcon ||
																	registerButtonIcon ||
																	'calendar-days'
																}
															/>
															<span className="nextora-event__register-label">{registerLabel}</span>
														</button>
													) : null}
												</div>
											</article>
										</div>
									);
								})}
							</div>
						</div>
					) : isTemplate2 ? (
						<div className="nextora-event__carousel-root">
						<div className="swiper nextora-event__swiper">
						<div className="swiper-wrapper">
							{events.map((event) => {
								const imageUrl = resolveImageUrl(event, mediaUrlById);
								const registerLabel = event.registerLabel.trim() || registerButtonText || __('Register', 'nextora');
								return (
									<div key={event.id} className="swiper-slide">
										<article className={['nextora-event__template2-card', 'nextora-event__template2-card--editable', cardBgProps.className].filter(Boolean).join(' ')} style={cardStyle}>
											<button type="button" className="nextora-event__item-edit" onClick={() => openEventEditor(event.id)}>
												{__('Edit event', 'nextora')}
											</button>
											<div className="nextora-event__template2-media">
												{imageUrl ? <img src={imageUrl} alt="" className="nextora-event__thumb-img" /> : null}
												<div className={['nextora-event__template2-date', dateBgProps.className].filter(Boolean).join(' ')} style={dateBgProps.style}>
													<b className={dateDayProps.className || undefined} style={dateDayProps.style}>{event.day || '01'}</b>
													<span className={dateMonthProps.className || undefined} style={dateMonthProps.style}>{event.month || __('Jan', 'nextora')}</span>
												</div>
											</div>
											<div className="nextora-event__template2-content">
												<h4 className={['nextora-event__template2-title', titleFontSizeProps.className, titleColorProps.className].filter(Boolean).join(' ')} style={{ ...titleColorProps.style, ...titleFontSizeProps.style }}>{event.title || __('Community fundraiser', 'nextora')}</h4>
												{event.description ? <p className={['nextora-event__template2-desc', descFontSizeProps.className].filter(Boolean).join(' ')} style={descFontSizeProps.style}>{event.description}</p> : null}
												<div className="nextora-event__template2-footer">
													<div className={['nextora-event__template2-details', metaColorProps.className].filter(Boolean).join(' ')} style={metaColorProps.style}>
														<span className="nextora-event__template2-meta">
															<DetailIcon type="clock" style={metaIconProps.style} />
															<span>{event.time || __('10:00 AM', 'nextora')}</span>
														</span>
														<span className="nextora-event__template2-meta">
															<DetailIcon type="map-pin" style={metaIconProps.style} />
															<span>{event.location || __('Main venue', 'nextora')}</span>
														</span>
													</div>
													{showRegisterButton ? (
														<span className={['nextora-event__template2-action', 'wp-element-button', regBgProps.className, regTextProps.className].filter(Boolean).join(' ')} style={regBtnStyle} aria-hidden="true">
															<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
																<path d="M5 12h14" />
																<path d="m12 5 7 7-7 7" />
															</svg>
														</span>
													) : null}
												</div>
											</div>
										</article>
									</div>
								);
							})}
						</div>
						</div>
						</div>
					) : isTemplate3 ? (
						<div className={['nextora-event__template3-list', template3Alternating ? 'nextora-event__template3-list--alternating' : ''].filter(Boolean).join(' ')} aria-label={__('Events', 'nextora')}>
							{events.map((event) => {
								const imageUrl = resolveImageUrl(event, mediaUrlById);
								const registerLabel = event.registerLabel.trim() || __('Register', 'nextora');
								return (
								<article key={event.id} className={['nextora-event__template3-item', 'nextora-event__template3-item--editable', cardBgProps.className].filter(Boolean).join(' ')} style={cardStyle}>
									<button type="button" className="nextora-event__item-edit" onClick={() => openEventEditor(event.id)}>
										{__('Edit event', 'nextora')}
									</button>
									<div className="nextora-event__template3-date-frame"><div className={['nextora-event__template3-date', dateBgProps.className].filter(Boolean).join(' ')} style={dateBgProps.style}><span className={dateMonthProps.className || undefined} style={dateMonthProps.style}>{event.month || __('Jan', 'nextora')}</span><b className={dateDayProps.className || undefined} style={dateDayProps.style}>{event.day || '01'}</b><small className={dateMonthProps.className || undefined} style={dateMonthProps.style}>{formatWeekdayAbbrev(event.day, event.month, event.year) || __('Mon', 'nextora')}</small></div></div>
									<div className="nextora-event__template3-content">
										<div className="nextora-event__template3-category">{event.category || __('Upcoming event', 'nextora')}</div>
										<h4 className={['nextora-event__template3-title', titleFontSizeProps.className, titleColorProps.className].filter(Boolean).join(' ')} style={{ ...titleColorProps.style, ...titleFontSizeProps.style }}>{event.title || __('Community fundraiser', 'nextora')}</h4>
										<div className={['nextora-event__template3-meta', metaColorProps.className].filter(Boolean).join(' ')} style={metaColorProps.style}><DetailRow icon="clock" iconStyle={metaIconProps.style}>{event.time || __('Time TBC', 'nextora')}</DetailRow><DetailRow icon="map-pin" iconStyle={metaIconProps.style}>{event.location || __('Location TBC', 'nextora')}</DetailRow></div>
										{event.description ? <p className={['nextora-event__template3-description', descFontSizeProps.className].filter(Boolean).join(' ')} style={descFontSizeProps.style}>{event.description}</p> : null}
										{showRegisterButton ? (
											<span className={['nextora-event__template3-register', 'nextora-event__template3-register--static', regBgProps.className, regTextProps.className].filter(Boolean).join(' ')} style={regBtnStyle}>
												{registerLabel}
												<span className="nextora-event__template3-register-icon" aria-hidden="true">
													<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-right" aria-hidden="true" focusable="false">
														<path d="M5 12h14" />
														<path d="m12 5 7 7-7 7" />
													</svg>
												</span>
											</span>
										) : null}
									</div>
									<div className="nextora-event__template3-media">{imageUrl ? <img src={imageUrl} alt="" /> : null}</div>
								</article>
								);
							})}
						</div>
					) : (
						<ul className="nextora-event__list" aria-label={__('Events', 'nextora')}>
							{events.map((event) => {
								const imageUrl = resolveImageUrl(event, mediaUrlById);
								const registerLabel =
									event.registerLabel.trim() !== ''
										? event.registerLabel
										: registerButtonText || __('Register', 'nextora');
								const displayDay = event.day.trim() !== '' ? event.day : '01';
								const displayMonth =
									event.month.trim() !== '' ? event.month : __('Jan', 'nextora');
								const displayLocation =
									event.location.trim() !== '' ? event.location : __('Main venue', 'nextora');
								const displayTime =
									event.time.trim() !== '' ? event.time : __('10:00 AM', 'nextora');
								const displayPrice =
									event.price.trim() !== '' ? event.price : __('Free', 'nextora');

								return (
									<li key={event.id} className="nextora-event__item-wrap">
										<article className={['nextora-event__item', 'nextora-event__item--editable', cardBgProps.className].filter(Boolean).join(' ')} style={cardStyle}>
											<button
												type="button"
												className="nextora-event__item-edit"
												onClick={() => openEventEditor(event.id)}
											>
												{__('Edit event', 'nextora')}
											</button>

											<div className={['nextora-event__date', dateBgProps.className].filter(Boolean).join(' ')} style={dateBgProps.style}>
												<b className={['nextora-event__date-day', dateDayProps.className].filter(Boolean).join(' ')} style={dateDayProps.style}>{displayDay}</b>
												<span className={['nextora-event__date-month', dateMonthProps.className].filter(Boolean).join(' ')} style={dateMonthProps.style}>{displayMonth}</span>
											</div>

											<div className="nextora-event__thumb">
												{imageUrl ? (
													<img
														src={imageUrl}
														alt=""
														className={`nextora-event__thumb-img${event.imageId === 0 && !event.imageUrl
																? ' nextora-event__thumb-img--placeholder'
																: ''
															}`}
													/>
												) : null}
											</div>

											<div className="nextora-event__info">
												<h4 className={['nextora-event__title', titleFontSizeProps.className, titleColorProps.className].filter(Boolean).join(' ')} style={{ ...titleColorProps.style, ...titleFontSizeProps.style }}>
													{event.title || __('Community fundraiser', 'nextora')}
												</h4>
												<div className={['nextora-event__details', metaColorProps.className].filter(Boolean).join(' ')} style={metaColorProps.style}>
													<DetailRow icon="map-pin" iconStyle={metaIconProps.style}>{displayLocation}</DetailRow>
													<DetailRow icon="clock" iconStyle={metaIconProps.style}>{displayTime}</DetailRow>
													<DetailRow icon="ticket" iconStyle={metaIconProps.style}>{displayPrice}</DetailRow>
												</div>
											</div>

											{showRegisterButton ? (
												<span className={['nextora-event__register', 'nextora-event__register--static', 'wp-element-button', regBgProps.className, regTextProps.className].filter(Boolean).join(' ')} style={regBtnStyle}>
													<span className="nextora-event__register-label">{registerLabel}</span>
													<span
														className="nextora-event__register-icon"
														aria-hidden="true"
													>
														<svg
															viewBox="0 0 24 24"
															fill="none"
															stroke="currentColor"
															strokeWidth="2"
															strokeLinecap="round"
															strokeLinejoin="round"
															className="lucide lucide-arrow-right"
														>
															<path d="M5 12h14" />
															<path d="m12 5 7 7-7 7" />
														</svg>
													</span>
												</span>
											) : null}
										</article>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			</div>
		</>
	);
}
