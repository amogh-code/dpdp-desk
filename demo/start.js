( function () {
	'use strict';
	const $ = ( id ) => document.getElementById( id );
	const calm = matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

	function leave( link, x, y ) {
		document.body.style.setProperty( '--x', x + 'px' );
		document.body.style.setProperty( '--y', y + 'px' );
		document.body.classList.add( 'leaving' );
		setTimeout( () => ( location.href = link.href ), calm ? 0 : 330 );
	}
	document.querySelectorAll( '[data-start]' ).forEach( ( link ) => link.addEventListener( 'click', ( e ) => {
		if ( e.metaKey || e.ctrlKey || e.shiftKey || e.button ) {
			return;
		}
		e.preventDefault();
		const r = link.getBoundingClientRect();
		leave( link, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2 );
	} ) );
	// Coming back with the browser's Back button must not show the ink.
	addEventListener( 'pageshow', () => document.body.classList.remove( 'leaving' ) );
	addEventListener( 'keydown', ( e ) => {
		if ( ( e.key === 'Enter' && document.activeElement === document.body ) || e.key === 'Escape' ) {
			leave( $( 'go' ), innerWidth / 2, innerHeight / 2 );
		}
	} );
	try {
		if ( localStorage.getItem( 'dpdp-desk-visited' ) ) {
			$( 'skip' ).textContent = 'Welcome back, skip';
		}
	} catch ( e ) {
		// Storage can be blocked. Skip still works.
	}

	// On a phone the Start bar steps aside while the guess is being made.
	const bar = document.querySelector( '.float' );
	new IntersectionObserver( ( seen ) => bar.classList.toggle( 'aside', seen[ 0 ].isIntersecting ), { rootMargin: '-55% 0px 0px' } ).observe( document.querySelector( '.field' ) );

	/* The guess: files are stamped as the slider moves. */
	const TRUTH = 13;
	const box = $( 'guess' );
	const range = $( 'range' );
	const out = $( 'out' );
	const check = $( 'check' );
	const cells = Array.from( { length: 100 }, () => $( 'grid' ).appendChild( document.createElement( 'i' ) ) );
	range.addEventListener( 'input', () => {
		check.disabled = false;
		out.textContent = range.value;
		cells.forEach( ( c, i ) => c.classList.toggle( 'me', i < range.value ) );
	} );
	check.addEventListener( 'click', () => {
		const guess = Number( range.value );
		box.classList.add( 'done' );
		range.disabled = true;
		check.hidden = true;
		$( 'why' ).hidden = false;
		out.textContent = TRUTH;
		$( 'why' ).prepend( Math.abs( guess - TRUTH ) <= 3 ? 'Close! ' : `You said ${ guess }. ` );
		cells.forEach( ( c, i ) => setTimeout( () => c.classList.add( i < TRUTH ? 'yes' : 'no' ), calm ? 0 : i * 7 ) );
	} );
}() );
