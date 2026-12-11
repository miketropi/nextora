<?php

/**
 * Color scheme switcher — data layer.
 *
 * Builds the preset payload exposed to the front-end script:
 *
 *   - colorPresets: named palettes (slug => { title, colors }).
 *   - fontPresets:  named body/heading pairs (slug => { title, body, heading }).
 *   - themes:       bundled color + font presets (slug => { title, colors, body, heading }).
 *   - fonts:        font registry (slug => { name, family }).
 *   - config:       merged scheme-switcher.json (initial + section visibility).
 *
 * Sources are read from BOTH the parent and child theme (child wins on slug),
 * so the feature keeps working when a child theme is active. A root
 * `scheme-switcher.json` (parent + child) curates the presets (on/off, order,
 * labels), the first-visit defaults, and section visibility.
 *
 * @package Nextora
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Glob preset JSON files across parent + child theme.
 *
 * Parent files are listed first, child files last, so later entries
 * override earlier ones when merged by slug.
 *
 * @param string $rel_glob Glob relative to the theme root (e.g. "styles/color-scheme/*.json").
 *
 * @return list<string> Unique, readable file paths.
 */
function nextora_glob_preset_files( string $rel_glob ): array {
	$bases = array_unique(
		array(
			get_template_directory(),
			get_stylesheet_directory(),
		),
	);

	$files = array();

	foreach ( $bases as $base ) {
		$found = glob( $base . '/' . $rel_glob ) ?: array();
		$files = array_merge( $files, $found );
	}

	return array_values( array_unique( $files ) );
}

/**
 * Parse a single color-preset JSON file into a normalized preset.
 *
 * Accepts any theme.json-style file that carries a `settings.color.palette`.
 *
 * @param string $file Absolute path to the JSON file.
 *
 * @return array{ title: string, colors: array<string, string>, gradients: array<string, string> }|null
 */
function nextora_parse_color_preset( string $file ): ?array {
	if ( ! is_readable( $file ) ) {
		return null;
	}

	/** @var mixed $data */
	$data = json_decode( (string) file_get_contents( $file ), true );

	if ( ! is_array( $data ) ) {
		return null;
	}

	$palette = $data['settings']['color']['palette'] ?? null;
	if ( ! is_array( $palette ) || array() === $palette ) {
		return null;
	}

	$colors = array();
	$gradients = array();

	/** @var mixed $color */
	foreach ( $palette as $color ) {
		if ( ! is_array( $color ) || empty( $color['slug'] ) || empty( $color['color'] ) ) {
			continue;
		}

		$colors[ _wp_to_kebab_case( (string) $color['slug'] ) ] = (string) $color['color'];
	}

	if ( array() === $colors ) {
		return null;
	}

	$raw_gradients = $data['settings']['color']['gradients'] ?? array();
	if ( is_array( $raw_gradients ) ) {
		foreach ( $raw_gradients as $gradient ) {
			if ( ! is_array( $gradient ) || empty( $gradient['slug'] ) || empty( $gradient['gradient'] ) ) {
				continue;
			}

			$gradients[ _wp_to_kebab_case( (string) $gradient['slug'] ) ] = (string) $gradient['gradient'];
		}
	}

	$title = isset( $data['title'] ) && is_string( $data['title'] ) && '' !== $data['title']
		? $data['title']
		: basename( $file, '.json' );

	return array(
		'title'     => $title,
		'colors'    => $colors,
		'gradients' => $gradients,
	);
}

/**
 * Color presets (schemes) merged from parent + child theme.
 *
 * Sources (later wins on slug):
 *   1. {parent}/styles/color-scheme/*.json
 *   2. {child}/styles/color-scheme/*.json
 *   3. {parent}/styles/*.json  (top-level style variations)
 *   4. {child}/styles/*.json   (top-level style variations)
 *
 * @return array<string, array{ title: string, colors: array<string, string>, gradients: array<string, string> }>
 */
function nextora_get_color_presets(): array {
	$presets = array();

	foreach ( array( 'styles/color-scheme/*.json', 'styles/*.json' ) as $rel_glob ) {
		foreach ( nextora_glob_preset_files( $rel_glob ) as $file ) {
			$preset = nextora_parse_color_preset( $file );
			if ( null === $preset ) {
				continue;
			}

			$presets[ sanitize_title( $preset['title'] ) ] = $preset;
		}
	}

	return $presets;
}

/**
 * Font registry: slug => { name, family } for fonts actually available on the
 * site (theme + child + user customizations).
 *
 * Reuses the merged font list already built for the heading inline-font
 * editor feature, which guarantees the returned stacks are concrete
 * (resolved, not `var(--wp--preset--font-family--…)`).
 *
 * @return array<string, array{ name: string, family: string }>
 */
function nextora_get_font_registry(): array {
	$registry = array();

	if ( ! function_exists( 'nextora_get_heading_inline_font_families' ) ) {
		return $registry;
	}

	foreach ( nextora_get_heading_inline_font_families() as $font ) {
		$slug   = isset( $font['slug'] ) ? sanitize_key( (string) $font['slug'] ) : '';
		$family = isset( $font['fontFamily'] ) ? (string) $font['fontFamily'] : '';

		if ( '' === $slug || '' === $family ) {
			continue;
		}

		$registry[ $slug ] = array(
			'name'   => isset( $font['name'] ) ? (string) $font['name'] : $slug,
			'family' => $family,
		);
	}

	return $registry;
}

/**
 * Font presets: named body/heading pairs merged from parent + child theme.
 *
 * Reads `styles/font-preset/*.json` with the schema:
 *
 *     { "title": "Elegant", "body": "josefin-sans", "heading": "noto-serif-display" }
 *
 * `body` / `heading` reference font-registry slugs. `heading` falls back to
 * `body` when omitted or unknown. When no files exist, one preset per
 * available font is generated (body = heading = that font).
 *
 * @param array<string, array{ name: string, family: string }> $fonts Font registry.
 *
 * @return array<string, array{ title: string, body: string, heading: string }>
 */
