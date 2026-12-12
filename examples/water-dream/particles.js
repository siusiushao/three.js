import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three';
import { randomStream } from './geometry.js';

export function bubbles( world, quality ) {

	const rand = randomStream( 409 );
	const seeds = [];
	for ( let i = 0; i < quality.count; i ++ ) seeds.push( rand() - .5, rand(), rand() - .5 );
	const geometry = new BufferGeometry();
	geometry.setAttribute( 'position', new Float32BufferAttribute( seeds, 3 ) );
	const uniforms = { clock: { value: 0 }, time: { value: 0 }, height: { value: 0 } };
	const material = new ShaderMaterial( {
		uniforms,
		vertexShader: /* glsl */`
			uniform float clock, time, height;
			varying float opacity, bubble;
			void main() {
				vec3 p = position;
				float seed = fract(p.x * 425.24);
				float phase = clock * .48 + p.y * 31.;
				bubble = step(.82, seed);
				if (seed > .905) {
					// A short wake travels upward from where the apple broke the surface.
					float age = time - 1.68 - p.y * .36;
					p = vec3(-.59+p.x*1.9, -.68-position.y*.86+age*1.23, 3.71+p.z*1.27);
					opacity = smoothstep(.0,.18,age) * (1.-smoothstep(.57,1.03,age)) * .8;
				} else {
					p *= vec3(8.,7.,6.);
					p.y = mod(p.y + clock * (.048 + .13 * bubble), 7.) - 6.96;
					opacity = .36 + .28 * sin(phase * .91);
				}
				p.x += sin(phase) * .085;
				p.z += cos(phase*.7) * .12;
				vec4 mv = modelViewMatrix * vec4(p,1.);
				opacity *= smoothstep(.35,.86,-mv.z) * smoothstep(1.55,1.89,time);
				gl_Position = projectionMatrix * mv;
				gl_PointSize = clamp( height * (.009 + bubble * .035) * (.42+position.y) / max(.1,-mv.z), 1.25, 55. );
			}
		`,
		fragmentShader: /* glsl */`
			varying float opacity, bubble;
			void main() {
				vec2 q = gl_PointCoord-.5;
				float r = length(q);
				float edge = smoothstep(.31,.434,r) * (1.-smoothstep(.43,.5,r));
				float glint = 1.-smoothstep(.015,.11,length(q+vec2(.23,.24)));
				float a = mix(1.-smoothstep(.12,.48,r), edge*.81+glint, bubble);
				if (a * opacity < .035) discard;
				gl_FragColor = vec4(.83,1.,.96,a * opacity);
			}
		`,
		transparent: true, depthWrite: true
	} );
	const points = new Points( geometry, material );
	points.frustumCulled = false;
	world.add( points );
	return ( time, clock, height ) => {

		points.visible = time > 1.55;
		uniforms.clock.value = clock;
		uniforms.time.value = time;
		uniforms.height.value = height;

	};

}
