# Orbe: design

## The reading

The request was "a game that replicates the current world". It gave no more detail.
My reading: you pick a real country and lead it for 10, 20 or 30 years. Every other country acts on its own, by the same rules.
Orbe is a simplified model. It is not a forecast, and the game says so.

## One idea

**Every number can explain itself.** Each important value is stored as a sum of named causes. The game shows the same sum that the engine used. The explanation is never written by hand, so it cannot be wrong.

## Time

One turn is one month. The game runs in real time with pause and three speeds. A decision has a price now and an effect later.

## Systems

| System | What it holds | What it pushes |
|---|---|---|
| Economy and budget | Output, jobs, prices, tax, eight spending lines, debt | Income, support, all public action |
| Energy | Fossil use and output, clean power, one world fuel price | Prices, trade balance, emissions |
| Food | Harvest, imports, one world food price, hunger | Prices, support, deaths |
| Trade | A matrix of who buys from whom | Growth, relations, exposure to others |
| Population | Three age groups, births, deaths, migration | Workforce, cost of care |
| Technology | Productivity, and a world cost of clean power that falls with use | Growth, transition speed |
| Climate | Warming from total emissions, El Niño cycle, droughts, floods, storms | Harvests, damage, growth |
| Support | Target made of causes; the value follows slowly | Political capital, survival in power |
| Relations | One value for each pair, agreements, sanctions, tension | Trade, deals, war |

One chain through all of them: warming makes drought more likely. Drought cuts a harvest. World stocks fall and the food price rises. Import-dependent countries pay more. Support falls there. Weak governments cut long-term spending.

## The player

- **Budget.** Move tax and spending. The change arrives over months.
- **Programmes.** Large one-time choices with a price, a build time and a lasting effect.
- **Diplomacy.** Trade agreements, energy partnerships, food aid, talks, sanctions.
- **Answers to events.** Events start from the state of the world: a drought, a slump, an offer from another country. Each answer has a cost.

Money is not the only limit. **Political capital** grows with support and pays for programmes and diplomacy.

## Winning and losing

The player picks one goal at the start: prosperity, clean energy, influence, or ending hunger. Targets depend on where the country starts.
Every four years there is a confidence review, for all countries. A government below 35% support falls. If support stays under 15% for six months, it falls at once.
War can happen when tension between two countries reaches the top. It has no winner. Both sides lose output, support and trade.

## Fairness

- The same rules and the same actions for all countries. The computer uses the same order functions as the player.
- Leaders have only a title. No real politician, party or company appears.
- Borders come from Natural Earth. They are not a political statement.
- Real wars are not played. Some pairs start tense, with a short neutral basis.
- Every starting figure is marked as real, derived or estimated, in the data and on the screen.

## Look

The map is drawn like a nautical chart: pale water, buff land, dark ink, and magenta for everything that the navigator adds. The graduated frame of the chart is the calendar of the game. It fills with magenta as the years pass.
Map scales use one hue, or two hues that colour-blind people can tell apart. Every scale has a legend and every value is also in text.

## Technology

TypeScript, Vue 3, Vite, Vitest. The engine has no import from the interface and uses only its own seeded random generator. The same seed and the same orders give the same world. The build is one HTML file with all data inside.
