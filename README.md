# Orbe

Lead a real country through the coming years. The other 195 make their own decisions, by the same rules.

Orbe is a single-player browser game. It starts from public figures for each country: people, output, budget, energy, food, trade and relations. It is a simplified model, **not a forecast**.

## Play

Open `dist/index.html` in a browser after a build. It is one file and needs no network.

```
npm install
npm run build
```

For development, `npm run dev` starts a local server. Node 24 is recommended.

## How to play

1. Choose a country on the map or by name. Read its situation.
2. Choose a goal (prosperity, clean energy, influence, ending hunger) and a length of 10, 20 or 30 years.
3. The first game shows a short guide.
4. Run time with the button at the top or the space bar. Keys 1, 2 and 3 set the speed.
5. Move the budget, start programmes and make agreements. Each decision has a price now and an effect later.
6. Tap "Why?" beside a value to see its causes.
7. Keep support above 35%. There is a confidence review every four years.

The game saves by itself in the browser. The menu has three save slots and can write or read a file. It is in Portuguese and English.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks types and writes `dist/index.html` |
| `npm run sim -- 20 30` | Runs the world without a player: 20 runs of 30 years, in about 30 seconds |
| `npx tsx src/sim/goals.ts 20 1` | Lets simple automatic players try each goal |

## Documents

- [Design](docs/design.md) and [plan](docs/plan.md)
- [Data: sources, years, licences and limits](docs/data.md)
- [All starting figures](docs/figures.md)
- [Simulation report](docs/simulation.md)

## Fairness

- Same rules for every country.
- No real politician, party or company appears.
- Borders come from Natural Earth. They are not a political statement.
- War is only a failure of diplomacy. Nobody wins one.
- Estimated figures are marked as estimates.
