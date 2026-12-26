export const createAudio = () => {
  let context = null;
  let master = null;
  let windGain = null;
  let carveGain = null;
  let carveFilter = null;
  let muted = false;
  let started = false;

  const start = () => {
    if (started) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    started = true;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(context.destination);

    const bufferSize = context.sampleRate * 2;
    const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Wind: lowpass, cutoff rises with speed
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 400;
    windGain = context.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    // Edge/carve sound: bandpass, frequency depends on surface type
    carveFilter = context.createBiquadFilter();
    carveFilter.type = 'bandpass';
    carveFilter.frequency.value = 1200;
    carveFilter.Q.value = 1.5;
    carveGain = context.createGain();
    carveGain.gain.value = 0;
    noise.connect(carveFilter);
    carveFilter.connect(carveGain);
    carveGain.connect(master);

    noise.start();
  };

  // surfaceType: 0 = groomed piste, 1 = ice, 2 = deep powder
  const update = (speed, steering, grounded, surfaceType = 0) => {
    if (!context || !windGain || !carveGain || !carveFilter) return;
    const t = context.currentTime;
    const speedFactor = Math.min(Math.abs(speed) / 30, 1);

    // Wind gets louder and brighter with speed
    windGain.gain.setTargetAtTime(speedFactor * 0.15, t, 0.1);

    const carveActive = grounded && Math.abs(steering) > 0.1 && speedFactor > 0.05;
    const brakeBoost = grounded ? 1 : 0;
    const carveVolume = carveActive ? speedFactor * Math.abs(steering) * 0.2 : 0;
    carveGain.gain.setTargetAtTime(carveVolume, t, 0.05);

    // Surface-dependent edge tone:
    // ice = high, thin scrape | piste = mid crunch | powder = low, dull whoosh
    let frequency = 1200;
    let q = 1.5;
    if (surfaceType === 1) {
      frequency = 3500; // ice: high-pitched scrape
      q = 4.0;
    } else if (surfaceType === 2) {
      frequency = 350; // powder: low, dull
      q = 0.8;
    }
    carveFilter.frequency.setTargetAtTime(frequency, t, 0.08);
    carveFilter.Q.setTargetAtTime(q, t, 0.08);
  };

  const setMuted = (value) => {
    muted = value;
    if (master && context) master.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.05);
  };

  const toggleMuted = () => {
    setMuted(!muted);
    return muted;
  };

  return { start, update, setMuted, toggleMuted, isMuted: () => muted };
};
