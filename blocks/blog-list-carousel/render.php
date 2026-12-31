<?php

/**
 * Blog list carousel — dynamic block (WP_Query loop + Swiper markup).
 *
 * @package Nextora
 *
 * @var array<string, mixed> $attributes Block attributes.
 * @var string               $content    Inner blocks (unused).
 * @var WP_Block             $block      Block instance.
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! function_exists( 'nextora_blc_resolve_color' ) ) {
    /**
     * Preset slug, hex, or Global Styles token → CSS color value.
     */
    function nextora_blc_resolve_color( string $raw ): string {
        $raw = trim( $raw );
        if ( '' === $raw ) {
            return '';
        }

        if ( 'transparent' === $raw || 'rgba(0,0,0,0)' === $raw || '#00000000' === $raw ) {
            return 'transparent';
        }

        if ( preg_match( '/^var:preset\|color\|([a-z0-9_-]+)$/i', $raw, $preset_m ) ) {
            $slug = sanitize_html_class( strtolower( $preset_m[1] ) );
            return 'transparent' === $slug ? 'transparent' : 'var(--wp--preset--color--' . $slug . ')';
        }

        if ( preg_match( '/^#([0-9a-f]{8})$/i', $raw ) ) {
            return strtolower( $raw );
        }

        $hex = sanitize_hex_color( $raw );
        if ( is_string( $hex ) && '' !== $hex ) {
            return $hex;
        }

        if ( preg_match( '/^var\(\s*--wp--preset--color--[a-z0-9_-]+\s*\)$/i', $raw ) ) {
            $normalized = preg_replace( '/\s+/', ' ', $raw );

            return is_string( $normalized ) ? $normalized : $raw;
        }

        if ( preg_match( '/^[a-z0-9-]+$/', $raw ) ) {
            $slug = sanitize_html_class( strtolower( $raw ) );
            return 'transparent' === $slug ? 'transparent' : 'var(--wp--preset--color--' . $slug . ')';
        }

        return $raw;
    }
}

if ( ! function_exists( 'nextora_blc_get_color_props' ) ) {
    /**
     * Resolves a stored color attribute into standard Gutenberg classes and inline style.
     * Theme preset -> has-text-color has-[slug]-color / has-background has-[slug]-background-color
     * Custom hex/rgb -> style="color: #hex;" / style="background-color: #hex;".
     *
     * @param string $color Color attribute value.
     * @param string $type  'color', 'background', or 'border'.
     *
     * @return array{class: string, style: string, slug: string, value: string}
     */
    function nextora_blc_get_color_props( string $color, string $type = 'color' ): array {
        $color = trim( $color );
        if ( '' === $color ) {
            return array( 'class' => '', 'style' => '', 'slug' => '', 'value' => '' );
        }

        if (
            'transparent' === $color ||
            'rgba(0,0,0,0)' === $color ||
            '#00000000' === $color
        ) {
            if ( 'border' === $type ) {
                return array(
                    'class' => '',
                    'style' => 'border-color:transparent;',
                    'slug'  => 'transparent',
                    'value' => 'transparent',
                );
            }
            if ( 'background' === $type ) {
                return array(
                    'class' => 'has-background has-transparent-background-color',
                    'style' => 'background-color:transparent;',
                    'slug'  => 'transparent',
                    'value' => 'transparent',
                );
            }
            return array(
                'class' => 'has-text-color has-transparent-color',
                'style' => 'color:transparent;',
                'slug'  => 'transparent',
                'value' => 'transparent',
            );
        }

        $slug = '';
        if ( preg_match( '/^var:preset\|color\|([a-z0-9_-]+)$/i', $color, $m ) ) {
            $slug = sanitize_html_class( strtolower( $m[1] ) );
        } elseif ( preg_match( '/^var\(\s*--wp--preset--color--([a-z0-9_-]+)\s*\)$/i', $color, $m ) ) {
            $slug = sanitize_html_class( strtolower( $m[1] ) );
        } elseif ( preg_match( '/^[a-z0-9_-]+$/i', $color ) && ! preg_match( '/^[0-9a-f]{3,8}$/i', $color ) ) {
            $slug = sanitize_html_class( strtolower( $color ) );
        }

        if ( 'transparent' === $slug ) {
            if ( 'border' === $type ) {
                return array(
                    'class' => '',
                    'style' => 'border-color:transparent;',
                    'slug'  => 'transparent',
                    'value' => 'transparent',
                );
            }
            if ( 'background' === $type ) {
                return array(
                    'class' => 'has-background has-transparent-background-color',
                    'style' => 'background-color:transparent;',
                    'slug'  => 'transparent',
                    'value' => 'transparent',
                );
            }
            return array(
                'class' => 'has-text-color has-transparent-color',
                'style' => 'color:transparent;',
                'slug'  => 'transparent',
                'value' => 'transparent',
            );
        }

        if ( '' !== $slug ) {
            if ( 'background' === $type ) {
                return array(
                    'class' => 'has-background has-' . $slug . '-background-color',
                    'style' => '',
                    'slug'  => $slug,
                    'value' => 'var(--wp--preset--color--' . $slug . ')',
                );
            }
            if ( 'border' === $type ) {
                return array(
                    'class' => 'has-border-color has-' . $slug . '-border-color',
                    'style' => '',
                    'slug'  => $slug,
                    'value' => 'var(--wp--preset--color--' . $slug . ')',
                );
            }
            return array(
                'class' => 'has-text-color has-' . $slug . '-color',
                'style' => '',
                'slug'  => $slug,
                'value' => 'var(--wp--preset--color--' . $slug . ')',
            );
        }

        // Custom hex / rgb / hsl
        if ( 'background' === $type ) {
            return array(
                'class' => 'has-background',
                'style' => 'background-color:' . esc_attr( $color ) . ';',
                'slug'  => '',
                'value' => $color,
            );
        }
        if ( 'border' === $type ) {
            return array(
                'class' => 'has-border-color',
                'style' => 'border-color:' . esc_attr( $color ) . ';',
                'slug'  => '',
                'value' => $color,
            );
        }
        return array(
            'class' => 'has-text-color',
            'style' => 'color:' . esc_attr( $color ) . ';',
            'slug'  => '',
            'value' => $color,
        );
    }
}

if ( ! function_exists( 'nextora_blc_merge_block_support_styles' ) ) {
    /**
     * Merge block-support spacing/color inline CSS (Dimensions panel) into custom vars.
     *
     * @param array<string, mixed> $attributes Block attributes.
     */
    function nextora_blc_merge_block_support_styles( string $inline_style, array $attributes ): string {
        if ( ! function_exists( 'wp_style_engine_get_styles' ) ) {
            return $inline_style;
        }

        $style = isset( $attributes['style'] ) && is_array( $attributes['style'] ) ? $attributes['style'] : array();
        if ( array() === $style ) {
            return $inline_style;
        }

        $engine_styles = wp_style_engine_get_styles( $style );
        $css           = isset( $engine_styles['css'] ) && is_string( $engine_styles['css'] )
            ? trim( $engine_styles['css'] ) : '';

        if ( '' === $css ) {
            return $inline_style;
        }

        return '' !== $inline_style ? $inline_style . ';' . $css : $css;
    }
}

if ( ! function_exists( 'nextora_blc_post_placeholder_image_url' ) ) {
    /**
     * Landscape placeholder when a post has no featured image.
     */
    function nextora_blc_post_placeholder_image_url(): string {
        $url = get_theme_file_uri( 'assets/images/placeholder/general-img-landscape.png' );

        /** @var string $url */
        $url = apply_filters( 'nextora_blog_list_carousel_post_placeholder_image_url', $url );

        return $url;
    }
}

if ( ! function_exists( 'nextora_blc_render_placeholder_image_html' ) ) {
    /**
     * Placeholder markup for cards without a usable featured image.
     */
    function nextora_blc_render_placeholder_image_html( string $placeholder_url, string $permalink = '' ): string {
        $img = sprintf(
        	'<img src="%1$s" alt="" class="nextora-blc__card-img nextora-blc__card-img-placeholder" loading="lazy" decoding="async" aria-hidden="true" />',
        	esc_url( $placeholder_url ),
        );
        if ( '' !== $permalink ) {
            $img = sprintf(
            	'<a href="%1$s" class="nextora-blc__card-image-link" tabindex="-1" aria-hidden="true">%2$s</a>',
            	esc_url( $permalink ),
            	$img,
            );
        }

        return '<div class="nextora-blc__card-image">' . $img . '</div>';
    }
}

if ( ! function_exists( 'nextora_blc_render_card_image_html' ) ) {
    /**
     * Featured image markup, falling back to the theme placeholder when missing or broken.
     */
    function nextora_blc_render_card_image_html(
    	int $post_id,
    	string $title,
    	string $image_size,
    	string $placeholder_url,
    	string $permalink = '',
    ): string {
        $thumb_id = (int) get_post_thumbnail_id( $post_id );
        if ( $thumb_id > 0 ) {
            $src = wp_get_attachment_image_src( $thumb_id, $image_size );
            if ( is_array( $src ) && ! empty( $src[0] ) ) {
                $alt = get_post_meta( $thumb_id, '_wp_attachment_image_alt', true );
                if ( ! is_string( $alt ) || '' === $alt ) {
                    $alt = $title;
                }
                $img     = wp_get_attachment_image(
                	$thumb_id,
                	$image_size,
                	false,
                	array(
                        'class'                         => 'nextora-blc__card-img',
                        'alt'                           => esc_attr( $alt ),
                        'loading'                       => 'lazy',
                        'decoding'                      => 'async',
                        'data-nextora-blc-fallback-src' => esc_url( $placeholder_url ),
                    ),
                );
                if ( is_string( $img ) && '' !== $img ) {
                    if ( '' !== $permalink ) {
                        $img = sprintf(
                        	'<a href="%1$s" class="nextora-blc__card-image-link" tabindex="-1" aria-hidden="true">%2$s</a>',
                        	esc_url( $permalink ),
                        	$img,
                        );
                    }

                    return '<div class="nextora-blc__card-image">' . $img . '</div>';
                }
            }
        }

        return nextora_blc_render_placeholder_image_html( $placeholder_url, $permalink );
    }
}

