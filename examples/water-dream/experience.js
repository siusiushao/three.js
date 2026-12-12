import {
	Color, DirectionalLight, FogExp2, HemisphereLight, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer
} from 'three';
import { createGarden } from './garden.js';
import { createStudio } from './studio.js';
import { disposeTree, shapes } from './geometry.js';
import { loadActor, makeApples } from './apple.js';
import { waterPass } from './water.js';
import { bubbles } from './particles.js';
import { createShot, smooth, timing } from './timeline.js';

const profiles = {
	high: { dpr: 1.65, pixels: 2400000, count: 330, shadows: 1024, film: true, fps: 60 },
	mobile: { dpr: 1.35, pixels: 1100000, count: 180, shadows: 512, film: false, fps: 30 },
	low: { dpr: 1, pixels: 580000, count: 96, shadows: 0, film: false, fps: 30 }
};

function profile( query ) {

	const mobile = matchMedia( '(pointer: coarse)' ).matches || innerWidth < 760;
	const automatic = navigator.hardwareConcurrency <= 3 ? 'low' : mobile ? 'mobile' : 'high';
	const key = query.get( 'quality' );
	return Object.hasOwn( profiles, key ) ? profiles[ key ] : profiles[ automatic ];

}

function lighting( scene, quality ) {

	const sky = new HemisphereLight( 0xfff7d4, 0xb77c46, 1.72 );
	const sun = new DirectionalLight( 0xffecad, 3.6 );
	sun.position.set( - 3, 6.5, 3 );
	sun.castShadow = quality.shadows > 0;
	sun.shadow.mapSize.setScalar( quality.shadows );
	sun.shadow.normalBias = .016;
	sun.shadow.bias = - .00026;
	Object.assign( sun.shadow.camera, { left: - 5, right: 5, top: 5, bottom: - 5, far: 28 } );
	sun.shadow.camera.updateProjectionMatrix();
	scene.add( sky, sun, sun.target );
	const gold = new Color( 0xffe5a2 ), sea = new Color( 0x246370 );
	const sunlit = new Color( 0xffe9ad ), aqua = new Color( 0x95e5f1 );
	const sand = new Color( 0xd39250 ), deep = new Color( 0x1a474e );
	scene.background = new Color();
	scene.fog = new FogExp2();
	return dive => {

		sky.intensity = 1.16 + .41 * dive;
		sky.color.lerpColors( sunlit, aqua, dive );
		sky.groundColor.lerpColors( sand, deep, dive );
		sun.color.lerpColors( sunlit, aqua, dive );
		sun.position.set( - 3 + dive * 4, 6.5 - dive * 6.6, 3 - dive * 6.35 );
		sun.target.position.set( - 1.32 + dive, - 6 * dive, 4.66 - dive * 5.6 );
		sun.intensity = 3.7 - 1.68 * dive;
		scene.background.lerpColors( gold, sea, dive );
		scene.fog.color.copy( scene.background );
		scene.fog.density = .045 + .046 * dive + .082 * Math.sin( dive * Math.PI );

	};

}

