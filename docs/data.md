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

**Terrain tiles**, by Mapzen and Tilezen, on AWS open data. The tiles join several sources, which ask for these credits:

- ArcticDEM terrain data: DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691 and 1542736.
- Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017.
- Austria terrain data © offene Daten Österreichs, Digitales Geländemodell (DGM) Österreich.
- Canada terrain data contains information licensed under the Open Government Licence, Canada.
- Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers.
- Global ETOPO1 terrain data: U.S. National Oceanic and Atmospheric Administration.
- Mexico terrain data source: INEGI, Continental relief, 2016.
- New Zealand terrain data © 2011 Crown copyright, Land Information New Zealand and the New Zealand Government. All rights reserved.
- Norway terrain data © Kartverket.
- United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved.
- United States 3DEP (formerly NED), global GMTED2010 and SRTM terrain data: courtesy of the U.S. Geological Survey.

**GEBCO 2025 Grid.** GEBCO Compilation Group (2025). Public domain. Read through the data server of Generic Mapping Tools.

**Köppen-Geiger climate maps.** Beck, H.E., et al. (2023), High-resolution (1 km) Köppen-Geiger maps for 1901–2099 based on constrained CMIP6 projections. Scientific Data 10, 724. Licence CC BY 4.0. Changed for Orbe: reduced to 0.1 degree.

**Natural Earth.** Public domain.

**Encode Sans Semi Condensed**, the font of the interface. SIL Open Font License 1.1.

## How it is packed

One script downloads the sources into a folder that Git ignores. A second script checks them and packs them. The result is 2.9 MB for the grids and 0.3 MB for names and rivers.

```
npx tsx tools/fetch.ts
npm run data
```

## References

- Terrain tiles credits: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
- GEBCO: https://doi.org/10.5285/37c52e96-24ea-67ce-e063-7086abc05f29
- Climate maps: https://www.gloh2o.org/koppen/
- Natural Earth terms: https://www.naturalearthdata.com/about/terms-of-use/
