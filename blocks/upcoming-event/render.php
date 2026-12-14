<?php
/**
 * Upcoming Event block.
 *
 * @package Nextora
 *
 * @var array<string, mixed> $attributes Block attributes.
 */

declare( strict_types=1 );

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once dirname( __DIR__ ) . '/advanced-icon/lucide.php';

$heading   = trim( (string) ( $attributes['heading'] ?? '' ) );
$location  = trim( (string) ( $attributes['location'] ?? '' ) );
$start_at  = trim( (string) ( $attributes['startAt'] ?? '' ) );
$time_zone = trim( (string) ( $attributes['timeZone'] ?? '' ) );
$events_url   = esc_url_raw( trim( (string) ( $attributes['eventsUrl'] ?? '' ) ) );
$events_label = trim( (string) ( $attributes['eventsLabel'] ?? '' ) );
$start        = null;
$cedarbrook   = 'cedarbrook' === ( $attributes['template'] ?? '' );
$weekly       = ! empty( $attributes['repeatWeekly'] );

if ( preg_match( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/D', $start_at ) ) {
	try {
		$zone = '' === $time_zone ? wp_timezone() : new DateTimeZone( $time_zone );
		$date = DateTimeImmutable::createFromFormat( '!Y-m-d\TH:i', $start_at, $zone );
		// Reject dates normalized by PHP, including times skipped at a DST transition.
		if ( false !== $date && $date->format( 'Y-m-d\TH:i' ) === $start_at ) {
			$start = $date;
			if ( $weekly && $date->getTimestamp() <= time() ) {
				$today = new DateTimeImmutable( 'now', $zone );
				$days = (int) $date->setTime( 0, 0 )->diff( $today->setTime( 0, 0 ) )->format( '%a' );
				$weeks = intdiv( $days, 7 );
				do {
					$day = $date->setTime( 12, 0 )->modify( '+' . $weeks++ . ' weeks' );
					$start = $day->setTime( (int) $date->format( 'G' ), (int) $date->format( 'i' ) );
				} while ( $start->getTimestamp() <= time() || $start->format( 'H:i' ) !== $date->format( 'H:i' ) );
			}
		}
	} catch ( Exception $exception ) {
		// An invalid time zone leaves the schedule unset.
	}
}

if ( '' === $heading && '' === $location && null === $start ) {
	return;
}
?>

<div <?php echo get_block_wrapper_attributes( $cedarbrook ? array( 'class' => 'nextora-upcoming-event--cedarbrook' ) : array() ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>>
	<div class="nextora-upcoming-event__layout">
		<div class="nextora-upcoming-event__intro">
			<?php if ( null !== $start ) : ?>
				<time class="nextora-upcoming-event__date" datetime="<?php echo esc_attr( $start->format( 'Y-m-d' ) ); ?>" aria-label="<?php echo esc_attr( (string) wp_date( get_option( 'date_format', 'F j, Y' ), $start->getTimestamp(), $start->getTimezone() ) ); ?>">
					<span class="nextora-upcoming-event__date-day"><?php echo esc_html( $start->format( 'j' ) ); ?></span>
					<span class="nextora-upcoming-event__date-month"><?php echo esc_html( (string) wp_date( 'M', $start->getTimestamp(), $start->getTimezone() ) ); ?></span>
				</time>
			<?php endif; ?>
			<div class="nextora-upcoming-event__details">
				<p class="nextora-upcoming-event__label"><?php echo $cedarbrook ? esc_html__( 'Upcoming service', 'nextora' ) : esc_html__( 'Upcoming Event', 'nextora' ); ?></p>
				<?php if ( '' !== $heading ) : ?>
					<?php if ( $cedarbrook ) : ?>
					<h4 class="nextora-upcoming-event__heading"><?php echo esc_html( $heading ); ?></h4>
				<?php else : ?>
					<h2 class="nextora-upcoming-event__heading"><?php echo esc_html( $heading ); ?></h2>
				<?php endif; ?>
				<?php endif; ?>
				<?php if ( null !== $start && $cedarbrook ) : ?>
					<p class="nextora-upcoming-event__meta">
						<time datetime="<?php echo esc_attr( $start->format( DATE_ATOM ) ); ?>"><?php echo esc_html( (string) wp_date( 'D j M, g:i A', $start->getTimestamp(), $start->getTimezone() ) ); ?></time>
						<?php if ( '' !== $location ) : ?>
							<span> · <?php echo esc_html( $location ); ?></span>
						<?php endif; ?>
					</p>
				<?php elseif ( null !== $start ) : ?>
					<p class="nextora-upcoming-event__meta">
						<?php echo nextora_get_lucide_svg( 'alarm-clock', 18 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
						<time datetime="<?php echo esc_attr( $start->format( DATE_ATOM ) ); ?>">
							<?php
							$time_format = get_option( 'time_format', 'g:i a' );
							if ( '' !== $time_zone ) {
								$time_format .= ' T';
							}
							printf(
								/* translators: %s: Localized event start time. */
								esc_html__( 'Start Time: %s', 'nextora' ),
								esc_html( (string) wp_date( $time_format, $start->getTimestamp(), $start->getTimezone() ) ),
							);
							?>
						</time>
					</p>
				<?php endif; ?>
				<?php if ( '' !== $location && ( ! $cedarbrook || null === $start ) ) : ?>
					<p class="nextora-upcoming-event__meta">
						<?php echo nextora_get_lucide_svg( 'map-pin', 18 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
						<span><?php echo esc_html( $location ); ?></span>
					</p>
				<?php endif; ?>
			</div>
		</div>
		<?php if ( null !== $start ) : ?>
			<?php
			$remaining = max( 0, $start->getTimestamp() - time() );
			$units     = array(
				'days'    => array( __( 'Days', 'nextora' ), intdiv( $remaining, DAY_IN_SECONDS ) ),
				'hours'   => array( __( 'Hours', 'nextora' ), intdiv( $remaining % DAY_IN_SECONDS, HOUR_IN_SECONDS ) ),
				'minutes' => array( __( 'Mins', 'nextora' ), intdiv( $remaining % HOUR_IN_SECONDS, MINUTE_IN_SECONDS ) ),
				'seconds' => array( __( 'Secs', 'nextora' ), $remaining % MINUTE_IN_SECONDS ),
			);
			?>
			<div class="nextora-upcoming-event__countdown" data-nextora-event-start="<?php echo esc_attr( (string) $start->getTimestamp() ); ?>" <?php if ( $weekly ) : ?>data-event-weekly-zone="<?php echo esc_attr( $start->getTimezone()->getName() ); ?>"<?php endif; ?> role="timer" aria-label="<?php esc_attr_e( 'Time until the event starts', 'nextora' ); ?>">
				<?php foreach ( $units as $unit => list( $label, $number ) ) : ?>
					<div class="nextora-upcoming-event__unit">
						<?php if ( 'days' !== $unit ) : ?>
							<span class="nextora-upcoming-event__separator" aria-hidden="true">:</span>
						<?php endif; ?>
						<span class="nextora-upcoming-event__number" data-event-unit="<?php echo esc_attr( $unit ); ?>"><?php echo esc_html( sprintf( '%02d', $number ) ); ?></span>
						<span><?php echo esc_html( $label ); ?></span>
					</div>
				<?php endforeach; ?>
			</div>
		<?php endif; ?>
		<?php if ( '' !== $events_url ) : ?>
			<a class="wp-element-button nextora-upcoming-event__link<?php echo $cedarbrook ? ' is-style-outline' : ''; ?>" href="<?php echo esc_url( $events_url ); ?>">
				<?php echo esc_html( '' !== $events_label ? $events_label : __( 'All Events', 'nextora' ) ); ?>
				<?php echo nextora_get_lucide_svg( 'arrow-right', 24 ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped?>
			</a>
		<?php endif; ?>
	</div>
</div>
