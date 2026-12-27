import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decode, encode, Unpacker } from '../src/world/pack.ts'
import { earth } from './helper.ts'
describe('the packed Earth', () => {
  const file = new Uint8Array(readFileSync('src/data/earth.bin'))
  it('packs to the same file and loses nothing', () => { expect(Buffer.compare(encode(earth.grid), file)).toBe(0) }, 30000)
  it('gives the same result when the parts arrive one by one', () => {
    const u = new Unpacker(file.length); let g = null; for (let i = 0; i < file.length; i += 24576) { expect(g).toBeNull(); g = u.feed(file.subarray(i, i + 24576)) }
    const d = decode(file); for (const k of ['h', 'cls', 'mix', 'rough', 'id', 'levels'] as const) expect(Buffer.compare(new Uint8Array(g![k].buffer), new Uint8Array(d[k].buffer))).toBe(0)
  }, 30000)
})
