<?php

/**
 * Front-end and editor assets.
 *
 * @package Nextora
 */

declare( strict_types=1 );

require_once __DIR__ . '/google-fonts.php';

/**
 * Invoke a {@see WP_Script_Modules} print method when present (Woo/plugin templates, older stubs).
 *
 * @param WP_Script_Modules $script_modules Script modules registry.
 * @param string            $method         Method name.
 */
function nextora_call_script_modules_method( WP_Script_Modules $script_modules, string $method ): void {
	$callable = array( $script_modules, $method );
	if ( ! is_callable( $callable ) ) {
		return;
	}

	call_user_func( $callable );
}

/**
 * Core block CSS + block-template skip link on the front end.
 *
 * Runs at priority 1 so `global-styles` is enqueued before theme styles that list it as a dependency.
 */
function nextora_enqueue_core_block_styles(): void {
	wp_enqueue_style( 'wp-block-library' );
	wp_enqueue_style( 'wp-block-library-theme' );
	wp_enqueue_style( 'global-styles' );

	if ( function_exists( 'wp_enqueue_block_template_skip_link' ) ) {
		wp_enqueue_block_template_skip_link();
	}
}
add_action( 'wp_enqueue_scripts', 'nextora_enqueue_core_block_styles', 1 );

/** Let core load block styles per-block where supported (helps with Elementor + block markup). */
add_filter( 'should_load_separate_core_block_assets', '__return_true' );

/** Elementor otherwise may print kit Google fonts in a way that competes with theme/block font loading. */
add_filter( 'elementor/frontend/print_google_fonts', '__return_false' );

/**
 * Enqueue compiled Tailwind / theme styles (front + block editor canvas).
 */
function nextora_enqueue_styles(): void {
	$rel  = '/assets/css/app.css';
	$path = NEXTORA_DIR . $rel;
	if ( ! is_readable( $path ) ) {
		return;
	}

	$deps = array();
	// Load after WP global styles so unlayered theme rules can override block margins.
	if ( wp_style_is( 'global-styles', 'registered' ) ) {
		$deps[] = 'global-styles';
	}
	wp_enqueue_style(
		'nextora-app',
		NEXTORA_URI . $rel,
		$deps,
		(string) filemtime( $path ),
	);
}
add_action( 'wp_enqueue_scripts', 'nextora_enqueue_styles' );
add_action( 'enqueue_block_assets', 'nextora_enqueue_styles' );

add_action(
	'after_setup_theme',
	static function (): void {
		add_editor_style( 'assets/css/app.css' );
	},
);

/**
 * Register shared static vendor scripts (GSAP + ScrollTrigger, Swiper).
 *
 * Runs early on `init` (before block registration and block-theme `do_blocks()`)
 * so both `view.asset.php` handles and manual `wp_enqueue_script()` calls in block
 * `render.php` templates always resolve these shared vendor dependencies.
 */
function nextora_register_vendor_bundles(): void {
	if ( ! wp_script_is( 'nextora-vendor-gsap', 'registered' ) ) {
		$gsap_rel  = '/assets/js/vendor-gsap.js';
		$gsap_path = NEXTORA_DIR . $gsap_rel;
		if ( is_readable( $gsap_path ) ) {
			wp_register_script(
				'nextora-vendor-gsap',
				NEXTORA_URI . $gsap_rel,
				array(),
				(string) filemtime( $gsap_path ),
				array(
					'in_footer' => true,
					'strategy'  => 'defer',
				),
			);
		}
	}

	if ( ! wp_script_is( 'nextora-vendor-swiper', 'registered' ) ) {
		$swiper_rel  = '/assets/js/vendor-swiper.js';
		$swiper_path = NEXTORA_DIR . $swiper_rel;
		if ( is_readable( $swiper_path ) ) {
			wp_register_script(
				'nextora-vendor-swiper',
				NEXTORA_URI . $swiper_rel,
				array(),
				(string) filemtime( $swiper_path ),
				array(
					'in_footer' => true,
					'strategy'  => 'defer',
				),
			);
		}
	}
}
add_action( 'init', 'nextora_register_vendor_bundles', 5 );

/**
 * Read frontend script dependencies from a block's generated `view.asset.php`.
 *
 * @param string $block_dir Absolute path to the block directory.
 *
 * @return list<string>
 */