if ( ! function_exists( 'nextora_blc_render_readmore_arrow_icon' ) ) {
	/**
	 * Decorative arrow for template-1 read-more links.
	 */
	function nextora_blc_render_readmore_arrow_icon(): string {
		return '<span class="nextora-blc__card-readmore-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>';
	}
}

if ( ! function_exists( 'nextora_blc_render_readmore_diagonal_arrow_icon' ) ) {
	/**
	 * Decorative diagonal arrow for template-6 read-more links.
	 */
	function nextora_blc_render_readmore_diagonal_arrow_icon(): string {
		return '<span class="nextora-blc__card-readmore-icon nextora-blc__card-readmore-icon--diagonal" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none" focusable="false"><path d="M6.34357 5.31048L12.7351 5.31039M12.7351 5.31039L12.7351 11.611M12.7351 5.31039L5.31045 12.735" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
	}
}

if ( ! function_exists( 'nextora_blc_render_meta_icon' ) ) {
	/**
	 * Lucide-style meta icons for cards.
	 */
	function nextora_blc_render_meta_icon( string $type, string $extra_classes = '', string $extra_style = '' ): string {
		$classes = 'nextora-blc__card-meta-icon' . ( '' !== $extra_classes ? ' ' . $extra_classes : '' );
		$style   = '' !== $extra_style ? ' style="' . esc_attr( $extra_style ) . '"' : '';

		$svg = '';
		if ( ! function_exists( 'nextora_get_lucide_svg' ) ) {
			$lucide_path = get_theme_file_path( 'blocks/advanced-icon/lucide.php' );
			if ( ! file_exists( $lucide_path ) ) {
				$lucide_path = dirname( __DIR__ ) . '/advanced-icon/lucide.php';
			}
			if ( file_exists( $lucide_path ) ) {
				require_once $lucide_path;
			}
		}

		if ( function_exists( 'nextora_get_lucide_svg' ) ) {
			$icon_name = 'comment' === $type ? 'message-circle' : ( 'calendar' === $type ? 'calendar' : ( ( 'user' === $type || 'author' === $type ) ? 'user' : 'folder' ) );
			$svg       = nextora_get_lucide_svg( $icon_name, 14, 'currentColor', 1.8 );
		}

		if ( '' === $svg ) {
			if ( 'comment' === $type ) {
				$svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg>';
			} elseif ( 'calendar' === $type ) {
				$svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>';
			} elseif ( 'user' === $type || 'author' === $type ) {
				$svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
			} else {
				$svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>';
			}
		}

		return '<span class="' . esc_attr( $classes ) . '"' . $style . ' aria-hidden="true">' . $svg . '</span>';
	}
}

if ( ! function_exists( 'nextora_blc_get_template_defaults' ) ) {
	/**
	 * Default attribute overrides for specific card templates.
	 *
	 * @param string $template Template slug.
	 *
	 * @return array<string, mixed>
	 */
	function nextora_blc_get_template_defaults( string $template ): array {
		if ( 'template-11' === $template ) {
			return array(
				'layoutMode' => 'grid', 'postsPerPage' => 2, 'gridColumns' => 1,
				'gridColumnGap' => 0, 'gridRowGap' => 60, 'spaceBetween' => 30,
				'slidesPerView' => 1, 'slidesPerViewTablet' => 1, 'slidesPerViewMobile' => 1,
				'showImage' => true, 'imageAspectRatio' => '3-2', 'imageBorderRadius' => 14,
				'cardBorderRadius' => 14, 'cardPadding' => 36, 'showTitle' => true,
				'titleFontSize' => 'medium', 'titleLineClamp' => 2,
				'showAuthor' => true, 'showDate' => true, 'dateFormat' => 'F j, Y',
				'showCategory' => false, 'showComments' => false, 'showExcerpt' => true,
				'showReadMore' => true, 'readMoreText' => 'Read more', 'cardLinkBehavior' => 'title-only',
				'showArrows' => false, 'showPagination' => false, 'arrowsDesktopDotsMobile' => false,
				'loop' => false, 'autoplay' => false,
			);
		}
		if ( 'template-12' === $template ) {
			return array(
				'layoutMode' => 'grid', 'postsPerPage' => 3, 'gridColumns' => 3,
				'gridColumnGap' => 32, 'gridRowGap' => 32,
				'slidesPerView' => 3, 'slidesPerViewTablet' => 2, 'slidesPerViewMobile' => 1,
				'showImage' => true, 'imageAspectRatio' => '4-3', 'imageBorderRadius' => 0,
				'cardBorderRadius' => 0, 'cardPadding' => 0, 'showTitle' => true,
				'titleFontSize' => 'medium', 'titleLineClamp' => 2, 'showExcerpt' => true,
				'excerptFontSize' => 'base', 'cardTitleColor' => 'primary', 'cardExcerptColor' => 'paragraph',
				'showDate' => true, 'showCategory' => false, 'showAuthor' => false, 'showReadMore' => false,
				'cardLinkBehavior' => 'title-only', 'showArrows' => false, 'showPagination' => false,
				'arrowsDesktopDotsMobile' => false, 'autoplay' => false, 'loop' => false,
			);
		}
		if ( 'template-10' === $template ) {
			return array(
				'layoutMode' => 'carousel', 'postsPerPage' => 6, 'slidesPerView' => 3,
				'slidesPerViewTablet' => 2, 'slidesPerViewMobile' => 1, 'spaceBetween' => 30,
				'gridColumns' => 3, 'gridColumnGap' => 30, 'gridRowGap' => 30,
				'showImage' => true, 'imageAspectRatio' => '5-6', 'imageBorderRadius' => 0,
				'cardBorderRadius' => 20, 'cardPadding' => 30, 'showTitle' => true,
				'titleFontSize' => 'medium', 'titleLineClamp' => 2,
				'cardTitleColor' => 'base', 'cardExcerptColor' => 'base', 'cardMetaColor' => 'secondary',
				'showAuthor' => true, 'showDate' => true, 'dateFormat' => 'F j, Y',
				'showCategory' => false, 'showComments' => false, 'showExcerpt' => false,
				'showReadMore' => false, 'cardLinkBehavior' => 'title-only',
				'showArrows' => true, 'showPagination' => false, 'arrowsDesktopDotsMobile' => false,
				'loop' => true, 'autoplay' => false,
			);
		}
		if ( 'template-8' === $template ) {
			return array(
				'layoutMode' => 'carousel', 'postsPerPage' => 6, 'slidesPerView' => 3,
				'slidesPerViewTablet' => 2, 'slidesPerViewMobile' => 1, 'spaceBetween' => 30,
				'gridColumns' => 3, 'gridColumnGap' => 30, 'gridRowGap' => 30,
				'showImage' => true, 'imageAspectRatio' => '3-2', 'imageBorderRadius' => 5,
				'cardBorderRadius' => 0, 'cardPadding' => 20, 'showTitle' => true,
				'titleFontSize' => 'medium', 'titleLineClamp' => 2,
				'showDate' => true, 'dateFormat' => 'F j, Y', 'showComments' => true,
				'showAuthor' => true, 'showExcerpt' => false, 'showCategory' => false,
				'showReadMore' => false, 'cardLinkBehavior' => 'title-only',
				'showArrows' => false, 'showPagination' => true, 'autoplay' => false,
				'arrowsDesktopDotsMobile' => false, 'loop' => true,
			);
		}
		if ( 'template-9' === $template ) {
			return array(
				'layoutMode'          => 'carousel',
				'postsPerPage'        => 6,
				'slidesPerView'       => 3,
				'slidesPerViewTablet' => 2,
				'slidesPerViewMobile' => 1,
				'spaceBetween'        => 30,
				'imageAspectRatio'    => '3-2',
				'imageBorderRadius'   => 0,
				'cardBorderRadius'    => 0,
				'cardPadding'         => 0,
				'showImage'           => true,
				'showAuthor'          => true,
				'showDate'            => true,
				'dateFormat'          => 'M j, Y',
				'showCategory'        => false,
				'showExcerpt'         => false,
				'showReadMore'        => false,
				'cardLinkBehavior'    => 'title-only',
				'showArrows'          => false,
				'showPagination'      => false,
				'loop'                => true,
				'autoplay'            => true,
				'autoplayDelay'       => 4000,
				'pauseOnHover'        => true,
			);
		}
		if ( 'template-7' === $template ) {
			return array(
				'layoutMode' => 'carousel', 'postsPerPage' => 6, 'slidesPerView' => 3,
				'slidesPerViewTablet' => 2, 'slidesPerViewMobile' => 1, 'spaceBetween' => 26,
				'imageAspectRatio' => '3-2', 'imageBorderRadius' => 0, 'cardBorderRadius' => 8,
				'showDate' => true, 'dateFormat' => 'M j, Y', 'showCategory' => false,
				'showAuthor' => false, 'showExcerpt' => true, 'showReadMore' => true,
				'readMoreText' => 'Read story', 'cardLinkBehavior' => 'title-only',
				'showArrows' => false, 'showPagination' => true, 'autoplay' => false, 'loop' => false,
			);
		}
		if ( 'template-1' === $template ) {
			return array(
				'layoutMode'          => 'grid',
				'gridColumns'         => 3,
				'gridColumnGap'       => 26,
				'gridRowGap'          => 26,
				'spaceBetween'        => 26,
				'slidesPerView'       => 3,
				'slidesPerViewTablet' => 2,
				'slidesPerViewMobile' => 1,
				'imageAspectRatio'    => '16-10',
				'imageBorderRadius'   => 0,
				'cardBorderRadius'    => 20,
				'cardPadding'         => 24,
				'showExcerpt'         => false,
				'showReadMore'        => true,
				'readMoreText'        => 'Read story',
				'cardLinkBehavior'    => 'title-only',
				'showPagination'      => false,
				'showArrows'          => false,
				'showDate'            => true,
				'showCategory'        => true,
				'dateFormat'          => 'M j, Y',
			);
		}

		if ( 'template-2' === $template ) {
			return array(
				'layoutMode'          => 'grid',
				'gridColumns'         => 1,
				'gridColumnGap'       => 0,
				'gridRowGap'          => 32,
				'spaceBetween'        => 24,
				'slidesPerView'       => 1,
				'slidesPerViewTablet' => 1,
				'slidesPerViewMobile' => 1,
				'imageAspectRatio'    => '4-3',
				'imageBorderRadius'   => 10,
				'imageWidthPercent'   => 40,
				'cardBorderRadius'    => 0,
				'cardPadding'         => 0,
				'showExcerpt'         => true,
				'showReadMore'        => true,
				'readMoreText'        => 'Read More',
				'cardLinkBehavior'    => 'title-only',
				'titleFontSize'       => 'medium',
				'showPagination'      => false,
				'showArrows'          => false,
				'showDate'            => true,
				'showCategory'        => true,
				'dateFormat'          => 'M j, Y',
			);
		}

		if ( 'template-3' === $template ) {
			return array(
				'layoutMode'          => 'grid',
				'gridColumns'         => 3,
				'gridColumnGap'       => 24,
				'gridRowGap'          => 24,
				'spaceBetween'        => 24,
				'slidesPerView'       => 3,
				'slidesPerViewTablet' => 2,
				'slidesPerViewMobile' => 1,
				'imageAspectRatio'    => '16-10',
				'imageBorderRadius'   => 16,
				'cardBorderRadius'    => 16,
				'cardPadding'         => 0,
				'titleFontSize'       => 'medium-plus',
				'showExcerpt'         => true,
				'showReadMore'        => false,
				'cardLinkBehavior'    => 'full-card',
				'showPagination'      => false,
				'showArrows'          => false,
				'showDate'            => true,
				'showCategory'        => true,
				'showAuthor'          => false,
				'excerptLineClamp'    => 3,
			);
		}

		if ( 'template-4' === $template ) {
			return array(
				'layoutMode'          => 'grid',
				'gridColumns'         => 1,
				'gridColumnGap'       => 0,
				'gridRowGap'          => 32,
				'spaceBetween'        => 24,
				'slidesPerView'       => 1,
				'slidesPerViewTablet' => 1,
				'slidesPerViewMobile' => 1,
				'imageAspectRatio'    => '4-3',
				'imageBorderRadius'   => 0,
				'imageWidthPercent'   => 42,
				'cardBorderRadius'    => 16,
				'cardPadding'         => 36,
				'cardBackgroundColor' => 'surface',
				'showExcerpt'         => true,
				'showReadMore'        => true,
				'readMoreText'        => 'Read More',
				'cardLinkBehavior'    => 'title-only',
				'titleFontSize'       => 'medium-plus',
				'showPagination'      => false,
				'showArrows'          => false,
				'showDate'            => true,
				'showCategory'        => true,
				'dateFormat'          => 'M j, Y',
			);
		}

		if ( 'template-5' === $template ) {
			return array(
				'layoutMode'          => 'carousel',
				'slidesPerView'       => 2,
				'slidesPerViewTablet' => 2,
				'slidesPerViewMobile' => 1,
				'spaceBetween'        => 30,
				'imageAspectRatio'    => '16-10',
				'cardBorderRadius'    => 10,
				'showTitle'           => true,
				'titleFontSize'       => 'medium-plus',
				'titleLineClamp'      => 2,
				'showDate'            => true,
				'dateFormat'          => 'F j, Y',
				'showExcerpt'         => false,
				'showCategory'        => false,
				'showAuthor'          => false,
				'showReadMore'        => true,
				'readMoreText'        => 'Read More',
				'cardLinkBehavior'    => 'full-card',
				'showArrows'          => true,
				'arrowStyle'          => 'circle',
				'showPagination'      => false,
				'arrowsDesktopDotsMobile' => true,
				'loop'                => true,
			);
		}

		if ( 'template-6' === $template ) {
			return array(
				'layoutMode'          => 'grid',
				'gridColumns'         => 4,
				'gridColumnGap'       => 30,
				'gridRowGap'          => 35,
				'spaceBetween'        => 30,
				'slidesPerView'       => 4,
				'slidesPerViewTablet' => 2,
				'slidesPerViewMobile' => 1,
				'postsPerPage'        => 4,
				'showImage'           => true,
				'imageAspectRatio'    => '3-2',
				'imageBorderRadius'   => 30,
				'cardBorderRadius'    => 30,
				'cardPadding'         => 20,
				'showTitle'           => true,
				'titleFontSize'       => 'medium',
				'titleLineClamp'      => 2,
				'showDate'            => true,
				'dateFormat'          => 'F j, Y',
				'showExcerpt'         => false,
				'showCategory'        => false,
				'showAuthor'          => false,
				'showReadMore'        => true,
				'readMoreText'        => 'Read More',
				'cardLinkBehavior'    => 'title-only',
				'showPagination'      => false,
				'showArrows'          => false,
			);
		}

		return array();
	}
}

