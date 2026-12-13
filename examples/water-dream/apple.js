import { Box3, DoubleSide, Group, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { mesh, paint, randomStream } from './geometry.js';

export const appleURL = null;

// Painted in the sphere's UV layout: the top rows are the stem cavity, the
// bottom rows the calyx. Red is laid down as streaks over a yellow ground,
// the way the colour actually forms on the fruit, then speckled with lenticels.
function peel( gold, size ) {

	const rand = randomStream( gold ? 914 : 377 );
	const w = size, h = size / 2;
	const spots = [];
	const map = paint( w, h, ( ctx ) => {

		const ground = ctx.createLinearGradient( 0, 0, 0, h );
		const stops = gold ? [ '#8f9a3c', '#d9c45c', '#eccb62', '#d9ad4c', '#8a7a36' ] : [ '#5e3a1c', '#a8361e', '#cf5a2a', '#c4462a', '#6e4a24' ];
		[ 0, .1, .55, .9, 1 ].forEach( ( s, i ) => ground.addColorStop( s, stops[ i ] ) );
		ctx.fillStyle = ground;
		ctx.fillRect( 0, 0, w, h );

		// The sun-facing cheek takes the deepest blush. It wraps around the U seam.
		const cover = gold ? .5 : .95;
		for ( let pass = 0; pass < 2; pass ++ ) {

			for ( let i = 0; i < ( gold ? 900 : 1500 ); i ++ ) {

				const u = rand();
				const cheek = .5 + .5 * Math.cos( ( u - .38 ) * Math.PI * 2 );
				if ( rand() > cover * ( .25 + .75 * cheek ) ) continue;
				const x = u * w, top = h * ( gold ? .04 + rand() * .2 : rand() * .14 ), length = h * ( .35 + rand() * .55 );
				const red = gold ? [ 214, 74 + rand() * 50, 32 ] : [ 150 + rand() * 60, 12 + rand() * 30, 18 + rand() * 12 ];
				ctx.fillStyle = `rgba(${ red.map( Math.round ).join( ',' ) },${ ( pass ? .1 : .05 ) * ( gold ? .5 : 1 ) + rand() * ( gold ? .07 : .2 ) })`;
				for ( const dx of [ 0, - w, w ] ) {

					ctx.beginPath();
					ctx.ellipse( x + dx, top + length / 2, .6 + rand() * ( pass ? 2.2 : 6 ) * size / 512, length / 2, Math.sin( x ) * .04, 0, Math.PI * 2 );
					ctx.fill();

				}

			}

		}

		// A soft wash binds the streaks together.
		for ( const dx of [ 0, - w, w ] ) {

			const wash = ctx.createRadialGradient( .38 * w + dx, h * .45, 0, .38 * w + dx, h * .45, w * ( gold ? .26 : .5 ) );
			wash.addColorStop( 0, gold ? '#e0602e66' : '#a8061aa0' );
			wash.addColorStop( 1, '#a0101800' );
			ctx.fillStyle = wash;
			ctx.fillRect( 0, 0, w, h );

		}

		// Russet radiates from the stem cavity and the calyx.
		for ( let i = 0; i < 260; i ++ ) {

			const x = rand() * w, bottom = rand() < .4;
			ctx.fillStyle = `rgba(${ bottom ? '96,72,34' : '120,104,46' },${ .08 + rand() * .2 })`;
			ctx.fillRect( x, bottom ? h - rand() * h * .07 : 0, .8 + rand() * 1.6, h * ( .02 + rand() * .07 ) );

		}

		// Lenticels: pale pores, sparse near the stem, denser and larger below.
		for ( let i = 0; i < size * 4.6; i ++ ) {

			const y = h * ( .06 + .9 * Math.sqrt( rand() ) ), x = rand() * w;
			const r = ( .45 + rand() * 1.1 ) * size / 1024 * ( .7 + y / h );
			spots.push( x, y, r );
			ctx.fillStyle = `rgba(246,214,150,${ .16 + rand() * .3 })`;
			ctx.beginPath();
			ctx.ellipse( x, y, r * 1.5, r, 0, 0, Math.PI * 2 );
			ctx.fill();

		}

	} );

	// Wax is glossy but not uniform. Pores and the cavity are duller and raised.
	const relief = paint( w, h, ( ctx ) => {

		ctx.fillStyle = '#5d5d5d';
		ctx.fillRect( 0, 0, w, h );
		for ( let i = 0; i < 900; i ++ ) {

			ctx.fillStyle = rand() < .5 ? '#6a6a6a22' : '#4e4e4e22';
			ctx.beginPath();
			ctx.ellipse( rand() * w, rand() * h, rand() * 30 * size / 512, rand() * 9 * size / 512, rand() * 3, 0, Math.PI * 2 );
			ctx.fill();

		}

		ctx.fillStyle = '#c4c4c4';
		for ( let i = 0; i < spots.length; i += 3 ) {

			ctx.beginPath();
			ctx.ellipse( spots[ i ], spots[ i + 1 ], spots[ i + 2 ] * 1.5, spots[ i + 2 ], 0, 0, Math.PI * 2 );
			ctx.fill();

		}

		const cavity = ctx.createLinearGradient( 0, 0, 0, h );
		cavity.addColorStop( 0, '#a8a8a8' );
		cavity.addColorStop( .09, '#a8a8a800' );
		cavity.addColorStop( .93, '#a8a8a800' );
		cavity.addColorStop( 1, '#a8a8a8' );
		ctx.fillStyle = cavity;
		ctx.fillRect( 0, 0, w, h );

	}, false );

	return new MeshPhysicalMaterial( {
		map, roughnessMap: relief, roughness: .62, bumpMap: relief, bumpScale: .0012,
		clearcoat: .6, clearcoatRoughness: .2
	} );

}

export function makeApples( kit, detail = true ) {

	const geometry = new SphereGeometry( .306, detail ? 96 : 56, detail ? 72 : 40 );
	const p = geometry.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const r = Math.hypot( x, z );
		const a = Math.atan2( z, x );
		const lobes = Math.cos( a * 5 );
		// Broad shoulders, a slightly lopsided body and five soft lobes at the base.
		const bulge = 1 + .53 * y + .021 * lobes + .028 * Math.cos( a - .7 ) * ( 1 - y * 2 );
		const dimple = y > 0 ? .094 : - .05;
		const crown = y < 0 ? .012 * lobes * Math.max( 0, - y / .306 ) ** 2 : 0;
		p.setXYZ( i, x * bulge, y * .97 - dimple * Math.exp( - 70 * r * r ) + lobes * r * .04 + crown, z * bulge );

	}

	geometry.computeVertexNormals();
	const texture = detail ? 1024 : 512;
	const red = peel( false, texture ), yellow = peel( true, texture / 2 );
	const leaf = new MeshStandardMaterial( { map: kit.foliage.map, bumpMap: kit.foliage.map, bumpScale: .004, color: 0x6b8a2e, side: DoubleSide, roughness: .42 } );
	const stem = new MeshStandardMaterial( { color: 0x4f3519, roughness: .8 } );
	const calyx = new MeshStandardMaterial( { color: 0x3b2c17, roughness: .9 } );

	return ( gold = false ) => {

		const group = new Group();
		const fruit = mesh( group, geometry, gold ? yellow : red );
		fruit.castShadow = fruit.receiveShadow = true;
		const stalk = mesh( group, kit.rod, stem, .016, .292, 0 );
		stalk.scale.set( .011, .17, .012 );
		stalk.rotation.z = - .24;
		const blade = mesh( group, kit.leaf, leaf, .024, .337, 0 );
		blade.scale.set( .126, .255, .23 );
		blade.rotation.set( - .55, .04, - 1.11 );
		// Dried sepals close the calyx at the base.
		for ( let i = 0; i < 5; i ++ ) {

			const sepal = mesh( group, kit.leaf, calyx, 0, - .246, 0 );
			sepal.scale.set( .02, .034, .02 );
			sepal.rotation.set( Math.PI / 2 + .35, i * 1.257, 0, 'YXZ' );

		}

		return group;

	};

}

// The animation owns the outer group's pivot. Keep the replacement in local space.
export async function loadActor( makeApple, url = appleURL ) {

	if ( ! url ) {

		const actor = makeApple();
		// Underwater the key light turns blue-green. A faint red emission keeps the
		// skin reading as red without the toy-like glow of a lit sphere.
		const skin = actor.children[ 0 ].material.clone();
		skin.emissiveMap = skin.map;
		skin.emissive.setHex( 0xff3a1c );
		skin.emissiveIntensity = 0;
		actor.children[ 0 ].material = skin;
		actor.userData.skin = skin;
		return actor;

	}

	const { GLTFLoader } = await import( 'three/addons/loaders/GLTFLoader.js' );
	const { scene } = await new GLTFLoader().loadAsync( url );
	const box = new Box3().setFromObject( scene );
	const scale = .612 / box.getSize( new Vector3() ).x;
	const actor = new Group();
	scene.position.sub( box.getCenter( new Vector3() ) );
	actor.add( scene );
	actor.scale.setScalar( scale );
	return actor;

}
