<?php

/**
 * Color scheme switcher — enqueue JS + inline data + popover skeleton.
 *
 * @package Nextora
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'wp_head',
	static function (): void {
		$payload       = nextora_get_switcher_payload();
		$current_theme = $payload['currentPageTheme'] ?? null;
		if ( ! empty( $current_theme ) && ! empty( $payload['themes'][ $current_theme ] ) ) {
			$css = nextora_get_theme_inline_css( $payload['themes'][ $current_theme ] );
			if ( '' !== $css ) {
				echo "<style id=\"nextora-page-theme-vars\">\n" . $css . "\n</style>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
		}
	},
	1,
);

add_action(
	'wp_head',
	static function (): void {
		$defaults = nextora_get_font_switch_defaults();

		if ( empty( $defaults['roles'] ) || empty( $defaults['presets'] ) ) {
			return;
		}

		$rules = array();

		foreach ( $defaults['roles'] as $role => $family ) {
			$rules[] = '--nextora-font-' . $role . ':' . $family . ';';
		}

		foreach ( $defaults['presets'] as $slug => $role ) {
			$rules[] = '--wp--preset--font-family--' . $slug . ':var(--nextora-font-' . $role . ');';
		}

		echo '<style id="nextora-font-role-defaults">:root{' . implode( '', $rules ) . "}</style>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	},
	20,
);

/**
 * Build a minimal initial payload for inline output so full preset catalogs
 * are only fetched on demand when opening Appearance or restoring a custom choice.
 *
 * @param array<string, mixed> $payload Full switcher payload.
 *
 * @return array<string, mixed>
 */
function nextora_get_minimal_switcher_payload( array $payload ): array {
	$themes        = is_array( $payload['themes'] ?? null ) ? $payload['themes'] : array();
	$color_presets = is_array( $payload['colorPresets'] ?? null ) ? $payload['colorPresets'] : array();
	$font_presets  = is_array( $payload['fontPresets'] ?? null ) ? $payload['fontPresets'] : array();
	$fonts         = is_array( $payload['fonts'] ?? null ) ? $payload['fonts'] : array();
	$config        = is_array( $payload['config'] ?? null ) ? $payload['config'] : array();
	$initial       = is_array( $config['initial'] ?? null ) ? $config['initial'] : array();

	$keep_theme_slugs = array_filter(
		array_unique(
			array(
				is_string( $payload['currentPageTheme'] ?? null ) ? $payload['currentPageTheme'] : '',
				is_string( $payload['resetPageTheme'] ?? null ) ? $payload['resetPageTheme'] : '',
				is_string( $initial['theme'] ?? null ) ? $initial['theme'] : '',
			),
		),
	);

	$minimal_themes = array();
	foreach ( $keep_theme_slugs as $slug ) {
		if ( isset( $themes[ $slug ] ) ) {
			$minimal_themes[ $slug ] = $themes[ $slug ];
		}
	}

	$minimal_colors = array();
	$initial_color  = is_string( $initial['color'] ?? null ) ? $initial['color'] : '';
	if ( '' !== $initial_color && isset( $color_presets[ $initial_color ] ) ) {
		$minimal_colors[ $initial_color ] = $color_presets[ $initial_color ];
	}

	$minimal_font_presets = array();
	$minimal_fonts        = array();
	$initial_font         = is_string( $initial['font'] ?? null ) ? $initial['font'] : '';
	if ( '' !== $initial_font && isset( $font_presets[ $initial_font ] ) ) {
		$preset                                = $font_presets[ $initial_font ];
		$minimal_font_presets[ $initial_font ] = $preset;
		foreach ( array( 'body', 'heading' ) as $role_key ) {
			$font_slug = is_string( $preset[ $role_key ] ?? null ) ? $preset[ $role_key ] : '';
			if ( '' !== $font_slug && isset( $fonts[ $font_slug ] ) ) {
				$minimal_fonts[ $font_slug ] = $fonts[ $font_slug ];
			}
		}
	}

	return array(
		'colorPresets'      => $minimal_colors,
		'fontPresets'       => $minimal_font_presets,
		'themes'            => $minimal_themes,
		'fonts'             => $minimal_fonts,
		'currentPageTheme'  => $payload['currentPageTheme'] ?? null,
		'isDirectPageTheme' => (bool) ( $payload['isDirectPageTheme'] ?? false ),
		'resetPageTheme'    => $payload['resetPageTheme'] ?? null,
		'config'            => $config,
		'fontBaseline'      => nextora_get_font_switch_defaults()['roles'],
		'optionsEndpoint'   => add_query_arg(
			'ver',
			substr(
				md5( (string) wp_json_encode( array( $payload['themes'] ?? array(), $payload['colorPresets'] ?? array(), $payload['fontPresets'] ?? array() ) ) ),
				0,
				12,
			),
			rest_url( 'nextora/v1/scheme-options' ),
		),
	);
}