function nextora_get_block_view_script_deps( string $block_dir ): array {
	$asset_path = rtrim( $block_dir, '/' ) . '/view.asset.php';
	if ( ! is_readable( $asset_path ) ) {
		return array();
	}

	$asset = require $asset_path;
	if ( ! is_array( $asset ) || ! isset( $asset['dependencies'] ) || ! is_array( $asset['dependencies'] ) ) {
		return array();
	}

	$deps = array();
	foreach ( $asset['dependencies'] as $dep ) {
		if ( is_string( $dep ) && '' !== $dep ) {
			$deps[] = $dep;
		}
	}

	return $deps;
}

/**
 * Ensure shared vendor bundles are registered and register the on-demand Tiptap bundle.
 *
 * Runs early on `wp_enqueue_scripts` so theme scripts and localized Tiptap mounts
 * (which depend on the parsed main query) resolve cleanly.
 */
function nextora_register_shared_vendor_scripts(): void {
	nextora_register_vendor_bundles();

	$tiptap_rel  = '/assets/js/comment-tiptap.js';
	$tiptap_path = NEXTORA_DIR . $tiptap_rel;
	if ( is_readable( $tiptap_path ) ) {
		wp_register_script(
			'nextora-comment-tiptap',
			NEXTORA_URI . $tiptap_rel,
			array(),
			(string) filemtime( $tiptap_path ),
			array(
				'in_footer' => true,
				'strategy'  => 'defer',
			),
		);

		wp_localize_script(
			'nextora-comment-tiptap',
			'nextoraComments',
			array(
				'toolbarLabel'      => __( 'Comment formatting', 'nextora' ),
				'toolBold'          => __( 'Bold', 'nextora' ),
				'toolBoldHint'      => __( 'Bold (Ctrl+B)', 'nextora' ),
				'toolItalic'        => __( 'Italic', 'nextora' ),
				'toolItalicHint'    => __( 'Italic (Ctrl+I)', 'nextora' ),
				'toolStrike'        => __( 'Strikethrough', 'nextora' ),
				'toolStrikeHint'    => __( 'Strikethrough', 'nextora' ),
				'toolCode'          => __( 'Inline code', 'nextora' ),
				'toolCodeHint'      => __( 'Inline code', 'nextora' ),
				'toolQuote'         => __( 'Blockquote', 'nextora' ),
				'toolQuoteHint'     => __( 'Blockquote', 'nextora' ),
				'toolLink'          => __( 'Link', 'nextora' ),
				'toolLinkHint'      => __( 'Add or edit link', 'nextora' ),
				'linkPromptTitle'   => __( 'Link URL', 'nextora' ),
				'linkPromptDefault' => 'https://',
			),
		);

		wp_localize_script(
			'nextora-comment-tiptap',
			'nextoraCommentTiptap',
			nextora_get_comment_tiptap_js_config(),
		);
	}
}
add_action( 'wp_enqueue_scripts', 'nextora_register_shared_vendor_scripts', 5 );

/**
 * Determine whether the current view needs the Tiptap rich-text editor bundle.
 */
function nextora_should_enqueue_comment_tiptap(): bool {
	$should = false;

	if ( is_singular() && ( comments_open() || get_comments_number() > 0 ) ) {
		$should = true;
	}

	if ( ! $should ) {
		$config = nextora_get_comment_tiptap_js_config();
		$mounts = isset( $config['mounts'] ) && is_array( $config['mounts'] ) ? $config['mounts'] : array();
		if ( count( $mounts ) > 1 ) {
			$should = true;
		}
	}

	/**
	 * Filter whether to enqueue the standalone Tiptap bundle on the current request.
	 *
	 * @param bool $should Default decision.
	 */
	return (bool) apply_filters( 'nextora_enqueue_comment_tiptap', $should );
}

/**
 * Script handles `nextora-main` depends on (shared GSAP + WooCommerce mini cart needs `wc-cart-fragments` + AJAX handler order).
 *
 * @return list<string>
 */
function nextora_main_script_dependencies(): array {
	$deps = array( 'jquery' );

	if ( wp_script_is( 'nextora-vendor-gsap', 'registered' ) ) {
		$deps[] = 'nextora-vendor-gsap';
	}

	if ( ! class_exists( 'WooCommerce' ) || is_admin() ) {
		return $deps;
	}

	// `wc-cart-fragments.js` is normally only enqueued by the cart *widget*; the header block mini cart still needs it
	// (`wc_cart_fragments_params`, `wc_fragment_refresh`, `wc_fragments_refreshed`).
	if ( wp_script_is( 'wc-cart-fragments', 'registered' ) ) {
		wp_enqueue_script( 'wc-cart-fragments' );
		$deps[] = 'wc-cart-fragments';
	}

	if ( 'yes' === get_option( 'woocommerce_enable_ajax_add_to_cart' ) && wp_script_is( 'wc-add-to-cart', 'registered' ) ) {
		wp_enqueue_script( 'wc-add-to-cart' );
		$deps[] = 'wc-add-to-cart';
	}

	return $deps;
}

