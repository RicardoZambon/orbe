import font from '../../node_modules/@fontsource/encode-sans-semi-condensed/LICENSE?raw'
import three from '../../node_modules/three/LICENSE?raw'
import vue from '../../node_modules/vue/LICENSE?raw'
import type { Text } from '../game/model.ts'
/** All sources with the words that their licences ask for. The same list is in docs/data.md. */
export type Credit = { name: string; what: Text; lines: string[]; links: [string, string][]; full?: string }
const BY = 'https://creativecommons.org/licenses/by/'
export const CREDITS: Credit[] = [
  { name: 'Terrain Tiles', what: { pt: 'Altura da terra e linha da costa. Mudado: média e aspereza por célula de 0,1 grau, alturas exageradas.', en: 'Height of the land and coastline. Changed: mean and roughness for each cell of 0.1 degree, heights exaggerated.' }, lines: [
    'Mapzen, Tilezen. The tiles join these sources:',
    'ArcticDEM terrain data: DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736.',
    'Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017. CC BY 4.0.',
    'Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich. CC BY 3.0 AT.',
    'Canada terrain data contains information licensed under the Open Government Licence – Canada.',
    'Europe terrain data produced using Copernicus data and information funded by the European Union – EU-DEM layers.',
    'Global ETOPO1 terrain data: U.S. National Oceanic and Atmospheric Administration. Not subject to copyright protection within the United States.',
    'Mexico terrain data source: INEGI, Continental relief, 2016.',
    'New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved). CC BY 3.0 NZ.',
    'Norway terrain data © Kartverket. CC BY 4.0.',
    'United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved. Open Government Licence v3.0.',
    'United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.',
  ], links: [['Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/'], ['CC BY 4.0', `${BY}4.0/`], ['CC BY 3.0 AT', `${BY}3.0/at/`], ['CC BY 3.0 NZ', `${BY}3.0/nz/`], ['OGL Canada', 'https://open.canada.ca/en/open-government-licence-canada'], ['OGL v3.0', 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/']] },
  { name: 'GEBCO 2025 Grid', what: { pt: 'Fundo do mar e terra perto dos polos. Mudado: escala de profundidade menor.', en: 'Sea floor, and land near the poles. Changed: smaller scale of depth.' }, lines: ['GEBCO Compilation Group (2025) GEBCO 2025 Grid (doi:10.5285/37c52e96-24ea-67ce-e063-7086abc05f29). Public domain. Read through the data server of the Generic Mapping Tools at 0.1 degree. Not for navigation. GEBCO does not endorse this game.'], links: [['GEBCO', 'https://doi.org/10.5285/37c52e96-24ea-67ce-e063-7086abc05f29']] },
  { name: 'Köppen-Geiger', what: { pt: 'Zonas de clima, árvores e estações. Mudado: 0,1 grau, vazios da costa preenchidos.', en: 'Climate zones, trees and seasons. Changed: 0.1 degree, gaps at the coast filled.' }, lines: ['Beck, H. E., T. R. McVicar, N. Vergopolan, A. Berg, N. J. Lutsko, A. Dufour, Z. Zeng, X. Jiang, A. I. J. M. van Dijk, D. G. Miralles. High-resolution (1 km) Köppen-Geiger maps for 1901–2099 based on constrained CMIP6 projections. Scientific Data 10, 724 (2023). CC BY 4.0.'], links: [['doi:10.1038/s41597-023-02549-6', 'https://doi.org/10.1038/s41597-023-02549-6'], ['CC BY 4.0', `${BY}4.0/`]] },
  { name: 'Natural Earth', what: { pt: 'Lagos, rios e nomes.', en: 'Lakes, rivers and names.' }, lines: ['Made with Natural Earth. Public domain.'], links: [['naturalearthdata.com', 'https://www.naturalearthdata.com/']] },
  { name: 'Encode Sans Semi Condensed', what: { pt: 'Letras da tela.', en: 'Letters on the screen.' }, lines: ['SIL Open Font License 1.1.'], links: [], full: font },
  { name: 'Three.js', what: { pt: 'Desenho em três dimensões.', en: 'Drawing in three dimensions.' }, lines: ['MIT License.'], links: [], full: three },
  { name: 'Vue', what: { pt: 'Botões e painéis.', en: 'Buttons and panels.' }, lines: ['MIT License.'], links: [], full: vue },
]
