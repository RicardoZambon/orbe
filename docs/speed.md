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

A phone was not measured. Phones start with low quality.

In the game, the key P shows the same figures live.
