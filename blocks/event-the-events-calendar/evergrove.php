<?php

/**
 * Template 10 — Evergrove event list.
 *
 * @package Nextora
 */

declare( strict_types=1 );

/**
 * Format the calendar dates separately from the times so both controls work
 * independently, including for multi-day and all-day events.
 *
 * @param array<string, mixed> $event Normalized event.
 *
 * @return array{date: string, time: string}
 */
function nextora_event_tec_evergrove_schedule( array $event ): array {
	$id = (int) $event['id'];
	if ( ! function_exists( 'tribe_get_start_date' ) || ! function_exists( 'tribe_get_end_date' ) ) {
		return array(
			'date' => trim( implode( ' ', array_filter( array( $event['weekday'], $event['day'], $event['month'], $event['year'] ) ) ) ),
			'time' => (string) $event['time'],
		);
	}

	$start_day = (string) tribe_get_start_date( $id, false, 'Y-m-d' );
	$end_day   = (string) tribe_get_end_date( $id, false, 'Y-m-d' );
	$date      = (string) tribe_get_start_date( $id, false, 'D j M Y' );
	if ( '' !== $start_day && '' !== $end_day && $start_day !== $end_day ) {
		$start_format = match ( true ) {
			substr( $start_day, 0, 7 ) === substr( $end_day, 0, 7 ) => 'D j',
			substr( $start_day, 0, 4 ) === substr( $end_day, 0, 4 ) => 'D j M',
			default => 'D j M Y',
		};
		$date = tribe_get_start_date( $id, false, $start_format ) . ' – ' . tribe_get_end_date( $id, false, 'D j M Y' );
	}

	if ( 'yes' === get_post_meta( $id, '_EventAllDay', true ) ) {
		return array( 'date' => $date, 'time' => __( 'All day', 'nextora' ) );
	}

	$time_format = (string) get_option( 'time_format', 'g:i a' );
	$start_time  = (string) tribe_get_start_date( $id, true, $time_format );
	$end_time    = (string) tribe_get_end_date( $id, true, $time_format );
	$time        = '' !== $start_time && '' !== $end_time && $start_time !== $end_time
		? $start_time . ' – ' . $end_time
		: $start_time;

	return array( 'date' => $date, 'time' => $time );
}

/**
 * Render the same list for the front end and the editor's server preview.
 *
 * @param list<array<string, mixed>> $events     Normalized events.
 * @param array<string, mixed>       $attributes Block settings.
 */
