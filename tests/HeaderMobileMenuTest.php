<?php

declare( strict_types=1 );

use PHPUnit\Framework\TestCase;

final class HeaderMobileMenuTest extends TestCase {
	public static function setUpBeforeClass(): void {
		require_once dirname( __DIR__ ) . '/blocks/header/mobile-menu.php';
	}

	public function test_block_schema_defines_mobile_menu_attributes_disabled_by_default(): void {
		$schema = json_decode(
			(string) file_get_contents( dirname( __DIR__ ) . '/blocks/header/block.json' ),
			true,
			512,
			JSON_THROW_ON_ERROR,
		);

		self::assertSame(
			array(
				'type'    => 'boolean',
				'default' => false,
			),
			$schema['attributes']['useMobileMenu'],
		);
		self::assertSame(
			array(
				'type'    => 'number',
				'default' => 0,
			),
			$schema['attributes']['mobileMenuId'],
		);
	}

	public function test_returns_zero_when_separate_mobile_menu_is_disabled(): void {
		$resolved = nextora_header_block_resolve_mobile_menu_id(
			array(
				'useMobileMenu' => false,
				'mobileMenuId'  => 42,
			),
			static fn ( int $id ): bool => true,
			static fn ( int $id ): array => array( (object) array( 'ID' => 1 ) ),
		);

		self::assertSame( 0, $resolved );
	}

	public function test_returns_zero_when_enabled_without_selected_menu(): void {
		$resolved = nextora_header_block_resolve_mobile_menu_id(
			array(
				'useMobileMenu' => true,
				'mobileMenuId'  => 0,
			),
			static fn ( int $id ): bool => true,
			static fn ( int $id ): array => array( (object) array( 'ID' => 1 ) ),
		);

		self::assertSame( 0, $resolved );
	}

	public function test_returns_zero_when_selected_menu_does_not_exist(): void {
		$resolved = nextora_header_block_resolve_mobile_menu_id(
			array(
				'useMobileMenu' => true,
				'mobileMenuId'  => 999,
			),
			static fn ( int $id ): bool => false,
			static fn ( int $id ): array => array( (object) array( 'ID' => 1 ) ),
		);

		self::assertSame( 0, $resolved );
	}

	public function test_returns_zero_when_selected_menu_has_no_items(): void {
		$resolved = nextora_header_block_resolve_mobile_menu_id(
			array(
				'useMobileMenu' => true,
				'mobileMenuId'  => 42,
			),
			static fn ( int $id ): bool => true,
			static fn ( int $id ): array => array(),
		);

		self::assertSame( 0, $resolved );
	}

	public function test_returns_menu_id_when_enabled_and_menu_has_items(): void {
		$resolved = nextora_header_block_resolve_mobile_menu_id(
			array(
				'useMobileMenu' => true,
				'mobileMenuId'  => 42,
			),
			static fn ( int $id ): bool => 42 === $id,
			static fn ( int $id ): array => array( (object) array( 'ID' => 101 ) ),
		);

		self::assertSame( 42, $resolved );
	}

	public function test_mobile_drawer_walker_and_styles_use_plus_minus_and_scrollable_submenus(): void {
		$walker = (string) file_get_contents( dirname( __DIR__ ) . '/inc/navigation/class-nextora-header-block-walker.php' );
		$css    = (string) file_get_contents( dirname( __DIR__ ) . '/resources/css/modules/base/nav-menus.css' );
		$render = (string) file_get_contents( dirname( __DIR__ ) . '/blocks/header/render.php' );
		$ts     = (string) file_get_contents( dirname( __DIR__ ) . '/resources/ts/header-nav.ts' );

		self::assertStringContainsString( 'nextora-submenu-toggle__bar--h', $walker );
		self::assertStringContainsString( 'nextora-submenu-toggle__bar--v', $walker );
		self::assertStringContainsString( 'max-height: min(300px, 44dvh);', $css );
		self::assertStringContainsString( 'overflow-y: auto;', $css );
		self::assertStringContainsString( 'max-height:min(300px,44dvh);overflow-y:auto;', $render );
		self::assertStringContainsString( 'nextora-primary-nav-portal__brand', $css );
		self::assertStringContainsString( 'cloneLogoIntoPortal', $ts );
		self::assertStringContainsString( 'normalizePortalMegaToggleIcons', $ts );
		self::assertStringContainsString( '.beplus-vmn-toggle__icon:has(.nextora-submenu-toggle__bar--v)', $css );
		self::assertStringContainsString( '.beplus-vmn-toggle__icon:has(.nextora-submenu-toggle__bar--v)', $render );
	}
}
