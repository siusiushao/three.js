import {
	BackSide, Color, DirectionalLight, FogExp2, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera,
	PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer
} from 'three';
import { createGarden } from './garden.js';
import { createStudio } from './studio.js';
import { disposeTree, shapes } from './geometry.js';
import { loadActor, makeApples } from './apple.js';
import { waterPass } from './water.js';
import { bubbles } from './particles.js';
import { createSplash } from './splash.js';
import { createShot, gardenOffset, pace, smooth, timing } from './timeline.js';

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

// Two small painted skies, prefiltered once, give the waxy fruit something real to
// reflect: a low golden sun over foliage, then a bright window of surface overhead.
function environments( renderer ) {

	const uniforms = {
		zenith: { value: new Color() }, horizon: { value: new Color() }, ground: { value: new Color() },
		sun: { value: new Vector3( - .3, .9, - .3 ).normalize() }, glow: { value: new Color() }, window: { value: 0 }
	};
	const sky = new Mesh( new SphereGeometry( 10, 48, 24 ), new ShaderMaterial( {
		uniforms, side: BackSide, depthWrite: false,
		vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
		fragmentShader: /* glsl */`
			uniform vec3 zenith, horizon, ground, glow, sun;
			uniform float window;
			varying vec3 vDir;
			void main() {
				vec3 d = normalize(vDir);
				vec3 col = mix(horizon, zenith, smoothstep(0., .7, d.y));
				col = mix(col, ground, smoothstep(.02, -.25, d.y));
				// Foliage breaks up the lower half so reflections are not a clean gradient.
				float leaves = sin(d.x * 23. + sin(d.z * 17.)) * sin(d.z * 19. + d.y * 9.);
				col *= 1. - .35 * smoothstep(.2, .9, leaves) * smoothstep(.15, -.1, d.y);
				col = mix(col, zenith * 2.2, window * smoothstep(.62, .7, d.y));
				float disc = dot(d, sun);
				col += glow * (smoothstep(.9985, .9995, disc) * 40. + pow(max(disc, 0.), 60.) * 2.);
				gl_FragColor = vec4(col, 1.);
			}
		`
	} ) );
	const scene = new Scene();
	scene.add( sky );
	const pmrem = new PMREMGenerator( renderer );
	const set = ( zenith, horizon, ground, glow, window ) => {

		uniforms.zenith.value.setHex( zenith );
		uniforms.horizon.value.setHex( horizon );
		uniforms.ground.value.setHex( ground );
		uniforms.glow.value.setHex( glow );
		uniforms.window.value = window;
		return pmrem.fromScene( scene, .03 ).texture;

	};

	const garden = set( 0xfff1cf, 0xe9c67f, 0x3b4a1c, 0xfff0c8, 0 );
	uniforms.sun.value.set( .1, 1, - .2 ).normalize();
	const sea = set( 0x9fe9e0, 0x2b7480, 0x0c2e34, 0xd8fff4, 1 );
	pmrem.dispose();
	sky.geometry.dispose();
	sky.material.dispose();
	return { garden, sea };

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
	// The sun keeps its bearing over the shifted garden, then swings above the room.
	const aloft = new Vector3( - 1.68, 6.5, - 1.66 ), below = new Vector3( 1.32, 5.9, - 2.41 );
	const garden = new Vector3( - 1.32, 0, 4.66 ).add( gardenOffset ), room = new Vector3( - .32, - 6, - .94 );
	scene.background = new Color();
	scene.fog = new FogExp2();
	return dive => {

		sky.intensity = 1.16 + .41 * dive;
		sky.color.lerpColors( sunlit, aqua, dive );
		sky.groundColor.lerpColors( sand, deep, dive );
		sun.color.lerpColors( sunlit, aqua, dive );
		sun.target.position.lerpVectors( garden, room, dive );
		sun.position.lerpVectors( aloft, below, dive ).add( sun.target.position );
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
	const skies = environments( renderer );
	let garden, studio, shot, actor, particles, splash;

	function dispose() {

		if ( disposed ) return;
		disposed = true;
		cancelAnimationFrame( frame );
		abort.abort();
		water.dispose();
		disposeTree( world );
		if ( splash ) disposeTree( splash.scene );
		skies.garden.dispose();
		skies.sea.dispose();
		renderer.dispose();
		delete stage.dataset.intro;
		canvas.remove();

	}

	try {

		const kit = shapes( quality.film );
		const apples = makeApples( kit, quality.film );
		garden = createGarden( world, kit, apples, quality.film );
		progress.value = 2;
		studio = createStudio( world, kit );
		if ( query.get( 'fail' ) === 'asset' ) throw new Error( 'Simulated missing asset' );
		actor = await loadActor( apples );
		world.add( actor );
		// Only the fruit takes image-based reflections; the rest of the set keeps its painted light.
		world.traverse( item => {

			if ( item.material?.isMeshPhysicalMaterial ) item.material.envMap = skies.garden;

		} );
		if ( actor.userData.skin ) actor.userData.skin.envMap = skies.garden;
		shot = createShot( camera, actor );
		particles = bubbles( world, quality, actor );
		splash = createSplash( quality );
		renderer.shadowMap.enabled = !! quality.shadows;
		renderer.shadowMap.type = PCFShadowMap;
		renderer.debug.onShaderError = ( gl, program, vertex, fragment ) => {

			throw new Error( gl.getShaderInfoLog( vertex ) + gl.getShaderInfoLog( fragment ) + gl.getProgramInfoLog( program ) );

		};

		progress.value = 3;
		resize();
		if ( renderer.extensions.has( 'KHR_parallel_shader_compile' ) ) await renderer.compileAsync( world, camera );
		else renderer.compile( world, camera );
		// Compile the splash now so the impact frame never waits on a shader.
		renderer.compile( splash.scene, camera );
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

		const dive = smooth( time, timing.dive - .4, timing.dive + .5 );
		const focus = shot( time, clock );
		const skin = actor.userData.skin;
		if ( skin ) {

			skin.emissiveIntensity = dive * ( .2 - .06 * smooth( time, timing.land - .8, timing.arrive ) );
			skin.envMap = dive > .5 ? skies.sea : skies.garden;
			skin.envMapIntensity = 1 - .25 * dive;

		}

		light( dive );
		audio.dive( dive );
		garden( time, clock );
		studio( time, clock );
		particles( time, clock, canvas.height );
		splash.update( time, canvas.height, camera );
		// The settling shot is the last shadow update. The camera and caustics can
		// keep drifting without re-rendering a shadow map for static furniture.
		if ( time >= timing.end && renderer.shadowMap.autoUpdate ) renderer.shadowMap.needsUpdate = true;
		renderer.shadowMap.autoUpdate = time < timing.end;
		water.draw( world, time, clock, focus, dive, splash );

	}

	function update( now ) {

		if ( disposed || paused || document.hidden ) return;
		frame = requestAnimationFrame( update );
		if ( ! previous ) previous = Math.max( now, performance.now() );
		const delta = now - previous;
		if ( delta < 1000 / quality.fps - 1 ) return;
		previous = now;
		elapsed += delta / 1000;
		// Ambient motion (swell, specks, drifting paper) follows the speed ramp too.
		clock += Math.min( delta / 1000, .09 ) * pace( time );
		const last = time;
		if ( mode === 'full' ) time = Math.min( timing.end, elapsed );
		if ( mode === 'short' ) time = timing.late + ( timing.end - timing.late ) * smooth( elapsed, 0, timing.short );
		try {

			draw();
			if ( last < timing.enter && time >= timing.enter ) audio.splash();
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
			time = next === 'reduced' ? timing.end : next === 'short' ? timing.late : 0;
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