/**
 * Enqueue TypeScript build output.
 */
function nextora_enqueue_scripts(): void {
	$rel  = '/assets/js/main.js';
	$path = NEXTORA_DIR . $rel;
	if ( ! is_readable( $path ) ) {
		return;
	}

	wp_enqueue_script(
		'nextora-main',
		NEXTORA_URI . $rel,
		nextora_main_script_dependencies(),
		(string) filemtime( $path ),
		array(
			'in_footer' => true,
			'strategy'  => 'defer',
		),
	);

	wp_localize_script(
		'nextora-main',
		'nextoraNav',
		array(
			'openMenu'     => __( 'Open menu', 'nextora' ),
			'closeMenu'    => __( 'Close menu', 'nextora' ),
			'openSubmenu'  => __( 'Open submenu', 'nextora' ),
			'closeSubmenu' => __( 'Close submenu', 'nextora' ),
		),
	);

	wp_localize_script(
		'nextora-main',
		'nextoraHeaderSticky',
		array(
			'hideAfter' => (int) apply_filters( 'nextora_header_block_sticky_hide_after', 72 ),
		),
	);

	wp_localize_script(
		'nextora-main',
		'nextoraModal',
		array(
			'closeLabel' => __( 'Close dialog', 'nextora' ),
		),
	);

	if ( wp_script_is( 'nextora-comment-tiptap', 'registered' ) && nextora_should_enqueue_comment_tiptap() ) {
		wp_enqueue_script( 'nextora-comment-tiptap' );
	}
}
add_action( 'wp_enqueue_scripts', 'nextora_enqueue_scripts', 20 );

/**
 * Hide scroll-reveal cards before the footer bundle can initialize them.
 */
