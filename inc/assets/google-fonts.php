<?php

/**
 * Google-hosted theme font faces and early font selection.
 *
 * @package Nextora
 */

declare( strict_types=1 );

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
		$css = str_replace( 'font-display: optional', 'font-display: swap', (string) file_get_contents( $path ) );
		wp_register_style( 'nextora-google-fonts', false, array(), null );
		wp_enqueue_style( 'nextora-google-fonts' );
		wp_add_inline_style( 'nextora-google-fonts', $css );
		return;
	}

	wp_enqueue_style( 'nextora-google-fonts', get_theme_file_uri( $relative ), array(), (string) filemtime( $path ) );
}
add_action( 'wp_enqueue_scripts', 'nextora_enqueue_fonts', 5 );
add_action( 'enqueue_block_assets', 'nextora_enqueue_fonts', 5 );
add_action( 'enqueue_block_editor_assets', 'nextora_enqueue_fonts', 5 );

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
	$path = get_theme_file_path( 'assets/css/google-fonts.css' );
	if ( ! is_readable( $path ) ) {
		return array();
	}

	$css     = (string) file_get_contents( $path );
	$catalog = array();
	preg_match_all(
		"~\/\* (latin|vietnamese|all) \*/\s*@font-face\{font-family: '([^']+)';font-style: normal;font-weight: (\d+)(?: (\d+))?;[^}]*?src: url\((https://fonts\.gstatic\.com/[^)]+\.woff2)\)~",
		$css,
		$matches,
		PREG_SET_ORDER,
	);

	foreach ( $matches as $match ) {
		$catalog[ $match[2] ][ $match[1] ][] = array(
			(int) $match[3],
			(int) ( '' === $match[4] ? $match[3] : $match[4] ),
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
