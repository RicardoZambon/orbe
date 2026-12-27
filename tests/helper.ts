import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Earth } from '../src/world/earth.ts'
export const earth = new Earth(new Uint8Array(gunzipSync(readFileSync('src/data/earth.bin'))), JSON.parse(readFileSync('src/data/places.json', 'utf8')).rivers)