// ── Normalize template & merge template defaults ──
$card_template_raw = isset( $attributes['cardTemplate'] ) ? (string) $attributes['cardTemplate'] : 'default';
$card_template     = in_array( $card_template_raw, array( 'template-7', 'template-8', 'template-9', 'template-10', 'template-11', 'template-12' ), true ) ? $card_template_raw : ( in_array( $card_template_raw, array( 'template-1', 'news-grid' ), true )
	? 'template-1'
	: ( in_array( $card_template_raw, array( 'template-2' ), true ) ? 'template-2'
	: ( in_array( $card_template_raw, array( 'template-3', 'overlay-grid' ), true ) ? 'template-3'
	: ( in_array( $card_template_raw, array( 'template-4' ), true ) ? 'template-4'
	: ( in_array( $card_template_raw, array( 'template-5' ), true ) ? 'template-5'
	: ( in_array( $card_template_raw, array( 'template-6' ), true ) ? 'template-6' : 'default' ) ) ) ) ) );

$template_defaults = nextora_blc_get_template_defaults( $card_template );
if ( ! in_array( $card_template, array( 'template-11', 'template-12' ), true ) ) {
	$attributes = array_merge(
		array( 'postsPerPage' => 6, 'slidesPerView' => 3, 'slidesPerViewTablet' => 2, 'showReadMore' => false, 'readMoreText' => 'Read More →' ),
		$attributes,
	);
}
$is_gracewell      = 'template-12' === $card_template;
// These defaults moved out of block.json so Changtse options can serialize even
// when they match the former generic defaults. Preserve older cards unchanged.
if ( ! in_array( $card_template, array( 'template-8', 'template-9', 'template-10', 'template-11', 'template-12' ), true ) ) {
	$attributes = array_merge(
		array(
			'gridColumnGap' => 24, 'gridRowGap' => 24, 'imageAspectRatio' => '4-3',
			'imageBorderRadius' => 8, 'titleFontSize' => '', 'showExcerpt' => true,
			'dateFormat' => 'd M Y', 'showCategory' => true, 'showAuthor' => false,
			'cardLinkBehavior' => 'full-card', 'slidesPerViewMobile' => 1.15,
			'spaceBetween' => 24, 'loop' => false, 'cardPadding' => 0,
		),
		$attributes,
	);
}
$parsed_attrs      = isset( $block ) && $block instanceof WP_Block && isset( $block->parsed_block['attrs'] ) && is_array( $block->parsed_block['attrs'] )
	? $block->parsed_block['attrs']
	: array();
$attributes        = array_merge( $template_defaults, $attributes, $parsed_attrs );
if ( 'template-7' === $card_template || $is_gracewell ) {
	$attributes = array_merge( $attributes, $template_defaults, $parsed_attrs );
}

// ── Build WP_Query args ──
$post_type = isset( $attributes['postType'] ) && is_string( $attributes['postType'] )
    ? sanitize_text_field( $attributes['postType'] ) : 'post';

$posts_per_page = isset( $attributes['postsPerPage'] ) ? (int) $attributes['postsPerPage'] : 6;
$posts_per_page = max( 1, min( 24, $posts_per_page ) );

$order_by = isset( $attributes['orderBy'] ) && is_string( $attributes['orderBy'] )
    ? $attributes['orderBy'] : 'date';
$allowed_orderby = array( 'date', 'title', 'modified', 'rand', 'menu_order', 'comment_count' );
if ( ! in_array( $order_by, $allowed_orderby, true ) ) {
    $order_by = 'date';
}

$order = isset( $attributes['order'] ) && is_string( $attributes['order'] )
    ? strtoupper( $attributes['order'] ) : 'DESC';
$order = 'ASC' === $order ? 'ASC' : 'DESC';

$offset        = isset( $attributes['offset'] ) ? max( 0, min( 20, (int) $attributes['offset'] ) ) : 0;
$ignore_sticky = ! isset( $attributes['ignoreSticky'] ) || (bool) $attributes['ignoreSticky'];

$args = array(
    'post_type'           => $post_type,
    'posts_per_page'      => $posts_per_page,
    'orderby'             => $order_by,
    'order'               => $order,
    'offset'              => $offset,
    'ignore_sticky_posts' => $ignore_sticky,
    'post_status'         => 'publish',
    'no_found_rows'       => true,
);

$query_related = isset( $attributes['queryRelated'] ) && (bool) $attributes['queryRelated'];

if ( $query_related && is_singular( $post_type ) ) {
    $current_post_id = (int) get_queried_object_id();
    if ( $current_post_id <= 0 ) {
        $current_post_id = (int) get_the_ID();
    }

    if ( $current_post_id > 0 ) {
        $related_cats = wp_get_post_categories( $current_post_id, array( 'fields' => 'ids' ) );
        if ( is_array( $related_cats ) && array() !== $related_cats ) {
            $args['category__in'] = array_map( 'intval', $related_cats );
        } else {
            $args['post__in'] = array( 0 );
        }

        $args['post__not_in'] = array( $current_post_id );
    }
} else {
    $categories = isset( $attributes['categories'] ) && is_array( $attributes['categories'] )
        ? $attributes['categories'] : array();
    if ( array() !== $categories ) {
        $args['category__in'] = array_map( 'intval', $categories );
    }
}

// Tags
$tags = isset( $attributes['tags'] ) && is_array( $attributes['tags'] )
    ? $attributes['tags'] : array();
if ( array() !== $tags ) {
    $args['tag__in'] = array_map( 'intval', $tags );
}

