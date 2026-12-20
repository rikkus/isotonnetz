# IsoTonnetz

Generative music driven by movement on an isometric Tonnetz lattice. The engine interprets a character's path as musical motion, choosing nearby chords and arpeggios while a synchronized bassline and electronic percussion respond to activity.

**[Play Tonnetz Grove online](https://tonnetz-grove.focalroadrunner16.chatgpt.site/)**

![Tonnetz Grove demo showing the isometric island and rotating Tonnetz torus](docs/tonnetz-grove.jpg)

## What it does

- Maps a triangular lattice to pitch classes and major/minor triads, with named harmonic transitions.
- Synthesizes chords, expressive arpeggios, a sampled electric-style bass using roots and fifths, and adaptive drums.
- Holds harmony through movement, then changes after a configurable idle delay.
- Provides two interchangeable mappings, Compass for compressed directional movement and Full path for individual tile movement.
- Uses a shared adjustable tempo. Percussion ramps up as the character moves and becomes more spacious at rest.
- Visualizes the player's position on both an isometric island and a rotating 3D Tonnetz torus.

## Repository layout

| Directory | Contents |
| --- | --- |
| [engine/](engine/) | Standalone ES module package with the lattice, mappings, harmony, score, tempo and instruments. No UI or demo dependency. |
| [demo/](demo/) | Tonnetz Grove browser application, including the game, artwork, autonomous walker, torus and mixer. Imports the engine's public API. |
| [test/](test/) | Simulations covering lattice geometry, harmony, movement, reaction delays, rhythms and tempo. |
| [docs/](docs/) | Screenshot of the live demo. |

## Run locally

Use a modern browser, Node.js 22 or later and Python 3. No runtime dependencies or external samples are required.

```sh
git clone https://github.com/rikkus/isotonnetz.git
cd isotonnetz
npm run serve
```

Open <http://127.0.0.1:4317/demo/> and select **Play demo**. Click a tile to walk or use WASD, arrow keys, Q and E. The Compass menu controls the movement mapping and reaction delay. The Mixer adjusts all volumes, individual drums and tempo.

For a self-contained deployable demo, run `npm run build:demo` and serve or upload `demo/dist/`. Its engine files are included in the output.

## Use the engine in another project

The [engine README](engine/README.md) documents the API, audio lifecycle and movement input. Import `Instrument`, `Score` and `mappings` from `engine/index.js`, or install the engine directory as a local npm package. The engine can be used independently of Tonnetz Grove.

## Test

```sh
npm test
```

## License

The engine, demo, generated artwork and sound, and documentation are licensed under the [MIT License](LICENSE).
