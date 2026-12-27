// Plays every goal with simple automatic players, to see whether targets are fair. Usage: npx tsx src/sim/goals.ts [years] [seeds] [goal]
import { EVENTS, GOALS, INDEX, N, act, canDo, canStart, gdp, newGame, progress, reply, setBudget, start, tick, valueOf, advice, type GoalId, type World } from '../engine/index.ts'

const years = +(process.argv[2] ?? 20), seeds = +(process.argv[3] ?? 2)
const LIST = ['BRA', 'JPN', 'NGA', 'USA', 'IND', 'DEU', 'SAU', 'ETH', 'CHL', 'POL', 'FJI', 'EGY']
const WISH: Record<GoalId, string[]> = {
  prosperity: ['taxes', 'ports', 'teachers', 'labs', 'courts', 'clinics', 'grid', 'efficiency', 'childcare', 'shelter'],
  clean: ['grid', 'efficiency', 'carbon', 'firm', 'taxes'], influence: ['courts', 'taxes', 'clinics'], hunger: ['meals', 'irrigation', 'reserve', 'taxes', 'teachers'],
}
type Style = 'idle' | 'plain' | 'focus'
function play(id: string, goal: GoalId, seed: number, style: Style): World {
  const i = INDEX[id]!, w = newGame(seed, { i, goal, years }), c = w.c[i]!, t0 = c.tax, s0 = { ...c.spend }
  while (!w.player!.result) {
    while (w.player!.pending.length) { const q = w.player!.pending[0]!, n = EVENTS[q.id]!.options.length; if (style === 'idle' || !reply(w, 0)) if (!reply(w, n - 1)) reply(w, 1) }
    tick(w)
    if (style === 'idle' || w.m % 2) continue
    const debt = c.debt / gdp(c) * 100, bal = valueOf(w, i, 'balance')
    if (bal < -4 - (debt > 90 ? -1.5 : 0) && c.support > 38) setBudget(c, i, 'tax', Math.min(t0 + 6, c.taxGoal + 0.3))
    else if (bal > -2 && c.support < 44) setBudget(c, i, 'tax', c.taxGoal - 0.3)
    if (style === 'plain') { const a = advice(w, i)[0]; if (a?.check.ok && bal > -6) start(w, i, a.id); continue }
    if (bal > -5) { const line = goal === 'clean' ? 'energy' : goal === 'prosperity' ? 'infra' : goal === 'hunger' ? 'food' : 'health'; setBudget(c, i, line, Math.min(s0[line] + 2, c.goal[line] + 0.1)) }
    if (bal > -7 && (goal !== 'influence' || w.m < 40)) for (const p of WISH[goal]) if (canStart(w, i, p).ok) { start(w, i, p); break }
    if (goal === 'influence' || goal === 'hunger') {
      const by = Array.from({ length: N }, (_, j) => j).filter(j => j !== i).sort((a, b) => gdp(w.c[b]!) - gdp(w.c[a]!))
      if (goal === 'hunger') { const j = by.map(j => [j, w.c[j]!.hunger * (w.c[j]!.young + w.c[j]!.work)] as const).sort((a, b) => b[1] - a[1]).find(x => canDo(w, i, x[0], 'aid').ok); if (j && gdp(c) / (c.work) > 12) act(w, i, j[0], 'aid') }
      else { for (const d of ['deal', 'mediate', 'pact', 'aid'] as const) { const j = by.find(j => (d !== 'aid' || w.c[j]!.hunger > 10) && canDo(w, i, j, d).ok); if (j !== undefined) { act(w, i, j, d); break } } }
    }
  }
  return w
}
const t0 = Date.now(), tally: Record<string, [number, number]> = {}
for (const goal of GOALS.filter(g => !process.argv[4] || g === process.argv[4])) for (const id of LIST) {
  const cell = (['idle', 'plain', 'focus'] as Style[]).map(style => {
    let s = ''
    for (let k = 0; k < seeds; k++) {
      const p = play(id, goal, 300 + k * 13, style).player!, t = tally[goal + ' ' + style] ??= [0, 0]
      t[1]++; if (p.result === 'won') t[0]++
      s += (p.result === 'won' ? 'WON ' : p.result === 'fallen' ? `FELL${Math.floor(p.endM / 12)} ` : 'lost ') + p.target.map(g => Math.round(progress(g) * 100)).join('/') + '  '
    }
    return style + ': ' + s
  })
  console.log(goal.padEnd(11), id, cell.join('| '))
}
console.log(Object.entries(tally).map(([k, v]) => k + ' ' + v.join('/')).join('\n'), ((Date.now() - t0) / 1000).toFixed(0) + ' s')
