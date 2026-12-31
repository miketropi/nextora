import type { ChangtseOptions } from '../event/changtse-list';

export interface EventTecAttributes extends ChangtseOptions {
	evergroveIncludeHidden?: boolean;
	havsulaShowCategories?: boolean;
	havsulaCategoryColor?: string;
	havsulaCategoryBackgroundColor?: string;
	template: string;
	template3Alternating: boolean;
	postsPerPage: number;
	category: string;
	timeframe: string;
	orderBy: string;
	order: string;
	excludeIds: string;
	showRegisterButton: boolean;
	showDate?: boolean;
	showImage?: boolean;
	showLocation?: boolean;
	showTime?: boolean;
	showOrganizer?: boolean;
	showDescription?: boolean;
	registerButtonText: string;
	registerButtonIcon?: string;
	cardBackgroundColor: string;
	cardBorderColor: string;
	dateBackgroundColor: string;
	dateDayColor: string;
	dateAccentColor: string;
	titleColor: string;
	evergroveTitleHoverColor?: string;
	evergroveButtonBorderWidth?: number;
	titleFontSize?: string;
	descriptionFontSize?: string;
	metaFontSize?: string;
	itemGap?: number;
	compactDescriptionColor?: string;
	metaColor: string;
	metaIconColor: string;
	registerBackgroundColor: string;
	registerTextColor: string;
	registerBorderColor: string;
	registerHoverTextColor: string;
	registerHoverBackgroundColor: string;
	registerHoverBorderColor: string;
	paginationColor: string;
	paginationActiveColor: string;
	enableScrollAnimation: boolean;
	enableCardScrollAnimation?: boolean;
	cardScrollAnimationStyle?: 'default' | 'sequential';
	enableAnimation?: boolean;
	animationStyle?: 'sequential' | 'default';
	autoplay: boolean;
	autoplayDelay: number;
	loop: boolean;
	speed: number;
	showArrows: boolean;
	showPagination: boolean;
	hideArrowsOnMobile?: boolean;
	hidePaginationOnMobile?: boolean;
	slidesPerView: number;
	spaceBetween: number;
	tabletSlides: number;
	mobileSlides: number;
	edgeFadeColor?: string;
}

export type EventTecColorAttribute = keyof Pick<
	EventTecAttributes,
	| 'cardBackgroundColor'
	| 'cardBorderColor'
	| 'dateBackgroundColor'
	| 'dateDayColor'
	| 'dateAccentColor'
	| 'titleColor'
	| 'evergroveTitleHoverColor'
	| 'metaColor'
	| 'metaIconColor'
	| 'registerBackgroundColor'
	| 'registerTextColor'
	| 'registerBorderColor'
	| 'registerHoverTextColor'
	| 'registerHoverBackgroundColor'
	| 'registerHoverBorderColor'
	| 'paginationColor'
	| 'paginationActiveColor'
	| 'edgeFadeColor'
>;
