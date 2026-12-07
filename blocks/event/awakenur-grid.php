<?php
/**
 * Gracewell event grid shared by the manual and queried Event blocks.
 *
 * @package Nextora
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Render event cards from the block's normalized event records.
 *
 * @param array<int, array<string, mixed>> $events          Normalized events.
 * @param array<string, mixed>             $attributes      Block attributes.
 * @param callable                         $get_color_props Block color helper.
 * @param callable                         $render_image    Block thumbnail renderer.
 * @param callable                         $render_icon     Block detail icon renderer.
 * @param callable                         $render_arrow    Block action icon renderer.
 * @param string                           $placeholder_url Fallback image URL.
 */
function nextora_event_render_awakenur_grid(
	array $events,
	array $attributes,
	callable $get_color_props,
	callable $render_image,
	callable $render_icon,
	callable $render_arrow,
	string $placeholder_url,
): void {
	$props = static function ( string $class, array $colors ) use ( $attributes, $get_color_props ): string {
		$styles = '';
		foreach ( $colors as $key => $type ) {
			$color   = $get_color_props( (string) ( $attributes[ $key ] ?? '' ), $type );
			$class  .= ' ' . $color['class'];
			$styles .= $color['style'];
		}
		return 'class="' . esc_attr( trim( $class ) ) . '"' . ( '' === $styles ? '' : ' style="' . esc_attr( $styles ) . '"' );
	};

	$card_props  = $props( 'nextora-event-awakenur__card', array( 'cardBackgroundColor' => 'background' ) );
	$date_props  = $props( 'nextora-event-awakenur__date', array( 'dateBackgroundColor' => 'background', 'dateDayColor' => 'color' ) );
	$title_props = $props( 'nextora-event-awakenur__title', array( 'titleColor' => 'color' ) );
	$meta_props  = $props( 'nextora-event-awakenur__meta', array( 'metaColor' => 'color' ) );
	$action_props = $props( 'nextora-event-awakenur__action wp-element-button', array( 'registerBackgroundColor' => 'background', 'registerTextColor' => 'color' ) );
	$default_label = trim( (string) ( $attributes['registerButtonText'] ?? '' ) );
	$default_label = '' !== $default_label ? $default_label : __( 'Register', 'nextora' );
	$show_image    = $attributes['showImage'] ?? true;
	$wrapper       = array( 'class' => 'nextora-event--template8' );
	if ( ! empty( $events ) && ! empty( $attributes['enableCardScrollAnimation'] ) ) {
		$wrapper['data-nextora-card-scroll'] = 'default' === ( $attributes['cardScrollAnimationStyle'] ?? '' ) ? 'default' : 'sequential';
	}
	?>
	<div <?php echo get_block_wrapper_attributes( $wrapper ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
		<?php if ( empty( $events ) ) : ?>
			<p><?php esc_html_e( 'No events found.', 'nextora' ); ?></p>
		<?php else : ?>
			<div class="nextora-event-awakenur__grid">
				<?php foreach ( $events as $event ) :
					$title = trim( (string) ( $event['title'] ?? '' ) );
					$url   = esc_url( (string) ( $event['linkUrl'] ?? '' ) );
					$date  = trim( (string) ( $event['day'] ?? '' ) . ' ' . (string) ( $event['month'] ?? '' ) );
					$time  = trim( (string) ( $event['time'] ?? '' ) );
					$place = trim( (string) ( $event['location'] ?? '' ) );
					$label = trim( (string) ( $event['registerLabel'] ?? '' ) );
					$target = '_blank' === ( $event['linkTarget'] ?? '' ) ? ' target="_blank" rel="noopener noreferrer"' : '';
					?>
					<article <?php echo $card_props; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
						<?php if ( $show_image ) : ?>
							<div class="nextora-event-awakenur__media">
								<?php
								echo $render_image( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
									(int) ( $event['imageId'] ?? 0 ),
									(string) ( $event['imageUrl'] ?? '' ),
									(string) ( $event['imageAlt'] ?? '' ),
									$title,
									$placeholder_url,
								);
								?>
							</div>
						<?php endif; ?>
						<div class="nextora-event-awakenur__body">
							<?php if ( ( $attributes['showDate'] ?? true ) && '' !== $date ) : ?>
								<div <?php echo $date_props; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
									<strong><?php echo esc_html( (string) ( $event['day'] ?? '' ) ); ?></strong>
									<span><?php echo esc_html( (string) ( $event['month'] ?? '' ) ); ?></span>
								</div>
							<?php endif; ?>
							<div class="nextora-event-awakenur__info">
								<?php if ( '' !== $title ) : ?>
									<h3 <?php echo $title_props; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
										<?php if ( '' !== $url ) : ?>
											<a href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>"<?php echo $target; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>><?php echo esc_html( $title ); ?></a>
										<?php else : ?>
											<?php echo esc_html( $title ); ?>
										<?php endif; ?>
									</h3>
								<?php endif; ?>
								<?php if ( ( $attributes['showTime'] ?? true ) && '' !== $time ) : ?>
									<p <?php echo $meta_props; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
										<?php echo $render_icon( 'clock' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
										<span><?php printf( esc_html__( 'Start time: %s', 'nextora' ), esc_html( $time ) ); ?></span>
									</p>
								<?php endif; ?>
								<?php if ( ( $attributes['showLocation'] ?? true ) && '' !== $place ) : ?>
									<p <?php echo $meta_props; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
										<?php echo $render_icon( 'map-pin' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
										<span><?php echo esc_html( $place ); ?></span>
									</p>
								<?php endif; ?>
							</div>
						</div>
						<?php if ( ( $attributes['showRegisterButton'] ?? true ) && '' !== $url ) : ?>
							<a <?php echo $action_props; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?> href="<?php echo $url; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>"<?php echo $target; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
								<span><?php echo esc_html( '' !== $label ? $label : $default_label ); ?></span>
								<?php echo $render_arrow(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
							</a>
						<?php endif; ?>
					</article>
				<?php endforeach; ?>
			</div>
		<?php endif; ?>
	</div>
	<?php
}