function nextora_get_font_presets( array $fonts ): array {
	$presets = array();

	foreach ( nextora_glob_preset_files( 'styles/font-preset/*.json' ) as $file ) {
		if ( ! is_readable( $file ) ) {
			continue;
		}

		/** @var mixed $data */
		$data = json_decode( (string) file_get_contents( $file ), true );

		if ( ! is_array( $data ) || empty( $data['title'] ) ) {
			continue;
		}

		$title = (string) $data['title'];
		$slug  = sanitize_title( $title );

		$body    = isset( $data['body'] ) ? sanitize_key( (string) $data['body'] ) : '';
		$heading = isset( $data['heading'] ) ? sanitize_key( (string) $data['heading'] ) : '';

		if ( '' === $body || ! isset( $fonts[ $body ] ) ) {
			continue;
		}

		if ( '' === $heading || ! isset( $fonts[ $heading ] ) ) {
			$heading = $body;
		}

		$presets[ $slug ] = array(
			'title'   => $title,
			'body'    => $body,
			'heading' => $heading,
		);
	}

	if ( array() === $presets ) {
		foreach ( $fonts as $slug => $font ) {
			$presets[ $slug ] = array(
				'title'   => $font['name'],
				'body'    => $slug,
				'heading' => $slug,
			);
		}
	}

	return $presets;
}

/**
 * Parse a preset file into a bundled theme (color palette + font pairing).
 *
 * A file is a "theme" only when it carries BOTH a color palette and a font.
 * Font roles are resolved from the `styles` mappings first. The ordered
 * `settings.typography.fontFamilies` list is only a fallback for variations
 * that do not declare body/heading roles. Unresolvable font values make the
 * file a color-only preset (not a theme).
 *
 * @param string                $file     Absolute path to the JSON file.
 * @param array<string, string> $font_map Font registry slug => family stack.
 *
 * @return array{ title: string, colors: array<string, string>, gradients: array<string, string>, body: string, heading: string, button: string, buttonTextTransform: ?string, buttonFontWeight: ?string, buttonBg: string, buttonColor: string, buttonHoverBg: string, buttonHoverColor: string, headerButtonBg: string, headerButtonColor: string, headerButtonHoverBg: string, headerButtonHoverColor: string, fontSlugs: list<string> }|null
 */
