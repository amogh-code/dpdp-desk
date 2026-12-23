( function () {
	'use strict';
	var cfg = window.dpdpDesk;
	if ( ! cfg ) {
		return;
	}
	var COOKIE = 'dpdp_desk';
	var DAYS = 365;

	function read() {
		var m = document.cookie.match( /(?:^|; )dpdp_desk=([^;]*)/ );
		try {
			return m ? JSON.parse( decodeURIComponent( m[ 1 ] ) ) : null;
		} catch ( e ) {
			return null;
		}
	}

	function write( state ) {
		document.cookie = COOKIE + '=' + encodeURIComponent( JSON.stringify( state ) ) +
			'; path=' + cfg.path + '; max-age=' + DAYS * 86400 + '; SameSite=Lax' +
			( location.protocol === 'https:' ? '; Secure' : '' );
	}

	function uuid() {
		var b = crypto.getRandomValues( new Uint8Array( 16 ) );
		b[ 6 ] = ( b[ 6 ] & 15 ) | 64;
		b[ 8 ] = ( b[ 8 ] & 63 ) | 128;
		var h = Array.prototype.map.call( b, function ( x ) {
			return ( '0' + x.toString( 16 ) ).slice( -2 );
		} ).join( '' );
		return [ h.slice( 0, 8 ), h.slice( 8, 12 ), h.slice( 12, 16 ), h.slice( 16, 20 ), h.slice( 20 ) ].join( '-' );
	}

	function post( path, data ) {
		return fetch( cfg.rest + path, {
			method: 'POST',
			credentials: 'omit',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify( data )
		} ).then( function ( r ) {
			return r.json().then( function ( body ) {
				if ( ! r.ok ) {
					throw new Error( body.message || cfg.text.error );
				}
				return body;
			} );
		} );
	}

	// Starts held scripts one at a time so that dependent code runs in order.
	function release( choices ) {
		var held = Array.prototype.filter.call(
			document.querySelectorAll( 'script[type="text/plain"][data-dpdp]' ),
			function ( s ) {
				return choices[ s.getAttribute( 'data-dpdp' ) ] === true;
			}
		);
		( function next() {
			var old = held.shift();
			if ( ! old ) {
				return;
			}
			var s = document.createElement( 'script' );
			Array.prototype.forEach.call( old.attributes, function ( a ) {
				if ( [ 'type', 'data-dpdp', 'data-dpdp-type' ].indexOf( a.name ) < 0 ) {
					s.setAttribute( a.name, a.value );
				}
			} );
			if ( old.getAttribute( 'data-dpdp-type' ) ) {
				s.type = old.getAttribute( 'data-dpdp-type' );
			}
			s.nonce = old.nonce;
			if ( old.src || old.getAttribute( 'src' ) ) {
				s.async = false;
				s.onload = s.onerror = next;
				old.replaceWith( s );
			} else {
				s.text = old.text;
				old.replaceWith( s );
				next();
			}
		} )();
	}

	function el( tag, attrs, text ) {
		var n = document.createElement( tag );
		Object.keys( attrs || {} ).forEach( function ( k ) {
			n.setAttribute( k, attrs[ k ] );
		} );
		if ( text ) {
			n.textContent = text;
		}
		return n;
	}

	var state = read();
	if ( ! state || state.v !== cfg.version || ! state.c ) {
		state = { id: state && state.id ? state.id : uuid(), v: null, c: {} };
	}
	var box, opener, lastFocus;

	function save( choices, lang, status, buttons ) {
		var had = state.v ? state.c : {};
		buttons.forEach( function ( b ) {
			b.disabled = true;
		} );
		post( 'consent', { visitor: state.id, choices: choices, version: cfg.version, lang: lang } ).then( function ( r ) {
			state = { id: state.id, v: cfg.version, c: r.choices };
			write( state );
			close();
			var withdrawn = Object.keys( had ).some( function ( k ) {
				return had[ k ] && ! r.choices[ k ];
			} );
			if ( withdrawn ) {
				location.reload(); // Code that already ran can only be stopped by a fresh page.
				return;
			}
			release( r.choices );
		} ).catch( function ( e ) {
			status.textContent = e.message || cfg.text.error;
			buttons.forEach( function ( b ) {
				b.disabled = false;
			} );
		} );
	}

	function close() {
		if ( box ) {
			box.remove();
			box = null;
		}
		opener.hidden = false;
		if ( lastFocus && lastFocus.isConnected && lastFocus.focus ) {
			lastFocus.focus();
		}
	}

	function open( lang, focus ) {
		var t = cfg.langs[ lang ] || cfg.langs.en;
		var checked = {};
		if ( box ) {
			box.querySelectorAll( 'input[type=checkbox]' ).forEach( function ( i ) {
				checked[ i.name ] = i.checked;
			} );
			box.remove();
		} else {
			checked = state.c;
		}
		opener.hidden = true;
		box = el( 'section', {
			class: 'dpdp-banner', role: 'region', 'aria-label': t.choose, lang: lang, tabindex: '-1',
			dir: cfg.rtl.indexOf( lang ) < 0 ? 'ltr' : 'rtl'
		} );
		if ( Object.keys( cfg.langs ).length > 1 ) {
			var pick = el( 'select', { class: 'dpdp-lang', 'aria-label': cfg.text.lang } );
			Object.keys( cfg.langs ).forEach( function ( code ) {
				var o = el( 'option', { value: code, lang: code }, cfg.langs[ code ].name );
				o.selected = code === lang;
				pick.appendChild( o );
			} );
			pick.addEventListener( 'change', function () {
				open( pick.value, true );
			} );
			box.appendChild( pick );
		}
		box.appendChild( el( 'p', {}, t.banner ) );
		if ( t.notice ) {
			box.appendChild( el( 'p', { class: 'dpdp-tnotice' }, t.notice ) );
		}
		var list = el( 'div', { class: 'dpdp-purposes' } );
		var inputs = cfg.purposes.map( function ( p ) {
			var label = el( 'label', {} );
			var input = el( 'input', { type: 'checkbox', name: p.key } );
			input.checked = checked[ p.key ] === true;
			label.appendChild( input );
			var words = el( 'span', { lang: 'en', dir: 'ltr' } );
			words.appendChild( el( 'strong', {}, p.label ) );
			words.appendChild( el( 'span', {}, [ p.data, p.purpose ].filter( Boolean ).join( '. ' ) ) );
			label.appendChild( words );
			list.appendChild( label );
			return input;
		} );
		box.appendChild( list );
		var status = el( 'p', { class: 'dpdp-status', role: 'status' } );
		var row = el( 'div', { class: 'dpdp-actions' } );
		var buttons = [];
		[ [ t.accept, true ], [ t.reject, false ], [ t.save, null ] ].forEach( function ( d ) {
			var b = el( 'button', { type: 'button', class: 'dpdp-btn' }, d[ 0 ] );
			b.addEventListener( 'click', function () {
				var c = {};
				inputs.forEach( function ( i ) {
					c[ i.name ] = d[ 1 ] === null ? i.checked : d[ 1 ];
				} );
				save( c, lang, status, buttons );
			} );
			buttons.push( b );
			row.appendChild( b );
		} );
		box.appendChild( row );
		if ( cfg.noticeUrl ) {
			box.appendChild( el( 'a', { href: cfg.noticeUrl }, cfg.text.notice ) );
		}
		box.appendChild( status );
		document.body.appendChild( box );
		if ( focus ) {
			box.focus();
		}
	}

	if ( cfg.banner ) {
		opener = el( 'button', { type: 'button', class: 'dpdp-btn dpdp-opener' }, cfg.langs.en.choose );
		document.body.appendChild( opener );
		var reopen = function ( e ) {
			lastFocus = e.currentTarget;
			open( 'en', true );
		};
		opener.addEventListener( 'click', reopen );
		document.querySelectorAll( '.dpdp-open' ).forEach( function ( b ) {
			b.addEventListener( 'click', reopen );
		} );
		if ( state.v ) {
			release( state.c );
		} else {
			open( 'en', false );
		}
	}

	document.querySelectorAll( '.dpdp-form' ).forEach( function ( form ) {
		form.addEventListener( 'submit', function ( e ) {
			e.preventDefault();
			var status = form.querySelector( '.dpdp-status' );
			var button = form.querySelector( 'button' );
			var data = {};
			new FormData( form ).forEach( function ( v, k ) {
				data[ k ] = v;
			} );
			button.disabled = true;
			status.textContent = cfg.text.sending;
			post( 'request', data ).then( function ( r ) {
				status.textContent = r.message;
				form.reset();
			} ).catch( function ( err ) {
				status.textContent = err.message || cfg.text.error;
			} ).then( function () {
				button.disabled = false;
			} );
		} );
	} );
}() );
