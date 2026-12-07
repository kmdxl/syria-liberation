# Syria Liberation

An interactive cosmic generative-art scene inspired by the particle and procedural techniques of the separate Lily Scene project.

## Visual direction

**Cosmic Organic Flag**: the Syrian flag emerges from flowing luminous particle streams and fine filaments, with three clear red stars. The flag moves as a three-dimensional organic surface rather than a rigid particle grid.

The environment uses a deep-space palette, subtle nebula clouds, distant star dust, and dense layered fireworks across the background. The date appears exactly as `8/12/2024`, above and slightly to the right of the flag. No title or extra controls are displayed.

## Scene systems

- Dense WebGL particle field (64,000 base particles per stripe), flowing light filaments, and a separate saturated-red layer for the three stars.
- White particles and filaments are cleared from inside the star shapes; normal alpha compositing preserves the green, white, and black color balance.
- Independent Canvas 2D cosmic background and fireworks engine.
- Canvas 2D fallback for browsers where WebGL is unavailable, with a lower-cost but denser particle field.
- Pointer movement subtly changes the viewing angle.
- Press **Space** to pause or resume the flag animation. Fireworks and the cosmic background continue independently.

## Run locally

Open `index.html` in a recent version of Microsoft Edge or Google Chrome. No dependencies or build step are required.

## Technology

- HTML
- CSS
- JavaScript
- WebGL
- Canvas 2D

This repository is independent from [lily-scene](https://github.com/kmdxl/lily-scene).
