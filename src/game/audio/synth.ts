export type WaveType = "sine" | "square" | "triangle" | "sawtooth";

export interface ToneSpec {
  freq: number;
  dur: number;
  type: WaveType;
  vol: number;
  delay: number;
}

function sampleWave(type: WaveType, phase: number, t: number, freq: number): number {
  switch (type) {
    case "sine": return Math.sin(phase);
    case "square": return Math.sin(phase) >= 0 ? 1 : -1;
    case "triangle": return (2 / Math.PI) * Math.asin(Math.sin(phase));
    case "sawtooth": return 2 * (t * freq - Math.floor(0.5 + t * freq));
  }
}

function synthTone(spec: Pick<ToneSpec, "freq" | "dur" | "type" | "vol">, sampleRate: number): Float32Array {
  const n = Math.max(1, Math.floor(spec.dur * sampleRate));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const phase = 2 * Math.PI * spec.freq * t;
    const attack = Math.min(1, i / (sampleRate * 0.01));
    const release = Math.min(1, (n - i) / (sampleRate * 0.03));
    out[i] = sampleWave(spec.type, phase, t, spec.freq) * spec.vol * attack * release;
  }
  return out;
}

/** Mixes a sequence of (possibly overlapping) tones into one buffer — this
 * is how a multi-note "jingle" becomes a single playable sound. */
export function concatTones(specs: ToneSpec[], sampleRate = 22050): Float32Array {
  const totalDur = Math.max(...specs.map((s) => s.delay + s.dur));
  const out = new Float32Array(Math.ceil(totalDur * sampleRate) + 1);
  for (const s of specs) {
    const tone = synthTone(s, sampleRate);
    const startIdx = Math.floor(s.delay * sampleRate);
    for (let i = 0; i < tone.length && startIdx + i < out.length; i++) out[startIdx + i] += tone[i];
  }
  return out;
}

/** Soft, low, slowly-wandering hum — used as a self-contained ambient bed
 * so the city never feels silent, with no external audio asset required. */
export function synthAmbientLoop(durationSec = 6, sampleRate = 22050): Float32Array {
  const n = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(n);
  let walk = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    walk += (Math.random() - 0.5) * 0.01;
    walk = Math.max(-0.4, Math.min(0.4, walk));
    const hum = Math.sin(2 * Math.PI * 55 * t) * 0.05 + Math.sin(2 * Math.PI * 82.5 * t) * 0.03;
    // fade the loop edges so it can repeat without a click
    const edge = Math.min(1, i / (sampleRate * 0.3), (n - i) / (sampleRate * 0.3));
    out[i] = (hum + walk * 0.06) * edge;
  }
  return out;
}

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

/** Encodes mono float samples as a 16-bit PCM WAV Blob — this is what lets
 * Howler (which wants an audio file/URL, not raw samples) play procedurally
 * generated sound with zero external asset files. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}
