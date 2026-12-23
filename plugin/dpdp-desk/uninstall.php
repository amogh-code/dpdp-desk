<?php
/**
 * Removes settings. The consent log and requests are legal records, so they stay
 * unless DPDP_DESK_DELETE_RECORDS is set to true in wp-config.php.
 *
 * @package DPDP_Desk
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'dpdp_desk_settings' );
delete_option( 'dpdp_desk_db' );

if ( defined( 'DPDP_DESK_DELETE_RECORDS' ) && DPDP_DESK_DELETE_RECORDS ) {
	global $wpdb;
	$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}dpdp_consents, {$wpdb->prefix}dpdp_requests" ); // phpcs:ignore WordPress.DB
}