function nextora_event_tec_render_evergrove( array $events, array $attributes ): void {
	$value = static function ( string $key, string $fallback ) use ( $attributes ): string {
		$raw = trim( (string) ( $attributes[ $key ] ?? '' ) );
		return '' === $raw ? $fallback : $raw;
	};
	$show  = static fn( string $key ): bool => (bool) ( $attributes[ $key ] ?? true );
	$props = static function ( string $class, array $styles ): string {
		$classes = $class;
		$inline  = '';
		foreach ( $styles as $style ) {
			$classes .= ' ' . $style['class'];
			$inline  .= $style['style'];
		}
		$inline = safecss_filter_attr( $inline );
		return 'class="' . esc_attr( trim( $classes ) ) . '"' . ( '' === $inline ? '' : ' style="' . esc_attr( $inline ) . '"' );
	};

	$card = $props( 'nextora-event-evergrove__card', array(
		nextora_event_tec_get_color_props( $value( 'cardBackgroundColor', 'surface' ), 'background' ),
		nextora_event_tec_get_color_props( $value( 'cardBorderColor', '' ), 'border' ),
	) );
	$badge = $props( 'nextora-event-evergrove__badge', array(
		nextora_event_tec_get_color_props( $value( 'dateBackgroundColor', 'contrast' ), 'background' ),
	) );
	$day = $props( 'nextora-event-evergrove__day has-xx-large-font-size', array(
		nextora_event_tec_get_color_props( $value( 'dateDayColor', 'primary' ) ),
	) );
	$month = $props( 'nextora-event-evergrove__month has-small-font-size', array(
		nextora_event_tec_get_color_props( $value( 'dateAccentColor', 'base' ) ),
	) );
	$title = $props( 'nextora-event-evergrove__title wp-block-heading', array(
		nextora_event_tec_get_color_props( $value( 'titleColor', '' ) ),
		nextora_event_tec_get_font_size_props( $value( 'titleFontSize', 'medium' ) ),
	) );
	$details = nextora_event_tec_get_color_props( $value( 'metaColor', '' ) );
	$meta    = $props( 'nextora-event-evergrove__meta', array( $details, nextora_event_tec_get_font_size_props( $value( 'metaFontSize', 'small' ) ) ) );
	$desc    = $props( 'nextora-event-evergrove__meta', array( $details, nextora_event_tec_get_font_size_props( $value( 'descriptionFontSize', 'small' ) ) ) );

	// Preset classes are important in global styles. Let the scoped hover styles
	// switch these button colors using the same tokens rather than global classes.
	$button_colors = '';
	foreach ( array( 'register' => '', 'registerHover' => 'hover-' ) as $prefix => $state ) {
		foreach ( array( 'BackgroundColor' => 'bg', 'TextColor' => 'text', 'BorderColor' => 'border' ) as $setting => $suffix ) {
			$raw = $value( $prefix . $setting, '' );
			if ( '' !== $raw ) {
				$button_colors .= '--nextora-evergrove-button-' . $state . $suffix . ':' . nextora_event_tec_resolve_color( $raw ) . ';';
			}
		}
	}
	$action = $props( 'nextora-event-evergrove__action wp-element-button has-base-font-size', array(
		array( 'class' => '', 'style' => $button_colors ),
	) );
	$wrapper = array( 'class' => 'nextora-event-evergrove' );
	$raw_border_width = $attributes['evergroveButtonBorderWidth'] ?? 2;
	$border_width = is_numeric( $raw_border_width ) && is_finite( (float) $raw_border_width ) ? max( 0, min( 6, (float) $raw_border_width ) ) : 2;
	$wrapper['style'] = '--nextora-evergrove-button-border-width:' . $border_width . 'px;';
	$title_hover_color = $value( 'evergroveTitleHoverColor', '' );
	if ( '' !== $title_hover_color ) {
		$wrapper['style'] .= '--nextora-event-evergrove-title-hover-color:' . nextora_event_tec_resolve_color( $title_hover_color ) . ';';
	}
	if ( $show( 'enableScrollAnimation' ) && ! is_admin() && ! ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
		$wrapper['data-nextora-scroll-reveal'] = '1';
	}
	?>
	<div <?php echo get_block_wrapper_attributes( $wrapper ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
		<?php if ( array() === $events ) : ?>
			<p><?php esc_html_e( 'No events found.', 'nextora' ); ?></p>
		<?php endif; ?>
		<?php foreach ( $events as $event ) :
			$name       = (string) $event['title'];
			$url        = esc_url( (string) $event['linkUrl'] );
			$image      = $show( 'showImage' ) ? nextora_event_tec_render_image_html( (int) $event['imageId'], (string) $event['imageUrl'], (string) $event['imageAlt'], $name, nextora_event_tec_placeholder_image_url() ) : '';
			$title_html = '' !== $url
				? sprintf( '<a href="%1$s">%2$s</a>', $url, esc_html( $name ) )
				: esc_html( $name );
			$label      = trim( (string) $event['registerLabel'] ) ?: __( 'Register', 'nextora' );
			$month_year = trim( $event['month'] . ' ' . $event['year'] );
			$schedule   = nextora_event_tec_evergrove_schedule( $event );
			$when       = implode( ' · ', array_filter( array( $show( 'showDate' ) ? $schedule['date'] : '', $show( 'showTime' ) ? $schedule['time'] : '' ) ) );
			$venue      = function_exists( 'tribe_get_venue' ) ? trim( wp_strip_all_tags( (string) tribe_get_venue( (int) $event['id'] ) ) ) : '';
			$location   = $show( 'showLocation' ) ? ( '' !== $venue ? $venue : trim( (string) $event['location'] ) ) : '';
			$excerpt    = $show( 'showDescription' ) ? trim( wp_strip_all_tags( (string) $event['description'] ) ) : '';
			$where      = implode( ' · ', array_filter( array( $location, $excerpt ) ) );
			?>
			<article <?php echo $card; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
				<?php if ( $show( 'showDate' ) && '' !== (string) $event['day'] ) : ?>
					<div <?php echo $badge; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?> aria-hidden="true">
						<strong <?php echo $day; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>><?php echo esc_html( (string) $event['day'] ); ?></strong>
						<span <?php echo $month; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>><?php echo esc_html( $month_year ); ?></span>
					</div>
				<?php endif; ?>
				<?php if ( $show( 'showImage' ) ) : ?>
					<div class="nextora-event-evergrove__media">
						<?php if ( '' !== $url ) : ?><a class="nextora-event-evergrove__media-link" href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.?>" tabindex="-1" aria-hidden="true"><?php endif; ?>
						<?php echo $image; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
						<?php if ( '' !== $url ) : ?></a><?php endif; ?>
					</div>
				<?php endif; ?>
				<div class="nextora-event-evergrove__details">
					<?php if ( '' !== (string) $event['category'] ) : ?>
						<p class="nextora-event-evergrove__category has-contrast-color has-small-font-size"><?php echo esc_html( (string) $event['category'] ); ?></p>
					<?php endif; ?>
					<h3 <?php echo $title; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>><?php echo $title_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?></h3>
					<?php if ( '' !== $when ) : ?>
						<p <?php echo $meta; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>><?php echo esc_html( $when ); ?></p>
					<?php endif; ?>
					<?php if ( '' !== $where ) : ?>
						<p <?php echo '' !== $excerpt ? $desc : $meta; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>><?php echo esc_html( $where ); ?></p>
					<?php endif; ?>
				</div>
				<?php if ( $show( 'showRegisterButton' ) && '' !== $url ) : ?>
					<a <?php echo $action; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?> href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped above.?>" aria-label="<?php echo esc_attr( sprintf( /* translators: 1: button text, 2: event title. */ __( '%1$s: %2$s', 'nextora' ), $label, $name ) ); ?>"><?php echo esc_html( $label ); ?></a>
				<?php endif; ?>
			</article>
		<?php endforeach; ?>
	</div>
	<?php
}
