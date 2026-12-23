<?php
/**
 * Settings: what the site collects, why, and how people reach the business.
 *
 * @package DPDP_Desk
 */

defined( 'ABSPATH' ) || exit;

class DPDP_Desk_Settings {

	const OPTION = 'dpdp_desk_settings';

	/** The Rules allow at most ninety days to answer a request. */
	const MAX_RESPONSE_DAYS = 90;

	public static function languages() {
		return array(
			'en'  => 'English',
			'as'  => 'অসমীয়া',
			'bn'  => 'বাংলা',
			'brx' => 'बड़ो',
			'doi' => 'डोगरी',
			'gu'  => 'ગુજરાતી',
			'hi'  => 'हिन्दी',
			'kn'  => 'ಕನ್ನಡ',
			'ks'  => 'کٲشُر',
			'kok' => 'कोंकणी',
			'mai' => 'मैथिली',
			'ml'  => 'മലയാളം',
			'mni' => 'ꯃꯤꯇꯩꯂꯣꯟ',
			'mr'  => 'मराठी',
			'ne'  => 'नेपाली',
			'or'  => 'ଓଡ଼ିଆ',
			'pa'  => 'ਪੰਜਾਬੀ',
			'sa'  => 'संस्कृतम्',
			'sat' => 'ᱥᱟᱱᱛᱟᱲᱤ',
			'sd'  => 'سنڌي',
			'ta'  => 'தமிழ்',
			'te'  => 'తెలుగు',
			'ur'  => 'اردو',
		);
	}

	public static function rtl_languages() {
		return array( 'ks', 'sd', 'ur' );
	}

	public static function defaults() {
		return array(
			'enabled'        => 0,
			'business'       => get_bloginfo( 'name' ),
			'contact_name'   => '',
			'contact_email'  => get_option( 'admin_email' ),
			'response_days'  => 30,
			'board_url'      => '',
			'notice_page'    => 0,
			'banner_text'    => __( 'We ask for your permission before using your personal data for the purposes below. You can say no, and you can change your mind at any time.', 'dpdp-desk' ),
			'purposes'       => array(
				array(
					'key'     => 'analytics',
					'label'   => __( 'Analytics', 'dpdp-desk' ),
					'data'    => __( 'Pages viewed, device type and approximate location', 'dpdp-desk' ),
					'purpose' => __( 'To understand how the site is used', 'dpdp-desk' ),
					'service' => __( 'Improving the site', 'dpdp-desk' ),
					'scripts' => '',
				),
				array(
					'key'     => 'marketing',
					'label'   => __( 'Marketing', 'dpdp-desk' ),
					'data'    => __( 'Browsing activity on this site', 'dpdp-desk' ),
					'purpose' => __( 'To show you relevant advertising', 'dpdp-desk' ),
					'service' => __( 'Offers and advertising', 'dpdp-desk' ),
					'scripts' => '',
				),
			),
			'translations'   => array(),
		);
	}

	public static function get() {
		$saved = get_option( self::OPTION, array() );
		return array_merge( self::defaults(), is_array( $saved ) ? $saved : array() );
	}

	/**
	 * Everything a visitor agrees to. Any change here changes the version,
	 * so earlier consent stops counting and visitors are asked again.
	 */
	public static function notice_version( $settings = null ) {
		$s = $settings ? $settings : self::get();
		$purposes = array();
		foreach ( $s['purposes'] as $p ) {
			unset( $p['scripts'] );
			$purposes[] = $p;
		}
		return substr( hash( 'sha256', wp_json_encode( array( $s['business'], $s['banner_text'], $purposes, $s['translations'] ) ) ), 0, 12 );
	}

	public static function purpose_keys() {
		return wp_list_pluck( self::get()['purposes'], 'key' );
	}

	public static function sanitize( $in ) {
		$in  = is_array( $in ) ? $in : array();
		$out = array(
			'enabled'       => empty( $in['enabled'] ) ? 0 : 1,
			'business'      => sanitize_text_field( $in['business'] ?? '' ),
			'contact_name'  => sanitize_text_field( $in['contact_name'] ?? '' ),
			'contact_email' => sanitize_email( $in['contact_email'] ?? '' ),
			'response_days' => max( 1, min( self::MAX_RESPONSE_DAYS, absint( $in['response_days'] ?? 30 ) ) ),
			'board_url'     => esc_url_raw( $in['board_url'] ?? '', array( 'https', 'http' ) ),
			'notice_page'   => absint( $in['notice_page'] ?? 0 ),
			'banner_text'   => sanitize_textarea_field( $in['banner_text'] ?? '' ),
			'purposes'      => array(),
			'translations'  => array(),
		);

		$used = array();
		foreach ( (array) ( $in['purposes'] ?? array() ) as $row ) {
			$label = sanitize_text_field( $row['label'] ?? '' );
			if ( '' === $label ) {
				continue;
			}
			// The key is kept once set, so renaming a label does not orphan the log.
			$key = sanitize_key( $row['key'] ?? '' );
			if ( '' === $key ) {
				$key = sanitize_key( sanitize_title( $label ) );
			}
			if ( '' === $key || ! preg_match( '/[a-z]/', $key ) ) {
				$key = 'purpose-' . substr( md5( $label ), 0, 6 );
			}
			$base = $key;
			$n    = 2;
			while ( isset( $used[ $key ] ) ) {
				$key = $base . '-' . $n++;
			}
			$used[ $key ]      = true;
			$out['purposes'][] = array(
				'key'     => $key,
				'label'   => $label,
				'data'    => sanitize_text_field( $row['data'] ?? '' ),
				'purpose' => sanitize_text_field( $row['purpose'] ?? '' ),
				'service' => sanitize_text_field( $row['service'] ?? '' ),
				'scripts' => implode( ', ', array_filter( array_map( 'trim', explode( ',', sanitize_text_field( $row['scripts'] ?? '' ) ) ) ) ),
			);
		}

		$known = self::languages();
		foreach ( (array) ( $in['translations'] ?? array() ) as $lang => $row ) {
			if ( 'en' === $lang || ! isset( $known[ $lang ] ) || ! is_array( $row ) ) {
				continue;
			}
			$clean = array(
				'banner' => sanitize_textarea_field( $row['banner'] ?? '' ),
				'notice' => sanitize_textarea_field( $row['notice'] ?? '' ),
				'accept' => sanitize_text_field( $row['accept'] ?? '' ),
				'reject' => sanitize_text_field( $row['reject'] ?? '' ),
				'choose' => sanitize_text_field( $row['choose'] ?? '' ),
				'save'   => sanitize_text_field( $row['save'] ?? '' ),
			);
			if ( implode( '', $clean ) !== '' ) {
				$out['translations'][ $lang ] = $clean;
			}
		}
		return $out;
	}

	/** A language is offered only when all of its text has been supplied. */
	public static function ready_translations() {
		return array_filter(
			self::get()['translations'],
			function ( $t ) {
				return ! in_array( '', $t, true );
			}
		);
	}
}
