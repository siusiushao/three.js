import { Color, DoubleSide, Group, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
import { batch, mesh, paint, randomStream } from './geometry.js';
import { gardenOffset } from './timeline.js';

// A strawberry leaflet: ovate, pleated between the veins and toothed at the margin.
function leafletTexture( rand ) {

	return paint( 256, 256, ( ctx, w, h ) => {

		const outline = [];
		for ( let side = - 1; side <= 1; side += 2 ) {

			for ( let i = 0; i <= 60; i ++ ) {

				const v = side < 0 ? i / 60 : 1 - i / 60;
				const width = Math.sin( Math.PI * Math.min( 1, v ** .8 ) ) ** .85 * .42;
				const tooth = v > .12 ? .018 * ( 1 - ( v * 17 % 1 ) ) ** 1.6 * Math.min( 1, v * 3 ) : 0;
				outline.push( [ .5 + side * ( width + tooth ) * w / w, 1 - v ] );

			}

		}

		ctx.beginPath();
		outline.forEach( ( [ x, y ], i ) => i ? ctx.lineTo( x * w, y * h ) : ctx.moveTo( x * w, y * h ) );
		ctx.closePath();
		const body = ctx.createLinearGradient( 0, h, 0, 0 );
		body.addColorStop( 0, '#5d8b3c' );
		body.addColorStop( .6, '#79a24c' );
		body.addColorStop( 1, '#6e9540' );
		ctx.fillStyle = body;
		ctx.fill();
		ctx.save();
		ctx.clip();
		// Pleats: darker troughs between the lateral veins.
		for ( let i = 1; i < 12; i ++ ) {

			const y = h * ( 1 - i / 12 );
			for ( const side of [ - 1, 1 ] ) {

				ctx.strokeStyle = '#2d4f1c55';
				ctx.lineWidth = 7;
				ctx.beginPath();
				ctx.moveTo( w / 2, y - 6 );
				ctx.quadraticCurveTo( w / 2 + side * 40, y - 22, w / 2 + side * 110, y - 58 );
				ctx.stroke();
				ctx.strokeStyle = '#d6eaa266';
				ctx.lineWidth = 1.6;
				ctx.beginPath();
				ctx.moveTo( w / 2, y + 3 );
				ctx.quadraticCurveTo( w / 2 + side * 40, y - 12, w / 2 + side * 112, y - 46 );
				ctx.stroke();

			}

		}

		ctx.strokeStyle = '#e4f2b0aa';
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo( w / 2, h );
		ctx.lineTo( w / 2, h * .04 );
		ctx.stroke();
		for ( let i = 0; i < 1400; i ++ ) {

			ctx.fillStyle = rand() < .5 ? '#ffffff0d' : '#1a300f12';
			ctx.fillRect( rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3 );

		}

		ctx.restore();

	} );

}

// Five rounded petals around a green receptacle ringed with stamens.
function flowerTexture( rand ) {

	return paint( 256, 256, ( ctx, w ) => {

		const c = w / 2;
		const turn = rand() * 6;
		for ( let i = 0; i < 5; i ++ ) {

			ctx.save();
			ctx.translate( c, c );
			ctx.rotate( turn + i * Math.PI * .4 );
			const petal = ctx.createRadialGradient( 0, 0, 0, 0, 0, c );
			petal.addColorStop( 0, '#efe6c4' );
			petal.addColorStop( .3, '#fffdf4' );
			petal.addColorStop( 1, '#fbf6ea' );
			ctx.fillStyle = petal;
			ctx.beginPath();
			ctx.moveTo( 0, 0 );
			ctx.bezierCurveTo( - c * .46, c * .3, - c * .62, c * .92, 0, c * .96 );
			ctx.bezierCurveTo( c * .62, c * .92, c * .46, c * .3, 0, 0 );
			ctx.fill();
			ctx.strokeStyle = '#d9cfb233';
			ctx.lineWidth = 1.2;
			for ( let j = - 4; j <= 4; j ++ ) {

				ctx.beginPath();
				ctx.moveTo( 0, c * .2 );
				ctx.quadraticCurveTo( j * c * .05, c * .55, j * c * .085, c * .9 );
				ctx.stroke();

			}

			ctx.restore();

		}

		const disc = ctx.createRadialGradient( c, c, 0, c, c, c * .26 );
		disc.addColorStop( 0, '#c6c24a' );
		disc.addColorStop( .7, '#d8c23c' );
		disc.addColorStop( 1, '#b59a2e' );
		ctx.fillStyle = disc;
		ctx.beginPath();
		ctx.arc( c, c, c * .24, 0, Math.PI * 2 );
		ctx.fill();
		for ( let i = 0; i < 160; i ++ ) {

			const a = rand() * 6.28, r = rand() * c * .2;
			ctx.fillStyle = rand() < .5 ? '#8f8f2a88' : '#f0ea7a88';
			ctx.fillRect( c + Math.cos( a ) * r, c + Math.sin( a ) * r, 2, 2 );

		}

		for ( let i = 0; i < 26; i ++ ) {

			const a = i / 26 * Math.PI * 2 + rand() * .1, r = c * ( .26 + rand() * .06 );
			ctx.strokeStyle = '#e6c44b';
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo( c + Math.cos( a ) * c * .2, c + Math.sin( a ) * c * .2 );
			ctx.lineTo( c + Math.cos( a ) * r, c + Math.sin( a ) * r );
			ctx.stroke();
			ctx.fillStyle = '#f4b622';
			ctx.beginPath();
			ctx.ellipse( c + Math.cos( a ) * r, c + Math.sin( a ) * r, 3.4, 2.4, a, 0, Math.PI * 2 );
			ctx.fill();

		}

	} );

}

export function createGarden( world, kit, makeApple, detail ) {

	const group = new Group();
	group.position.copy( gardenOffset );
	world.add( group );
	const rand = randomStream( 417 );
	const { place, flush } = batch( group, kit );

	// Leaflets and flowers are cut out by alpha, so the plane stays a plane.
	const leaflet = new PlaneGeometry( 1, 1, 4, 6 );
	leaflet.translate( 0, .5, 0 );
	const lp = leaflet.attributes.position;
	for ( let i = 0; i < lp.count; i ++ ) {

		const x = lp.getX( i ), y = lp.getY( i );
		lp.setZ( i, .16 * ( 2 * x ) ** 2 * y - .1 * y * y + .03 * Math.abs( x ) * Math.sin( y * 18 ) );

	}

	leaflet.computeVertexNormals();
	leaflet.userData.yaw = true;
	const bloom = new PlaneGeometry( 1, 1, 6, 6 );
	const bp = bloom.attributes.position;
	for ( let i = 0; i < bp.count; i ++ ) bp.setZ( i, .26 * ( bp.getX( i ) ** 2 + bp.getY( i ) ** 2 ) );
	bloom.computeVertexNormals();
	bloom.rotateX( - Math.PI / 2 );

	const leafMap = leafletTexture( rand );
	const foliage = new MeshStandardMaterial( { map: leafMap, bumpMap: leafMap, bumpScale: .01, alphaTest: .5, side: DoubleSide, roughness: .38 } );
	const flowerMap = flowerTexture( rand );
	const petal = new MeshStandardMaterial( { map: flowerMap, emissiveMap: flowerMap, emissive: 0x4a4436, alphaTest: .45, side: DoubleSide, roughness: .58 } );
	// Clear skin over red flesh. Emission stands in for the light scattered inside.
	const currant = new MeshPhysicalMaterial( { roughness: .24, clearcoat: 1, clearcoatRoughness: .12, emissive: 0x2a0302, envMapIntensity: 2.4 } );
	const twig = new MeshStandardMaterial( { color: 0x6f8a3a, roughness: .7 } );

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

		ctx.fillStyle = '#9c8443';
		ctx.fillRect( 0, 0, w, h );
		for ( let i = 0; i < 18000; i ++ ) {

			ctx.fillStyle = rand() < .46 ? '#3a271526' : '#ffe48333';
			ctx.beginPath();
			ctx.arc( rand() * w, rand() * h, .3 + rand() ** 3 * 7, 0, Math.PI * 2 );
			ctx.fill();

		}

	} );
	gravel.repeat.set( 9, 8 );
	mesh( group, bed, new MeshStandardMaterial( { map: gravel, roughness: .9 } ) ).receiveShadow = true;

	const color = new Color();
	function flower( x, y, z, scale ) {

		place( bloom, color.setHSL( .12, .3, .92 + rand() * .08 ), x, y, z, scale * 2.1, scale * 2.1, scale * 2.1, rand() * .5 - .25, rand() * 6.28, rand() * .5 - .25, petal );

	}

	// A trifoliate leaf on a short petiole; leaflets fan out from one point.
	function leaf( x, y, z, size, yaw, pitch ) {

		const tint = color.setHSL( .2 + rand() * .09, .28 + rand() * .3, .45 + rand() * .3 ).clone();
		for ( let k = - 1; k <= 1; k ++ ) {

			const s = size * ( k ? .86 : 1 );
			place( leaflet, tint, x, y, z, s * .78, s, s, pitch + rand() * .2 - Math.abs( k ) * .12, yaw + k * .82, k * .2, foliage );

		}

	}

	function sprig( x, z, scale ) {

		const base = rand() * 6;
		const y = rand() * .062 - .01;
		const count = detail ? 8 : 6;
		for ( let j = 0; j < count; j ++ ) {

			const r = scale * ( .13 + rand() * .2 );
			leaf( x + Math.cos( base + j * 2.4 ) * r * .4, y + rand() * .07, z + Math.sin( base + j * 2.4 ) * r * .4, r, base + j * 2.4, - 1.32 + rand() * .62 );

		}

		if ( scale < .5 ) return;
		for ( let i = 0; i < 3; i ++ ) {

			flower( x + rand() * .35 - .15, y + .1 + rand() * .12, z + rand() * .35 - .2, ( .045 + rand() * .06 ) * scale );

		}

	}

	// A strig of currants: a nodding stalk with berries on short pedicels.
	function cluster( x, z, angle ) {

		const count = 6 + Math.floor( rand() * 7 );
		let px = x, pz = z, py = .07;
		for ( let i = 0; i < count; i ++ ) {

			const step = .052;
			const nx = px + Math.cos( angle ) * step, nz = pz + Math.sin( angle ) * step;
			place( kit.rod, 0x7d9442, ( px + nx ) / 2, py, ( pz + nz ) / 2, .0035, step * 1.1, .0035, 0, - angle, Math.PI / 2, twig );
			// Berries ripen from the stalk end, so the tip of the strig is smaller and paler.
			const s = ( .03 + rand() * .012 ) * ( 1 - .25 * i / count );
			const side = i % 2 ? 1 : - 1;
			const bx = nx + Math.sin( angle ) * side * .036, bz = nz - Math.cos( angle ) * side * .036;
			const by = py - .016 - rand() * .02;
			const hue = rand();
			place( kit.ball, hue < .4 ? 0x9c0a12 : hue < .8 ? 0x84060f : 0xb21a16, bx, by, bz, s, s * .96, s, 0, 0, 0, currant );
			place( kit.ball, 0x3a2412, bx + Math.sin( angle ) * side * s * .95, by - s * .1, bz - Math.cos( angle ) * side * s * .95, .006, .006, .006 );
			px = nx;
			pz = nz;
			py -= .004;
			angle += ( rand() - .5 ) * .5;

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
	for ( const [ x, z, angle ] of [[ - 2.39, 4.57, .63 ], [ - .36, 5.35, - .43 ], [ - .29, 4.62, .05 ], [ - 1.88, 3.87, .33 ], [ - 1.99, 5.46, 2.9 ], [ - .42, 4.34, 2.2 ], [ - 1.62, 4.92, - .8 ]] ) cluster( x, z, angle );
	for ( let i = 0; i < 32; i ++ ) {

		const a = rand() * 6.28, r = .52 + rand() * 1.2;
		const x = - 1.32 + r * Math.cos( a ), z = 4.65 + r * Math.sin( a );
		const size = .038 + rand() * .046;
		if ( x < - 1.56 || x > - .23 ) flower( x, .02, z, size );

	}

	for ( const [ x, z, size, gold ] of [[ - 2.56, 4.09, .85, true ], [ .19, 4.9, .93, true ], [ - 2.88, 5.3, .86, false ], [ - 1.79, 2.89, .7, true ], [ .21, 3.05, .65, true ]] ) {

		const fruit = makeApple( gold );
		fruit.position.set( x, .06, z );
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
