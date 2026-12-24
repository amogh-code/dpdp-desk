// Puts a fingerprint on every local script and style address, so a returning browser never mixes old files with new pages.
// node tools/stamp.mjs          writes them
// node tools/stamp.mjs --check  fails if one is out of date
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL( '../', import.meta.url );
const read = ( f ) => readFileSync( new URL( f, root ), 'utf8' );
const mark = ( text ) => createHash( 'sha256' ).update( text ).digest( 'hex' ).slice( 0, 8 );
const stale = [];
// The desk and the pages open shop.html and unasked.html by name; those two carry their own fingerprints.
for ( const page of readdirSync( root ).filter( ( f ) => f.endsWith( '.html' ) ) ) {
	const before = read( page );
	const after = before.replace( /((?:src|href)=")((?:demo|plugin)\/[^"?]+\.(?:js|css))(?:\?v=\w+)?"/g, ( _, start, file ) => `${ start }${ file }?v=${ mark( read( file ) ) }"` );
	if ( after !== before ) {
		stale.push( page );
		if ( ! process.argv.includes( '--check' ) ) {
			writeFileSync( new URL( page, root ), after );
		}
	}
}
if ( process.argv.includes( '--check' ) && stale.length ) {
	console.error( 'Run node tools/stamp.mjs. Out of date:', stale.join( ', ' ) );
	process.exit( 1 );
}
console.log( stale.length ? `stamped ${ stale.join( ', ' ) }` : 'all stamps match' );