function nextora_parse_theme_preset( string $file, array $font_map ): ?array {
	if ( ! is_readable( $file ) ) {
		return null;
	}

	/** @var mixed $data */
	$data = json_decode( (string) file_get_contents( $file ), true );

	if ( ! is_array( $data ) ) {
		return null;
	}

	$palette = $data['settings']['color']['palette'] ?? null;
	if ( ! is_array( $palette ) || array() === $palette ) {
		return null;
	}

	$colors = array();
	$gradients = array();

	/** @var mixed $color */
	foreach ( $palette as $color ) {
		if ( ! is_array( $color ) || empty( $color['slug'] ) || empty( $color['color'] ) ) {
			continue;
		}

		$colors[ _wp_to_kebab_case( (string) $color['slug'] ) ] = (string) $color['color'];
	}

	if ( array() === $colors ) {
		return null;
	}

	$raw_gradients = $data['settings']['color']['gradients'] ?? array();
	if ( is_array( $raw_gradients ) ) {
		foreach ( $raw_gradients as $gradient ) {
			if ( ! is_array( $gradient ) || empty( $gradient['slug'] ) || empty( $gradient['gradient'] ) ) {
				continue;
			}

			$gradients[ _wp_to_kebab_case( (string) $gradient['slug'] ) ] = (string) $gradient['gradient'];
		}
	}

	$body                       = null;
	$heading                    = null;
	$button                     = null;
	$button_text_transform      = null;
	$button_font_weight         = null;
	$button_bg                  = null;
	$button_color               = null;
	$button_hover_bg            = null;
	$button_hover_color         = null;
	$header_button_bg           = null;
	$header_button_color        = null;
	$header_button_hover_bg     = null;
	$header_button_hover_color  = null;
	$font_slugs                 = array();
	$local_font_map             = array();

	$file_fonts = $data['settings']['typography']['fontFamilies'] ?? null;
	if ( is_array( $file_fonts ) && array() !== $file_fonts ) {
		foreach ( $file_fonts as $file_font ) {
			if ( ! is_array( $file_font ) || empty( $file_font['slug'] ) ) {
				continue;
			}

			$font_slug = sanitize_key( (string) $file_font['slug'] );
			if ( '' === $font_slug ) {
				continue;
			}

			$font_slugs[] = $font_slug;
			if ( isset( $file_font['fontFamily'] ) && is_string( $file_font['fontFamily'] ) && '' !== $file_font['fontFamily'] ) {
				$local_font_map[ $font_slug ] = $file_font['fontFamily'];
			}
		}

	}

	$font_map = array_merge( $font_map, $local_font_map );

	$styles = $data['styles'] ?? null;
	if ( is_array( $styles ) ) {
		$body_var = $styles['typography']['fontFamily'] ?? null;
		if ( is_string( $body_var ) && '' !== $body_var ) {
			$resolved_body = nextora_resolve_heading_font_family_stack( $body_var, $font_map );
			if ( ! str_starts_with( $resolved_body, 'var(' ) ) {
				$body = $resolved_body;
			}
		}

		$heading_var = $styles['elements']['heading']['typography']['fontFamily'] ?? null;
		if ( is_string( $heading_var ) && '' !== $heading_var ) {
			$resolved_heading = nextora_resolve_heading_font_family_stack( $heading_var, $font_map );
			if ( ! str_starts_with( $resolved_heading, 'var(' ) ) {
				$heading = $resolved_heading;
			}
		}

		$button_var = $styles['elements']['button']['typography']['fontFamily'] ?? null;
		if ( is_string( $button_var ) && '' !== $button_var ) {
			$resolved_button = nextora_resolve_heading_font_family_stack( $button_var, $font_map );
			if ( ! str_starts_with( $resolved_button, 'var(' ) ) {
				$button = $resolved_button;
			}
		}

		$btn_style = $styles['elements']['button'] ?? null;
		if ( is_array( $btn_style ) ) {
			if ( isset( $btn_style['color']['background'] ) && is_string( $btn_style['color']['background'] ) ) {
				$button_bg = $btn_style['color']['background'];
			}
			if ( isset( $btn_style['color']['text'] ) && is_string( $btn_style['color']['text'] ) ) {
				$button_color = $btn_style['color']['text'];
			}
			if ( isset( $btn_style[':hover']['color']['background'] ) && is_string( $btn_style[':hover']['color']['background'] ) ) {
				$button_hover_bg = $btn_style[':hover']['color']['background'];
			}
			if ( isset( $btn_style[':hover']['color']['text'] ) && is_string( $btn_style[':hover']['color']['text'] ) ) {
				$button_hover_color = $btn_style[':hover']['color']['text'];
			}
			if ( isset( $btn_style['typography']['textTransform'] ) && is_string( $btn_style['typography']['textTransform'] ) && '' !== $btn_style['typography']['textTransform'] ) {
				$button_text_transform = sanitize_text_field( $btn_style['typography']['textTransform'] );
			}
			if ( isset( $btn_style['typography']['fontWeight'] ) && ( is_string( $btn_style['typography']['fontWeight'] ) || is_numeric( $btn_style['typography']['fontWeight'] ) ) && '' !== (string) $btn_style['typography']['fontWeight'] ) {
				$button_font_weight = (string) $btn_style['typography']['fontWeight'];
			}
		}

		$hdr_btn_style = $styles['blocks']['nextora/header']['elements']['button'] ?? null;
		if ( is_array( $hdr_btn_style ) ) {
			if ( isset( $hdr_btn_style['color']['background'] ) && is_string( $hdr_btn_style['color']['background'] ) ) {
				$header_button_bg = $hdr_btn_style['color']['background'];
			}
			if ( isset( $hdr_btn_style['color']['text'] ) && is_string( $hdr_btn_style['color']['text'] ) ) {
				$header_button_color = $hdr_btn_style['color']['text'];
			}
			if ( isset( $hdr_btn_style[':hover']['color']['background'] ) && is_string( $hdr_btn_style[':hover']['color']['background'] ) ) {
				$header_button_hover_bg = $hdr_btn_style[':hover']['color']['background'];
			}
			if ( isset( $hdr_btn_style[':hover']['color']['text'] ) && is_string( $hdr_btn_style[':hover']['color']['text'] ) ) {
				$header_button_hover_color = $hdr_btn_style[':hover']['color']['text'];
			}
		}
	}

	if ( is_array( $file_fonts ) && array() !== $file_fonts ) {
		$first  = isset( $file_fonts[0] ) && is_array( $file_fonts[0] ) ? $file_fonts[0] : null;
		$second = isset( $file_fonts[1] ) && is_array( $file_fonts[1] ) ? $file_fonts[1] : null;

		if ( null === $body && null !== $first && isset( $first['fontFamily'] ) && is_string( $first['fontFamily'] ) && '' !== $first['fontFamily'] ) {
			$body = $first['fontFamily'];
		}

		if ( null === $heading && null !== $second && isset( $second['fontFamily'] ) && is_string( $second['fontFamily'] ) && '' !== $second['fontFamily'] ) {
			$heading = $second['fontFamily'];
		}
	}

	if ( null === $body || str_starts_with( $body, 'var(' ) ) {
		return null;
	}

	if ( null === $heading || '' === $heading || str_starts_with( $heading, 'var(' ) ) {
		$heading = $body;
	}

	if ( null === $button || '' === $button || str_starts_with( $button, 'var(' ) ) {
		$button = $body;
	}

	$button_bg          = $button_bg ?? 'var(--wp--preset--color--primary)';
	$button_color       = $button_color ?? 'var(--wp--preset--color--base)';
	$button_hover_bg    = $button_hover_bg ?? 'var(--wp--preset--color--secondary)';
	$button_hover_color = $button_hover_color ?? 'var(--wp--preset--color--base)';

	$header_button_bg          = $header_button_bg ?? $button_bg;
	$header_button_color       = $header_button_color ?? $button_color;
	$header_button_hover_bg    = $header_button_hover_bg ?? $button_hover_bg;
	$header_button_hover_color = $header_button_hover_color ?? $button_hover_color;

	if ( array() === $font_slugs ) {
		foreach ( $font_map as $font_slug => $font_family ) {
			if ( $font_family === $body || $font_family === $heading ) {
				$font_slugs[] = $font_slug;
			}
		}
	}

	$title = isset( $data['title'] ) && is_string( $data['title'] ) && '' !== $data['title']
		? $data['title']
		: basename( $file, '.json' );

	$layout_pattern = '/^[0-9]+(?:\.[0-9]+)?(?:px|rem|em|vw|%)$/';
	$raw_wide_size  = $data['settings']['layout']['wideSize'] ?? null;
	$wide_size      = is_string( $raw_wide_size ) && 1 === preg_match( $layout_pattern, trim( $raw_wide_size ) )
		? trim( $raw_wide_size )
		: null;
	$raw_content_size = $data['settings']['layout']['contentSize'] ?? null;
	$content_size     = is_string( $raw_content_size ) && 1 === preg_match( $layout_pattern, trim( $raw_content_size ) )
		? trim( $raw_content_size )
		: null;

	return array(
		'title'                  => $title,
		'colors'                 => $colors,
		'gradients'              => $gradients,
		'wideSize'               => $wide_size,
		'contentSize'            => $content_size,
		'body'                   => $body,
		'heading'                => $heading,
		'button'                 => $button,
		'buttonTextTransform'    => $button_text_transform,
		'buttonFontWeight'       => $button_font_weight,
		'buttonBg'               => $button_bg,
		'buttonColor'            => $button_color,
		'buttonHoverBg'          => $button_hover_bg,
		'buttonHoverColor'       => $button_hover_color,
		'headerButtonBg'         => $header_button_bg,
		'headerButtonColor'      => $header_button_color,
		'headerButtonHoverBg'    => $header_button_hover_bg,
		'headerButtonHoverColor' => $header_button_hover_color,
		'fontSlugs'              => array_values( array_unique( $font_slugs ) ),
	);
}

