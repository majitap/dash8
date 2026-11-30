# Arvora

An interactive farm operations dashboard based on the Arvora concept film by FELVRA. The farm, camera choreography and overlays are rendered in the browser. All operating figures and actions are simulated.

[Open the dashboard](https://majitap.github.io/dash8/)

## Use the dashboard

The guided tour follows five views of Santa Aurora Farm. Select a view to take control. Click a plot to inspect it, compare yields, start the pivot on Field 04, dispatch and receive a grain truck, or confirm a forward contract. The manager menu includes a reset for the current simulation.

Use the number keys 1–5 to change views. Orbit supports dragging and zooming. A selectable aerial map also works without WebGL. Automatic playback respects the reduced-motion preference.

## Run locally

Serve the repository root using a static HTTP server, for example `python -m http.server 8000`, then open `http://localhost:8000/`. The site uses relative paths and ships its assets locally. GitHub Pages serves the root of the main branch.

Three.js and Inter are distributed with their respective license files in `vendor/` and `assets/`.
