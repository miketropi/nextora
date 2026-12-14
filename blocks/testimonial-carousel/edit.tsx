// @ts-nocheck
import type { CSSProperties } from 'react';
import { Fragment, useState, useCallback } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	InspectorControls,
	MediaUpload,
	MediaUploadCheck,
	PanelColorSettings,
	RichText,
	useBlockProps,
	FontSizePicker,
	useSetting,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	Modal,
	PanelBody,
	RangeControl,
	SelectControl,
	TextareaControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import type {
	TestimonialCarouselAttributes,
	TestimonialItem,
	TrustAvatar,
} from './types';
import { TESTIMONIAL_CAROUSEL_MEDIA_TYPES } from './types';
import {
	buildSectionStyleVars,
	getTemplateDefaultAttributes,
	createTestimonialId,
	normalizeTestimonials,
	normalizeTrustAvatars,
	resolveAuthorPhotoUrl,
	resolveTrustAvatarUrl,
} from './testimonial-utils';
import {
	normalizeColorForStorage,
	colorValueForPicker,
	useThemeColorPalette,
	getTestimonialColorProps,
} from './color-utils';
import { useFontFamilyOptions } from '../box-icon/font-family-utils';
import { ChevronLeftIcon, ChevronRightIcon, StarRating, TopIconSvg } from './icons';

interface EditProps {
	attributes: TestimonialCarouselAttributes;
	setAttributes: (attrs: Partial<TestimonialCarouselAttributes>) => void;
}

interface WPMedia {
	id?: number;
	url?: string;
	alt?: string;
}

const templateStyleOptions = [
	{ label: __('Default', 'nextora'), value: 'default' },
	{ label: __('Template 1', 'nextora'), value: 'template-1' },
	{ label: __('Template 2 – Ampato', 'nextora'), value: 'template-2' },
];

const iconTypeOptions = [
	{ label: __('Sparkle', 'nextora'), value: 'sparkle' },
	{ label: __('Quote', 'nextora'), value: 'quote' },
	{ label: __('Star', 'nextora'), value: 'star' },
	{ label: __('Heart', 'nextora'), value: 'heart' },
	{ label: __('Custom SVG', 'nextora'), value: 'custom-svg' },
];

const effectOptions = [
	{ label: __('Fade', 'nextora'), value: 'fade' },
	{ label: __('Slide', 'nextora'), value: 'slide' },
];

const arrowPositionOptions = [
	{ label: __('Below dots', 'nextora'), value: 'below-dots' },
	{ label: __('Sides', 'nextora'), value: 'sides' },
];

const trustPositionOptions = [
	{ label: __('Below quote', 'nextora'), value: 'below-quote' },
	{ label: __('Above dots', 'nextora'), value: 'above-dots' },
	{ label: __('Bottom', 'nextora'), value: 'bottom' },
];

const avatarFallbackOptions = [
	{ label: __('Initials', 'nextora'), value: 'initials' },
	{ label: __('User icon', 'nextora'), value: 'icon' },
	{ label: __('None', 'nextora'), value: 'none' },
];

const ICONS = {
	pencil: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>',
	chevronUp: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>',
	chevronDown: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
	trash: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
	plus: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
};

