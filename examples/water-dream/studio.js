import {
	AdditiveBlending, Color, DoubleSide, Group, MeshBasicMaterial, MeshStandardMaterial,
	PlaneGeometry, PointLight, ShaderMaterial, Shape, ShapeGeometry, TorusGeometry
} from 'three';
import { batch, lathe, mesh, paint, randomStream } from './geometry.js';
import { timing } from './timeline.js';

const brass = 0xc49352, oak = 0x87553b, frame = 0x376066;
const spines = [ 0x304843, 0x664234, 0xa59169, 0x28434c, 0x7e5646, 0x50533b, 0x938468, 0x294045 ];

function windowLight( room, kit, place, rand ) {

	const cx = .22, base = .42, cz = - 3.62, radius = 1.76, top = 2.77;
	const shape = new Shape();
	shape.moveTo( - radius, base );
	shape.lineTo( radius, base );
	shape.absarc( 0, top, radius, 0, Math.PI, false );
	shape.closePath();

	const map = paint( 512, 640, ( ctx, w, h ) => {

		const sky = ctx.createLinearGradient( 0, 0, 0, h );
		for ( const [ s, tint ] of [[ 0, '#fffedb' ], [ .18, '#c3f4df' ], [ .52, '#60b7b8' ], [ 1, '#256375' ]] ) sky.addColorStop( s, tint );
		ctx.fillStyle = sky;
		ctx.fillRect( 0, 0, w, h );
		for ( let i = 0; i < 680; i ++ ) {

			const x = rand() * w, y = rand() ** 2 * h;
			ctx.fillStyle = rand() < .5 ? '#f5ffe430' : '#4e939e20';
			ctx.beginPath();
			ctx.ellipse( x, y, rand() * 46, rand() * ( 2 + y * .03 ), - .12, 0, Math.PI * 2 );
			ctx.fill();

		}

		// Distant submerged stems soften the boundary of the window.
		for ( let i = 0; i < 84; i ++ ) {

			let x = rand() * w;
			let y = h;
			ctx.fillStyle = rand() < .55 ? '#10506033' : '#33726f33';
			const count = ( .23 + Math.abs( x / w - .5 ) ) * rand() * 60;
			for ( let j = 0; j < count; j ++ ) {

				x += Math.sin( i + j * .28 ) * 3;
				y -= 8;
				ctx.beginPath();
				ctx.ellipse( x + 7 * Math.sin( j * Math.PI / 2 ), y, 4, rand() * 16, Math.sin( j ) * .98, 0, Math.PI * 2 );
				ctx.fill();

			}

		}

	} );
	const geo = new ShapeGeometry( shape, 54 );
	const { uv, position } = geo.attributes;
	for ( let i = 0; i < uv.count; i ++ ) uv.setXY( i, .5 + position.getX( i ) / ( radius * 2.01 ), ( position.getY( i ) - base ) / ( top + radius - base + .01 ) );
	mesh( room, geo, new MeshBasicMaterial( { map, fog: false } ), cx, 0, cz );

	for ( const [ r, width ] of [[ radius, .082 ], [ radius + .15, .045 ], [ radius - .09, .023 ]] ) {

		place( new TorusGeometry( r, width, 8, 72, Math.PI ), frame, cx, top, cz + .07, 1, 1, 1 );
		for ( const side of [ - 1, 1 ] ) place( kit.box, frame, cx + side * r, ( top + base ) / 2, cz + .07, width * 2, top - base, .17 );

	}

	for ( let i = - 1; i <= 1; i ++ ) place( kit.box, frame, cx + i * radius * .5, ( base + top ) / 2, cz + .08, .056, top - base, .084 );
	for ( let i = 1; i < 6; i ++ ) {

		const a = i * Math.PI / 6;
		place( kit.box, frame, cx + .88 * Math.cos( a ), top + .88 * Math.sin( a ), cz + .09, .044, radius, .076, 0, 0, a - Math.PI / 2 );

	}

	place( new TorusGeometry( .49, .029, 6, 36, Math.PI ), frame, cx, top, cz + .13, 1, 1, 1 );
	for ( const y of [ base, 1.58, top ] ) place( kit.box, frame, cx, y, cz + .13, 3.59, .075, .13 );
	place( kit.box, 0x94a492, cx, base, cz + .07, 4.18, .15, .62 );

}

