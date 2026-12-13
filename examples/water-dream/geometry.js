import {
	BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry,
	Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, Vector2
} from 'three';

export function randomStream( seed ) {

	return () => {

		seed = ( Math.imul( 1664525, seed ) + 1013904223 ) >>> 0;
		return seed / 4294967296;

	};

}

export function paint( width, height, draw, color = true ) {

	const canvas = document.createElement( 'canvas' );
	canvas.width = width;
	canvas.height = height;
	draw( canvas.getContext( '2d' ), width, height );
	const map = new CanvasTexture( canvas );
	map.wrapS = map.wrapT = RepeatWrapping;
	if ( color ) map.colorSpace = SRGBColorSpace;
	return map;

}

export function lathe( profile, segments = 36 ) {

	return new LatheGeometry( profile.map( p => new Vector2( ...p ) ), segments );

}

export function mesh( parent, geometry, material, x = 0, y = 0, z = 0 ) {

	const model = new Mesh( geometry, material );
	model.position.set( x, y, z );
	parent.add( model );
	return model;

}

export function shapes( detail ) {

	// Fold a regular grid into a tapered leaf, with a raised midrib.
	const leaf = new PlaneGeometry( 1, 1, detail ? 5 : 3, detail ? 12 : 7 );
	const pos = leaf.attributes.position;
	for ( let i = 0; i < pos.count; i ++ ) {

		const u = pos.getX( i ), v = pos.getY( i ) + .5;
		const width = Math.sin( Math.PI * v ) ** .78;
		pos.setXYZ( i, u * width, v, .18 * width - .1 * v - .25 * Math.abs( u ) * width );

	}

	leaf.computeVertexNormals();
	const veins = paint( 128, 256, ( ctx, w, h ) => {

		const gradient = ctx.createLinearGradient( 0, 0, 0, h );
		gradient.addColorStop( 0, '#ffffd1' );
		gradient.addColorStop( .5, '#c8dfb8' );
		gradient.addColorStop( 1, '#647558' );
		ctx.fillStyle = gradient;
		ctx.fillRect( 0, 0, w, h );
		ctx.strokeStyle = '#ffefb478';
		ctx.beginPath();
		ctx.moveTo( 64, 256 );
		ctx.lineTo( 64, 0 );
		for ( let y = 18; y < h; y += 17 ) {

			for ( const side of [ - 1, 1 ] ) {

				ctx.moveTo( 64, y );
				ctx.quadraticCurveTo( 64 + side * 32, y - 6, 64 + side * 66, y - 32 );

			}

		}

		ctx.stroke();

	} );

	return {
		box: new BoxGeometry(), leaf,
		ball: new SphereGeometry( 1, detail ? 14 : 9, detail ? 10 : 6 ),
		rod: new CylinderGeometry( 1, 1, 1, 12 ),
		matte: new MeshStandardMaterial( { roughness: .81 } ),
		foliage: new MeshStandardMaterial( { map: veins, bumpMap: veins, bumpScale: .006, side: DoubleSide, roughness: .36 } )
	};

}

// Static objects sharing the same mesh are submitted in a single draw call.
export function batch( parent, kit ) {

	const batches = new Map();
	const transform = new Object3D();
	const group = new Group();
	parent.add( group );

	function place( shape, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, material = kit.matte ) {

		const key = shape.uuid + material.uuid;
		if ( ! batches.has( key ) ) batches.set( key, { shape, material, items: [] } );

		transform.position.set( x, y, z );
		transform.rotation.set( rx, ry, rz, shape === kit.leaf || shape.userData.yaw ? 'YXZ' : 'XYZ' );
		transform.scale.set( w, h, d );
		transform.updateMatrix();
		batches.get( key ).items.push( [ transform.matrix.clone(), new Color( tint ) ] );

	}

	function flush() {

		for ( const { shape, material, items } of batches.values() ) {

			const instances = new InstancedMesh( shape, material, items.length );
			for ( let i = 0; i < items.length; i ++ ) {

				instances.setMatrixAt( i, items[ i ][ 0 ] );
				instances.setColorAt( i, items[ i ][ 1 ] );

			}

			instances.castShadow = instances.receiveShadow = ! material.transparent;
			group.add( instances );

		}

		batches.clear();
		return group;

	}

	return { place, flush };

}

export function disposeTree( root ) {

	const resources = new Set();
	root.traverse( item => {

		if ( item.isInstancedMesh ) resources.add( item );
		if ( item.geometry ) resources.add( item.geometry );
		if ( item.shadow ) resources.add( item.shadow );
		if ( ! item.material ) return;
		for ( const material of [].concat( item.material ) ) {

			resources.add( material );
			for ( const value of Object.values( material ) ) {

				if ( value?.isTexture ) resources.add( value );

			}

		}

	} );
	for ( const resource of resources ) resource.dispose();

}
