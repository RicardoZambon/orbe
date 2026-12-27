# Measured speed

Measured on 27 December 2026 with the final file opened from disk.

- Laptop with an Intel Arc integrated graphics chip
- Microsoft Edge without a window, 1600 × 900 pixels
- 60 Hz limit off for the first column, on for the others
- Each test ran for five seconds

| Place and quality | Average frame, no limit | Average frame, 60 Hz | Slowest 1%, 60 Hz | Memory |
|---|---|---|---|---|
| Rio, medium, standing | 7.8 ms | 18.0 ms | 30 ms | 179 MB |
| Amazon, medium, standing | 9.6 ms | 18.7 ms | 45 ms | 218 MB |
| Amazon, medium, flying fast | 10.5 ms | 18.5 ms | 48 ms | 290 MB |
| Amazon, high, flying fast | 17.6 ms | 19.4 ms | 34 ms | 351 MB |
| Amazon, low, flying fast | 5.4 ms | 17.8 ms | 19 ms | 214 MB |

A steady 60 fps is 16.7 ms. Low and medium do the work in less time than that. The measured average is about 18 ms, so a few frames come late: about 54 to 56 fps. High is at its limit on this computer.

| Work | Time |
|---|---|
| Generate one chunk, in a worker | 2 to 6 ms |
| Build the meshes of one chunk, in a worker | 7 to 15 ms |
| Land in a new place until all is loaded, medium | 0.6 to 2.1 s |

The first landing is the slowest one.

A phone was not measured. Phones start with low quality.

In the game, the key P shows the same figures live.