/**
 * Bundled themes: presets that combine a color palette AND a font pairing,
 * merged from parent + child (sources match the color presets).
 *
 * @param array<string, array{ name: string, family: string }> $fonts Font registry.
 *
 * @return array<string, array{ title: string, colors: array<string, string>, gradients: array<string, string>, body: string, heading: string, button: string, buttonTextTransform: ?string, buttonFontWeight: ?string, buttonBg: string, buttonColor: string, buttonHoverBg: string, buttonHoverColor: string, headerButtonBg: string, headerButtonColor: string, headerButtonHoverBg: string, headerButtonHoverColor: string, fontSlugs: list<string> }>
 */
function nextora_get_themes( array $fonts ): array {
	$font_map = array();

	foreach ( $fonts as $slug => $font ) {
		$font_map[ $slug ] = $font['family'];
	}

	$themes = array();

	foreach ( array( 'styles/color-scheme/*.json', 'styles/*.json' ) as $rel_glob ) {
		foreach ( nextora_glob_preset_files( $rel_glob ) as $file ) {
			$theme = nextora_parse_theme_preset( $file, $font_map );
			if ( null === $theme ) {
				continue;
			}

			$themes[ sanitize_title( $theme['title'] ) ] = $theme;
		}
	}

	return $themes;
}

/**
 * Load and merge `scheme-switcher.json` from the parent + child theme.
 *
 * Returns a normalized config; missing keys fall back to defaults. The child
 * theme (when present) wins over the parent. `presets.*` arrays are replaced
 * wholesale by the later file (not merged by index).
 *
 * @return array{
 *   initial: array{ theme: string, color: string, font: string },
 *   sections: array{
 *     themes: array{ enabled: bool, showDefault: bool },
 *     colors: array{ enabled: bool, showDefault: bool },
 *     fonts: array{ enabled: bool, showDefault: bool }
 *   },
 *   presets: array{
 *     themes: ?list<array<string, mixed>>,
 *     colors: ?list<array<string, mixed>>,
 *     fonts: ?list<array<string, mixed>>
 *   }
 * }
 */
function nextora_get_switcher_config(): array {
	$config = array(
		'initial'  => array( 'theme' => '', 'color' => '', 'font' => '' ),
		'sections' => array(
			'themes' => array( 'enabled' => true, 'showDefault' => true ),
			'colors' => array( 'enabled' => true, 'showDefault' => true ),
			'fonts'  => array( 'enabled' => true, 'showDefault' => true ),
		),
		'presets'  => array( 'themes' => null, 'colors' => null, 'fonts' => null ),
	);

	$bases = array_unique(
		array(
			get_template_directory(),
			get_stylesheet_directory(),
		),
	);

	foreach ( $bases as $base ) {
		$file = $base . '/scheme-switcher.json';
		if ( ! is_readable( $file ) ) {
			continue;
		}

		/** @var mixed $data */
		$data = json_decode( (string) file_get_contents( $file ), true );
		if ( ! is_array( $data ) ) {
			continue;
		}

		$initial = $data['initial'] ?? null;
		if ( is_array( $initial ) ) {
			foreach ( array( 'theme', 'color', 'font' ) as $key ) {
				if ( isset( $initial[ $key ] ) && is_string( $initial[ $key ] ) ) {
					$config['initial'][ $key ] = $initial[ $key ];
				}
			}
		}

		$sections = $data['sections'] ?? null;
		if ( is_array( $sections ) ) {
			foreach ( array( 'themes', 'colors', 'fonts' ) as $axis ) {
				$section = $sections[ $axis ] ?? null;
				if ( ! is_array( $section ) ) {
					continue;
				}

				if ( isset( $section['enabled'] ) && is_bool( $section['enabled'] ) ) {
					$config['sections'][ $axis ]['enabled'] = $section['enabled'];
				}

				if ( isset( $section['showDefault'] ) && is_bool( $section['showDefault'] ) ) {
					$config['sections'][ $axis ]['showDefault'] = $section['showDefault'];
				}
			}
		}

		$presets = $data['presets'] ?? null;
		if ( is_array( $presets ) ) {
			foreach ( array( 'themes', 'colors', 'fonts' ) as $axis ) {
				if ( ! array_key_exists( $axis, $presets ) ) {
					continue;
				}

				$raw = $presets[ $axis ];
				if ( ! is_array( $raw ) ) {
					$config['presets'][ $axis ] = null;
					continue;
				}

				$rules = array();
				foreach ( $raw as $rule ) {
					if ( is_array( $rule ) ) {
						$rules[] = $rule;
					}
				}

				$config['presets'][ $axis ] = $rules;
			}
		}
	}

	return $config;
}

