import { Group, MeshStandardMaterial, PlaneGeometry, DoubleSide, Color } from 'three';
import { batch, mesh, paint, randomStream } from './geometry.js';

export function createGarden( world, kit, makeApple ) {

	const group = new Group();
	world.add( group );
	const rand = randomStream( 417 );
	const { place, flush } = batch( group, kit );
	const currant = new MeshStandardMaterial( { roughness: .18, emissive: 0x410201 } );
	const petal = new MeshStandardMaterial( { roughness: .5, emissive: 0x554526, side: DoubleSide } );

	// The shallow bed slopes away ahead of the fruit, leaving a real opening to the studio.
	const bed = new PlaneGeometry( 25, 22, 100, 94 );
	bed.rotateX( - Math.PI / 2 );
	const p = bed.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), z = p.getZ( i );
		const r = Math.hypot( ( x + .53 ) * .87, ( z - .19 ) * .59 );
		p.setY( i, - .36 - .05 * rand() - Math.max( 0, 3.46 - r ) ** 2 * 1.28 );

	}

	const indices = [];
	for ( let i = 0; i < bed.index.count; i += 3 ) {

		const a = bed.index.getX( i ), b = bed.index.getX( i + 1 ), c = bed.index.getX( i + 2 );
		if ( p.getZ( a ) > 2.8 && Math.min( p.getY( a ), p.getY( b ), p.getY( c ) ) > - 1.7 ) indices.push( a, b, c );

	}

	bed.setIndex( indices );
	bed.computeVertexNormals();
	const gravel = paint( 512, 512, ( ctx, w, h ) => {

		ctx.fillStyle = '#b79148';
		ctx.fillRect( 0, 0, w, h );
		for ( let i = 0; i < 18000; i ++ ) {

			ctx.fillStyle = rand() < .46 ? '#42271524' : '#ffe48340';
			ctx.beginPath();
			ctx.arc( rand() * w, rand() * h, .3 + rand() ** 3 * 7, 0, Math.PI * 2 );
			ctx.fill();

		}

	} );
	gravel.repeat.set( 9, 8 );
	mesh( group, bed, new MeshStandardMaterial( { map: gravel } ) ).receiveShadow = true;

	function flower( x, y, z, scale ) {

		const angle = rand() * 6;
		for ( let i = 0; i < 8; i ++ ) {

			const a = i * Math.PI * .25 + angle;
			place( kit.ball, 0xfff9df, x + Math.cos( a ) * scale * .55, y, z + Math.sin( a ) * scale * .55,
				scale * .55, scale * .1, scale * .26, 0, - a, .24, petal );

		}

		place( kit.ball, 0xffac25, x, y + .012, z, scale * .33, scale * .24, scale * .33 );

	}

	const color = new Color();
	function sprig( x, z, scale ) {

		const base = rand() * 6;
		const y = rand() * .062 - .012;
		for ( let j = 0; j < 10; j ++ ) {

			const r = scale * ( .2 + rand() * .38 );
			const angle = base + j * 2.4;
			color.setHSL( .244 + rand() * .112, .44 + rand() * .39, .064 + rand() * .139 );
			place( kit.leaf, color, x, y, z, r * ( .24 + rand() * .32 ), r, r, - 1.58 + rand() * .87, angle, 0, kit.foliage );

		}

		if ( scale < .5 ) return;
		for ( let i = 0; i < 3; i ++ ) {

			flower( x + rand() * .35 - .15, y + .14 + rand() * .14, z + rand() * .35 - .2, ( .047 + rand() * .075 ) * scale );

		}

	}

	function cluster( x, z, angle ) {

		for ( let i = 0; i < 16; i ++ ) {

			const dx = Math.cos( angle ) * i * .026, dz = Math.sin( angle ) * i * .026;
			const s = .041 + rand() * .027;
			place( kit.ball, rand() < .5 ? 0xc20e0a : 0x960419, x + dx + .095 * Math.sin( i * 2.5 ), .063 + .072 * rand(), z + dz + .074 * Math.cos( i * 2.5 ), s, s, s, 0, 0, 0, currant );

		}

	}

	for ( let i = 0; i < 145; i ++ ) {

		const a = rand() * 6.28, r = 1.68 + rand() * 3.4;
		const x = - 1.3 + Math.cos( a ) * r * 1.25, z = 4.43 + Math.sin( a ) * r;
		if ( z > 5.65 && Math.abs( x + 1.3 ) < 1.34 || z < 3.65 && x > - 1.55 && x < .15 ) continue;
		sprig( x, z, .64 + rand() * 1.22 );
		if ( i % 3 === 0 ) cluster( x, z, a );

	}

	for ( const [ x, z, size ] of [[ - 2.32, 4.92, 1 ], [ .06, 5.4, 1.15 ], [ - 1.99, 5.72, .94 ], [ - 1.95, 3.72, .85 ], [ - .03, 3.84, .96 ], [ - .32, 5.85, .82 ]] ) sprig( x, z, size );
	for ( const [ x, z, angle ] of [[ - 2.39, 4.57, .63 ], [ - .36, 5.35, - .43 ], [ - .29, 4.62, .05 ], [ - 1.88, 3.87, .33 ], [ - 1.99, 5.46, 2.9 ]] ) cluster( x, z, angle );
	for ( let i = 0; i < 32; i ++ ) {

		const a = rand() * 6.28, r = .52 + rand() * 1.2;
		const x = - 1.32 + r * Math.cos( a ), z = 4.65 + r * Math.sin( a );
		const size = .038 + rand() * .046;
		if ( x < - 1.56 || x > - .23 ) flower( x, .014, z, size );

	}

	for ( const [ x, z, size, gold ] of [[ - 2.56, 4.09, .85, true ], [ .19, 4.9, .93, true ], [ - 2.88, 5.3, .86, false ], [ - 1.79, 2.89, .7, false ], [ .21, 3.05, .65, true ]] ) {

		const fruit = makeApple( gold );
		fruit.position.set( x, .067, z );
		fruit.scale.setScalar( size );
		fruit.rotation.set( rand(), rand() * 5, rand() - .66 );
		group.add( fruit );

	}

	for ( let i = 0; i < 20; i ++ ) sprig( - 3.85 + rand() * 5, 1.8 - rand() * 1.65, 1 + rand() * 2 );
	for ( const [ x, z ] of [[ - 1.85, 5.47 ], [ - .54, 5.98 ], [ - 1.38, 6.35 ], [ - .44, 4.45 ]] ) {

		sprig( x, z, .68 );

	}

	const plants = flush();
	return ( time, clock ) => {

		group.visible = time < 3.4;
		plants.position.y = .009 * Math.sin( clock * 1.4 );
		plants.position.x = .008 * Math.sin( clock * 1.1 );

	};

}
