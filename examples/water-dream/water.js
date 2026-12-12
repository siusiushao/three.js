import {
	DepthTexture, FramebufferTexture, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
	SRGBColorSpace, Vector2, WebGLRenderTarget
} from 'three';
import { physicalTime, smooth, splashPoint, timing } from './timeline.js';

const optics = {
	waveSize: .012, refraction: .024, meniscus: .022, grain: .028, softness: .016
};

const fragmentShader = /* glsl */`
	uniform sampler2D image, zBuffer;
	uniform mat4 lens;
	uniform vec2 projection, clipRange, impact;
	uniform float clock, focus, dive, crossing, clarity, ringAge;
	uniform float waveSize, refraction, meniscus, grain, softness;
	varying vec2 vUv;

	float depthAt( vec2 uv ) {
		float z = texture2D( zBuffer, uv ).r;
		return clipRange.x * clipRange.y / (clipRange.y - z * (clipRange.y - clipRange.x));
	}

	vec2 swell( vec2 p ) {
		vec2 r = mat2(.8, -.6, .6, .8) * p;
		p += .25 * sin( p.yx * 2.35 + clock * vec2(.62, -.43) );
		p += .14 * sin( p.yx * 5.4 + clock * vec2(-.93, .83) );
		// Long swell, then a rotated layer of capillary crinkles that breaks up
		// the regular rows and feeds the glitter.
		return .8 * sin( p * 8.0 + p.yx * 1.75 + clock * vec2(.91,-.67) )
			+ .44 * cos( p.yx * 18. + p * 4.1 + clock * vec2(1.4,.58) )
			+ .2 * sin( p * 42. + clock * 1.91 )
			+ .26 * sin( r * 63. + r.yx * 11. + clock * vec2(2.3, -1.9) )
			+ .14 * cos( r.yx * 101. - r * 17. - clock * 2.7 );
	}

	float hash12( vec2 p ) {
		vec3 p3 = fract( vec3(p.xyx) * .1031 );
		p3 += dot( p3, p3.yzx + 33.33 );
		return fract( (p3.x + p3.y) * p3.z );
	}

	// Sun glitter: each cell holds one wavelet facet that flashes when it tilts
	// towards the sun. A soft halo stands in for the lens bloom of a real flash.
	float glitter( vec2 p, float scale ) {
		vec2 g = p * scale;
		vec2 id = floor(g), f = fract(g) - .5;
		float h = hash12(id);
		vec2 o = vec2(hash12(id + 17.1), hash12(id + 31.7)) - .5;
		float flash = pow(max(0., sin(clock * (2.3 + 6. * h) + h * 41.)), 6.);
		float d = length(f - o * .55);
		return flash * step(.3, h) * (smoothstep(.15, .0, d) * 3. + smoothstep(.7, .0, d) * .3);
	}

	float caustic( vec2 p ) {
		vec2 q = p * 2.4;
		q += .44 * sin( q.yx * 1.9 + clock * vec2(.5,-.37) );
		q += .19 * cos( q.yx * 3.14 + q * .8 + clock * .69 );
		vec2 r = sin( q * 3. + clock * vec2(.31,-.43) );
		float d = abs( r.x + r.y * .92 + .49 * sin( q.y + q.x * 2.3 + clock * .4 ) );
		return .54 * exp( -d * 9. ) + .36 * exp( -d * 2.7 );
	}

	vec3 photograph( vec2 uv, float depth ) {
		vec3 col = texture2D( image, uv ).rgb;
		// The focal plane stays on the moving fruit. Only far layers lose their detail.
		float radius = softness * smoothstep( .32, 3.6, depth - focus ) * (1. - clarity);
		if (clarity >= .999) {
			#ifdef FILM
				vec2 px = .68 / vec2(textureSize(image, 0));
				col = col*.44 + .14 * (
					texture2D(image, uv+px).rgb + texture2D(image, uv-px).rgb +
					texture2D(image, uv+vec2(px.x,-px.y)).rgb + texture2D(image, uv+vec2(-px.x,px.y)).rgb);
			#endif
			return col;
		}
		#ifdef FILM
			radius += .00064;
		#endif
		if (radius > .0003) {
			vec2 spread = radius * vec2(projection.y / projection.x, 1.);
			float weight = 1.;
			vec2 v = vec2(.79,.31);
			for (int i = 0; i < SAMPLES; ++i) {
				v = mat2(-.737, .676, -.676, -.737) * v;
				vec2 sampleUV = uv + spread * v * sqrt( (float(i)+1.)/float(SAMPLES) );
				float tap = smoothstep(.12, .5, depthAt(sampleUV) - focus);
				col += texture2D( image, sampleUV ).rgb * tap;
				weight += tap;
			}
			col /= weight;
		}
		return col;
	}

	void main() {
		vec2 uv = vUv;
		vec3 eye = lens[3].xyz;
		vec3 ray = mat3(lens) * vec3( (uv * 2. - 1.) * projection, -1.);
		float d = depthAt( uv );
		vec3 point = eye + ray * d;

		// The water plane is evaluated between the lens and each depth sample.
		// This keeps dry petals and the crown of the apple in front of the reflections.
		float contact = clamp( eye.y / max(.012, -ray.y), .02, d );
		vec2 plane = eye.xz + ray.xz * contact;
		vec2 slope = eye.y > -.03 ? swell( plane ) : vec2(0.);
		// Ring waves run out from the entry point. The crests sit inside the front,
		// outside the crown, and lose height as they spread.
		vec2 delta = plane - impact;
		float dist = length(delta);
		float ring = 0., foam = 0.;
		if (ringAge > 0.) {
			float front = .3 + ringAge * .92;
			float train = smoothstep(front + .06, front - .3, dist) * smoothstep(.22, .42, dist);
			ring = sin( (dist - ringAge * .92) * 34. ) * train * exp(-ringAge * .7) * .62 / (1. + dist * 1.8);
			float churn = swell( plane * 3.4 + 11. ).x * .25 + .5 + .25 * sin(dist * 46. - ringAge * 5.);
			foam = smoothstep(.36 + ringAge * .3, .1, dist) * smoothstep(.02, .12, ringAge) * (1. - smoothstep(.45, 1.5, ringAge));
			foam *= smoothstep(.42, .78, churn);
		}
		slope += ring * delta / max(.01, dist);
		float height = waveSize * (slope.x + slope.y);
		float submerged = 1. - smoothstep( -.016, .016, point.y - height );
		float surface = submerged * smoothstep( -.012, .28, eye.y );

		// A curved film drains across the lens, with a compressed mirror along the crest.
		float edge = .5 - eye.y * 1.57 + .03 * sin( uv.x * 9. + clock * 3. )
			+ .016 * sin( uv.x * 23. - clock * 2. ) + .16 * (uv.x-.48) * (uv.x-.48);
		float line = uv.y - edge;
		float crest = crossing * exp( -abs(line) / meniscus );
		float wet = mix( dive, 1. - smoothstep( -.055, .055, line ), crossing );
		vec2 warp = swell( uv * vec2(1.63,1.05) + .12 * sin(clock*.62) );
		vec2 shift = slope * (surface * refraction * min(.7, max(0., d-contact))) +
			warp * (.0016 * wet + crossing * .004 + crest * .012);
		shift.y -= crest * (line * 1.2 + .018);
		vec2 st = clamp( uv + shift, .001, .999 );
		float hitDepth = depthAt( st );
		vec3 col = photograph( st, hitDepth );

		if (surface > .0) {
			vec3 normal = normalize(vec3( slope.x * .154, 1., slope.y * .154 ));
			vec3 refl = reflect( normalize(ray), normal );
			float sky = smoothstep(-.33, .75, refl.y + slope.y * .21);
			float fresnel = pow(1.-max(0.,dot(normal,-normalize(ray))), 3.);
			vec3 reflection = mix( vec3(.02,.058,.025), vec3(1.,.84,.5), sky );
			vec2 foliage = swell(plane * .45 + refl.xz * .34);
			reflection *= .4 + .8 * smoothstep(-.6, .7, sin(foliage.x * 2.7 + foliage.y * 2.9));
			float glint = max(0., dot( refl, normalize(vec3(-.42,.75,-.53)) ));
			float sparks = pow(glint, 68.) * 1.6 + pow(glint, 400.) * 4.;
			// Glitter gathers along the sun path and thins out away from it.
			float sunPath = pow(glint, 5.) * 1.4 + .1;
			float flecks = (glitter(plane + slope * .012, 8.) + .7 * glitter(plane * 1.7 + 3.1 + slope * .02, 9.)) * sunPath;
			flecks *= smoothstep(9., 2.5, contact);
			// Trace a short reflected ray towards nearby leaves and the fruit.
			// Fading misses to the canopy avoids stretching off-screen geometry.
			#ifdef FILM
			if (eye.y > .12 && contact < 5.) {
				vec3 hit = ray * contact;
				for (int j = 1; j <= 6; j++) {
					float stepLength = float(j*j) * .025;
					vec3 sampleView = transpose(mat3(lens)) * (hit + refl * stepLength);
					vec2 at = .5 - .5 * sampleView.xy / (sampleView.z * projection);
					if (any(lessThan(at, vec2(0.))) || any(greaterThan(at, vec2(1.)))) break;
					float dz = -sampleView.z - depthAt(at);
					if (dz > -.015 && dz < .21) {
						reflection = mix(reflection, texture2D(image, at).rgb * .68, .64 * smoothstep(-.015,.025,dz) * (1.-smoothstep(.16,.21,dz)));
						break;
					}
				}
			}
			#endif
			// Light fades with the length of the path below the surface: the bed stays
			// clear, while the opening to the room reads as deep green water.
			float path = max(0., hitDepth - contact);
			float shallow = exp(-.32 * path);
			// Light reaching a point is already dimmed by its depth, then dimmed again on the way up.
			float murk = (1. - exp(-.9 * max(0., -point.y - .35) - path * (.2 + .05 * path))) * (1. - dive);
			col *= mix(vec3(1.), vec3(.8, .95, .86), min(path, 1.) * (1. - dive));
			col = mix( col, vec3(.13, .16, .08), murk * .93 );
			col = mix( col, reflection, surface * (.07 + fresnel * .34 + .2 * (1.-shallow)) );
			col += surface * vec3(1.,.85,.55) * (sparks + max(0.,ring)*.135 + flecks);
			col = mix( col, vec3(1.,.97,.88) * (.86 + .14 * fresnel), foam * surface * .8 );
			col += vec3(1.,.8,.41) * .4 * caustic( point.xz * 1.45 ) * surface * shallow * smoothstep(.12,.5,d-contact);
		}

		float stripe = exp(-abs(line)*186.) * crossing;
		// A wet lens reflects a narrow, inverted strip of the world above it.
		vec2 mirror = clamp(vec2(st.x, edge + abs(line) * 1.7 + .045 * warp.x),.001,.999);
		col = mix(col, texture2D(image, mirror).rgb, crest * .16);
		col *= 1. - .34 * crest;
		col += vec3(1.,.96,.74) * (.3 * stripe + .05 * crest);
		col += vec3(.078,.035,.008) * (1.-wet) * smoothstep(.18,1.1,uv.y - uv.x * .37);
		if (crossing > .0) {
			// Restrict the warm side of the lens to the world above the waterline.
			col = mix(col, vec3(.68,.53,.26), (1.-wet)*crossing*smoothstep(3.,9.,hitDepth)*.42);
		}
		if (wet > .001) {
			// Reproject light in world coordinates so it follows the wood, paper and walls.
			vec2 lightUV = point.xz + point.y * vec2(.34, .63);
			float lace = caustic( lightUV * .85 );
			float mask = smoothstep( .9, 3.8, hitDepth ) * (1. - smoothstep(8., 15., hitDepth));
			float beamX = (ray.x - .62 * ray.y) * 12. + .22 * sin(clock*.3);
			float shafts = pow(.5 + .5 * sin(beamX*1.8 + .8*sin(beamX*.76)), 4.);
			shafts += .29 * pow(.5 + .5 * sin(beamX*6.3 + clock*.18), 3.);
			float falloff = exp(-1.6 * abs(ray.x - .2 - .51*ray.y)) * max(.08, ray.y+.62);
			vec3 water = col * vec3(.89,1.01,1.08);
			water += vec3(.44,.87,.83) * ( (.023 + col.g * .39) * lace * mask +
				falloff * (.09 + shafts*.32) * mask );
			water += vec3(.014,.083,.102) * smoothstep(1.,6.5,hitDepth) * (1.-clarity);
			water *= vec3(.96,.98,1.02) * (.87 + .19*smoothstep(.035,.34,water.g));
			water = mix(water, vec3(.038,.217,.27), (1.-clarity) * .69 * smoothstep(3.,10.,hitDepth));
			col = mix( col, water, wet );
		}

		// Film response: a soft shoulder keeps flashes from clipping into flat white.
		vec3 over = max(col - .78, 0.);
		col = min(col, .78) + over / (1. + over / .22);
		float luma = dot(col, vec3(.2126, .7152, .0722));
		col = mix(vec3(luma), col, 1.05 + .05 * (1. - wet));
		col = col * mix(vec3(1.02, .99, .93), vec3(.98, 1., 1.02), wet) + vec3(.012, .009, .004) * (1. - wet);

		#ifdef FILM
			float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)) + floor(clock * 18.)*.01));
			col += grain * (noise-.5) * (.15 + sqrt(max(col.g,.0)));
			col *= 1. - .66 * dot(uv-.5,uv-.5);
		#endif
		gl_FragColor = vec4( max(col, vec3(.0)), 1. );
		#include <colorspace_fragment>
	}
`;

