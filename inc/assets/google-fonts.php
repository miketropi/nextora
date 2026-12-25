<?php

/**
 * Google-hosted theme font faces and early font selection.
 *
 * @package Nextora
 */

declare( strict_types=1 );

/**
 * Read the active theme's Google Fonts stylesheet once per request.
 */
function nextora_get_google_fonts_css_contents(): string {
	static $cached = null;

	if ( is_string( $cached ) ) {
		return $cached;
	}

	$path   = get_theme_file_path( 'assets/css/google-fonts.css' );
	$cached = is_readable( $path ) ? (string) file_get_contents( $path ) : '';

	return $cached;
}

/**
 * Extract the first concrete font-family name from a CSS font stack.
 */
function nextora_extract_primary_font_name( string $stack ): string {
	$parts = explode( ',', $stack );
	$first = trim( $parts[0] ?? '', " \t\n\r\0\x0B\"'" );
	if ( '' === $first || str_starts_with( $first, 'var(' ) ) {
		return '';
	}

	return $first;
}

/**
 * Collect Google Font family names needed for the initial render of the current page.
 *
 * @return list<string>
 */
function nextora_get_page_critical_font_families(): array {
	$families = array();
	$add      = static function ( string $stack ) use ( &$families ): void {
		$name = nextora_extract_primary_font_name( $stack );
		if ( '' !== $name ) {
			$families[ $name ] = true;
		}
	};

	if ( function_exists( 'nextora_get_font_switch_defaults' ) ) {
		$defaults = nextora_get_font_switch_defaults();
		foreach ( (array) ( $defaults['roles'] ?? array() ) as $role_stack ) {
			if ( is_string( $role_stack ) ) {
				$add( $role_stack );
			}
		}
	}

	$font_registry = function_exists( 'nextora_get_font_registry' ) ? nextora_get_font_registry() : array();

	if ( function_exists( 'nextora_get_switcher_payload' ) ) {
		$payload = nextora_get_switcher_payload();
		$themes  = is_array( $payload['themes'] ?? null ) ? $payload['themes'] : array();
		$slugs   = array_filter(
			array_unique(
				array(
					is_string( $payload['currentPageTheme'] ?? null ) ? $payload['currentPageTheme'] : '',
					is_string( $payload['resetPageTheme'] ?? null ) ? $payload['resetPageTheme'] : '',
					is_string( $payload['config']['initial']['theme'] ?? null ) ? $payload['config']['initial']['theme'] : '',
				),
			),
		);

		foreach ( $slugs as $theme_slug ) {
			if ( ! isset( $themes[ $theme_slug ] ) || ! is_array( $themes[ $theme_slug ] ) ) {
				continue;
			}
			foreach ( array( 'body', 'heading', 'button' ) as $role ) {
				if ( isset( $themes[ $theme_slug ][ $role ] ) && is_string( $themes[ $theme_slug ][ $role ] ) ) {
					$add( $themes[ $theme_slug ][ $role ] );
				}
			}
			foreach ( (array) ( $themes[ $theme_slug ]['fontSlugs'] ?? array() ) as $font_slug ) {
				if ( is_string( $font_slug ) && isset( $font_registry[ $font_slug ]['family'] ) ) {
					$add( $font_registry[ $font_slug ]['family'] );
				}
			}
		}
	}

	if ( function_exists( 'wp_get_global_styles' ) ) {
		$global_paths = array(
			array( 'typography', 'fontFamily' ),
			array( 'elements', 'heading', 'typography', 'fontFamily' ),
			array( 'elements', 'button', 'typography', 'fontFamily' ),
		);
		foreach ( $global_paths as $path ) {
			$val = wp_get_global_styles( $path );
			if ( is_string( $val ) && '' !== $val ) {
				if ( preg_match( '/(?:--wp--preset--font-family--|var:preset\|font-family\|)([a-z0-9_-]+)/i', $val, $m ) ) {
					$slug = sanitize_key( $m[1] );
					if ( isset( $font_registry[ $slug ]['family'] ) ) {
						$add( $font_registry[ $slug ]['family'] );
					}
				} else {
					$add( $val );
				}
			}
		}
	}

	if ( array() === $families ) {
		foreach ( array( 'body', 'heading', 'primary', 'secondary', 'plus-jakarta-sans', 'inter', 'mulish', 'abhaya-libre' ) as $fallback_slug ) {
			if ( isset( $font_registry[ $fallback_slug ]['family'] ) ) {
				$add( $font_registry[ $fallback_slug ]['family'] );
			}
		}
	}

	$queried = get_queried_object();
	if ( $queried instanceof WP_Post && '' !== $queried->post_content ) {
		if ( preg_match_all( '/has-([a-z0-9_-]+)-font-family/i', $queried->post_content, $slug_matches ) ) {
			foreach ( array_unique( $slug_matches[1] ) as $slug ) {
				$key = sanitize_key( $slug );
				if ( isset( $font_registry[ $key ]['family'] ) ) {
					$add( $font_registry[ $key ]['family'] );
				}
			}
		}
		if ( preg_match_all( '/"fontFamily"\s*:\s*"([^"]+)"/', $queried->post_content, $attr_matches ) ) {
			foreach ( array_unique( $attr_matches[1] ) as $raw ) {
				$key = sanitize_key( $raw );
				if ( isset( $font_registry[ $key ]['family'] ) ) {
					$add( $font_registry[ $key ]['family'] );
				} else {
					$add( $raw );
				}
			}
		}
	}

	return array_keys( $families );
}

