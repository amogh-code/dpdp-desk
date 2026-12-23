// Opens the page the way a visitor would and checks what they can do.
const { chromium } = require( process.env.PW || 'playwright' );
const http = require( 'http' );
const fs = require( 'fs' );
const path = require( 'path' );
const assert = require( 'assert' );
const root = path.join( __dirname, '..' );
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer( ( q, r ) => {
	const f = path.join( root, decodeURIComponent( q.url.split( '?' )[ 0 ] ).replace( /\/$/, '/index.html' ) );
	fs.readFile( f, ( e, d ) => {
		r.writeHead( e ? 404 : 200, { 'Content-Type': types[ path.extname( f ) ] || 'application/octet-stream' } );
		r.end( d );
	} );
} );

async function run( browser, name, options ) {
	if ( process.env.ONLY && process.env.ONLY !== name ) {
		return;
	}
	const context = await browser.newContext( options );
	const page = await context.newPage();
	page.setDefaultTimeout( 8000 );
	const errors = [];
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	if ( process.env.SIGNATURE ) {
		const body = fs.readFileSync( process.env.SIGNATURE, 'utf8' );
		await context.route( 'https://amogh-code.github.io/**', ( r ) => ( r.request().url().endsWith( 'signature.js' ) ? r.fulfill( { body, contentType: 'text/javascript' } ) : r.abort() ) );
	}
	await page.goto( `http://localhost:${ server.address().port }/` );
	const is = ( i ) => page.locator( '.file' ).nth( i ).getAttribute( 'data-is' );
	const until = ( i, word ) => page.waitForFunction( ( [ n, w ] ) => document.querySelectorAll( '.file' )[ n ].dataset.is === w, [ i, word ] );
	const lit = ( k ) => page.locator( `.pane.lit[data-k=${ k }]` ).count();
	await page.waitForTimeout( 500 );

	assert.equal( await is( 0 ), null, 'nothing is answered for you' );
	await page.click( '#stamp-yes' );
	await until( 0, 'yes' );
	await page.waitForTimeout( 1300 );
	assert.equal( await lit( 'visits' ), 1, 'a yes lights the window' );
	const s = await page.locator( '#stamp-no' ).boundingBox();
	const f = await page.locator( '.file' ).nth( 2 ).boundingBox();
	await page.mouse.move( s.x + s.width / 2, s.y + s.height / 2 );
	await page.mouse.down();
	await page.mouse.move( f.x + f.width / 2, f.y + f.height / 2, { steps: 12 } );
	await page.waitForTimeout( 500 );
	await page.mouse.up();
	await until( 2, 'no' );
	assert.equal( await is( 1 ), null, 'dragging stamps only the file under it' );
	await page.waitForTimeout( 1200 );
	await page.locator( '.file' ).nth( 0 ).click();
	await until( 0, 'no' );
	assert.equal( await lit( 'visits' ), 0, 'taking back a yes darkens the window' );
	await page.waitForTimeout( 1000 );
	await page.focus( '#stamp-yes' );
	await page.keyboard.press( 'Enter' );
	await until( 1, 'yes' );

	const shop = page.frameLocator( '#live' );
	await page.locator( '.phone' ).evaluate( ( el ) => el.scrollIntoView( { block: 'center' } ) );
	await page.waitForTimeout( 400 );
	if ( process.env.SHOTS ) {
		await page.screenshot( { path: `${ process.env.SHOTS }/${ name }.png` } );
	}
	const on = () => page.locator( '.lamp.on' ).count();
	assert.equal( await on(), 0, 'trackers wait' );
	await shop.getByText( 'Count visits' ).click();
	await shop.getByText( 'Save my choices' ).click();
	await page.waitForFunction( () => document.querySelectorAll( '.lamp.on' ).length === 1 );
	assert.equal( await page.locator( '#book li' ).count(), 1, 'the choice is logged' );
	await shop.getByText( 'Privacy choices' ).click();
	await shop.getByText( 'Reject all' ).click();
	await page.waitForFunction( () => document.querySelectorAll( '.lamp.on' ).length === 0 );
	await page.waitForTimeout( 500 );
	assert.equal( await on(), 0, 'withdrawing stops the tracker' );
	assert.equal( await page.locator( '#book li' ).count(), 2 );
	await shop.getByRole( 'button', { name: 'My data' } ).click();
	await shop.getByText( 'Send request' ).click();
	await page.click( '#letter' );
	assert.match( await page.locator( '.request' ).innerText(), /30[\s\S]*Erase, DP-/, 'a confirmed request reaches the desk' );

	assert.equal( await page.evaluate( () => document.documentElement.scrollWidth > innerWidth ), false, 'no sideways scroll' );
	if ( process.env.SIGNATURE ) {
		assert.equal( await page.locator( '#amogh-signature' ).count(), 1 );
		assert.equal( await page.locator( 'now-you-know p' ).count(), 3 );
	}
	assert.deepEqual( errors, [] );
	await context.close();
	console.log( 'ok', name );
}

server.listen( 0, async () => {
	const browser = await chromium.launch();
	try {
		await Promise.all( [
			run( browser, 'laptop', { viewport: { width: 1366, height: 768 } } ),
			run( browser, 'phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } ),
			run( browser, 'small phone', { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true } ),
			run( browser, 'reduced motion', { viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' } ),
		] );
	} catch ( e ) {
		console.error( 'FAIL', e.stack );
		process.exitCode = 1;
	}
	await browser.close();
	server.close();
} );
