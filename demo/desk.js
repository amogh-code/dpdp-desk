( function () {
	'use strict';
	const $ = ( s, el = document ) => el.querySelector( s );
	const calm = matchMedia( '(prefers-reduced-motion: reduce)' );
	const THINGS = [
		{ key: 'visits', name: 'pages you opened' },
		{ key: 'ads', name: 'things you looked at' },
		{ key: 'place', name: 'where you are' },
	];

	// One loop moves everything that has weight.
	const bodies = new Set();
	let ticking = false;
	let last = 0;
	function body( start, draw, stiffness = 260, damping = 18 ) {
		const b = { at: { ...start }, to: { ...start }, v: {}, draw, stiffness, damping };
		Object.keys( start ).forEach( ( k ) => ( b.v[ k ] = 0 ) );
		b.go = ( to ) => {
			Object.assign( b.to, to );
			if ( calm.matches ) {
				Object.assign( b.at, b.to );
				draw( b.at );
				return;
			}
			bodies.add( b );
			if ( ! ticking ) {
				ticking = true;
				last = performance.now();
				requestAnimationFrame( tick );
			}
		};
		b.kick = ( v ) => {
			Object.keys( v ).forEach( ( k ) => ( b.v[ k ] += calm.matches ? 0 : v[ k ] ) );
			b.go( {} );
		};
		b.set = ( at ) => {
			Object.assign( b.at, at );
			Object.assign( b.to, at );
			draw( b.at );
		};
		draw( b.at );
		return b;
	}
	function tick( now ) {
		const dt = Math.min( 0.032, ( now - last ) / 1000 ) / 4;
		last = now;
		bodies.forEach( ( b ) => {
			let moving = false;
			Object.keys( b.at ).forEach( ( k ) => {
				for ( let i = 0; i < 4; i++ ) {
					b.v[ k ] += ( ( b.to[ k ] - b.at[ k ] ) * b.stiffness - b.v[ k ] * b.damping ) * dt;
					b.at[ k ] += b.v[ k ] * dt;
				}
				if ( Math.abs( b.to[ k ] - b.at[ k ] ) > 0.002 || Math.abs( b.v[ k ] ) > 0.02 ) {
					moving = true;
				}
			} );
			if ( ! moving ) {
				Object.assign( b.at, b.to );
				bodies.delete( b );
			}
			b.draw( b.at );
		} );
		ticking = bodies.size > 0;
		if ( ticking ) {
			requestAnimationFrame( tick );
		}
	}
	const wait = ( ms ) => new Promise( ( done ) => setTimeout( done, calm.matches ? 0 : ms ) );

	// Sound stays off until someone asks for it.
	let audio;
	let loud = false;
	const soundButton = $( '#sound' );
	soundButton.addEventListener( 'click', () => {
		loud = ! loud;
		soundButton.setAttribute( 'aria-pressed', String( loud ) );
		thud();
	} );
	function thud() {
		if ( navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive && ! calm.matches ) {
			navigator.vibrate( 18 );
		}
		if ( ! loud ) {
			return;
		}
		try {
			audio = audio || new AudioContext();
			const t = audio.currentTime;
			const o = audio.createOscillator();
			const g = audio.createGain();
			o.frequency.setValueAtTime( 150, t );
			o.frequency.exponentialRampToValueAtTime( 42, t + 0.12 );
			g.gain.setValueAtTime( 0.32, t );
			g.gain.exponentialRampToValueAtTime( 0.001, t + 0.18 );
			o.connect( g ).connect( audio.destination );
			o.start( t );
			o.stop( t + 0.2 );
		} catch ( e ) {
			// The page works without sound.
		}
	}

	/* ---------- three files, two stamps ---------- */

	const office = $( '#play' );
	const shop = $( '#shop' );
	const said = $( '#said' );
	$( '#awning' ).innerHTML = Array.from( { length: 9 }, ( _, i ) => `<path d="M${ 12 + i * 44 } 70h44v12a22 22 0 0 1-44 0z" fill="${ i % 2 ? '#fff' : '#c4182d' }"/>` ).join( '' );

	const files = THINGS.map( ( thing, i ) => {
		const el = document.createElement( 'button' );
		el.type = 'button';
		el.className = 'file';
		el.innerHTML = `<svg viewBox="0 0 200 236" aria-hidden="true">
			<path class="tab" d="M8 16a8 8 0 0 1 8-8h62l14 18h92a8 8 0 0 1 8 8v60H8z"/>
			<rect class="cover" x="4" y="34" width="192" height="198" rx="7"/>
			<use class="pic" href="#p-${ thing.key }" x="50" y="62" width="100" height="100"/>
			<g class="tape"><path d="M4 190h192"/></g><g class="tape b"><path d="M100 34v156M100 190c-34-34-52 8 0 0 52 8 34-34 0 0M100 190l-20 30M100 190l22 28"/></g>
			<g class="knot"><path d="M4 206h192M4 174h192" fill="none" stroke="#c4182d" stroke-width="11"/><circle cx="100" cy="190" r="17" fill="#c4182d"/></g>
			<g class="ink"></g></svg>`;
		$( '#files' ).append( el );
		const f = { el, thing, answer: null };
		f.body = body( { y: 0, r: [ -2.5, 1, 2.5 ][ i ], s: 1 }, ( p ) => {
			el.style.transform = `translateY(${ p.y }px) rotate(${ p.r }deg) scale(${ 2 - p.s },${ p.s })`;
		}, 240, 11 );
		el.addEventListener( 'click', () => {
			if ( f.answer ) {
				press( stamps[ f.answer === 'yes' ? 'no' : 'yes' ], f );
			} else {
				f.body.kick( { r: 60 } );
				Object.values( stamps ).forEach( ( s ) => s.body.kick( { y: -520 } ) );
			}
		} );
		return f;
	} );
	function label( f ) {
		f.el.setAttribute( 'aria-label', `File: ${ f.thing.name }. ${ f.answer ? 'Stamped ' + f.answer + '. Press to change.' : 'Not stamped, so the shop gets nothing.' }` );
	}
	files.forEach( label );

	const stamps = {};
	[ 'yes', 'no' ].forEach( ( word ) => {
		const el = $( '#stamp-' + word );
		const ink = word === 'yes' ? '#4a2391' : '#c4182d';
		el.innerHTML = `<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M60 4c19 0 28 13 28 27 0 15-12 20-13 35-1 12 3 20 9 28H36c6-8 10-16 9-28C44 51 32 46 32 31 32 17 41 4 60 4z" fill="#7a3b1b"/><path d="M47 16c-7 6-8 18-3 26" fill="none" stroke="#c98a5c" stroke-width="6" stroke-linecap="round"/><rect x="6" y="92" width="108" height="42" rx="6" fill="#1d1a2b"/><rect x="10" y="134" width="100" height="12" rx="3" fill="${ ink }"/><text x="60" y="124">${ word.toUpperCase() }</text></svg>`;
		const s = { word, el, busy: false, art: $( 'svg', el ) };
		s.body = body( { x: 0, y: 0, r: 0 }, ( p ) => {
			el.style.transform = `translate(${ p.x }px,${ p.y }px) rotate(${ p.r }deg)`;
		}, 230, 17 );
		s.squash = body( { s: 1 }, ( p ) => {
			s.art.style.transform = `scale(${ 2 - p.s },${ p.s })`;
		}, 520, 15 );
		stamps[ word ] = s;

		let grab = null;
		el.addEventListener( 'pointerdown', ( e ) => {
			if ( s.busy ) {
				return;
			}
			el.setPointerCapture( e.pointerId );
			// On a phone the stamp rides above the thumb, so the file stays in view.
			grab = { x: e.clientX, y: e.clientY, sx: s.body.at.x, sy: s.body.at.y, far: 0, lift: e.pointerType === 'touch' ? 58 : 0 };
		} );
		el.addEventListener( 'pointermove', ( e ) => {
			if ( ! grab ) {
				return;
			}
			const dx = e.clientX - grab.x;
			const dy = e.clientY - grab.y;
			grab.far = Math.max( grab.far, Math.hypot( dx, dy ) );
			s.body.go( { x: grab.sx + dx, y: grab.sy + dy - ( grab.far > 8 ? grab.lift : 0 ), r: Math.max( -22, Math.min( 22, ( grab.sx + dx - s.body.at.x ) * 0.25 ) ) } );
			aim( grab.far > 8 ? below( s ) : null );
		} );
		el.addEventListener( 'pointerup', () => {
			if ( ! grab ) {
				return;
			}
			const dragged = grab.far > 8;
			grab = null;
			s.dragged = dragged;
			if ( dragged ) {
				const under = below( s );
				aim( null );
				if ( under ) {
					press( s, under );
				} else {
					rest( s );
				}
			}
		} );
		el.addEventListener( 'pointercancel', () => {
			grab = null;
			aim( null );
			rest( s );
		} );
		el.addEventListener( 'click', () => {
			if ( s.dragged ) {
				s.dragged = false;
				return;
			}
			const next = files.find( ( f ) => ! f.answer ) || files.find( ( f ) => f.answer !== word );
			if ( next ) {
				press( s, next );
			} else {
				s.body.kick( { y: -500, r: 160 } );
			}
		} );
	} );

	// The file under a stamp rises to meet it.
	let aimed = null;
	function aim( f ) {
		if ( f === aimed ) {
			return;
		}
		if ( aimed ) {
			aimed.body.go( { y: 0 } );
		}
		aimed = f;
		if ( f ) {
			f.body.go( { y: -14 } );
		}
	}
	function below( s ) {
		// Where the stamp is heading, not where the spring has got to.
		const o = office.getBoundingClientRect();
		const x = o.left + s.body.to.x + s.el.offsetWidth / 2;
		const y = o.top + s.body.to.y + s.el.offsetHeight * 0.8;
		return files.find( ( f ) => {
			const r = f.el.getBoundingClientRect();
			return x > r.left - 14 && x < r.right + 14 && y > r.top - 20 && y < r.bottom + 40;
		} ) || null;
	}

	// On a laptop, Y and N stamp the file in focus, or the next one waiting.
	addEventListener( 'keydown', ( e ) => {
		const word = { y: 'yes', n: 'no' }[ e.key.toLowerCase() ];
		if ( ! word || e.metaKey || e.ctrlKey || e.altKey || e.repeat || office.getBoundingClientRect().bottom < innerHeight * 0.4 ) {
			return;
		}
		const held = files.find( ( f ) => f.el === document.activeElement );
		if ( held ) {
			press( stamps[ word ], held );
		} else {
			stamps[ word ].el.click();
		}
	} );

	function spot( s ) {
		const o = office.getBoundingClientRect();
		const p = $( '#pad' ).children[ s.word === 'yes' ? 0 : 1 ].getBoundingClientRect();
		return { x: p.left - o.left + ( p.width - s.el.offsetWidth ) / 2, y: p.top - o.top - s.el.offsetHeight + 6, r: 0 };
	}
	function rest( s ) {
		s.body.go( spot( s ) );
	}

	async function press( s, f ) {
		if ( s.busy ) {
			return;
		}
		s.busy = true;
		const o = office.getBoundingClientRect();
		const r = f.el.getBoundingClientRect();
		const x = r.left - o.left + ( r.width - s.el.offsetWidth ) / 2;
		const y = r.top - o.top + r.height * 0.62 - s.el.offsetHeight;
		s.body.go( { x, y: y - 70, r: -7 } );
		await wait( 300 );
		s.body.stiffness = 1500;
		s.body.damping = 55;
		s.body.go( { x, y, r: 0 } );
		await wait( 110 );
		thud();
		s.squash.kick( { s: -7 } );
		f.body.kick( { y: 420, s: -2.4, r: ( Math.random() - 0.5 ) * 50 } );
		answer( f, s.word );
		await wait( 170 );
		s.body.stiffness = 230;
		s.body.damping = 17;
		s.body.go( { y: y - 60 } );
		await wait( 160 );
		rest( s );
		s.busy = false;
	}

	function answer( f, word ) {
		const changed = f.answer !== word;
		f.answer = word;
		f.el.dataset.is = word;
		const tilt = ( Math.random() * 16 - 8 ).toFixed( 1 );
		$( '.ink', f.el ).innerHTML = `<g class="mark ${ word }" transform="translate(100 112) rotate(${ tilt })"><path class="paper" d="M-80-44H80V44H-80z"/><g filter="url(#ink)"><rect x="-70" y="-35" width="140" height="70" rx="9"/><text y="22">${ word.toUpperCase() }</text></g></g>`;
		label( f );
		const pane = $( `.pane[data-k=${ f.thing.key }]`, shop );
		if ( word === 'yes' && changed ) {
			fly( f, pane );
		} else {
			pane.classList.toggle( 'lit', word === 'yes' );
		}
		const known = files.filter( ( g ) => g.answer === 'yes' ).map( ( g ) => g.thing.name );
		shop.setAttribute( 'aria-label', known.length ? 'The shop now knows: ' + known.join( ', ' ) : 'The shop knows nothing about you' );
		if ( files.every( ( g ) => g.answer ) ) {
			$( '#say' ).textContent = [ 'It knows nothing.', 'It knows one thing.', 'It knows two things.', 'It knows it all.' ][ known.length ];
			$( '#next' ).hidden = false;
		}
		said.textContent = `${ f.thing.name }: ${ word }. ` + shop.getAttribute( 'aria-label' );
	}

	function fly( f, pane ) {
		if ( calm.matches ) {
			pane.classList.add( 'lit' );
			return;
		}
		const o = office.getBoundingClientRect();
		const a = f.el.getBoundingClientRect();
		const b = $( 'circle', pane ).getBoundingClientRect();
		const from = { x: a.left - o.left + a.width / 2 - 30, y: a.top - o.top + a.height * 0.45 - 30 };
		const to = { x: b.left - o.left + b.width / 2 - 30, y: b.top - o.top + b.height / 2 - 30 };
		const bit = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
		bit.setAttribute( 'class', 'flying' );
		bit.innerHTML = `<use href="#p-${ f.thing.key }"/>`;
		office.append( bit );
		bit.animate( [
			{ transform: `translate(${ from.x }px,${ from.y }px) scale(1.4)` },
			{ transform: `translate(${ ( from.x + to.x ) / 2 }px,${ Math.min( from.y, to.y ) - 60 }px) scale(1.2) rotate(-14deg)`, offset: 0.55 },
			{ transform: `translate(${ to.x }px,${ to.y }px) scale(.8)` },
		], { duration: 620, easing: 'cubic-bezier(.4,0,.4,1)' } ).finished.then( () => {
			bit.remove();
			if ( f.answer === 'yes' ) {
				pane.classList.add( 'lit' );
			}
		} );
	}

	function place() {
		Object.values( stamps ).forEach( ( s ) => ! s.busy && s.body.set( spot( s ) ) );
	}
	place();
	addEventListener( 'resize', place );
	addEventListener( 'load', place );
	if ( document.fonts ) {
		document.fonts.ready.then( place );
	}

	/* ---------- the owner's desk beside the real plugin ---------- */

	const lamps = {};
	THINGS.forEach( ( thing ) => {
		const el = document.createElement( 'div' );
		el.className = 'lamp';
		el.setAttribute( 'role', 'img' );
		el.innerHTML = `<svg viewBox="0 0 110 190" aria-hidden="true"><path d="M55 -40V74" stroke="#1d1a2b" stroke-width="5"/><circle class="glow" cx="55" cy="128" r="72"/><path d="M38 70h34v20H38z" fill="#1d1a2b"/><circle class="bulb" cx="55" cy="130" r="46" stroke="#1d1a2b" stroke-width="5"/><use href="#p-${ thing.key }" x="29" y="104" width="52" height="52"/></svg>`;
		$( '#lamps' ).append( el );
		const lamp = { el, swing: body( { r: 0 }, ( p ) => {
			el.style.transform = `rotate(${ p.r }deg)`;
		}, 60, 3 ) };
		lamp.set = ( on ) => {
			if ( el.classList.toggle( 'on', on ) !== lamp.was ) {
				lamp.was = on;
				lamp.swing.kick( { r: on ? 70 : -45 } );
			}
			el.setAttribute( 'aria-label', `Tracker for ${ thing.name }: ${ on ? 'running' : 'waiting' }` );
		};
		lamp.was = false;
		lamp.set( false );
		el.addEventListener( 'pointerdown', () => lamp.swing.kick( { r: 90 } ) );
		lamps[ thing.key ] = lamp;
	} );

	function drop( el, from ) {
		const b = body( { y: from }, ( p ) => {
			el.style.transform = `translateY(${ p.y }px)`;
		}, 190, 15 );
		b.go( { y: 0 } );
	}

	const live = $( '#live' );
	const letter = $( '#letter' );
	let pending = null;
	let went = false;
	addEventListener( 'message', ( e ) => {
		if ( e.origin !== location.origin || e.source !== live.contentWindow || ! e.data || ! e.data.dpdpDemo ) {
			return;
		}
		const m = e.data;
		if ( m.ready ) {
			clearTimeout( late );
			waiting.hidden = true;
			if ( location.hash === '#data' && ! went ) {
				went = true;
				$( '[data-view=mine]', live.contentDocument ).click();
				$( '#real' ).scrollIntoView();
			}
		}
		if ( m.ran && lamps[ m.ran ] ) {
			lamps[ m.ran ].set( true );
		}
		if ( m.consent ) {
			const row = document.createElement( 'li' );
			row.innerHTML = `<time>${ new Date().toTimeString().slice( 0, 5 ) }</time>` + THINGS.map( ( t ) => {
				const yes = m.consent[ t.key ] === true;
				return `<span class="chip ${ yes ? 'yes' : 'no' }" role="img" aria-label="${ t.name }: ${ yes ? 'yes' : 'no' }"><svg><use href="#p-${ t.key }"/></svg></span>`;
			} ).join( '' );
			$( '#book' ).prepend( row );
			while ( $( '#book' ).children.length > 12 ) {
				$( '#book' ).lastChild.remove();
			}
			drop( row, -57 );
		}
		if ( m.request ) {
			pending = m;
			letter.hidden = false;
			drop( letter, -260 );
		}
	} );
	// A withdrawn yes reloads the shop, and every tracker starts from off again.
	live.addEventListener( 'load', () => {
		live.contentWindow.addEventListener( 'pagehide', () => Object.values( lamps ).forEach( ( l ) => l.set( false ) ) );
	} );

	const waiting = $( '#wait' );
	const retry = $( '#retry' );
	let late;
	function openShop() {
		$( 'p', waiting ).textContent = 'Opening the shop';
		retry.hidden = true;
		clearTimeout( late );
		late = setTimeout( () => {
			$( 'p', waiting ).textContent = 'The shop did not open.';
			retry.hidden = false;
		}, 9000 );
		live.src = 'shop.html';
	}
	retry.addEventListener( 'click', openShop );
	// The shop starts fresh, even if its pop-up was answered on another page.
	document.cookie = 'dpdp_desk=; max-age=0; path=' + location.pathname.replace( /[^/]*$/, '' );
	openShop(); // Called last, so no message from the shop is missed.


	letter.addEventListener( 'click', () => {
		letter.hidden = true;
		const verbs = { erasure: 'Erase', access: 'Show', correction: 'Fix', nomination: 'Nominate', grievance: 'Complaint' };
		const slip = document.createElement( 'div' );
		slip.className = 'request';
		const what = document.createElement( 'span' );
		what.textContent = `${ verbs[ pending.request ] || 'Request' }, ${ pending.ref }`;
		slip.innerHTML = '<b>30</b><span>days left</span>';
		slip.append( what );
		$( '#tray' ).replaceChildren( slip );
		drop( slip, -150 );
		thud();
	} );
}() );
