<?php

/**
 * Theme supports and editor integration (block theme).
 *
 * @package Nextora
 */

declare( strict_types=1 );

add_action(
	'after_setup_theme',
	static function (): void {
		load_theme_textdomain( 'nextora', NEXTORA_DIR . '/languages' );

		add_theme_support( 'title-tag' );
		add_theme_support( 'post-thumbnails' );
		add_theme_support( 'responsive-embeds' );
		add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script' ) );
		add_theme_support( 'wp-block-styles' );
		add_theme_support( 'editor-styles' );
		add_theme_support( 'align-wide' );

		add_theme_support(
			'custom-logo',
			array(
				'height'      => 512,
				'width'       => 512,
				'flex-height' => true,
				'flex-width'  => true,
				'header-text' => array( 'site-title', 'site-description' ),
			),
		);

		register_nav_menus(
			array(
				'primary' => __( 'Primary Menu', 'nextora' ),
				'footer'  => __( 'Footer Menu', 'nextora' ),
			),
		);

		// Add support for WooCommerce.
		add_theme_support( 'woocommerce' );
		// add_theme_support( 'wc-product-gallery-slider' );
		// add_theme_support( 'wc-product-gallery-lightbox' );
		// add_theme_support( 'wc-product-gallery-zoom' );

		// Add support for GiftFlow.
		add_theme_support( 'giftflow' );

		// Add support for Elementor.
		add_theme_support( 'elementor' );
		add_theme_support( 'elementor-pro' );
	},
);

/**
 * Longer auto-generated excerpts on the blog posts index (default is 55 words).
 */
add_filter(
	'excerpt_length',
	static function ( int $length ): int {
		if ( is_admin() || ! is_home() || ! in_the_loop() || ! is_main_query() ) {
			return $length;
		}

		return 90;
	},
	10,
);

/**
 * Resolve normalized frontend/editor body classes for a page template slug.
 *
 * @param string $template Raw template slug or filename (e.g. `page-full-width`,
 *                         `templates/page-full-width.html`, `alonepro//page-full-width`).
 *
 * @return list<string>
 */
function nextora_get_page_template_body_classes( string $template ): array {
	$slug = trim( $template );
	if ( '' === $slug || 'default' === $slug ) {
		return array();
	}

	$separator_pos = strrpos( $slug, '//' );
	if ( false !== $separator_pos ) {
		$slug = substr( $slug, $separator_pos + 2 );
	}

	$slug = (string) preg_replace( '#^templates/#', '', $slug );
	$slug = (string) preg_replace( '/\.(html|php)$/i', '', $slug );
	$slug = sanitize_html_class( strtolower( $slug ) );

	if ( '' === $slug || 'default' === $slug ) {
		return array();
	}

	$classes = array( 'page-template-' . $slug );

	if ( 'page-full-width' === $slug || 'full-width' === $slug ) {
		$classes[] = 'page-template-page-full-width';
		$classes[] = 'is-page-template-full-width';
	} elseif ( 'page-container' === $slug ) {
		$classes[] = 'page-template-page-container';
	}

	return array_values( array_unique( $classes ) );
}

/**
 * Add template-specific body classes for full-width and container templates.
 *
 * @param list<string> $classes Existing body classes.
 *
 * @return list<string> Modified body classes.
 */
add_filter(
	'body_class',
	static function ( array $classes ): array {
		$template_slug = '';
		if ( is_page_template( 'page-full-width' ) || is_page_template( 'page-full-width.html' ) || is_page_template( 'templates/page-full-width.html' ) ) {
			$template_slug = 'page-full-width';
		} elseif ( is_page_template( 'page-container' ) || is_page_template( 'page-container.html' ) || is_page_template( 'templates/page-container.html' ) ) {
			$template_slug = 'page-container';
		} elseif ( is_singular() ) {
			$post_id = get_queried_object_id();
			if ( $post_id > 0 ) {
				$raw_slug      = get_page_template_slug( $post_id );
				$template_slug = is_string( $raw_slug ) ? $raw_slug : '';
			}
		}

		foreach ( nextora_get_page_template_body_classes( $template_slug ) as $template_class ) {
			if ( ! in_array( $template_class, $classes, true ) ) {
				$classes[] = $template_class;
			}
		}

		return $classes;
	},
);

/**
 * Mirror active page template body classes on post editor admin screens
 * so non-iframed block editor canvases match frontend template rules on load.
 *
 * @param string $classes Space-separated admin body classes.
 *
 * @return string Modified admin body classes.
 */
add_filter(
	'admin_body_class',
	static function ( string $classes ): string {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || ! method_exists( $screen, 'is_block_editor' ) || ! $screen->is_block_editor() ) {
			return $classes;
		}

		$post_id = 0;
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only admin screen post ID inspection.
		if ( isset( $_GET['post'] ) && is_numeric( $_GET['post'] ) ) {
			// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only admin screen post ID inspection.
			$post_id = (int) $_GET['post'];
		} else {
			$current_post = get_post();
			if ( $current_post instanceof WP_Post ) {
				$post_id = (int) $current_post->ID;
			}
		}

		if ( $post_id <= 0 ) {
			return $classes;
		}

		$raw_slug = get_page_template_slug( $post_id );
		if ( ! is_string( $raw_slug ) || '' === $raw_slug ) {
			return $classes;
		}

		$existing = array_filter( preg_split( '/\s+/', trim( $classes ) ) ?: array() );
		foreach ( nextora_get_page_template_body_classes( $raw_slug ) as $template_class ) {
			if ( ! in_array( $template_class, $existing, true ) ) {
				$existing[] = $template_class;
			}
		}

		return implode( ' ', $existing );
	},
);