/**
 * Extract only the critical @font-face declarations for the active page's fonts.
 */
function nextora_build_critical_google_fonts_css(): string {
	$css = nextora_get_google_fonts_css_contents();
	if ( '' === $css ) {
		return '';
	}

	$families = nextora_get_page_critical_font_families();
	if ( array() === $families ) {
		return '';
	}

	$wanted = array_fill_keys( $families, true );
	$locale = function_exists( 'get_locale' ) ? strtolower( (string) get_locale() ) : '';
	$is_vi  = str_starts_with( $locale, 'vi' );

	$allowed_subsets = array(
		'latin' => true,
		'all'   => true,
	);
	if ( $is_vi ) {
		$allowed_subsets['vietnamese'] = true;
	}

	if ( ! preg_match_all( '~/\*\s*([^*]+?)\s*\*/\s*@font-face\{[^}]+\}~s', $css, $matches, PREG_SET_ORDER ) ) {
		return '';
	}

	$chunks = array();
	foreach ( $matches as $match ) {
		$subset = trim( $match[1] );
		if ( ! isset( $allowed_subsets[ $subset ] ) ) {
			continue;
		}
		if ( preg_match( "/font-family:\s*'([^']+)'/", $match[0], $fm ) && isset( $wanted[ $fm[1] ] ) ) {
			$chunks[] = $match[0];
		}
	}

	return implode( "\n", $chunks );
}

/**
 * Use the child catalog when it supplies one, otherwise inherit the parent catalog.
 */
function nextora_enqueue_fonts(): void {
	$relative = 'assets/css/google-fonts.css';
	$path     = get_theme_file_path( $relative );

	if ( ! is_readable( $path ) || wp_style_is( 'nextora-google-fonts', 'enqueued' ) ) {
		return;
	}

	if ( is_admin() ) {
		// An editor can select a face at any time, including on a slow connection.
		$css = str_replace( 'font-display: optional', 'font-display: swap', nextora_get_google_fonts_css_contents() );
		wp_register_style( 'nextora-google-fonts', false, array(), null );
		wp_enqueue_style( 'nextora-google-fonts' );
		wp_add_inline_style( 'nextora-google-fonts', $css );
		return;
	}

	wp_enqueue_style( 'nextora-google-fonts', get_theme_file_uri( $relative ), array(), (string) filemtime( $path ) );

	$critical = nextora_build_critical_google_fonts_css();
	if ( '' !== $critical ) {
		wp_register_style( 'nextora-google-fonts-critical', false, array(), null );
		wp_enqueue_style( 'nextora-google-fonts-critical' );
		wp_add_inline_style( 'nextora-google-fonts-critical', $critical );
	}
}
add_action( 'wp_enqueue_scripts', 'nextora_enqueue_fonts', 5 );
add_action( 'enqueue_block_assets', 'nextora_enqueue_fonts', 5 );
add_action( 'enqueue_block_editor_assets', 'nextora_enqueue_fonts', 5 );

/**
 * Load the full Google Fonts catalog non-blocking on the frontend when critical
 * font-face rules for the current page are already inlined.
 */
add_filter(
	'style_loader_tag',
	static function ( string $html, string $handle ): string {
		if ( 'nextora-google-fonts' !== $handle || is_admin() ) {
			return $html;
		}

		if ( ! wp_style_is( 'nextora-google-fonts-critical', 'enqueued' ) ) {
			return $html;
		}

		$async_tag = str_replace(
			"media='all'",
			"media='print' onload=\"this.media='all'\"",
			$html,
		);
		if ( $async_tag === $html ) {
			$async_tag = str_replace(
				'media="all"',
				'media="print" onload="this.media=\'all\'"',
				$html,
			);
		}
		if ( $async_tag === $html ) {
			return $html;
		}

		return $async_tag . '<noscript>' . $html . "</noscript>\n";
	},
	10,
	2,
);

/**
 * Remove old theme font URLs copied into a saved Global Styles variation.
 * Font Library uploads and faces from other providers retain their own declarations.
 */