/**
 * Full payload exposed to the switcher script.
 *
 * Color/font/theme presets are filtered, ordered and labelled per the merged
 * `scheme-switcher.json` allowlists; a null allowlist keeps auto-discovery.
 * `initial` slugs are validated against the filtered sets.
 *
 * @return array{
 *   colorPresets: array<string, array{ title: string, colors: array<string, string>, gradients: array<string, string> }>,
 *   fontPresets: array<string, array{ title: string, body: string, heading: string }>,
 *   themes: array<string, array{ title: string, colors: array<string, string>, gradients: array<string, string>, body: string, heading: string, button: string, buttonTextTransform: ?string, buttonFontWeight: ?string, buttonBg: string, buttonColor: string, buttonHoverBg: string, buttonHoverColor: string, headerButtonBg: string, headerButtonColor: string, headerButtonHoverBg: string, headerButtonHoverColor: string, fontSlugs: list<string> }>,
 *   fonts: array<string, array{ name: string, family: string }>,
 *   currentPageTheme: ?string,
 *   isDirectPageTheme: bool,
 *   resetPageTheme: ?string,
 *   config: array{
 *     initial: array{ theme: string, color: string, font: string },
 *     sections: array{
 *       themes: array{ enabled: bool, showDefault: bool },
 *       colors: array{ enabled: bool, showDefault: bool },
 *       fonts: array{ enabled: bool, showDefault: bool }
 *     }
 *   }
 * }
 */
function nextora_get_switcher_payload(): array {
	// Head, footer and dynamic blocks share the same preset data for this request.
	static $request_payload = null;

	if ( null !== $request_payload ) {
		return $request_payload;
	}

	$fonts  = nextora_get_font_registry();
	$config = nextora_get_switcher_config();

	$color_presets = nextora_get_color_presets();
	$color_rules   = $config['presets']['colors'];

	if ( null !== $color_rules ) {
		/** @var array<string, array{ title: string, colors: array<string, string>, gradients: array<string, string> }> $filtered_colors */
		$filtered_colors = array();

		foreach ( $color_rules as $rule ) {
			if ( ! is_array( $rule ) ) {
				continue;
			}

			$slug = isset( $rule['slug'] ) ? sanitize_title( (string) $rule['slug'] ) : '';
			if ( '' === $slug || ! isset( $color_presets[ $slug ] ) ) {
				continue;
			}

			if ( isset( $rule['enabled'] ) && false === $rule['enabled'] ) {
				continue;
			}

			$preset = $color_presets[ $slug ];

			if ( isset( $rule['label'] ) && is_string( $rule['label'] ) && '' !== $rule['label'] ) {
				$preset['title'] = $rule['label'];
			}

			$filtered_colors[ $slug ] = $preset;
		}

		$color_presets = $filtered_colors;
	}

	$font_presets = nextora_get_font_presets( $fonts );
	$font_rules   = $config['presets']['fonts'];

	if ( null !== $font_rules ) {
		/** @var array<string, array{ title: string, body: string, heading: string }> $filtered_fonts */
		$filtered_fonts = array();

		foreach ( $font_rules as $rule ) {
			if ( ! is_array( $rule ) ) {
				continue;
			}

			$slug = isset( $rule['slug'] ) ? sanitize_title( (string) $rule['slug'] ) : '';
			if ( '' === $slug || ! isset( $font_presets[ $slug ] ) ) {
				continue;
			}

			if ( isset( $rule['enabled'] ) && false === $rule['enabled'] ) {
				continue;
			}

			$preset = $font_presets[ $slug ];

			if ( isset( $rule['label'] ) && is_string( $rule['label'] ) && '' !== $rule['label'] ) {
				$preset['title'] = $rule['label'];
			}

			$filtered_fonts[ $slug ] = $preset;
		}

		$font_presets = $filtered_fonts;
	}

	$themes      = nextora_get_themes( $fonts );
	$theme_rules = $config['presets']['themes'];

	if ( null !== $theme_rules ) {
		/** @var array<string, array{ title: string, colors: array<string, string>, gradients: array<string, string>, body: string, heading: string, button: string, buttonTextTransform: ?string, buttonFontWeight: ?string, buttonBg: string, buttonColor: string, buttonHoverBg: string, buttonHoverColor: string, headerButtonBg: string, headerButtonColor: string, headerButtonHoverBg: string, headerButtonHoverColor: string, fontSlugs: list<string> }> $filtered_themes */
		$filtered_themes = array();

		foreach ( $theme_rules as $rule ) {
			if ( ! is_array( $rule ) ) {
				continue;
			}

			$slug = isset( $rule['slug'] ) ? sanitize_title( (string) $rule['slug'] ) : '';
			if ( '' === $slug || ! isset( $themes[ $slug ] ) ) {
				continue;
			}

			if ( isset( $rule['enabled'] ) && false === $rule['enabled'] ) {
				continue;
			}

			$preset = $themes[ $slug ];

			if ( isset( $rule['label'] ) && is_string( $rule['label'] ) && '' !== $rule['label'] ) {
				$preset['title'] = $rule['label'];
			}

			$filtered_themes[ $slug ] = $preset;
		}

		$themes = $filtered_themes;
	}

	$initial_theme = '' !== $config['initial']['theme'] && isset( $themes[ $config['initial']['theme'] ] )
		? $config['initial']['theme']
		: '';

	$initial_color = '' !== $config['initial']['color'] && isset( $color_presets[ $config['initial']['color'] ] )
		? $config['initial']['color']
		: '';

	$initial_font = '' !== $config['initial']['font'] && isset( $font_presets[ $config['initial']['font'] ] )
		? $config['initial']['font']
		: '';

	$resolved = nextora_resolve_current_request_theme( $themes, $initial_theme );
	$page_defaults = nextora_resolve_current_request_theme( $themes, '', true );

	$payload = array(
		'colorPresets'      => $color_presets,
		'fontPresets'       => $font_presets,
		'themes'            => $themes,
		'fonts'             => $fonts,
		'currentPageTheme'  => $resolved['theme'],
		'isDirectPageTheme' => $resolved['is_direct_page_theme'],
		'resetPageTheme'    => $page_defaults['theme'],
		'config'            => array(
			'initial'  => array(
				'theme' => $initial_theme,
				'color' => $initial_color,
				'font'  => $initial_font,
			),
			'sections' => $config['sections'],
		),
	);
	if ( did_action( 'wp' ) ) {
		$request_payload = $payload;
	}

	return $payload;
}

