import { createSound } from './sound.js';

const find = selector => document.querySelector( selector );
const home = find( '#home' );
const intro = find( '#intro' );
const skip = find( '#skip' );
const pause = find( '#pause' );
const replay = find( '#replay' );
const sound = find( '#sound' );
const query = new URLSearchParams( location.search );
const motion = matchMedia( '(prefers-reduced-motion: reduce)' );
const sessionKey = 'stillwater:visited:v1';
const rememberVisit = query.get( 'remember' ) !== 'off' && ! query.has( 'intro' );
const events = new AbortController();
const options = { signal: events.signal };
const audio = createSound();
let app;
let previousLink;
let stopped = false;
let visited = false;

try {

	visited = rememberVisit && sessionStorage.getItem( sessionKey ) === 'yes';

} catch { /* Storage is optional in private browsing. */ }

function reduced() {

	return motion.matches || query.get( 'intro' ) === 'reduced';

}

function panel() {

	return [ '#work', '#studio' ].includes( location.hash ) ? find( location.hash ) : null;

}

function syncPanel() {

	const section = panel();
	home.inert = !! section;
	if ( section ) {

		finish();
		section.focus( { preventScroll: true } );

	} else if ( previousLink ) {

		previousLink.focus( { preventScroll: true } );

	}

}

function setMotion( paused ) {

	stopped = paused;
	app?.pause( paused );
	pause.setAttribute( 'aria-label', paused ? 'Resume motion' : 'Pause motion' );
	pause.querySelector( 'path' ).setAttribute( 'd', paused ? 'M8 5l10 7-10 7z' : 'M9 6v12m6-12v12' );

}

function begin() {

	home.hidden = true;
	home.classList.remove( 'entering' );
	intro.hidden = false;

}

function reveal() {

	const focus = document.activeElement === skip;
	intro.hidden = true;
	home.hidden = false;
	document.body.classList.remove( 'loading' );
	home.classList.add( 'entering' );
	if ( focus ) find( 'h1' ).focus( { preventScroll: true } );

}

function finish() {

	if ( ! intro.hidden ) {

		try {

			app?.finish();

		} catch ( error ) {

			return fail( error );

		}

		reveal();

	}

}

function fail( error ) {

	console.warn( 'Stillwater is using its static view.', error );
	app?.dispose();
	app = null;
	document.body.classList.remove( 'loading' );
	find( 'footer' ).hidden = true;
	find( '#stage' ).replaceChildren();
	reveal();

}

async function load() {

	const request = query.get( 'intro' );
	let mode = visited ? 'short' : 'full';
	if ( [ 'full', 'short' ].includes( request ) ) mode = request;
	if ( reduced() || panel() ) mode = 'reduced';
	document.documentElement.classList.remove( 'pending' );
	if ( mode !== 'reduced' ) {

		document.body.classList.toggle( 'loading', mode === 'full' );
		begin();

	}

	const progress = find( 'progress' );
	const deadline = setTimeout( finish, 12000 );

	try {

		if ( query.get( 'fail' ) === 'webgl' ) throw new Error( 'Simulated WebGL failure' );
		const { createExperience } = await import( './experience.js' );
		progress.value = 1;
		app = await createExperience( find( '#stage' ), query, audio, progress, reveal, fail );
		if ( events.signal.aborted ) return app.dispose();

		document.body.classList.remove( 'loading' );
		progress.hidden = true;
		if ( reduced() ) find( '#stage' ).classList.add( 'still' );
		find( 'footer' ).hidden = false;
		setMotion( reduced() );
		replay.hidden = reduced();
		app.start( intro.hidden ? 'reduced' : mode );
		try {

			if ( rememberVisit ) sessionStorage.setItem( sessionKey, 'yes' );

		} catch { /* Continue without recording the visit. */ }

	} catch ( error ) {

		fail( error );

	} finally {

		clearTimeout( deadline );

	}

}

skip.onclick = finish;
pause.onclick = () => setMotion( ! stopped );
replay.onclick = () => {

	begin();
	skip.focus( { preventScroll: true } );
	setMotion( false );
	try {

		app.start( 'full' );

	} catch ( error ) {

		fail( error );

	}

};

sound.hidden = ! window.AudioContext;
sound.onclick = async () => {

	try {

		const enabled = await audio.toggle();
		sound.setAttribute( 'aria-pressed', String( enabled ) );
		sound.querySelector( 'span' ).textContent = enabled ? 'Sound on' : 'Sound off';

	} catch {

		sound.hidden = true;
		audio.dispose();

	}

};

motion.addEventListener( 'change', () => {

	replay.hidden = reduced();
	if ( reduced() ) finish();
	setMotion( reduced() );

}, options );

home.addEventListener( 'click', event => {

	const link = event.target.closest( 'a' );
	if ( link ) previousLink = link;

}, options );
window.addEventListener( 'hashchange', syncPanel, options );
window.addEventListener( 'keydown', event => {

	if ( event.key !== 'Escape' ) return;
	if ( panel() ) location.hash = 'home';
	else finish();

}, options );
document.addEventListener( 'visibilitychange', () => audio.hide( document.hidden ), options );
window.addEventListener( 'pagehide', event => {

	if ( event.persisted ) return;
	events.abort();
	app?.dispose();
	audio.dispose();

}, options );

syncPanel();
load();
