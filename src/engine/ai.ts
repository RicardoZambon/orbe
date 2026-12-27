import { BASE_REL, INFO, N, SAME_MARKET, key } from './data.ts'
import { PROGRAMMES } from './params.ts'
import { act, canDo, canStart, setBudget, start, useful } from './orders.ts'
import { rnd } from './rng.ts'
import { BASE, clamp, gdp, relation, sanctionBit } from './state.ts'
import { NEAR, perHead, sumOf } from './step.ts'
import type { World } from './types.ts'

/** A government looks at its country once in three months. Every country uses these rules. */
export function govern(w: World, i: number) {
  if ((w.m + i) % 3) return
  const c = w.c[i]!, b = BASE[i]!, debt = c.debt / gdp(c) * 100, balance = sumOf(w.why[i]!.balance)
  // Aim: from the present balance towards the one that keeps the debt steady. A higher debt asks for more.
  const steady = -debt * (1.5 + 0.7 * clamp(c.inflation, 0, 12)) / 100 + 0.04 * (debt - clamp(b.debt, 40, 90))
  const aim = clamp(steady + (b.balance - steady) * Math.exp(-w.m / 70), -8, 4), miss = balance - aim
  if (miss < -0.6) {
    const hard = clamp(-miss, 0, 4) * 0.16
    if (c.support > 38 || debt > 120) setBudget(c, i, 'tax', c.taxGoal + hard * 0.7)
    for (const l of ['infra', 'social', 'defence', 'research', 'energy'] as const) setBudget(c, i, l, c.goal[l] - hard * 0.3 * b.spend[l] / 3)
  } else if (miss > 0.5) {
    const give = clamp(miss, 0, 3) * 0.12
    if (c.support < 45) { setBudget(c, i, 'social', c.goal.social + give); setBudget(c, i, 'tax', c.taxGoal - give * 0.5) }
    else for (const l of ['health', 'education', 'infra', 'energy', 'research'] as const) setBudget(c, i, l, c.goal[l] + give * 0.3)
  }
  if (rnd(w) < 0.4 && c.capital > 14 && balance > aim - 2.5 && c.building.length < 3) {
    let best = '', top = 2.4
    for (const p of PROGRAMMES) if (canStart(w, i, p.id).ok) { const s = useful(w, i, p.id) * (0.6 + 0.8 * rnd(w)); if (s > top) { top = s; best = p.id } }
    if (best) start(w, i, best)
  }
  for (const j of NEAR(w, i)) {
    const t = w.ties[key(i, j)]!, r = t.rel
    if ((t.tension > 68 || t.war > 10) && c.capital > 9 && rnd(w) < (t.war ? 0.12 : 0.4)) act(w, i, j, 'talks')
    else if (r < -72 && t.tension > 74 && !(t.sanction & sanctionBit(i, j)) && rnd(w) < 0.08) act(w, i, j, 'sanction')
    else if (t.sanction & sanctionBit(i, j) && t.tension < 45 && rnd(w) < 0.12) act(w, i, j, 'lift')
  }
  if (rnd(w) < 0.12 && c.capital > 22) {
    // Offers go more often to large economies and to neighbours.
    const j = partner(w, i)
    if (j >= 0) {
      if (perHead(c) > 25000 && w.c[j]!.hunger > 8 && balance > -5 && c.aid.length < 4) { if (relation(w, i, j) > -10) act(w, i, j, 'aid') }
      else if (rnd(w) < 0.5 && canDo(w, i, j, 'deal').ok) act(w, i, j, 'deal')
      else if (canDo(w, i, j, 'pact').ok) act(w, i, j, 'pact')
    }
  }
}
function partner(w: World, i: number): number {
  let best = -1, top = 0
  for (let k = 0; k < 7; k++) {
    const j = Math.floor(rnd(w) * N)
    if (j === i || BASE_REL[i * N + j]! < -20) continue
    const s = Math.sqrt(gdp(w.c[j]!)) * (INFO[i]!.region === INFO[j]!.region ? 2 : 1) * (SAME_MARKET[i * N + j] ? 0.5 : 1)
      + (w.c[j]!.hunger > 15 && perHead(w.c[i]!) > 25000 ? 30 * rnd(w) : 0)
    if (s > top) { top = s; best = j }
  }
  return best
}
