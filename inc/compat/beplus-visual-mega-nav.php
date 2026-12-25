<?php

/**
 * Nextora — Beplus Visual Mega Nav compatibility.
 *
 * Registers Nextora theme blocks in the mega menu Content Builder
 * via the plugin's `beplus_vmn_allowed_blocks` filter. Each block
 * is only added when it is actually registered (safe when the
 * plugin is used on another theme).
 *
 * @package Nextora
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_filter(
	'beplus_vmn_allowed_blocks',
	static function ( array $blocks ): array {
		$registry = WP_Block_Type_Registry::get_instance();

		$theme_blocks = array(
			'nextora/box-icon',
			'nextora/box-image',
			'nextora/advanced-button',
			'nextora/advanced-button-button',
			'nextora/counters',
			'nextora/advanced-icon',
			'nextora/advanced-list',
			'nextora/blog-list-carousel',
			'nextora/testimonials',
			'nextora/event',
			'nextora/event-the-events-calendar',
		);

		foreach ( $theme_blocks as $block_name ) {
			if ( $registry->is_registered( $block_name ) ) {
				$blocks[] = $block_name;
			}
		}

		return $blocks;
	},
);

/**
 * Load the Lucide icon catalog once per request as a name-indexed map.
 *
 * @return array<string, array<int|string, mixed>>
 */
function nextora_vmn_get_lucide_icon_map(): array {
	static $map = null;

	if ( is_array( $map ) ) {
		return $map;
	}

	$map = array();

	if ( ! defined( 'NEXTORA_DIR' ) ) {
		return $map;
	}

	$json_path = NEXTORA_DIR . '/assets/data/lucide-icons.json';
	if ( ! is_readable( $json_path ) ) {
		return $map;
	}

	$raw = file_get_contents( $json_path );
	if ( false === $raw || '' === $raw ) {
		return $map;
	}

	$decoded = json_decode( $raw, true );
	if ( ! is_array( $decoded ) ) {
		return $map;
	}

	foreach ( $decoded as $entry ) {
		if ( ! is_array( $entry ) || empty( $entry['name'] ) || ! is_string( $entry['name'] ) || empty( $entry['nodes'] ) || ! is_array( $entry['nodes'] ) ) {
			continue;
		}

		$map[ $entry['name'] ] = $entry['nodes'];
	}

	return $map;
}

/**
 * Render an inline Lucide SVG matching the client-side output of tabs.js.
 */
function nextora_vmn_render_lucide_svg( string $icon_name ): string {
	$catalog = nextora_vmn_get_lucide_icon_map();
	if ( ! isset( $catalog[ $icon_name ] ) ) {
		return '';
	}

	$allowed_tags = array(
		'path'     => true,
		'circle'   => true,
		'rect'     => true,
		'polyline' => true,
		'line'     => true,
		'ellipse'  => true,
		'polygon'  => true,
	);

	$children = '';
	foreach ( $catalog[ $icon_name ] as $node ) {
		if ( ! is_array( $node ) || empty( $node[0] ) || ! is_string( $node[0] ) ) {
			continue;
		}

		$tag = $node[0];
		if ( ! isset( $allowed_tags[ $tag ] ) ) {
			continue;
		}

		$attrs_html = '';
		if ( isset( $node[1] ) && is_array( $node[1] ) ) {
			foreach ( $node[1] as $attr_name => $attr_value ) {
				if ( ! is_string( $attr_name ) || ! preg_match( '/^[a-zA-Z][a-zA-Z0-9:-]*$/', $attr_name ) ) {
					continue;
				}
				if ( ! is_scalar( $attr_value ) ) {
					continue;
				}
				$attrs_html .= sprintf( ' %s="%s"', $attr_name, esc_attr( (string) $attr_value ) );
			}
		}

		$children .= sprintf( '<%s%s/>', $tag, $attrs_html );
	}

	if ( '' === $children ) {
		return '';
	}

	return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $children . '</svg>';
}

