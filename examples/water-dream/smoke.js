// Run from the repository root with the project's Puppeteer installation.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import puppeteer from 'puppeteer';
import { createServer } from '../../utils/server.js';

const server = createServer();
server.listen( 0, '127.0.0.1' );
await once( server, 'listening' );
const url = `http://127.0.0.1:${ server.address().port }/examples/water-dream/`;
const errors = [];
let browser;

try {

	browser = await puppeteer.launch( { args: [ '--enable-unsafe-swiftshader', '--use-angle=swiftshader' ] } );
	const page = await browser.newPage();
	page.on( 'pageerror', error => errors.push( error.message ) );
	page.on( 'response', r => {

		if ( r.status() >= 400 ) errors.push( r.url() );

	} );

	async function open( query, mode ) {

		await page.goto( url + query, { waitUntil: 'domcontentloaded' } );
		if ( mode ) await page.waitForSelector( `#stage[data-intro="${ mode }"] canvas`, { timeout: 30000 } );
		else await page.waitForSelector( '#home.entering' );

	}

	async function home() {

		await page.waitForSelector( '#home:not([hidden]) .primary', { visible: true } );
		assert.ok( await page.evaluate( () => document.documentElement.scrollWidth <= innerWidth ) );

	}

	await page.setViewport( { width: 544, height: 340 } );
	await open( '?quality=low', 'full' );
	await page.focus( '#skip' );
	await page.keyboard.press( 'Enter' );
	await home();
	assert.equal( await page.evaluate( () => document.activeElement.tagName ), 'H1' );
	await page.click( '#pause' );
	assert.equal( await page.$eval( '#pause', button => button.getAttribute( 'aria-label' ) ), 'Resume motion' );
	await page.click( '#replay' );
	await page.waitForSelector( '#skip', { visible: true } );
	await home();
	assert.equal( await page.$$eval( 'canvas', nodes => nodes.length ), 1 );

	await open( '?quality=low', 'short' );
	await home();
	await page.click( 'main .primary' );
	await page.waitForSelector( '#work:target' );
	await page.keyboard.press( 'Escape' );
	await page.waitForSelector( '#home:not([inert])' );

	await page.setViewport( { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } );
	await page.emulateMediaFeatures( [ { name: 'prefers-reduced-motion', value: 'reduce' } ] );
	await open( '?intro=full', 'reduced' );
	await home();
	assert.ok( await page.$eval( '#intro', node => node.hidden ) );
	assert.ok( await page.$eval( 'canvas', canvas => canvas.width <= 390 * 1.35 ) );
	await page.tap( '.secondary' );
	await page.waitForSelector( '#studio:target' );
	await page.tap( '#studio .close' );
	await page.waitForSelector( '#home:not([inert])' );

	for ( const reason of [ 'asset', 'webgl' ] ) {

		await open( '?fail=' + reason );
		await home();
		assert.equal( await page.$( 'canvas' ), null );
		await page.tap( 'main .primary' );
		await page.waitForSelector( '#work:target' );

	}

	assert.deepEqual( errors, [] );
	console.log( 'Stillwater — playback, navigation, keyboard, portrait, motion and fallbacks passed.' );

} finally {

	await browser?.close();
	server.close();

}
