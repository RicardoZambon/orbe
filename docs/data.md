# Data

All starting figures are public. The prepared data is in the repository, so the game and the build need no network. The full table, with the year and the mark of each figure, is in [figures.md](figures.md).

## Marks

| Mark | In the game | Meaning |
|---|---|---|
| none | real | The published figure for that country and year |
| `~` | derived | Calculated from published figures |
| `?` | estimate | No usable figure was found. The value comes from similar countries |

An estimate is never shown as real. The game shows the mark beside the figure.

## Sources

"Year" is the usual year. Some countries have older figures. The table of figures gives the exact year.

| Figure | Source | Year | Licence |
|---|---|---|---|
| Population, age groups, births, deaths | World Bank, World Development Indicators | 2024-2025 | CC BY 4.0 |
| Output, growth, exports, imports, farm output | World Bank, World Development Indicators | 2024-2025 | CC BY 4.0 |
| Inflation, unemployment | World Bank, World Development Indicators | 2024-2025 | CC BY 4.0 |
| State revenue and expense | World Bank, World Development Indicators | 2021-2024 | CC BY 4.0 |
| Research, education and health spending | World Bank, World Development Indicators | 2021-2025 | CC BY 4.0 |
| Hunger (undernourishment) | World Bank, World Development Indicators, from FAO | 2022-2024 | CC BY 4.0 |
| Political stability | World Bank, Worldwide Governance Indicators | 2023-2025 | CC BY 4.0 |
| Public debt, EU | Eurostat, government deficit and debt | 2024-2025 | CC BY 4.0 |
| Public debt, other OECD countries | OECD, Economic Outlook | 2024-2025 | See the note below |
| Public debt, others | World Bank | mixed | CC BY 4.0 |
| CO2 by fuel | Global Carbon Project, through Our World in Data | 2024 | CC BY 4.0 |
| Low-carbon electricity | Ember and others, through Our World in Data | 2024-2025 | CC BY 4.0 |
| Who buys from whom, food and fuel trade | CEPII, BACI HS22 version 202601 | 2024 | Etalab Open Licence 2.0 |
| UN votes | Bailey, Strezhnev and Voeten, ideal point estimates | 2019 session | MIT |
| Warming | Forster and others, Indicators of Global Climate Change 2025 | 2025 | CC BY 4.0 |
| Map | Natural Earth, through the world-atlas package | 2020s | Public domain; package ISC |
| Trends 2015-2025 | World Bank and Our World in Data, as above | 2015-2025 | CC BY 4.0 |

**OECD.** The OECD says that its data is free to use under an open licence. Its terms page could not be opened by the data tools, so the exact licence text was not checked. Only the debt figures of non-EU members depend on it.

**Not used.** Military spending in the World Bank database comes from SIPRI and has its own terms. The game does not use it. Defence spending is a model estimate.

## How derived figures are made

- **Fossil energy** comes from CO2 by fuel. The IPCC default factors are 0.34 (coal), 0.265 (oil) and 0.202 (gas) Mt of CO2 for one TWh.
- **Energy trade** comes from traded tonnes and usual heating values.
- **Fuel production** is use plus exports minus imports.
- **Clean energy** is low-carbon electricity only. One TWh of clean power does the work of 2.5 TWh of burned fuel. Heat from biomass is not counted.
- **Food needs** are farm output plus food imports minus food exports.
- **Output in 2025** uses the last published year and growth when 2025 is missing.
- **Relations at the start** come from UN votes, common blocs, trade and region.
- **Health and education.** Some countries report only the central government. When both do not fit, the total budget is raised and marked as derived.
- **Imports** are multiplied by 1.04, so that world imports equal world exports.
- **Services trade** follows the partners of goods trade.

## How estimates are made

A missing value is the middle value of countries with the same income level. For output, the region must also match.
Almost 100 countries have estimated public debt. This includes China and Saudi Arabia. A few countries have estimated output, such as North Korea, Eritrea, South Sudan, Taiwan and Yemen.

## Blocs and tense pairs

The list of blocs and the list of tense pairs were written by hand from general knowledge, not from a dataset. The starting tension is a design choice, not a measurement. Each pair has a short neutral reason, such as "territorial dispute".

## Known limits

- Hunger of 2.5% means "2.5% or less". The source does not publish lower values.
- Vote data ends in 2019. Relations may have changed since then.
- The territory list has 193 UN members, plus Palestine, Kosovo and Taiwan, because data exists for them. This is not a political statement.
- Budgets use national definitions, which differ between countries.
- Source errors outside believable limits are ignored. One example is Venezuela's research figure.

## Building the data again

1. `npm run data:fetch` downloads the open sources to `data/raw`.
2. Download BACI HS22 from the CEPII page and run `npx tsx tools/baci.ts <zip file>`.
3. `npm run data:build` writes the prepared data and the table of figures.

The game does not need these steps.

## References

- World Bank: https://data.worldbank.org and https://datacatalog.worldbank.org/public-licenses
- Our World in Data: https://github.com/owid/co2-data and https://github.com/owid/energy-data
- Global Carbon Project: https://zenodo.org/records/17417124
- Ember: https://ember-energy.org/creative-commons/
- CEPII BACI: https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37
- Eurostat: https://ec.europa.eu/eurostat/help/copyright-notice
- OECD: https://www.oecd.org/en/about/oecd-open-by-default-policy.html
- UN votes: https://github.com/evoeten/United-Nations-General-Assembly-Votes-and-Ideal-Points
- Warming: https://essd.copernicus.org/articles/18/3889/2026/
- Natural Earth: https://www.naturalearthdata.com/about/terms-of-use/
