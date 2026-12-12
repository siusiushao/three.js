import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

export const smooth = MathUtils.smoothstep;

// The shot is filmed with a speed ramp. The fall and splash run in slow motion,
// then playback climbs a little past real time for the long sink. Every physical
// process (the fruit, droplets, bubbles, ripples) reads the same physical clock.
const slow = .42, cruise = 1.28, rampIn = 1.62, rampOut = 2.5;
export function pace( t ) {

	return slow + ( cruise - slow ) * smooth( t, rampIn, rampOut );

}

// Scene units: the apple is 0.61 wide. Gravity is scaled for that size.
export const physics = { gravity: 9, radius: .3 };
const buoyancy = .66, added = .9, drag = .72, cushion = 26, restitution = .16;
const drop = { height: 1.48, speed: .8, drift: new Vector3( .06, 0, - .2 ) };
// The garden sits upstream of the room so the fruit can sink almost straight into the bowl.
export const gardenOffset = new Vector3( 0, 0, - 3.1 );
export const splashPoint = new Vector3( - .88, 0, 4.12 ).add( gardenOffset );
const bowl = new Vector3( 0, - 5.55, - .88 );

// Integrate the fall once at a fixed step. Seeking (skip, short intro, resize)
// then reads the same samples, so every mode lands on identical frames.
const step = 1 / 240, span = 6;
const samples = Math.ceil( span / step ) + 1;
const height = new Float32Array( samples ), clockAt = new Float32Array( samples );
let enter = 0, under = 0, land = 0;
{

	const { gravity, radius } = physics;
	let y = drop.height, v = - drop.speed, tau = 0;
	for ( let i = 0; i < samples; i ++ ) {

		height[ i ] = y;
		clockAt[ i ] = tau;
		const dt = step * pace( i * step );
		const wet = MathUtils.clamp( ( radius - y ) / ( 2 * radius ), 0, 1 );
		// Weight minus displaced water, quadratic drag, and the momentum handed to the
		// water mass accelerated during entry. The last term produces the slam.
		let force = - gravity * ( 1 - wet * buoyancy ) - wet * drag * v * Math.abs( v );
		if ( wet > 0 && wet < 1 && v < 0 ) force += added * buoyancy * v * v / ( 2 * radius );
		// Water squeezed out of the bowl cushions the last few centimetres.
		const squeeze = Math.max( 0, 1 - ( y - bowl.y ) / .5 );
		force -= cushion * v * squeeze * squeeze;
		v += force / ( 1 + added * buoyancy * wet ) * dt;
		y += v * dt;
		tau += dt;
		if ( ! enter && y < radius ) enter = i * step;
		if ( ! under && y < - radius ) under = i * step;
		if ( y < bowl.y && v < 0 ) {

			if ( ! land ) land = i * step;
			y = bowl.y;
			v = Math.abs( v ) * restitution < .03 ? 0 : - v * restitution;

		}

	}

}

const arrive = land + .16;
export const timing = {
	enter, under, land, arrive,
	dive: 1.7, clear: 1.98, reveal: arrive + .5, end: arrive + .98,
	late: land - .55, short: .8
};

function sample( array, t ) {

	const f = MathUtils.clamp( t, 0, span ) / step;
	const i = Math.min( Math.floor( f ), samples - 2 );
	return array[ i ] + ( array[ i + 1 ] - array[ i ] ) * ( f - i );

}

// Physical seconds elapsed at a given shot time.
export function physicalTime( t ) {

	return sample( clockAt, t );

}

// The sinking fruit glides towards the bowl as it loses height, then drops straight in.
const glide = new Vector3();
export function fruitPath( t, out ) {

	const y = sample( height, t );
	const tau = sample( clockAt, t ), tauEnter = sample( clockAt, enter );
	const air = Math.min( tau, tauEnter );
	const carry = .22 * ( 1 - Math.exp( - Math.max( 0, tau - tauEnter ) / .22 ) );
	const depth = MathUtils.clamp( - y / - bowl.y, 0, 1 );
	const f = depth * depth * ( 3 - 2 * depth );
	const start = glide.copy( splashPoint ).addScaledVector( drop.drift, air - tauEnter );
	out.copy( start ).addScaledVector( drop.drift, carry );
	out.x += ( bowl.x - out.x ) * f + .07 * Math.sin( tau * 2.1 ) * 4 * f * ( 1 - f );
	out.z += ( bowl.z - out.z ) * f + .05 * Math.cos( tau * 1.6 ) * 4 * f * ( 1 - f );
	out.y = y;
	return out;

}

