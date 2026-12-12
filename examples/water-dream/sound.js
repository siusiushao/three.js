// Build the sound graph inside the click handler. No audio requests or autoplay.
export function createSound() {

	let context, gain, filter, noise;
	let enabled = false;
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
			context?.close();

		}
	};

}
