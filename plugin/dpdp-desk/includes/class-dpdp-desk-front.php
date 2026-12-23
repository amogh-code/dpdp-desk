<?php
/**
 * What visitors see: banner, notice, request form, script blocking.
 *
 * @package DPDP_Desk
 */

defined( 'ABSPATH' ) || exit;

class DPDP_Desk_Front {

	public static function init() {
		add_shortcode( 'dpdp_notice', array( __CLASS__, 'notice' ) );
		add_shortcode( 'dpdp_request_form', array( __CLASS__, 'form' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_filter( 'script_loader_tag', array( __CLASS__, 'block_script' ), 20, 2 );
		add_filter( 'wp_inline_script_attributes', array( __CLASS__, 'block_inline' ), 20 );
		add_action( 'template_redirect', array( __CLASS__, 'confirm_page' ) );
	}

	/** Script handle => purpose key. */
	private static function blocked() {
		static $map = null;
		if ( null === $map ) {
			$map = array();
			$s   = DPDP_Desk_Settings::get();
			if ( $s['enabled'] ) {
				foreach ( $s['purposes'] as $p ) {
					foreach ( array_filter( array_map( 'trim', explode( ',', $p['scripts'] ) ) ) as $handle ) {
						$map[ $handle ] = $p['key'];
					}
				}
			}
		}
		return $map;
	}

	/** Holds a listed script until its purpose is agreed to; banner.js starts it. */
	public static function block_script( $tag, $handle ) {
		$map = self::blocked();
		if ( ! isset( $map[ $handle ] ) || is_admin() ) {
			return $tag;
		}
		$p = new WP_HTML_Tag_Processor( $tag );
		while ( $p->next_tag( 'script' ) ) {
			if ( null !== $p->get_attribute( 'data-dpdp' ) ) {
				continue;
			}
			self::hold( $p, $map[ $handle ] );
		}
		return $p->get_updated_html();
	}

	private static function hold( $p, $purpose ) {
		$type = $p->get_attribute( 'type' );
		if ( is_string( $type ) && '' !== $type ) {
			$p->set_attribute( 'data-dpdp-type', $type );
		}
		$p->set_attribute( 'type', 'text/plain' );
		$p->set_attribute( 'data-dpdp', $purpose );
	}

	/** Inline code attached to a listed script (ids like "handle-js-after"). */
	public static function block_inline( $attrs ) {
		if ( is_admin() || empty( $attrs['id'] ) ) {
			return $attrs;
		}
		if ( preg_match( '/^(.+)-js-(before|after|extra)$/', $attrs['id'], $m ) && isset( self::blocked()[ $m[1] ] ) ) {
			if ( ! empty( $attrs['type'] ) ) {
				$attrs['data-dpdp-type'] = $attrs['type'];
			}
			$attrs['type']      = 'text/plain';
			$attrs['data-dpdp'] = self::blocked()[ $m[1] ];
		}
		return $attrs;
	}

	public static function assets() {
		$s = DPDP_Desk_Settings::get();
		wp_register_style( 'dpdp-desk', DPDP_DESK_URL . 'assets/dpdp-desk.css', array(), DPDP_DESK_VERSION );
		wp_register_script( 'dpdp-desk', DPDP_DESK_URL . 'assets/dpdp-desk.js', array(), DPDP_DESK_VERSION, true );

		$langs = array(
			'en' => array(
				'name'   => 'English',
				'banner' => $s['banner_text'],
				'accept' => __( 'Accept all', 'dpdp-desk' ),
				'reject' => __( 'Reject all', 'dpdp-desk' ),
				'choose' => __( 'Privacy choices', 'dpdp-desk' ),
				'save'   => __( 'Save my choices', 'dpdp-desk' ),
				'notice' => '',
			),
		);
		foreach ( DPDP_Desk_Settings::ready_translations() as $code => $t ) {
			$langs[ $code ] = array( 'name' => DPDP_Desk_Settings::languages()[ $code ] ) + $t;
		}
		$purposes = array();
		foreach ( $s['purposes'] as $p ) {
			unset( $p['scripts'] );
			$purposes[] = $p;
		}
		$page = $s['notice_page'] ? get_permalink( $s['notice_page'] ) : '';
		wp_localize_script(
			'dpdp-desk',
			'dpdpDesk',
			array(
				'banner'    => (bool) $s['enabled'] && $purposes,
				'rest'      => esc_url_raw( rest_url( 'dpdp-desk/v1/' ) ),
				'version'   => DPDP_Desk_Settings::notice_version( $s ),
				'purposes'  => $purposes,
				'langs'     => $langs,
				'rtl'       => DPDP_Desk_Settings::rtl_languages(),
				'noticeUrl' => $page ? $page : '',
				'path'      => COOKIEPATH ? COOKIEPATH : '/',
				'text'      => array(
					'notice'  => __( 'Full privacy notice', 'dpdp-desk' ),
					'error'   => __( 'That did not save. Please try again.', 'dpdp-desk' ),
					'sending' => __( 'Sending…', 'dpdp-desk' ),
					'lang'    => __( 'Language', 'dpdp-desk' ),
				),
			)
		);
		if ( $s['enabled'] ) {
			wp_enqueue_style( 'dpdp-desk' );
			wp_enqueue_script( 'dpdp-desk' );
		}
	}

	public static function notice() {
		wp_enqueue_style( 'dpdp-desk' );
		wp_enqueue_script( 'dpdp-desk' );
		$s     = DPDP_Desk_Settings::get();
		$ready = DPDP_Desk_Settings::ready_translations();
		$names = DPDP_Desk_Settings::languages();
		ob_start();
		?>
		<div class="dpdp-notice">
			<?php /* translators: %s: business name. */ ?>
			<h2><?php echo esc_html( sprintf( __( 'How %s uses your personal data', 'dpdp-desk' ), $s['business'] ) ); ?></h2>
			<p><?php esc_html_e( 'We use the following data only if you agree. Saying no does not stop you from using the rest of this site.', 'dpdp-desk' ); ?></p>
			<div class="dpdp-scroll"><table>
				<thead><tr>
					<th scope="col"><?php esc_html_e( 'Data we use', 'dpdp-desk' ); ?></th>
					<th scope="col"><?php esc_html_e( 'Why we use it', 'dpdp-desk' ); ?></th>
					<th scope="col"><?php esc_html_e( 'What it makes possible', 'dpdp-desk' ); ?></th>
				</tr></thead>
				<tbody>
				<?php foreach ( $s['purposes'] as $p ) : ?>
					<tr><td><?php echo esc_html( $p['data'] ); ?></td><td><?php echo esc_html( $p['purpose'] ); ?></td><td><?php echo esc_html( $p['service'] ); ?></td></tr>
				<?php endforeach; ?>
				</tbody>
			</table></div>
			<h3><?php esc_html_e( 'Your choices', 'dpdp-desk' ); ?></h3>
			<?php if ( $s['enabled'] ) : ?>
				<p><button type="button" class="dpdp-btn dpdp-open"><?php esc_html_e( 'Change or withdraw my consent', 'dpdp-desk' ); ?></button></p>
			<?php endif; ?>
			<p>
				<?php
				/* translators: %d: number of days. */
				echo esc_html( sprintf( __( 'You can ask to see, correct or erase your data, name someone to act for you, or raise a complaint with us. We answer within %d days.', 'dpdp-desk' ), $s['response_days'] ) );
				?>
			</p>
			<p>
				<?php esc_html_e( 'Questions about your data:', 'dpdp-desk' ); ?>
				<?php echo esc_html( $s['contact_name'] ); ?>
				<a href="<?php echo esc_url( 'mailto:' . $s['contact_email'] ); ?>"><?php echo esc_html( $s['contact_email'] ); ?></a>
			</p>
			<p>
				<?php esc_html_e( 'You can also complain to the Data Protection Board of India.', 'dpdp-desk' ); ?>
				<?php if ( $s['board_url'] ) : ?>
					<a href="<?php echo esc_url( $s['board_url'] ); ?>"><?php esc_html_e( 'How to complain to the Board', 'dpdp-desk' ); ?></a>
				<?php endif; ?>
			</p>
			<?php foreach ( $ready as $code => $t ) : ?>
				<details lang="<?php echo esc_attr( $code ); ?>" dir="<?php echo in_array( $code, DPDP_Desk_Settings::rtl_languages(), true ) ? 'rtl' : 'ltr'; ?>">
					<summary><?php echo esc_html( $names[ $code ] ); ?></summary>
					<?php echo wp_kses_post( wpautop( esc_html( $t['notice'] ) ) ); ?>
				</details>
			<?php endforeach; ?>
		</div>
		<?php
		return ob_get_clean();
	}

	public static function form() {
		wp_enqueue_style( 'dpdp-desk' );
		wp_enqueue_script( 'dpdp-desk' );
		$id = wp_unique_id( 'dpdp-form-' );
		ob_start();
		?>
		<form class="dpdp-form" id="<?php echo esc_attr( $id ); ?>">
			<p><label><?php esc_html_e( 'What would you like us to do?', 'dpdp-desk' ); ?>
				<select name="type" required>
				<?php foreach ( DPDP_Desk_Rest::request_types() as $key => $label ) : ?>
					<option value="<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $label ); ?></option>
				<?php endforeach; ?>
				</select></label></p>
			<p><label><?php esc_html_e( 'Your name', 'dpdp-desk' ); ?><input name="name" maxlength="190" autocomplete="name" required></label></p>
			<p><label><?php esc_html_e( 'Your email', 'dpdp-desk' ); ?><input name="email" type="email" maxlength="190" autocomplete="email" required></label></p>
			<p><label><?php esc_html_e( 'Details (optional)', 'dpdp-desk' ); ?><textarea name="details" rows="4" maxlength="5000"></textarea></label></p>
			<p class="dpdp-hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></p>
			<p><button class="dpdp-btn" type="submit"><?php esc_html_e( 'Send request', 'dpdp-desk' ); ?></button></p>
			<p class="dpdp-status" role="status"></p>
		</form>
		<?php
		return ob_get_clean();
	}

	/**
	 * Page behind the emailed link. Opening it changes nothing, because mail
	 * scanners open links; the person has to press Confirm.
	 */
	public static function confirm_page() {
		// phpcs:disable WordPress.Security.NonceVerification -- The emailed token is the credential.
		if ( empty( $_GET['dpdp_ref'] ) || empty( $_GET['dpdp_token'] ) || ! is_string( $_GET['dpdp_ref'] ) || ! is_string( $_GET['dpdp_token'] ) ) {
			return;
		}
		$ref   = sanitize_text_field( wp_unslash( $_GET['dpdp_ref'] ) );
		$token = sanitize_text_field( wp_unslash( $_GET['dpdp_token'] ) );
		// phpcs:enable
		nocache_headers();
		header( 'Referrer-Policy: no-referrer' );
		if ( isset( $_SERVER['REQUEST_METHOD'] ) && 'post' === sanitize_key( wp_unslash( $_SERVER['REQUEST_METHOD'] ) ) ) {
			$row = DPDP_Desk_Store::verify( $ref, $token );
			if ( ! $row ) {
				wp_die( esc_html__( 'This link is not valid.', 'dpdp-desk' ), esc_html__( 'Data request', 'dpdp-desk' ), array( 'response' => 403 ) );
			}
			if ( ! empty( $row->just_opened ) ) {
				wp_mail(
					DPDP_Desk_Settings::get()['contact_email'],
					/* translators: %s: reference. */
					sprintf( __( 'New data request %s', 'dpdp-desk' ), $row->ref ),
					/* translators: 1: date, 2: link. */
					sprintf( __( "A person has confirmed a data request. Answer it by %1\$s.\n\n%2\$s", 'dpdp-desk' ), get_date_from_gmt( $row->due_at, 'j F Y' ), admin_url( 'admin.php?page=dpdp-desk-requests&id=' . $row->id ) )
				);
			}
			/* translators: %s: reference. */
			wp_die( esc_html( sprintf( __( 'Your request %s is confirmed. We will reply by email.', 'dpdp-desk' ), $row->ref ) ), esc_html__( 'Request confirmed', 'dpdp-desk' ), array( 'response' => 200 ) );
		}
		wp_die(
			'<form method="post"><p>' .
			/* translators: %s: reference. */
			esc_html( sprintf( __( 'Confirm data request %s?', 'dpdp-desk' ), $ref ) ) .
			'</p><button class="button" type="submit">' . esc_html__( 'Confirm', 'dpdp-desk' ) . '</button></form>',
			esc_html__( 'Confirm your data request', 'dpdp-desk' ),
			array( 'response' => 200 )
		);
	}
}
