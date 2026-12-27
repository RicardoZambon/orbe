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
- symmetry: blocks, pieces and stamps are built on both sides of a line. Kits and poured water are not

**Large pieces** are 20 parts of a house or a garden. They snap to a grid of four blocks. A roof finds the walls below it and turns to the right side. The pieces use the material chosen in the bar.

**Stamps** place a finished building in one click. Own buildings and the kits can be stamps.

**Water** falls and fills closed basins. On open land it stays a small puddle. When a wall of a basin opens, water runs on into the space behind it. The basin itself stays full.

**Kits** are step-by-step models. The next pieces appear as pink see-through blocks, and a click on one places it. There are nine: small house, stilt house, lighthouse, torii gate, windmill, stone bridge, small temple, yurt and mud tower. Each kit belongs to a region. Any building can become a kit, and a kit can be a file.

## Sharing

- A building is a file, or a link if it is small. The link holds all blocks behind the `#` sign. A browser does not send that part to the server.
- The game checks every number of a file or a link. Broken data is refused.
- The photo mode hides all buttons, changes the hour and the zoom, and writes a picture to the device.

## Day, night and seasons

- The sun follows the latitude, the day and the hour.
- At night, lamps light the land and shine on water. Windows glow.
- Each place has the seasons of its climate class. Leaves change, snow lies on open ground and roofs, and grass gets dry in the dry season. The north and the south are opposite. Near the equator there is no winter.
- Seasons change only the colours. Blocks and saves stay the same.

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
- The page shows a small globe first. The code comes next, and the packed Earth arrives last, while the player already sees the menu.
- Only the changes of the player are saved, in the browser database, with export to a file.
- Only one tab may save. A second tab shows the world and says that it does not save. This keeps one tab from writing over the work of the other.
- The build is one HTML file that also works when opened from disk.
