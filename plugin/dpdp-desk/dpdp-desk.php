<?php
/**
 * Plugin Name:       DPDP Desk
 * Description:       Consent banner, itemised privacy notice, consent log and data-rights request desk for India's Digital Personal Data Protection Act.
 * Version:           0.1.0
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Author:            Amogh Sai Krishnan
 * Author URI:        https://amogh-code.github.io/
 * License:           GPL-2.0-or-later
 * Text Domain:       dpdp-desk
 *
 * @package DPDP_Desk
 */

defined( 'ABSPATH' ) || exit;

define( 'DPDP_DESK_VERSION', '0.1.0' );
define( 'DPDP_DESK_FILE', __FILE__ );
define( 'DPDP_DESK_DIR', plugin_dir_path( __FILE__ ) );
define( 'DPDP_DESK_URL', plugin_dir_url( __FILE__ ) );

require_once DPDP_DESK_DIR . 'includes/class-dpdp-desk-settings.php';
require_once DPDP_DESK_DIR . 'includes/class-dpdp-desk-store.php';
require_once DPDP_DESK_DIR . 'includes/class-dpdp-desk-front.php';
require_once DPDP_DESK_DIR . 'includes/class-dpdp-desk-rest.php';
require_once DPDP_DESK_DIR . 'includes/class-dpdp-desk-admin.php';

register_activation_hook( __FILE__, array( 'DPDP_Desk_Store', 'install' ) );

add_action(
	'plugins_loaded',
	function () {
		DPDP_Desk_Store::maybe_upgrade();
		DPDP_Desk_Front::init();
		DPDP_Desk_Rest::init();
		if ( is_admin() ) {
			DPDP_Desk_Admin::init();
		}
	}
);