function nextora_print_card_scroll_bootstrap(): void {
	if ( ! wp_script_is( 'nextora-main', 'enqueued' ) ) {
		return;
	}

	wp_print_inline_script_tag(
		<<<'JS'
(() => {
	if (!('IntersectionObserver' in window) || !Element.prototype.animate ||
		!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

	const classes = document.documentElement.classList;
	const pending = 'nextora-card-scroll-booting';
	const showCards = () => classes.remove(pending);
	classes.add(pending);
	// Leave cards readable if the main bundle fails or takes too long to load.
	window.addEventListener('load', showCards, { once: true });
	window.setTimeout(showCards, 3000);
})();
JS
	);
}
add_action( 'wp_head', 'nextora_print_card_scroll_bootstrap', 2 );

/**
 * Script modules + import map: some plugin templates call `get_header()` / `get_footer()` so interactive
 * blocks may enqueue script modules after `wp_head()`. Move the import map to `wp_footer` so
 * `@wordpress/interactivity` resolves on those views.
 */
add_action(
	'after_setup_theme',
	static function (): void {
		if ( ! wp_is_block_theme() ) {
			return;
		}

		$sm = wp_script_modules();

		remove_action( 'wp_head', array( $sm, 'print_import_map' ) );
		remove_action( 'wp_head', array( $sm, 'print_script_module_preloads' ) );
		remove_action( 'wp_head', array( $sm, 'print_head_enqueued_script_modules' ) );

		add_action( 'wp_footer', static function () use ( $sm ): void {
			nextora_call_script_modules_method( $sm, 'print_import_map' );
		}, 9 );
		add_action( 'wp_footer', static function () use ( $sm ): void {
			nextora_call_script_modules_method( $sm, 'print_script_module_preloads' );
		}, 9 );
		add_action( 'wp_footer', static function () use ( $sm ): void {
			nextora_call_script_modules_method( $sm, 'print_head_enqueued_script_modules' );
		}, 9 );
	},
	20,
);

/**
 * Remove jquery-migrate from the frontend jQuery dependency chain to avoid
 * an extra render-blocking script in <head>. Can be opted out via filter.
 */
add_action(
	'wp_default_scripts',
	static function ( WP_Scripts $scripts ): void {
		if ( is_admin() || ! isset( $scripts->registered['jquery'] ) ) {
			return;
		}

		/**
		 * Filter whether to dequeue jquery-migrate on the frontend.
		 *
		 * @param bool $disable Default true.
		 */
		if ( ! apply_filters( 'nextora_disable_jquery_migrate', true ) ) {
			return;
		}

		$jquery = $scripts->registered['jquery'];
		if ( ! empty( $jquery->deps ) && is_array( $jquery->deps ) ) {
			$jquery->deps = array_values( array_diff( $jquery->deps, array( 'jquery-migrate' ) ) );
		}
	},
);

/**
 * Resolve intrinsic width and height for a local image URL or attachment ID
 * (including SVGs via viewBox/width/height attributes).
 *
 * @return array{0: int, 1: int}|null
 */
function nextora_resolve_local_image_dimensions( string $url = '', int $attachment_id = 0 ): ?array {
	static $cache = array();

	$cache_key = $attachment_id . '|' . $url;
	if ( array_key_exists( $cache_key, $cache ) ) {
		return $cache[ $cache_key ];
	}

	$file_path = '';

	if ( $attachment_id > 0 ) {
		$meta = wp_get_attachment_metadata( $attachment_id );
		if ( is_array( $meta ) && ! empty( $meta['width'] ) && ! empty( $meta['height'] ) ) {
			$result              = array( (int) $meta['width'], (int) $meta['height'] );
			$cache[ $cache_key ] = $result;
			return $result;
		}
		$attached = get_attached_file( $attachment_id );
		if ( is_string( $attached ) && '' !== $attached ) {
			$file_path = $attached;
		}
	}

	if ( '' === $file_path && '' !== $url ) {
		$clean_url = (string) strtok( $url, '?#' );
		$uploads   = wp_upload_dir();
		$base_url  = isset( $uploads['baseurl'] ) && is_string( $uploads['baseurl'] ) ? $uploads['baseurl'] : '';
		$base_dir  = isset( $uploads['basedir'] ) && is_string( $uploads['basedir'] ) ? $uploads['basedir'] : '';

		if ( '' !== $base_url && '' !== $base_dir && str_starts_with( $clean_url, $base_url ) ) {
			$file_path = $base_dir . substr( $clean_url, strlen( $base_url ) );
		} elseif ( defined( 'WP_CONTENT_URL' ) && defined( 'WP_CONTENT_DIR' ) && str_starts_with( $clean_url, WP_CONTENT_URL ) ) {
			$file_path = WP_CONTENT_DIR . substr( $clean_url, strlen( WP_CONTENT_URL ) );
		} else {
			$normalized = str_starts_with( $clean_url, '//' ) ? 'https:' . $clean_url : $clean_url;
			$url_host   = strtolower( (string) wp_parse_url( $normalized, PHP_URL_HOST ) );
			$site_host  = strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ) );
			$url_path   = (string) wp_parse_url( $normalized, PHP_URL_PATH );

			if ( '' !== $url_path && ( '' === $url_host || $url_host === $site_host ) ) {
				$uploads_path = (string) wp_parse_url( $base_url, PHP_URL_PATH );
				if ( '' !== $uploads_path && '' !== $base_dir && str_starts_with( $url_path, $uploads_path ) ) {
					$file_path = $base_dir . substr( $url_path, strlen( $uploads_path ) );
				} elseif ( defined( 'WP_CONTENT_URL' ) && defined( 'WP_CONTENT_DIR' ) ) {
					$content_path = (string) wp_parse_url( WP_CONTENT_URL, PHP_URL_PATH );
					if ( '' !== $content_path && str_starts_with( $url_path, $content_path ) ) {
						$file_path = WP_CONTENT_DIR . substr( $url_path, strlen( $content_path ) );
					}
				}
			}
		}
	}

	if ( '' === $file_path || ! is_readable( $file_path ) || ! is_file( $file_path ) ) {
		$cache[ $cache_key ] = null;
		return null;
	}

	$ext = strtolower( pathinfo( $file_path, PATHINFO_EXTENSION ) );
	if ( 'svg' === $ext ) {
		$head = file_get_contents( $file_path, false, null, 0, 2048 );
		if ( is_string( $head ) && preg_match( '/<svg\b[^>]*>/i', $head, $svg_m ) ) {
			$tag = $svg_m[0];
			$w   = 0.0;
			$h   = 0.0;
			if ( preg_match( '/\bviewBox\s*=\s*["\']\s*[0-9.eE+-]+[\s,]+[0-9.eE+-]+[\s,]+([0-9.eE+-]+)[\s,]+([0-9.eE+-]+)\s*["\']/i', $tag, $vb ) ) {
				$w = (float) $vb[1];
				$h = (float) $vb[2];
			}
			if ( ( $w <= 0 || $h <= 0 ) && preg_match( '/\bwidth\s*=\s*["\']\s*([0-9.]+)(?:px)?\s*["\']/i', $tag, $wm ) && preg_match( '/\bheight\s*=\s*["\']\s*([0-9.]+)(?:px)?\s*["\']/i', $tag, $hm ) ) {
				$w = (float) $wm[1];
				$h = (float) $hm[1];
			}
			if ( $w > 0 && $h > 0 ) {
				$result              = array( (int) round( $w ), (int) round( $h ) );
				$cache[ $cache_key ] = $result;
				return $result;
			}
		}
		$cache[ $cache_key ] = null;
		return null;
	}

	$size = @getimagesize( $file_path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
	if ( is_array( $size ) && ! empty( $size[0] ) && ! empty( $size[1] ) ) {
		$result              = array( (int) $size[0], (int) $size[1] );
		$cache[ $cache_key ] = $result;
		return $result;
	}

	$cache[ $cache_key ] = null;
	return null;
}

