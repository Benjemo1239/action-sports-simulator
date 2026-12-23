export const createAudio = () => {
  let context = null;
  let master = null;
  let windGain = null;
  let carveGain = null;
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

    const windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 400;
    windGain = context.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    const carveFilter = context.createBiquadFilter();
    carveFilter.type = 'bandpass';
    carveFilter.frequency.value = 1200;
    carveGain = context.createGain();
    carveGain.gain.value = 0;
    noise.connect(carveFilter);
    carveFilter.connect(carveGain);
    carveGain.connect(master);

    noise.start();
  };

  const update = (speed, steering, grounded) => {
    if (!context || !windGain || !carveGain) return;
    const t = context.currentTime;
    const speedFactor = Math.min(Math.abs(speed) / 30, 1);
    windGain.gain.setTargetAtTime(speedFactor * 0.15, t, 0.1);
    carveGain.gain.setTargetAtTime(grounded ? speedFactor * Math.abs(steering) * 0.2 : 0, t, 0.05);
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
