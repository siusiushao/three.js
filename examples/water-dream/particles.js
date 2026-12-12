import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from 'three';
import { randomStream } from './geometry.js';
import { fruitPath, physicalTime, timing } from './timeline.js';

// Air reads as silver under water: total internal reflection brightens the rim.
const bubbleFragment = /* glsl */`
	varying float vAlpha, vShape;
	void main() {
		// Rising bubbles flatten into wobbling lenses; small ones stay round.
		vec2 q = (gl_PointCoord - .5) * vec2(1., 1. + .35 * vShape);
		float r = length(q) * 2. * (1. + .07 * vShape * sin(atan(q.y, q.x) * 3. + vShape * 9.));
		if (r > 1. || vAlpha <= 0.) discard;
		float body = smoothstep(.15, .95, r);
		float rim = smoothstep(.78, .97, r) * (1. - smoothstep(.97, 1., r));
		float glint = 1. - smoothstep(0., .34, length(q - vec2(-.13, -.17)) * 2.);
		float a = body * .55 + rim * .35 + glint;
		vec3 silver = mix(vec3(.55,.78,.8), vec3(.95,1.,1.), body * .6 + glint);
		gl_FragColor = vec4(silver, min(a, 1.) * vAlpha);
	}
`;

function pointSize( radius ) {

	return `clamp(${ radius } * height * projectionMatrix[1][1] / -mv.z, 1.2, 64.)`;

}

