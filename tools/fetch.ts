// Downloads the open sources to data/raw/earth. The build of the game does not need this step.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const DIR = 'data/raw/earth/'
mkdirSync(DIR + 'tiles', { recursive: true })
async function get(url: string, to: string) {
  if (existsSync(DIR + to)) return
  for (let k = 0; ; k++) try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url)
    writeFileSync(DIR + to, new Uint8Array(await r.arrayBuffer())); return
  } catch (e) { if (k > 3) throw e }
}
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
for (const f of ['populated_places', 'admin_0_countries', 'geography_regions_polys', 'geography_marine_polys', 'lakes', 'rivers_lake_centerlines']) await get(`${NE}ne_50m_${f}.geojson`, `ne_50m_${f}.json`)
await get('https://oceania.generic-mapping-tools.org/server/earth/earth_gebco/earth_gebco_06m_p.grd', 'gebco06.grd')
mkdirSync(DIR + 'kg', { recursive: true })
await get('https://ndownloader.figshare.com/files/61012822', 'kg/kg.zip')
if (!existsSync(DIR + 'kg/1991_2020/koppen_geiger_0p00833333.tif')) execFileSync('unzip', ['-oq', DIR + 'kg/kg.zip', '1991_2020/*', '-d', DIR + 'kg'])
// Terrain tiles: zoom 5 covers the world with 8192 by 8192 points.
const jobs: [string, string][] = []
for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) jobs.push([`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/5/${x}/${y}.png`, `tiles/${x}_${y}.png`])
await Promise.all(Array.from({ length: 16 }, async () => { for (let j; (j = jobs.pop());) await get(...j) }))
console.log('done')