// Custom taxonomy
$tax_query_slug = isset( $attributes['taxonomyQuery'] ) && is_string( $attributes['taxonomyQuery'] )
    ? sanitize_text_field( $attributes['taxonomyQuery'] ) : '';
$tax_terms = isset( $attributes['taxonomyTerms'] ) && is_array( $attributes['taxonomyTerms'] )
    ? $attributes['taxonomyTerms'] : array();
if ( '' !== $tax_query_slug && array() !== $tax_terms ) {
    $args['tax_query'] = array(
        array(
            'taxonomy' => $tax_query_slug,
            'field'    => 'slug',
            'terms'    => array_map( 'sanitize_text_field', $tax_terms ),
        ),
    );
}

// Exclude IDs
$exclude = isset( $attributes['excludeIds'] ) && is_string( $attributes['excludeIds'] )
    ? trim( $attributes['excludeIds'] ) : '';
if ( '' !== $exclude ) {
    $manual_exclude = array_filter(
    	array_map( 'intval', explode( ',', $exclude ) ),
    	static fn( int $id ): bool => $id > 0,
    );
    $existing_exclude = isset( $args['post__not_in'] ) && is_array( $args['post__not_in'] )
        ? $args['post__not_in'] : array();
    $args['post__not_in'] = array_values(
    	array_unique( array_merge( $existing_exclude, $manual_exclude ) ),
    );
}

/**
 * Filter WP_Query arguments for the blog list carousel block.
 *
 * @param array<string, mixed> $args       Query arguments.
 * @param array<string, mixed> $attributes Block attributes.
 */
$args = (array) apply_filters( 'nextora_blog_list_carousel_query_args', $args, $attributes );

$query = new WP_Query( $args );

// ── No posts ──
if ( ! $query->have_posts() ) {
    $wrapper_attributes = get_block_wrapper_attributes(
    	array( 'class' => 'nextora-blog-list-carousel' ),
    );
    echo '<div ' . $wrapper_attributes . '><p class="nextora-blc__empty">' . esc_html__( 'No posts found.', 'nextora' ) . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
    return;
}

// ── Extract display attrs ──
// Card display
$show_image    = ! isset( $attributes['showImage'] ) || (bool) $attributes['showImage'];
$image_ratio   = isset( $attributes['imageAspectRatio'] ) && is_string( $attributes['imageAspectRatio'] )
    ? $attributes['imageAspectRatio'] : '4-3';
$allowed_ratios = array( '16-9', '16-10', '4-3', '3-2', '5-6', '1-1' );
if ( ! in_array( $image_ratio, $allowed_ratios, true ) ) {
    $image_ratio = '4-3';
}
$image_size    = isset( $attributes['imageSize'] ) && is_string( $attributes['imageSize'] )
    ? $attributes['imageSize'] : 'medium_large';
$allowed_sizes = array( 'thumbnail', 'medium', 'medium_large', 'large', 'full' );
if ( ! in_array( $image_size, $allowed_sizes, true ) ) {
    $image_size = 'medium_large';
}

$show_title      = ! isset( $attributes['showTitle'] ) || (bool) $attributes['showTitle'];
$title_font_size_raw = isset( $attributes['titleFontSize'] ) && is_string( $attributes['titleFontSize'] )
    ? sanitize_html_class( strtolower( trim( $attributes['titleFontSize'] ) ) ) : '';
$font_size_map = array(
    'sm'       => 'small',
    'small'    => 'small',
    'base'     => 'base',
    'normal'   => 'base',
    'md'          => 'medium',
    'medium'      => 'medium',
    'medium-plus' => 'medium-plus',
    'lg'          => 'large',
    'large'    => 'large',
    'xl'       => 'x-large',
    'x-large'  => 'x-large',
    '2xl'      => 'xx-large',
    'xx-large' => 'xx-large',
);
$title_font_size = isset( $font_size_map[ $title_font_size_raw ] ) ? $font_size_map[ $title_font_size_raw ] : '';
$title_font_size_css = '' !== $title_font_size ? 'var(--wp--preset--font-size--' . $title_font_size . ')' : '';
$title_clamp     = max( 1, min( $is_gracewell ? 2 : 4, (int) ( $attributes['titleLineClamp'] ?? 2 ) ) );
$show_excerpt    = ! isset( $attributes['showExcerpt'] ) || (bool) $attributes['showExcerpt'];
$excerpt_font_size_raw = isset( $attributes['excerptFontSize'] ) && is_string( $attributes['excerptFontSize'] )
    ? sanitize_html_class( strtolower( trim( $attributes['excerptFontSize'] ) ) ) : '';
$excerpt_font_size     = isset( $font_size_map[ $excerpt_font_size_raw ] ) ? $font_size_map[ $excerpt_font_size_raw ] : '';
$excerpt_font_size_css = '' !== $excerpt_font_size ? 'var(--wp--preset--font-size--' . $excerpt_font_size . ')' : '';
$excerpt_clamp   = isset( $attributes['excerptLineClamp'] ) ? max( 1, min( 5, (int) $attributes['excerptLineClamp'] ) ) : 3;
$excerpt_length  = isset( $attributes['excerptLength'] ) ? max( 40, min( 300, (int) $attributes['excerptLength'] ) ) : 120;
$show_date       = ! isset( $attributes['showDate'] ) || (bool) $attributes['showDate'];
$date_format     = isset( $attributes['dateFormat'] ) && is_string( $attributes['dateFormat'] )
    ? $attributes['dateFormat'] : 'd M Y';
$show_category   = ! isset( $attributes['showCategory'] ) || (bool) $attributes['showCategory'];
$show_author     = isset( $attributes['showAuthor'] ) && (bool) $attributes['showAuthor'];
$show_comments   = isset( $attributes['showComments'] ) && (bool) $attributes['showComments'];
$show_read_more  = isset( $attributes['showReadMore'] ) && (bool) $attributes['showReadMore'];
$read_more_text  = isset( $attributes['readMoreText'] ) && is_string( $attributes['readMoreText'] )
    ? esc_html( trim( $attributes['readMoreText'] ) ) : esc_html__( 'Read More', 'nextora' );
$card_link_behavior = isset( $attributes['cardLinkBehavior'] ) && is_string( $attributes['cardLinkBehavior'] )
    ? $attributes['cardLinkBehavior'] : 'full-card';
$valid_link_behaviors = array( 'full-card', 'title-only', 'read-more' );
if ( ! in_array( $card_link_behavior, $valid_link_behaviors, true ) ) {
    $card_link_behavior = 'full-card';
}

// Carousel
$spv         = isset( $attributes['slidesPerView'] ) ? round( (float) $attributes['slidesPerView'], 3 ) : 3.0;
$spv_tablet  = isset( $attributes['slidesPerViewTablet'] ) ? round( (float) $attributes['slidesPerViewTablet'], 3 ) : 2.0;
$spv_mobile  = isset( $attributes['slidesPerViewMobile'] ) ? round( (float) $attributes['slidesPerViewMobile'], 3 ) : 1.15;
$is_desktop_fractional = ( fmod( (float) $spv, 1.0 ) != 0.0 );
$is_tablet_fractional  = ( fmod( (float) $spv_tablet, 1.0 ) != 0.0 );
$is_mobile_fractional  = ( fmod( (float) $spv_mobile, 1.0 ) != 0.0 );
$has_any_fractional    = $is_desktop_fractional || $is_tablet_fractional || $is_mobile_fractional;
$edge_fade_color       = nextora_blc_resolve_color( isset( $attributes['edgeFadeColor'] ) ? (string) $attributes['edgeFadeColor'] : '' );
$gap         = isset( $attributes['spaceBetween'] ) ? max( 0, (int) $attributes['spaceBetween'] ) : 24;
$speed_val   = isset( $attributes['speed'] ) ? max( 100, min( 2000, (int) $attributes['speed'] ) ) : 500;
$loop        = isset( $attributes['loop'] ) && (bool) $attributes['loop'];
$autoplay    = isset( $attributes['autoplay'] ) && (bool) $attributes['autoplay'];
$autoplay_d  = isset( $attributes['autoplayDelay'] ) ? max( 2000, min( 12000, (int) $attributes['autoplayDelay'] ) ) : 5000;
$pause_hover = ! isset( $attributes['pauseOnHover'] ) || (bool) $attributes['pauseOnHover'];
$show_pag = isset( $attributes['showPagination'] )
    ? (bool) $attributes['showPagination']
    : ( isset( $template_defaults['showPagination'] ) ? (bool) $template_defaults['showPagination'] : true );
$show_arrows = isset( $attributes['showArrows'] )
    ? (bool) $attributes['showArrows']
    : ( isset( $template_defaults['showArrows'] ) ? (bool) $template_defaults['showArrows'] : false );
$arrow_style_val = isset( $attributes['arrowStyle'] ) && is_string( $attributes['arrowStyle'] )
    ? sanitize_html_class( $attributes['arrowStyle'] ) : 'minimal';
$free_mode   = isset( $attributes['freeMode'] ) && (bool) $attributes['freeMode'];
$grab_cursor = ! isset( $attributes['grabCursor'] ) || (bool) $attributes['grabCursor'];

$arrows_desktop_dots_mobile = isset( $attributes['arrowsDesktopDotsMobile'] )
    ? (bool) $attributes['arrowsDesktopDotsMobile']
    : ! empty( $template_defaults['arrowsDesktopDotsMobile'] );

$show_arrows_markup = $arrows_desktop_dots_mobile ? true : $show_arrows;
$show_pag_markup    = $arrows_desktop_dots_mobile ? true : $show_pag;

// Layout
$layout_mode = isset( $attributes['layoutMode'] ) && in_array( $attributes['layoutMode'], array( 'carousel', 'grid' ), true )
	? (string) $attributes['layoutMode']
	: ( isset( $template_defaults['layoutMode'] ) ? (string) $template_defaults['layoutMode'] : 'carousel' );
