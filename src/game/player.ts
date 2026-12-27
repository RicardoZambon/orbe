import { isWater } from '../world/blocks.ts'
import { H } from '../world/geo.ts'
import type { World } from '../world/store.ts'
export type Move = { ahead: number; side: number; up: number; run: boolean }
const HALF = 0.3, TALL = 1.78, EYE = 1.62, STEP = 0.56
/** The body of the player: walking, jumping, swimming and flying. `y` is the height of the feet. x is not wrapped, so that a walk around the world stays smooth. */
export class Player {
  x = 0; y = 100; z = 0; yaw = 0; pitch = 0; vx = 0; vy = 0; vz = 0; flying = true; ground = false; speed = 1; private lift = 0
  get eyeY() { return this.y + EYE - this.lift }
  box(x = this.x, y = this.y, z = this.z) { return [x - HALF, y, z - HALF, x + HALF, y + TALL, z + HALF] as const }
  touches(bx: number, by: number, bz: number) { const [a, b, c, d, e, f] = this.box(); return bx + 1 > a && bx < d && by + 1 > b && by < e && bz + 1 > c && bz < f }
  wet(w: World, h = 0.9) { return isWater(w.get(Math.floor(this.x), Math.floor(this.y + h), Math.floor(this.z))) }
  update(w: World, m: Move, dt: number) {
    dt = Math.min(dt, 0.1)
    if (!w.loaded(Math.floor(this.x), Math.floor(this.z)) && !this.flying) return
    const swim = !this.flying && this.wet(w, 0.7), sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), len = Math.max(1, Math.hypot(m.ahead, m.side))
    const top = this.flying ? (m.run ? 46 : 11) * this.speed : swim ? 3.4 : m.run ? 7.4 : 4.6
    const tx = (-sin * m.ahead + cos * m.side) / len * top, tz = (-cos * m.ahead - sin * m.side) / len * top, grip = 1 - Math.exp(-dt * (this.flying ? 7 : this.ground ? 14 : swim ? 5 : 3))
    this.vx += (tx - this.vx) * grip; this.vz += (tz - this.vz) * grip
    if (this.flying) this.vy += (m.up * top * 0.8 - this.vy) * grip
    else if (swim) this.vy += ((m.up > 0 ? 3.6 : m.up < 0 ? -3.4 : -0.7) - this.vy) * (1 - Math.exp(-dt * 6))
    else { if (m.up > 0 && this.ground) { this.vy = 8.6; this.ground = false } this.vy = Math.max(-55, this.vy - 27 * dt) }
    this.lift *= Math.exp(-dt * 14)
    const far = Math.max(Math.abs(this.vx), Math.abs(this.vy), Math.abs(this.vz)) * dt, n = Math.max(1, Math.ceil(far / 0.4)), was = this.ground; this.ground = false
    for (let i = 0; i < n; i++) this.part(w, dt / n, was || swim)
    this.y = Math.min(this.y, 700); this.z = Math.max(42, Math.min(H - 42, this.z))
  }
  private hit(w: World, x: number, y: number, z: number) { return w.hits(...this.box(x, y, z)) }
  private part(w: World, dt: number, step: boolean) {
    if (this.hit(w, this.x, this.y, this.z)) { this.free(w); return }
    const ny = this.y + this.vy * dt
    if (this.vy && this.hit(w, this.x, ny, this.z)) {
      // Move up to the surface. Heights of blocks are parts of a sixteenth.
      let a = this.y, b = ny; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; if (this.hit(w, this.x, c, this.z)) b = c; else a = c }
      this.y = a; if (this.vy < 0) { this.ground = true; if (this.flying && this.vy < -1) this.flying = false } this.vy = 0
    } else this.y = ny
    for (const axis of ['x', 'z'] as const) {
      const v = axis === 'x' ? this.vx : this.vz; if (!v) continue
      const nx = axis === 'x' ? this.x + v * dt : this.x, nz = axis === 'z' ? this.z + v * dt : this.z
      if (!this.hit(w, nx, this.y, nz)) { this.x = nx; this.z = nz; continue }
      if ((step || this.ground) && !this.flying && !this.hit(w, nx, this.y + STEP, nz) && !this.hit(w, this.x, this.y + STEP, this.z)) {
        let a = this.y + STEP, b = this.y; for (let i = 0; i < 7; i++) { const c = (a + b) / 2; if (this.hit(w, nx, c, nz)) b = c; else a = c }
        this.lift += a - this.y; this.y = a; this.x = nx; this.z = nz; this.ground = true; continue
      }
      if (axis === 'x') this.vx = 0; else this.vz = 0
    }
  }
  /** A block was placed on the player, or land was loaded around the player: move up to the first free place. */
  private free(w: World) { for (let i = 0; i < 256; i++) { this.y = Math.floor(this.y + 1) + 0.001; if (!this.hit(w, this.x, this.y, this.z)) break } this.vy = 0 }
}
