# Orbe: design

## The idea

Orbe is the planet Earth in blocks. You land anywhere, walk, fly and build. The coasts, mountains, oceans, rivers and climates are real. Everything smaller than the data is invented from a fixed seed.

There is no combat and no score. The reasons to play are building and travel.

## The world

- The world is 16,384 blocks around and 12,032 blocks from pole to pole. One block is about 2.4 km at the equator.
- The map uses the Miller projection. It keeps coasts close to their known shapes in the middle latitudes, and it includes both poles.
- The east and west edges join. The poles end in a wall of ice.
- Heights are exaggerated. The sea is at level 62. Everest is about 124 blocks above it.
- Elevation, climate zones, lakes, rivers and names come from open data. See [data.md](data.md).
- Small hills, trees, plants and the exact shore line are invented. The same place always gives the same blocks.

## Building

A block is a material and a shape: cube, slab, stairs, slope, pillar, panel and rail. All tools place or remove, and all can be undone:

- single block, line, floor, wall, hollow box, full box
- copy, paste, turn and mirror
- picker

**Kits** are step-by-step models. The next pieces appear as pink see-through blocks, and a click on one places it. There are nine: small house, stilt house, lighthouse, torii gate, windmill, stone bridge, small temple, yurt and mud tower. Each kit belongs to a region. Any building can become a kit, and a kit can be a file.

## Look

Block building is common, so the look must be its own. Orbe is drawn like painted wood blocks: soft brush strokes, a fine worn edge, and colours that follow the climate. The sun, the haze and the shadows do most of the work. All textures are drawn by code.

The interface keeps the look of a nautical chart: dark ink, pale paper, and magenta for what the player does.

## Parts

| Part | Job | Knows about the screen |
|---|---|---|
| `src/world` | Data, generation, blocks, edits, meshes | No |
| `src/game` | Tools, undo, kits, saving, walking, weather, places | No |
| `src/render` | Light, water, sky, far land, globe | Yes |
| `src/ui` | Input, panels, touch, texts | Yes |

- A chunk is 32 by 32 blocks and 256 high. It is stored in sections of 32 blocks. An empty or full section is one number.
- Workers generate chunks and build meshes. Equal faces are merged. If the browser allows no worker, the page does the work itself.
- Beyond the chunks, a simple relief of the same Earth reaches to the horizon.
- Only the changes of the player are saved, in the browser database, with export to a file.
- Only one tab may save. A second tab shows the world and says that it does not save. This keeps one tab from writing over the work of the other.
- The build is one HTML file that also works when opened from disk.