/**
 * Add missing intrinsic width/height attributes (and optional lazy loading) to
 * <img> tags in an HTML fragment when local dimensions can be resolved.
 */
function nextora_enrich_img_tags_html( string $html, bool $force_lazy = false ): string {
	if ( '' === $html || ! str_contains( $html, '<img' ) ) {
		return $html;
	}

	$updated = preg_replace_callback(
		'/<img\b[^>]*>/i',
		static function ( array $matches ) use ( $force_lazy ): string {
			$tag = $matches[0];

			if ( $force_lazy && ! preg_match( '/\bfetchpriority\s*=\s*["\']high["\']/i', $tag ) ) {
				if ( preg_match( '/\bloading\s*=\s*["\'][^"\']*["\']/i', $tag ) ) {
					$tag = (string) preg_replace( '/\bloading\s*=\s*["\'][^"\']*["\']/i', 'loading="lazy"', $tag, 1 );
				} else {
					$tag = (string) preg_replace( '/\s*\/?>$/', ' loading="lazy"$0', $tag, 1 );
				}
				if ( ! preg_match( '/\bdecoding\s*=/i', $tag ) ) {
					$tag = (string) preg_replace( '/\s*\/?>$/', ' decoding="async"$0', $tag, 1 );
				}
			}

			$has_w = (bool) preg_match( '/\bwidth\s*=/i', $tag );
			$has_h = (bool) preg_match( '/\bheight\s*=/i', $tag );
			if ( $has_w && $has_h ) {
				return $tag;
			}

			if ( ! preg_match( '/\bsrc\s*=\s*["\']([^"\']+)["\']/i', $tag, $src_m ) ) {
				return $tag;
			}

			$dims = nextora_resolve_local_image_dimensions( html_entity_decode( $src_m[1], ENT_QUOTES, 'UTF-8' ) );
			if ( null === $dims ) {
				return $tag;
			}

			$insert = '';
			if ( ! $has_w ) {
				$insert .= ' width="' . $dims[0] . '"';
			}
			if ( ! $has_h ) {
				$insert .= ' height="' . $dims[1] . '"';
			}

			return (string) preg_replace( '/\s*\/?>$/', $insert . '$0', $tag, 1 );
		},
		$html,
	);

	return is_string( $updated ) ? $updated : $html;
}

/**
 * Ensure SVG site logos rendered via core custom-logo also carry width and height.
 */
add_filter(
	'get_custom_logo_image_attributes',
	static function ( array $attrs, int $custom_logo_id ): array {
		if ( ! empty( $attrs['width'] ) && ! empty( $attrs['height'] ) ) {
			return $attrs;
		}

		$src  = isset( $attrs['src'] ) && is_string( $attrs['src'] ) ? $attrs['src'] : '';
		$dims = nextora_resolve_local_image_dimensions( $src, $custom_logo_id );
		if ( null !== $dims ) {
			$attrs['width']  = (string) $dims[0];
			$attrs['height'] = (string) $dims[1];
		}

		return $attrs;
	},
	10,
	2,
);

/**
 * Fill missing intrinsic width/height on local images in core/cover and slider blocks.
 */
add_filter(
	'render_block',
	static function ( string $block_content, array $block ): string {
		if ( '' === $block_content || ! str_contains( $block_content, '<img' ) ) {
			return $block_content;
		}

		$block_name = isset( $block['blockName'] ) && is_string( $block['blockName'] ) ? $block['blockName'] : '';
		if (
			'core/cover' !== $block_name
			&& ! str_starts_with( $block_name, 'beplus-slider/' )
			&& ! str_starts_with( $block_name, 'beplus/slider' )
		) {
			return $block_content;
		}

		return nextora_enrich_img_tags_html( $block_content, false );
	},
	20,
	2,
);
