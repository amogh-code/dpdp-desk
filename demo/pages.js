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
		if ( $( 'go' ) && e.key === 'Enter' && document.activeElement === document.body ) {
			leave( $( 'go' ), innerWidth / 2, innerHeight / 2 );
		}
	} );
	/* The menu tucks down on a phone while the credit is away, and Home's own Start hands over to the one in the menu. */
	const page = document.scrollingElement;
	function sink() {
		const room = page.scrollHeight - innerHeight;
		document.body.classList.toggle( 'sunk', room > 160 && page.scrollTop > 60 && page.scrollTop < room - 60 );
	}
	addEventListener( 'scroll', sink, { passive: true } );
	addEventListener( 'resize', sink );
	sink();
	if ( $( 'go' ) ) {
		new IntersectionObserver( ( seen ) => document.querySelector( '.begin' ).classList.toggle( 'shown-tab', ! seen[ 0 ].isIntersecting ) ).observe( $( 'go' ) );
	}

	/* Live shops. Each frame reports to this page, and starts with no earlier answer. */
	const frames = new Map();
	function forget() {
		document.cookie = 'dpdp_desk=; max-age=0; path=' + location.pathname.replace( /[^/]*$/, '' );
	}
	function shop( frame, src, hear ) {
		frames.set( frame, hear );
		frame.src = src;
	}
	addEventListener( 'message', ( e ) => {
		if ( e.origin !== location.origin || ! e.data || ! e.data.dpdpDemo ) {
			return;
		}
		frames.forEach( ( hear, frame ) => {
			if ( frame.contentWindow === e.source ) {
				hear( e.data );
			}
		} );
	} );
	// The shop is drawn at one size and scaled to its screen, like a photo of a phone that still works.
	const sizes = new ResizeObserver( ( seen ) => seen.forEach( ( s ) => {
		const full = Number( getComputedStyle( s.target ).getPropertyValue( '--w' ) ) || 340;
		s.target.style.setProperty( '--k', s.contentRect.width / full );
	} ) );
	document.querySelectorAll( '.screen' ).forEach( ( el ) => sizes.observe( el ) );
	// A frame waits until it is nearly in view.
	function near( el, then ) {
		new IntersectionObserver( ( seen, io ) => {
			if ( seen[ 0 ].isIntersecting ) {
				io.disconnect();
				then();
			}
		}, { rootMargin: '300px' } ).observe( el );
	}

	if ( $( 'open' ) ) {
		const booths = [ $( 'bare' ), $( 'held' ) ];
		const after = $( 'after' );
		let answered = false;
		const show = ( booth, on ) => {
			booth.querySelectorAll( '.lamps svg' ).forEach( ( l ) => l.classList.toggle( 'on', on.has( l.dataset.k ) ) );
			booth.querySelector( '.count b' ).textContent = on.size;
			booth.classList.toggle( 'hot', on.size > 0 && booth.id === 'bare' );
		};
		$( 'open' ).addEventListener( 'click', () => {
			forget();
			answered = false;
			after.textContent = '';
			$( 'open' ).textContent = 'Open again';
			booths.forEach( ( booth ) => {
				const on = new Set();
				show( booth, on );
				booth.classList.remove( 'open' );
				const frame = booth.querySelector( 'iframe' );
				shop( frame, booth.id === 'bare' ? 'unasked.html' : 'shop.html', ( m ) => {
					if ( m.consent ) {
						answered = true;
						on.clear();
						const yes = Object.values( m.consent ).filter( Boolean ).length;
						after.textContent = yes ? `You said yes to ${ yes }. Only ${ yes === 1 ? 'that one runs' : 'those run' }.` : 'You said no. None of them run.';
					}
					if ( m.ran ) {
						on.add( m.ran );
					}
					show( booth, on );
					if ( ! answered && booths[ 0 ].querySelectorAll( '.on' ).length === 3 ) {
						after.textContent = 'Three were running before you said a word.';
					}
				} );
				frame.onload = () => setTimeout( () => booth.classList.add( 'open' ), calm ? 0 : 250 );
			} );
			if ( innerWidth <= 1000 ) {
				booths[ 0 ].parentNode.scrollIntoView( { behavior: calm ? 'auto' : 'smooth', block: 'center' } );
			}
		} );
	}

	if ( $( 'sly' ) ) {
		const pop = document.querySelector( '.pop' );
		const count = ( id, n, done ) => {
			const p = document.querySelector( `#${ id } .clicks` );
			p.firstElementChild.textContent = n;
			p.lastChild.textContent = done ? ( n === 1 ? ' click to say no' : ' clicks to say no' ) : ( n === 1 ? ' click so far' : ' clicks so far' );
		};
		let n = 0;
		const add = () => count( 'sly', ++n, false );
		const end = ( words ) => {
			pop.classList.add( 'won' );
			pop.innerHTML = `<p>${ words }</p><button type="button">Try again</button>`;
			pop.querySelector( 'button' ).addEventListener( 'click', () => {
				first();
				pop.querySelector( 'button' ).focus( { preventScroll: true } );
			} );
		};
		const yes = () => end( 'You said yes to everything. That took one click.' );
		const first = () => {
			n = 0;
			count( 'sly', 0, false );
			pop.classList.remove( 'won' );
			pop.innerHTML = '<strong>We care about your privacy</strong><p>We and our partners use cookies to give you the best experience.</p><button class="yes" type="button">Accept all</button><button class="faint" type="button">Manage options</button>';
			pop.querySelector( '.yes' ).addEventListener( 'click', yes );
			pop.querySelector( '.faint' ).addEventListener( 'click', () => {
				add();
				pop.innerHTML = '<strong>Your options</strong>' + [ 'Count visits', 'Ads that follow you', 'Find my nearest shop' ].map( ( t ) => `<label>${ t }<input type="checkbox" checked></label>` ).join( '' ) + '<button class="yes" type="button">Accept all</button><button class="faint" type="button">Confirm choices</button>';
				pop.querySelectorAll( 'input' ).forEach( ( i ) => i.addEventListener( 'change', add ) );
				pop.querySelector( '.yes' ).addEventListener( 'click', yes );
				pop.querySelector( '.faint' ).addEventListener( 'click', () => {
					const left = pop.querySelectorAll( 'input:checked' ).length;
					add();
					if ( left ) {
						end( `${ left === 1 ? 'One was' : left + ' were' } still ticked, so that counts as a yes.` );
					} else {
						count( 'sly', n, true );
						end( 'You got there.' );
					}
				} );
				pop.querySelector( 'input' ).focus( { preventScroll: true } );
			} );
		};
		first();
		near( $( 'ours' ), () => {
			forget();
			const frame = $( 'ours' ).querySelector( 'iframe' );
			let m = 0;
			shop( frame, 'shop.html', ( said ) => {
				if ( said.consent ) {
					const no = ! Object.values( said.consent ).some( Boolean );
					count( 'ours', no ? m : 0, true );
					m = 0;
				}
			} );
			// Counts real presses inside the shop, boxes and buttons alike.
			frame.addEventListener( 'load', () => {
				m = 0;
				frame.contentDocument.addEventListener( 'click', ( e ) => {
					if ( e.isTrusted && e.target.closest( '.dpdp-banner input, .dpdp-banner button' ) ) {
						m++;
					}
				}, true );
			} );
		} );
	}

	if ( $( 'tags' ) ) {
		const frame = $( 'lab' ).querySelector( 'iframe' );
		const NAMES = { visits: 'visits', ads: 'ads', place: 'place' };
		const read = () => {
			const scripts = Array.from( frame.contentDocument.scripts );
			$( 'tags' ).replaceChildren( ...Object.keys( NAMES ).map( ( k ) => {
				const s = scripts.find( ( x ) => x.textContent.includes( `ran: '${ k }'` ) );
				const held = ! s || s.type === 'text/plain';
				const li = document.createElement( 'li' );
				li.className = held ? '' : 'ran';
				li.innerHTML = `<svg aria-hidden="true"><use href="#p-${ k }"/></svg><code></code><b>${ held ? 'Held' : 'Runs' }</b>`;
				li.querySelector( 'code' ).textContent = s ? s.cloneNode( false ).outerHTML.replace( '></script>', '>' ).replace( / nonce=""/, '' ) : '<script>';
				return li;
			} ) );
		};
		forget();
		let from = 0;
		let again = false;
		shop( frame, 'shop.html', ( m ) => {
			if ( m.ready ) {
				read();
				if ( again ) {
					$( 'timer' ).textContent = 'The page reloaded, and they’re held again.';
				}
			}
			if ( m.consent ) {
				from = performance.now();
				again = true;
				if ( ! Object.values( m.consent ).some( Boolean ) ) {
					$( 'timer' ).textContent = 'You said no. Nothing runs.';
				}
			}
			if ( m.ran ) {
				read();
				const ms = performance.now() - from;
				if ( from ) {
					$( 'timer' ).textContent = `Running ${ ms < 1 ? 'under 1' : Math.round( ms ) } ms after your yes. Now press Privacy choices and take it back.`;
				}
			}
		} );

		/* 680 sites, one dot each. */
		const c = $( 'sites' );
		const g = c.getContext( '2d' );
		const draw = ( cols ) => {
			const step = 1020 / cols;
			c.height = Math.ceil( 680 / cols ) * step;
			for ( let i = 0; i < 680; i++ ) {
				g.fillStyle = i < 86 ? '#4a2391' : i < 339 ? '#d2a964' : '#c4182d';
				g.beginPath();
				g.arc( ( i % cols + 0.5 ) * step, ( Math.floor( i / cols ) + 0.5 ) * step, step * 0.4, 0, 7 );
				g.fill();
			}
		};
		const fit = matchMedia( '(max-width:760px)' );
		const redraw = () => draw( fit.matches ? 20 : 40 );
		fit.addEventListener( 'change', redraw );
		redraw();
	}

	if ( ! $( 'guess' ) ) {
		return;
	}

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
