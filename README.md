# Orbe

The planet Earth in blocks. Land anywhere, walk, fly and build.

Coasts, mountains, sea floor, climates, lakes, main rivers and names come from open data. Small details are invented, but the same place always looks the same.

Orbe is a single-player browser game, in Portuguese and English. It is one file and needs no network.

Play it online at https://ricardozambon.github.io/orbe/, or save that page and open it without a network.

## Play

```
npm install
npm run build
```

Then open `dist/index.html` in a browser. A double click is enough, no server is needed. Node 24 is recommended for the build.

1. Click the globe, search for a place, or choose one from the list.
2. The first time, choose **First house**. It is a short lesson that ends with a finished house.
3. The world saves by itself in the browser. The menu can write it to a file and read it back.
4. Large pieces, such as floors, walls and roofs, snap together. Press Tab to see them.
5. A building can be shared as a file. A small one fits inside a link. Nothing is sent to a server.

### Keys

| Key | Action |
|---|---|
| W A S D, mouse | Move and look |
| Space or E, Q | Up (or jump), down |
| Shift | Faster |
| F | Fly or walk |
| Right button, left button | Place, remove |
| Middle button or G | Pick the block you look at |
| 1 to 9, wheel | Choose a slot |
| T, X | All materials, next shape |
| R, N | Turn, mirror |
| Z, Y | Undo, redo |
| B L J K O I | Block, line, floor, wall, hollow box, full box |
| C, V | Copy, paste |
| Tab | Large pieces, own pieces and finished buildings as stamps |
| 0 | Symmetry |
| U, Enter | Kits, finish the kit step |
| M, H, P | Map, help, photo |

With a tool, the first click marks a corner and the second click builds. The wheel changes the height. The left button does the same, but removes.

On a phone, use the stick to move, drag to look, tap to place and hold to remove. The tools button also has an aim in the middle with two large buttons.

## Commands

| Command | What it does |
|---|---|
| `npm run check` | **Types, tests and build. Run it before every push.** |
| `npm run dev` | Starts a local server for development |
| `npm test` | Runs the unit tests |
| `npm run data` | Downloads nothing. Packs the source files again into `src/data` |

## Documents

- [Design](docs/design.md)
- [Data: sources, licences, what is real and what is invented](docs/data.md)
- [Measured speed](docs/speed.md)
- [Plan and open points](docs/plan.md)