export function bubbles( world, quality, actor ) {

	const rand = randomStream( 409 );
	const uniforms = { clock: { value: 0 }, physical: { value: 0 }, height: { value: 1 } };

	// Suspended specks drift through the room and catch the light shafts.
	const seeds = [];
	for ( let i = 0; i < quality.count * .7; i ++ ) seeds.push( rand() - .5, rand(), rand() - .5 );
	const specks = new BufferGeometry();
	specks.setAttribute( 'position', new Float32BufferAttribute( seeds, 3 ) );
	const motes = new Points( specks, new ShaderMaterial( {
		uniforms, transparent: true, depthWrite: false,
		vertexShader: /* glsl */`
			uniform float clock, height;
			varying float vAlpha;
			void main() {
				vec3 p = position * vec3(8., 7., 6.);
				float phase = clock * .48 + position.y * 31.;
				p.y = mod(p.y + clock * .05, 7.) - 6.96;
				p.x += sin(phase) * .085;
				p.z += cos(phase * .7) * .12;
				vec4 mv = modelViewMatrix * vec4(p, 1.);
				vAlpha = (.3 + .25 * sin(phase * .91)) * smoothstep(.35, .86, -mv.z);
				gl_Position = projectionMatrix * mv;
				gl_PointSize = clamp(height * .009 * (.42 + position.y) / max(.1, -mv.z), 1.1, 14.);
			}
		`,
		fragmentShader: /* glsl */`
			varying float vAlpha;
			void main() {
				float r = length(gl_PointCoord - .5) * 2.;
				float a = (1. - smoothstep(.2, 1., r)) * vAlpha;
				if (a < .02) discard;
				gl_FragColor = vec4(.83, 1., .96, a);
			}
		`
	} ) );
	motes.frustumCulled = false;

	// Each bubble is born on the fruit's path. Entry drags a column of air down
	// behind the fruit; it pinches off into a cloud, then the skin keeps shedding
	// a thin trail while the fruit sinks.
	const path = new Vector3();
	const total = Math.round( quality.count * .85 );
	const birth = [], origin = [], motion = [];
	const under = physicalTime( timing.under );
	for ( let i = 0; i < total; i ++ ) {

		const cloud = i < total * .62;
		const tau = cloud ? under - .05 + rand() ** 1.5 * .5 : under + .25 + rand() * 2.3;
		let t = timing.enter;
		while ( physicalTime( t ) < tau && t < timing.land ) t += 1 / 120;
		fruitPath( t, path );
		const a = rand() * Math.PI * 2;
		// The entrained column runs from the fruit's crown back up towards the surface.
		const lift = cloud ? .12 + rand() ** 1.6 * Math.min( .5, - path.y ) : .18 + rand() * .1;
		const spread = cloud ? .08 + rand() * .24 : .08 + rand() * .2;
		origin.push( path.x + Math.cos( a ) * spread, path.y + lift, path.z + Math.sin( a ) * spread );
		const size = cloud ? .004 + rand() ** 1.8 * .03 : .003 + rand() ** 2 * .011;
		birth.push( tau, size, rand() * 6.28, cloud ? 1 : 0 );
		motion.push( Math.cos( a ) * ( cloud ? .5 : .1 ) * rand(), Math.sin( a ) * ( cloud ? .5 : .1 ) * rand(), 1.6 + rand() * 1.4 );

	}

	const geometry = new BufferGeometry();
	geometry.setAttribute( 'position', new Float32BufferAttribute( origin, 3 ) );
	geometry.setAttribute( 'birth', new Float32BufferAttribute( birth, 4 ) );
	geometry.setAttribute( 'motion', new Float32BufferAttribute( motion, 3 ) );
	const trail = new Points( geometry, new ShaderMaterial( {
		uniforms, transparent: true, depthWrite: false,
		vertexShader: /* glsl */`
			uniform float physical, height;
			attribute vec4 birth;
			attribute vec3 motion;
			varying float vAlpha, vShape;
			void main() {
				float age = physical - birth.x;
				float size = birth.y;
				// Larger bubbles rise faster and rock on a wider helix.
				float rise = .7 + size * 22.;
				float burst = 1. - exp(-age * 3.);
				vec3 p = position;
				p.xz += motion.xy * burst * .35;
				p.y += rise * age - birth.w * .25 * burst;
				float wobble = size * 3. + .015;
				p.x += sin(age * motion.z * 3.1 + birth.z) * wobble;
				p.z += cos(age * motion.z * 2.7 + birth.z) * wobble;
				vShape = smoothstep(.008, .03, size);
				vAlpha = step(0., age) * smoothstep(0., .05, age) * (1. - smoothstep(-.06, -.01, p.y)) * (1. - smoothstep(3., 4., age));
				vec4 mv = modelViewMatrix * vec4(p, 1.);
				vAlpha *= smoothstep(.12, .3, -mv.z);
				gl_Position = projectionMatrix * mv;
				gl_PointSize = vAlpha > 0. ? ${ pointSize( 'size * (1. + .1 * age)' ) } : 0.;
			}
		`,
		fragmentShader: bubbleFragment
	} ) );
	trail.frustumCulled = false;

	// Beads of air cling to the waxy skin and slowly let go.
	let beads = null;
	const skin = actor.userData.skin && actor.children[ 0 ].geometry.attributes.position;
	if ( skin ) {

		const spots = [], grip = [];
		for ( let i = 0; i < quality.count * .13; i ++ ) {

			const k = Math.floor( rand() * skin.count );
			const scale = 1.012;
			spots.push( skin.getX( k ) * scale, skin.getY( k ) * scale, skin.getZ( k ) * scale );
			grip.push( .0018 + rand() ** 2 * .005, under + .05 + rand() * .25, under + 1 + rand() * 5 );

		}

		const cling = new BufferGeometry();
		cling.setAttribute( 'position', new Float32BufferAttribute( spots, 3 ) );
		cling.setAttribute( 'grip', new Float32BufferAttribute( grip, 3 ) );
		beads = new Points( cling, new ShaderMaterial( {
			uniforms, transparent: true, depthWrite: false,
			vertexShader: /* glsl */`
				uniform float physical, height;
				attribute vec3 grip;
				varying float vAlpha, vShape;
				void main() {
					vec4 mv = modelViewMatrix * vec4(position, 1.);
					vec3 n = normalize(normalMatrix * position);
					vShape = 0.;
					vAlpha = step(grip.y, physical) * (1. - step(grip.z, physical)) * smoothstep(.0, .35, n.z + .25);
					gl_Position = projectionMatrix * mv;
					gl_PointSize = vAlpha > 0. ? ${ pointSize( 'grip.x' ) } : 0.;
				}
			`,
			fragmentShader: bubbleFragment
		} ) );
		beads.frustumCulled = false;
		actor.add( beads );

	}

	world.add( motes, trail );
	return ( time, clock, height ) => {

		const underwater = time > timing.under;
		motes.visible = time > timing.enter;
		trail.visible = underwater;
		if ( beads ) beads.visible = underwater;
		uniforms.clock.value = clock;
		uniforms.physical.value = physicalTime( time );
		uniforms.height.value = height;

	};

}
