<div align="center">

# MANIFOLD — Geometry of the Universe

**Διαδραστικό εργαστήριο γεωμετρίας και κοσμολογίας · Interactive geometry & cosmology lab**

[**Live demo →**](https://manifold-universe-lab.vercel.app/)

![license](https://img.shields.io/badge/license-MIT-7da0ff) ![deps](https://img.shields.io/badge/dependencies-0-c4b5fd) ![stack](https://img.shields.io/badge/stack-HTML%20%C2%B7%20CSS%20%C2%B7%20Canvas-ff8fa3)

</div>

Offline, dependency-free educational lab (Greek, with an **EN/EL** switch). Drag to rotate, scroll to zoom, move the sliders.

<p align="center"><img src="docs/blackhole.png" width="49%"> <img src="docs/curvature.png" width="49%"><br><img src="docs/tessellation.png" width="49%"> <img src="docs/transport.png" width="49%"><br><img src="docs/phenomena.png" width="60%"></p>

## Features

- Shaded surfaces with Lambert lighting, or classic wireframe
- **Gaussian curvature colouring** (K>0 coral, K<0 blue) computed numerically for every surface
- **Parallel transport** on the sphere: a vector is carried around a geodesic triangle and returns rotated by exactly the angle excess (holonomy = curvature)
- **{7,3} hyperbolic tessellation** of the Poincaré disk (Escher-style, built by reflecting across edge geodesics)
- **WebGL2 renderer (no libraries)**: per-pixel Phong shading, true depth buffer, MSAA, smooth normals, 29k-vertex meshes, morphing between surfaces on the GPU; Canvas 2D fallback if WebGL2 is missing
- **Phenomena lab**: seven live phenomena — a chirping binary merger rippling a WebGL spacetime sheet, GR perihelion precession (RK4), microlensing light curves, redshifted hydrogen/Ca/Na spectra, aberration and Doppler in relativistic flight, spaghettification near stellar vs supermassive black holes, and a distance-modulus Hubble diagram from your own cosmology
- **Black hole ray tracer**: every pixel integrates a Schwarzschild null geodesic (d²u/dφ² = −u + 3/2·rₛu²) — shadow, photon ring, higher-order images, lensed sky, accretion disk with Doppler beaming and gravitational redshift; orbit the camera to change the inclination
- Cosmic web: 9000 galaxies (clusters + filaments) as GPU point sprites scaled by a(t)
- 11 surfaces incl. pseudosphere (K=−1), trefoil knot tube and Enneper; smooth morphing between surfaces; Euler characteristic, orientability and K range per surface
- Cosmic epoch jump buttons (CMB, first stars, z=1, future) with epoch labels
- Greek / English interface switch (`i18n.js`)
- Quiz and keyboard shortcuts (`1`–`5`, `Space`, `R`, `K`, `W`, `+`/`-`)
- Expansion-history plot with milestones (first stars, today)
- Shareable links: the full state (tab, sliders, preset) lives in the URL hash
- PNG export of the current view

## Modules

| # | Module | What it shows |
|---|--------|---------------|
| 01 | Spatial geometry | Euclidean, spherical and Poincaré-disk geometry; geodesic triangles and angle sums |
| 02 | Mathematical surfaces | Torus, Möbius, Klein bottle, helicoid, catenoid, saddle, sphere, wave, pseudosphere, trefoil knot, Enneper |
| 03 | FLRW cosmology | Friedmann equation with Λ — H₀, Ωₘ, ΩΛ presets (ΛCDM, open, closed, matter) and a(t) plot |
| 04 | Schwarzschild | Flamm paraboloid, exterior region only |
| 05 | Black hole | Geodesic ray tracing: shadow (≈2.6 rₛ), photon ring, accretion disk, Hawking temperature |
| 06 | Phenomena | Gravitational-wave merger (WebGL), perihelion precession, microlensing, cosmological redshift, relativistic flight, tidal forces, Hubble diagram |

## Run

No install, no API keys, no build step.

```bash
git clone https://github.com/mariodinakus/manifold-universe-lab
cd manifold-universe-lab
open index.html          # or: python3 -m http.server
```

Deploy on Vercel: import the repo, framework **Other**, no build command, output directory at the root.

## Structure

```
index.html   page markup
styles.css   design system and layout
app.js       models, numerics, 2D overlays and Canvas 2D fallback
gl.js        WebGL2 renderer: surfaces, black-hole ray tracer, cosmic web
i18n.js      EL → EN translation layer
docs/        screenshots and social preview
favicon.svg
```

## Limits

Educational only — the black hole view traces geodesics in the Schwarzschild metric but uses a simplified, non-physical disk emission model. Not an observational fit, full general relativity or an N-body solver.

- Integration uses midpoint quadrature in log(a) with a finite early-time cutoff; the contracting branch is not integrated.
- Comoving points are illustrative, not simulated gravitational structure.
- Spatial curvature alone does not determine global topology or the eventual fate of the universe.
- Visual scale is compressed for readability.

## References

- NASA — [Shape of the universe (WMAP)](https://imagine.gsfc.nasa.gov/observatories/satellite/wmap/shape.html)
- Hogg — [Distance measures in cosmology](https://arxiv.org/abs/astro-ph/9905116)

## License

[MIT](LICENSE) © Marios Dinakus