function nextora_replace_saved_theme_font_faces( WP_Theme_JSON_Data $theme_json ): WP_Theme_JSON_Data {
	$data     = $theme_json->get_data();
	$families = $data['settings']['typography']['fontFamilies']['custom'] ?? null;

	if ( ! is_array( $families ) ) {
		return $theme_json;
	}

	$changed = false;
	foreach ( $families as &$family ) {
		if ( empty( $family['fontFace'] ) || ! is_array( $family['fontFace'] ) ) {
			continue;
		}
		foreach ( $family['fontFace'] as &$face ) {
			$sources = (array) ( $face['src'] ?? array() );
			$kept    = array_values(
				array_filter(
					$sources,
					static function ( mixed $source ): bool {
						return ! is_string( $source ) || ! preg_match(
							'~^(?:file:\./assets/fonts/|(?:https?://[^/]+)?/[^?#]*themes/(?:alonepro|nextora)/assets/fonts/|https://fonts\.gstatic\.com/s/(?:abhayalibre|mulish)/)~i',
							$source,
						);
					},
				),
			);
			if ( $kept !== $sources ) {
				$face['src'] = $kept;
				$changed     = true;
			}
		}
		unset( $face );

		$family['fontFace'] = array_values(
			array_filter( $family['fontFace'], static fn( array $face ): bool => ! empty( $face['src'] ) ),
		);
	}
	unset( $family );

	if ( ! $changed ) {
		return $theme_json;
	}
	$data['settings']['typography']['fontFamilies']['custom'] = $families;

	return new WP_Theme_JSON_Data( $data, 'custom' );
}
add_filter( 'wp_theme_json_data_user', 'nextora_replace_saved_theme_font_faces' );

/**
 * Read normal Latin and Vietnamese subsets from the same catalog the browser uses.
 *
 * @return array<string, array<string, list<array{int, int, string}>>>
 */
function nextora_get_font_preload_catalog(): array {
	$css = nextora_get_google_fonts_css_contents();
	if ( '' === $css ) {
		return array();
	}

	$catalog = array();
	preg_match_all(
		"~\/\* (latin|vietnamese|all) \*/\s*@font-face\{font-family: '([^']+)';font-style: normal;font-weight: (\d+)(?: (\d+))?;[^}]*?src: url\((https://fonts\.gstatic\.com/[^)]+\.woff2)\)~",
		$css,
		$matches,
		PREG_SET_ORDER,
	);

	foreach ( $matches as $match ) {
		$min_weight = (int) $match[3];
		$max_weight = (int) ( '' === $match[4] ? $match[3] : $match[4] );

		// appearance-head.js only preloads regular (400) body and semibold (600) heading faces.
		if (
			! ( $min_weight <= 400 && 400 <= $max_weight )
			&& ! ( $min_weight <= 600 && 600 <= $max_weight )
		) {
			continue;
		}

		$catalog[ $match[2] ][ $match[1] ][] = array(
			$min_weight,
			$max_weight,
			$match[5],
		);
	}

	return $catalog;
}

/** Start downloading only the initial typography before the main stylesheet is printed. */
function nextora_print_appearance_head(): void {
	$payload = nextora_get_switcher_payload();
	$themes  = array();
	foreach ( $payload['themes'] as $slug => $theme ) {
		$themes[ $slug ] = array_intersect_key( $theme, array_flip( array( 'body', 'heading', 'button', 'fontSlugs' ) ) );
	}
	$presets = array();
	foreach ( $payload['fontPresets'] as $slug => $preset ) {
		$body    = $payload['fonts'][ $preset['body'] ]['family'];
		$heading = $payload['fonts'][ $preset['heading'] ]['family'];
		$presets[ $slug ] = array( 'body' => $body, 'heading' => $heading, 'button' => $heading );
	}

	$defaults = nextora_get_font_switch_defaults()['roles'];
	$path     = NEXTORA_DIR . '/assets/js/appearance-head.js';
	if ( ! is_readable( $path ) ) {
		return;
	}

	$config = wp_json_encode(
		array(
			'themes'     => $themes,
			'presets'    => $presets,
			'fontSlugs'  => array_keys( $payload['fonts'] ),
			'baseline'   => $defaults,
			'pageTheme'  => $payload['currentPageTheme'],
			'resetTheme' => $payload['resetPageTheme'],
			'initial'    => $payload['config']['initial'],
			'catalog'    => nextora_get_font_preload_catalog(),
		),
		JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES,
	);
	if ( false === $config ) {
		return;
	}

	$script = str_replace( '/* NEXTORA_APPEARANCE_CONFIG */ {}', $config, (string) file_get_contents( $path ) );
	wp_print_inline_script_tag( $script, array( 'id' => 'nextora-appearance-head' ) );
}
add_action( 'wp_head', 'nextora_print_appearance_head', 2 );
