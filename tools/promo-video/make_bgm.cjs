const fs = require('fs');
const path = require('path');

// Synthesize a warm, cinematic 90-second Western-fantasy soundtrack (48kHz 16-bit Stereo WAV)
const SAMPLE_RATE = 48000;
const DURATION = 90;
const TOTAL_SAMPLES = SAMPLE_RATE * DURATION;

const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

// D Dorian / D minor epic progression: Dm -> Bb -> F -> C (each chord 4 seconds = 16s loop)
const CHORDS = [
  { bass: 73.42, pad: [146.83, 220.00, 261.63, 293.66], arp: [293.66, 349.23, 440.00, 523.25, 587.33, 440.00, 349.23, 293.66] }, // Dm7
  { bass: 58.27, pad: [116.54, 174.61, 220.00, 293.66], arp: [233.08, 293.66, 349.23, 440.00, 587.33, 440.00, 349.23, 293.66] }, // Bbmaj7
  { bass: 87.31, pad: [174.61, 220.00, 261.63, 349.23], arp: [261.63, 349.23, 440.00, 523.25, 659.25, 523.25, 440.00, 349.23] }, // Fmaj7
  { bass: 65.41, pad: [130.81, 196.00, 246.94, 293.66], arp: [261.63, 293.66, 392.00, 493.88, 587.33, 493.88, 392.00, 329.63] }, // Cadd9
];

const MELODY = [
  // Simple soaring heroic D-minor motif (note freq, startBeat, durBeats) — 1 beat = 0.5s (120 BPM)
  [587.33, 0, 3], [659.25, 3, 1], [698.46, 4, 3], [659.25, 7, 1],
  [587.33, 8, 2], [523.25, 10, 2], [440.00, 12, 4],
  [587.33, 16, 2], [698.46, 18, 2], [880.00, 20, 3], [783.99, 23, 1],
  [698.46, 24, 2], [659.25, 26, 2], [587.33, 28, 4],
];

// Act energy envelope (builds smoothly through Acts 2-5, resolves gently in Act 6)
function actEnergy(t) {
  if (t < 4) return 0.35 + 0.45 * (t / 4);
  if (t < 13) return 0.72;
  if (t < 46) return 0.82;
  if (t < 79) return 0.96;
  if (t < 86) return 0.80 - 0.30 * ((t - 79) / 7);
  return Math.max(0, 0.50 * (1 - (t - 86) / 4));
}

// 1. Warm strings pad + sub-bass
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const chordIdx = Math.floor(t / 4) % CHORDS.length;
  const localT = t % 4;
  const ch = CHORDS[chordIdx];
  const env = Math.min(1, localT / 0.45) * Math.min(1, (4 - localT) / 0.35);
  const energy = actEnergy(t);

  // Bass cello
  const bass = (Math.sin(2 * Math.PI * ch.bass * t) * 0.7 + Math.sin(2 * Math.PI * ch.bass * 2 * t) * 0.3) * 0.17 * env * energy;

  // Lush detuned strings pad
  let padL = 0, padR = 0;
  for (let p = 0; p < ch.pad.length; p++) {
    const f = ch.pad[p];
    const vib = Math.sin(2 * Math.PI * (4.6 + p * 0.2) * t) * 0.002;
    const s1 = Math.sin(2 * Math.PI * f * (1 + vib) * t) + 0.35 * Math.sin(2 * Math.PI * f * 2 * t) + 0.12 * Math.sin(2 * Math.PI * f * 3 * t);
    const s2 = Math.sin(2 * Math.PI * f * (1.002 - vib) * t) + 0.30 * Math.sin(2 * Math.PI * f * 2 * t);
    padL += s1 * 0.042;
    padR += s2 * 0.042;
  }

  left[i] += bass + padL * env * energy;
  right[i] += bass + padR * env * energy;
}

