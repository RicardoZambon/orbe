# Measured speed

Measured on 27 December 2026 with the final file opened from disk.

- Laptop with an Intel Arc integrated graphics chip
- Microsoft Edge without a window, 1600 × 900 pixels
- 60 Hz limit off for the first column, on for the others
- Each test ran for five seconds

| Place and quality | Average frame, no limit | Average frame, 60 Hz | Slowest 1%, 60 Hz | Memory |
|---|---|---|---|---|
| Rio, medium, standing | 7.8 ms | 18.1 ms | 25 ms | 196 MB |
| Amazon, medium, standing | 9.6 ms | 19.0 ms | 44 ms | 227 MB |
| Amazon, medium, flying fast | 10.5 ms | 18.9 ms | 39 ms | 260 MB |
| Amazon, high, flying fast | 17.6 ms | 20.1 ms | 31 ms | 349 MB |
| Amazon, low, flying fast | 5.4 ms | 17.8 ms | 20 ms | 171 MB |

A steady 60 fps is 16.7 ms. Low and medium do the work in less time than that. The measured average is 18 to 19 ms, so some frames come late: about 53 to 56 fps. High is at its limit on this computer.

| Work | Time |
|---|---|
| Generate one chunk, in a worker | 2 to 6 ms |
| Build the meshes of one chunk, in a worker | 7 to 15 ms |
| Land in a new place until all is loaded, medium | 0.7 to 1.6 s |

The first landing is the slowest one.

## First visit on a slow phone connection

Emulated: 1.6 Mbit/s, 150 ms of delay, a processor four times slower, a screen of 360 × 740 pixels. The new file was served with gzip, as the public address does.

| What the player sees | Before | Now |
|---|---|---|
| Globe | 24.6 s | 0.5 s |
| Menu that answers | 24.6 s | 4.0 to 4.2 s |
| World ready to land | 24.6 s | 20.6 to 22.1 s |
| Size on the way | 3.23 MB | 2.42 MB |

The "now" column was measured on a quiet computer. On a busy one, with the final file, the menu answered after 5.4 s and the world was ready after 27.9 s.

A place chosen early opens by itself when the Earth is complete.

## Phone

Emulated in the same browser: 360 × 740 points, three pixels for each point, low quality, a processor four times slower. The graphics chip was the one of the laptop, so a real phone can be slower. **A real phone was not tested.**

| Place | Standing | Flying | Slowest 5% of the frames |
|---|---|---|---|
| Savanna near Brasília | 53 fps | 47 fps | 32 to 38 ms |
| Amazon | 48 fps | not measured | 33 ms |

These numbers are from a quiet computer. With other heavy programs using 90% of the processor, the same test gave 12 to 39 fps. The work of the game itself was then about 3 ms for each frame, without the slower processor.

In the game, **Menu, Measurements** shows the same figures live.