/**
 * Resolves the theme for the current request.
 *
 * Priority:
 * 1. URL parameter (?theme=slug). (is_direct_page_theme = true)
 * 2. Front page setting (is_front_page() || is_home()):
 *    - If show_on_front === 'page': checks post meta `_nextora_theme` on page_on_front ID.
 * 3. Singular post/page:
 *    - checks post meta `_nextora_theme` on current post ID (or ancestors).
 * 4. Cookie `nextora_active_theme`:
 *    - For inner pages (e.g. contact, about) that do not have their own meta theme,
 *      inherits previously active demo theme from session/cookie. (is_direct_page_theme = false)
 *
 * @param array<string, mixed> $themes           Available themes.
 * @param string               $initial_fallback Optional fallback theme slug from config.
 * @param bool                 $page_only        Ignore preview URL and cookie preferences.
 *
 * @return array{ theme: ?string, is_direct_page_theme: bool }
 */
function nextora_resolve_current_request_theme( array $themes, string $initial_fallback = '', bool $page_only = false ): array {
	// Explicit default reset via cookie
	if ( ! $page_only && isset( $_COOKIE['nextora_active_theme'] ) && 'default' === $_COOKIE['nextora_active_theme'] ) {
		return array(
			'theme'                => null,
			'is_direct_page_theme' => false,
		);
	}

	// 1. URL query parameter (?theme=slug)
	if ( ! $page_only && isset( $_GET['theme'] ) && is_string( $_GET['theme'] ) ) {
		$url_slug = sanitize_title( wp_unslash( $_GET['theme'] ) );
		if ( isset( $themes[ $url_slug ] ) ) {
			return array(
				'theme'                => $url_slug,
				'is_direct_page_theme' => true,
			);
		}
	}

	// 2. Front page check
	if ( is_front_page() || is_home() ) {
		if ( 'page' === get_option( 'show_on_front' ) ) {
			$front_id = (int) get_option( 'page_on_front' );
			if ( $front_id > 0 ) {
				$meta_theme = (string) get_post_meta( $front_id, '_nextora_theme', true );
				if ( '' !== $meta_theme && isset( $themes[ $meta_theme ] ) ) {
					return array(
						'theme'                => $meta_theme,
						'is_direct_page_theme' => true,
					);
				}
			}
		}

		// Fallback: check cookie if visiting front-page without a designated meta theme
		if ( ! $page_only && isset( $_COOKIE['nextora_active_theme'] ) && is_string( $_COOKIE['nextora_active_theme'] ) ) {
			$cookie_theme = sanitize_title( wp_unslash( $_COOKIE['nextora_active_theme'] ) );
			if ( isset( $themes[ $cookie_theme ] ) ) {
				return array(
					'theme'                => $cookie_theme,
					'is_direct_page_theme' => false,
				);
			}
		}

		if ( '' !== $initial_fallback && isset( $themes[ $initial_fallback ] ) ) {
			return array(
				'theme'                => $initial_fallback,
				'is_direct_page_theme' => false,
			);
		}

		return array(
			'theme'                => null,
			'is_direct_page_theme' => false,
		);
	}

	// 3. Singular post/page
	if ( is_singular() ) {
		$post_id = get_queried_object_id();
		if ( $post_id > 0 ) {
			$meta_theme = (string) get_post_meta( $post_id, '_nextora_theme', true );
			if ( '' !== $meta_theme && isset( $themes[ $meta_theme ] ) ) {
				return array(
					'theme'                => $meta_theme,
					'is_direct_page_theme' => true,
				);
			}

			// Fallback: check page slug against available theme slugs (e.g. /medical/ -> medical)
			$post = get_post( $post_id );
			if ( $post instanceof WP_Post && '' !== $post->post_name ) {
				$post_slug = sanitize_title( $post->post_name );
				if ( isset( $themes[ $post_slug ] ) ) {
					return array(
						'theme'                => $post_slug,
						'is_direct_page_theme' => true,
					);
				}
				// Also normalize hyphens/kebab (e.g. clean-water -> cleanwater)
				$unhyphenated = str_replace( '-', '', $post_slug );
				if ( isset( $themes[ $unhyphenated ] ) ) {
					return array(
						'theme'                => $unhyphenated,
						'is_direct_page_theme' => true,
					);
				}
			}

			// Check ancestors if nested page
			$ancestors = get_post_ancestors( $post_id );
			if ( is_array( $ancestors ) ) {
				foreach ( $ancestors as $ancestor_id ) {
					$ancestor_theme = (string) get_post_meta( (int) $ancestor_id, '_nextora_theme', true );
					if ( '' !== $ancestor_theme && isset( $themes[ $ancestor_theme ] ) ) {
						return array(
							'theme'                => $ancestor_theme,
							'is_direct_page_theme' => true,
						);
					}
				}
			}
		}
	}

	// 4. Inner pages (no direct theme): inherit active session theme from cookie
	if ( ! $page_only && isset( $_COOKIE['nextora_active_theme'] ) && is_string( $_COOKIE['nextora_active_theme'] ) ) {
		$cookie_theme = sanitize_title( wp_unslash( $_COOKIE['nextora_active_theme'] ) );
		if ( isset( $themes[ $cookie_theme ] ) ) {
			return array(
				'theme'                => $cookie_theme,
				'is_direct_page_theme' => false,
			);
		}
	}

	// 5. Config initial theme fallback
	if ( '' !== $initial_fallback && isset( $themes[ $initial_fallback ] ) ) {
		return array(
			'theme'                => $initial_fallback,
			'is_direct_page_theme' => false,
		);
	}

	return array(
		'theme'                => null,
		'is_direct_page_theme' => false,
	);
}

