import { Box3, DoubleSide, Group, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { mesh, paint, randomStream } from './geometry.js';

export const appleURL = null;

function peel( gold ) {

	const rand = randomStream( 914 );
	const map = paint( 512, 256, ( ctx, w, h ) => {

		const grad = ctx.createLinearGradient( 0, 0, 0, h );
		grad.addColorStop( 0, '#edb04b' );
		grad.addColorStop( .24, gold ? '#f6c549' : '#da3016' );
		grad.addColorStop( .62, gold ? '#df902f' : '#bf0915' );
		grad.addColorStop( 1, '#7c2510' );
		ctx.fillStyle = grad;
		ctx.fillRect( 0, 0, w, h );
		for ( let i = 0; i < 2100; i ++ ) {

			const x = rand() * w, y = rand() * h;
			ctx.fillStyle = rand() > .6 ? '#ffb9380b' : '#72011d07';
			ctx.beginPath();
			ctx.ellipse( x, y, .25 + rand() * 2.3, rand() * 51, Math.sin( x / 32 ) * .05, 0, Math.PI * 2 );
			ctx.fill();

		}

		ctx.fillStyle = '#ffe7a866';
		for ( let i = 0; i < 1300; i ++ ) ctx.fillRect( rand() * w, rand() * h, rand() * 1.25, 1 );

	} );
	return new MeshStandardMaterial( { map, bumpMap: map, bumpScale: .002, roughness: .34 } );

}

export function makeApples( kit ) {

	const geometry = new SphereGeometry( .306, 56, 40 );
	const p = geometry.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const r = Math.hypot( x, z );
		const lobes = Math.cos( Math.atan2( z, x ) * 5 );
		const bulge = 1 + .53 * y + .021 * lobes;
		const dimple = y > 0 ? .087 : - .042;
		p.setXYZ( i, x * bulge, y * .99 - dimple * Math.exp( - 75 * r * r ) + lobes * r * .04, z * bulge );

	}

	geometry.computeVertexNormals();
	const red = peel( false ), yellow = peel( true );
	const leaf = new MeshStandardMaterial( { color: 0x60802b, side: DoubleSide, roughness: .48 } );
	const stem = new MeshStandardMaterial( { color: 0x553219 } );

	return ( gold = false ) => {

		const group = new Group();
		const fruit = mesh( group, geometry, gold ? yellow : red );
		fruit.castShadow = fruit.receiveShadow = true;
		mesh( group, kit.rod, stem, .018, .293, 0 ).scale.set( .013, .163, .014 );
		group.children[ 1 ].rotation.z = - .24;
		const blade = mesh( group, kit.leaf, leaf, .024, .337, 0 );
		blade.scale.set( .126, .255, .23 );
		blade.rotation.set( - .55, .04, - 1.11 );
		return group;

	};

}

// The animation owns the outer group's pivot. Keep the replacement in local space.
export async function loadActor( makeApple, url = appleURL ) {

	if ( ! url ) {

		const actor = makeApple();
		// Preserve the skin's red undertone as the key light shifts towards blue.
		const skin = actor.children[ 0 ].material.clone();
		skin.emissiveMap = skin.map;
		skin.emissive.setHex( 0xff5426 );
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
