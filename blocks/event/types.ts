import type { ChangtseOptions } from './changtse-list';

export interface EventItem {
	id: string;
	day: string;
	month: string;
	year?: string;
	weekday?: string;
	category: string;
	title: string;
	description: string;
	location: string;
	time: string;
	organizer?: string;
	price: string;
	imageId: number;
	imageUrl: string;
	imageAlt: string;
	linkUrl: string;
	linkTarget: string;
	registerLabel: string;
	buttonIcon?: string;
	registerButtonIcon?: string;
}

export interface EventAttributes extends ChangtseOptions {
	template: string;
	events: EventItem[];
	showRegisterButton: boolean;
	showDate?: boolean;
	showImage?: boolean;
	showLocation?: boolean;
	showTime?: boolean;
	showOrganizer?: boolean;
	showDescription?: boolean;
	registerButtonText: string;
	registerButtonIcon?: string;
	template3Alternating: boolean;
	titleFontSize?: string;
	descriptionFontSize?: string;
	metaFontSize?: string;
	itemGap?: number;
	compactDescriptionColor?: string;
	cardBackgroundColor: string;
	cardBorderColor: string;
	dateBackgroundColor: string;
	dateDayColor: string;
	dateAccentColor: string;
	titleColor: string;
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
	slidesPerView: number;
	spaceBetween: number;
	tabletSlides: number;
	mobileSlides: number;
	edgeFadeColor?: string;
}

export type EventColorAttribute = keyof Pick<
	EventAttributes,
	| 'cardBackgroundColor'
	| 'cardBorderColor'
	| 'dateBackgroundColor'
	| 'dateDayColor'
	| 'dateAccentColor'
	| 'titleColor'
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
