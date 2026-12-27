import * as T from 'three'
import type { World } from '../world/store.ts'
import type { Eye, Weather } from './view.ts'
import { COMMON } from './shaders.ts'
const N = 1400, R = 18
/** Rain lines or snow flakes around the player. They stop at roofs. */
export class Rain {
  readonly mesh: T.Mesh; private readonly roof = new Uint8Array(64 * 64); private readonly tex: T.DataTexture; private at = ''; private readonly own: Record<string, T.IUniform>
  constructor(shared: Record<string, T.IUniform>) {
    const g = new T.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random()
    g.setAttribute('aCorner', new T.BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1]), 2)); g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4)); g.instanceCount = N; g.setDrawRange(0, 6)
    this.tex = new T.DataTexture(this.roof, 64, 64, T.RedFormat); this.tex.wrapS = this.tex.wrapT = T.RepeatWrapping; this.tex.minFilter = this.tex.magFilter = T.NearestFilter
    this.own = { tRoof: { value: this.tex }, uSnow: { value: 0 }, uAmount: { value: 0 }, uPlace: { value: new T.Vector3() } }
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { ...shared, ...this.own }, vertexShader: `
in vec2 aCorner; in vec4 aSeed; uniform vec3 uPlace; uniform float uSnow, uAmount; uniform sampler2D tRoof; out float vA; out vec2 vC;
${COMMON}
void main() {
  float fall = mix(26.0, 3.2, uSnow) * (0.85 + aSeed.w * 0.3); vec3 p = aSeed.xyz * ${R * 2}.0; p.y -= uTime * fall; p.x += uSnow * sin(uTime * 0.8 + aSeed.w * 40.0) * 0.8;
  vec3 rel = mod(p - uPlace, ${R * 2}.0) - ${R}.0, world = uPlace + rel;
  float roof = texture(tRoof, (floor(world.xz) + 0.5) / 64.0).r * 255.0;
  float size = mix(0.012, 0.05, uSnow), len = mix(0.75, 0.1, uSnow); vec3 side = normalize(cross(rel, vec3(0, 1, 0)));
  rel += side * aCorner.x * size + vec3(0, aCorner.y * len, 0); vC = aCorner; vA = (1.0 - length(rel) / ${R}.0) * smoothstep(1.5, 5.0, length(rel)) * (aSeed.w < uAmount ? 1.0 : 0.0) * (world.y > roof ? 1.0 : 0.0);
  gl_Position = vA <= 0.0 ? vec4(2.0) : projectionMatrix * (viewMatrix * vec4(rel, 0.0) + vec4(0, 0, 0, 1));
}`, fragmentShader: `precision highp float; in float vA; in vec2 vC; out vec4 color; uniform float uSnow; ${COMMON}
void main() { color = vec4(finish(mix(uSky * 1.3 + 0.05, uSky * 1.7 + uSunCol * 0.2 + 0.04, uSnow)), vA * mix(0.34, 0.9, uSnow)); }` }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7
  }
  update(e: Eye, w: Weather, world: World, _dt: number) {
    const n = Math.max(w.rain, w.snow); this.mesh.visible = n > 0.02; if (!this.mesh.visible) return
    this.own.uAmount!.value = n; this.own.uSnow!.value = w.snow > w.rain ? 1 : 0
    // Heights repeat every 64 blocks, so the place does too. That keeps the numbers small.
    ;(this.own.uPlace!.value as T.Vector3).set(((e.x % 576) + 576) % 576, e.y, ((e.z % 576) + 576) % 576)
    const at = `${Math.floor(e.x / 2)},${Math.floor(e.z / 2)},${Math.floor(performance.now() / 700)}`; if (at === this.at) return
    this.at = at; for (let j = -R - 2; j <= R + 2; j++) for (let i = -R - 2; i <= R + 2; i++) { const x = Math.floor(e.x) + i, z = Math.floor(e.z) + j, c = world.chunkAt(x, z), bx = ((x % 576) + 576) % 576, bz = ((z % 576) + 576) % 576; this.roof[(bx & 63) + (bz & 63) * 64] = c ? c.top[(x & 31) + (z & 31) * 32]! : 0 }
    this.tex.needsUpdate = true
  }
}
