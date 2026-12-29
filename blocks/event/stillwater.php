<?php
/**
 * Shared Stillwater agenda template for manual and calendar events.
 *
 * @package Nextora
 */

declare( strict_types=1 );

defined( 'ABSPATH' ) || exit;

/**
 * Render events using the Stillwater agenda row layout.
 *
 * @param array<int,array<string,mixed>> $events     Event records from either block.
 * @param array<string,mixed>            $attributes Block settings.
 */
function nextora_event_render_stillwater( array $events, array $attributes ): string {
	$wrapper = array( 'class' => 'nextora-event--stillwater' );
	if ( ! empty( $attributes['enableCardScrollAnimation'] ) ) {
		$wrapper['data-nextora-card-scroll'] = 'default' === ( $attributes['cardScrollAnimationStyle'] ?? '' ) ? 'default' : 'sequential';
	}

	$show_date        = $attributes['showDate'] ?? true;
	$show_image       = $attributes['showImage'] ?? true;
	$show_time        = $attributes['showTime'] ?? true;
	$show_location    = $attributes['showLocation'] ?? true;
	$show_description = ! empty( $attributes['showDescription'] );
	$show_button      = $attributes['showRegisterButton'] ?? true;
	$default_label    = (string) ( $attributes['registerButtonText'] ?? '' );

	ob_start();
	?>
	<div <?php echo get_block_wrapper_attributes( $wrapper ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Core escapes these attributes.?>>
		<?php if ( ! $events ) : ?>
			<p class="nextora-event-stillwater__empty"><?php esc_html_e( 'No upcoming events.', 'nextora' ); ?></p>
		<?php endif; ?>
		<?php foreach ( $events as $event ) : ?>
			<?php
			$image_id = (int) ( $event['imageId'] ?? 0 );
			$image    = $image_id && $show_image ? wp_get_attachment_image( $image_id, 'medium_large' ) : '';
			$img_url  = (string) ( $event['imageUrl'] ?? '' );
			$img_alt  = (string) ( $event['imageAlt'] ?? '' );
			$day      = (string) ( $event['day'] ?? '' );
			$month    = (string) ( $event['month'] ?? '' );
			$weekday  = (string) ( $event['weekday'] ?? '' );
			$category = trim( (string) ( $event['category'] ?? '' ) );
			$title    = (string) ( $event['title'] ?? '' );
			$time     = (string) ( $event['time'] ?? '' );
			$location = (string) ( $event['location'] ?? '' );
			$desc     = (string) ( $event['description'] ?? '' );
			$url      = esc_url( (string) ( $event['linkUrl'] ?? '' ) );
			$target   = (string) ( $event['linkTarget'] ?? '_self' );
			$label    = (string) ( ( $event['registerLabel'] ?? '' ) ?: $default_label ?: __( 'Event details', 'nextora' ) );

			$date_label = trim( implode( ' ', array_filter( array( $weekday, $day, $month ) ) ) );
			$schedule   = implode(
				' · ',
				array_filter(
					array(
						$show_date ? $date_label : '',
						$show_time ? $time : '',
					),
				),
			);
			?>
			<article class="nextora-event-stillwater__row" data-nextora-scroll-card>
				<?php if ( $show_date && '' !== $day ) : ?>
					<p class="nextora-event-stillwater__date" aria-hidden="true">
						<strong><?php echo esc_html( $day ); ?></strong>
						<span><?php echo esc_html( $month ); ?></span>
					</p>
				<?php endif; ?>

				<?php if ( $show_image && ( '' !== $image || '' !== $img_url ) ) : ?>
					<figure class="nextora-event-stillwater__image">
						<?php if ( '' !== $url ) : ?><a class="nextora-event-stillwater__image-link" href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Already escaped above.?>"<?php if ( '_blank' === $target ) : ?> target="_blank" rel="noopener noreferrer"<?php endif; ?> tabindex="-1" aria-hidden="true"><?php endif; ?>
						<?php if ( '' !== $image ) : ?>
							<?php echo $image; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- WordPress renders attachment attributes.?>
						<?php else : ?>
							<img src="<?php echo esc_url( $img_url ); ?>" alt="<?php echo esc_attr( $img_alt ); ?>" loading="lazy" decoding="async">
						<?php endif; ?>
						<?php if ( '' !== $url ) : ?></a><?php endif; ?>
					</figure>
				<?php endif; ?>

				<div class="nextora-event-stillwater__text">
					<?php if ( '' !== $category ) : ?>
						<p class="nextora-event-stillwater__tag"><?php echo esc_html( $category ); ?></p>
					<?php endif; ?>

					<h4 class="nextora-event-stillwater__title">
						<?php if ( '' !== $url ) : ?>
							<a href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Already escaped above.?>"<?php if ( '_blank' === $target ) : ?> target="_blank" rel="noopener noreferrer"<?php endif; ?>><?php echo esc_html( $title ); ?></a>
						<?php else : ?>
							<?php echo esc_html( $title ); ?>
						<?php endif; ?>
					</h4>

					<?php if ( '' !== $schedule ) : ?>
						<p class="nextora-event-stillwater__meta">
							<?php echo nextora_get_lucide_svg( 'clock', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
							<span><?php echo esc_html( $schedule ); ?></span>
						</p>
					<?php endif; ?>

					<?php if ( $show_location && '' !== $location ) : ?>
						<p class="nextora-event-stillwater__meta">
							<?php echo nextora_get_lucide_svg( 'map-pin', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
							<span><?php echo esc_html( $location ); ?></span>
						</p>
					<?php endif; ?>

					<?php if ( $show_description && '' !== $desc ) : ?>
						<p class="nextora-event-stillwater__desc"><?php echo esc_html( $desc ); ?></p>
					<?php endif; ?>
				</div>

				<?php if ( $show_button && '' !== $url ) : ?>
					<a
						class="wp-element-button is-style-outline nextora-event-stillwater__link"
						aria-label="<?php echo esc_attr( sprintf( /* translators: 1: Link label, 2: Event title. */ __( '%1$s: %2$s', 'nextora' ), $label, $title ) ); ?>"
						href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Already escaped above.?>"
						<?php if ( '_blank' === $target ) : ?> target="_blank" rel="noopener noreferrer"<?php endif; ?>
					>
						<span><?php echo esc_html( $label ); ?></span>
						<?php echo nextora_get_lucide_svg( 'arrow-right', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
					</a>
				<?php endif; ?>
			</article>
		<?php endforeach; ?>
	</div>
	<?php
	return (string) ob_get_clean();
}
