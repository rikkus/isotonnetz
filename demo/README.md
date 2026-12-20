# Tonnetz Grove

A complete isometric game and torus visualization powered by the sibling [IsoTonnetz engine](../engine/).

Play the [hosted demo](https://tonnetz-grove.focalroadrunner16.chatgpt.site/).

## Development

From the repository root, run `npm run serve` and open <http://127.0.0.1:4317/demo/>. The source app imports the engine through its public entry point. No package installation or bundler is necessary.

To build a standalone static deployment, run `npm run build` from this directory. It copies the app and engine into `dist/` and rewrites the entry-point imports to use the bundled engine. Deploy that directory to any static host, or run `npm run serve` here and open <http://127.0.0.1:4317/>. No server-side code is needed.

Use **Play demo** to watch the continuous automatic walk. Click or tap a tile or use WASD, arrows, Q and E to take control. Space pauses, N toggles note labels, M mutes and R restarts. The mapping menu selects Compass or Full path and adjusts reaction delay. The mixer controls the individual voices and tempo and can export current settings.

The isometric art, torus renderer and autonomous walk generator are application-specific modules. The music generation and lattice calculations live in the engine package.

[MIT license](LICENSE).