$grid_cols   = isset( $attributes['gridColumns'] ) ? max( 1, min( 6, (int) $attributes['gridColumns'] ) ) : (int) ( $template_defaults['gridColumns'] ?? 3 );
if ( 'template-11' === $card_template ) {
	$grid_cols = 1;
}
$grid_min    = (int) ( $attributes['gridMinWidth'] ?? 981 );
$grid_min    = $is_gracewell || 0 === $grid_min ? 0 : max( 480, min( 1200, $grid_min ) );
$grid_col_gap = isset( $attributes['gridColumnGap'] )
    ? max( 0, min( 60, (int) $attributes['gridColumnGap'] ) )
    : $gap;
$grid_row_gap = isset( $attributes['gridRowGap'] )
    ? max( 0, min( 60, (int) $attributes['gridRowGap'] ) )
    : $gap;

// Scroll animation
$enable_scroll = ! isset( $attributes['enableScrollAnimation'] ) || (bool) $attributes['enableScrollAnimation'];
$scroll_style   = isset( $attributes['scrollAnimationStyle'] ) && is_string( $attributes['scrollAnimationStyle'] )
    ? sanitize_html_class( $attributes['scrollAnimationStyle'] ) : 'default';
$allowed_styles  = array( 'default', 'sequential' );
if ( ! in_array( $scroll_style, $allowed_styles, true ) ) {
    $scroll_style = 'default';
}

// Style overrides - Gutenberg standard: class for presets, style for custom colors
if ( 'template-10' === $card_template ) {
    foreach ( array( 'cardTitleColor' => 'base', 'cardExcerptColor' => 'base', 'cardMetaColor' => 'secondary' ) as $color_key => $color_default ) {
        if ( empty( $attributes[ $color_key ] ) ) {
            $attributes[ $color_key ] = $color_default;
        }
    }
}
$title_color_props     = nextora_blc_get_color_props( (string) ( $attributes['cardTitleColor'] ?? '' ), 'color' );
$excerpt_color_props   = nextora_blc_get_color_props( (string) ( $attributes['cardExcerptColor'] ?? '' ), 'color' );
$meta_color_props      = nextora_blc_get_color_props( (string) ( $attributes['cardMetaColor'] ?? '' ), 'color' );
$meta_icon_color_props = nextora_blc_get_color_props( (string) ( $attributes['cardMetaIconColor'] ?? '' ), 'color' );
$read_more_color_props = nextora_blc_get_color_props( (string) ( $attributes['readMoreLinkColor'] ?? '' ), 'color' );
$card_bg_props         = nextora_blc_get_color_props( (string) ( $attributes['cardBackgroundColor'] ?? '' ), 'background' );
$card_border_color     = nextora_blc_resolve_color( isset( $attributes['cardBorderColor'] ) ? (string) $attributes['cardBorderColor'] : '' );
$dot_color             = nextora_blc_resolve_color( isset( $attributes['paginationColor'] ) ? (string) $attributes['paginationColor'] : '' );
$dot_active            = nextora_blc_resolve_color( isset( $attributes['paginationActiveColor'] ) ? (string) $attributes['paginationActiveColor'] : '' );
$arrow_color           = nextora_blc_resolve_color( isset( $attributes['arrowColor'] ) ? (string) $attributes['arrowColor'] : '' );
$img_radius            = isset( $attributes['imageBorderRadius'] ) ? max( 0, min( 32, (int) $attributes['imageBorderRadius'] ) ) : 8;
$image_width_pct       = isset( $attributes['imageWidthPercent'] ) ? max( 20, min( 60, (int) $attributes['imageWidthPercent'] ) ) : 40;
$card_radius           = isset( $attributes['cardBorderRadius'] ) ? max( 0, min( 32, (int) $attributes['cardBorderRadius'] ) ) : 0;
$card_padding          = isset( $attributes['cardPadding'] ) ? max( 0, min( 64, (int) $attributes['cardPadding'] ) ) : 0;
$item_height           = isset( $attributes['itemHeight'] ) && is_numeric( $attributes['itemHeight'] ) ? max( 0, (int) $attributes['itemHeight'] ) : 0;

// ── Swiper opts JSON ──
$post_count = (int) $query->post_count;
$use_loop   = $loop && $post_count > 1 && $post_count >= 4;

$swiper_opts = array(
    'slidesPerView'       => $spv,
    'slidesPerViewTablet' => $spv_tablet,
    'slidesPerViewMobile' => $spv_mobile,
    'spaceBetween'        => $gap,
    'speed'               => $speed_val,
    'loop'                => $use_loop,
    'freeMode'            => $free_mode,
    'grabCursor'          => $grab_cursor,
    'autoplay'            => $autoplay,
    'autoplayDelay'       => $autoplay_d,
    'pauseOnHover'        => $pause_hover,
    'showPagination'          => $show_pag_markup && $post_count > 1,
    'showArrows'              => $show_arrows_markup && $post_count > 1,
    'arrowStyle'              => $arrow_style_val,
    'arrowsDesktopDotsMobile' => $arrows_desktop_dots_mobile,
);

$opts_json   = wp_json_encode( $swiper_opts );
$opts_string = is_string( $opts_json ) ? $opts_json : '{}';

// ── CSS vars ──
$css_ratio = str_replace( '-', '/', $image_ratio );

$css_vars = array(
    '--nextora-blc-grid-cols'         => (string) $grid_cols,
    '--nextora-blc-spv'               => (string) $spv,
    '--nextora-blc-gap'               => $gap . 'px',
    '--nextora-blc-grid-column-gap'   => $grid_col_gap . 'px',
    '--nextora-blc-grid-row-gap'      => $grid_row_gap . 'px',
    '--nextora-blc-img-radius'        => $img_radius . 'px',
    '--nextora-blc-img-col-width'     => $image_width_pct . '%',
    '--nextora-blc-img-col-gap'       => '24px',
    '--nextora-blc-card-radius'   => $card_radius . 'px',
    '--nextora-blc-card-padding'  => $card_padding . 'px',
    '--nextora-blc-img-ratio'     => $css_ratio,
    '--nextora-blc-title-clamp'   => (string) $title_clamp,
    '--nextora-blc-excerpt-clamp' => (string) $excerpt_clamp,
);

if ( $item_height > 0 ) {
    $css_vars['--nextora-blc-item-height'] = $item_height . 'px';
}

if ( '' !== $title_font_size_css ) {
    $css_vars['--nextora-blc-title-font-size'] = $title_font_size_css;
}
if ( '' !== $excerpt_font_size_css ) {
    $css_vars['--nextora-blc-excerpt-font-size'] = $excerpt_font_size_css;
}

// Only emit color tokens when customized — avoids overriding block preset colors.
if ( 'template-1' === $card_template ) {
	$title_hover_color = nextora_blc_resolve_color( (string) ( $attributes['template1TitleHoverColor'] ?? '' ) );
	if ( '' !== $title_hover_color ) {
		$css_vars['--nextora-blc-template1-title-hover-color'] = $title_hover_color;
	}
}
if ( '' !== $excerpt_color_props['value'] ) {
    $css_vars['--nextora-blc-excerpt-color'] = $excerpt_color_props['value'];
}
if ( '' !== $meta_color_props['value'] ) {
    $css_vars['--nextora-blc-meta-color'] = $meta_color_props['value'];
}
if ( '' !== $meta_icon_color_props['value'] ) {
    $css_vars['--nextora-blc-meta-icon-color'] = $meta_icon_color_props['value'];
}
if ( '' !== $read_more_color_props['value'] ) {
    $css_vars['--nextora-blc-readmore-color'] = $read_more_color_props['value'];
}
if ( '' !== $dot_color ) {
    $css_vars['--nextora-blc-dot-color'] = $dot_color;
}
if ( '' !== $dot_active ) {
    $css_vars['--nextora-blc-dot-active'] = $dot_active;
}
if ( '' !== $arrow_color ) {
    $css_vars['--nextora-blc-arrow-color'] = $arrow_color;
}
if ( '' !== $card_bg_props['value'] ) {
    $css_vars['--nextora-blc-card-bg'] = $card_bg_props['value'];
}
if ( '' !== $card_border_color ) {
    $css_vars['--nextora-blc-card-border-color'] = $card_border_color;
}
$css_vars['--nextora-blc-edge-fade-color'] = '' !== $edge_fade_color ? $edge_fade_color : 'var(--wp--preset--color--base, #ffffff)';

$style_parts = array();
foreach ( $css_vars as $key => $value ) {
    $style_parts[] = $key . ':' . $value;
}
$inline_style = implode( ';', $style_parts );

// ── Wrapper attrs ──
$is_editor_request = is_admin() || ( defined( 'REST_REQUEST' ) && REST_REQUEST && ( ! empty( $_REQUEST['context'] ) || ! empty( $_REQUEST['attributes'] ) || ( isset( $_SERVER['REQUEST_URI'] ) && false !== strpos( $_SERVER['REQUEST_URI'], '/wp/v2/block-renderer/' ) ) ) );

$wrapper_classes = array(
    'nextora-blog-list-carousel',
    'nextora-blog-list-carousel--layout-' . sanitize_html_class( $layout_mode ),
    'nextora-blog-list-carousel--template-' . sanitize_html_class( $card_template ),
);

if ( $is_editor_request ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--ready';
    $wrapper_classes[] = 'nextora-blog-list-carousel--reveal-ready';
} else {
    $wrapper_classes[] = 'nextora-blog-list-carousel--loading';
    if ( $enable_scroll ) {
        $wrapper_classes[] = 'nextora-blog-list-carousel--reveal-pending';
    }
}

if ( 'grid' === $layout_mode ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--grid-active';
    if ( 0 === $grid_min && ! $is_gracewell ) {
        $wrapper_classes[] = 'nextora-blog-list-carousel--stacked-grid';
    }
}

if ( 'template-3' === $card_template ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--template-template-3';
}
if ( 'template-4' === $card_template ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--template-template-4';
}
if ( 'template-5' === $card_template ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--template-template-5';
}
if ( 'template-6' === $card_template ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--template-template-6';
}
if ( 'template-9' === $card_template ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--template-template-9';
}
if ( $arrows_desktop_dots_mobile ) {
    $wrapper_classes[] = 'nextora-blc--nav-desktop-arrows-mobile-dots';
}
if ( $item_height > 0 ) {
    $wrapper_classes[] = 'nextora-blog-list-carousel--has-item-height';
}
if ( $is_desktop_fractional ) {
    $wrapper_classes[] = 'has-edge-fade-desktop';
}
if ( $is_tablet_fractional ) {
    $wrapper_classes[] = 'has-edge-fade-tablet';
}
if ( $is_mobile_fractional ) {
    $wrapper_classes[] = 'has-edge-fade-mobile';
}