/**
 * Server-render Lucide icons inside Beplus Visual Mega Nav tab containers so
 * tabs.js does not have to fetch the full 536 KB lucide-icons.json catalog on
 * every page load.
 */
add_filter(
	'render_block_beplus-visual-mega-nav/tab-container',
	static function ( string $block_content ): string {
		if ( '' === $block_content || ! str_contains( $block_content, 'data-beplus-vmn-icon="' ) ) {
			return $block_content;
		}

		$replaced = preg_replace_callback(
			'/<span\b([^>]*)\bdata-beplus-vmn-icon="([^"]+)"([^>]*)><\/span>/',
			static function ( array $matches ): string {
				$before    = $matches[1];
				$icon_name = html_entity_decode( $matches[2], ENT_QUOTES, 'UTF-8' );
				$after     = $matches[3];
				$attrs     = $before . $after;

				if ( ! str_contains( $attrs, 'beplus-vmn-tab-container__tab-icon' ) ) {
					return $matches[0];
				}

				$svg = nextora_vmn_render_lucide_svg( $icon_name );
				if ( '' === $svg ) {
					return $matches[0];
				}

				return sprintf(
					'<span%sdata-beplus-vmn-icon-rendered="%s"%s>%s</span>',
					$before,
					esc_attr( $icon_name ),
					$after,
					$svg,
				);
			},
			$block_content,
		);

		return is_string( $replaced ) ? $replaced : $block_content;
	},
);

/**
 * Make the Lucide icon catalog URL available on the frontend as a fallback
 * when a tab icon was not resolved server-side.
 */
add_action(
	'wp_enqueue_scripts',
	static function (): void {
		if ( ! defined( 'NEXTORA_URI' ) || ! defined( 'NEXTORA_DIR' ) ) {
			return;
		}

		$json_path = NEXTORA_DIR . '/assets/data/lucide-icons.json';
		if ( ! is_readable( $json_path ) ) {
			return;
		}

		wp_add_inline_script(
			'beplus-vmn-tabs',
			'window.nextoraIconBlock = ' . wp_json_encode(
				array(
					'iconsUrl' => NEXTORA_URI . '/assets/data/lucide-icons.json',
				),
			) . ';',
			'before',
		);
	},
);

/**
 * Theme the mega panel / sub-menu / mobile portal background to the theme's
 * "base" preset color so the color-scheme switcher's dark/light presets flow
 * through the plugin's surfaces instead of staying hardcoded white.
 *
 * Loaded after the plugin's `beplus-vmn-front` stylesheet via a dependency,
 * so this override wins the cascade.
 */
add_action(
	'wp_enqueue_scripts',
	static function (): void {
		if ( ! wp_style_is( 'beplus-vmn-front', 'registered' ) && ! wp_style_is( 'beplus-vmn-front', 'enqueued' ) ) {
			return;
		}

		wp_register_style(
			'nextora-beplus-vmn-theme',
			false,
			array( 'beplus-vmn-front' ),
			NEXTORA_VERSION,
		);
		wp_enqueue_style( 'nextora-beplus-vmn-theme' );

		wp_add_inline_style(
			'nextora-beplus-vmn-theme',
			':root{--beplus-vmn-mega-bg:var(--wp--preset--color--base,#fff);}',
		);
	},
	20,
);

/**
 * Lazy-load images inside hidden Beplus Visual Mega Nav panels and fill in
 * missing intrinsic width/height attributes to prevent unnecessary eager downloads
 * and layout shifts.
 */
add_filter(
	'render_block',
	static function ( string $block_content, array $block ): string {
		if ( '' === $block_content || ! str_contains( $block_content, '<img' ) ) {
			return $block_content;
		}

		$block_name = isset( $block['blockName'] ) && is_string( $block['blockName'] ) ? $block['blockName'] : '';
		if ( ! str_starts_with( $block_name, 'beplus-visual-mega-nav/' ) ) {
			return $block_content;
		}

		if ( ! function_exists( 'nextora_enrich_img_tags_html' ) ) {
			return $block_content;
		}

		return nextora_enrich_img_tags_html( $block_content, true );
	},
	20,
	2,
);