function lamp( room, kit, place ) {

	const x = .93, z = - 1.48;
	const metal = new MeshStandardMaterial( { color: brass, roughness: .35, metalness: .36 } );
	mesh( room, lathe( [[ .24, 0 ], [ .24, .055 ], [ .22, .072 ], [ .14, .085 ], [ .065, .145 ],
		[ .048, .26 ], [ .028, .29 ], [ .028, .84 ], [ .081, .88 ], [ .093, .98 ], [ .03, 1.18 ]] ), metal, x, 0, z );
	const glow = new PointLight( 0xffac51, 3.5, 3.5, 2 );
	glow.position.set( x, .83, z );
	room.add( glow );

	const shade = lathe( [[ .48, .89 ], [ .266, 1.35 ], [ .245, 1.36 ]], 112 );
	const p = shade.attributes.position;
	const stripe = paint( 224, 64, ( ctx, w, h ) => {

		const gradient = ctx.createLinearGradient( 0, 0, 0, h );
		gradient.addColorStop( 0, '#fdaf4f' );
		gradient.addColorStop( .62, '#ffe695' );
		gradient.addColorStop( 1, '#fffad6' );
		ctx.fillStyle = gradient;
		ctx.fillRect( 0, 0, w, h );
		ctx.fillStyle = '#a3521936';
		for ( let i = 0; i < w; i += 4 ) ctx.fillRect( i, 0, 1.4, h );

	} );
	for ( let i = 0; i < p.count; i ++ ) {

		if ( Math.floor( i / 3 ) % 2 === 1 ) p.setXYZ( i, p.getX( i ) * .97, p.getY( i ), p.getZ( i ) * .97 );

	}

	mesh( room, shade, new MeshBasicMaterial( { map: stripe, side: DoubleSide, fog: false } ), x, 0, z );
	for ( const [ y, radius ] of [[ .89, .48 ], [ 1.35, .26 ]] ) mesh( room, new TorusGeometry( radius, .012, 6, 72 ), metal, x, y, z ).rotation.x = Math.PI / 2;
	place( kit.rod, brass, x + .26, .79, z, .005, .27, .005 );
	place( kit.ball, brass, x + .26, .65, z, .027, .038, .027 );
	const halo = paint( 128, 128, ctx => {

		const grad = ctx.createRadialGradient( 64, 64, 0, 64, 64, 64 );
		grad.addColorStop( 0, '#ffc47caa' );
		grad.addColorStop( .32, '#ff9f4660' );
		grad.addColorStop( 1, '#fa903400' );
		ctx.fillStyle = grad;
		ctx.fillRect( 0, 0, 128, 128 );

	} );
	mesh( room, new PlaneGeometry( 2.8, 2.8 ), new MeshBasicMaterial( { map: halo, depthWrite: false, blending: AdditiveBlending, transparent: true, fog: false } ), x, 1, z + .46 );

}