/**
 * Role-variable defaults for fonts pinned by the merged global styles.
 *
 * The switcher changes typography through `--nextora-font-*`. When the active
 * global styles (Site Editor or a style variation) pin body/heading/button to a
 * preset variable such as `--wp--preset--font-family--josefin-sans`, that pin
 * bypasses the role variables. Map the pinned preset variables back to the
 * roles and seed the role defaults from the current styles so the default
 * rendering still matches and the switcher keeps working.
 *
 * @return array{roles: array<string, string>, presets: array<string, string>}
 */
function nextora_get_font_switch_defaults(): array {
	$defaults = array(
		'roles'   => array(),
		'presets' => array(),
	);

	if ( ! class_exists( 'WP_Theme_JSON_Resolver' ) ) {
		return $defaults;
	}

	$data = WP_Theme_JSON_Resolver::get_merged_data()->get_raw_data();

	if ( ! isset( $data['styles'] ) || ! is_array( $data['styles'] ) ) {
		return $defaults;
	}

	$styles = $data['styles'];

	$font_map = array();

	foreach ( nextora_get_heading_inline_font_families() as $font ) {
		$slug   = isset( $font['slug'] ) ? sanitize_key( (string) $font['slug'] ) : '';
		$family = isset( $font['fontFamily'] ) ? (string) $font['fontFamily'] : '';

		if ( '' !== $slug && '' !== $family ) {
			$font_map[ $slug ] = $family;
		}
	}

	$role_values = array(
		'body'    => _wp_array_get( $styles, array( 'typography', 'fontFamily' ), '' ),
		'heading' => _wp_array_get( $styles, array( 'elements', 'heading', 'typography', 'fontFamily' ), '' ),
		'button'  => _wp_array_get( $styles, array( 'elements', 'button', 'typography', 'fontFamily' ), '' ),
	);

	foreach ( $role_values as $role => $value ) {
		if ( ! is_string( $value ) || ! preg_match( '/var\(\s*--wp--preset--font-family--([a-z0-9-]+)\s*\)/', $value, $matches ) ) {
			continue;
		}

		$slug   = sanitize_key( $matches[1] );
		$family = isset( $font_map[ $slug ] ) ? nextora_resolve_heading_font_family_stack( $font_map[ $slug ], $font_map ) : '';

		if ( '' === $slug || '' === $family || str_contains( $family, 'var(' ) ) {
			continue;
		}

		$defaults['roles'][ $role ] = (string) preg_replace( '/[<>{};]/', '', $family );

		// A preset shared by several roles can only follow one role variable.
		if ( ! isset( $defaults['presets'][ $slug ] ) ) {
			$defaults['presets'][ $slug ] = $role;
		}
	}

	return $defaults;
}

/**
 * Builds CSS variables and button override rules for a given theme preset.
 *
 * @param array<string, mixed> $theme Theme preset.
 *
 * @return string Inline CSS.
 */
