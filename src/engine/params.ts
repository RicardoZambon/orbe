/** Numbers of the model in one place. They are design choices, tuned with the simulator. */
export const P = {
  startYear: 2026,
  /** Billion dollars for one TWh of fossil fuel at price 1. From 2024 trade values and volumes. */
  fuelValue: 0.046,
  /** One TWh of clean power does the work of 2.5 TWh of burned fuel. */
  heat: 0.4,
  /** Billion dollars to build clean supply of one TWh a year, with grid and storage. */
  cleanPrice: 1.35,
  /** Warming in 2025 against 1850-1900, and degrees for each 1000 Gt of CO2. */
  temp0: 1.37, tempPerTt: 0.52,
  /** Emissions from land use in Gt a year, kept constant, and slow warming from other gases. */
  land: 4.1, otherGas: 0.004,
  /** Months of use held in world stocks at price 1. */
  fuelStock: 3, foodStock: 4,
  reviewYears: 4, reviewLine: 35, crashLine: 15, crashMonths: 6,
}
export type Programme = {
  id: string; months: number; cost: number; capital: number; max: number
  /** Yearly running cost in percent of output for each level. */
  run: number; system: 'economy' | 'energy' | 'food' | 'people' | 'climate' | 'science'
}
/** `cost` is percent of yearly output, paid during construction. */
export const PROGRAMMES: Programme[] = [
  { id: 'grid', months: 30, cost: 1.6, capital: 14, max: 3, run: 0, system: 'energy' },
  { id: 'firm', months: 72, cost: 3.2, capital: 20, max: 2, run: 0, system: 'energy' },
  { id: 'efficiency', months: 36, cost: 1.0, capital: 12, max: 2, run: 0, system: 'energy' },
  { id: 'carbon', months: 6, cost: 0.05, capital: 26, max: 2, run: 0, system: 'energy' },
  { id: 'field', months: 40, cost: 1.4, capital: 14, max: 2, run: 0, system: 'energy' },
  { id: 'irrigation', months: 30, cost: 1.2, capital: 11, max: 3, run: 0.05, system: 'food' },
  { id: 'reserve', months: 12, cost: 0.5, capital: 8, max: 1, run: 0.05, system: 'food' },
  { id: 'meals', months: 10, cost: 0.2, capital: 12, max: 2, run: 0.3, system: 'food' },
  { id: 'clinics', months: 30, cost: 0.9, capital: 14, max: 2, run: 0.4, system: 'people' },
  { id: 'teachers', months: 42, cost: 0.8, capital: 16, max: 2, run: 0.4, system: 'people' },
  { id: 'childcare', months: 18, cost: 0.5, capital: 12, max: 2, run: 0.4, system: 'people' },
  { id: 'doors', months: 8, cost: 0.1, capital: 18, max: 2, run: 0.05, system: 'people' },
  { id: 'ports', months: 36, cost: 1.8, capital: 13, max: 3, run: 0, system: 'economy' },
  { id: 'taxes', months: 24, cost: 0.3, capital: 20, max: 2, run: 0, system: 'economy' },
  { id: 'courts', months: 36, cost: 0.3, capital: 22, max: 2, run: 0.05, system: 'economy' },
  { id: 'labs', months: 48, cost: 1.0, capital: 12, max: 3, run: 0.1, system: 'science' },
  { id: 'shelter', months: 30, cost: 1.1, capital: 11, max: 3, run: 0, system: 'climate' },
]
export const PROGRAMME = Object.fromEntries(PROGRAMMES.map(p => [p.id, p])) as Record<string, Programme>
