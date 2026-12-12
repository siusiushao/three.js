// Build the sound graph inside the click handler. No audio requests or autoplay.
export function createSound() {

	let context, gain, filter, noise;
	let enabled = false;
	let shimmer;
	let depth = 1;

	function mix() {

		if ( ! context ) return;
		filter.frequency.setTargetAtTime( 280 + 2400 * ( 1 - depth ), context.currentTime, .09 );
		gain.gain.setTargetAtTime( enabled && ! document.hidden ? .08 : 0, context.currentTime, .14 );

	}

	return {
		async toggle() {

			if ( ! context ) {

				context = new AudioContext();
				gain = context.createGain();
				gain.gain.value = 0;
				filter = context.createBiquadFilter();
				const buffer = context.createBuffer( 1, context.sampleRate * 6, context.sampleRate );
				const data = buffer.getChannelData( 0 );
				for ( let i = 0; i < data.length; i ++ ) {

					data[ i ] = ( Math.random() * 2 - 1 ) * ( .6 + .3 * Math.sin( i * 2 * Math.PI / data.length ) );

				}

				noise = context.createBufferSource();
				noise.buffer = buffer;
				noise.loop = true;
				noise.connect( filter ).connect( gain ).connect( context.destination );
				noise.start();
				// Small, irregular upward sweeps in a quiet loop, softened by the same filter.
				const length = context.sampleRate * 11;
				const bubbles = context.createBuffer( 1, length, context.sampleRate );
				const samples = bubbles.getChannelData( 0 );
				for ( let i = 0; i < 31; i ++ ) {

					const onset = Math.floor( Math.random() * ( length - context.sampleRate / 4 ) );
					const frequency = 220 + Math.random() * 470;
					for ( let j = 0; j < context.sampleRate / 5; j ++ ) {

						const t = j / context.sampleRate;
						samples[ onset + j ] += .062 * Math.sin( 2 * Math.PI * frequency * t * ( 1 + 2 * t ) ) * Math.exp( - 34 * t );

					}

				}

				shimmer = context.createBufferSource();
				shimmer.buffer = bubbles;
				shimmer.loop = true;
				shimmer.connect( filter );
				shimmer.start();

			}

			await context.resume();
			enabled = ! enabled;
			mix();
			return enabled;

		},
		dive( value ) {

			if ( value === depth ) return;
			depth = value;
			mix();

		},
		hide( hidden ) {

			if ( ! context || ! enabled ) return;
			if ( hidden ) context.suspend();
			else context.resume().catch( () => {} );

		},
		dispose() {

			noise?.stop();
			shimmer?.stop();
			context?.close();

		}
	};

}
