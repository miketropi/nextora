<?php
/**
 * Shared Cedarbrook card template for manual and calendar events.
 *
 * @package Nextora
 */

declare( strict_types=1 );

defined( 'ABSPATH' ) || exit;

/**
 * @param array<int,array<string,mixed>> $events     Event records from either block.
 * @param array<string,mixed>            $attributes Block settings.
 */
function nextora_event_render_cedarbrook( array $events, array $attributes ): string {
	$wrapper = array( 'class' => 'nextora-event--cedarbrook' );
	if ( ! empty( $attributes['enableCardScrollAnimation'] ) ) {
		$wrapper['data-nextora-card-scroll'] = 'default' === ( $attributes['cardScrollAnimationStyle'] ?? '' ) ? 'default' : 'sequential';
	}
	ob_start();
	?>
	<div <?php echo get_block_wrapper_attributes( $wrapper ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Core escapes these attributes.?>>
		<?php if ( ! $events ) : ?>
			<p><?php esc_html_e( 'No upcoming events.', 'nextora' ); ?></p>
		<?php endif; ?>
		<?php foreach ( $events as $event ) : ?>
			<?php
			$image_id = (int) $event['imageId'];
			$image = $image_id && ( $attributes['showImage'] ?? true ) ? wp_get_attachment_image( $image_id, 'medium_large' ) : '';
			$url = esc_url( (string) $event['linkUrl'] );
			$target_attrs = '_blank' === $event['linkTarget'] ? ' target="_blank" rel="noopener noreferrer"' : '';
			$label = (string) ( $event['registerLabel'] ?: ( $attributes['registerButtonText'] ?? '' ) ?: __( 'View Event', 'nextora' ) );
			?>
			<article class="nextora-event-cedarbrook__card" data-nextora-scroll-card>
				<?php if ( ( $attributes['showImage'] ?? true ) && ( $image || $event['imageUrl'] ) ) : ?>
					<div class="nextora-event-cedarbrook__image">
						<?php if ( '' !== $url ) : ?><a class="nextora-event-cedarbrook__image-link" href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Already escaped above.?>"<?php echo $target_attrs; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Static target attributes.?> tabindex="-1" aria-hidden="true"><?php endif; ?>
						<?php if ( $image ) : ?>
							<?php
							$image_tag = new WP_HTML_Tag_Processor( $image );
							$image_tag->next_tag( array( 'tag_name' => 'IMG' ) );
							$srcset = $image_tag->get_attribute( 'srcset' );
							?>
							<picture>
								<?php if ( is_string( $srcset ) && '' !== $srcset ) : ?>
									<?php // Desktop cover uses a wider source than the visible image column.?>
									<source media="(min-width: 1024px)" srcset="<?php echo esc_attr( $srcset ); ?>" sizes="32rem">
								<?php endif; ?>
								<?php echo $image; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- WordPress renders attachment attributes.?>
							</picture>
						<?php else : ?>
							<img src="<?php echo esc_url( (string) $event['imageUrl'] ); ?>" alt="<?php echo esc_attr( (string) $event['imageAlt'] ); ?>" loading="lazy" decoding="async">
						<?php endif; ?>
						<?php if ( '' !== $url ) : ?></a><?php endif; ?>
					</div>
				<?php endif; ?>
				<div class="nextora-event-cedarbrook__body">
					<?php if ( ( $attributes['showDate'] ?? true ) && $event['day'] ) : ?>
						<p class="nextora-event-cedarbrook__date has-small-font-size" aria-hidden="true"><strong class="has-medium-font-size"><?php echo esc_html( (string) $event['day'] ); ?></strong><span><?php echo esc_html( (string) $event['month'] ); ?></span></p>
					<?php endif; ?>
					<h3 class="has-medium-font-size">
						<?php if ( '' !== $url ) : ?>
							<a href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Already escaped above.?>"<?php echo $target_attrs; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Static target attributes.?>><?php echo esc_html( (string) $event['title'] ); ?></a>
						<?php else : ?>
							<?php echo esc_html( (string) $event['title'] ); ?>
						<?php endif; ?>
					</h3>
					<?php
					$card_date = trim( (string) $event['weekday'] . ' ' . (string) $event['day'] . ' ' . (string) $event['month'] );
					$schedule  = implode( ', ', array_filter( array(
						( $attributes['showDate'] ?? true ) ? $card_date : '',
						( $attributes['showTime'] ?? true ) ? (string) $event['time'] : '',
					) ) );
					if ( '' !== $schedule ) :
						?>
						<p class="has-small-font-size"><?php echo esc_html( $schedule ); ?></p>
					<?php endif; ?>
					<?php if ( ( $attributes['showLocation'] ?? true ) && $event['location'] ) : ?>
						<p class="has-small-font-size"><?php echo esc_html( (string) $event['location'] ); ?></p>
					<?php endif; ?>
					<?php if ( ! empty( $attributes['showDescription'] ) && $event['description'] ) : ?>
						<p class="has-small-font-size"><?php echo esc_html( (string) $event['description'] ); ?></p>
					<?php endif; ?>
					<?php if ( ( $attributes['showRegisterButton'] ?? true ) && '' !== $url ) : ?>
						<a class="wp-element-button is-style-outline nextora-event-cedarbrook__link" aria-label="<?php echo esc_attr( sprintf( /* translators: 1: Link label, 2: Event title. */ __( '%1$s: %2$s', 'nextora' ), $label, (string) $event['title'] ) ); ?>" href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Already escaped above.?>"<?php if ( '_blank' === $event['linkTarget'] ) : ?> target="_blank" rel="noopener noreferrer"<?php endif; ?>>
							<?php echo esc_html( $label ); ?>
							<?php echo nextora_get_lucide_svg( 'arrow-right', 18 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
						</a>
					<?php endif; ?>
				</div>
			</article>
		<?php endforeach; ?>
	</div>
	<?php
	return (string) ob_get_clean();
}
