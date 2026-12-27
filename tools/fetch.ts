// Downloads the public source files into data/raw. Nothing here is executed: only JSON and CSV text.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { SERIES } from './series.ts'

const RAW = 'data/raw'
mkdirSync(RAW, { recursive: true })

async function text(url: string, accept = '*/*'): Promise<string> {
  for (let n = 0; ; n++) {
    try {
      const r = await fetch(url, { headers: { Accept: accept, 'Accept-Language': 'en' } })
      if (!r.ok) throw new Error(`${r.status} ${url}`)
      return await r.text()
    } catch (e) { if (n >= 3) throw e; await new Promise(f => setTimeout(f, 1500 * (n + 1))) }
  }
}
async function save(name: string, url: string, accept?: string) {
  const path = `${RAW}/${name}`
  if (existsSync(path)) return
  const body = await text(url, accept)
  if (name.endsWith('.json')) JSON.parse(body)
  writeFileSync(path, body)
  console.log(name, (body.length / 1024).toFixed(0) + ' KB')
}

const jobs: (() => Promise<void>)[] = [
  () => save('countries.json', 'https://api.worldbank.org/v2/country?format=json&per_page=400'),
  () => save('co2.csv', 'https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv'),
  () => save('energy.csv', 'https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv'),
  () => save('ideal.csv', 'https://raw.githubusercontent.com/evoeten/United-Nations-General-Assembly-Votes-and-Ideal-Points/HEAD/Output/IdealpointestimatesAll_Apr2020.csv'),
  () => save('eurostat-debt.json', 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10dd_edpt1?format=JSON&unit=PC_GDP&sector=S13&na_item=GD&sinceTimePeriod=2022'),
  () => save('oecd-debt.csv', 'https://sdmx.oecd.org/public/rest/data/OECD.ECO.MAD,DSD_EO@DF_EO,/.GGFLQ.A?startPeriod=2024&endPeriod=2025&dimensionAtObservation=AllDimensions', 'application/vnd.sdmx.data+csv'),
]
for (const s of SERIES) {
  jobs.push(() => save(`wb-${s.code}.json`,
    `https://api.worldbank.org/v2/country/all/indicator/${s.code}?format=json&source=${s.source}&date=2010:2025&per_page=20000`))
  jobs.push(() => save(`meta-${s.code}.json`,
    `https://api.worldbank.org/v2/sources/${s.source}/series/${s.code}/metadata?format=json`))
}
let next = 0
await Promise.all(Array.from({ length: 6 }, async () => { while (next < jobs.length) { const j = jobs[next++]!; await j().catch(e => console.log('FAILED', String(e))) } }))
