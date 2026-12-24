// Home, Product, About and How it's made at six sizes, and every toy on them by mouse, touch and keyboard.
const { chromium } = require( process.env.PW || 'playwright' );
const { execFileSync } = require( 'child_process' );
const http = require( 'http' );
const fs = require( 'fs' );
const path = require( 'path' );
const assert = require( 'assert' );
const root = path.join( __dirname, '..' );
execFileSync( 'node', [ path.join( root, 'tools/stamp.mjs' ), '--check' ], { stdio: 'inherit' } );
const types = { '.html': 'text/html', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer( ( q, r ) => fs.readFile( path.join( root, q.url.split( '?' )[ 0 ].replace( /\/$/, '/index.html' ) ), ( e, d ) => {
	r.writeHead( e ? 404 : 200, { 'Content-Type': types[ path.extname( q.url.split( '?' )[ 0 ] ) ] || 'text/html' } );
	r.end( d );
} ) );
const PAGES = [ '', 'product.html', 'about.html', 'made.html' ];
const SIZES = [ [ 1440, 900 ], [ 1280, 680 ], [ 820, 1180 ], [ 390, 844 ], [ 360, 640 ], [ 320, 568 ], [ 740, 360 ] ];
const wait = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

async function open( browser, w, h, file, errors ) {
	const touch = w <= 820;
	const context = await browser.newContext( { viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' } );
	if ( process.env.SIGNATURE ) {
		await context.route( 'https://amogh-code.github.io/signature.js', ( r ) => r.fulfill( { path: process.env.SIGNATURE, contentType: 'text/javascript' } ) );
	}
	const page = await context.newPage();
	page.setDefaultTimeout( 8000 );
	page.on( 'pageerror', ( e ) => errors.push( `${ w } ${ file }: ${ e.message }` ) );
	page.on( 'response', ( r ) => r.status() > 399 && errors.push( `${ r.status() } ${ r.url() }` ) );
	await page.goto( `http://localhost:${ server.address().port }/${ file }` );
	await page.waitForTimeout( 300 );
	return page;
}

// Scrolls the whole page, watching for anything wider than the screen.
async function layout( browser, w, h, file, errors ) {
	const page = await open( browser, w, h, file, errors );
	const where = `${ w }x${ h } ${ file || 'home' }`;
	const start = await page.locator( file || h < 480 ? '.begin' : '#go' ).boundingBox();
	if ( start.x < 0 || start.x + start.width > w || start.y + start.height > h ) {
		errors.push( `${ where }: Start is off screen ${ JSON.stringify( start ) }` );
	}
	const wide = await page.evaluate( async ( real ) => {
		const bad = new Set();
		for ( let y = 0; y < document.documentElement.scrollHeight; y += 260 ) {
			scrollTo( { top: y, behavior: 'instant' } );
			await new Promise( ( r ) => setTimeout( r, 40 ) );
			if ( document.documentElement.scrollWidth > real || innerWidth > real ) {
				bad.add( `width ${ document.documentElement.scrollWidth } at ${ y }` );
			}
		}
		document.querySelectorAll( 'h1,h2,h3,p,li,figcaption,button,.tabs a,.go,summary,dt,dd' ).forEach( ( el ) => {
			const b = el.getBoundingClientRect();
			if ( b.width && ! el.closest( '.folders,.rail' ) && ( b.left < -1 || b.right > real + 1 ) ) {
				bad.add( `off the side: ${ el.textContent.trim().slice( 0, 30 ) }` );
			}
			if ( b.width && real <= 820 && el.matches( 'button,.tabs a,.go,summary' ) && b.height < 40 ) {
				bad.add( `small button: ${ el.textContent.trim().slice( 0, 30 ) } ${ b.height }` );
			}
		} );
		return [ ...bad ];
	}, w );
	wide.forEach( ( x ) => errors.push( `${ where }: ${ x }` ) );
	await page.waitForTimeout( 400 );
	const lost = await page.evaluate( () => [ ...document.images ].filter( ( i ) => ! i.closest( '.rail' ) && ( ! i.complete || ! i.naturalWidth ) ).map( ( i ) => i.src ) );
	lost.forEach( ( x ) => errors.push( `${ where }: picture missing ${ x }` ) );
	if ( process.env.SHOTS ) {
		await page.evaluate( () => scrollTo( { top: 0, behavior: 'instant' } ) );
		await page.waitForTimeout( 500 );
		await page.screenshot( { path: `${ process.env.SHOTS }/t-${ w }-${ ( file || 'home' ).replace( '.html', '' ) }.png` } );
	}
	await page.context().close();
}

async function toys( browser, w, h, errors ) {
	const press = ( l ) => ( w <= 820 ? l.tap() : l.click() );
	const centre = ( page, s ) => page.evaluate( ( q ) => document.querySelector( q ).scrollIntoView( { block: 'center', behavior: 'instant' } ), s );
	const words = ( page, s, re ) => page.waitForFunction( ( [ q, r ] ) => new RegExp( r ).test( document.querySelector( q ).textContent ), [ s, re ] );

	let page = await open( browser, w, h, 'product.html', errors );
	await press( page.locator( '#open' ) );
	await words( page, '#after', 'Three were running' );
	assert.equal( await page.innerText( '#bare .count b' ), '3' );
	assert.equal( await page.innerText( '#held .count b' ), '0', 'the plugin holds all three' );
	await wait( 900 ); // The shutters are up.
	if ( w > 760 ) {
		const shop = page.frameLocator( '#held iframe' );
		await shop.getByText( 'Count visits' ).click();
		await shop.getByText( 'Save my choices' ).click();
		await words( page, '#after', 'yes to 1' );
		await words( page, '#held .count b', '^1$' );
	} else {
		await wait( 900 );
		await centre( page, '#held .screen' );
		await wait( 300 );
		await page.locator( '.tap' ).tap();
		await page.waitForURL( '**/play.html#real' );
	}
	await page.context().close();

	page = await open( browser, w, h, 'about.html', errors );
	await centre( page, '.pop' );
	await press( page.locator( '.pop .yes' ) );
	await words( page, '.pop', 'said yes to everything' );
	await press( page.locator( '.pop button' ) );
	await press( page.locator( '.pop .faint' ) );
	for ( let i = 0; i < 3; i++ ) {
		await press( page.locator( '.pop input' ).nth( i ) );
	}
	await press( page.locator( '.pop .faint' ) );
	assert.equal( ( await page.innerText( '#sly .clicks' ) ).replace( /\s+/g, ' ' ), '5 clicks to say no' );
	await centre( page, '#ours .screen' );
	await wait( 300 );
	await press( page.frameLocator( '#ours iframe' ).getByText( 'Reject all' ) );
	await words( page, '#ours .clicks', '^1 click to say no' );
	await page.context().close();

	page = await open( browser, w, h, 'made.html', errors );
	assert.equal( await page.locator( '.tags li:not(.ran)' ).count(), 3, 'all held at first' );
	const lab = page.frameLocator( '#lab iframe' );
	await centre( page, '#lab' );
	await wait( 200 );
	await press( lab.getByText( 'Accept all' ) );
	await words( page, '#timer', 'ms after your yes' );
	assert.equal( await page.locator( '.tags .ran' ).count(), 3 );
	await press( lab.getByText( 'Privacy choices' ) );
	await press( lab.getByText( 'Reject all' ) );
	await words( page, '#timer', 'held again' );
	assert.equal( await page.locator( '.tags .ran' ).count(), 0 );
	for ( const s of await page.locator( 'summary' ).all() ) {
		await s.focus();
		await page.keyboard.press( 'Enter' );
	}
	assert.equal( await page.locator( 'details[open]' ).count(), 3 );
	await page.context().close();
	console.log( 'ok toys', w );
}

// Every link inside the site leads somewhere.
async function links( browser, errors ) {
	const page = await open( browser, 1280, 800, '', errors );
	for ( const file of [ ...PAGES, 'play.html' ] ) {
		await page.goto( `http://localhost:${ server.address().port }/${ file }` );
		for ( const href of await page.$$eval( 'a[href]', ( all ) => all.map( ( a ) => a.href ).filter( ( u ) => u.startsWith( location.origin ) ) ) ) {
			const r = await page.request.get( href );
			assert.equal( r.status(), 200, href );
			const id = href.split( '#' )[ 1 ];
			if ( id && id !== 'data' ) {
				assert.ok( ( await r.text() ).includes( `id="${ id }"` ), href );
			}
		}
	}
	await page.context().close();
	console.log( 'ok links' );
}

server.listen( 0, async () => {
	const browser = await chromium.launch();
	const errors = [];
	try {
		for ( const [ w, h ] of SIZES ) {
			await Promise.all( PAGES.map( ( p ) => layout( browser, w, h, p, errors ) ) );
		}
		await Promise.all( [ toys( browser, 1280, 720, errors ), toys( browser, 390, 844, errors ), links( browser, errors ) ] );
	} catch ( e ) {
		errors.push( e.stack );
	}
	errors.forEach( ( e ) => console.error( 'FAIL', e ) );
	process.exitCode = errors.length ? 1 : 0;
	console.log( errors.length ? `${ errors.length } problems` : 'ok all sizes' );
	await browser.close();
	server.close();
} );
