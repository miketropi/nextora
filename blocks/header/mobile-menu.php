<?php

/**
 * Separate mobile menu resolution helpers for the nextora/header block.
 *
 * @package Nextora
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( 'nextora_header_block_resolve_mobile_menu_id' ) ) {
	/**
	 * Resolve the configured mobile menu ID when separate mobile navigation is enabled.
	 *
	 * Returns 0 to signal fallback to the desktop navigation when disabled, unset,
	 * missing, or empty.
	 *
	 * @param array<string, mixed>        $atts        Block attributes.
	 * @param (callable(int): mixed)|null $menu_exists Optional menu lookup callback (defaults to `wp_get_nav_menu_object`).
	 * @param (callable(int): mixed)|null $menu_items  Optional menu items callback (defaults to `wp_get_nav_menu_items`).
	 */
	function nextora_header_block_resolve_mobile_menu_id(
		array $atts,
		?callable $menu_exists = null,
		?callable $menu_items = null,
	): int {
		if ( empty( $atts['useMobileMenu'] ) ) {
			return 0;
		}

		$mobile_menu_id = isset( $atts['mobileMenuId'] ) && is_numeric( $atts['mobileMenuId'] )
			? (int) $atts['mobileMenuId']
			: 0;
		if ( $mobile_menu_id <= 0 ) {
			return 0;
		}

		if ( null === $menu_exists && function_exists( 'wp_get_nav_menu_object' ) ) {
			$menu_exists = static fn ( int $id ) => wp_get_nav_menu_object( $id );
		}
		if ( null !== $menu_exists && ! $menu_exists( $mobile_menu_id ) ) {
			return 0;
		}

		if ( null === $menu_items && function_exists( 'wp_get_nav_menu_items' ) ) {
			$menu_items = static fn ( int $id ) => wp_get_nav_menu_items( $id, array( 'update_post_term_cache' => false ) );
		}
		if ( null !== $menu_items ) {
			$items = $menu_items( $mobile_menu_id );
			if ( ! is_array( $items ) || array() === $items ) {
				return 0;
			}
		}

		return $mobile_menu_id;
	}
}
