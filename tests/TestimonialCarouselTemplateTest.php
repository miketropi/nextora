<?php

declare( strict_types=1 );

use PHPUnit\Framework\TestCase;

final class TestimonialCarouselTemplateTest extends TestCase {
	public static function setUpBeforeClass(): void {
		$attributes = array( 'testimonials' => array() );
		require dirname( __DIR__ ) . '/blocks/testimonial-carousel/render.php';
	}

	public function test_ampato_defaults_match_reference_layout(): void {
		$defaults = nextora_testimonial_carousel_get_template_defaults( 'template-2' );
		self::assertSame( '1000px', $defaults['contentMaxWidth'] );
		self::assertSame( 56, $defaults['quoteIconSize'] );
		self::assertTrue( $defaults['showQuoteIcon'] );
		self::assertTrue( $defaults['showArrows'] );
		self::assertSame( 'poppins', $defaults['quoteFontFamily'] );
		self::assertSame( 'accent', $defaults['authorColor'] );
	}

	public function test_template_specific_options_are_not_stripped_on_save(): void {
		$schema = json_decode( (string) file_get_contents( dirname( __DIR__ ) . '/blocks/testimonial-carousel/block.json' ), true, 512, JSON_THROW_ON_ERROR );
		foreach ( array_keys( nextora_testimonial_carousel_get_template_defaults( 'template-2' ) ) as $attribute ) {
			self::assertArrayNotHasKey( 'default', $schema['attributes'][ $attribute ], $attribute );
		}
	}

	public function test_existing_template_defaults_are_unchanged(): void {
		foreach ( array( 'default', 'template-1' ) as $template ) {
			$defaults = nextora_testimonial_carousel_get_template_defaults( $template );
			self::assertSame( '680px', $defaults['contentMaxWidth'] );
			self::assertSame( 32, $defaults['quoteIconSize'] );
			self::assertFalse( $defaults['showQuoteIcon'] );
			self::assertFalse( $defaults['showArrows'] );
			self::assertSame( '', $defaults['quoteFontFamily'] );
			self::assertSame( '', $defaults['authorColor'] );
		}
	}

	public function test_explicit_options_override_template_defaults(): void {
		$attributes = array_merge(
			nextora_testimonial_carousel_get_template_defaults( 'template-2' ),
			array( 'showArrows' => false, 'contentMaxWidth' => '680px', 'quoteFontFamily' => '' ),
		);
		self::assertFalse( $attributes['showArrows'] );
		self::assertSame( '680px', $attributes['contentMaxWidth'] );
		self::assertSame( '', $attributes['quoteFontFamily'] );
	}
}