$placeholder_url = nextora_blc_post_placeholder_image_url();

$inline_style = nextora_blc_merge_block_support_styles( $inline_style, $attributes );

$wrapper_extra = array(
    'class' => implode( ' ', $wrapper_classes ),
    'style' => $inline_style,
    'data-nextora-blc-placeholder-src' => esc_url( $placeholder_url ),
);
if ( $enable_scroll ) {
    $wrapper_extra['data-nextora-scroll-reveal'] = '1';
    $wrapper_extra['data-nextora-scroll-reveal-style'] = $scroll_style;
}

$wrapper_attributes = get_block_wrapper_attributes( $wrapper_extra );

// ── Build cards ──
$cards_html = '';

while ( $query->have_posts() ) :
    $query->the_post();
    $post_id = get_the_ID();
    if ( ! is_int( $post_id ) || $post_id <= 0 ) {
        continue;
    }

    $permalink  = esc_url( (string) get_the_permalink() );
    $title      = get_the_title();

    // Image
    $image_html = '';
    if ( $show_image ) {
        $has_outer_image_link = in_array( $card_template, array( 'template-5', 'template-6', 'template-8', 'template-9' ), true );
        $image_html = nextora_blc_render_card_image_html(
        	$post_id,
        	$title,
        	$image_size,
        	$placeholder_url,
        	$has_outer_image_link ? '' : $permalink,
        );
    }

    // Title
    $title_html = '';
	$title_tag  = $is_gracewell ? 'h3' : 'h4';
	$title_classes = 'nextora-blc__card-title';
	if ( '' !== $title_font_size ) {
		$title_classes .= ' has-' . sanitize_html_class( $title_font_size ) . '-font-size';
	}
	if ( '' !== $title_color_props['class'] ) {
		$title_classes .= ' ' . $title_color_props['class'];
	}
	$title_style_attr = '' !== $title_color_props['style'] ? ' style="' . esc_attr( $title_color_props['style'] ) . '"' : '';

    if ( $show_title && '' !== $title ) {
        $title_html = sprintf(
        	'<%1$s class="%2$s"%3$s><a href="%4$s">%5$s</a></%1$s>',
        	$title_tag,
        	esc_attr( $title_classes ),
        	$title_style_attr,
        	$permalink,
        	esc_html( $title ),
        );
    }

    // Excerpt (character trim server-side; line clamp via CSS).
    $excerpt_html = '';
    if ( $show_excerpt ) {
        $raw_excerpt = get_the_excerpt();
        if ( '' === $raw_excerpt ) {
            $raw_excerpt = get_the_content();
        }
        $excerpt = trim( (string) preg_replace( '/\s+/', ' ', (string) wp_strip_all_tags( $raw_excerpt, true ) ) );
        if ( '' !== $excerpt && mb_strlen( $excerpt ) > $excerpt_length ) {
            $excerpt = mb_substr( $excerpt, 0, $excerpt_length ) . '…';
        }
        if ( '' !== $excerpt ) {
            $excerpt_classes = 'template-11' === $card_template ? 'nextora-blc__ampato-excerpt' : 'nextora-blc__card-excerpt';
            if ( '' !== $excerpt_font_size ) {
                $excerpt_classes .= ' has-' . sanitize_html_class( $excerpt_font_size ) . '-font-size';
            }
            if ( '' !== $excerpt_color_props['class'] ) {
                $excerpt_classes .= ' ' . $excerpt_color_props['class'];
            }
            $excerpt_style_attr = '' !== $excerpt_color_props['style'] ? ' style="' . esc_attr( $excerpt_color_props['style'] ) . '"' : '';
            $excerpt_html = '<p class="' . esc_attr( $excerpt_classes ) . '"' . $excerpt_style_attr . '>' . esc_html( $excerpt ) . '</p>';
        }
    }

    // Meta
    $meta_html = '';
    if ( 'template-11' === $card_template ) {
		$meta_items = array();
		if ( $show_author ) {
			$meta_items[] = sprintf(
				'<span>%1$s <a href="%2$s">%3$s</a></span>',
				esc_html__( 'by', 'nextora' ),
				esc_url( get_author_posts_url( (int) get_the_author_meta( 'ID' ) ) ),
				esc_html( (string) get_the_author() ),
			);
		}
		if ( $show_date ) {
			$meta_items[] = sprintf(
				'<time datetime="%1$s">%2$s</time>',
				esc_attr( (string) get_the_date( 'c' ) ),
				esc_html( (string) get_the_date( $date_format ) ),
			);
		}
		if ( $show_category ) {
			$meta_items[] = get_the_category_list( ', ' );
		}
		if ( $show_comments ) {
			$meta_items[] = sprintf(
				'<a href="%1$s">%2$s</a>',
				esc_url( (string) get_comments_link() ),
				esc_html( sprintf(
					/* translators: %s: number of comments. */
					_n( '%s comment', '%s comments', (int) get_comments_number(), 'nextora' ),
					number_format_i18n( (int) get_comments_number() ),
				) ),
			);
		}
		$meta_html = array() === $meta_items ? '' : '<div class="nextora-blc__ampato-meta has-small-font-size ' . esc_attr( $meta_color_props['class'] ) . '" style="' . esc_attr( $meta_color_props['style'] ) . '">' . implode( '', $meta_items ) . '</div>';
	} elseif ( 'template-1' === $card_template ) {
        $meta_items = array();
        if ( $show_date ) {
            $meta_items[] = sprintf(
            	'<span class="nextora-blc__card-meta-item">%1$s<time class="nextora-blc__card-date" datetime="%2$s">%3$s</time></span>',
            	nextora_blc_render_meta_icon( 'calendar', $meta_icon_color_props['class'], $meta_icon_color_props['style'] ),
            	esc_attr( (string) get_the_date( 'c' ) ),
            	esc_html( (string) get_the_date( $date_format ) ),
            );
        }
        if ( $show_category ) {
            $cats = get_the_category();
            if ( is_array( $cats ) && array() !== $cats ) {
                $cat = $cats[0];
                if ( $cat instanceof WP_Term ) {
                    $cat_link = get_term_link( $cat );
                    $cat_label = esc_html( $cat->name );
                    $cat_inner = nextora_blc_render_meta_icon( 'tag', $meta_icon_color_props['class'], $meta_icon_color_props['style'] );
                    if ( ! is_wp_error( $cat_link ) && is_string( $cat_link ) ) {
                        $cat_inner .= '<a href="' . esc_url( $cat_link ) . '" class="nextora-blc__card-cat">' . $cat_label . '</a>';
                    } else {
                        $cat_inner .= '<span class="nextora-blc__card-cat">' . $cat_label . '</span>';
                    }
                    $meta_items[] = '<span class="nextora-blc__card-meta-item">' . $cat_inner . '</span>';
                }
            }
        }
        if ( $show_author ) {
            $meta_items[] = sprintf(
            	'<span class="nextora-blc__card-meta-item">%1$s<span class="nextora-blc__card-author">%2$s</span></span>',
            	nextora_blc_render_meta_icon( 'user', $meta_icon_color_props['class'], $meta_icon_color_props['style'] ),
            	esc_html( (string) get_the_author() ),
            );
        }
        if ( array() !== $meta_items ) {
            $meta_classes = 'nextora-blc__card-meta nextora-blc__card-meta--template-1';
            if ( '' !== $meta_color_props['class'] ) {
                $meta_classes .= ' ' . $meta_color_props['class'];
            }
            $meta_style_attr = '' !== $meta_color_props['style'] ? ' style="' . esc_attr( $meta_color_props['style'] ) . '"' : '';
            $meta_html = '<div class="' . esc_attr( $meta_classes ) . '"' . $meta_style_attr . '>' . implode( '', $meta_items ) . '</div>';
        }
    } elseif ( in_array( $card_template, array( 'template-2', 'template-4' ), true ) ) {
        $meta_items = array();
        if ( $show_date ) {
            $meta_items[] = sprintf(
            	'<span class="nextora-blc__card-meta-item">%1$s<time class="nextora-blc__card-date" datetime="%2$s">%3$s</time></span>',
            	nextora_blc_render_meta_icon( 'calendar' ),
            	esc_attr( (string) get_the_date( 'c' ) ),
            	esc_html( (string) get_the_date( $date_format ) ),
            );
        }
        if ( $show_category ) {
            $cats = get_the_category();
            if ( is_array( $cats ) && array() !== $cats ) {
                $cat = $cats[0];
                if ( $cat instanceof WP_Term ) {
                    $cat_link  = get_term_link( $cat );
                    $cat_label = esc_html( $cat->name );
                    $cat_inner = nextora_blc_render_meta_icon( 'folder' );
                    if ( ! is_wp_error( $cat_link ) && is_string( $cat_link ) ) {
                        $cat_inner .= '<a href="' . esc_url( $cat_link ) . '" class="nextora-blc__card-cat">' . $cat_label . '</a>';
                    } else {
                        $cat_inner .= '<span class="nextora-blc__card-cat">' . $cat_label . '</span>';
                    }
                    $meta_items[] = '<span class="nextora-blc__card-meta-item">' . $cat_inner . '</span>';
                }
            }
        }
        if ( $show_author ) {
            $meta_items[] = sprintf(
            	'<span class="nextora-blc__card-meta-item">%1$s<span class="nextora-blc__card-author">%2$s</span></span>',
            	nextora_blc_render_meta_icon( 'user' ),
            	esc_html( (string) get_the_author() ),
            );
        }
        if ( array() !== $meta_items ) {
            $meta_classes = 'nextora-blc__card-meta nextora-blc__card-meta--' . $card_template;
            if ( '' !== $meta_color_props['class'] ) {
                $meta_classes .= ' ' . $meta_color_props['class'];
            }
            $meta_style_attr = '' !== $meta_color_props['style'] ? ' style="' . esc_attr( $meta_color_props['style'] ) . '"' : '';
            $meta_html = '<div class="' . esc_attr( $meta_classes ) . '"' . $meta_style_attr . '>' . implode( '', $meta_items ) . '</div>';
        }
    } elseif ( 'template-5' === $card_template ) {
        if ( $show_date ) {
            $meta_classes = 'nextora-blc__card-meta nextora-blc__card-meta--template-5';
            if ( '' !== $meta_color_props['class'] ) {
                $meta_classes .= ' ' . $meta_color_props['class'];
            }
            $meta_style_attr = '' !== $meta_color_props['style'] ? ' style="' . esc_attr( $meta_color_props['style'] ) . '"' : '';
            $meta_html = sprintf(
            	'<div class="%1$s"%2$s><time class="nextora-blc__card-date has-medium-font-size" datetime="%3$s">%4$s</time></div>',
            	esc_attr( $meta_classes ),
            	$meta_style_attr,
            	esc_attr( (string) get_the_date( 'c' ) ),
            	esc_html( (string) get_the_date( $date_format ) ),
            );
        }
    } elseif ( 'template-8' === $card_template ) {
		$meta_items = array();
		if ( $show_date ) {
			$meta_items[] = sprintf(
				'<span class="nextora-blc__card-meta-item">%1$s<time class="nextora-blc__card-date" datetime="%2$s">%3$s</time></span>',
				nextora_blc_render_meta_icon( 'calendar', $meta_icon_color_props['class'], $meta_icon_color_props['style'] ),
				esc_attr( (string) get_the_date( 'c' ) ),
				esc_html( (string) get_the_date( $date_format ) ),
			);
		}
		if ( $show_comments ) {
			$comment_count = (int) get_comments_number();
			$comment_label = sprintf(
				/* translators: %s: number of comments. */
				_n( '%s comment', '%s comments', $comment_count, 'nextora' ),
				number_format_i18n( $comment_count ),
			);
			$meta_items[] = sprintf(
				'<a class="nextora-blc__card-meta-item" href="%1$s" aria-label="%2$s">%3$s%4$s</a>',
				esc_url( (string) get_comments_link() ),
				esc_attr( $comment_label ),
				nextora_blc_render_meta_icon( 'comment', $meta_icon_color_props['class'], $meta_icon_color_props['style'] ),
				esc_html( number_format_i18n( $comment_count ) ),
			);
		}
		if ( $show_category ) {
			$meta_items[] = get_the_category_list( ', ' );
		}
		$meta_html = '' === implode( '', $meta_items ) ? '' : '<div class="nextora-blc__card-meta has-small-font-size ' . esc_attr( $meta_color_props['class'] ) . '" style="' . esc_attr( $meta_color_props['style'] ) . '">' . implode( '', $meta_items ) . '</div>';
    } elseif ( 'template-6' === $card_template ) {
        $meta_items = array();
        if ( $show_date ) {
            $meta_items[] = sprintf(
            	'<time class="nextora-blc__card-date" datetime="%1$s">%2$s</time>',
            	esc_attr( (string) get_the_date( 'c' ) ),
            	esc_html( (string) get_the_date( $date_format ) ),
            );
        }
        if ( $show_category ) {
            $cats = get_the_category();
            if ( is_array( $cats ) && array() !== $cats ) {
                $cat = $cats[0];
                if ( $cat instanceof WP_Term ) {
                    $cat_link  = get_term_link( $cat );
                    $cat_label = esc_html( $cat->name );
                    if ( ! is_wp_error( $cat_link ) && is_string( $cat_link ) ) {
                        $meta_items[] = '<a href="' . esc_url( $cat_link ) . '" class="nextora-blc__card-cat">' . $cat_label . '</a>';
                    } else {
                        $meta_items[] = '<span class="nextora-blc__card-cat">' . $cat_label . '</span>';
                    }
                }
            }
        }
        if ( $show_author ) {
            $meta_items[] = sprintf(
            	'<span class="nextora-blc__card-author">%s</span>',
            	esc_html( (string) get_the_author() ),
            );
        }
        if ( array() !== $meta_items ) {
            $meta_classes = 'nextora-blc__card-meta nextora-blc__card-meta--template-6';
            if ( '' !== $meta_color_props['class'] ) {
                $meta_classes .= ' ' . $meta_color_props['class'];
            }
            $meta_style_attr = '' !== $meta_color_props['style'] ? ' style="' . esc_attr( $meta_color_props['style'] ) . '"' : '';
            $meta_html = '<div class="' . esc_attr( $meta_classes ) . '"' . $meta_style_attr . '>' . implode( '<span class="nextora-blc__card-divider" aria-hidden="true"></span>', $meta_items ) . '</div>';
        }
    } else {
        $meta_parts = array();
        if ( $show_date && ! $is_gracewell ) {
            $meta_parts[] = sprintf(
            	'<time class="nextora-blc__card-date" datetime="%s">%s</time>',
            	esc_attr( (string) get_the_date( 'c' ) ),
            	esc_html( (string) get_the_date( $date_format ) ),
            );
        }
        if ( $show_category ) {
            $cats = get_the_category();
            if ( is_array( $cats ) && array() !== $cats ) {
                $cat = $cats[0];
                if ( $cat instanceof WP_Term ) {
                    $cat_link = get_term_link( $cat );
                    if ( ! is_wp_error( $cat_link ) && is_string( $cat_link ) ) {
                        $meta_parts[] = '<a href="' . esc_url( $cat_link ) . '" class="nextora-blc__card-cat">' . esc_html( $cat->name ) . '</a>';
                    } else {
                        $meta_parts[] = '<span class="nextora-blc__card-cat">' . esc_html( $cat->name ) . '</span>';
                    }
                }
            }
        }
        if ( $show_author ) {
            $meta_parts[] = '<span class="nextora-blc__card-author">' . esc_html( (string) get_the_author() ) . '</span>';
        }

        if ( array() !== $meta_parts ) {
            $divider = '<span class="nextora-blc__card-divider" aria-hidden="true"></span>';
            $parts   = array();
            $count   = count( $meta_parts );
            foreach ( $meta_parts as $i => $part ) {
                $parts[] = $part;
                if ( $i < $count - 1 ) {
                    $parts[] = $divider;
                }
            }
            $meta_classes = 'nextora-blc__card-meta';
            if ( '' !== $meta_color_props['class'] ) {
                $meta_classes .= ' ' . $meta_color_props['class'];
            }
            $meta_style_attr = '' !== $meta_color_props['style'] ? ' style="' . esc_attr( $meta_color_props['style'] ) . '"' : '';
            $meta_html = '<div class="' . esc_attr( $meta_classes ) . '"' . $meta_style_attr . '>' . implode( '', $meta_parts ) . '</div>';
        }
    }

    // Read more
    $read_more_html = '';
    if ( $show_read_more ) {
		if ( 'template-6' === $card_template ) {
			$read_more_arrow = nextora_blc_render_readmore_diagonal_arrow_icon();
		} elseif ( in_array( $card_template, array( 'template-1', 'template-2', 'template-4' ), true ) ) {
			$read_more_arrow = nextora_blc_render_readmore_arrow_icon();
		} else {
			$read_more_arrow = '';
		}
		$read_more_classes = 'nextora-blc__card-readmore';
		if ( in_array( $card_template, array( 'template-1', 'template-2', 'template-4', 'template-5', 'template-6' ), true ) ) {
			$read_more_classes .= ' nextora-blc__card-readmore--' . $card_template;
		}
		if ( in_array( $card_template, array( 'template-5', 'template-11' ), true ) ) {
			$read_more_classes .= ' wp-element-button';
		}
		if ( '' !== $read_more_color_props['class'] ) {
			$read_more_classes .= ' ' . $read_more_color_props['class'];
		}
		$read_more_style_attr = '' !== $read_more_color_props['style'] ? ' style="' . esc_attr( $read_more_color_props['style'] ) . '"' : '';
		$read_more_label_attr = '';
		if ( 'template-11' === $card_template ) {
			$read_more_label_attr = ' aria-label="' . esc_attr( sprintf(
				'%s: %s',
				wp_specialchars_decode( $read_more_text ),
				$title,
			) ) . '"';
		}
		$read_more_html  = sprintf(
			'<a href="%1$s" class="%2$s"%3$s%6$s>%4$s%5$s</a>',
			$permalink,
			esc_attr( $read_more_classes ),
			$read_more_style_attr,
			$read_more_text,
			$read_more_arrow,
			$read_more_label_attr,
		);
    }

    $author_html = '';
	if ( 'template-8' === $card_template && $show_author ) {
		$author_id = (int) get_the_author_meta( 'ID' );
		$author_html = sprintf(
			'<div class="nextora-blc__changtse-author has-small-font-size %1$s" style="%2$s"><a href="%3$s">%4$s<span>%5$s %6$s</span></a></div>',
			esc_attr( $meta_color_props['class'] ),
			esc_attr( $meta_color_props['style'] ),
			esc_url( get_author_posts_url( $author_id ) ),
			get_avatar( $author_id, 40, '', '', array( 'extra_attr' => 'loading="lazy"' ) ),
			esc_html__( 'By', 'nextora' ),
			esc_html( (string) get_the_author() ),
		);
	}

    // Card body
    if ( 'template-5' === $card_template ) {
		$card_body = $meta_html . $title_html;
	} elseif ( 'template-8' === $card_template ) {
		$card_body = $meta_html . $title_html . $excerpt_html . $author_html . $read_more_html;
	} elseif ( 'template-7' === $card_template ) {
		$card_body = $title_html . $excerpt_html . $read_more_html;
	} elseif ( in_array( $card_template, array( 'template-6', 'template-11' ), true ) ) {
		$card_body = $meta_html . $title_html . $excerpt_html . $read_more_html;
	} elseif ( 'template-3' === $card_template ) {
		$card_body = $title_html . $meta_html . $excerpt_html . $read_more_html;
	} elseif ( 'template-1' === $card_template ) {
        $card_body = $meta_html . $title_html . $excerpt_html . $read_more_html;
    } elseif ( in_array( $card_template, array( 'template-2', 'template-4' ), true ) ) {
        $card_body = $title_html . $meta_html . $excerpt_html . $read_more_html;
    } else {
        $card_body = $title_html . $excerpt_html . $meta_html . $read_more_html;
    }

    $card_class = 'nextora-blc__card';
    if ( 'full-card' === $card_link_behavior ) {
        $card_class .= ' nextora-blc__card--linked';
    }
	if ( in_array( $card_template, array( 'template-1', 'template-2', 'template-3', 'template-4', 'template-5', 'template-6', 'template-8', 'template-9' ), true ) ) {
		$card_class .= ' nextora-blc__card--' . $card_template;
	}
	if ( 'template-11' === $card_template ) {
		$card_class .= ' nextora-blc__card--template-11';
		if ( ! $show_image ) {
			$card_class .= ' nextora-blc__card--ampato-no-image';
		}
	}
	if ( '' !== $card_bg_props['class'] && 'template-11' !== $card_template ) {
		$card_class .= ' ' . $card_bg_props['class'];
	}
	$card_style_attr = '' !== $card_bg_props['style'] ? ' style="' . esc_attr( $card_bg_props['style'] ) . '"' : '';

    // Card wrapper
	if ( 'template-11' === $card_template ) {
		$cards_html .= sprintf(
			'<div class="swiper-slide"><article class="%1$s">%2$s<div class="nextora-blc__ampato-body %3$s" style="%4$s">%5$s</div></article></div>',
			esc_attr( $card_class ),
			$image_html,
			esc_attr( $card_bg_props['class'] ),
			esc_attr( $card_bg_props['style'] ),
			$card_body,
		);
	} elseif ( $is_gracewell ) {
		$date_tile = $show_date ? sprintf(
			'<time class="nextora-blc__gracewell-date" datetime="%1$s"><span class="has-medium-font-size">%2$s</span><span class="has-small-font-size">%3$s</span></time>',
			esc_attr( (string) get_the_date( DATE_W3C ) ),
			esc_html( (string) get_the_date( 'd' ) ),
			esc_html( (string) get_the_date( 'M' ) ),
		) : '';
		if ( '' !== $image_html ) {
			$image_html = '<div class="nextora-blc__gracewell-media">' . $image_html . $date_tile . '</div>';
		} else {
			$card_body = $date_tile . $card_body;
		}
		$cards_html .= sprintf(
			'<div class="swiper-slide"><article class="%1$s"%2$s>%3$s<div class="nextora-blc__card-body">%4$s</div></article></div>',
			esc_attr( $card_class ),
			$card_style_attr,
			$image_html,
			$card_body,
		);
	} elseif ( 'template-10' === $card_template ) {
		$meta_items = array();
		if ( $show_author ) {
			$meta_items[] = sprintf(
				'<span class="nextora-blc__jimara-meta-item"><span class="nextora-blc__jimara-meta-label">%1$s</span> <a href="%2$s">%3$s</a></span>',
				esc_html__( 'by', 'nextora' ),
				esc_url( get_author_posts_url( (int) get_the_author_meta( 'ID' ) ) ),
				esc_html( (string) get_the_author() ),
			);
		}
		if ( $show_date ) {
			$meta_items[] = sprintf(
				'<span class="nextora-blc__jimara-meta-item"><span class="nextora-blc__jimara-meta-label">%1$s</span> <time datetime="%2$s">%3$s</time></span>',
				esc_html__( 'date', 'nextora' ),
				esc_attr( (string) get_the_date( 'c' ) ),
				esc_html( (string) get_the_date( $date_format ) ),
			);
		}
		$meta_html = array() === $meta_items ? '' : '<div class="nextora-blc__jimara-meta has-small-font-size ' . esc_attr( $meta_color_props['class'] ) . '" style="' . esc_attr( $meta_color_props['style'] ) . '">' . implode( '', $meta_items ) . '</div>';
		$cards_html .= sprintf(
			'<div class="swiper-slide"><article class="%1$s"%2$s><div class="nextora-blc__jimara-image">%3$s</div><div class="nextora-blc__jimara-overlay" aria-hidden="true"></div><div class="nextora-blc__jimara-body">%4$s</div></article></div>',
			esc_attr( $card_class ),
			$card_style_attr,
			$image_html,
			$meta_html . $title_html . $excerpt_html . $read_more_html,
		);
	} elseif ( 'template-9' === $card_template ) {
        $author_html = '';
        if ( $show_author ) {
            $author_html = sprintf(
            	'<p class="nextora-blc__card-author-taboche %1$s"%2$s>%3$s %4$s</p>',
            	esc_attr( $meta_color_props['class'] ),
            	'' !== $meta_color_props['style'] ? ' style="' . esc_attr( $meta_color_props['style'] ) . '"' : '',
            	esc_html__( 'By', 'nextora' ),
            	esc_html( (string) get_the_author() ),
            );
        }
        $date_html = '';
        if ( $show_date ) {
            $date_html = sprintf(
            	'<time class="nextora-blc__card-date-taboche %1$s" style="%2$s" datetime="%3$s">%4$s</time>',
            	esc_attr( $meta_color_props['class'] ),
            	esc_attr( $meta_color_props['style'] ),
            	esc_attr( (string) get_the_date( 'c' ) ),
            	esc_html( (string) get_the_date( $date_format ) ),
            );
        }
        $card_body = $author_html . $title_html . $date_html . $read_more_html;
        $cards_html .= sprintf(
        	'<div class="swiper-slide"><article class="%1$s"%2$s><div class="nextora-blc__card-image-wrapper"><a href="%3$s" class="nextora-blc__card-image-link" aria-label="%4$s">%5$s</a></div><div class="nextora-blc__card-body">%6$s</div></article></div>',
        	esc_attr( $card_class ),
        	$card_style_attr,
        	$permalink,
        	esc_attr( $title ),
        	$image_html,
        	$card_body,
        );
    } elseif ( 'template-5' === $card_template ) {
        $cards_html .= sprintf(
        	'<div class="swiper-slide"><article class="%1$s"%2$s><div class="nextora-blc__card-image-wrapper"><a href="%6$s" class="nextora-blc__card-image-link" aria-label="%7$s">%3$s</a><div class="nextora-blc__image-overlay nextora-blc__image-overlay--template-5"></div></div><div class="nextora-blc__card-body-overlay nextora-blc__card-body-overlay--template-5"><div class="nextora-blc__card-content--template-5">%4$s</div>%5$s</div></article></div>',
        	esc_attr( $card_class ),
        	$card_style_attr,
        	$image_html,
        	$card_body,
        	$read_more_html,
        	$permalink,
        	esc_attr( $title ),
        );
    } elseif ( 'template-7' === $card_template ) {
        $cards_html .= sprintf(
        	'<div class="swiper-slide"><article class="%1$s"%2$s><div class="nextora-blc__news-image">%3$s%4$s</div><div class="nextora-blc__card-body">%5$s</div></article></div>',
        	esc_attr( $card_class ),
        	$card_style_attr,
        	$image_html,
        	$meta_html,
        	$card_body,
        );
    } elseif ( in_array( $card_template, array( 'template-6', 'template-8' ), true ) ) {
        $rendered_image = $image_html;
        if ( '' !== $image_html ) {
            $rendered_image = sprintf(
            	'<a href="%1$s" class="nextora-blc__card-image-link" tabindex="-1" aria-hidden="true">%2$s</a>',
            	$permalink,
            	$image_html,
            );
        }
        $cards_html .= sprintf(
        	'<div class="swiper-slide"><article class="%1$s"%2$s>%3$s<div class="nextora-blc__card-body">%4$s</div></article></div>',
        	esc_attr( $card_class ),
        	$card_style_attr,
        	$rendered_image,
        	$card_body,
        );
    } elseif ( 'template-3' === $card_template ) {
        $cards_html .= sprintf(
        	'<div class="swiper-slide"><article class="%1$s"%2$s><div class="nextora-blc__card-image-wrapper">%3$s<div class="nextora-blc__image-overlay"></div></div><div class="nextora-blc__card-body-overlay">%4$s</div></article></div>',
        	esc_attr( $card_class ),
        	$card_style_attr,
        	$image_html,
        	$card_body,
        );
    } else {
        $cards_html .= sprintf(
        	'<div class="swiper-slide"><article class="%1$s"%2$s>%3$s<div class="nextora-blc__card-body">%4$s</div></article></div>',
        	esc_attr( $card_class ),
        	$card_style_attr,
        	$image_html,
        	$card_body,
        );
    }
