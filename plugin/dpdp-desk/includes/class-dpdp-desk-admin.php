<?php
/**
 * Admin screens.
 *
 * @package DPDP_Desk
 */

defined( 'ABSPATH' ) || exit;

class DPDP_Desk_Admin {

	const CAP = 'manage_options';

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_post_dpdp_desk_save', array( __CLASS__, 'save' ) );
		add_action( 'admin_post_dpdp_desk_request', array( __CLASS__, 'save_request' ) );
		add_action( 'admin_post_dpdp_desk_export', array( __CLASS__, 'export' ) );
		add_filter( 'wp_privacy_personal_data_exporters', array( __CLASS__, 'exporter' ) );
		add_filter( 'wp_privacy_personal_data_erasers', array( __CLASS__, 'eraser' ) );
	}

	public static function menu() {
		$open  = DPDP_Desk_Store::counts()['open'];
		$badge = $open ? ' <span class="awaiting-mod">' . (int) $open . '</span>' : '';
		add_menu_page( 'DPDP Desk', 'DPDP Desk' . $badge, self::CAP, 'dpdp-desk', array( __CLASS__, 'overview' ), 'dashicons-privacy', 80 );
		add_submenu_page( 'dpdp-desk', __( 'Overview', 'dpdp-desk' ), __( 'Overview', 'dpdp-desk' ), self::CAP, 'dpdp-desk', array( __CLASS__, 'overview' ) );
		add_submenu_page( 'dpdp-desk', __( 'Requests', 'dpdp-desk' ), __( 'Requests', 'dpdp-desk' ), self::CAP, 'dpdp-desk-requests', array( __CLASS__, 'requests' ) );
		add_submenu_page( 'dpdp-desk', __( 'Consent log', 'dpdp-desk' ), __( 'Consent log', 'dpdp-desk' ), self::CAP, 'dpdp-desk-log', array( __CLASS__, 'log' ) );
		add_submenu_page( 'dpdp-desk', __( 'Settings', 'dpdp-desk' ), __( 'Settings', 'dpdp-desk' ), self::CAP, 'dpdp-desk-settings', array( __CLASS__, 'settings' ) );
	}

	private static function guard( $nonce ) {
		if ( ! current_user_can( self::CAP ) ) {
			wp_die( esc_html__( 'You cannot do this.', 'dpdp-desk' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( $nonce );
	}

	private static function statuses() {
		return array(
			'unverified'  => __( 'Email not confirmed', 'dpdp-desk' ),
			'open'        => __( 'Open', 'dpdp-desk' ),
			'in_progress' => __( 'In progress', 'dpdp-desk' ),
			'completed'   => __( 'Completed', 'dpdp-desk' ),
			'refused'     => __( 'Refused', 'dpdp-desk' ),
		);
	}

	private static function date( $gmt ) {
		return $gmt ? get_date_from_gmt( $gmt, 'j M Y, H:i' ) : '';
	}

	public static function overview() {
		$s      = DPDP_Desk_Settings::get();
		$c      = DPDP_Desk_Store::counts();
		$page   = $s['notice_page'] ? get_post( $s['notice_page'] ) : null;
		$text   = $page && 'publish' === $page->post_status ? $page->post_content : '';
		$checks = array(
			array( (bool) $s['enabled'], __( 'The consent banner is on', 'dpdp-desk' ) ),
			array( has_shortcode( $text, 'dpdp_notice' ), __( 'A published page shows the notice: [dpdp_notice]', 'dpdp-desk' ) ),
			array( has_shortcode( $text, 'dpdp_request_form' ), __( 'The same page has the request form: [dpdp_request_form]', 'dpdp-desk' ) ),
			array( '' !== $s['contact_name'] && is_email( $s['contact_email'] ), __( 'A named contact and email are set', 'dpdp-desk' ) ),
			array( $s['purposes'] && ! in_array( '', array_merge( wp_list_pluck( $s['purposes'], 'data' ), wp_list_pluck( $s['purposes'], 'purpose' ), wp_list_pluck( $s['purposes'], 'service' ) ), true ), __( 'Every purpose says what data is used, why, and what it makes possible', 'dpdp-desk' ) ),
			array( (bool) array_filter( wp_list_pluck( $s['purposes'], 'scripts' ) ), __( 'At least one script waits for consent', 'dpdp-desk' ) ),
			array( (bool) DPDP_Desk_Settings::ready_translations(), __( 'The notice is available in at least one more Indian language', 'dpdp-desk' ) ),
			array( '' !== $s['board_url'], __( 'The notice links to the Data Protection Board', 'dpdp-desk' ) ),
		);
		?>
		<div class="wrap"><h1>DPDP Desk</h1>
			<p>
			<?php
			/* translators: 1: open requests, 2: overdue requests, 3: consent records. */
			echo esc_html( sprintf( __( 'Open requests: %1$d. Overdue: %2$d. Consent records: %3$d.', 'dpdp-desk' ), $c['open'], $c['overdue'], DPDP_Desk_Store::count_consents() ) );
			?>
			</p>
			<h2><?php esc_html_e( 'Set-up checklist', 'dpdp-desk' ); ?></h2>
			<ul>
			<?php foreach ( $checks as $k ) : ?>
				<li><span class="dashicons <?php echo $k[0] ? 'dashicons-yes-alt' : 'dashicons-marker'; ?>" aria-hidden="true"></span> <?php echo esc_html( ( $k[0] ? __( 'Done:', 'dpdp-desk' ) : __( 'To do:', 'dpdp-desk' ) ) . ' ' . $k[1] ); ?></li>
			<?php endforeach; ?>
			</ul>
			<p><?php esc_html_e( 'This checklist covers what the plugin can see. It is not legal advice and does not certify compliance. Security safeguards, breach reporting, children\'s data and your contracts with processors need separate work.', 'dpdp-desk' ); ?></p>
			<p><?php esc_html_e( 'Built by Amogh Sai Krishnan.', 'dpdp-desk' ); ?> <a href="https://amogh-code.github.io/"><?php esc_html_e( 'All my cool projects', 'dpdp-desk' ); ?></a></p>
		</div>
		<?php
	}

	private static function pager( $page, $total, $per ) {
		$links = paginate_links(
			array(
				'base'    => add_query_arg( 'paged', '%#%', admin_url( 'admin.php?page=' . $page ) ),
				'format'  => '',
				'current' => self::paged(),
				'total'   => max( 1, (int) ceil( $total / $per ) ),
			)
		);
		if ( $links ) {
			echo '<div class="tablenav"><div class="tablenav-pages">' . wp_kses_post( $links ) . '</div></div>';
		}
	}

	private static function paged() {
		return max( 1, absint( $_GET['paged'] ?? 1 ) ); // phpcs:ignore WordPress.Security.NonceVerification
	}

	public static function requests() {
		$types = DPDP_Desk_Rest::request_types();
		$names = self::statuses();
		$id    = absint( $_GET['id'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification
		echo '<div class="wrap"><h1>' . esc_html__( 'Data requests', 'dpdp-desk' ) . '</h1>';
		$row = $id ? DPDP_Desk_Store::get_request( $id ) : null;
		if ( $row ) {
			?>
			<h2><?php echo esc_html( $row->ref . ': ' . ( $types[ $row->type ] ?? $row->type ) ); ?></h2>
			<p><?php echo esc_html( $row->name ); ?>, <a href="<?php echo esc_url( 'mailto:' . $row->email ); ?>"><?php echo esc_html( $row->email ); ?></a></p>
			<p>
			<?php
			/* translators: 1: received date, 2: due date. */
			echo esc_html( sprintf( __( 'Received %1$s. Answer by %2$s.', 'dpdp-desk' ), self::date( $row->created_at ), self::date( $row->due_at ) ) );
			?>
			</p>
			<?php if ( 'unverified' === $row->status ) : ?>
				<p><strong><?php esc_html_e( 'This email address is not confirmed. Do not share or change any data until you know who is asking.', 'dpdp-desk' ); ?></strong></p>
			<?php endif; ?>
			<p style="white-space:pre-wrap"><?php echo esc_html( $row->details ); ?></p>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="dpdp_desk_request"><input type="hidden" name="id" value="<?php echo (int) $row->id; ?>">
				<?php wp_nonce_field( 'dpdp_desk_request' ); ?>
				<p><label><?php esc_html_e( 'Status', 'dpdp-desk' ); ?><br><select name="status">
				<?php foreach ( $names as $k => $label ) : ?>
					<option value="<?php echo esc_attr( $k ); ?>" <?php selected( $row->status, $k ); ?>><?php echo esc_html( $label ); ?></option>
				<?php endforeach; ?>
				</select></label></p>
				<p><label><?php esc_html_e( 'Internal note: what you did and why', 'dpdp-desk' ); ?><br><textarea name="note" rows="5" class="large-text"><?php echo esc_textarea( $row->note ); ?></textarea></label></p>
				<?php submit_button( __( 'Save', 'dpdp-desk' ) ); ?>
			</form>
			<?php
		} else {
			$per  = 25;
			$rows = DPDP_Desk_Store::list_requests( $per, ( self::paged() - 1 ) * $per );
			echo '<table class="widefat striped"><thead><tr><th>' . esc_html__( 'Reference', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Request', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'From', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Status', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Answer by', 'dpdp-desk' ) . '</th></tr></thead><tbody>';
			if ( ! $rows ) {
				echo '<tr><td colspan="5">' . esc_html__( 'No requests yet.', 'dpdp-desk' ) . '</td></tr>';
			}
			foreach ( $rows as $r ) {
				$late = in_array( $r->status, array( 'open', 'in_progress' ), true ) && $r->due_at < current_time( 'mysql', true );
				echo '<tr><td><a href="' . esc_url( admin_url( 'admin.php?page=dpdp-desk-requests&id=' . (int) $r->id ) ) . '">' . esc_html( $r->ref ) . '</a></td><td>' . esc_html( $types[ $r->type ] ?? $r->type ) . '</td><td>' . esc_html( $r->name ) . '</td><td>' . esc_html( $names[ $r->status ] ?? $r->status ) . '</td><td>' . esc_html( self::date( $r->due_at ) . ( $late ? ' ' . __( '(overdue)', 'dpdp-desk' ) : '' ) ) . '</td></tr>';
			}
			echo '</tbody></table>';
			self::pager( 'dpdp-desk-requests', DPDP_Desk_Store::counts()['all'], $per );
		}
		echo '</div>';
	}

	public static function log() {
		$per = 50;
		echo '<div class="wrap"><h1>' . esc_html__( 'Consent log', 'dpdp-desk' ) . '</h1>';
		echo '<p>' . esc_html__( 'Each row is one choice by one browser. No name or IP address is stored here.', 'dpdp-desk' ) . '</p>';
		echo '<p><a class="button" href="' . esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=dpdp_desk_export' ), 'dpdp_desk_export' ) ) . '">' . esc_html__( 'Download CSV', 'dpdp-desk' ) . '</a></p>';
		echo '<table class="widefat striped"><thead><tr><th>' . esc_html__( 'When', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Browser ID', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Result', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Agreed to', 'dpdp-desk' ) . '</th><th>' . esc_html__( 'Notice', 'dpdp-desk' ) . '</th></tr></thead><tbody>';
		foreach ( DPDP_Desk_Store::list_consents( $per, ( self::paged() - 1 ) * $per ) as $r ) {
			echo '<tr><td>' . esc_html( self::date( $r->created_at ) ) . '</td><td>' . esc_html( $r->visitor ) . '</td><td>' . esc_html( $r->action ) . '</td><td>' . esc_html( implode( ', ', array_keys( array_filter( (array) json_decode( $r->choices, true ) ) ) ) ) . '</td><td>' . esc_html( $r->notice_version . ' (' . $r->lang . ')' ) . '</td></tr>';
		}
		echo '</tbody></table>';
		self::pager( 'dpdp-desk-log', DPDP_Desk_Store::count_consents(), $per );
		echo '</div>';
	}

	public static function export() {
		self::guard( 'dpdp_desk_export' );
		nocache_headers();
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="consent-log-' . gmdate( 'Y-m-d' ) . '.csv"' );
		$out = fopen( 'php://output', 'w' );
		fputcsv( $out, array( 'time_utc', 'browser_id', 'result', 'choices', 'notice_version', 'language' ), ',', '"', '' );
		$offset = 0;
		do {
			$rows = DPDP_Desk_Store::list_consents( 1000, $offset );
			foreach ( $rows as $r ) {
				fputcsv( $out, array( $r->created_at, $r->visitor, $r->action, $r->choices, $r->notice_version, $r->lang ), ',', '"', '' );
			}
			$offset += 1000;
		} while ( count( $rows ) === 1000 );
		exit;
	}

	public static function save_request() {
		self::guard( 'dpdp_desk_request' );
		$id     = absint( $_POST['id'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification
		$status = sanitize_key( $_POST['status'] ?? '' ); // phpcs:ignore WordPress.Security.NonceVerification
		if ( $id && isset( self::statuses()[ $status ] ) ) {
			DPDP_Desk_Store::update_request( $id, $status, sanitize_textarea_field( wp_unslash( $_POST['note'] ?? '' ) ) ); // phpcs:ignore WordPress.Security.NonceVerification
		}
		wp_safe_redirect( admin_url( 'admin.php?page=dpdp-desk-requests' ) );
		exit;
	}

	public static function save() {
		self::guard( 'dpdp_desk_save' );
		// phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- Checked in guard(), cleaned in sanitize().
		$in = isset( $_POST['dpdp'] ) ? wp_unslash( $_POST['dpdp'] ) : array();
		update_option( DPDP_Desk_Settings::OPTION, DPDP_Desk_Settings::sanitize( $in ) );
		wp_safe_redirect( admin_url( 'admin.php?page=dpdp-desk-settings&saved=1' ) );
		exit;
	}

	private static function field( $name, $label, $value, $type = 'text' ) {
		echo '<tr><th scope="row"><label for="dpdp-' . esc_attr( $name ) . '">' . esc_html( $label ) . '</label></th><td><input class="regular-text" id="dpdp-' . esc_attr( $name ) . '" type="' . esc_attr( $type ) . '" name="dpdp[' . esc_attr( $name ) . ']" value="' . esc_attr( $value ) . '"></td></tr>';
	}

	public static function settings() {
		$s = DPDP_Desk_Settings::get();
		?>
		<div class="wrap"><h1><?php esc_html_e( 'DPDP Desk settings', 'dpdp-desk' ); ?></h1>
		<?php if ( ! empty( $_GET['saved'] ) ) : // phpcs:ignore WordPress.Security.NonceVerification ?>
			<div class="notice notice-success"><p><?php esc_html_e( 'Settings saved. If you changed the notice, visitors will be asked again.', 'dpdp-desk' ); ?></p></div>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="dpdp_desk_save"><?php wp_nonce_field( 'dpdp_desk_save' ); ?>
			<table class="form-table"><tbody>
				<tr><th scope="row"><?php esc_html_e( 'Consent banner', 'dpdp-desk' ); ?></th><td><label><input type="checkbox" name="dpdp[enabled]" value="1" <?php checked( $s['enabled'] ); ?>> <?php esc_html_e( 'Show the banner and hold the scripts listed below', 'dpdp-desk' ); ?></label></td></tr>
				<?php
				self::field( 'business', __( 'Business name', 'dpdp-desk' ), $s['business'] );
				self::field( 'contact_name', __( 'Contact person or role', 'dpdp-desk' ), $s['contact_name'] );
				self::field( 'contact_email', __( 'Contact email', 'dpdp-desk' ), $s['contact_email'], 'email' );
				self::field( 'response_days', __( 'Days to answer a request (90 at most)', 'dpdp-desk' ), $s['response_days'], 'number' );
				self::field( 'board_url', __( 'Data Protection Board complaint link', 'dpdp-desk' ), $s['board_url'], 'url' );
				?>
				<tr><th scope="row"><label for="dpdp-page"><?php esc_html_e( 'Privacy notice page', 'dpdp-desk' ); ?></label></th><td>
				<?php
				wp_dropdown_pages(
					array(
						'name'             => 'dpdp[notice_page]',
						'id'               => 'dpdp-page',
						'selected'         => (int) $s['notice_page'],
						'show_option_none' => esc_html__( 'Choose a page', 'dpdp-desk' ),
					)
				);
				?>
				<p class="description"><?php esc_html_e( 'Put [dpdp_notice] and [dpdp_request_form] on this page.', 'dpdp-desk' ); ?></p></td></tr>
				<tr><th scope="row"><label for="dpdp-banner"><?php esc_html_e( 'Banner text', 'dpdp-desk' ); ?></label></th><td><textarea class="large-text" rows="3" id="dpdp-banner" name="dpdp[banner_text]"><?php echo esc_textarea( $s['banner_text'] ); ?></textarea></td></tr>
			</tbody></table>
			<h2><?php esc_html_e( 'What you ask consent for', 'dpdp-desk' ); ?></h2>
			<p><?php esc_html_e( 'Use one row per purpose. Clear the name to remove a row. In the last column, list the WordPress script handles that must wait for consent, separated by commas.', 'dpdp-desk' ); ?></p>
			<table class="widefat"><thead><tr><th><?php esc_html_e( 'Name', 'dpdp-desk' ); ?></th><th><?php esc_html_e( 'Personal data', 'dpdp-desk' ); ?></th><th><?php esc_html_e( 'Purpose', 'dpdp-desk' ); ?></th><th><?php esc_html_e( 'What it makes possible', 'dpdp-desk' ); ?></th><th><?php esc_html_e( 'Script handles', 'dpdp-desk' ); ?></th></tr></thead><tbody>
			<?php
			$labels = array(
				'label'   => __( 'Name', 'dpdp-desk' ),
				'data'    => __( 'Personal data', 'dpdp-desk' ),
				'purpose' => __( 'Purpose', 'dpdp-desk' ),
				'service' => __( 'What it makes possible', 'dpdp-desk' ),
				'scripts' => __( 'Script handles', 'dpdp-desk' ),
			);
			foreach ( array_merge( $s['purposes'], array( array(), array() ) ) as $i => $p ) {
				echo '<tr>';
				foreach ( $labels as $f => $label ) {
					echo '<td><input style="width:100%" aria-label="' . esc_attr( $label . ' ' . ( $i + 1 ) ) . '" name="dpdp[purposes][' . (int) $i . '][' . esc_attr( $f ) . ']" value="' . esc_attr( $p[ $f ] ?? '' ) . '">';
					if ( 'label' === $f ) {
						echo '<input type="hidden" name="dpdp[purposes][' . (int) $i . '][key]" value="' . esc_attr( $p['key'] ?? '' ) . '">';
					}
					echo '</td>';
				}
				echo '</tr>';
			}
			?>
			</tbody></table>
			<h2><?php esc_html_e( 'Other languages', 'dpdp-desk' ); ?></h2>
			<p><?php esc_html_e( 'Paste text that a fluent speaker has checked. A language appears to visitors once all of its fields are filled. Describe every purpose in the notice, because the table above is shown in English.', 'dpdp-desk' ); ?></p>
			<?php
			$fields = array(
				'banner' => __( 'Banner text', 'dpdp-desk' ),
				'notice' => __( 'Full notice', 'dpdp-desk' ),
				'accept' => __( '"Accept all" button', 'dpdp-desk' ),
				'reject' => __( '"Reject all" button', 'dpdp-desk' ),
				'choose' => __( '"Privacy choices" title', 'dpdp-desk' ),
				'save'   => __( '"Save my choices" button', 'dpdp-desk' ),
			);
			foreach ( DPDP_Desk_Settings::languages() as $code => $name ) {
				if ( 'en' === $code ) {
					continue;
				}
				$t = $s['translations'][ $code ] ?? array();
				echo '<details' . ( $t ? ' open' : '' ) . '><summary>' . esc_html( $name . ' (' . $code . ')' ) . '</summary>';
				foreach ( $fields as $f => $label ) {
					$n = 'dpdp[translations][' . $code . '][' . $f . ']';
					echo '<p><label>' . esc_html( $label ) . '<br>';
					if ( 'banner' === $f || 'notice' === $f ) {
						echo '<textarea class="large-text" rows="' . ( 'notice' === $f ? 6 : 2 ) . '" name="' . esc_attr( $n ) . '">' . esc_textarea( $t[ $f ] ?? '' ) . '</textarea>';
					} else {
						echo '<input class="regular-text" name="' . esc_attr( $n ) . '" value="' . esc_attr( $t[ $f ] ?? '' ) . '">';
					}
					echo '</label></p>';
				}
				echo '</details>';
			}
			submit_button();
			?>
		</form></div>
		<?php
	}

	public static function exporter( $list ) {
		$list['dpdp-desk'] = array(
			'exporter_friendly_name' => 'DPDP Desk',
			'callback'               => function ( $email ) {
				$items = array();
				foreach ( DPDP_Desk_Store::requests_by_email( $email ) as $r ) {
					$items[] = array(
						'group_id'    => 'dpdp-desk',
						'group_label' => __( 'Data requests', 'dpdp-desk' ),
						'item_id'     => 'dpdp-' . $r->id,
						'data'        => array(
							array( 'name' => __( 'Reference', 'dpdp-desk' ), 'value' => $r->ref ),
							array( 'name' => __( 'Request', 'dpdp-desk' ), 'value' => $r->type ),
							array( 'name' => __( 'Name', 'dpdp-desk' ), 'value' => $r->name ),
							array( 'name' => __( 'Details', 'dpdp-desk' ), 'value' => $r->details ),
							array( 'name' => __( 'Received (UTC)', 'dpdp-desk' ), 'value' => $r->created_at ),
						),
					);
				}
				return array( 'data' => $items, 'done' => true );
			},
		);
		return $list;
	}

	/** Requests are kept as evidence that they were answered, and the tool says so. */
	public static function eraser( $list ) {
		$list['dpdp-desk'] = array(
			'eraser_friendly_name' => 'DPDP Desk',
			'callback'             => function ( $email ) {
				$kept = (bool) DPDP_Desk_Store::requests_by_email( $email );
				return array(
					'items_removed'  => false,
					'items_retained' => $kept,
					'messages'       => $kept ? array( __( 'DPDP Desk kept the record of this person\'s requests as evidence that they were answered.', 'dpdp-desk' ) ) : array(),
					'done'           => true,
				);
			},
		);
		return $list;
	}
}
