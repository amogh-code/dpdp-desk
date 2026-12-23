/* Answers the plugin's two calls in the browser, following the rules in class-dpdp-desk-rest.php. */
( function () {
	'use strict';
	window.dpdpDesk.path = location.pathname.replace( /[^/]*$/, '' );
	window.tellDesk = function ( message ) {
		if ( window.parent !== window ) {
			window.parent.postMessage( Object.assign( { dpdpDemo: true }, message ), location.origin );
		}
	};
	function answer( status, body ) {
		return Promise.resolve( new Response( JSON.stringify( body ), { status: status, headers: { 'Content-Type': 'application/json' } } ) );
	}
	var realFetch = window.fetch;
	window.fetch = function ( url, options ) {
		if ( String( url ).indexOf( window.dpdpDesk.rest ) !== 0 ) {
			return realFetch.apply( this, arguments );
		}
		var data = JSON.parse( options.body );
		if ( /consent$/.test( url ) ) {
			if ( data.version !== window.dpdpDesk.version ) {
				return answer( 409, { message: 'The privacy notice has changed. Please reload the page.' } );
			}
			var choices = {};
			window.dpdpDesk.purposes.forEach( function ( p ) {
				choices[ p.key ] = data.choices[ p.key ] === true;
			} );
			window.tellDesk( { consent: choices, visitor: data.visitor } );
			return answer( 200, { saved: true, choices: choices } );
		}
		var ref = 'DP-' + Array.from( crypto.getRandomValues( new Uint8Array( 8 ) ), function ( b ) {
			return 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[ b % 32 ];
		} ).join( '' );
		// The name, email and details typed here are not passed on or kept.
		window.tellDesk( { request: data.type, ref: ref } );
		return answer( 200, { message: 'Check your email and confirm the request. Your reference is ' + ref + '.', ref: ref } );
	};
	document.addEventListener( 'click', function ( e ) {
		var tab = e.target.closest( '[data-view]' );
		if ( ! tab ) {
			return;
		}
		document.querySelectorAll( '[data-view]' ).forEach( function ( b ) {
			b.setAttribute( 'aria-pressed', String( b === tab ) );
			document.getElementById( b.dataset.view ).hidden = b !== tab;
		} );
		scrollTo( 0, 0 );
	} );
	window.addEventListener( 'DOMContentLoaded', function () {
		var form = document.querySelector( '.dpdp-form' );
		form.elements.type.value = 'erasure';
		form.elements.name.value = 'Asha';
		form.elements.email.value = 'asha@example.com';
		window.tellDesk( { ready: true } );
	} );
}() );