add_action(
	'rest_api_init',
	static function (): void {
		register_rest_route(
			'nextora/v1',
			'/scheme-options',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'permission_callback' => '__return_true',
				'callback'            => static function (): WP_REST_Response {
					$payload                 = nextora_get_switcher_payload();
					$payload['fontBaseline'] = nextora_get_font_switch_defaults()['roles'];

					$response = new WP_REST_Response(
						array(
							'colorPresets' => $payload['colorPresets'],
							'fontPresets'  => $payload['fontPresets'],
							'themes'       => $payload['themes'],
							'fonts'        => $payload['fonts'],
							'config'       => $payload['config'],
							'fontBaseline' => $payload['fontBaseline'],
						),
						200,
					);
					$response->header( 'Cache-Control', 'public, max-age=3600' );

					return $response;
				},
			),
		);
	},
);

add_action(
	'wp_enqueue_scripts',
	static function (): void {
		$payload = nextora_get_switcher_payload();

		if ( empty( $payload['colorPresets'] ) && empty( $payload['fontPresets'] ) ) {
			return;
		}

		$switcher_js_path = get_template_directory() . '/assets/js/scheme-switcher.js';
		$switcher_version = file_exists( $switcher_js_path ) ? (string) filemtime( $switcher_js_path ) : NEXTORA_VERSION;

		wp_enqueue_script(
			'nextora-scheme-switcher',
			NEXTORA_URI . '/assets/js/scheme-switcher.js',
			array(),
			$switcher_version,
			array( 'strategy' => 'defer', 'in_footer' => true ),
		);

		$minimal_payload = nextora_get_minimal_switcher_payload( $payload );
		wp_add_inline_script(
			'nextora-scheme-switcher',
			'window.NEXTORA_THEME_OPTIONS = ' . wp_json_encode( $minimal_payload ) . ';',
			'before',
		);
	},
);

add_action(
	'init',
	static function (): void {
		register_post_meta(
			'page',
			'_nextora_theme',
			array(
				'show_in_rest'      => true,
				'single'            => true,
				'type'              => 'string',
				'sanitize_callback' => 'sanitize_title',
				'auth_callback'     => static function (): bool {
					return current_user_can( 'edit_posts' );
				},
			),
		);
	},
);

add_action(
	'add_meta_boxes',
	static function (): void {
		add_meta_box(
			'nextora_page_theme_box',
			__( 'Appearance Theme', 'nextora' ),
			static function ( WP_Post $post ): void {
				wp_nonce_field( 'nextora_page_theme_nonce_action', 'nextora_page_theme_nonce' );
				$current_value = (string) get_post_meta( $post->ID, '_nextora_theme', true );
				$fonts         = nextora_get_font_registry();
				$themes        = nextora_get_themes( $fonts );
				?>
				<p class="description">
					<?php esc_html_e( 'Select the demo theme style for this page. When set, visiting this page will automatically activate its theme and persist it for child/inner pages.', 'nextora' ); ?>
				</p>
				<p>
					<label for="nextora_theme_select"><strong><?php esc_html_e( 'Theme Style:', 'nextora' ); ?></strong></label><br>
					<select name="nextora_theme" id="nextora_theme_select" class="widefat" style="margin-top: 5px;">
						<option value=""><?php esc_html_e( '— Default (WP Site Editor Styles) —', 'nextora' ); ?></option>
						<?php foreach ( $themes as $slug => $theme_data ) : ?>
							<option value="<?php echo esc_attr( $slug ); ?>" <?php selected( $current_value, $slug ); ?>>
								<?php echo esc_html( $theme_data['title'] ?? $slug ); ?> (<?php echo esc_html( $slug ); ?>)
							</option>
						<?php endforeach; ?>
					</select>
				</p>
				<?php
			},
			'page',
			'side',
			'default',
		);
	},
);

