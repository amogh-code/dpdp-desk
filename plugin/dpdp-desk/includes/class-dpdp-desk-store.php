<?php
/**
 * Database tables for consent records and rights requests.
 *
 * @package DPDP_Desk
 */

defined( 'ABSPATH' ) || exit;

// phpcs:disable WordPress.DB.DirectDatabaseQuery -- Custom tables have no higher-level API.
class DPDP_Desk_Store {

	const DB_VERSION = '1';

	public static function consents() {
		global $wpdb;
		return $wpdb->prefix . 'dpdp_consents';
	}

	public static function requests() {
		global $wpdb;
		return $wpdb->prefix . 'dpdp_requests';
	}

	public static function install() {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$charset = $wpdb->get_charset_collate();
		dbDelta(
			'CREATE TABLE ' . self::consents() . " (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			visitor varchar(36) NOT NULL,
			action varchar(20) NOT NULL,
			choices text NOT NULL,
			notice_version varchar(12) NOT NULL,
			lang varchar(5) NOT NULL,
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			KEY visitor (visitor),
			KEY created_at (created_at)
			) $charset;"
		);
		dbDelta(
			'CREATE TABLE ' . self::requests() . " (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			ref varchar(16) NOT NULL,
			type varchar(20) NOT NULL,
			name varchar(190) NOT NULL,
			email varchar(190) NOT NULL,
			details text NOT NULL,
			status varchar(20) NOT NULL,
			token_hash varchar(64) NOT NULL,
			note text NOT NULL,
			created_at datetime NOT NULL,
			due_at datetime NOT NULL,
			closed_at datetime NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY ref (ref),
			KEY status (status),
			KEY email (email)
			) $charset;"
		);
		update_option( 'dpdp_desk_db', self::DB_VERSION );
	}

	public static function maybe_upgrade() {
		if ( get_option( 'dpdp_desk_db' ) !== self::DB_VERSION ) {
			self::install();
		}
	}

	public static function add_consent( $visitor, $action, $choices, $version, $lang ) {
		global $wpdb;
		return (bool) $wpdb->insert(
			self::consents(),
			array(
				'visitor'        => $visitor,
				'action'         => $action,
				'choices'        => wp_json_encode( $choices ),
				'notice_version' => $version,
				'lang'           => $lang,
				'created_at'     => current_time( 'mysql', true ),
			)
		);
	}

	public static function list_consents( $limit, $offset = 0 ) {
		global $wpdb;
		return $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM %i ORDER BY id DESC LIMIT %d OFFSET %d', self::consents(), $limit, $offset ) );
	}

	public static function count_consents() {
		global $wpdb;
		return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', self::consents() ) );
	}

	public static function add_request( $type, $name, $email, $details ) {
		global $wpdb;
		$token = wp_generate_password( 32, false );
		$ref   = 'DP-' . strtoupper( wp_generate_password( 8, false ) );
		$now   = time();
		$ok    = $wpdb->insert(
			self::requests(),
			array(
				'ref'        => $ref,
				'type'       => $type,
				'name'       => $name,
				'email'      => $email,
				'details'    => $details,
				'status'     => 'unverified',
				'token_hash' => hash( 'sha256', $token ),
				'note'       => '',
				'created_at' => gmdate( 'Y-m-d H:i:s', $now ),
				'due_at'     => gmdate( 'Y-m-d H:i:s', $now + DAY_IN_SECONDS * DPDP_Desk_Settings::get()['response_days'] ),
			)
		);
		return $ok ? array( 'ref' => $ref, 'token' => $token ) : false;
	}

	public static function find_by_ref( $ref ) {
		global $wpdb;
		return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM %i WHERE ref = %s', self::requests(), $ref ) );
	}

	public static function get_request( $id ) {
		global $wpdb;
		return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM %i WHERE id = %d', self::requests(), $id ) );
	}

	/** Marks the email address as confirmed. Returns the request, or null if the link is wrong. */
	public static function verify( $ref, $token ) {
		global $wpdb;
		$row = self::find_by_ref( $ref );
		if ( ! $row || ! hash_equals( $row->token_hash, hash( 'sha256', $token ) ) ) {
			return null;
		}
		if ( 'unverified' === $row->status ) {
			$wpdb->update( self::requests(), array( 'status' => 'open' ), array( 'id' => $row->id ) );
			$row->status       = 'open';
			$row->just_opened  = true;
		}
		return $row;
	}

	public static function update_request( $id, $status, $note ) {
		global $wpdb;
		$done = in_array( $status, array( 'completed', 'refused' ), true );
		$row  = self::get_request( $id );
		$wpdb->update(
			self::requests(),
			array(
				'status'    => $status,
				'note'      => $note,
				'closed_at' => $done ? ( $row && $row->closed_at ? $row->closed_at : current_time( 'mysql', true ) ) : null,
			),
			array( 'id' => $id )
		);
	}

	public static function list_requests( $limit, $offset = 0 ) {
		global $wpdb;
		return $wpdb->get_results(
			$wpdb->prepare(
				"SELECT * FROM %i ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 0 WHEN 'unverified' THEN 1 ELSE 2 END, due_at ASC LIMIT %d OFFSET %d",
				self::requests(),
				$limit,
				$offset
			)
		);
	}

	public static function counts() {
		global $wpdb;
		$t = self::requests();
		return array(
			'all'     => (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i', $t ) ),
			'open'    => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM %i WHERE status IN ('open','in_progress')", $t ) ),
			'overdue' => (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM %i WHERE status IN ('open','in_progress') AND due_at < %s", $t, current_time( 'mysql', true ) ) ),
		);
	}

	public static function requests_by_email( $email ) {
		global $wpdb;
		return $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM %i WHERE email = %s', self::requests(), $email ) );
	}
}