function nextora_get_theme_inline_css( array $theme ): string {
	$root_rules = array();

	if ( ! empty( $theme['colors'] ) && is_array( $theme['colors'] ) ) {
		foreach ( $theme['colors'] as $slug => $hex ) {
			$root_rules[] = '--wp--preset--color--' . $slug . ': ' . $hex . ';';
		}
	}

	if ( ! empty( $theme['gradients'] ) && is_array( $theme['gradients'] ) ) {
		foreach ( $theme['gradients'] as $slug => $grad ) {
			$root_rules[] = '--wp--preset--gradient--' . $slug . ': ' . $grad . ';';
		}
	}

	if ( ! empty( $theme['body'] ) ) {
		$root_rules[] = '--nextora-font-body: ' . $theme['body'] . ';';
	}
	if ( ! empty( $theme['heading'] ) ) {
		$root_rules[] = '--nextora-font-heading: ' . $theme['heading'] . ';';
	}
	if ( ! empty( $theme['button'] ) ) {
		$root_rules[] = '--nextora-font-button: ' . $theme['button'] . ';';
	}

	if ( ! empty( $theme['buttonBg'] ) ) {
		$root_rules[] = '--nextora-button-bg: ' . $theme['buttonBg'] . ';';
	}
	if ( ! empty( $theme['buttonColor'] ) ) {
		$root_rules[] = '--nextora-button-color: ' . $theme['buttonColor'] . ';';
	}
	if ( ! empty( $theme['buttonHoverBg'] ) ) {
		$root_rules[] = '--nextora-button-hover-bg: ' . $theme['buttonHoverBg'] . ';';
	}
	if ( ! empty( $theme['buttonHoverColor'] ) ) {
		$root_rules[] = '--nextora-button-hover-color: ' . $theme['buttonHoverColor'] . ';';
	}
	if ( ! empty( $theme['headerButtonBg'] ) ) {
		$root_rules[] = '--nextora-header-button-bg: ' . $theme['headerButtonBg'] . ';';
	}
	if ( ! empty( $theme['headerButtonColor'] ) ) {
		$root_rules[] = '--nextora-header-button-color: ' . $theme['headerButtonColor'] . ';';
	}
	if ( ! empty( $theme['headerButtonHoverBg'] ) ) {
		$root_rules[] = '--nextora-header-button-hover-bg: ' . $theme['headerButtonHoverBg'] . ';';
	}
	if ( ! empty( $theme['headerButtonHoverColor'] ) ) {
		$root_rules[] = '--nextora-header-button-hover-color: ' . $theme['headerButtonHoverColor'] . ';';
	}
	if ( ! empty( $theme['buttonTextTransform'] ) ) {
		$root_rules[] = '--nextora-button-text-transform: ' . $theme['buttonTextTransform'] . ';';
	}
	if ( ! empty( $theme['buttonFontWeight'] ) ) {
		$root_rules[] = '--nextora-button-font-weight: ' . $theme['buttonFontWeight'] . ';';
	}
	if ( ! empty( $theme['wideSize'] ) ) {
		$root_rules[] = '--wp--style--global--wide-size: ' . $theme['wideSize'] . ';';
	}
	if ( ! empty( $theme['contentSize'] ) ) {
		$root_rules[] = '--wp--style--global--content-size: ' . $theme['contentSize'] . ';';
	}

	$css = ':root:root { ' . implode( ' ', $root_rules ) . ' }';

	$btn_rules = array();
	if ( ! empty( $theme['buttonBg'] ) || ! empty( $theme['buttonColor'] ) ) {
		$bg          = ! empty( $theme['buttonBg'] ) ? 'background-color: var(--nextora-button-bg);' : '';
		$col         = ! empty( $theme['buttonColor'] ) ? 'color: var(--nextora-button-color);' : '';
		$btn_rules[] = ':root:root :where(.wp-element-button:not(.wp-block-button__link):not(.is-style-outline):not([class*="is-style-outline"]):not(.is-style-outline *):not([class*="is-style-outline"] *):not(.nextora-advanced-button-button--style-outline):not(.nextora-header-block__cta--outline):not(.alonepro-alone-donation-box__btn--outline):not(.alonepro-btn--outline):not(.wc-block-components-button), .wp-block-button:not(.is-style-outline):not([class*="is-style-outline"]) > .wp-block-button__link) { ' . $bg . ' ' . $col . ' }';
	}
	if ( ! empty( $theme['buttonHoverBg'] ) || ! empty( $theme['buttonHoverColor'] ) ) {
		$hbg         = ! empty( $theme['buttonHoverBg'] ) ? 'background-color: var(--nextora-button-hover-bg);' : '';
		$hcol        = ! empty( $theme['buttonHoverColor'] ) ? 'color: var(--nextora-button-hover-color);' : '';
		$btn_rules[] = ':root:root :where(.wp-element-button:not(.wp-block-button__link):not(.is-style-outline):not([class*="is-style-outline"]):not(.is-style-outline *):not([class*="is-style-outline"] *):not(.nextora-advanced-button-button--style-outline):not(.nextora-header-block__cta--outline):not(.alonepro-alone-donation-box__btn--outline):not(.alonepro-btn--outline):not(.wc-block-components-button):hover, .wp-block-button:not(.is-style-outline):not([class*="is-style-outline"]) > .wp-block-button__link:hover) { ' . $hbg . ' ' . $hcol . ' }';
		// Palette utility classes use !important, so match that priority only for
		// default fill buttons. Explicit hover effects and outline buttons remain independent.
		if ( ! empty( $theme['buttonHoverBg'] ) ) {
			$btn_rules[] = ':root:root .nextora-advanced-button-button--style-fill.nextora-advanced-button-button--hover-none[class*="-background-color"]:is(:hover, :focus-visible) { background-color: var(--nextora-button-hover-bg) !important; }';
		}
		if ( ! empty( $theme['buttonHoverColor'] ) ) {
			$btn_rules[] = ':root:root .nextora-advanced-button-button--style-fill.nextora-advanced-button-button--hover-none[class*="-color"]:is(:hover, :focus-visible) { color: var(--nextora-button-hover-color) !important; }';
		}
	}
	if ( ! empty( $theme['headerButtonBg'] ) || ! empty( $theme['headerButtonColor'] ) ) {
		$hdr_bg      = ! empty( $theme['headerButtonBg'] ) ? 'background-color: var(--nextora-header-button-bg);' : '';
		$hdr_col     = ! empty( $theme['headerButtonColor'] ) ? 'color: var(--nextora-header-button-color);' : '';
		$btn_rules[] = ':root:root :where(.wp-block-nextora-header .wp-element-button:not(.wp-block-button__link):not(.is-style-outline):not([class*="is-style-outline"]):not(.is-style-outline *):not([class*="is-style-outline"] *):not(.nextora-header-block__cta--outline), .wp-block-nextora-header .wp-block-button:not(.is-style-outline):not([class*="is-style-outline"]) > .wp-block-button__link, .nextora-header-block__cta.nextora-header-block__cta--solid) { ' . $hdr_bg . ' ' . $hdr_col . ' }';
	}
	if ( ! empty( $theme['headerButtonHoverBg'] ) || ! empty( $theme['headerButtonHoverColor'] ) ) {
		$hdr_hbg     = ! empty( $theme['headerButtonHoverBg'] ) ? 'background-color: var(--nextora-header-button-hover-bg);' : '';
		$hdr_hcol    = ! empty( $theme['headerButtonHoverColor'] ) ? 'color: var(--nextora-header-button-hover-color);' : '';
		$btn_rules[] = ':root:root :where(.wp-block-nextora-header .wp-element-button:not(.wp-block-button__link):not(.is-style-outline):not([class*="is-style-outline"]):not(.is-style-outline *):not([class*="is-style-outline"] *):not(.nextora-header-block__cta--outline):hover, .wp-block-nextora-header .wp-block-button:not(.is-style-outline):not([class*="is-style-outline"]) > .wp-block-button__link:hover, .nextora-header-block__cta.nextora-header-block__cta--solid:hover) { ' . $hdr_hbg . ' ' . $hdr_hcol . ' }';
	}
	if ( ! empty( $theme['buttonTextTransform'] ) || ! empty( $theme['buttonFontWeight'] ) ) {
		$typo = array();
		if ( ! empty( $theme['buttonTextTransform'] ) ) {
			$typo[] = 'text-transform: var(--nextora-button-text-transform);';
		}
		if ( ! empty( $theme['buttonFontWeight'] ) ) {
			$typo[] = 'font-weight: var(--nextora-button-font-weight);';
		}
		$btn_rules[] = ':root:root :where(.wp-element-button, .wp-block-button__link, .nextora-header-block__cta, .alonepro-btn, .alonepro-alone-donation-box__btn, a.elementor-button, button.elementor-button) { ' . implode( ' ', $typo ) . ' }';
	}

	if ( ! empty( $btn_rules ) ) {
		$css .= "\n" . implode( "\n", $btn_rules );
	}

	return $css;
}