export function waterPass( renderer, camera, quality ) {

	const target = new WebGLRenderTarget( 1, 1, { depthTexture: new DepthTexture( 1, 1 ), colorSpace: SRGBColorSpace } );
	const screen = new Scene();
	const ortho = new OrthographicCamera( - 1, 1, 1, - 1, 0, 1 );
	const uniforms = {
		image: { value: target.texture }, zBuffer: { value: target.depthTexture },
		lens: { value: camera.matrixWorld }, projection: { value: new Vector2() },
		clipRange: { value: new Vector2( camera.near, camera.far ) },
		clock: { value: 0 }, focus: { value: 0 }, dive: { value: 0 }, crossing: { value: 0 },
		clarity: { value: 0 }, impact: { value: new Vector2( splashPoint.x, splashPoint.z ) }, ringAge: { value: 0 }
	};
	for ( const key in optics ) uniforms[ key ] = { value: optics[ key ] };
	const material = new ShaderMaterial( {
		uniforms,
		defines: quality.film ? { FILM: 1, SAMPLES: 12 } : { SAMPLES: 5 },
		vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy,0.,1.); }',
		fragmentShader, depthTest: false, depthWrite: false
	} );
	const quad = new Mesh( new PlaneGeometry( 2, 2 ), material );
	screen.add( quad );
	let frame = null;

	return {
		target,
		resize( width, height ) {

			target.setSize( width, height );
			frame?.dispose();
			frame = new FramebufferTexture( width, height );
			const m = camera.projectionMatrix.elements;
			uniforms.projection.value.set( 1 / m[ 0 ], 1 / m[ 5 ] );

		},
		// The overlay (the splash) is drawn last, over a copy of the finished frame.
		draw( world, time, clock, focus, dive, overlay ) {

			uniforms.clock.value = clock;
			uniforms.focus.value = focus;
			uniforms.dive.value = dive;
			uniforms.ringAge.value = physicalTime( time ) - physicalTime( timing.enter );
			uniforms.crossing.value = smooth( time, timing.dive - .34, timing.dive ) * ( 1 - smooth( time, timing.dive, timing.clear ) );
			uniforms.clarity.value = smooth( time, timing.land - 1.3, timing.arrive + .25 );
			renderer.setRenderTarget( target );
			renderer.render( world, camera );
			renderer.setRenderTarget( null );
			renderer.render( screen, ortho );
			if ( overlay?.scene.visible ) {

				renderer.copyFramebufferToTexture( frame );
				overlay.uniforms.frame.value = frame;
				overlay.uniforms.zBuffer.value = target.depthTexture;
				overlay.uniforms.resolution.value.set( frame.image.width, frame.image.height );
				renderer.autoClear = false;
				renderer.render( overlay.scene, camera );
				renderer.autoClear = true;

			}

		},
		dispose() {

			target.dispose();
			frame?.dispose();
			quad.geometry.dispose();
			material.dispose();

		}
	};

}