function stationery( room, place, kit, rand ) {

	const map = paint( 256, 350, ( ctx, w, h ) => {

		ctx.fillStyle = '#fff3ce';
		ctx.fillRect( 0, 0, w, h );
		ctx.fillStyle = '#7e6855';
		ctx.fillRect( 24, 42, 110, 7 );
		for ( let i = 0; i < 24; i ++ ) {

			for ( let x = 24; x < w - 38; x += 25 ) ctx.fillRect( x, 74 + 10 * i, 5 + rand() * 19, 1.6 );

		}

	} );
	const paper = new MeshStandardMaterial( { map, side: DoubleSide } );
	const page = new PlaneGeometry( .4, .56, 10, 10 );
	const p = page.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) p.setZ( i, .073 * Math.sin( p.getX( i ) * 10 + .72 ) + p.getY( i ) ** 2 * .44 );
	page.computeVertexNormals();
	const sheets = [];
	for ( const [ x, y, z, rot ] of [[ - 1.39, 1.39, - .84, .58 ], [ 1.85, 1.95, - .66, - .37 ], [ - .91, 2.58, - 1.84, - .35 ], [ - 2.1, 1.78, .18, - .66 ], [ 1.26, 2.66, .22, .4 ], [ .5, 3.68, - 1.31, .42 ]] ) {

		const sheet = mesh( room, page, paper, x, y, z );
		sheet.rotation.set( - 1.15, rot * .75, rot );
		sheets.push( { sheet, y, rot } );

	}

	for ( const sign of [ - 1, 1 ] ) {

		place( kit.box, 0x553926, - .72 + sign * .202, .03, - .825, .427, .046, .605, 0, 0, sign * .06 );
		place( kit.box, 0xfbf0ca, - .72 + sign * .2, .072, - .825, .394, .072, .568, 0, 0, sign * .1 );
		const sheet = mesh( room, page, paper, - .72 + sign * .2, .106, - .825 );
		sheet.rotation.set( - Math.PI / 2, sign * .1, 0 );
		sheet.scale.z = .37;

	}

	return clock => {

		for ( let i = 0; i < sheets.length; i ++ ) {

			const { sheet, y, rot } = sheets[ i ];
			sheet.position.y = y + Math.sin( clock * .39 + i ) * .095;
			sheet.rotation.x = - 1.09 + .29 * Math.sin( clock * .35 + i );
			sheet.rotation.z = rot + .23 * Math.sin( clock * .4 + i * 1.6 );

		}

	};

}

