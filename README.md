# MANIFOLD — Universe Geometry Lab

An offline, dependency-free HTML/Canvas interactive educational laboratory in Greek.

## Run
Open `index.html` in a browser. No installation, no API keys, no server needed. For Vercel, import the GitHub repository, choose Other as framework, leave build command blank and output directory at the root.

## Modules
- Spatial geometry: Euclidean, spherical and Poincaré disk; geodesic triangles and angle sums.
- Mathematical surfaces: torus, Möbius strip, Klein bottle immersion, helicoid, catenoid, saddle, sphere, wave.
- FLRW: numerical integration on expanding Big Bang branch, fixed radiation density, user-controlled matter, cosmological constant, Hubble constant and scale factor. Comoving points are illustrative, not simulated gravitational structure.
- Schwarzschild: Flamm spatial embedding; exterior only.

## Limits
Educational, not observational inference, full GR, or an N-body solver. Integration uses midpoint quadrature in log(a), with a finite early-time cutoff. It does not integrate a contracting branch. Spatial curvature alone does not determine global topology or eventual fate. Visual scale is compressed for readability.

References: https://imagine.gsfc.nasa.gov/observatories/satellite/wmap/shape.html and https://arxiv.org/abs/astro-ph/9905116
