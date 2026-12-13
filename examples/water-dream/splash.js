import {
	BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, Points, Scene, ShaderMaterial, Vector2
} from 'three';
import { randomStream } from './geometry.js';
import { physics, physicalTime, splashPoint, timing } from './timeline.js';

// The splash is drawn after the water pass, over a copy of the finished frame.
// Thin water is nearly invisible by reflection alone; what reads is the way it
// bends the picture behind it, so every splash fragment samples that copy.
const shared = /* glsl */`
	uniform sampler2D frame, zBuffer;
	uniform vec2 resolution, clipRange;
	const vec3 sunDir = normalize(vec3(-.42,.75,-.53));
	const vec3 sunTint = vec3(1.,.9,.7);

	float sceneDepth( vec2 uv ) {
		float z = texture2D( zBuffer, uv ).r;
		return clipRange.x * clipRange.y / (clipRange.y - z * (clipRange.y - clipRange.x));
	}

	vec3 behind( vec2 uv ) {
		return texture2D( frame, clamp(uv, .002, .998) ).rgb;
	}
`;

export function createSplash( quality ) {

	const rand = randomStream( 733 );
	const scene = new Scene();
	const uniforms = {
		age: { value: - 1 }, height: { value: 1 }, gravity: { value: physics.gravity }, impact: { value: splashPoint },
		frame: { value: null }, zBuffer: { value: null }, resolution: { value: new Vector2( 1, 1 ) }, clipRange: { value: new Vector2( .1, 10 ) }
	};

	// A crown sheet rises around the fruit, leans outward and tears into fingers.
	const sheet = new CylinderGeometry( 1, 1, 1, quality.film ? 120 : 72, 12, true );
	sheet.translate( 0, .5, 0 );
	const crown = new Mesh( sheet, new ShaderMaterial( {
		uniforms, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide,
		vertexShader: /* glsl */`
			uniform float age;
			uniform vec3 impact;
			varying vec3 vNormal, vView;
			varying float vRim, vAngle;
			void main() {
				float a = atan(position.z, position.x);
				float v = position.y;
				float t = max(age, 0.);
				float rise = .4 * (t / .15) * exp(1. - t / .15);
				float fingers = .86 + .05 * sin(a * 9. + 1.7) + .05 * sin(a * 17.3 - .4) + .04 * sin(a * 31.7 + 2.) + .03 * sin(a * 4.1);
				float h = rise * mix(1., fingers, smoothstep(.5, 1., v));
				float r = .3 + .5 * sqrt(t) + v * v * h * .8;
				vec3 p = impact + vec3(cos(a) * r, v * h - .01, sin(a) * r);
				vNormal = normalMatrix * normalize(vec3(cos(a), -v * .9, sin(a)));
				vRim = v;
				vAngle = a;
				vec4 mv = modelViewMatrix * vec4(p, 1.);
				vView = -mv.xyz;
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: /* glsl */`
			uniform float age;
			varying vec3 vNormal, vView;
			varying float vRim, vAngle;
			${ shared }
			void main() {
				vec2 uv = gl_FragCoord.xy / resolution;
				if (age < 0. || sceneDepth(uv) < vView.z - .02) discard;
				// Thickness varies across the sheet; the thin patches tear first, from the rim down.
				float thick = .5 + .5 * sin(vAngle * 7. + vRim * 4. + age * 6.) * sin(vAngle * 12.7 - vRim * 3. + 1.3);
				float holes = .5 + .5 * sin(vAngle * 23. + vRim * 7.) * sin(vAngle * 41. - vRim * 11. + 2.);
				if (holes + .3 * thick < smoothstep(.06, .42, age) * (.3 + .9 * vRim)) discard;
				vec3 n = normalize(vNormal);
				vec3 e = normalize(vView);
				n *= sign(dot(n, e));
				float facing = dot(n, e);
				float fresnel = pow(1. - facing, 4.);
				float rim = smoothstep(.8, 1., vRim);
				vec2 bend = n.xy * (.008 + .03 * thick + .03 * rim + .02 * (1. - facing));
				vec3 col = behind(uv - bend) * (.94 + .12 * rim);
				vec3 sun = normalize((viewMatrix * vec4(sunDir, 0.)).xyz);
				float spec = pow(max(dot(reflect(-sun, n), e), 0.), 48.);
				col += vec3(1., .95, .8) * (fresnel * .3 + rim * .14) + sunTint * spec * 1.2;
				float fade = 1. - smoothstep(.3, .62, age);
				col += vec3(1., .96, .85) * .12 * smoothstep(.6, 1., sin(vAngle * 60. + thick * 3.)) * (1. - rim);
				gl_FragColor = vec4(col, fade * smoothstep(0., .16, vRim) * (.3 + .4 * thick + .35 * rim + .25 * fresnel));
			}
		`
	} ) );
	crown.frustumCulled = false;

	// Droplets shed from the crown rim, plus a late Worthington jet once the cavity closes.
	const count = Math.round( quality.count * 1.3 );
	const data = { start: [], launch: [], shape: [] };
	for ( let i = 0; i < count; i ++ ) {

		const jet = i < count * .2;
		const a = rand() * Math.PI * 2;
		const radius = jet ? rand() * .04 : .3 + rand() * .14;
		const out = jet ? rand() * .2 : .4 + rand() ** 1.6 * 1.25;
		const up = jet ? 2.1 + rand() * 1.4 : 1.1 + rand() * 1.9;
		data.start.push( Math.cos( a ) * radius, jet ? 0 : .08 + rand() * .18, Math.sin( a ) * radius );
		data.launch.push( Math.cos( a ) * out, up, Math.sin( a ) * out );
		// Radius, then launch delay in physical seconds after contact.
		data.shape.push( jet ? .006 + rand() * .011 : .003 + rand() ** 2 * .016, jet ? .3 + rand() * .12 : .02 + rand() * .16 );

	}

	const geometry = new BufferGeometry();
	geometry.setAttribute( 'position', new Float32BufferAttribute( data.start, 3 ) );
	geometry.setAttribute( 'launch', new Float32BufferAttribute( data.launch, 3 ) );
	geometry.setAttribute( 'shape', new Float32BufferAttribute( data.shape, 2 ) );
	const drops = new Points( geometry, new ShaderMaterial( {
		uniforms, transparent: true, depthWrite: false, depthTest: false,
		vertexShader: /* glsl */`
			uniform float age, height, gravity;
			uniform vec3 impact;
			attribute vec3 launch;
			attribute vec2 shape;
			varying float vAlpha, vDepth, vSize;
			void main() {
				float t = age - shape.y;
				vec3 p = impact + position + launch * t;
				p.y -= .5 * gravity * t * t;
				vAlpha = step(0., t) * step(0., p.y) * (1. - smoothstep(.8, 1.15, t));
				vec4 mv = modelViewMatrix * vec4(p, 1.);
				vDepth = -mv.z;
				vSize = clamp(shape.x * height * projectionMatrix[1][1] / -mv.z, 1.5, 40.);
				gl_Position = projectionMatrix * mv;
				gl_PointSize = vAlpha > 0. ? vSize : 0.;
			}
		`,
		fragmentShader: /* glsl */`
			varying float vAlpha, vDepth, vSize;
			${ shared }
			void main() {
				vec2 q = gl_PointCoord - .5;
				float r = length(q) * 2.;
				vec2 uv = gl_FragCoord.xy / resolution;
				if (r > 1. || vAlpha <= 0. || sceneDepth(uv) < vDepth - .01) discard;
				// A droplet is a ball lens: it shows the scene around it, inverted and squeezed.
				vec3 col = behind(uv + vec2(q.x, -q.y) * vSize * 3.2 / resolution);
				col = col * 1.15 * (1. - .6 * smoothstep(.6, 1., r)) + vec3(.05, .04, .02);
				col += sunTint * (1. - smoothstep(0., .42, length(q - vec2(-.13, -.16)) * 2.)) * 1.5;
				gl_FragColor = vec4(col, vAlpha * (1. - smoothstep(.86, 1., r)));
			}
		`
	} ) );
	drops.frustumCulled = false;
	scene.add( crown, drops );

	const contact = physicalTime( timing.enter );
	return {
		scene, uniforms,
		update( time, height, camera ) {

			const age = physicalTime( time ) - contact;
			uniforms.age.value = age;
			uniforms.height.value = height;
			uniforms.clipRange.value.set( camera.near, camera.far );
			crown.visible = age > 0 && age < .7;
			drops.visible = age > 0 && age < 1.6;
			// From below, the airborne splash is hidden by the surface itself.
			scene.visible = ( crown.visible || drops.visible ) && camera.position.y > - .02;

		}
	};

}
