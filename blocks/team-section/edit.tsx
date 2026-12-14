import type { CSSProperties } from 'react';
import { useState, useEffect } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import {
	InspectorControls,
	FontSizePicker,
	useSettings,
	PanelColorSettings,
	useBlockProps,
} from '@wordpress/block-editor';
import {
	Button,
	BaseControl,
	Modal,
	PanelBody,
	RadioControl,
	RangeControl,
	SelectControl,
	ToggleControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import type { TeamMember, TeamSectionAttributes } from './types';
import {
	buildSectionStyleVars,
	createMemberId,
	getTemplateDefaultAttributes,
	normalizeMembers,
	resolvePhotoUrl,
} from './member-utils';
import MemberEditForm from './member-edit-form';
import PlatonsCard from './platons-card';
import {
	normalizeColorForStorage,
	colorValueForPicker,
	useThemeColorPalette,
	getColorProps,
} from './color-utils';
import { renderSocialIcon, getSocialPlatformLabel } from './social-utils';
import { getFontSizeProps, normalizeFontSize } from './typography-utils';

const TeamFontSizePicker = FontSizePicker as unknown as React.ComponentType<{
	fontSizes: Array<{ name: string; slug: string; size: string | number }>;
	value: string | undefined;
	valueMode: 'slug' | 'literal';
	onChange: (value: string | number | undefined, selectedItem?: { slug?: string }) => void;
}>;

interface EditProps {
	attributes: TeamSectionAttributes;
	setAttributes: (attrs: Partial<TeamSectionAttributes>) => void;
}

const layoutModeOptions = [
	{ label: __('Carousel', 'nextora'), value: 'carousel' },
	{ label: __('Grid', 'nextora'), value: 'grid' },
];

const cardTemplateOptions = [
	{ label: __('Default', 'nextora'), value: 'default' },
	{ label: __('Template 01', 'nextora'), value: 'overlay-social' },
	{ label: __('Template 02', 'nextora'), value: 'template-02' },
	{ label: __('Template Nuptse', 'nextora'), value: 'template-nuptse' },
	{ label: __('Template Havsula', 'nextora'), value: 'template-havsula' },
	{ label: __('Template 03 (Taboche)', 'nextora'), value: 'template-03' },
	{ label: __('Template 04 (Jimara)', 'nextora'), value: 'template-04' },
	{ label: __('Platons (Polaroid)', 'nextora'), value: 'platons' },
];

const photoAspectRatioOptions = [
	{ label: __('Havsula 4:5', 'nextora'), value: '4/5' },
	{ label: __('Jimara 20:21', 'nextora'), value: '20/21' },
	{ label: __('Portrait 3:4', 'nextora'), value: '3/4' },
	{ label: __('Landscape 4:3', 'nextora'), value: '4/3' },
	{ label: __('Square 1:1', 'nextora'), value: '1/1' },
	{ label: __('Widescreen 16:9', 'nextora'), value: '16/9' },
];

const paginationTypeOptions = [
	{ label: __('Bullets', 'nextora'), value: 'bullets' },
	{ label: __('Fraction', 'nextora'), value: 'fraction' },
	{ label: __('Progress bar', 'nextora'), value: 'progressbar' },
];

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

export default function TeamSectionEdit({ attributes, setAttributes }: EditProps) {
	const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
	const [activeDeckIndex, setActiveDeckIndex] = useState(0);
	const previewDevice = useSelect((select) => {
		const editor = select('core/editor' as never) as unknown as { getDeviceType?: () => string };
		const device = editor?.getDeviceType?.()?.toLowerCase();
		return device === 'tablet' || device === 'mobile' ? device : 'desktop';
	}, []);

	const palette = useThemeColorPalette();

	useEffect(() => {
		const raw = attributes as unknown as Record<string, unknown>;
		if (typeof raw.backgroundColor === 'string' && raw.backgroundColor !== '' && !attributes.sectionBackgroundColor) {
			setAttributes({ sectionBackgroundColor: normalizeColorForStorage(raw.backgroundColor as string, palette) });
		}
	}, []);

	const members = normalizeMembers(attributes.members);
	const editingMember = editingMemberId
		? members.find((m) => m.id === editingMemberId)
		: undefined;
	const photoIds = members.map((m) => m.photoId).filter((id) => id > 0);

	const mediaRecords = useSelect(
		(select) => {
			const { getMedia } = select('core') as {
				getMedia: (id: number) => { source_url?: string } | undefined;
			};
			return photoIds.map((id) => getMedia(id));
		},
		[photoIds.join(',')],
	);

	const mediaUrlById = new Map<number, string>();
	photoIds.forEach((id, i) => {
		const url = mediaRecords[i]?.source_url;
		if (url) {
			mediaUrlById.set(id, url);
		}
	});

	const {
		layoutMode = 'carousel',
		gridColumns = 4,
		gridColumnsTablet = 2,
		gridColumnsMobile = 1,
		disableResponsiveCarousel = false,
		gridColumnGap = 24,
		gridRowGap = 24,
		cardTemplate = 'default',
		photoAspectRatio,
		slidesPerView = 4,
		slidesPerViewTablet = 2.5,
		slidesPerViewMobile = 1.2,
		spaceBetween = 24,
		speed = 500,
		loop = false,
		autoplay = false,
		autoplayDelay = 4000,
		pauseOnHover = true,
		showPagination = true,
		paginationType = 'bullets',
		showArrows = false,
		freeMode = false,
		grabCursor = true,
		sectionBackgroundColor = '',
		paginationColor = '',
		paginationActiveColor = '',
		cardBackgroundColor = '',
		tagBackgroundColor = '',
		tagTextColor = '',
		cardBorderRadius,
		nameColor = '',
		nuptseNameFontSize = '',
		nuptseRoleFontSize = '',
		nuptseArrowColor = '',
		nuptseArrowBackgroundColor = '',
		roleColor = '',
		bioColor = '',
		socialColor = '',
		enableScrollAnimation = true,
		scrollAnimationStyle = 'default',
		enablePopup = false,
		edgeFadeColor = '',
	} = attributes;

	const isDesktopFractional = (slidesPerView % 1) !== 0;
	const isTabletFractional = (slidesPerViewTablet % 1) !== 0;
	const isMobileFractional = (slidesPerViewMobile % 1) !== 0;
	const hasAnyFractional = isDesktopFractional || isTabletFractional || isMobileFractional;

	const templateDefaults = getTemplateDefaultAttributes(cardTemplate);
	const effectiveCardBorderRadius = cardBorderRadius ?? templateDefaults.cardBorderRadius ?? 16;
	const effectivePhotoAspectRatio = photoAspectRatio ?? templateDefaults.photoAspectRatio ?? '3/4';
	// Nuptse follows the selected editor device, not the admin window's media queries.
	const isNuptse = cardTemplate === 'template-nuptse';
	const isHavsula = cardTemplate === 'template-havsula';
	const [themeFontSizes = []] = useSettings('typography.fontSizes') as [
		Array<{ name: string; slug: string; size: string | number }>,
	];
	const nameFontProps = getFontSizeProps(isNuptse ? nuptseNameFontSize || 'medium' : isHavsula ? 'medium' : '');
	const roleFontProps = getFontSizeProps(isNuptse ? nuptseRoleFontSize || 'base' : isHavsula ? 'small' : '');
	const arrowColorProps = getColorProps(isNuptse ? nuptseArrowColor : '', 'color');
	const arrowBgProps = getColorProps(isNuptse ? nuptseArrowBackgroundColor : '', 'background');
	const arrowClasses = [
		arrowColorProps.className,
		arrowBgProps.className,
		isNuptse && (nuptseArrowColor || nuptseArrowBackgroundColor) ? 'nextora-team-section__arrow--custom-colors' : '',
	].filter(Boolean).join(' ');
	const arrowStyle = { ...arrowColorProps.style, ...arrowBgProps.style };
	const editorLayoutMode = (isNuptse || isHavsula) && layoutMode === 'grid' && !disableResponsiveCarousel && previewDevice !== 'desktop'
		? 'carousel'
		: layoutMode;
	const editorSlidesPerView = (isNuptse || isHavsula)
		? Math.max(1, Math.min(
			previewDevice === 'mobile' ? slidesPerViewMobile : previewDevice === 'tablet' ? slidesPerViewTablet : slidesPerView,
			Math.max(1, members.length),
		))
		: slidesPerView;
	const editorGridColumns = previewDevice === 'mobile' ? gridColumnsMobile : previewDevice === 'tablet' ? gridColumnsTablet : gridColumns;

	const isJimara = cardTemplate === 'template-04';
	const nameColorProps = getColorProps(nameColor || (isHavsula ? 'base' : (isJimara || isNuptse) ? templateDefaults.nameColor || '' : ''), 'color');
	const roleColorProps = getColorProps(roleColor || (isHavsula ? 'base' : (isJimara || isNuptse) ? templateDefaults.roleColor || '' : ''), 'color');
	const bioColorProps = getColorProps(bioColor, 'color');
	const socialColorProps = getColorProps(socialColor || (isHavsula ? 'base' : isJimara ? 'contrast' : ''), 'color');
	const cardBgProps = getColorProps(cardBackgroundColor || ((isJimara || isNuptse) ? templateDefaults.cardBackgroundColor || '' : ''), 'background');
	const tagBgProps = getColorProps(tagBackgroundColor, 'background');
	const tagTextColorProps = getColorProps(tagTextColor, 'color');
	const sectionBgProps = getColorProps(sectionBackgroundColor, 'background');

	const blockProps = useBlockProps({
		className: [
			'nextora-team-section',
			'nextora-team-section--editor',
			`nextora-team-section--layout-${editorLayoutMode}`,
			`nextora-team-section--template-${cardTemplate}`,
			disableResponsiveCarousel && layoutMode === 'grid' ? 'nextora-team-section--grid-no-carousel' : '',
			sectionBgProps.className,
			isDesktopFractional ? 'has-edge-fade-desktop' : '',
			isTabletFractional ? 'has-edge-fade-tablet' : '',
			isMobileFractional ? 'has-edge-fade-mobile' : '',
		]
			.filter(Boolean)
			.join(' '),
		style: {
			...buildSectionStyleVars({
				gridColumns,
				gridColumnsTablet,
				gridColumnsMobile,
				gridColumnGap,
				gridRowGap,
				photoAspectRatio: effectivePhotoAspectRatio,
				spaceBetween,
				slidesPerView: editorSlidesPerView,
				sectionBackgroundColor,
				paginationColor,
				paginationActiveColor,
				cardBackgroundColor,
				tagBackgroundColor,
				tagTextColor,
				nameColor,
				roleColor,
				bioColor,
				socialColor,
				cardBorderRadius: effectiveCardBorderRadius,
				edgeFadeColor,
			}),
				...(isNuptse || isHavsula || cardTemplate === 'platons' ? { '--nextora-team-preview-grid-columns': String(editorGridColumns) } : {}),
			...sectionBgProps.style,
		} as CSSProperties,
	});

	const setMembers = (next: TeamMember[]): void => {
		setAttributes({ members: next });
	};

	const patchMember = (id: string, patch: Partial<TeamMember>): void => {
		setMembers(members.map((m) => (m.id === id ? { ...m, ...patch } : m)));
	};

	const addMember = (): void => {
		const id = createMemberId();
		setMembers([
			...members,
			{
				id,
				photoId: 0,
				photoUrl: '',
				photoAlt: '',
				name: '',
				role: '',
				tags: [],
				bio: '',
				bioLineClamp: 3,
				detail: '',
				showSocialLinks: false,
				socialLinks: [],
				cardBorderRadius,
			},
		]);
		setEditingMemberId(id);
	};

	const removeMember = (id: string): void => {
		if (members.length <= 1) {
			return;
		}
		setMembers(members.filter((m) => m.id !== id));
		if (editingMemberId === id) {
			setEditingMemberId(null);
		}
	};

	const openMemberEditor = (id: string): void => {
		setEditingMemberId(id);
	};

	const moveMember = (id: string, delta: number): void => {
		const index = members.findIndex((m) => m.id === id);
		const target = index + delta;
		if (index < 0 || target < 0 || target >= members.length) {
			return;
		}
		const next = [...members];
		const tmp = next[index];
		next[index] = next[target];
		next[target] = tmp;
		setMembers(next);
	};

	return (
		<>
			<InspectorControls>
				<PanelBody title={__('Members', 'nextora')} initialOpen>
					{members.length === 0 && (
						<p className="components-base-control__help" style={{ marginBottom: '8px' }}>
							{__('No members yet. Click "Add member" to create one.', 'nextora')}
						</p>
					)}
					{members.map((member, index) => {
						const photoUrl = resolvePhotoUrl(member, mediaUrlById);
						return (
							<div
								key={member.id}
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
									{photoUrl ? (
										<img
											src={photoUrl}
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
										{member.name || sprintf(__('Member %d', 'nextora'), index + 1)}
									</span>
								</div>
								<Button
									icon={<InlineSvg name="pencil" />}
									label={__('Edit', 'nextora')}
									onClick={() => openMemberEditor(member.id)}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="chevronUp" />}
									label={__('Move up', 'nextora')}
									onClick={() => moveMember(member.id, -1)}
									disabled={index === 0}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="chevronDown" />}
									label={__('Move down', 'nextora')}
									onClick={() => moveMember(member.id, 1)}
									disabled={index >= members.length - 1}
									isSmall
								/>
								<Button
									icon={<InlineSvg name="trash" />}
									label={__('Remove', 'nextora')}
									onClick={() => removeMember(member.id)}
									disabled={members.length <= 1}
									isSmall
									isDestructive
								/>
							</div>
						);
					})}
					<Button
						variant="secondary"
						onClick={addMember}
						icon={<InlineSvg name="plus" />}
						style={{ width: '100%', justifyContent: 'center', marginTop: members.length > 0 ? '4px' : '0' }}
					>
						{__('Add member', 'nextora')}
					</Button>
				</PanelBody>

				<PanelBody title={__('Layout', 'nextora')} initialOpen={false}>
					<SelectControl
						label={__('Card template', 'nextora')}
						help={__('Choose the visual style for team member cards.', 'nextora')}
						value={cardTemplate}
						options={cardTemplateOptions}
						onChange={(v) => {
							const nextTpl = (v as TeamSectionAttributes['cardTemplate']) ?? 'default';
							setAttributes({
								cardTemplate: nextTpl,
								...getTemplateDefaultAttributes(nextTpl),
							});
						}}
					/>

					{cardTemplate === 'platons' ? (
						<p className="components-base-control__help">{__('Platons uses tilted polaroid photos with names and roles below. Photo proportions are fixed to match the frames.', 'nextora')}</p>
					) : cardTemplate === 'template-nuptse' ? (
						<p className="components-base-control__help">
							{__('Nuptse displays names and roles above circular, square-cropped photos.', 'nextora')}
						</p>
					) : (
						<RadioControl
							label={__('Photo aspect ratio', 'nextora')}
							selected={effectivePhotoAspectRatio}
							options={photoAspectRatioOptions.filter((option) => isHavsula || option.value !== '4/5')}
							onChange={(v) =>
								setAttributes({ photoAspectRatio: (v as TeamSectionAttributes['photoAspectRatio']) ?? '3/4' })
							}
						/>
					)}

					{cardTemplate !== 'template-02' && (
						<>
							<SelectControl
								label={__('Desktop layout', 'nextora')}
								help={
									layoutMode === 'grid'
										? __(
												'Desktop shows a grid; tablet and mobile use a carousel.',
												'nextora',
											)
										: __(
												'All screen sizes use a carousel.',
												'nextora',
											)
								}
								value={layoutMode}
								options={layoutModeOptions}
								onChange={(v) =>
									setAttributes({ layoutMode: (v as TeamSectionAttributes['layoutMode']) ?? 'carousel' })
								}
							/>

							{layoutMode === 'grid' && (
								<>
									<RangeControl
										label={__('Grid columns', 'nextora')}
										value={gridColumns}
										onChange={(v) => setAttributes({ gridColumns: v ?? 4 })}
										min={1}
										max={6}
									/>
									<ToggleControl
										label={__('Keep grid on mobile', 'nextora')}
										help={__(
											'Keep the grid layout on tablet and mobile instead of switching to a carousel.',
											'nextora',
										)}
										checked={disableResponsiveCarousel}
										onChange={(v) =>
											setAttributes({ disableResponsiveCarousel: v })
										}
									/>
									{disableResponsiveCarousel ? (
										<>
											<p className="nextora-team-section__inspector-subheading">
												{__('Responsive columns', 'nextora')}
											</p>
											<RangeControl
												label={__('Grid columns (tablet)', 'nextora')}
												value={gridColumnsTablet}
												onChange={(v) =>
													setAttributes({ gridColumnsTablet: v ?? 2 })
												}
												min={1}
												max={4}
											/>
											<RangeControl
												label={__('Grid columns (mobile)', 'nextora')}
												value={gridColumnsMobile}
												onChange={(v) =>
													setAttributes({ gridColumnsMobile: v ?? 1 })
												}
												min={1}
												max={2}
											/>
										</>
									) : null}
									<RangeControl
										label={__('Column gap (px)', 'nextora')}
										value={gridColumnGap}
										onChange={(v) => setAttributes({ gridColumnGap: v ?? 24 })}
										min={0}
										max={60}
									/>
									<RangeControl
										label={__('Row gap (px)', 'nextora')}
										value={gridRowGap}
										onChange={(v) => setAttributes({ gridRowGap: v ?? 24 })}
										min={0}
										max={60}
									/>
								</>
							)}

							{!(layoutMode === 'grid' && disableResponsiveCarousel) && (
								<>
									<p className="nextora-team-section__inspector-subheading">
										{layoutMode === 'grid'
											? __('Carousel (tablet & mobile)', 'nextora')
											: __('Carousel', 'nextora')}
									</p>

									{layoutMode === 'carousel' && (
										<RangeControl
											label={__('Slides per view (desktop)', 'nextora')}
											value={slidesPerView}
											onChange={(v) =>
												setAttributes({
													slidesPerView: v !== undefined ? Math.round(v * 100) / 100 : 4,
												})
											}
											min={1}
											max={6}
											step={0.1}
										/>
									)}
									<RangeControl
										label={__('Slides per view (tablet)', 'nextora')}
										value={slidesPerViewTablet}
										onChange={(v) =>
											setAttributes({
												slidesPerViewTablet: v !== undefined ? Math.round(v * 100) / 100 : 2.5,
											})
										}
										min={1}
										max={4}
										step={0.1}
									/>
									<RangeControl
										label={__('Slides per view (mobile)', 'nextora')}
										help={__(
											'Fractional values show a peek of the next card.',
											'nextora',
										)}
										value={slidesPerViewMobile}
										onChange={(v) =>
											setAttributes({
												slidesPerViewMobile: v !== undefined ? Math.round(v * 100) / 100 : 1.2,
											})
										}
										min={1}
										max={3}
										step={0.1}
									/>
									<RangeControl
										label={__('Space between (px)', 'nextora')}
										help={
											layoutMode === 'grid'
												? __('Spacing for tablet & mobile carousel only (desktop uses Column/Row gap).', 'nextora')
												: undefined
										}
										value={spaceBetween}
										onChange={(v) => setAttributes({ spaceBetween: v ?? 24 })}
										min={0}
										max={60}
									/>
								</>
							)}
						</>
					)}

					{!(layoutMode === 'grid' && disableResponsiveCarousel) && (
						<>
							<RangeControl
								label={__('Transition speed (ms)', 'nextora')}
								value={speed}
								onChange={(v) => setAttributes({ speed: v ?? 500 })}
								min={100}
								max={2000}
								step={100}
							/>
							<ToggleControl
								label={__('Loop', 'nextora')}
								checked={loop}
								onChange={(v) => setAttributes({ loop: v })}
							/>
							{cardTemplate !== 'template-02' && (
								<>
									<ToggleControl
										label={__('Free mode', 'nextora')}
										checked={freeMode}
										onChange={(v) => setAttributes({ freeMode: v })}
									/>
									<ToggleControl
										label={__('Grab cursor', 'nextora')}
										checked={grabCursor}
										onChange={(v) => setAttributes({ grabCursor: v })}
									/>
								</>
							)}
						</>
					)}
				</PanelBody>

				{!(layoutMode === 'grid' && disableResponsiveCarousel) && (
					<PanelBody title={__('Autoplay', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Enable autoplay', 'nextora')}
							checked={autoplay}
							onChange={(v) => setAttributes({ autoplay: v })}
						/>
						{autoplay && (
							<>
								<RangeControl
									label={__('Delay (ms)', 'nextora')}
									value={autoplayDelay}
									onChange={(v) => setAttributes({ autoplayDelay: v ?? 4000 })}
									min={1000}
									max={10000}
									step={500}
								/>
								<ToggleControl
									label={__('Pause on hover', 'nextora')}
									checked={pauseOnHover}
									onChange={(v) => setAttributes({ pauseOnHover: v })}
								/>
							</>
						)}
					</PanelBody>
				)}

				{cardTemplate !== 'template-02' && !(layoutMode === 'grid' && disableResponsiveCarousel) && (
					<PanelBody title={__('Pagination', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Show pagination', 'nextora')}
							checked={showPagination}
							onChange={(v) => setAttributes({ showPagination: v })}
						/>
						{showPagination && (
							<SelectControl
								label={__('Type', 'nextora')}
								value={paginationType}
								options={paginationTypeOptions}
								onChange={(v) =>
									setAttributes({
										paginationType:
											(v as TeamSectionAttributes['paginationType']) ?? 'bullets',
									})
								}
							/>
						)}
					</PanelBody>
				)}

				{(cardTemplate === 'template-02' || !(layoutMode === 'grid' && disableResponsiveCarousel)) && (
					<PanelBody title={__('Navigation', 'nextora')} initialOpen={false}>
						<ToggleControl
							label={__('Show arrows', 'nextora')}
							checked={showArrows}
							onChange={(v) => setAttributes({ showArrows: v })}
						/>
					</PanelBody>
				)}

				{isNuptse && (
					<PanelBody title={__('Typography', 'nextora')} initialOpen={false}>
						{([
							['nuptseNameFontSize', __('Name font size', 'nextora'), nuptseNameFontSize],
							['nuptseRoleFontSize', __('Role font size', 'nextora'), nuptseRoleFontSize],
						] as const).map(([attribute, label, value]) => (
							<BaseControl key={attribute} id={`nextora-team-${attribute}`} label={label}>
								<TeamFontSizePicker
									fontSizes={themeFontSizes}
									value={value || undefined}
									valueMode={/^[a-z][a-z0-9-]*$/i.test(value) ? 'slug' : 'literal'}
									onChange={(size, selectedItem) => setAttributes({ [attribute]: normalizeFontSize(size, selectedItem) })}
								/>
							</BaseControl>
						))}
					</PanelBody>
				)}
				<PanelColorSettings
					enableAlpha
					title={__('Colors', 'nextora')}
					colorSettings={[
						...(isNuptse ? [
							{
								value: colorValueForPicker(nuptseArrowColor, palette),
								onChange: (value: string | undefined) => setAttributes({ nuptseArrowColor: normalizeColorForStorage(value, palette) }),
								label: __('Arrow icon color', 'nextora'),
							},
							{
								value: colorValueForPicker(nuptseArrowBackgroundColor, palette),
								onChange: (value: string | undefined) => setAttributes({ nuptseArrowBackgroundColor: normalizeColorForStorage(value, palette) }),
								label: __('Arrow background', 'nextora'),
							},
						] : []),
						{
							value: colorValueForPicker(sectionBackgroundColor, palette),
							onChange: (v) => setAttributes({ sectionBackgroundColor: normalizeColorForStorage(v, palette) }),
							label: __('Background', 'nextora'),
						},
						{
							value: colorValueForPicker(edgeFadeColor, palette),
							onChange: (v: string | undefined) =>
								setAttributes({ edgeFadeColor: normalizeColorForStorage(v, palette) }),
							label: __('Edge fade overlay', 'nextora'),
						},
						{
							value: colorValueForPicker(nameColor, palette),
							onChange: (v: string | undefined) => setAttributes({ nameColor: normalizeColorForStorage(v, palette) }),
							label: __('Heading / Name', 'nextora'),
						},
						{
							value: colorValueForPicker(roleColor, palette),
							onChange: (v: string | undefined) => setAttributes({ roleColor: normalizeColorForStorage(v, palette) }),
							label: __('Role', 'nextora'),
						},
						...(cardTemplate !== 'overlay-social'
							? [
									{
										value: colorValueForPicker(bioColor, palette),
										onChange: (v: string | undefined) => setAttributes({ bioColor: normalizeColorForStorage(v, palette) }),
										label: __('Description / Bio', 'nextora'),
									},
									{
										value: colorValueForPicker(cardBackgroundColor, palette),
										onChange: (v: string | undefined) => setAttributes({ cardBackgroundColor: normalizeColorForStorage(v, palette) }),
										label: __('Card background', 'nextora'),
									},
									{
										value: colorValueForPicker(tagBackgroundColor, palette),
										onChange: (v: string | undefined) => setAttributes({ tagBackgroundColor: normalizeColorForStorage(v, palette) }),
										label: __('Tag background', 'nextora'),
									},
									{
										value: colorValueForPicker(tagTextColor, palette),
										onChange: (v: string | undefined) => setAttributes({ tagTextColor: normalizeColorForStorage(v, palette) }),
										label: __('Tag text', 'nextora'),
									},
							  ]
							: []),
						{
							value: colorValueForPicker(socialColor, palette),
							onChange: (v: string | undefined) => setAttributes({ socialColor: normalizeColorForStorage(v, palette) }),
							label: __('Social links', 'nextora'),
						},
						...(showPagination && cardTemplate !== 'template-02'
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
					]}
				/>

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
					{enableScrollAnimation !== false && <SelectControl
						label={__('Animation style', 'nextora')}
						value={scrollAnimationStyle}
						options={[
							{ label: __('Default', 'nextora'), value: 'default' },
							{ label: __('Sequential', 'nextora'), value: 'sequential' },
						]}
						onChange={(value) => setAttributes({ scrollAnimationStyle: value === 'sequential' ? 'sequential' : 'default' })}
						help={__('Default: the whole section fades up together. Sequential: cards appear one by one with a gentle upward motion.', 'nextora')}
					/>}
				</PanelBody>

				{cardTemplate !== 'platons' && <PanelBody title={__('Popup Drawer', 'nextora')} initialOpen={false}>
					<ToggleControl
						label={__('Enable member detail popup', 'nextora')}
						help={__(
							'When enabled, clicking a team member opens a slide-over panel from the right with full details.',
							'nextora',
						)}
						checked={enablePopup === true}
						onChange={(v) => setAttributes({ enablePopup: v })}
					/>
				</PanelBody>}
			</InspectorControls>

			{editingMember && (
				<Modal
					className="nextora-team-section__member-modal"
					title={
						editingMember.name
							? sprintf(__('Edit: %s', 'nextora'), editingMember.name)
							: __('Edit team member', 'nextora')
					}
					headerActions={
						<Button variant="primary" onClick={() => setEditingMemberId(null)}>
							{__('Done', 'nextora')}
						</Button>
					}
					onRequestClose={() => setEditingMemberId(null)}
				>
					<MemberEditForm
						member={editingMember}
						photoUrl={resolvePhotoUrl(editingMember, mediaUrlById)}
						cardTemplate={cardTemplate}
						enablePopup={enablePopup}
						onPatch={(patch) => patchMember(editingMember.id, patch)}
					/>
				</Modal>
			)}

			<div {...blockProps}>
				<div className="nextora-team-section__inner">
					{cardTemplate === 'template-02' ? (
						(() => {
							const safeActiveDeckIndex =
								members.length > 0
									? ((activeDeckIndex % members.length) + members.length) % members.length
									: 0;
							const currentDeckMember = members[safeActiveDeckIndex] ?? members[0];

							return (
								<div className="nextora-team-section__deck-container">
									<div className="nextora-team-section__deck-grid">
										<div className="nextora-team-section__deck-photo-col">
											<div className="nextora-team-section__deck-photo-stack">
												{members.map((member, idx) => {
													const photoUrl = resolvePhotoUrl(member, mediaUrlById);
													const isCurrent = idx === safeActiveDeckIndex;
													const offsetFromCurrent =
														(idx - safeActiveDeckIndex + members.length) % members.length;
													const rotateDeg = isCurrent ? 0 : ((offsetFromCurrent * 6) % 15) - 6;
													const zIndex = isCurrent ? 10 : members.length - offsetFromCurrent;
													const memberRadius =
														member.cardBorderRadius && member.cardBorderRadius > 0
															? member.cardBorderRadius
															: effectiveCardBorderRadius;

													return (
														<div
															key={member.id}
															className={`nextora-team-section__deck-photo-card ${isCurrent ? 'is-active' : ''} ${cardBgProps.className}`.trim()}
															style={{
																transform: `rotate(${rotateDeg}deg) scale(${isCurrent ? 1 : 0.94})`,
																zIndex,
																borderRadius: `${memberRadius}px`,
																...cardBgProps.style,
															}}
															onClick={() => setActiveDeckIndex(idx)}
														>
															<button
																type="button"
																className="nextora-team-section__card-edit"
																onClick={(e) => {
																	e.stopPropagation();
																	openMemberEditor(member.id);
																}}
															>
																{__('Edit member', 'nextora')}
															</button>
															{photoUrl ? (
																<img src={photoUrl} alt="" className="nextora-team-section__deck-photo-img" />
															) : (
																<div className="nextora-team-section__card-photo--empty" />
															)}
														</div>
													);
												})}
											</div>
										</div>
										{currentDeckMember && (
											<div className="nextora-team-section__deck-info-col">
												<div className="nextora-team-section__deck-info-stack">
													<div className="nextora-team-section__deck-info-pane is-active">
														<h4
															className={`nextora-team-section__deck-name ${nameColorProps.className}`.trim()}
															style={nameColorProps.style}
														>
															{currentDeckMember.name || __('Member name', 'nextora')}
														</h4>
														{currentDeckMember.role ? (
															<p
																className={`nextora-team-section__deck-role ${roleColorProps.className}`.trim()}
																style={roleColorProps.style}
															>
																{currentDeckMember.role}
															</p>
														) : null}
														{currentDeckMember.bio ? (
															<div
																className={`nextora-team-section__deck-bio ${bioColorProps.className}`.trim()}
																style={bioColorProps.style}
															>
																{currentDeckMember.bio}
															</div>
														) : null}

														{currentDeckMember.showSocialLinks && currentDeckMember.socialLinks.length > 0 && (
															<div className="nextora-team-section__deck-social">
																{currentDeckMember.socialLinks.map((link, lIdx) => (
																	<span
																		key={lIdx}
																		className={`nextora-team-section__deck-social-link ${socialColorProps.className}`.trim()}
																		style={socialColorProps.style}
																		title={getSocialPlatformLabel(link.platform)}
																		aria-label={getSocialPlatformLabel(link.platform)}
																	>
																		{renderSocialIcon(link.platform, 18)}
																	</span>
																))}
															</div>
														)}

														{showArrows && members.length > 1 && (
															<div className="nextora-team-section__deck-nav">
																<button
																	type="button"
																	className="nextora-team-section__deck-nav-btn nextora-team-section__deck-nav-btn--prev"
																	aria-label={__('Previous', 'nextora')}
																	onClick={() =>
																		setActiveDeckIndex(
																			(prev) => (prev - 1 + members.length) % members.length,
																		)
																	}
																>
																	<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="nextora-team-section__deck-nav-icon"><path d="m15 18-6-6 6-6"/></svg>
																</button>
																<button
																	type="button"
																	className="nextora-team-section__deck-nav-btn nextora-team-section__deck-nav-btn--next"
																	aria-label={__('Next', 'nextora')}
																	onClick={() =>
																		setActiveDeckIndex((prev) => (prev + 1) % members.length)
																	}
																>
																	<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="nextora-team-section__deck-nav-icon"><path d="m9 18 6-6-6-6"/></svg>
																</button>
															</div>
														)}
													</div>
												</div>
											</div>
										)}
									</div>
								</div>
							);
						})()
					) : (
						<div className="nextora-team-section__carousel-root">
							<div className="nextora-team-section__members-row" aria-label={__('Team members', 'nextora')}>
								{members.map((member) => {
									const photoUrl = resolvePhotoUrl(member, mediaUrlById);
									if (cardTemplate === 'platons') {
										return <PlatonsCard key={member.id} member={member} photoUrl={photoUrl} nameColorProps={nameColorProps} roleColorProps={roleColorProps} onEdit={() => openMemberEditor(member.id)} />;
									}
									const NameTag = isNuptse ? 'p' : 'h4';
									const memberRadius =
										member.cardBorderRadius && member.cardBorderRadius > 0
											? member.cardBorderRadius
											: effectiveCardBorderRadius;
									const photo = (
										<div
											className={
												photoUrl
													? 'nextora-team-section__card-photo'
													: 'nextora-team-section__card-photo nextora-team-section__card-photo--empty'
											}
										>
											{photoUrl ? (
												<img
													src={photoUrl}
													alt=""
													className="nextora-team-section__card-img"
												/>
											) : null}
											{cardTemplate === 'overlay-social' && member.showSocialLinks && member.socialLinks.length > 0 && (
												<div className="nextora-team-section__card-social-overlay">
													{member.socialLinks.map((link, lIdx) => (
														<span key={lIdx} className="nextora-team-section__card-social-link-overlay" aria-label={link.platform}>
															{renderSocialIcon(link.platform)}
														</span>
													))}
												</div>
											)}
										</div>
									);

									return (
										<article
											key={member.id}
											className={`nextora-team-section__card nextora-team-section__card--editable ${cardTemplate === 'template-03' ? 'nextora-team-section__card--taboche' : cardTemplate === 'overlay-social' ? 'nextora-team-section__card--overlay' : ''} ${isJimara ? '' : cardBgProps.className}`.trim()}
											style={
												{
													'--nextora-team-bio-clamp': member.bioLineClamp,
													'--nextora-team-card-radius': `${memberRadius}px`,
													borderRadius: `${memberRadius}px`,
													...(isJimara ? {} : cardBgProps.style),
												} as CSSProperties
											}
										>
											<button
												type="button"
												className="nextora-team-section__card-edit"
												onClick={() => openMemberEditor(member.id)}
											>
												{__('Edit member', 'nextora')}
											</button>
											{cardTemplate !== 'template-nuptse' ? photo : null}
											<div className={`nextora-team-section__card-body ${isJimara ? cardBgProps.className : ''}`.trim()} style={isJimara ? cardBgProps.style : undefined}>
												<NameTag
													className={`nextora-team-section__card-name ${isJimara ? 'has-medium-font-size' : nameFontProps.className} ${nameColorProps.className}`.trim()}
													style={{ ...nameColorProps.style, ...nameFontProps.style }}
												>
													{member.name || __('Member name', 'nextora')}
												</NameTag>
												{member.role ? (
													<p
														className={`nextora-team-section__card-role ${roleFontProps.className} ${roleColorProps.className}`.trim()}
														style={{ ...roleColorProps.style, ...roleFontProps.style }}
													>
														{member.role}
													</p>
												) : null}
												{!isHavsula && !isJimara && !isNuptse && cardTemplate !== 'overlay-social' && cardTemplate !== 'template-03' && member.tags.length > 0 && (
													<div className="nextora-team-section__card-tags">
														{member.tags.map((tag) =>
															tag ? (
																<span
																	key={tag}
																	className={`nextora-team-section__card-tag ${tagBgProps.className} ${tagTextColorProps.className}`.trim()}
																	style={{ ...tagBgProps.style, ...tagTextColorProps.style }}
																>
																	{tag}
																</span>
															) : null,
														)}
													</div>
												)}
												{!isHavsula && !isJimara && !isNuptse && cardTemplate !== 'overlay-social' && cardTemplate !== 'template-03' && member.bio ? (
													<p
														className={`nextora-team-section__card-bio ${bioColorProps.className}`.trim()}
														style={bioColorProps.style}
													>
														{member.bio}
													</p>
												) : null}
												{(cardTemplate === 'template-03' || isJimara || isHavsula) && member.showSocialLinks && member.socialLinks.length > 0 && (
													<div className="nextora-team-section__card-social">
														{member.socialLinks.map((link, lIdx) => (
															<span
																key={lIdx}
																className={`nextora-team-section__card-social-icon ${socialColorProps.className}`.trim()}
																style={socialColorProps.style}
																aria-label={getSocialPlatformLabel(link.platform)}
															>
																{renderSocialIcon(link.platform)}
															</span>
														))}
													</div>
												)}
												{cardTemplate === 'default' && member.showSocialLinks && member.socialLinks.length > 0 && (
													<div className="nextora-team-section__card-social">
														{member.socialLinks.map((link, lIdx) => (
															<span
																key={lIdx}
																className={`nextora-team-section__card-social-link ${socialColorProps.className}`.trim()}
																style={socialColorProps.style}
															>
																{getSocialPlatformLabel(link.platform)}
															</span>
														))}
													</div>
												)}
											</div>
											{cardTemplate === 'template-nuptse' ? photo : null}
										</article>
									);
								})}
							</div>

							{editorLayoutMode === 'carousel' && hasAnyFractional && (
								<div className="nextora-team-section__edge-overlay" aria-hidden="true" />
							)}

							{editorLayoutMode === 'carousel' && showArrows && members.length > 1 && (
								<>
									<button
										type="button"
										className={`nextora-team-section__arrow nextora-team-section__arrow--prev ${arrowClasses}`.trim()}
										style={arrowStyle}
										aria-label={__('Previous team member', 'nextora')}
									>
										<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
									</button>
									<button
										type="button"
										className={`nextora-team-section__arrow nextora-team-section__arrow--next ${arrowClasses}`.trim()}
										style={arrowStyle}
										aria-label={__('Next team member', 'nextora')}
									>
										<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
									</button>
								</>
							)}

							{editorLayoutMode === 'carousel' && showPagination && members.length > 1 && (
								<div className={`nextora-team-section__pagination swiper-pagination swiper-pagination-${paginationType}`} aria-hidden="true">
									{paginationType === 'bullets' &&
										members.map((_, i) => (
											<span
												key={i}
												className={`swiper-pagination-bullet ${i === 0 ? 'swiper-pagination-bullet-active' : ''}`}
											/>
										))}
									{paginationType === 'fraction' && (
										<span className="swiper-pagination-current">1 / {members.length}</span>
									)}
									{paginationType === 'progressbar' && (
										<span
											className="swiper-pagination-progressbar-fill"
											style={{ width: `${Math.round(100 / members.length)}%` }}
										/>
									)}
								</div>
							)}
						</div>
					)}
				</div>
			</div>
		</>
	);
}
