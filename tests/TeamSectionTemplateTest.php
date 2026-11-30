<?php

declare( strict_types=1 );

use PHPUnit\Framework\TestCase;

final class TeamSectionTemplateTest extends TestCase {
	public static function setUpBeforeClass(): void {
		$attributes = array( 'members' => array() );
		require dirname( __DIR__ ) . '/blocks/team-section/render.php';
	}

	public function test_jimara_defaults_use_theme_palette(): void {
		$defaults = nextora_team_section_get_template_defaults( 'template-04' );
		self::assertSame( '20/21', $defaults['photoAspectRatio'] );
		self::assertSame( 20, $defaults['cardBorderRadius'] );
		self::assertSame( 'secondary', $defaults['cardBackgroundColor'] );
		self::assertSame( 'contrast', $defaults['nameColor'] );
		self::assertSame( 'contrast', $defaults['roleColor'] );
		self::assertSame( 'contrast', $defaults['socialColor'] );
	}

	public function test_template_specific_options_are_not_stripped_on_save(): void {
		$schema = json_decode( (string) file_get_contents( dirname( __DIR__ ) . '/blocks/team-section/block.json' ), true, 512, JSON_THROW_ON_ERROR );
		self::assertArrayNotHasKey( 'default', $schema['attributes']['photoAspectRatio'] );
		self::assertArrayNotHasKey( 'default', $schema['attributes']['cardBorderRadius'] );
	}

	public function test_existing_template_defaults_remain_available(): void {
		self::assertSame( 16, nextora_team_section_get_template_defaults( 'default' )['cardBorderRadius'] );
		self::assertSame( 3, nextora_team_section_get_template_defaults( 'template-03' )['cardBorderRadius'] );
		self::assertSame( 10, nextora_team_section_get_template_defaults( 'template-nuptse' )['cardBorderRadius'] );
	}
}
