let audioCtx;
let enabled = true;

export function setSoundEnabled(value) {
  enabled = value;
}

// Inisialisasi lewat interaksi pengguna agar browser mengizinkan efek suara.
export function prepareAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context || !enabled) return;
  try {
    audioCtx ??= new Context();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch {
    // Sesi foto tetap berjalan pada perangkat tanpa dukungan audio.
    return null;
  }
}


export function playBeep(hz = 440, duration = 0.1, type = 'sine') {
  if (!prepareAudio()) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

export function playShutter() {
  if (!prepareAudio()) return;
  
  // Noise burst
  const bufferSize = audioCtx.sampleRate * 0.1; // 100ms
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.02)); // decay
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  const gain = audioCtx.createGain();
  gain.gain.value = 0.5;
  
  // Click
  const osc = audioCtx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(150, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.05);
  const oscGain = audioCtx.createGain();
  oscGain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  oscGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
  
  noise.connect(gain);
  gain.connect(audioCtx.destination);
  osc.connect(oscGain);
  oscGain.connect(audioCtx.destination);
  
  noise.start();
  osc.start();
  osc.stop(audioCtx.currentTime + 0.1);
}
