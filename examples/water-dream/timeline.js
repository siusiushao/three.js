import { Vector3, MathUtils } from 'three';

export const timing = { drift: .78, enter: 1.6, dive: 1.94, clear: 2.22, arrive: 3.48, reveal: 3.92, end: 4.38, short: .8 };
export const smooth = MathUtils.smoothstep;
const { drift, enter, dive, clear, arrive, end } = timing;
const times = [ 0, drift, enter, dive, clear, 2.95, arrive, end ];

// Hermite tangents use seconds so uneven shot beats share one continuous velocity.
function track( keys ) {

	const points = keys.map( key => new Vector3( ...key ) );
	const last = points.length - 1;
	const velocity = points.map( ( p, i ) => {

		if ( i === 0 || i === last ) return new Vector3();
		// Limit incoming speed near the desk so the apple never sinks through the glass.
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

const fruit = track( [
	[ - 1.32, .095, 4.7 ], [ - 1.29, .105, 4.65 ], [ - .85, - .085, 4.04 ],
	[ - .66, - .53, 3.53 ], [ - .48, - 1.33, 3.03 ], [ - .2, - 4.08, - .14 ],
	[ - .017, - 5.49, - .88 ], [ 0, - 5.55, - .88 ]
] );
const lens = track( [
	[ - 1.46, 1.38, 6.85 ], [ - 1.43, 1.34, 6.78 ], [ - .96, .57, 5.74 ],
	[ - .74, 0, 5.17 ], [ - .54, - .84, 4.8 ], [ - .39, - 3.41, 4.46 ],
	[ - .66, - 4.35, 4.35 ], [ - 1.55, - 4.36, 4.16 ]
] );

export function createShot( camera, actor ) {

	const aim = new Vector3();
	const destination = new Vector3();

	return ( time, clock ) => {

		const portrait = 1 - smooth( camera.aspect, .97, 1.21 );
		const land = smooth( time, 2.96, end );
		const bob = Math.sin( clock * 1.37 ) * .018;
		const turn = smooth( time, drift, 2.05 );
		fruit( time, actor.position );
		actor.position.y += bob * ( 1 + land * .65 );
		actor.rotation.set( .15 + .26 * turn - .58 * land + bob, - .45 + 2.97 * turn + .14 * Math.sin( clock * .56 ), .19 - .6 * turn + .25 * land + bob );
		lens( time, camera.position );
		camera.position.x += portrait * land * 1.93;
		camera.position.z += portrait * ( .7 - .13 * turn + land * .98 );
		camera.position.y += portrait * ( .37 * ( 1 - smooth( time, drift, dive ) ) + .42 * land ) + bob * .4;

		destination.set( - 1.48 + portrait * 1.64, - 4.77 - portrait * 1.7, - 1 );
		aim.copy( actor.position ).lerp( destination, land );
		camera.lookAt( aim );
		return camera.position.distanceTo( aim );

	};

}