function InlineSvg({ name, className }: { name: keyof typeof ICONS; className?: string }) {
	return (
		<span
			className={className}
			dangerouslySetInnerHTML={{ __html: ICONS[name] }}
			style={{ display: 'inline-flex', alignItems: 'center' }}
		/>
	);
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
	if (!val) {
		return false;
	}
	const lower = val.trim().toLowerCase();
	if (/^[\d.]+(?:px|rem|em|vw|vh|%)?$/i.test(lower) || /^clamp\(/i.test(lower)) {
		return false;
	}
	return (
		PRESET_FONT_SIZE_SLUGS.has(lower) ||
		fontSizes.some((item) => item.slug?.toLowerCase() === lower)
	);
}

function normalizeFontSizeAttribute(
	value: number | string | undefined,
	selectedItem?: { slug?: string },
): string {
	if (value === undefined || value === null || value === '') {
		return '';
	}
	if (selectedItem?.slug) {
		return selectedItem.slug;
	}
	const str = String(value).trim();
	if (/^\d+(\.\d+)?$/.test(str)) {
		return `${str}px`;
	}
	return str;
}

interface TestimonialItemModalProps {
	item: TestimonialItem;
	authorPhotoUrl?: string;
	onSave: (item: TestimonialItem) => void;
	onClose: () => void;
}

function TestimonialItemModal({ item, authorPhotoUrl, onSave, onClose }: TestimonialItemModalProps) {
	const [edit, setEdit] = useState<TestimonialItem>({ ...item });

	const displayPhotoUrl = edit.authorPhotoUrl || authorPhotoUrl;

	const onSelectImage = useCallback(
		(media: WPMedia) => {
			setEdit((prev) => ({
				...prev,
				authorPhotoId: media.id ?? 0,
				authorPhotoUrl: media.url ?? '',
				authorPhotoAlt: media.alt ?? '',
				showAuthorPhoto: true,
			}));
		},
		[],
	);

	const handleSave = () => {
		onSave(edit);
		onClose();
	};

	return (
		<Modal
			title={__('Edit testimonial', 'nextora')}
			onRequestClose={onClose}
			className="nextora-testimonial-carousel-item-modal"
		>
			<div className="nextora-testimonial-carousel-item-modal__content">
				<div className="nextora-testimonial-carousel-item-modal__image-col">
					<MediaUploadCheck>
						<MediaUpload
							onSelect={onSelectImage}
							allowedTypes={['image']}
							value={edit.authorPhotoId > 0 ? edit.authorPhotoId : undefined}
							render={({ open }) => (
								<div className="nextora-testimonial-carousel-item-modal__media">
									{displayPhotoUrl ? (
										<img
											src={displayPhotoUrl}
											alt=""
											className="nextora-testimonial-carousel-item-modal__media-preview"
										/>
									) : (
										<div
											className="nextora-testimonial-carousel-item-modal__media-placeholder"
											onClick={open}
											role="button"
											tabIndex={0}
											onKeyDown={(e) => {
												if (e.key === 'Enter' || e.key === ' ') open();
											}}
										>
											<span>{__('Choose photo', 'nextora')}</span>
										</div>
									)}
									<div className="nextora-testimonial-carousel-item-modal__media-actions">
										<Button variant="secondary" onClick={open} size="small">
											{displayPhotoUrl
												? __('Replace photo', 'nextora')
												: __('Choose photo', 'nextora')}
										</Button>
										{displayPhotoUrl ? (
											<Button
												variant="link"
												isDestructive
												size="small"
												onClick={() =>
													setEdit((prev) => ({
														...prev,
														authorPhotoId: 0,
														authorPhotoUrl: '',
														authorPhotoAlt: '',
														showAuthorPhoto: false,
													}))
												}
											>
												{__('Remove', 'nextora')}
											</Button>
										) : null}
									</div>
								</div>
							)}
						/>
					</MediaUploadCheck>
					{displayPhotoUrl ? (
						<TextControl
							label={__('Photo alt text', 'nextora')}
							value={edit.authorPhotoAlt}
							onChange={(authorPhotoAlt) =>
								setEdit((prev) => ({ ...prev, authorPhotoAlt: authorPhotoAlt ?? '' }))
							}
						/>
					) : null}
				</div>

				<div className="nextora-testimonial-carousel-item-modal__fields-col">
					<TextareaControl
						label={__('Quote', 'nextora')}
						value={edit.quoteText}
						onChange={(quoteText) =>
							setEdit((prev) => ({ ...prev, quoteText: quoteText ?? '' }))
						}
						rows={4}
					/>
					<TextControl
						label={__('Author name', 'nextora')}
						value={edit.authorName}
						onChange={(authorName) =>
							setEdit((prev) => ({ ...prev, authorName: authorName ?? '' }))
						}
					/>
					<TextControl
						label={__('Author role', 'nextora')}
						value={edit.authorRole}
						onChange={(authorRole) =>
							setEdit((prev) => ({ ...prev, authorRole: authorRole ?? '' }))
						}
					/>
					<RangeControl
						label={__('Star rating', 'nextora')}
						help={__('0 hides stars on the slide.', 'nextora')}
						value={edit.rating}
						onChange={(rating) =>
							setEdit((prev) => ({ ...prev, rating: rating ?? 0 }))
						}
						min={0}
						max={5}
					/>
				</div>
			</div>

			<div className="nextora-testimonial-carousel-item-modal__actions">
				<Button variant="primary" onClick={handleSave}>
					{__('Save', 'nextora')}
				</Button>
				<Button variant="secondary" onClick={onClose}>
					{__('Cancel', 'nextora')}
				</Button>
			</div>
		</Modal>
	);
}

export default function TestimonialCarouselEdit({ attributes, setAttributes }: EditProps) {
	const [editingId, setEditingId] = useState<string | null>(null);
	const [activeReview, setActiveReview] = useState(0);
	const palette = useThemeColorPalette();
	const fontFamilyOptions = useFontFamilyOptions();
	const themeFontSizes = useSetting('typography.fontSizes') || [];

	const testimonials = normalizeTestimonials(attributes.testimonials);
	const trustAvatars = normalizeTrustAvatars(attributes.trustAvatars);
	const editingItem = editingId ? testimonials.find((t) => t.id === editingId) : undefined;

	const mediaIds = [
		...testimonials.map((t) => t.authorPhotoId).filter((id) => id > 0),
		...trustAvatars.map((a) => a.id).filter((id) => id > 0),
	];

	const mediaRecords = useSelect(
		(select) => {
			const { getMedia } = select('core') as {
				getMedia: (id: number) => { source_url?: string } | undefined;
			};
			return mediaIds.map((id) => getMedia(id));
		},
		[mediaIds.join(',')],
	);

	const mediaUrlById = new Map<number, string>();
	mediaIds.forEach((id, i) => {
		const url = mediaRecords[i]?.source_url;
		if (url) {
			mediaUrlById.set(id, url);
		}
	});

	const templateDefaults = getTemplateDefaultAttributes(attributes.templateStyle ?? 'default');
	const {
		templateStyle = 'default',
		itemsPerViewDesktop = 3,
		itemsPerViewTablet = 2,
		itemsPerViewMobile = 1,
		cardGap = 22,
		showQuoteIcon = templateDefaults.showQuoteIcon,
		quoteIconSize = templateDefaults.quoteIconSize,
		showTopIcon = true,
		topIconType = 'sparkle',
		customIconSvg = '',
		topIconSize = 20,
		topIconColor = '',
		showTopLabel = true,
		topLabelText = '',
		effect = 'fade',
		speed = 600,
		autoplay = true,
		autoplayDelay = 6000,
		pauseOnHover = true,
		loop = true,
		showPagination = true,
		showArrows = templateDefaults.showArrows,
		arrowPosition = 'below-dots',
		showTrustIndicator = true,
		trustText = '',
		trustAvatarSize = 36,
		trustAvatarOverlap = 10,
		trustAvatarBorderWidth = 2.5,
		trustAvatarBorderColor = '',
		trustAvatarFallback = 'initials',
		trustPosition = 'below-quote',
		backgroundColor = '',
		contentMaxWidth = templateDefaults.contentMaxWidth,
		paddingTop = 80,
		paddingBottom = 80,
		paginationColor = '',
		paginationActiveColor = '',
		arrowColor = '',
		arrowBorderColor = '',
		quoteColor = '',
		quoteFontFamily = templateDefaults.quoteFontFamily,
		quoteFontSize = '',
		labelColor = '',
		authorColor = templateDefaults.authorColor,
		authorNameColor = '',
		trustColor = '',
		starColor = '',
		enableScrollAnimation = true,
		edgeFadeColor = '',
	} = attributes;
	const isAmpato = templateStyle === 'template-2';
	const QuoteWrapper = isAmpato ? 'div' : Fragment;
	const activeReviewIndex = activeReview % Math.max(1, testimonials.length);
	const moveReview = (delta: number): void => {
		setActiveReview((activeReviewIndex + delta + testimonials.length) % Math.max(1, testimonials.length));
	};

	const isDesktopFractional = !isAmpato && (itemsPerViewDesktop % 1) !== 0;
	const isTabletFractional = !isAmpato && (itemsPerViewTablet % 1) !== 0;
	const isMobileFractional = !isAmpato && (itemsPerViewMobile % 1) !== 0;
	const hasAnyFractional = isDesktopFractional || isTabletFractional || isMobileFractional;

	const blockProps = useBlockProps({
		className: [
			'nextora-testimonial-carousel',
			'nextora-testimonial-carousel--editor',
			templateStyle === 'template-1' ? 'nextora-testimonial-carousel--template-1' : '',
			isAmpato ? 'nextora-testimonial-carousel--template-2' : '',
			showArrows && arrowPosition === 'sides' ? 'nextora-testimonial-carousel--arrows-sides' : '',
			isDesktopFractional ? 'has-edge-fade-desktop' : '',
			isTabletFractional ? 'has-edge-fade-tablet' : '',
			isMobileFractional ? 'has-edge-fade-mobile' : '',
		]
			.filter(Boolean)
			.join(' '),
		style: buildSectionStyleVars({
			backgroundColor,
			contentMaxWidth,
			quoteIconSize,
			topIconSize,
			topIconColor,
			paginationColor,
			paginationActiveColor,
			arrowColor,
			arrowBorderColor,
			quoteColor,
			quoteFontFamily,
			quoteFontSize,
			labelColor,
			authorColor,
			authorNameColor,
			trustColor,
			starColor: starColor || (isAmpato ? 'primary' : ''),
			trustAvatarSize,
			trustAvatarOverlap,
			trustAvatarBorderWidth,
			trustAvatarBorderColor,
			cardGap,
			edgeFadeColor,
		}) as CSSProperties,
	});

	const setTestimonials = (next: TestimonialItem[]): void => {
		setAttributes({ testimonials: next });
	};

	const patchItem = (id: string, patch: Partial<TestimonialItem>): void => {
		setTestimonials(testimonials.map((t) => (t.id === id ? { ...t, ...patch } : t)));
	};

	const addTestimonial = (): void => {
		const id = createTestimonialId();
		setTestimonials([
			...testimonials,
			{
				id,
				quoteText: '',
				authorName: '',
				authorRole: '',
				authorPhotoId: 0,
				authorPhotoUrl: '',
				authorPhotoAlt: '',
				showAuthorPhoto: false,
				rating: 0,
				quoteColor: '',
				authorColor: '',
			},
		]);
		setEditingId(id);
	};

	const removeTestimonial = (id: string): void => {
		if (testimonials.length <= 1) {
			return;
		}
		setTestimonials(testimonials.filter((t) => t.id !== id));
		if (editingId === id) {
			setEditingId(null);
		}
	};

	const moveTestimonial = (id: string, delta: number): void => {
		const index = testimonials.findIndex((t) => t.id === id);
		const target = index + delta;
		if (index < 0 || target < 0 || target >= testimonials.length) {
			return;
		}
		const next = [...testimonials];
		const tmp = next[index];
		next[index] = next[target];
		next[target] = tmp;
		setTestimonials(next);
	};

	const setTrustAvatars = (next: TrustAvatar[]): void => {
		setAttributes({ trustAvatars: next });
	};

	const addTrustAvatar = (media: WPMedia | WPMedia[]): void => {
		const list = Array.isArray(media) ? media : [media];
		const next = [...trustAvatars];
		list.forEach((item) => {
			if (item?.id) {
				next.push({ id: item.id, url: '', alt: item.alt ?? '' });
			}
		});
		if (next.length !== trustAvatars.length) {
			setTrustAvatars(next);
		}
	};

	const renderTrustPreview = (): JSX.Element | null => {
		if (!showTrustIndicator) {
			return null;
		}

		return (
			<div className="nextora-testimonial-carousel__trust">
				<RichText
					tagName="span"
					className="nextora-testimonial-carousel__trust-text"
					value={trustText}
					onChange={(v) => setAttributes({ trustText: v })}
					placeholder={__('3500+ people trust us', 'nextora')}
					allowedFormats={[]}
				/>
				{trustAvatars.length > 0 && (
					<div className="nextora-testimonial-carousel__avatars">
						{trustAvatars.map((avatar, index) => {
							const url = resolveTrustAvatarUrl(avatar, mediaUrlById);
							return url ? (
								<img
									key={`${avatar.id}-${index}`}
									src={url}
									alt={avatar.alt}
									className="nextora-testimonial-carousel__avatar"
								/>
							) : (
								<span
									key={`fallback-${index}`}
									className="nextora-testimonial-carousel__avatar nextora-testimonial-carousel__avatar--initials"
								>
									{(avatar.alt || '?').charAt(0).toUpperCase()}
								</span>
							);
						})}
						<span className="nextora-testimonial-carousel__avatar nextora-testimonial-carousel__avatar--count">
							+
						</span>
					</div>
				)}
			</div>
		);
	};

	return (
		<>
			<InspectorControls>
				<PanelBody title={__('Template', 'nextora')} initialOpen>
					<SelectControl
						label={__('Template style', 'nextora')}
						value={templateStyle}
						options={templateStyleOptions}
						onChange={(v) =>
							setAttributes({
								templateStyle:
									(v as TestimonialCarouselAttributes['templateStyle']) ?? 'default',
							})
						}
					/>
				</PanelBody>

				{templateStyle === 'default' && (
				<PanelBody title={__('Top decorator', 'nextora')} initialOpen={false}>
					<ToggleControl
						label={__('Show icon', 'nextora')}
						checked={showTopIcon}
						onChange={(v) => setAttributes({ showTopIcon: v })}
					/>
					{showTopIcon && (
						<>
							<SelectControl
								label={__('Icon type', 'nextora')}
								value={topIconType}
								options={iconTypeOptions}
								onChange={(v) =>
									setAttributes({
										topIconType:
											(v as TestimonialCarouselAttributes['topIconType']) ??
											'sparkle',
									})
								}
							/>
							{topIconType === 'custom-svg' && (
								<TextareaControl
									label={__('Custom SVG', 'nextora')}
									value={customIconSvg}
									onChange={(v) => setAttributes({ customIconSvg: v ?? '' })}
								/>
							)}
							<RangeControl
								label={__('Icon size (px)', 'nextora')}
								value={topIconSize}
								onChange={(v) => setAttributes({ topIconSize: v ?? 20 })}
								min={12}
								max={80}
							/>
						</>
					)}
					<ToggleControl
						label={__('Show label', 'nextora')}
						checked={showTopLabel}
						onChange={(v) => setAttributes({ showTopLabel: v })}
					/>
				</PanelBody>
				)}

				<PanelBody title={__('Testimonials', 'nextora')} initialOpen>
					{templateStyle !== 'template-1' && (
						<ToggleControl
							label={__('Show quote icon', 'nextora')}
							help={__('Display a quotation-mark icon above each testimonial quote.', 'nextora')}
							checked={showQuoteIcon}
							onChange={(v) => setAttributes({ showQuoteIcon: v })}
						/>
					)}
					{templateStyle !== 'template-1' && showQuoteIcon && (
						<RangeControl
							label={__('Quote icon size (px)', 'nextora')}
							value={quoteIconSize}
							onChange={(v) => setAttributes({ quoteIconSize: v ?? 32 })}
							min={12}
							max={120}
						/>
					)}
					{testimonials.length === 0 && (
						<p className="components-base-control__help" style={{ marginBottom: '8px' }}>
							{__('No items yet. Click "Add item" to create one.', 'nextora')}
						</p>
					)}
					{testimonials.map((item, index) => {
						const thumbnailUrl = resolveAuthorPhotoUrl(item, mediaUrlById);
						return (
							<div
								key={item.id}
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
									{thumbnailUrl ? (
										<img
											src={thumbnailUrl}
											alt=""
											style={{
												width: '32px',
												height: '32px',
												objectFit: 'cover',
												borderRadius: '50%',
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
										{item.authorName || sprintf(__('Testimonial %d', 'nextora'), index + 1)}
									</span>
								</div>
								<Button
									icon={<InlineSvg name="pencil" />}
									label={__('Edit', 'nextora')}
									onClick={() => setEditingId(item.id)}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="chevronUp" />}
									label={__('Move up', 'nextora')}
									onClick={() => moveTestimonial(item.id, -1)}
									disabled={index === 0}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="chevronDown" />}
									label={__('Move down', 'nextora')}
									onClick={() => moveTestimonial(item.id, 1)}
									disabled={index === testimonials.length - 1}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="trash" />}
									label={__('Remove', 'nextora')}
									onClick={() => removeTestimonial(item.id)}
									isSmall
									isDestructive
								/>
							</div>
						);
					})}
					<Button
						variant="secondary"
						onClick={addTestimonial}
						icon={<InlineSvg name="plus" />}
						style={{ width: '100%', justifyContent: 'center', marginTop: testimonials.length > 0 ? '4px' : '0' }}
					>
						{__('Add item', 'nextora')}
					</Button>
				</PanelBody>

				<PanelBody title={__('Carousel', 'nextora')} initialOpen={false}>
					{templateStyle !== 'template-1' && (
						<SelectControl
							label={__('Transition', 'nextora')}
							value={effect}
							options={effectOptions}
							onChange={(v) =>
								setAttributes({
									effect: (v as TestimonialCarouselAttributes['effect']) ?? 'fade',
								})
							}
						/>
					)}
					<RangeControl
						label={__('Speed (ms)', 'nextora')}
						value={speed}
						onChange={(v) => setAttributes({ speed: v ?? 600 })}
						min={200}
						max={2000}
						step={100}
					/>
					<ToggleControl
						label={__('Loop', 'nextora')}
						checked={loop}
						onChange={(v) => setAttributes({ loop: v })}
					/>

					<ToggleControl
						label={__('Enable autoplay', 'nextora')}
						checked={autoplay}
						onChange={(v) => setAttributes({ autoplay: v })}
					/>
					{autoplay && (
						<>
							<RangeControl
								label={__('Autoplay delay (ms)', 'nextora')}
								value={autoplayDelay}
								onChange={(v) => setAttributes({ autoplayDelay: v ?? 6000 })}
								min={2000}
								max={15000}
								step={500}
							/>
							<ToggleControl
								label={__('Pause on hover', 'nextora')}
								checked={pauseOnHover}
								onChange={(v) => setAttributes({ pauseOnHover: v })}
							/>
						</>
					)}

					{templateStyle === 'template-1' && (
						<>
							<RangeControl
								label={__('Slides per view — Desktop', 'nextora')}
								value={itemsPerViewDesktop}
								onChange={(v) =>
									setAttributes({
										itemsPerViewDesktop: v !== undefined ? Math.round(v * 100) / 100 : 3,
									})
								}
								min={1}
								max={6}
								step={0.1}
							/>
							<RangeControl
								label={__('Slides per view — Tablet', 'nextora')}
								value={itemsPerViewTablet}
								onChange={(v) =>
									setAttributes({
										itemsPerViewTablet: v !== undefined ? Math.round(v * 100) / 100 : 2,
									})
								}
								min={1}
								max={4}
								step={0.1}
							/>
							<RangeControl
								label={__('Slides per view — Mobile', 'nextora')}
								value={itemsPerViewMobile}
								onChange={(v) =>
									setAttributes({
										itemsPerViewMobile: v !== undefined ? Math.round(v * 100) / 100 : 1,
									})
								}
								min={1}
								max={3}
								step={0.1}
							/>
							<RangeControl
								label={__('Gap (px)', 'nextora')}
								value={cardGap}
								onChange={(v) => setAttributes({ cardGap: v ?? 22 })}
								min={0}
								max={40}
							/>
						</>
					)}

					<ToggleControl
						label={__('Show pagination', 'nextora')}
						checked={showPagination}
						onChange={(v) => setAttributes({ showPagination: v })}
					/>
					<ToggleControl
						label={__('Show arrows', 'nextora')}
						checked={showArrows}
						onChange={(v) => setAttributes({ showArrows: v })}
					/>
					{showArrows && (
						<SelectControl
							label={__('Arrow position', 'nextora')}
							value={arrowPosition}
							options={arrowPositionOptions}
							onChange={(v) =>
								setAttributes({
									arrowPosition:
										(v as TestimonialCarouselAttributes['arrowPosition']) ??
										'below-dots',
								})
							}
						/>
					)}
				</PanelBody>

				{templateStyle === 'default' && (
					<PanelBody title={__('Trust indicator', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Show trust indicator', 'nextora')}
							checked={showTrustIndicator}
							onChange={(v) => setAttributes({ showTrustIndicator: v })}
						/>
						{showTrustIndicator && (
							<>
								<MediaUploadCheck>
									<MediaUpload
										onSelect={addTrustAvatar}
										allowedTypes={[...TESTIMONIAL_CAROUSEL_MEDIA_TYPES]}
										multiple
										gallery
										render={({ open }) => (
											<Button variant="secondary" onClick={open}>
												{__('Add trust avatars', 'nextora')}
											</Button>
										)}
									/>
								</MediaUploadCheck>
								{trustAvatars.length > 0 && (
									<Button
										variant="secondary"
										isDestructive
										onClick={() => setTrustAvatars([])}
									>
										{__('Clear avatars', 'nextora')}
									</Button>
								)}
								<RangeControl
									label={__('Avatar size (px)', 'nextora')}
									value={trustAvatarSize}
									onChange={(v) => setAttributes({ trustAvatarSize: v ?? 36 })}
									min={24}
									max={56}
								/>
								<RangeControl
									label={__('Avatar overlap (px)', 'nextora')}
									value={trustAvatarOverlap}
									onChange={(v) => setAttributes({ trustAvatarOverlap: v ?? 10 })}
									min={0}
									max={20}
								/>
								<RangeControl
									label={__('Avatar border (px)', 'nextora')}
									value={trustAvatarBorderWidth}
									onChange={(v) =>
										setAttributes({ trustAvatarBorderWidth: v ?? 2.5 })
									}
									min={0}
									max={5}
									step={0.5}
								/>
								<SelectControl
									label={__('No-photo fallback', 'nextora')}
									value={trustAvatarFallback}
									options={avatarFallbackOptions}
									onChange={(v) =>
										setAttributes({
											trustAvatarFallback:
												(v as TestimonialCarouselAttributes['trustAvatarFallback']) ??
												'initials',
										})
									}
								/>
								<SelectControl
									label={__('Trust position', 'nextora')}
									value={trustPosition}
									options={trustPositionOptions}
									onChange={(v) =>
										setAttributes({
											trustPosition:
												(v as TestimonialCarouselAttributes['trustPosition']) ??
												'below-quote',
										})
									}
								/>
							</>
						)}
					</PanelBody>
				)}

				<PanelBody title={__('Layout', 'nextora')} initialOpen={false}>
					<RangeControl
						label={__('Content max width (px)', 'nextora')}
						value={parseInt(contentMaxWidth, 10) || 680}
						onChange={(v) => setAttributes({ contentMaxWidth: (v ?? 680) + 'px' })}
						min={200}
						max={1400}
						step={20}
					/>
				</PanelBody>

				<PanelColorSettings
					enableAlpha
					title={__('Colors', 'nextora')}
					colorSettings={[
						{
							value: colorValueForPicker(backgroundColor, palette),
							onChange: (v) => setAttributes({ backgroundColor: normalizeColorForStorage(v, palette) }),
							label: __('Background', 'nextora'),
						},
						...(!isAmpato ? [{
							value: colorValueForPicker(edgeFadeColor, palette),
							onChange: (v: string | undefined) =>
								setAttributes({ edgeFadeColor: normalizeColorForStorage(v, palette) }),
							label: __('Edge fade overlay', 'nextora'),
						}] : []),
						...(templateStyle === 'default'
							? [
									{
										value: colorValueForPicker(topIconColor, palette),
										onChange: (v: string | undefined) => setAttributes({ topIconColor: normalizeColorForStorage(v, palette) }),
										label: __('Top icon', 'nextora'),
									},
								]
							: []),
						...(templateStyle === 'default'
							? [
									{
										value: colorValueForPicker(labelColor, palette),
										onChange: (v: string | undefined) => setAttributes({ labelColor: normalizeColorForStorage(v, palette) }),
										label: __('Label', 'nextora'),
									},
								]
							: []),
						{
							value: colorValueForPicker(quoteColor, palette),
							onChange: (v) => setAttributes({ quoteColor: normalizeColorForStorage(v, palette) }),
							label: __('Quote', 'nextora'),
						},
						{
							value: colorValueForPicker(authorNameColor, palette),
							onChange: (v) => setAttributes({ authorNameColor: normalizeColorForStorage(v, palette) }),
							label: __('Author name', 'nextora'),
						},
						{
							value: colorValueForPicker(authorColor, palette),
							onChange: (v) => setAttributes({ authorColor: normalizeColorForStorage(v, palette) }),
							label: __('Author role', 'nextora'),
						},
						{
							value: colorValueForPicker(starColor, palette),
							onChange: (v) => setAttributes({ starColor: normalizeColorForStorage(v, palette) }),
							label: __('Star rating', 'nextora'),
						},
						...(templateStyle === 'default'
							? [
									{
										value: colorValueForPicker(trustColor, palette),
										onChange: (v: string | undefined) =>
											setAttributes({ trustColor: normalizeColorForStorage(v, palette) }),
										label: __('Trust text', 'nextora'),
									},
								]
							: []),
						...(showPagination
							? [
									{
										value: colorValueForPicker(paginationColor, palette),
										onChange: (v: string | undefined) =>
											setAttributes({ paginationColor: normalizeColorForStorage(v, palette) }),
										label: __('Pagination dot', 'nextora'),
									},
									{
										value: colorValueForPicker(paginationActiveColor, palette),
										onChange: (v: string | undefined) =>
											setAttributes({ paginationActiveColor: normalizeColorForStorage(v, palette) }),
										label: __('Active pagination', 'nextora'),
									},
								]
							: []),
						...(showArrows
							? [
									{
										value: colorValueForPicker(arrowColor, palette),
										onChange: (v: string | undefined) =>
											setAttributes({ arrowColor: normalizeColorForStorage(v, palette) }),
										label: __('Arrow icon', 'nextora'),
									},
									{
										value: colorValueForPicker(arrowBorderColor, palette),
										onChange: (v: string | undefined) =>
											setAttributes({ arrowBorderColor: normalizeColorForStorage(v, palette) }),
										label: __('Arrow border', 'nextora'),
									},
								]
							: []),
						...(showTrustIndicator && templateStyle === 'default'
							? [
									{
										value: colorValueForPicker(trustAvatarBorderColor, palette),
										onChange: (v: string | undefined) =>
											setAttributes({ trustAvatarBorderColor: normalizeColorForStorage(v, palette) }),
										label: __('Avatar border', 'nextora'),
									},
								]
							: []),
					]}
				/>

				<PanelBody title={__('Typography', 'nextora')} initialOpen={false}>
					<BaseControl
						label={__('Quote font size', 'nextora')}
						id="nextora-testimonial-carousel-quote-font-size"
						help={__(
							'Default inherits the surrounding typography.',
							'nextora',
						)}
					>
							<FontSizePicker
								fontSizes={themeFontSizes}
								value={quoteFontSize || undefined}
								valueMode={isPresetFontSize(quoteFontSize, themeFontSizes) ? 'slug' : 'literal'}
								onChange={(value, selectedItem) =>
									setAttributes({
										quoteFontSize: normalizeFontSizeAttribute(value, selectedItem),
									})
								}
						/>
					</BaseControl>
					<SelectControl
						label={__('Quote font family', 'nextora')}
						value={quoteFontFamily}
						options={fontFamilyOptions}
						onChange={(value) =>
							setAttributes({ quoteFontFamily: value ?? '' })
						}
						help={__(
							'Default uses the theme heading font.',
							'nextora',
						)}
					/>
				</PanelBody>

				<PanelBody title={__('Animation', 'nextora')} initialOpen={false}>
					<ToggleControl
						label={__('Animate on scroll', 'nextora')}
						help={__(
							'Fade content in when it enters the viewport. Disabled automatically when the visitor prefers reduced motion.',
							'nextora',
						)}
						checked={enableScrollAnimation !== false}
						onChange={(v) => setAttributes({ enableScrollAnimation: v })}
					/>
				</PanelBody>
			</InspectorControls>

			{editingItem && (
				<TestimonialItemModal
					item={editingItem}
					authorPhotoUrl={resolveAuthorPhotoUrl(editingItem, mediaUrlById)}
					onSave={(updatedItem) => {
						patchItem(editingItem.id, updatedItem);
					}}
					onClose={() => setEditingId(null)}
				/>
			)}

			<div {...blockProps}>
				<div className="nextora-testimonial-carousel__inner">
					{templateStyle === 'default' && (showTopIcon || showTopLabel) && (
						<div className="nextora-testimonial-carousel__top">
							{showTopIcon && (
								<div className="nextora-testimonial-carousel__icon" aria-hidden>
									{topIconType === 'custom-svg' && customIconSvg ? (
										<span
											className="nextora-testimonial-carousel__icon-custom"
											dangerouslySetInnerHTML={{ __html: customIconSvg }}
										/>
									) : (
										<TopIconSvg type={topIconType} size={topIconSize} />
									)}
								</div>
							)}
							{showTopLabel && (
								<RichText
									tagName="p"
									className="nextora-testimonial-carousel__label"
									value={topLabelText}
									onChange={(v) => setAttributes({ topLabelText: v })}
									placeholder={__('Testimonials', 'nextora')}
									allowedFormats={[]}
								/>
							)}
						</div>
					)}

					<div className={`nextora-testimonial-carousel__slides-editor${templateStyle === 'template-1' ? ' nextora-testimonial-carousel__slides-editor--template-1' : ''}`}>
						{testimonials.map((item, index) => {
							const authorPhotoUrl = resolveAuthorPhotoUrl(item, mediaUrlById);
							if (isAmpato && index !== activeReviewIndex) return null;
							const quoteProps = getTestimonialColorProps(isAmpato ? item.quoteColor || quoteColor : '');
							const nameProps = getTestimonialColorProps(isAmpato ? authorNameColor : '');
							const roleProps = getTestimonialColorProps(isAmpato ? item.authorColor || authorColor : '');

							return (
							<article
								key={item.id}
								className={`nextora-testimonial-carousel__slide nextora-testimonial-carousel__slide--editor${templateStyle === 'template-1' ? ' nextora-testimonial-carousel__slide--t1' : ''}${isAmpato ? ' nextora-testimonial-carousel__slide--t2' : ''}`}
							>
								{templateStyle === 'default' && (
									<p className="nextora-testimonial-carousel__slide-badge">
										{__('Testimonial', 'nextora')} {index + 1}
									</p>
								)}
								<button
									type="button"
									className="nextora-testimonial-carousel__slide-edit"
									onClick={() => setEditingId(item.id)}
								>
									{__('Edit', 'nextora')}
								</button>
								{!isAmpato && <StarRating rating={item.rating} />}
								{templateStyle !== 'template-1' && showQuoteIcon && (
									<div className="nextora-testimonial-carousel__slide-quote-icon" aria-hidden="true">
										<TopIconSvg type="quote" size={quoteIconSize} />
									</div>
								)}
								<QuoteWrapper {...(isAmpato ? { className: 'nextora-testimonial-carousel__review-body' } : {})}>
								{isAmpato && <StarRating rating={item.rating} />}
								<blockquote className={`nextora-testimonial-carousel__slide-quote ${quoteProps.className}`} style={quoteProps.style}>
									{item.quoteText ||
										__('Write testimonial quote…', 'nextora')}
								</blockquote>
								</QuoteWrapper>
								<div
									className={`nextora-testimonial-carousel__slide-author${
										(item.showAuthorPhoto || templateStyle !== 'default')
											? ' nextora-testimonial-carousel__slide-author--has-photo'
											: ' nextora-testimonial-carousel__slide-author--no-photo'
									}${templateStyle === 'template-1' ? ' nextora-testimonial-carousel__slide-author--t1' : ''}`}
								>
									{item.showAuthorPhoto || templateStyle !== 'default' ? (
										authorPhotoUrl ? (
											<img
												src={authorPhotoUrl}
												alt={item.authorPhotoAlt || item.authorName}
												className="nextora-testimonial-carousel__slide-author-photo"
											/>
										) : (
											<div
												className="nextora-testimonial-carousel__slide-author-photo nextora-testimonial-carousel__slide-author-photo--placeholder"
												aria-hidden="true"
											>
												<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
													<circle cx="12" cy="8" r="3.5" />
													<path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
												</svg>
											</div>
										)
									) : null}
									<div className="nextora-testimonial-carousel__slide-author-text">
										{item.authorName ? (
											<>
												<strong className={`nextora-testimonial-carousel__slide-author-name ${nameProps.className}`} style={nameProps.style}>
													{item.authorName}
												</strong>
												{item.authorRole ? (
													<span className={`nextora-testimonial-carousel__slide-author-role ${roleProps.className}`} style={roleProps.style}>
														{item.authorRole}
													</span>
												) : null}
											</>
										) : (
											__('Author name, role', 'nextora')
										)}
									</div>
								</div>
							</article>
							);
						})}
					</div>

					{templateStyle === 'default' && trustPosition === 'below-quote' && renderTrustPreview()}
					{templateStyle === 'default' && trustPosition === 'above-dots' && renderTrustPreview()}
					<div className="nextora-testimonial-carousel__controls">
					{showPagination && (
						<div className="nextora-testimonial-carousel__pagination nextora-testimonial-carousel__pagination--preview">
							{testimonials.map((t, i) => (
								<button
									type="button"
									key={t.id}
									aria-label={sprintf(__('Go to testimonial %d', 'nextora'), i + 1)}
									aria-current={i === (isAmpato ? activeReviewIndex : 0) ? 'true' : undefined}
									onClick={() => setActiveReview(i)}
									className={
										i === (isAmpato ? activeReviewIndex : 0)
											? 'nextora-testimonial-carousel__dot nextora-testimonial-carousel__dot--active'
											: 'nextora-testimonial-carousel__dot'
									}
								/>
							))}
						</div>
					)}
					{hasAnyFractional && (
						<div className="nextora-testimonial-carousel__edge-overlay" aria-hidden="true" />
					)}
					{showArrows && (
						<div
							className={`nextora-testimonial-carousel__arrows nextora-testimonial-carousel__arrows--${arrowPosition}`}
						>
							<button type="button" className="nextora-testimonial-carousel__arrow nextora-testimonial-carousel__arrow--prev" aria-label={__('Previous testimonial', 'nextora')} onClick={() => moveReview(-1)}>
								<ChevronLeftIcon />
							</button>
							<button type="button" className="nextora-testimonial-carousel__arrow nextora-testimonial-carousel__arrow--next" aria-label={__('Next testimonial', 'nextora')} onClick={() => moveReview(1)}>
								<ChevronRightIcon />
							</button>
						</div>
					)}
					</div>
					{templateStyle === 'default' && trustPosition === 'bottom' && renderTrustPreview()}
				</div>
			</div>
		</>
	);
}
