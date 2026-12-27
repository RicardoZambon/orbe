// Reads one year of CEPII BACI from the zip and adds products into three groups. Usage: tsx tools/baci.ts <zip>
import { openSync, readSync, fstatSync, createReadStream, writeFileSync } from 'node:fs'
import { createInflateRaw } from 'node:zlib'

const YEAR = 2024
const zip = process.argv[2]!
const fd = openSync(zip, 'r')
const size = fstatSync(fd).size
const read = (pos: number, len: number) => { const b = Buffer.alloc(len); readSync(fd, b, 0, len, pos); return b }

type Entry = { name: string; start: number; csize: number }
function entries(): Entry[] {
  const tail = read(size - 65557 > 0 ? size - 65557 : 0, Math.min(65557, size))
  const at = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
  const count = tail.readUInt16LE(at + 10), len = tail.readUInt32LE(at + 12), off = tail.readUInt32LE(at + 16)
  const dir = read(off, len), out: Entry[] = []
  for (let n = 0, p = 0; n < count; n++) {
    const nl = dir.readUInt16LE(p + 28), el = dir.readUInt16LE(p + 30), cl = dir.readUInt16LE(p + 32)
    const lho = dir.readUInt32LE(p + 42), name = dir.toString('utf8', p + 46, p + 46 + nl)
    const lh = read(lho, 30)
    out.push({ name, csize: dir.readUInt32LE(p + 20), start: lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28) })
    p += 46 + nl + el + cl
  }
  return out
}
async function lines(e: Entry, each: (l: string) => void) {
  const s = createReadStream(zip, { start: e.start, end: e.start + e.csize - 1, highWaterMark: 1 << 20 }).pipe(createInflateRaw({ chunkSize: 1 << 20 }))
  let rest = ''
  for await (const c of s) {
    const parts = (rest + (c as Buffer).toString('latin1')).split('\n')
    rest = parts.pop()!
    for (const l of parts) each(l)
  }
  if (rest) each(rest)
}

/** Energy content in MWh for each tonne: hard coal, crude, products, gas. Standard heating values. */
const MWH: Record<string, number> = { '2701': 7, '2702': 4, '2704': 7.9, '2709': 11.8, '2710': 11.9, '2711': 13.6 }
const all = entries()
console.log(all.map(e => e.name).join('\n'))
const codes: Record<string, string> = {}
await lines(all.find(e => /country_codes/.test(e.name))!, l => {
  const m = l.trim().match(/^(\d+),(.*),([A-Z0-9]*),([A-Z0-9]*)$/)
  if (m) codes[m[1]!] = m[4]!
})
const other = new Map<string, number>(), food: Record<string, [number, number]> = {}, fuel: Record<string, [number, number, number, number]> = {}
let rows = 0
await lines(all.find(e => e.name.includes(`Y${YEAR}`))!, l => {
  const f = l.split(',')
  if (f.length < 6 || f[0] === 't') return
  rows++
  const a = codes[f[1]!.trim()] ?? f[1]!, b = codes[f[2]!.trim()] ?? f[2]!, k = f[3]!.trim().padStart(6, '0'), v = Number(f[4]), q = Number(f[5]) || 0
  const ch = Number(k.slice(0, 2))
  if (ch === 27) {
    const e = q * (MWH[k.slice(0, 4)] ?? 0) / 1e6
    const x = fuel[a] ??= [0, 0, 0, 0], m = fuel[b] ??= [0, 0, 0, 0]
    x[0] += v / 1e6; x[1] += e; m[2] += v / 1e6; m[3] += e
  } else if (ch <= 24) {
    (food[a] ??= [0, 0])[0] += v / 1e6; (food[b] ??= [0, 0])[1] += v / 1e6
  } else other.set(a + '>' + b, (other.get(a + '>' + b) ?? 0) + v / 1e6)
})
// Values are billion dollars. Fuel energy is TWh.
writeFileSync('data/raw/baci.json', JSON.stringify({ year: YEAR, rows, codes, food, fuel, other: Object.fromEntries([...other].map(([k, v]) => [k, +v.toFixed(5)])) }))
console.log(rows, 'rows', other.size, 'pairs', 'BRA', food.BRA, fuel.BRA, 'JPN', food.JPN, fuel.JPN, 'NGA', food.NGA, fuel.NGA, 'SAU', fuel.SAU, 'RUS', fuel.RUS)
