// Plays the real pages and photographs them for the Product, About and How it's made pages.
// WP=folder with the WordPress screenshots, CWEBP or ffmpeg on the path.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
const { chromium } = createRequire( import.meta.url )( process.env.PW || 'playwright' );
const root = new URL( '..', import.meta.url ).pathname;
const tmp = mkdtempSync( join( tmpdir(), 'desk-' ) );
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer( ( q, r ) => {
	try {
		const f = root + q.url.split( '?' )[ 0 ];
		const body = readFileSync( f );
		r.writeHead( 200, { 'Content-Type': types[ extname( f ) ] || 'application/octet-stream' } );
		r.end( body );
	} catch {
		r.writeHead( 404 ).end();
	}
} ).listen( 0 );
const at = ( p ) => `http://localhost:${ server.address().port }/${ p }`;
const webp = ( png, name, filter = 'null' ) => execFileSync( 'ffmpeg', [ '-v', 'error', '-y', '-i', png, '-vf', filter, '-c:v', 'libwebp', '-quality', '86', `${ root }/pictures/${ name }.webp` ] );
const browser = await chromium.launch();

async function desk( name, size ) {
	const page = await browser.newPage( size );
	const shot = async ( n ) => {
		const f = join( tmp, `${ n }${ name }.png` );
		await page.screenshot( { path: f } );
		webp( f, n + name );
	};
	await page.route( 'https://**', ( r ) => r.abort() );
	await page.goto( at( 'play.html' ) );
	await page.waitForFunction( () => document.querySelector( '#wait' ).hidden );
	await page.click( '#stamp-yes' );
	await page.waitForTimeout( 1400 );
	await page.click( '#stamp-no' );
	await page.waitForTimeout( 470 ); // The stamp is down.
	await shot( 'do' );
	const shop = page.frameLocator( '#live' );
	const pair = () => page.evaluate( () => ( innerWidth > 760 ? document.querySelector( '.pair' ) : document.querySelector( '.lamps' ) ).scrollIntoView( { block: 'start' } ) );
	await pair();
	await shop.getByText( 'Count visits' ).click();
	await shop.getByText( 'Save my choices' ).click();
	await page.waitForTimeout( 2500 );
	await pair();
	await shot( 'see' );
	await shop.getByRole( 'button', { name: 'My data' } ).click();
	await shop.getByText( 'Send request' ).click();
	await page.waitForTimeout( 900 );
	await page.click( '#letter' );
	await page.waitForTimeout( 1500 );
	await page.evaluate( () => document.querySelector( innerWidth > 760 ? '.pair' : '#tray' ).scrollIntoView( { block: innerWidth > 760 ? 'start' : 'end' } ) );
	await shot( 'erase' );
	await page.close();
}
await Promise.all( [ desk( '', { viewport: { width: 1280, height: 800 } } ), desk( '-phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } ) ] );

const page = await browser.newPage( { viewport: { width: 380, height: 380 }, deviceScaleFactor: 2 } );
const shot = async ( name ) => {
	await page.screenshot( { path: join( tmp, name + '.png' ) } );
	webp( join( tmp, name + '.png' ), name );
};
await page.goto( at( 'shop.html' ) );
await page.addStyleTag( { content: 'main,header{visibility:hidden}.dpdp-banner{inset:8px!important;width:auto!important}' } );
await page.waitForTimeout( 300 );
await shot( 'in-banner' );
await shot( 'parts' );
const pins = await page.evaluate( () => [ 'input', 'label:nth-child(2) span span', '.dpdp-actions button:nth-child(2)', '.dpdp-actions button:nth-child(3)' ].map( ( s, i ) => {
	const b = document.querySelector( '.dpdp-banner ' + s ).getBoundingClientRect();
	return [ ( i ? b.right + ( i === 1 ? 14 : 12 ) : b.left - 6 ) / innerWidth * 100, ( b.top + b.height / 2 ) / innerHeight * 100 ];
} ) );
writeFileSync( process.env.PINS || join( tmp, 'pins.json' ), JSON.stringify( pins ) );
await page.goto( at( 'shop.html' ) );
await page.evaluate( () => document.querySelector( '[data-view=mine]' ).click() );
await page.addStyleTag( { content: '.dpdp-banner{display:none}header{display:none}' } );
await page.evaluate( () => scrollTo( 0, document.querySelector( '.dpdp-notice' )  .offsetTop - 14 ) );
await shot( 'in-notice' );
await page.close();
if ( process.env.WP ) {
	webp( `${ process.env.WP }/screenshot-3.png`, 'in-settings', 'crop=760:760:160:36' );
	webp( `${ process.env.WP }/screenshot-4.png`, 'in-checklist', 'crop=760:760:160:36' );
}

// The three folders on Home: each page's own first toy, in use.
const wide = await browser.newPage( { viewport: { width: 1280, height: 800 } } );
await wide.route( 'https://**', ( r ) => r.abort() );
const clip = async ( name, a, b ) => {
	const box = await wide.evaluate( ( [ p, q ] ) => {
		const x = document.querySelector( p ).getBoundingClientRect();
		const y = document.querySelector( q ).getBoundingClientRect();
		return { x: x.left, y: Math.min( x.top, y.top ), width: y.right - x.left, height: Math.max( x.bottom, y.bottom ) - Math.min( x.top, y.top ) };
	}, [ a, b ] );
	const f = join( tmp, name + '.png' );
	await wide.screenshot( { path: f, clip: box } );
	webp( f, name, name !== 'tile-product' ? `scale=640:430:force_original_aspect_ratio=decrease,pad=640:430:(ow-iw)/2:(oh-ih)/2:${ name === 'tile-made' ? 'white' : '0xd3e8e6' }` : 'scale=640:430:force_original_aspect_ratio=increase,crop=640:430:(iw-ow)/2:0' );
};
await wide.goto( at( 'product.html' ) );
await wide.click( '#open' );
await wide.waitForTimeout( 2200 );
await clip( 'tile-product', '#bare', '#held' );
await wide.goto( at( 'about.html' ) );
await wide.waitForTimeout( 900 );
await clip( 'tile-about', '#sly .pop', '#ours .screen' );
await wide.goto( at( 'made.html' ) );
await wide.waitForTimeout( 700 );
await wide.frameLocator( '#lab iframe' ).getByText( 'Count visits' ).click();
await wide.frameLocator( '#lab iframe' ).getByText( 'Save my choices' ).click();
await wide.waitForTimeout( 700 );
await clip( 'tile-made', '#tags', '#tags' );
await browser.close();
server.close();
