import { material, matOf } from '../world/blocks.ts'
import { ui } from './session.ts'
/** Short sounds made in code: a tuned knock that depends on the material. */
export class Sound {
  private c: AudioContext | null = null; private noise: AudioBuffer | null = null
  wake() { if (this.c || !ui.set.sound) { void this.c?.resume(); return } try { this.c = new AudioContext(); const b = this.noise = this.c.createBuffer(1, this.c.sampleRate / 5, this.c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } catch { this.c = null } }
  private knock(f: number, len: number, vol: number, air: number, drop = 0.6) {
    const c = this.c; if (!c || !ui.set.sound) return
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * drop, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len)
    const n = c.createBufferSource(), h = c.createGain(), q = c.createBiquadFilter(); n.buffer = this.noise; q.type = 'bandpass'; q.frequency.value = f * 5; h.gain.setValueAtTime(vol * air, t); h.gain.exponentialRampToValueAtTime(0.001, t + len * 0.6); n.connect(q).connect(h).connect(c.destination); n.start(t); n.stop(t + len)
  }
  private pitch(b: number) { const g = material(matOf(b))?.group; return g === 'stone' ? 190 : g === 'wood' ? 300 : g === 'light' ? 720 : g === 'green' || g === 'plant' ? 150 : g === 'ground' ? 120 : 240 }
  place(b = 40) { this.knock(this.pitch(b) * (0.95 + Math.random() * 0.1), 0.11, 0.16, 1.1) }
  remove(b: number) { this.knock(this.pitch(b) * 0.7, 0.14, 0.13, 2, 0.45) }
  splash() { this.knock(260, 0.22, 0.06, 6, 1.6) }
  tick() { this.knock(880, 0.05, 0.05, 0.2, 0.9) }
  done() { [392, 494, 587, 784].forEach((f, i) => setTimeout(() => this.knock(f, 0.4, 0.11, 0.05, 1), i * 110)) }
}