export function createStudio( world, kit ) {

	const room = new Group();
	room.position.y = - 6;
	world.add( room );
	const { place, flush } = batch( room, kit );
	const rand = randomStream( 915 );
	const box = ( ...args ) => place( kit.box, ...args );
	const grain = paint( 512, 256, ( ctx, w, h ) => {

		ctx.fillStyle = '#f7e7d1';
		ctx.fillRect( 0, 0, w, h );
		for ( let i = 0; i < 1600; i ++ ) {

			ctx.fillStyle = rand() < .5 ? '#733c2021' : '#fffde527';
			ctx.fillRect( rand() * w, rand() * h, rand() * 370, .4 + rand() );

		}

	} );
	const wood = new MeshStandardMaterial( { map: grain, roughness: .58, bumpMap: grain, bumpScale: .008 } );
	const board = ( x, y, z, w, h, d, tint = oak ) => box( tint, x, y, z, w, h, d, 0, 0, 0, wood );
	const vase = lathe( [[ .5, 0 ], [ .78, .09 ], [ 1, .42 ], [ .77, .64 ], [ .41, .77 ], [ .38, .96 ], [ .44, 1 ]] );

	function books( x, y, z, n ) {

		for ( let i = 0; i < n; i ++ ) {

			const w = .065 + rand() * .109, h = .32 + rand() * .37;
			const tint = spines[ Math.floor( rand() * spines.length ) ];
			box( tint, x + w / 2, y + h / 2, z, w, h, .31 );
			for ( const dy of [ .072, h - .07, h - .095 ] ) box( 0xc0a574, x + w / 2, y + dy, z + .157, w * .91, .009, .003 );
			x += w + .008;

		}

	}

	function stack( x, y, z, count ) {

		for ( let i = 0; i < count; i ++ ) {

			const a = rand() * .33 - .16, w = .5 + rand() * .14;
			box( spines[ i % 8 ], x, y + .05, z, w, .102, .406, 0, a, 0 );
			box( 0xe6d6b3, x, y + .05, z, w - .016, .076, .417, 0, a, 0 );
			y += .103;

		}

	}

	function plant( x, y, z, scale, pot = true ) {

		if ( pot ) place( vase, 0x6b9b91, x, y, z, .23 * scale, .48 * scale, .23 * scale );
		for ( let i = 0; i < 28; i ++ ) {

			const length = scale * ( .34 + rand() * .65 );
			const green = new Color().setHSL( .38 + rand() * .1, .32 + rand() * .47, .11 + rand() * .22 );
			place( kit.leaf, green, x, y + ( pot ? .42 * scale : 0 ), z, length * ( .17 + rand() * .32 ), length, length, rand() * 1.32 - .66, rand() * 4, rand() * 2.86 - 1.43, kit.foliage );

		}

	}

	// The back wall stops just under the surface; above it the garden owns the frame.
	box( 0x376467, - .7, 1.96, - 3.97, 18, 7.68, .35 );
	for ( let i = 0; i < 26; i ++ ) board( - .62, - 1.71, i * .42 - 3.6, 14, .1, .416, 0x505a50 );
	windowLight( room, kit, place, rand );

	for ( const x of [ - 3.12, 3.16, - 5.06 ] ) {

		board( x, 1.11, - 3.42, 1.89, 5.54, .12, 0x273c3d );
		for ( const dx of [ - .92, .92 ] ) board( x + dx, 1.11, - 3.23, .087, 5.54, .57 );
		for ( let i = 0; i < 7; i ++ ) {

			const y = - 1.56 + i * .885;
			board( x, y, - 3.18, 1.87, .09, .56 );
			if ( i % 3 !== 1 ) books( x - .82, y + .045, - 3.09, 7 + Math.floor( rand() * 6 ) );
			else {

				stack( x - .42, y + .045, - 3.14, 4 );
				plant( x + .41, y + .045, - 3.17, .58 );

			}

		}

	}

	// Trailing vines outline the opening from above.
	for ( let i = 0; i < 24; i ++ ) {

		const x = rand() * 5.6 - 2.6;
		const count = 4 + Math.floor( rand() * 10 + 6 * Math.abs( x ) );
		for ( let j = 0; j < count; j ++ ) {

			const dx = x + .12 * Math.sin( i + j * .51 );
			const y = 4.87 - .103 * j;
			place( kit.rod, 0x2e5042, dx, y, - 3, .009, .13, .009, 0, 0, .55 * Math.cos( i + j * .51 ) );
			place( kit.leaf, rand() > .5 ? 0x3a6e46 : 0x184d43, dx, y, - 3, .13, .25, .18, .32, rand() - .5, j % 2 ? 2.3 : - 2.3, kit.foliage );

		}

	}

	plant( 1.51, .5, - 3.45, .85 );
	plant( - 1.29, .5, - 3.35, 1.25 );
	books( - .67, .5, - 3.47, 4 );
	plant( 2.96, - 1.67, - 1.02, 1.85 );
	plant( - 2.83, - 1.7, .61, 1.78 );
	plant( 1.74, - 1.61, .89, 1.06 );
	plant( - 3.27, - 1.31, 1.96, 1.52, false );

	board( - .09, - .084, - 1.28, 4.22, .158, 1.68, 0x9b6c4b );
	board( - .09, - .184, - 1.28, 4.14, .06, 1.57 );
	board( - .09, - .345, - 1.33, 4.04, .3, 1.35, 0x5b382a );
	for ( const x of [ - 1.42, - .08, 1.26 ] ) {

		board( x, - .34, - .614, 1.284, .24, .12, 0x8c583a );
		place( kit.ball, brass, x, - .34, - .537, .056, .042, .044 );

	}

	for ( const x of [ - 1.94, 1.76 ] ) {

		for ( const z of [ - 1.92, - .63 ] ) {

			board( x, - .95, z, .155, 1.48, .155, 0x643e2e );
			board( x, - .57, z, .186, .07, .186, brass );

		}

	}

	stack( 1.57, 0, - .86, 3 );
	stack( - 1.62, 0, - .89, 2 );
	books( - 1.81, 0, - 1.8, 5 );
	plant( - 1.97, 0, - 1.42, .74 );
	place( kit.rod, 0xb9b999, - .8, .16, - 1.52, .115, .32, .115 );
	for ( let i = 0; i < 10; i ++ ) place( kit.rod, spines[ i % 8 ], - .8 + rand() * .12 - .06, .36, - 1.52 + rand() * .12, .013, .36 + rand() * .18, .013, rand() * .37, 0, rand() * .56 - .28 );

	// A bentwood chair, set just off axis to leave the apple visible.
	for ( const dx of [ - .45, .45 ] ) {

		for ( const z of [ .43, - .35 ] ) place( kit.rod, oak, - 1.52 + dx, z > 0 ? - .58 : - 1.17, z, .048, z > 0 ? 2.17 : .98, .048 );

	}

	board( - 1.52, - .71, .021, 1.02, .13, .92 );
	board( - 1.52, .39, .438, 1.08, .216, .125 );
	for ( let i = - 3; i <= 3; i ++ ) place( kit.rod, oak, - 1.52 + .11 * i, - .19, .425, .022, 1.02, .022 );

	lamp( room, kit, place );
	const contact = paint( 128, 128, ctx => {

		const shade = ctx.createRadialGradient( 64, 64, 0, 64, 64, 64 );
		shade.addColorStop( 0, '#11100de6' );
		shade.addColorStop( .6, '#1e170f94' );
		shade.addColorStop( 1, '#100c0600' );
		ctx.fillStyle = shade;
		ctx.fillRect( 0, 0, 128, 128 );

	} );
	const shadow = new MeshBasicMaterial( { map: contact, transparent: true, depthWrite: false, fog: false } );
	const patch = new PlaneGeometry();
	for ( const [ x, z, w, d ] of [[ 0, - .88, 1.02, .81 ], [ .93, - 1.48, .79, .69 ], [ - 1.62, - .89, 1.11, .77 ],
		[ 1.55, - .87, 1.12, .71 ], [ - .72, - .82, 1.29, .74 ], [ - .8, - 1.52, .49, .56 ]] ) {

		const spot = mesh( room, patch, shadow, x, .004, z );
		spot.rotation.x = - Math.PI / 2;
		spot.scale.set( w, d, 1 );

	}

	const drift = stationery( room, place, kit, rand );
	flush();

	// Grazing highlights describe the bowl without a second scene transmission pass.
	const glass = new ShaderMaterial( {
		transparent: true, depthWrite: false,
		vertexShader: /* glsl */`
			varying vec3 n, v;
			void main(){
				vec4 p = modelViewMatrix * vec4(position, 1.);
				v = -p.xyz;
				n = normalMatrix * normal;
				gl_Position = projectionMatrix * p;
			}
		`,
		fragmentShader: /* glsl */`
			varying vec3 n, v;
			void main(){
				vec3 eye = normalize(v);
				vec3 norm = normalize(n);
				float fresnel = pow(1.-abs(dot(norm,eye)), 2.6);
				vec3 r = reflect(-eye,norm);
				float strip = pow(max(0.,1.-abs(r.x+.88)), 46.) * smoothstep(-.15,.75,r.y);
				float light = pow(max(0.,dot(r, normalize(vec3(.81,.6,-.1)))), 55.);
				gl_FragColor = vec4(mix(vec3(.53,.91,.89),vec3(1.,.7,.4),light),
					.028 + .41 * fresnel + .51 * strip + .83 * light);
			}
		`
	} );
	mesh( room, lathe( [[ .02, .02 ], [ .31, .02 ], [ .41, .21 ], [ .448, .48 ], [ .414, .63 ]], 56 ), glass, 0, 0, - .88 );
	const rim = new MeshBasicMaterial( { color: 0xd4ffef, transparent: true, opacity: .36, depthWrite: false } );
	for ( const [ y, r ] of [[ .63, .414 ], [ .035, .31 ]] ) mesh( room, new TorusGeometry( r, .006, 6, 80 ), rim, 0, y, - .88 ).rotation.x = Math.PI / 2;

	// From the garden the room is lost in deep water. It joins the frame while the
	// splash still fills the view, just before the lens goes under.
	return ( time, clock ) => {

		room.visible = time > timing.dive - .5;
		drift( clock );

	};

}