// 2. Medieval harp arpeggios (every 0.5s)
const noteLen = Math.floor(SAMPLE_RATE * 1.4);
for (let step = 0; step < DURATION * 2; step++) {
  const startT = step * 0.5;
  const chordIdx = Math.floor(startT / 4) % CHORDS.length;
  const ch = CHORDS[chordIdx];
  const freq = ch.arp[step % ch.arp.length];
  const startIdx = Math.floor(startT * SAMPLE_RATE);
  const pan = (step % 2 === 0) ? 0.38 : 0.62;
  const amp = 0.095 * actEnergy(startT);

  for (let k = 0; k < noteLen && startIdx + k < TOTAL_SAMPLES; k++) {
    const dt = k / SAMPLE_RATE;
    const env = Math.min(1, dt / 0.006) * Math.exp(-dt * 3.8);
    const sig = (Math.sin(2 * Math.PI * freq * dt) + 0.42 * Math.sin(2 * Math.PI * freq * 2 * dt) * Math.exp(-dt * 5) + 0.18 * Math.sin(2 * Math.PI * freq * 3 * dt) * Math.exp(-dt * 8)) * env * amp;
    left[startIdx + k] += sig * (1 - pan);
    right[startIdx + k] += sig * pan;
  }
}

// 3. Heroic horn/flute lead melody during Acts 2-5 (t = 16..80)
for (let cycle = 1; cycle <= 4; cycle++) {
  const baseT = cycle * 16;
  for (const [freq, beat, dur] of MELODY) {
    const startT = baseT + beat * 0.5;
    if (startT >= 84) continue;
    const durS = dur * 0.5;
    const startIdx = Math.floor(startT * SAMPLE_RATE);
    const len = Math.floor((durS + 0.35) * SAMPLE_RATE);
    const amp = 0.075 * actEnergy(startT);
    for (let k = 0; k < len && startIdx + k < TOTAL_SAMPLES; k++) {
      const dt = k / SAMPLE_RATE;
      const env = Math.min(1, dt / 0.09) * (dt < durS ? 1 : Math.exp(-(dt - durS) * 7));
      const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * dt);
      const sig = (Math.sin(2 * Math.PI * freq * vib * dt) * 0.72 + Math.sin(2 * Math.PI * freq * 2 * vib * dt) * 0.22 + Math.sin(2 * Math.PI * freq * 3 * dt) * 0.06) * env * amp;
      left[startIdx + k] += sig * 0.52;
      right[startIdx + k] += sig * 0.48;
    }
  }
}

// 4. Subtle cinematic timpani boom on act transitions (0, 13, 29, 46, 64, 79s)
for (const hitT of [0.2, 13.0, 29.0, 46.0, 64.0, 79.0]) {
  const startIdx = Math.floor(hitT * SAMPLE_RATE);
  const len = Math.floor(SAMPLE_RATE * 1.8);
  for (let k = 0; k < len && startIdx + k < TOTAL_SAMPLES; k++) {
    const dt = k / SAMPLE_RATE;
    const f = 95 * Math.exp(-dt * 4.5) + 46;
    const env = Math.min(1, dt / 0.008) * Math.exp(-dt * 2.8);
    const sig = Math.sin(2 * Math.PI * f * dt) * env * 0.24;
    left[startIdx + k] += sig;
    right[startIdx + k] += sig;
  }
}

// Master fade-in/out & soft limiter -> 16-bit PCM WAV
const wavBuf = Buffer.alloc(44 + TOTAL_SAMPLES * 4);
wavBuf.write('RIFF', 0);
wavBuf.writeUInt32LE(36 + TOTAL_SAMPLES * 4, 4);
wavBuf.write('WAVE', 8);
wavBuf.write('fmt ', 12);
wavBuf.writeUInt32LE(16, 16);
wavBuf.writeUInt16LE(1, 20);
wavBuf.writeUInt16LE(2, 22);
wavBuf.writeUInt32LE(SAMPLE_RATE, 24);
wavBuf.writeUInt32LE(SAMPLE_RATE * 4, 28);
wavBuf.writeUInt16LE(4, 32);
wavBuf.writeUInt16LE(16, 34);
wavBuf.write('data', 36);
wavBuf.writeUInt32LE(TOTAL_SAMPLES * 4, 40);

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const fade = Math.min(1, t / 1.5) * Math.min(1, (DURATION - t) / 3.0);
  const l = Math.tanh(left[i] * fade * 1.15);
  const r = Math.tanh(right[i] * fade * 1.15);
  wavBuf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(l * 32767))), 44 + i * 4);
  wavBuf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(r * 32767))), 44 + i * 4 + 2);
}

const outPath = path.join(__dirname, 'bgm.wav');
fs.writeFileSync(outPath, wavBuf);
console.log('Generated soundtrack:', outPath, '| bytes:', wavBuf.length);
