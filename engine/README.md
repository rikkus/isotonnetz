# IsoTonnetz engine

A dependency-free JavaScript ES module for generative music driven by movement on a Tonnetz lattice. The engine has no game, rendering, DOM, or UI requirements. Its built-in synthesizer uses Web Audio, and the score can also be driven with a compatible audio adapter for simulations or alternative playback.

## Use it

Copy this directory into your project, or install it locally with `npm install /path/to/isotonnetz/engine`. The package's public entry point is `index.js`. No npm registry publication is required.

In a browser, serve the engine directory over HTTP and import the modules. Start the audio context from a user gesture, then advance the score using the audio clock.

```js
import {Instrument, Score, mappings, origin, neighbor} from './engine/index.js'

const audio = new Instrument()
const score = new Score(audio, mappings.compass)

// Run this inside a click/touch handler.
await audio.open()
score.setTempo(128)
score.setDelay(0.75)
score.begin()

const elapsed = () => audio.context.currentTime - score.start
const timer = setInterval(() => {
  if (audio.context.state === 'running') score.advance(elapsed())
}, 25)

// Call depart at actual movement start, and arrive at movement completion.
const destination = neighbor(origin, 0)
score.depart(elapsed())
setTimeout(() => score.arrive(destination, elapsed()), 300)

// To stop: clearInterval(timer); score.stop(); audio.clear(); audio.pause()
```

The initial lattice position is `origin` (G). Movement is expressed in integer axial lattice coordinates `{u, v}`. Each call to `depart(t)` must be paired with an `arrive(position,t)` for a neighboring position before the next departure. Times are elapsed seconds on the audio clock.

## Public API

| Export | Role |
| --- | --- |
| `Instrument` | Web Audio synthesis, gain control, pause and audio output |
| `Score` | Playback, movement, harmonic selection, and note events |
| `Harmony`, `triad`, `around`, `movement` | Local triads and named transitions |
| `pitch`, `neighbor`, `dirs`, `distance`, `origin`, `names` | Unbounded Tonnetz lattice |
| `mappings`, `Walk`, `heading` | Movement mapping strategies |
| `Tempo` | Shared beat clock with phase-preserving tempo changes |
| `Arpeggio`, `Rhythm`, `sharedScale`, `degreeMidi` | Generative melodic and rhythmic parts |

Use `score.setMapping(mapping, t)` to change mapping, `score.setTempo(bpm, t)` to change tempo while running, and `score.setDelay(seconds)` to adjust the time before reacting. `score.harmony` provides the current chord, arpeggio triad and named transition. `score.events` contains recent note events for visual instrumentation.

`audio.level(part, gain, playing)` accepts linear gain (1.0 = 100%) for `volume`, `chords`, `arps`, `bass`, `drums`, `steps` and the individual drum voices `kick`, `snare`, `ghost`, `hat`, `open`, `metal`. The chord channel includes the original −10 dB trim. Pause and resume with `audio.pause()` and `audio.open()`, maintaining the score's elapsed time and adjusting `score.start` to account for any paused interval.

To use a different synthesizer, supply `Score` with an adapter implementing `context.currentTime`, `walking(active, at)`, `pad(midi, at, strength, pan, bass)` (returns an object with `release(at)`), `pluck(part, midi, at, velocity, pan, bright)`, and optional `bass(midi, at, velocity, length, drive)` (returns a release function) and `drum(kind, at, velocity, drive)`. Audio scheduling times are absolute context seconds.

## Custom mappings

Add a mapping with a `label`, `detail`, and `map(walk)` function. The walk records the initial physical tile (`from`), initial musical tile (`anchor`), total physical `steps` and most recent seven positions (`tail`). Return a `path` of neighboring Tonnetz nodes including the start and at least one step. Set `footsteps` to enable individual tile notes, and optionally return a `direction` label for your application. The demo uses the `follow` property to determine how its torus tracks movement.

Choose Compass to compress the overall direction to one or two musical steps, or Full path to follow the actual walk.

[MIT license](LICENSE).