// Timed cubic Hermite tracks: tangents use seconds so uneven beats share one velocity.
function track( times, keys ) {

	const points = keys.map( key => new Vector3( ...key ) );
	const last = points.length - 1;
	const velocity = points.map( ( p, i ) => {

		if ( i === 0 || i === last ) return new Vector3();
		const velocity = new Vector3();
		for ( const axis of [ 'x', 'y', 'z' ] ) {

			const before = ( p[ axis ] - points[ i - 1 ][ axis ] ) / ( times[ i ] - times[ i - 1 ] );
			const after = ( points[ i + 1 ][ axis ] - p[ axis ] ) / ( times[ i + 1 ] - times[ i ] );
			velocity[ axis ] = before * after > 0 ? 2 * before * after / ( before + after ) : 0;

		}

		return velocity;

	} );

	return ( t, out ) => {

		let i = 0;
		while ( i < last - 1 && t > times[ i + 1 ] ) i ++;
		const dt = times[ i + 1 ] - times[ i ];
		const f = MathUtils.clamp( ( t - times[ i ] ) / dt, 0, 1 );
		return out.lerpVectors( points[ i ], points[ i + 1 ], f * f * ( 3 - 2 * f ) )
			.addScaledVector( velocity[ i ], f * ( 1 - f ) ** 2 * dt )
			.addScaledVector( velocity[ i + 1 ], f * f * ( f - 1 ) * dt );

	};

}

// A handheld operator: hold on the falling fruit, lower the lens through the
// splash, cross the waterline, then follow the fruit down to the desk.
const lens = track(
	[ 0, .95, 1.32, timing.dive, 2.05, 2.85, land - .2, arrive + .2, timing.end ],
	[
		[ - 1.38, 1.64, 3.05 ], [ - 1.32, 1.52, 2.88 ], [ - 1.2, .8, 2.5 ],
		[ - 1.04, 0, 2.22 ], [ - 1.26, - .42, 1.86 ], [ - 1.08, - 2.5, 2.46 ],
		[ - 1.02, - 3.86, 3.42 ], [ - 1.32, - 4.27, 3.98 ], [ - 1.55, - 4.36, 4.16 ]
	]
);

export function createShot( camera, actor ) {

	const aim = new Vector3();
	const destination = new Vector3();
	const anchor = new Vector3();
	const tumble = new Euler(), rest = new Euler();
	const spinning = new Quaternion(), settled = new Quaternion();

	return ( time, clock ) => {

		const portrait = 1 - smooth( camera.aspect, .97, 1.21 );
		const settle = smooth( time, land - .75, arrive );
		const bob = Math.sin( clock * 1.37 ) * .018 * smooth( time, land, arrive + .4 );
		fruitPath( time, actor.position );
		actor.position.y += bob * 1.65;

		// Air resistance barely slows the tumble. Water damps it within a few tenths
		// of a second, leaving a slow roll that settles stem up in the bowl.
		const tau = physicalTime( time ), wet = physicalTime( enter );
		const spin = 3.1 * Math.min( tau, wet ) + 1.25 * ( 1 - Math.exp( - Math.max( 0, tau - wet ) / .4 ) ) + .42 * Math.max( 0, tau - wet );
		tumble.set( .32 + .5 * Math.sin( spin * .8 + .4 ), - .9 + spin, .26 * Math.sin( spin * .6 ) );
		rest.set( - .17 + bob, 2.52 + .14 * Math.sin( clock * .56 ), - .16 + bob );
		actor.quaternion.slerpQuaternions( spinning.setFromEuler( tumble ), settled.setFromEuler( rest ), settle );

		lens( time, camera.position );
		const above = 1 - smooth( time, enter, timing.dive );
		camera.position.x += portrait * settle * 1.93;
		// Under the surface the lens must stay over the opening, clear of the sloping bed.
		camera.position.z += portrait * ( .36 * above + settle * .98 );
		camera.position.y += portrait * ( .2 * above + .42 * settle ) + bob * .4;

		// Before the splash the operator tilts a little with the fall. Afterwards the
		// fruit itself becomes the subject.
		anchor.copy( splashPoint ).setY( .04 );
		const follow = .2 + .8 * smooth( time, enter + .05, enter + .75 );
		aim.lerpVectors( anchor, actor.position, follow );
		destination.set( - 1.48 + portrait * 1.64, - 4.77 - portrait * 1.7, - 1 );
		aim.lerp( destination, settle );
		camera.lookAt( aim );
		return camera.position.distanceTo( actor.position.y > 0 ? anchor : aim );

	};

}