add_action(
	'save_post_page',
	static function ( int $post_id ): void {
		if ( ! isset( $_POST['nextora_page_theme_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['nextora_page_theme_nonce'] ), 'nextora_page_theme_nonce_action' ) ) {
			return;
		}

		if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
			return;
		}

		if ( ! current_user_can( 'edit_page', $post_id ) ) {
			return;
		}

		if ( isset( $_POST['nextora_theme'] ) ) {
			$theme = sanitize_title( wp_unslash( $_POST['nextora_theme'] ) );
			if ( '' === $theme ) {
				delete_post_meta( $post_id, '_nextora_theme' );
			} else {
				update_post_meta( $post_id, '_nextora_theme', $theme );
			}
		}
	},
);

add_action(
	'wp_footer',
	static function (): void {
		$payload = nextora_get_switcher_payload();

		if ( empty( $payload['colorPresets'] ) && empty( $payload['fontPresets'] ) ) {
			return;
		}
		?>
		<div class="scheme-switcher" data-nextora-scheme-switcher>
			<button
				class="scheme-switcher__trigger"
				type="button"
				aria-expanded="false"
				aria-haspopup="dialog"
				aria-controls="nextora-scheme-popover"
				aria-label="<?php echo esc_attr_x( 'Open appearance options', 'scheme switcher button', 'nextora' ); ?>"
			>
				<span class="scheme-switcher__trigger-label"><?php echo esc_html_x( 'Appearance', 'scheme switcher trigger label', 'nextora' ); ?></span>
				<svg class="scheme-switcher__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18">
					<path d="M11 17a4 4 0 0 1-8 0V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2Z"/>
					<path d="M16.7 13H19a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7"/>
					<path d="M 7 17h.01"/>
					<path d="m11 8 2.3-2.3a2.4 2.4 0 0 1 3.404.004L18.6 7.6a2.4 2.4 0 0 1 .026 3.434L9.9 19.8"/>
				</svg>
			</button>

			<div class="scheme-switcher__backdrop" data-scheme-backdrop aria-hidden="true"></div>

			<div
				class="scheme-switcher__popover"
				id="nextora-scheme-popover"
				role="dialog"
				aria-modal="false"
				aria-label="<?php echo esc_attr_x( 'Appearance options', 'scheme popover label', 'nextora' ); ?>"
				aria-hidden="true"
			>
				<header class="scheme-switcher__header">
					<span class="scheme-switcher__title">
						<?php echo esc_html_x( 'Appearance', 'scheme popover title', 'nextora' ); ?>
					</span>
					<button class="scheme-switcher__close" type="button" aria-label="<?php echo esc_attr_x( 'Close appearance options', 'scheme close button', 'nextora' ); ?>">
						<svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16">
							<path d="M5 5l10 10M15 5L5 15" />
						</svg>
					</button>
				</header>

				<div class="scheme-switcher__body">
					<section class="scheme-switcher__section" data-scheme-section="themes">
						<h3 class="scheme-switcher__section-title">
							<?php echo esc_html_x( 'Themes', 'scheme themes section', 'nextora' ); ?>
						</h3>
						<div class="scheme-switcher__options" data-scheme-theme-list></div>
					</section>

					<section class="scheme-switcher__section" data-scheme-section="colors">
						<h3 class="scheme-switcher__section-title">
							<?php echo esc_html_x( 'Colors', 'scheme color section', 'nextora' ); ?>
						</h3>
						<div class="scheme-switcher__options" data-scheme-color-list></div>
					</section>

					<section class="scheme-switcher__section" data-scheme-section="fonts">
						<h3 class="scheme-switcher__section-title">
							<?php echo esc_html_x( 'Fonts', 'scheme font section', 'nextora' ); ?>
						</h3>
						<div class="scheme-switcher__options" data-scheme-font-list></div>
					</section>
				</div>

				<div
					role="status"
					data-scheme-font-status
					data-loading-label="<?php esc_attr_e( 'Loading fonts…', 'nextora' ); ?>"
					data-error-label="<?php esc_attr_e( 'The fonts could not load. Please try again.', 'nextora' ); ?>"
				></div>

				<footer class="scheme-switcher__footer">
					<button class="scheme-switcher__copy" type="button" data-scheme-copy-link data-copied-label="<?php echo esc_attr_x( 'Copied!', 'scheme copy feedback', 'nextora' ); ?>">
						<?php echo esc_html_x( 'Copy link', 'scheme copy link', 'nextora' ); ?>
					</button>
					<button class="scheme-switcher__reset" type="button" data-scheme-reset>
						<?php echo esc_html_x( 'Reset', 'scheme reset all', 'nextora' ); ?>
					</button>
				</footer>
			</div>
		</div>
		<?php
	},
);