endwhile;
wp_reset_postdata();

// ── Arrows ──
$arrows_html = '';
if ( $show_arrows_markup && $post_count > 1 ) {
    $prev_svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
    $next_svg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    $arrows_html = sprintf(
    	'<button type="button" class="nextora-blc__arrow nextora-blc__arrow--prev nextora-blc__arrow--%s" aria-label="%s">%s</button><button type="button" class="nextora-blc__arrow nextora-blc__arrow--next nextora-blc__arrow--%s" aria-label="%s">%s</button>',
    	$arrow_style_val,
    	esc_attr__( 'Previous posts', 'nextora' ),
    	$prev_svg,
    	$arrow_style_val,
    	esc_attr__( 'Next posts', 'nextora' ),
    	$next_svg,
    );
}

// ── Pagination ──
$pagination_html = '';
if ( $show_pag_markup && $post_count > 1 ) {
    $pagination_html = '<div class="nextora-blc__pagination swiper-pagination" aria-hidden="true"></div>';
}

// ── Assemble output ──
$edge_overlay_html = $has_any_fractional ? '<div class="nextora-blc__edge-overlay" aria-hidden="true"></div>' : '';

$output = sprintf(
	'<div %s><div class="nextora-blc__inner"><div class="nextora-blc__carousel-root" data-layout-mode="%s" data-grid-min-width="%s" data-grid-columns="%s" data-swiper-opts="%s"><div class="swiper nextora-blc__swiper"><div class="swiper-wrapper">%s</div></div>%s%s</div>%s</div></div>',
	$wrapper_attributes,
	esc_attr( $layout_mode ),
	esc_attr( (string) $grid_min ),
	esc_attr( (string) $grid_cols ),
	esc_attr( $opts_string ),
	$cards_html,
	$arrows_html,
	$edge_overlay_html,
	$pagination_html,
);

echo $output; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