export async function createExperience( stage, query, audio, progress, reveal, fail ) {

	const quality = profile( query );
	const world = new Scene();
	const camera = new PerspectiveCamera( 44, 1, .04, 38 );
	const renderer = new WebGLRenderer( { powerPreference: 'high-performance' } );
	const canvas = renderer.domElement;
	const abort = new AbortController();
	const options = { signal: abort.signal };
	const water = waterPass( renderer, camera, quality );
	let paused = false, disposed = false, ready = false;
	let frame = 0, previous = 0, elapsed = 0, clock = 0, time = 0, mode = 'full';
	const light = lighting( world, quality );
	const particles = bubbles( world, quality );
	let garden, studio, shot, actor;

	function dispose() {

		if ( disposed ) return;
		disposed = true;
		cancelAnimationFrame( frame );
		abort.abort();
		water.dispose();
		disposeTree( world );
		renderer.dispose();
		delete stage.dataset.intro;
		canvas.remove();

	}

	try {

		const kit = shapes( quality.film );
		const apples = makeApples( kit );
		garden = createGarden( world, kit, apples );
		progress.value = 2;
		studio = createStudio( world, kit );
		if ( query.get( 'fail' ) === 'asset' ) throw new Error( 'Simulated missing asset' );
		actor = await loadActor( apples );
		world.add( actor );
		shot = createShot( camera, actor );
		renderer.shadowMap.enabled = !! quality.shadows;
		renderer.shadowMap.type = PCFShadowMap;
		renderer.debug.onShaderError = ( gl, program, vertex, fragment ) => {

			throw new Error( gl.getShaderInfoLog( vertex ) + gl.getShaderInfoLog( fragment ) + gl.getProgramInfoLog( program ) );

		};

		progress.value = 3;
		resize();
		if ( renderer.extensions.has( 'KHR_parallel_shader_compile' ) ) await renderer.compileAsync( world, camera );
		else renderer.compile( world, camera );
		progress.value = 4;

	} catch ( error ) {

		dispose();
		throw error;

	}

	function resize() {

		const { clientWidth: w, clientHeight: h } = stage;
		if ( ! w || ! h ) return;
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		renderer.setPixelRatio( Math.min( devicePixelRatio, quality.dpr, Math.sqrt( quality.pixels / ( w * h ) ) ) );
		renderer.setSize( w, h, false );
		water.resize( canvas.width, canvas.height );
		if ( ready ) {

			try {

				draw();

			} catch ( error ) {

				fail( error );

			}

		}

	}

	function draw() {

		const dive = smooth( time, 1.48, 2.39 );
		const focus = shot( time, clock );
		if ( actor.userData.skin ) actor.userData.skin.emissiveIntensity = dive * ( .58 - .14 * smooth( time, 2.75, timing.arrive ) );
		light( dive );
		audio.dive( dive );
		garden( time, clock );
		studio( clock );
		particles( time, clock, canvas.height );
		// The settling shot is the last shadow update. The camera and caustics can
		// keep drifting without re-rendering a shadow map for static furniture.
		if ( time >= timing.end && renderer.shadowMap.autoUpdate ) renderer.shadowMap.needsUpdate = true;
		renderer.shadowMap.autoUpdate = time < timing.end;
		water.draw( world, actor.position, time, clock, focus, dive );

	}

	function update( now ) {

		if ( disposed || paused || document.hidden ) return;
		frame = requestAnimationFrame( update );
		if ( ! previous ) previous = Math.max( now, performance.now() );
		const delta = now - previous;
		if ( delta < 1000 / quality.fps - 1 ) return;
		previous = now;
		elapsed += delta / 1000;
		clock += Math.min( delta / 1000, .09 );
		const last = time;
		if ( mode === 'full' ) time = Math.min( timing.end, elapsed );
		if ( mode === 'short' ) time = 3.19 + ( timing.end - 3.19 ) * smooth( elapsed, 0, timing.short );
		try {

			draw();
			if ( last < timing.reveal && time >= timing.reveal ) reveal();

		} catch ( error ) {

			fail( error );

		}

	}

	function schedule() {

		cancelAnimationFrame( frame );
		previous = 0;
		if ( ! paused && ! document.hidden && ! disposed ) frame = requestAnimationFrame( update );

	}

	window.addEventListener( 'resize', resize, options );
	window.visualViewport?.addEventListener( 'resize', resize, options );
	document.addEventListener( 'visibilitychange', schedule, options );
	canvas.addEventListener( 'webglcontextlost', () => fail( new Error( 'WebGL context lost' ) ), options );

	return {
		start( next ) {

			mode = next;
			stage.dataset.intro = mode;
			elapsed = 0;
			time = next === 'reduced' ? timing.end : next === 'short' ? 3.19 : 0;
			renderer.shadowMap.needsUpdate = true;
			draw();
			ready = true;
			stage.replaceChildren( canvas );
			schedule();

		},
		pause( state ) {

			paused = state;
			if ( ready ) schedule();

		},
		finish() {

			mode = 'reduced';
			time = timing.end;
			renderer.shadowMap.needsUpdate = true;
			draw();

		},
		dispose
	};

}
