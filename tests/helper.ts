import { readFileSync } from 'node:fs'
import { Earth } from '../src/world/earth.ts'
import { decode } from '../src/world/pack.ts'
export const earth = new Earth(decode(new Uint8Array(readFileSync('src/data/earth.bin'))), JSON.parse(readFileSync('src/data/places.json', 'utf8')).rivers)
