<?php
/**
 * Public endpoints. They take no nonce because pages may be served from a cache;
 * they only ever add records, and are rate limited.
 *
 * @package DPDP_Desk
 */

defined( 'ABSPATH' ) || exit;

class DPDP_Desk_Rest {

	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	public static function request_types() {
		return array(
			'access'     => __( 'See the data you hold about me', 'dpdp-desk' ),
			'correction' => __( 'Correct or update my data', 'dpdp-desk' ),
			'erasure'    => __( 'Erase my data', 'dpdp-desk' ),
			'nomination' => __( 'Name someone to act for me', 'dpdp-desk' ),
			'grievance'  => __( 'Raise a complaint', 'dpdp-desk' ),
		);
	}

	public static function routes() {
		register_rest_route(
			'dpdp-desk/v1',
			'/consent',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'consent' ),
				'permission_callback' => '__return_true',
			)
		);
		register_rest_route(
			'dpdp-desk/v1',
			'/request',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'request' ),
				'permission_callback' => '__return_true',
			)
		);
	}

	/** Counts calls per address for an hour. The address is hashed and never written to our tables. */
	private static function limited( $bucket, $max ) {
		$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$key = 'dpdp_rl_' . $bucket . '_' . substr( wp_hash( $ip ), 0, 20 );
		$n   = (int) get_transient( $key );
		if ( $n >= $max ) {
			return true;
		}
		set_transient( $key, $n + 1, HOUR_IN_SECONDS );
		return false;
	}

	private static function text( $value ) {
		return is_scalar( $value ) ? (string) $value : '';
	}

	public static function consent( WP_REST_Request $r ) {
		if ( self::limited( 'consent', (int) apply_filters( 'dpdp_desk_consent_limit', 120 ) ) ) {
			return new WP_Error( 'dpdp_limited', __( 'Too many attempts. Please try again later.', 'dpdp-desk' ), array( 'status' => 429 ) );
		}
		$visitor = self::text( $r['visitor'] );
		if ( ! wp_is_uuid( $visitor, 4 ) ) {
			return new WP_Error( 'dpdp_visitor', 'Invalid visitor id.', array( 'status' => 400 ) );
		}
		// A page cached before the notice changed must not record consent to the new notice.
		$version = DPDP_Desk_Settings::notice_version();
		if ( self::text( $r['version'] ) !== $version ) {
			return new WP_Error( 'dpdp_stale', __( 'The privacy notice has changed. Please reload the page.', 'dpdp-desk' ), array( 'status' => 409 ) );
		}
		$given   = is_array( $r['choices'] ) ? $r['choices'] : array();
		$choices = array();
		foreach ( DPDP_Desk_Settings::purpose_keys() as $key ) {
			$choices[ $key ] = isset( $given[ $key ] ) && true === $given[ $key ];
		}
		$yes    = count( array_filter( $choices ) );
		$action = 0 === $yes ? 'rejected' : ( count( $choices ) === $yes ? 'accepted' : 'partial' );
		$lang   = self::text( $r['lang'] );
		$lang   = 'en' === $lang || isset( DPDP_Desk_Settings::ready_translations()[ $lang ] ) ? $lang : 'en';
		if ( ! DPDP_Desk_Store::add_consent( $visitor, $action, $choices, $version, $lang ) ) {
			return new WP_Error( 'dpdp_store', __( 'Your choice could not be saved. Please try again.', 'dpdp-desk' ), array( 'status' => 500 ) );
		}
		return array( 'saved' => true, 'choices' => $choices );
	}

	public static function request( WP_REST_Request $r ) {
		if ( '' !== self::text( $r['website'] ) ) { // Honeypot: people never see this field.
			return array( 'message' => __( 'Thank you.', 'dpdp-desk' ) );
		}
		$type    = self::text( $r['type'] );
		$name    = mb_substr( sanitize_text_field( self::text( $r['name'] ) ), 0, 190 );
		$email   = sanitize_email( self::text( $r['email'] ) );
		$details = mb_substr( sanitize_textarea_field( self::text( $r['details'] ) ), 0, 5000 );
		if ( ! isset( self::request_types()[ $type ] ) || '' === $name || ! is_email( $email ) || strlen( $email ) > 190 ) {
			return new WP_Error( 'dpdp_invalid', __( 'Please choose a request and enter your name and a valid email address.', 'dpdp-desk' ), array( 'status' => 400 ) );
		}
		if ( self::limited( 'request', 5 ) ) {
			return new WP_Error( 'dpdp_limited', __( 'Too many attempts. Please try again later.', 'dpdp-desk' ), array( 'status' => 429 ) );
		}
		$made = DPDP_Desk_Store::add_request( $type, $name, $email, $details );
		if ( ! $made ) {
			return new WP_Error( 'dpdp_store', __( 'Your request could not be saved. Please email us instead.', 'dpdp-desk' ), array( 'status' => 500 ) );
		}
		$s    = DPDP_Desk_Settings::get();
		$link = add_query_arg(
			array( 'dpdp_ref' => $made['ref'], 'dpdp_token' => $made['token'] ),
			home_url( '/' )
		);
		$sent = wp_mail(
			$email,
			/* translators: %s: request reference. */
			sprintf( __( 'Confirm your data request %s', 'dpdp-desk' ), $made['ref'] ),
			sprintf(
				/* translators: 1: business name, 2: request type, 3: link, 4: reference. */
				__( "Someone used this email address to ask %1\$s: %2\$s.\n\nIf it was you, open this link and press Confirm:\n%3\$s\n\nYour reference is %4\$s. If it was not you, ignore this email.", 'dpdp-desk' ),
				$s['business'],
				self::request_types()[ $type ],
				$link,
				$made['ref']
			)
		);
		if ( ! $sent ) {
			/* translators: 1: reference, 2: contact email. */
			return array( 'message' => sprintf( __( 'Your request %1$s was saved, but the confirmation email could not be sent. Please write to %2$s and quote the reference.', 'dpdp-desk' ), $made['ref'], $s['contact_email'] ), 'ref' => $made['ref'] );
		}
		/* translators: %s: request reference. */
		return array( 'message' => sprintf( __( 'Check your email and confirm the request. Your reference is %s.', 'dpdp-desk' ), $made['ref'] ), 'ref' => $made['ref'] );
	}
}
