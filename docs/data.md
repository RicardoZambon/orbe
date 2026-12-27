# Data

Orbe uses open data for everything larger than about 10 km. Everything smaller is invented.

## What is real

| Part | Source | Detail kept |
|---|---|---|
| Coastline | Terrain tiles | Share of land in each cell of 0.1 degree, measured at about 1 km |
| Height of the land | Terrain tiles | Mean height and roughness of each cell |
| Sea floor, and land near the poles | GEBCO 2025 | 0.1 degree |
| Climate zones | Köppen-Geiger maps, 1991 to 2020 | 30 classes, 0.1 degree |
| Lakes | Natural Earth 1:50m | 395 lakes with their real level |
| Rivers | Natural Earth 1:50m | 887 lines |
| Names | Natural Earth 1:50m | 2,379 cities, countries, mountains, deserts, islands, seas and lakes |
| Seasons | Climate class and latitude | Snow, autumn and dry season follow simple rules for each class |
| Path of the sun | Formula for latitude, day and hour | Simple formula, no table |

A cell of 0.1 degree is about 11 km, or 4.5 blocks, at the equator.

## What is changed

- **Size.** One block is about 2.4 km at the equator.
- **Shape.** The map uses the Miller projection. Lands far from the equator look too large, as on many wall maps.
- **Height.** Heights are strongly exaggerated, and low hills more than high peaks. The highest land is 125 blocks above the sea.
- **Depth.** The sea is at most 54 blocks deep.

## What is invented

- Small hills, the exact shore between two cells, and rock layers.
- Every single tree, plant and flower. Their kind and number follow the climate zone.
- Width and depth of rivers. They are much wider than in reality.
- Clouds, rain and snow. How often they come follows the climate zone. It is not a forecast.
- The ice walls at the poles.

All of it comes from fixed seeds. The same place always gives the same blocks.

## Limits

- Islands smaller than about 5 km can be missing or merged.
- A city is only a name. No real building is shown.
- Names and places follow Natural Earth. They are not a political statement. No borders are drawn.

## Sources and licences

**Terrain tiles**, by Mapzen and Tilezen, on AWS open data. The tiles join several sources, which ask for these credits. The game shows the same list under **Menu, Credits and licences**. Changed for Orbe: mean height and roughness for each cell of 0.1 degree, and exaggerated heights.

- ArcticDEM terrain data: DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691 and 1542736.
- Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017. CC BY 4.0.
- Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich. CC BY 3.0 AT.
- Canada terrain data contains information licensed under the Open Government Licence – Canada.
- Europe terrain data produced using Copernicus data and information funded by the European Union – EU-DEM layers.
- Global ETOPO1 terrain data: U.S. National Oceanic and Atmospheric Administration. Not subject to copyright protection within the United States.
- Mexico terrain data source: INEGI, Continental relief, 2016.
- New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved). CC BY 3.0 NZ.
- Norway terrain data © Kartverket. CC BY 4.0.
- United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved. Open Government Licence v3.0.
- United States 3DEP (formerly NED), global GMTED2010 and SRTM terrain data: courtesy of the U.S. Geological Survey.

**GEBCO 2025 Grid.** GEBCO Compilation Group (2025) GEBCO 2025 Grid. Public domain. Read at 0.1 degree through the data server of the Generic Mapping Tools. The file itself names the 2025 version. Not for navigation.

**Köppen-Geiger climate maps.** Beck, H. E., T. R. McVicar, N. Vergopolan, A. Berg, N. J. Lutsko, A. Dufour, Z. Zeng, X. Jiang, A. I. J. M. van Dijk, D. G. Miralles. High-resolution (1 km) Köppen-Geiger maps for 1901–2099 based on constrained CMIP6 projections. Scientific Data 10, 724 (2023). Licence CC BY 4.0. Changed for Orbe: 0.1 degree, gaps at the coast filled.

**Natural Earth.** Made with Natural Earth. Public domain.

**Encode Sans Semi Condensed**, the font of the interface. SIL Open Font License 1.1.

**Three.js** and **Vue**, the libraries inside the file. MIT License. The full texts of these licences are in the game.

## How it is packed

One script downloads the sources into a folder that Git ignores. A second script checks them and packs them. The result is 2.0 MB for the grids and 0.3 MB for names and rivers. The packing is written for this game: each cell is guessed from its neighbours, and only the surprise is stored. Nothing is lost. A small picture of 40 KB shows the globe before the rest arrives.

```
npx tsx tools/fetch.ts
npm run data
```

## References

- Terrain tiles credits: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- GEBCO: https://doi.org/10.5285/37c52e96-24ea-67ce-e063-7086abc05f29
- Climate maps: https://doi.org/10.1038/s41597-023-02549-6 and https://www.gloh2o.org/koppen/
- Licences: https://creativecommons.org/licenses/by/4.0/, https://creativecommons.org/licenses/by/3.0/at/, https://creativecommons.org/licenses/by/3.0/nz/, https://open.canada.ca/en/open-government-licence-canada, https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/
- Natural Earth terms: https://www.naturalearthdata.com/about/terms-of-use/
