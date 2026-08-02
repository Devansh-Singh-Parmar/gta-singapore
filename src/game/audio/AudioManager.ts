import { Howl, Howler } from "howler";
import { concatTones, encodeWav, synthAmbientLoop, type ToneSpec } from "./synth";

const SAMPLE_RATE = 22050;

function tone(freq: number, dur: number, type: ToneSpec["type"], vol: number, delay = 0): ToneSpec {
  return { freq, dur, type, vol, delay };
}

const JINGLES: Record<string, ToneSpec[]> = {
  blip: [tone(880, 0.05, "square", 0.3)],
  pickup: [tone(660, 0.06, "triangle", 0.3), tone(990, 0.08, "triangle", 0.3, 0.05)],
  start: [tone(220, 0.08, "square", 0.3), tone(440, 0.12, "square", 0.3, 0.08)],
  success: [523, 659, 784, 1046].map((f, i) => tone(f, 0.16, "square", 0.32, i * 0.09)),
  fail: [392, 349, 261].map((f, i) => tone(f, 0.22, "sawtooth", 0.32, i * 0.13)),
  star: [tone(150, 0.15, "sawtooth", 0.28)],
  bump: [tone(200, 0.06, "triangle", 0.2)],
};

/** Every SFX/jingle is synthesized once at construction time into a WAV
 * Blob URL and handed to Howler — genuinely uses Howler for playback/mixing
 * while staying asset-free. */
export class AudioManager {
  private sounds = new Map<string, Howl>();
  private ambient: Howl | null = null;
  private muted = false;
  private ready = false;

  init(): void {
    if (this.ready) return;
    this.ready = true;
    for (const [name, specs] of Object.entries(JINGLES)) {
      const samples = concatTones(specs, SAMPLE_RATE);
      this.register(name, samples);
    }
    const ambientSamples = synthAmbientLoop(6, SAMPLE_RATE);
    const url = URL.createObjectURL(encodeWav(ambientSamples, SAMPLE_RATE));
    this.ambient = new Howl({ src: [url], format: ["wav"], loop: true, volume: 0.18 });
  }

  private register(name: string, samples: Float32Array): void {
    const url = URL.createObjectURL(encodeWav(samples, SAMPLE_RATE));
    this.sounds.set(name, new Howl({ src: [url], format: ["wav"], volume: 0.55 }));
  }

  play(name: string): void {
    if (this.muted) return;
    this.sounds.get(name)?.play();
  }

  startAmbient(): void {
    if (this.muted || !this.ambient) return;
    if (!this.ambient.playing()) this.ambient.play();
  }

  stopAmbient(): void {
    this.ambient?.stop();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
  }

  isMuted(): boolean {
    return this.muted;
  }
}

export const audio = new AudioManager();
