// MANIFOLD — Universe Geometry Lab · dependency-free Canvas 2D application
"use strict";
const $ = (id) => document.getElementById(id),
  TAU = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  val = (id) => Number($(id).value),
  fmt = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : "—");
let tab = "geo",
  geom = "flat",
  yaw = 0.55,
  pitch = 0.45,
  zoom = 1,
  drag = null,
  playing = false,
  rotating = false,
  dirty = true,
  last = 0;
const surfaces = {
  flat: (u, v) => [u, v, 0],
  sphere: (u, v) => [1.65 * sin(v) * cos(u), 1.65 * sin(v) * sin(u), 1.65 * cos(v)],
  saddle: (u, v) => [u, v, 0.32 * (u * u - v * v)],
  torus: (u, v, p) => [
    (1.35 + 0.48 * p * cos(v)) * cos(u),
    (1.35 + 0.48 * p * cos(v)) * sin(u),
    0.48 * p * sin(v),
  ],
  mobius: (u, v, p) => [
    (1.25 + v * p * cos(u / 2)) * cos(u),
    (1.25 + v * p * cos(u / 2)) * sin(u),
    v * p * sin(u / 2),
  ],
  klein: (u, v, p) => {
    let r = 1.2 + 0.45 * cos(u / 2) * sin(v) - 0.45 * sin(u / 2) * sin(2 * v);
    return [r * cos(u), r * sin(u), p * (0.45 * sin(u / 2) * sin(v) + 0.45 * cos(u / 2) * sin(2 * v))];
  },
  helicoid: (u, v, p) => [v * cos(u), v * sin(u), p * u * 0.25],
  catenoid: (u, v, p) => [0.65 * p * Math.cosh(v) * cos(u), 0.65 * p * Math.cosh(v) * sin(u), 0.65 * p * v],
  wave: (u, v, p) => [u, v, 0.35 * p * sin(3 * u) * cos(3 * v)],
  pseudo: (u, v) => {
    let q = 1 / Math.cosh(v);
    return [1.5 * q * cos(u), 1.5 * q * sin(u), 1.5 * (v - Math.tanh(v)) - 1.6];
  },
  knot: (u, v, p) => {
    let c = (t) => [0.45 * (sin(t) + 2 * sin(2 * t)), 0.45 * (cos(t) - 2 * cos(2 * t)), -0.45 * sin(3 * t)],
      e = 1e-3,
      a = c(u),
      b = c(u + e),
      d = c(u - e),
      T = norm(sub(b, d)),
      acc = [0, 1, 2].map((i) => b[i] - 2 * a[i] + d[i]),
      N = norm(sub(acc, T.map((x) => x * dot(acc, T)))),
      B = cross(T, N),
      r = 0.2 * p;
    return [0, 1, 2].map((i) => a[i] + r * (cos(v) * N[i] + sin(v) * B[i]));
  },
  enneper: (u, v, p) => [
    0.7 * p * (u - u ** 3 / 3 + u * v * v),
    0.7 * p * (v - v ** 3 / 3 + v * u * u),
    0.7 * p * (u * u - v * v),
  ],
  gravity: (u, v, p) => {
    let r = p + v * v;
    return [r * cos(u), r * sin(u), 2 * Math.sqrt(p * (r - p))];
  },
};
const info = {
  pseudo: [
    "x=sech v cos u; y=sech v sin u; z=v−tanh v",
    "Ψευδοσφαίρα (tractricoid): σταθερή αρνητική καμπυλότητα K=−1 — τοπικό μοντέλο υπερβολικής γεωμετρίας. Έχει ανώμαλη ακμή στο στόμιο.",
  ],
  knot: [
    "c(u)=(sin u+2 sin 2u, cos u−2 cos 2u, −sin 3u)",
    "Σωληνωτή περιοχή τριφυλλικού κόμβου: ένας ενσωματωμένος τόρος του οποίου ο άξονας δεν λύνεται στον R³.",
  ],
  enneper: [
    "x=u−u³/3+uv²; y=v−v³/3+vu²; z=u²−v²",
    "Ελάχιστη επιφάνεια (μέση καμπυλότητα H=0) με αυτοτομές για μεγάλες τιμές των u, v.",
  ],
  torus: [
    "x=(R+r cos v)cos u; y=(R+r cos v)sin u; z=r sin v",
    "Συμπαγής επιφάνεια χωρίς σύνορο. Ένας επίπεδος τόρος έχει περιοδικά όρια· ο εμβυθισμένος τόρος εδώ δεν έχει παντού μηδενική καμπυλότητα.",
  ],
  mobius: [
    "x=(R+v cos(u/2))cos u; y=(R+v cos(u/2))sin u; z=v sin(u/2)",
    "Μη προσανατολίσιμη επιφάνεια με μία ακμή.",
  ],
  klein: [
    "Παραμετρική εμβύθιση της Klein bottle στο R³",
    "Κλειστή μη προσανατολίσιμη επιφάνεια. Η αυτοτομή στην τρισδιάστατη εμβύθιση είναι αναγκαία.",
  ],
  helicoid: ["x=v cos u; y=v sin u; z=c u", "Κλασική ελάχιστη επιφάνεια."],
  catenoid: ["x=c cosh(v) cos u; y=c cosh(v) sin u; z=c v", "Ελάχιστη επιφάνεια εκ περιστροφής."],
  saddle: ["z=0.32(x²−y²)", "Αρνητική αλλά μη σταθερή καμπυλότητα."],
  sphere: ["x=R sin v cos u; y=R sin v sin u; z=R cos v", "Σταθερή θετική Gaussian καμπυλότητα 1/R²."],
  wave: ["z=A sin(3x)cos(3y)", "Περιοδική κυματομορφή."],
};
const DOMAINS = {
  flat: [-2, 2, -2, 2],
  saddle: [-1.7, 1.7, -1.7, 1.7],
  wave: [-1.8, 1.8, -1.8, 1.8],
  sphere: [0, TAU, 0, Math.PI],
  torus: [0, TAU, 0, TAU],
  mobius: [0, TAU, -0.48, 0.48],
  klein: [0, TAU, 0, TAU],
  helicoid: [-TAU, TAU, -1.5, 1.5],
  catenoid: [0, TAU, -1.5, 1.5],
  gravity: [0, TAU, 0, 1.4],
  pseudo: [0, TAU, 0.12, 3.2],
  knot: [0, TAU, 0, TAU],
  enneper: [-1.2, 1.2, -1.2, 1.2],
};
let renderStyle = "shaded",
  curvColor = false;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  norm = (a) => {
    let n = Math.hypot(...a) || 1;
    return [a[0] / n, a[1] / n, a[2] / n];
  };
// Gaussian curvature K = (LN - M²)/(EG - F²) via central finite differences
function gaussK(fn, u, v, p) {
  const e = 1e-3,
    P = (x, y) => fn(x, y, p);
  let fu = P(u + e, v).map((x, i) => (x - P(u - e, v)[i]) / (2 * e)),
    fv = P(u, v + e).map((x, i) => (x - P(u, v - e)[i]) / (2 * e)),
    c = P(u, v),
    fuu = P(u + e, v).map((x, i) => (x - 2 * c[i] + P(u - e, v)[i]) / (e * e)),
    fvv = P(u, v + e).map((x, i) => (x - 2 * c[i] + P(u, v - e)[i]) / (e * e)),
    fuv = [0, 1, 2].map((i) => (P(u + e, v + e)[i] - P(u + e, v - e)[i] - P(u - e, v + e)[i] + P(u - e, v - e)[i]) / (4 * e * e)),
    n = norm(cross(fu, fv)),
    E = dot(fu, fu),
    F = dot(fu, fv),
    G = dot(fv, fv),
    den = E * G - F * F;
  return den > 1e-9 ? (dot(n, fuu) * dot(n, fvv) - dot(n, fuv) ** 2) / den : 0;
}
const PROPS = {
  torus: [0, "Ναι"], mobius: [0, "Όχι"], klein: [0, "Όχι"], helicoid: [1, "Ναι"], catenoid: [0, "Ναι"], saddle: [1, "Ναι"],
  sphere: [2, "Ναι"], wave: [1, "Ναι"], pseudo: [0, "Ναι"], knot: [0, "Ναι"], enneper: [1, "Ναι"],
};
let quadCache = { key: "", name: "", quads: [] },
  prevQuads = null,
  morphStart = 0;
const morphing = () => prevQuads !== null && performance.now() - morphStart < 700;
function quads(name) {
  let p = tab === "gravity" ? val("mass") : val("shapeP"),
    key = name + p,
    NU = 32,
    NV = 72;
  if (quadCache.key === key) return quadCache.quads;
  if (quadCache.name !== name && quadCache.quads.length) {
    prevQuads = quadCache.quads;
    morphStart = performance.now();
  }
  let fn = surfaces[name],
    [a, b, c, d] = DOMAINS[name],
    G = [];
  for (let i = 0; i <= NU; i++) {
    G.push([]);
    for (let j = 0; j <= NV; j++) G[i].push(fn(a + ((b - a) * i) / NU, c + ((d - c) * j) / NV, p));
  }
  let out = [];
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      let uc = a + ((b - a) * (i + 0.5)) / NU,
        vc = c + ((d - c) * (j + 0.5)) / NV;
      out.push({ p: [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], K: gaussK(fn, uc, vc, p) });
    }
  quadCache = { key, name, quads: out };
  return out;
}
function drawShaded(ctx, project) {
  let name = tab === "geo" ? geom : tab === "gravity" ? "gravity" : $("shape").value,
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    light = norm([-0.4, -0.5, 0.8]),
    list = [];
  let list0 = quads(name),
    mt = prevQuads ? clamp((performance.now() - morphStart) / 650, 0, 1) : 1,
    ez = mt * mt * (3 - 2 * mt);
  if (mt >= 1) prevQuads = null;
  for (let qi = 0; qi < list0.length; qi++) {
    let q0 = list0[qi],
      pq = prevQuads && prevQuads[qi],
      q = pq ? { p: q0.p.map((pt, k) => pt.map((x, i) => pq.p[k][i] + (x - pq.p[k][i]) * ez)), K: pq.K + (q0.K - pq.K) * ez } : q0;
    let P = q.p.map(project),
      nw = norm(cross(sub(q.p[1], q.p[0]), sub(q.p[3], q.p[0]))),
      X = nw[0] * cy - nw[1] * sy,
      Y = nw[0] * sy + nw[1] * cy,
      nv = [X, Y * cp - nw[2] * sp, Y * sp + nw[2] * cp],
      lam = Math.abs(dot(nv, light)),
      z = (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4;
    list.push([z, P, lam, q.K]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (let [, P, lam, K] of list) {
    let base = [105, 145, 235];
    if (curvColor) {
      let t = Math.tanh(K * 1.6);
      base = t > 0 ? [150 + 105 * t, 165 - 22 * t, 190 - 27 * t] : [150 + 25 * t, 165 + 5 * t, 190 + 45 * -t];
    }
    let k = 0.28 + 0.72 * lam,
      col = `rgb(${(base[0] * k) | 0},${(base[1] * k) | 0},${(base[2] * k) | 0})`;
    ctx.beginPath();
    P.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.7;
    ctx.fill();
    ctx.stroke();
  }
}
function mesh(name) {
  let p = tab === "gravity" ? val("mass") : val("shapeP"),
    fn = surfaces[name],
    domain = DOMAINS[name];
  let [a, b, c, d] = domain,
    lines = [];
  for (let i = 0; i <= 24; i++) {
    let L = [],
      M = [];
    for (let j = 0; j <= 64; j++) {
      L.push(fn(a + ((b - a) * i) / 24, c + ((d - c) * j) / 64, p));
      M.push(fn(a + ((b - a) * j) / 64, c + ((d - c) * i) / 24, p));
    }
    lines.push(L, M);
  }
  return lines;
}

// Parallel transport of a tangent vector around the geodesic triangle on the sphere.
// The vector comes back rotated by the angle excess — the holonomy that measures curvature.
let ptOn = false,
  ptShow = false,
  ptT = 0;
function rodrigues(v, k, ang) {
  let c = Math.cos(ang),
    sn = Math.sin(ang),
    kv = cross(k, v),
    d = dot(k, v) * (1 - c);
  return [0, 1, 2].map((i) => v[i] * c + kv[i] * sn + k[i] * d);
}
function ptModel(tt) {
  let s = val("side"),
    th = Math.asin(Math.sqrt((1 - Math.cos(s)) / 1.5)),
    V = [0, 1, 2].map((i) => norm([Math.sin(th) * Math.cos((i * TAU) / 3), Math.sin(th) * Math.sin((i * TAU) / 3), Math.cos(th)])),
    k0 = norm(cross(V[0], V[1])),
    v0 = rodrigues(cross(k0, V[0]), V[0], 0.7),
    vec = v0,
    out = null;
  for (let e = 0; e < 3; e++) {
    let P = V[e],
      Q = V[(e + 1) % 3],
      k = norm(cross(P, Q)),
      tot = Math.acos(clamp(dot(P, Q), -1, 1)),
      f = clamp(tt - e, 0, 1);
    if (tt >= e && (!out || tt < e + 1 || e === 2)) out = { pos: rodrigues(P, k, f * tot), vec: rodrigues(vec, k, f * tot) };
    vec = rodrigues(vec, k, tot);
  }
  let hol = Math.atan2(dot(V[0], cross(v0, vec)), dot(v0, vec));
  return { ...out, v0, p0: V[0], hol };
}
function arrow(ctx, project, pos, vec, color, width) {
  let R = 1.72,
    a = pos.map((x) => x * R),
    b = a.map((x, i) => x + vec[i] * 0.5),
    c = a.map((x, i) => x + vec[i] * 0.38),
    side = cross(pos, vec),
    h1 = c.map((x, i) => x + side[i] * 0.07),
    h2 = c.map((x, i) => x - side[i] * 0.07);
  line(ctx, [project(a), project(b)], color, width);
  line(ctx, [project(h1), project(b), project(h2)], color, width);
}
function drawTransport(ctx, project, w) {
  if (!(tab === "geo" && geom === "sphere")) ptShow = ptOn = false;
  $("ptBtn").classList.toggle("hidden", !(tab === "geo" && geom === "sphere"));
  $("tessBtn").classList.add("hidden");
  if (!ptShow) return;
  let m = ptModel(ptT);
  arrow(ctx, project, m.p0, m.v0, "rgba(255,255,255,.45)", 2);
  arrow(ctx, project, m.pos, m.vec, "#ffffff", 3);
  ctx.fillStyle = "#e8eefb";
  ctx.font = "12px system-ui";
  let end = ptModel(2.999);
  ctx.fillText("Στροφή διανύσματος μετά τον κύκλο: " + fmt((end.hol * 180) / Math.PI, 1) + "° (= περίσσεια γωνιών)", 18, 62);
}
// Gravitational lensing by a Schwarzschild black hole (thin-lens approximation, procedural sky)
const lensBuf = document.createElement("canvas");
let lensImg = null;
function hash2(ix, iy) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function skyAt(sx, sy) {
  const cell = 7;
  let ix = Math.floor(sx / cell),
    iy = Math.floor(sy / cell),
    fx = sx / cell - ix,
    fy = sy / cell - iy,
    r = 0,
    g = 0,
    b = 0,
    band = Math.pow(0.5 + 0.5 * Math.sin(sx * 0.018 + 2.2 * Math.sin(sy * 0.021)), 3);
  r = 8 + 34 * band;
  g = 12 + 26 * band;
  b = 26 + 64 * band;
  for (let dx = -1; dx <= 0; dx++)
    for (let dy = -1; dy <= 0; dy++) {
      let h1 = hash2(ix + dx, iy + dy);
      if (h1 < 0.88) continue;
      let px = hash2(ix + dx + 91, iy + dy) + dx,
        py = hash2(ix + dx, iy + dy + 57) + dy,
        d2 = (fx - px) ** 2 + (fy - py) ** 2,
        k = ((h1 - 0.88) / 0.12) ** 1.5 * Math.exp(-d2 * 70) * 330,
        warm = hash2(ix + dx + 5, iy + dy + 9);
      r += k * (0.7 + 0.3 * warm);
      g += k * (0.8 + 0.1 * warm);
      b += k;
    }
  return [r, g, b];
}
function drawLens(ctx, w, h) {
  let bw = 300,
    bh = Math.max(80, Math.round((300 * h) / w));
  if (lensBuf.width !== bw || lensBuf.height !== bh) {
    lensBuf.width = bw;
    lensBuf.height = bh;
    lensImg = lensBuf.getContext("2d").createImageData(bw, bh);
  }
  let M = val("lensMass"),
    rs = 0.05 * bw * M,
    shadow = 2.6 * rs,
    tE2 = shadow * shadow * 1.55,
    t = performance.now() * 0.012,
    data = lensImg.data;
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      let dx = x - bw / 2,
        dy = y - bh / 2,
        rr2 = dx * dx + dy * dy,
        rr = Math.sqrt(rr2),
        o = (y * bw + x) * 4;
      if (rr < shadow) {
        let e = Math.max(0, 1 - (shadow - rr) / (shadow * 0.08));
        data[o] = 4 + 90 * e * e;
        data[o + 1] = 4 + 70 * e * e;
        data[o + 2] = 10 + 140 * e * e;
        data[o + 3] = 255;
        continue;
      }
      let k = tE2 / rr2,
        sx = dx - dx * k + yaw * 90 + t,
        sy = dy - dy * k + pitch * 90,
        c = skyAt(sx, sy),
        ring = 1 / (1 + ((rr - shadow * 1.18) / (shadow * 0.07)) ** 2);
      data[o] = Math.min(255, c[0] + ring * 95);
      data[o + 1] = Math.min(255, c[1] + ring * 110);
      data[o + 2] = Math.min(255, c[2] + ring * 170);
      data[o + 3] = 255;
    }
  lensBuf.getContext("2d").putImageData(lensImg, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(lensBuf, 0, 0, w, h);
  if ($("disk").classList.contains("active")) {
    let sc = w / bw,
      cx = w / 2,
      cy = h / 2,
      R = shadow * sc,
      ro = R * 2.5;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(cx, cy);
    // lensed halo of the far side of the disk, bent over and under the hole
    let hg = ctx.createRadialGradient(0, 0, R * 1.02, 0, 0, R * 1.5);
    hg.addColorStop(0, "rgba(196,181,253,.55)");
    hg.addColorStop(0.4, "rgba(255,143,163,.28)");
    hg.addColorStop(1, "rgba(125,160,255,0)");
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.5, 0, TAU);
    ctx.arc(0, 0, R * 1.02, 0, TAU, true);
    ctx.fill();
    // near-side disk ellipse
    let dg = ctx.createLinearGradient(-ro, 0, ro, 0);
    dg.addColorStop(0, "rgba(255,143,163,.05)");
    dg.addColorStop(0.35, "rgba(196,181,253,.55)");
    dg.addColorStop(0.5, "rgba(255,255,255,.75)");
    dg.addColorStop(0.7, "rgba(125,160,255,.6)");
    dg.addColorStop(1, "rgba(125,160,255,.05)");
    ctx.rotate(-0.12);
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(0, 0, ro, ro * 0.16, 0, 0, TAU);
    ctx.ellipse(0, 0, R * 1.05, R * 0.17, 0, 0, TAU, true);
    ctx.fill("evenodd");
    ctx.restore();
  }
  ctx.fillStyle = "#a6bbd1";
  ctx.font = "11px system-ui";
  ctx.fillText("Σύρε για να μετακινήσεις τον ουρανό · σκιά ≈ 2.6 rₛ", 18, 46);
}
function size(canvas) {
  let r = canvas.getBoundingClientRect(),
    d = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(r.width * d) || canvas.height !== Math.round(r.height * d)) {
    canvas.width = Math.round(r.width * d);
    canvas.height = Math.round(r.height * d);
  }
  let ctx = canvas.getContext("2d");
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return [ctx, r.width, r.height];
}
function projection(w, h) {
  return ([x, y, z]) => {
    let X = x * cos(yaw) - y * sin(yaw),
      Y = x * sin(yaw) + y * cos(yaw);
    let yy = Y * cos(pitch) - z * sin(pitch),
      zz = Y * sin(pitch) + z * cos(pitch),
      s = (Math.min(w, h) * 0.205 * zoom) / (1 - zz / 7);
    return [w / 2 + X * s, h / 2 + yy * s, zz];
  };
}
function line(ctx, pts, color, width = 1) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  pts.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
  ctx.stroke();
}
let seed = 123456;
function rnd() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
const stars = Array.from({ length: 450 }, () => [rnd(), rnd(), rnd()]),
  galaxies = Array.from({ length: 520 }, () => [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1, rnd()]);
function angle(g, s) {
  if (g === "flat") return 180;
  let c = g === "sphere" ? cos(s) : Math.cosh(s);
  return (3 * Math.acos(clamp(c / (1 + c), -1, 1)) * 180) / Math.PI;
}
function triangle(ctx, project) {
  let s = val("side"),
    pts = [];
  if (geom === "flat") {
    let r = s / Math.sqrt(3);
    for (let i = 0; i < 3; i++) pts.push([r * cos((i * TAU) / 3), r * sin((i * TAU) / 3), 0.015]);
  } else {
    let theta = Math.asin(Math.sqrt((1 - cos(s)) / 1.5));
    for (let i = 0; i < 3; i++)
      pts.push([
        1.66 * sin(theta) * cos((i * TAU) / 3),
        1.66 * sin(theta) * sin((i * TAU) / 3),
        1.66 * cos(theta),
      ]);
  }
  for (let i = 0; i < 3; i++) {
    let A = pts[i],
      B = pts[(i + 1) % 3],
      L = [];
    for (let j = 0; j <= 40; j++) {
      let t = j / 40;
      let V = A.map((x, k) => x * (1 - t) + B[k] * t);
      if (geom === "sphere") {
        let n = Math.hypot(...V);
        V = V.map((x) => (1.67 * x) / n);
      }
      L.push(project(V));
    }
    line(ctx, L, "#ff8fa3", 2.5);
  }
}
let tessOn = true;
function geoArcPts(a, b, n = 20) {
  let det = a[0] * b[1] - a[1] * b[0];
  if (Math.abs(det) < 1e-7) return [a, b];
  let A = (1 + a[0] ** 2 + a[1] ** 2) / 2,
    B = (1 + b[0] ** 2 + b[1] ** 2) / 2,
    x = (A * b[1] - B * a[1]) / det,
    y = (a[0] * B - b[0] * A) / det,
    r = Math.sqrt(Math.max(0, x * x + y * y - 1)),
    p = Math.atan2(a[1] - y, a[0] - x),
    q = Math.atan2(b[1] - y, b[0] - x),
    d = ((q - p + Math.PI * 3) % TAU) - Math.PI,
    L = [];
  for (let i = 0; i <= n; i++) L.push([x + r * cos(p + (d * i) / n), y + r * sin(p + (d * i) / n)]);
  return L;
}
// Regular {7,3} tessellation of the Poincaré disk by repeated reflection across edge geodesics
function tessellation(depth = 3) {
  const P = 7,
    Q = 3,
    Rh = Math.acosh(cos(Math.PI / Q) / sin(Math.PI / P)),
    r0 = Math.tanh(Rh / 2);
  let base = Array.from({ length: P }, (_, k) => [r0 * cos((k * TAU) / P + yaw), r0 * sin((k * TAU) / P + yaw)]),
    seen = [],
    polys = [],
    queue = [[base, 0]];
  const cen = (v) => [v.reduce((s, p) => s + p[0], 0) / P, v.reduce((s, p) => s + p[1], 0) / P],
    isSeen = (c) => seen.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) < 0.16 * (1 - (c[0] * c[0] + c[1] * c[1])) + 1e-5);
  seen.push(cen(base));
  while (queue.length) {
    let [v, dpt] = queue.shift();
    polys.push([v, dpt]);
    if (dpt >= depth) continue;
    for (let i = 0; i < P; i++) {
      let a = v[i],
        b = v[(i + 1) % P],
        det = a[0] * b[1] - a[1] * b[0];
      if (Math.abs(det) < 1e-7) continue;
      let A = (1 + a[0] ** 2 + a[1] ** 2) / 2,
        B = (1 + b[0] ** 2 + b[1] ** 2) / 2,
        cx = (A * b[1] - B * a[1]) / det,
        cy = (a[0] * B - b[0] * A) / det,
        rho2 = cx * cx + cy * cy - 1,
        nv = v.map(([x, y]) => {
          let dx = x - cx,
            dy = y - cy,
            k = rho2 / (dx * dx + dy * dy);
          return [cx + dx * k, cy + dy * k];
        }),
        cn = cen(nv);
      if (nv.some(([x, y]) => x * x + y * y > 0.992) || isSeen(cn)) continue;
      seen.push(cn);
      queue.push([nv, dpt + 1]);
    }
  }
  return polys;
}
function drawTessellation(ctx, R) {
  const fills = ["125,160,255", "196,181,253", "255,143,163", "94,234,212"];
  for (let [v, d] of tessellation(4)) {
    let path = [];
    for (let i = 0; i < v.length; i++) path.push(...geoArcPts(v[i], v[(i + 1) % v.length], 14));
    ctx.beginPath();
    path.forEach(([x, y], i) => (i ? ctx.lineTo(x * R, y * R) : ctx.moveTo(x * R, y * R)));
    ctx.closePath();
    ctx.fillStyle = `rgba(${fills[d % fills.length]},${Math.max(0.07, 0.24 - d * 0.04)})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(180,200,255,.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function hyperDisk(ctx, w, h) {
  let R = Math.min(w, h) * 0.36 * zoom,
    cx = w / 2,
    cy = h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "#7da0ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.stroke();
  if (tessOn) drawTessellation(ctx, R);
  function arc(a, b, color, width) {
    let det = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(det) < 1e-6) {
      line(ctx, [a.map((x) => x * R), b.map((x) => x * R)], color, width);
      return;
    }
    let A = (1 + a[0] ** 2 + a[1] ** 2) / 2,
      B = (1 + b[0] ** 2 + b[1] ** 2) / 2,
      x = (A * b[1] - B * a[1]) / det,
      y = (a[0] * B - b[0] * A) / det,
      r = Math.sqrt(Math.max(0, x * x + y * y - 1)),
      p = Math.atan2(a[1] - y, a[0] - x),
      q = Math.atan2(b[1] - y, b[0] - x),
      d = ((q - p + Math.PI * 3) % TAU) - Math.PI,
      L = [];
    for (let i = 0; i <= 60; i++) {
      let t = p + (d * i) / 60;
      L.push([(x + r * cos(t)) * R, (y + r * sin(t)) * R]);
    }
    line(ctx, L, color, width);
  }
  for (let i = 0; i < (tessOn ? 0 : 18); i++) {
    let p = (i * TAU) / 18 + yaw;
    for (let j of [4, 7])
      arc([cos(p), sin(p)], [cos(p + (j * TAU) / 18), sin(p + (j * TAU) / 18)], "rgba(125,160,255,.17)", 1);
  }
  let sr = Math.sqrt((Math.cosh(val("side")) - 1) / 1.5),
    r0 = sr / (Math.sqrt(1 + sr * sr) + 1),
    A = [0, 1, 2].map((i) => [r0 * cos((i * TAU) / 3 + yaw), r0 * sin((i * TAU) / 3 + yaw)]);
  for (let i = 0; i < 3; i++) arc(A[i], A[(i + 1) % 3], "#ff8fa3", 2.5);
  ctx.restore();
}
function cosm() {
  let H = val("h"),
    m = val("m"),
    l = val("l"),
    r = 0.00009,
    k = 1 - m - l - r,
    a = 10 ** val("a");
  let E = (x) => r / x ** 4 + m / x ** 3 + k / x ** 2 + l,
    tH = 977.792 / H;
  return { H, m, l, r, k, a, E, tH };
}
function integral(a, C) {
  let N = 1200,
    lo = -24,
    hi = Math.log(a),
    d = (hi - lo) / N,
    sum = 0;
  if (!(C.E(a) > 0)) return NaN;
  for (let i = 0; i < N; i++) {
    let x = Math.exp(lo + (i + 0.5) * d),
      e = C.E(x);
    if (!(e > 0)) return NaN;
    sum += d / Math.sqrt(e);
  }
  return sum * C.tH;
}
function background(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  for (let [cx0, cy0, rr, col] of [
    [0.22, 0.3, 0.55, "88,101,242"],
    [0.82, 0.72, 0.5, "255,143,163"],
    [0.5, 0.05, 0.45, "196,181,253"],
  ]) {
    let g = ctx.createRadialGradient(w * cx0, h * cy0, 0, w * cx0, h * cy0, w * rr);
    g.addColorStop(0, `rgba(${col},.13)`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  for (let [x, y, r] of stars) {
    ctx.fillStyle = "rgba(180,205,245," + (0.12 + r * 0.4) + ")";
    ctx.fillRect(x * w, y * h, r > 0.97 ? 2 : 1, r > 0.97 ? 2 : 1);
  }
}
const surfaceName = () => (tab === "geo" ? geom : tab === "gravity" ? "gravity" : $("shape").value);
function glMode() {
  if (!GL.ok) return null;
  if (tab === "lens") return "lens";
  if (tab === "phen") return phSel === "gw" ? "gw" : null;
  if (tab === "cosmo") return "pts";
  if (tab === "geo" && geom === "hyper") return null;
  return "surf";
}
function drawGL(mode, w, h) {
  let [o, ow, oh] = size($("ov")),
    project = projection(w, h);
  o.clearRect(0, 0, ow, oh);
  GL.canvas.style.visibility = "visible";
  if (mode === "surf") {
    let name = surfaceName();
    GL.surface({
      name,
      fn: surfaces[name],
      dom: DOMAINS[name],
      p: tab === "gravity" ? val("mass") : val("shapeP"),
      yaw,
      pitch,
      zoom,
      w,
      h,
      curv: curvColor,
      style: renderStyle,
    });
    if (tab === "geo") triangle(o, project);
    drawTransport(o, project, w);
    return;
  }
  $("ptBtn").classList.add("hidden");
  $("tessBtn").classList.add("hidden");
  if (mode === "gw") {
    GL.surface({ name: "gwplane", fn: surfaces.gwplane, dom: DOMAINS.gwplane, p: 1, yaw, pitch, zoom, w, h, curv: true, style: "shaded", mode: 1, t: phClock % GW_CYCLE });
    o.fillStyle = "#a6bbd1";
    o.font = "11px system-ui";
    o.fillText("Σύρε για περιστροφή · χρώμα = καμπύλωση του χωροχρόνου · σπείρα → συγχώνευση → ringdown", 18, 46);
    gwPlot();
    return;
  }
  if (mode === "lens") {
    GL.lens({ yaw, pitch, zoom, mass: val("lensMass"), disk: $("disk").classList.contains("active"), scale: 0.6 });
    o.fillStyle = "#a6bbd1";
    o.font = "11px system-ui";
    o.fillText("Σύρε για περιστροφή της κάμερας · κύλιση για zoom · γεωδαισιακές Schwarzschild ανά pixel", 18, 46);
    return;
  }
  let C = cosm(),
    f = clamp(Math.pow(C.a, 0.32), 0.07, 2.1);
  if (!Number.isFinite(integral(C.a, C))) {
    GL.points({ f: 0 });
    o.fillStyle = "#ff8fa3";
    o.font = "14px system-ui";
    o.fillText("Μη προσβάσιμη περιοχή του μοντέλου", 15, 60);
    return;
  }
  GL.points({ yaw, pitch, zoom, w, h, f });
  o.fillStyle = "#a6bbd1";
  o.font = "11px system-ui";
  o.fillText("Συνκινούμενες θέσεις · οπτική κλίμακα a^0.32", 15, 45);
}
function draw() {
  let [ctx, w, h] = size($("view"));
  background(ctx, w, h);
  let mode = glMode();
  if (mode) {
    drawGL(mode, w, h);
    return;
  }
  if (GL.ok) {
    GL.canvas.style.visibility = "hidden";
    let [o, ow, oh] = size($("ov"));
    o.clearRect(0, 0, ow, oh);
  }
  let project = projection(w, h);
  if (tab === "phen") {
    drawPhen(ctx, w, h);
    return;
  }
  if (tab === "lens") {
    drawLens(ctx, w, h);
    return;
  }
  if (tab === "geo" && geom === "hyper") {
    $("ptBtn").classList.add("hidden");
    $("tessBtn").classList.remove("hidden");
    ptShow = ptOn = false;
    hyperDisk(ctx, w, h);
    return;
  }
  if (tab === "cosmo") {
    let C = cosm(),
      f = clamp(Math.pow(C.a, 0.32), 0.07, 2.1);
    if (!Number.isFinite(integral(C.a, C))) {
      ctx.fillStyle = "#ff8fa3";
      ctx.font = "14px system-ui";
      ctx.fillText("Μη προσβάσιμη περιοχή του μοντέλου", 15, 60);
      return;
    }
    for (let [x, y, z, r] of galaxies) {
      let P = project([x * 1.7 * f, y * 1.7 * f, z * 1.7 * f]);
      ctx.fillStyle = r > 0.8 ? "#c4b5fd" : "rgba(115,207,255,.75)";
      ctx.beginPath();
      ctx.arc(P[0], P[1], 1 + r * 1.9, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#a6bbd1";
    ctx.font = "11px system-ui";
    ctx.fillText("Συνκινούμενες θέσεις · οπτική κλίμακα a^0.32", 15, 45);
    return;
  }
  let name = tab === "geo" ? geom : tab === "gravity" ? "gravity" : $("shape").value;
  if (renderStyle === "shaded" && name !== "flat") {
    drawShaded(ctx, project);
    if (tab === "geo") triangle(ctx, project);
    drawTransport(ctx, project, w);
    return;
  }
  let lines = mesh(name).map((L) => L.map(project));
  lines.sort(
    (a, b) => a.reduce((s, v) => s + v[2], 0) / a.length - b.reduce((s, v) => s + v[2], 0) / b.length,
  );
  for (let P of lines) {
    let z = P.reduce((s, v) => s + v[2], 0) / P.length;
    line(ctx, P, "rgba(125,160,255," + clamp(0.42 + z * 0.16, 0.12, 0.87) + ")", 1);
  }
  if (tab === "geo") triangle(ctx, project);
  drawTransport(ctx, project, w);
}
function plot(series, xMax, yMax, xLabel, yLabel, markers = []) {
  let [ctx, w, h] = size($("plot"));
  ctx.clearRect(0, 0, w, h);
  let L = 48,
    T = 17,
    R = w - 14,
    B = h - 33;
  ctx.font = "11px system-ui";
  ctx.fillStyle = "#9aaac3";
  for (let i = 0; i <= 4; i++) {
    let y = B - ((B - T) * i) / 4;
    line(
      ctx,
      [
        [L, y],
        [R, y],
      ],
      "#25334a",
    );
    ctx.fillText(fmt((yMax * i) / 4, yMax < 10 ? 1 : 0), 4, y + 4);
    let x = L + ((R - L) * i) / 4;
    ctx.fillText(fmt((xMax * i) / 4, xMax < 10 ? 1 : 0), x - 9, B + 17);
  }
  ctx.fillText(xLabel, Math.max(L, R - 75), h - 2);
  ctx.fillText(yLabel, L, T - 5);
  for (let [points, color] of series)
    line(
      ctx,
      points.map(([x, y]) => [L + (x / xMax) * (R - L), B - (y / yMax) * (B - T)]),
      color,
      2,
    );
  for (let [x, y, label] of markers) {
    let px = L + (x / xMax) * (R - L),
      py = B - (y / yMax) * (B - T);
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#e8eefb";
    ctx.font = "11px system-ui";
    ctx.textAlign = px > R - 90 ? "right" : "left";
    ctx.fillText(label, px + (px > R - 90 ? -8 : 8), py + (py < T + 20 ? 16 : -8));
    ctx.textAlign = "left";
  }
}
function stats(id, values) {
  $(id).replaceChildren(
    ...values.map(([k, v]) => {
      let d = document.createElement("div"),
        s = document.createElement("span"),
        b = document.createElement("b");
      d.className = "stat";
      s.textContent = k;
      b.textContent = v;
      d.append(s, b);
      return d;
    }),
  );
}
function epochName(z) {
  return z > 1200 ? "Πλάσμα · ακτινοβολία" : z > 900 ? "Ανασύνδεση · CMB" : z > 30 ? "Σκοτεινοί αιώνες" : z > 6 ? "Κοσμική αυγή" : z > 0.5 ? "Εποχή γαλαξιών" : z > -0.05 ? "Σήμερα" : "Μακρινό μέλλον";
}
function update() {
  if (tab === "geo") {
    let s = val("side"),
      ang = angle(geom, s);
    $("sideV").textContent = fmt(s);
    stats("geoStats", [
      ["Πρόσημο K", { flat: "0", sphere: "+1/R²", hyper: "−1/R²" }[geom]],
      ["Άθροισμα γωνιών", fmt(ang, 1) + "°"],
      ["C(r)/R, r/R=s", fmt(TAU * (geom === "sphere" ? sin(s) : geom === "hyper" ? Math.sinh(s) : s))],
      ["Απόκλιση από 180°", fmt(ang - 180, 1) + "°"],
    ]);
    $("geoEq").textContent = {
      flat: "ds²=dr²+r²dφ²",
      sphere: "ds²=dr²+R² sin²(r/R)dφ²",
      hyper: "ds²=dr²+R² sinh²(r/R)dφ²",
    }[geom];
    $("geoNote").textContent =
      geom === "hyper"
        ? "Δίσκος Poincaré: ακριβείς γεωδαισιακές, το σύνορο είναι στο άπειρο."
        : geom === "sphere"
          ? "Γεωδαισιακές: τόξα μεγίστων κύκλων."
          : "Ευθείες γεωδαισιακές. Το κοραλί τρίγωνο έχει πλευρά s.";
    let X = Array.from({ length: 100 }, (_, i) => 0.001 + (i * 1.799) / 99);
    plot(
      ["sphere", "flat", "hyper"].map((g, i) => [
        X.map((x) => [x, angle(g, x)]),
        ["#ff8fa3", "#a0b0c9", "#7da0ff"][i],
      ]),
      1.8,
      330,
      "s/R",
      "degrees",
    );
    $("legend").textContent = "Κοραλί: σφαιρική · Γκρι: επίπεδη · Μπλε: υπερβολική";
  }
  if (tab === "math") {
    let n = $("shape").value;
    $("shapeP").disabled = ["sphere", "saddle", "pseudo"].includes(n);
    $("shapeV").textContent = $("shapeP").disabled ? "σταθερή" : fmt(val("shapeP"));
    $("mathEq").textContent = info[n][0];
    $("mathNote").textContent = info[n][1];
    let Ks = quads(n)
        .map((q) => q.K)
        .filter(Number.isFinite)
        .sort((a, b) => a - b),
      q = (f) => Ks[Math.floor(f * (Ks.length - 1))] ?? 0;
    stats("mathStats", [
      ["Χαρακτηριστική Euler χ", PROPS[n][0]],
      ["Προσανατολίσιμη", PROPS[n][1]],
      ["K min (2%)", fmt(q(0.02), 2)],
      ["K max (98%)", fmt(q(0.98), 2)],
    ]);
  }
  if (tab === "phen") phenSetup();
  if (tab === "gravity") $("massV").textContent = fmt(val("mass"));
  if (tab === "lens") {
    let M = val("lensMass");
    $("lensV").textContent = fmt(M, 2) + " ×10⁶ M☉";
    stats("lensStats", [
      ["rₛ = 2GM/c²", fmt(2.953 * M, 2) + "×10⁶ km"],
      ["Σκιά b = 2.6 rₛ", fmt(2.598 * 2.953 * M, 1) + "×10⁶ km"],
      ["Φωτονιακή σφαίρα", "1.5 rₛ"],
      ["ISCO", "3 rₛ"],
      ["Θερμοκρασία Hawking", (6.17e-14 / M).toExponential(1) + " K"],
      ["Χρόνος εξάτμισης", (2.1e85 * M ** 3).toExponential(1) + " έτη"],
    ]);
  }
  if (tab === "cosmo") {
    let C = cosm(),
      t = integral(C.a, C),
      e = C.E(C.a);
    for (let [id, v] of Object.entries({ hV: C.H, mV: C.m, lV: C.l, aV: C.a }))
      $(id).textContent = fmt(v, id === "aV" ? 4 : 3);
    stats("cosStats", [
      ["Ω curvature", fmt(C.k, 4)],
      ["Ηλικία (Gyr)", fmt(t)],
      ["H(a) km/s/Mpc", fmt(e > 0 && Number.isFinite(t) ? C.H * Math.sqrt(e) : NaN)],
      ["Redshift z", fmt(1 / C.a - 1)],
      ["Εποχή", epochName(1 / C.a - 1)],
      ["Σχέση με σήμερα", fmt(C.a, 3) + "× μέγεθος"],
    ]);
    $("cosNote").textContent = !Number.isFinite(t)
      ? "Μη προσβάσιμη περιοχή του κλάδου διαστολής από Big Bang (H²≤0)."
      : (C.k > 0.0002
          ? "Αρνητική χωρική καμπυλότητα."
          : C.k < -0.0002
            ? "Θετική χωρική καμπυλότητα."
            : "Σχεδόν επίπεδη γεωμετρία.") + " Ωᵣ=0.00009. Η απεικόνιση δεν είναι N-body.";
    let points = [];
    for (let i = 0; i <= 180; i++) {
      let a = 10 ** (-4 + (5 * i) / 180),
        t = integral(a, C);
      if (!Number.isFinite(t) || t > 100) break;
      points.push([t, a]);
    }
    let xmax = Math.max(15, ...points.map((p) => p[0])),
      ymax = Math.max(1, ...points.map((p) => p[1]));
    let marks = [[0.0909, "z=10 · πρώτα αστέρια"], [1, "σήμερα (a=1)"]]
      .map(([a, l]) => [integral(a, C), a, l])
      .filter(([t]) => Number.isFinite(t) && t <= xmax);
    plot([[points, "#7da0ff"]], xmax, ymax, "t (Gyr)", "a(t)", marks);
    $("legend").textContent = "Μπλε: διαστολή στον προσβάσιμο κλάδο · έως a=10 ή t=100 Gyr";
  }
  draw();
}
function switchTab(n) {
  $("styleRow").classList.toggle("hidden", n === "cosmo");
  if (n === "cosmo") $("curvLegend").classList.add("hidden");
  else $("curvLegend").classList.toggle("hidden", !curvColor);
  tab = n;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === n));
  for (let id of ["geo", "math", "cosmo", "gravity", "lens", "phen"]) $(id).classList.toggle("hidden", id !== n);
  $("stageTitle").textContent = {
    geo: "SPATIAL GEOMETRY",
    math: "MATHEMATICAL MANIFOLDS",
    cosmo: "COSMIC EXPANSION / COMOVING POINTS",
    gravity: "FLAMM PARABOLOID",
    lens: "SCHWARZSCHILD RAY TRACING",
    phen: "RELATIVITY PHENOMENA",
  }[n];
  $("plotPanel").classList.toggle("hidden", n === "math" || n === "gravity" || n === "lens" || n === "phen");
  $("styleRow").classList.toggle("hidden", n === "cosmo" || n === "lens" || n === "phen");
  $("plotTitle").textContent = n === "cosmo" ? "Ιστορία της διαστολής" : "Εργαστήριο τριγώνων";
  $("plotDesc").textContent =
    n === "cosmo"
      ? "Αριθμητικός υπολογισμός a(t). Ο κλάδος σταματά σε μη επιτρεπτή περιοχή."
      : "Άθροισμα γωνιών ισόπλευρου γεωδαισιακού τριγώνου έναντι μήκους πλευράς.";
  playing = false;
  $("play").textContent = "▶ Αναπαραγωγή";
  if (n === "phen") phenSetup();
  zoom = 1;
  dirty = true;
}
document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)));
document.querySelectorAll("[data-geom]").forEach(
  (b) =>
    (b.onclick = () => {
      geom = b.dataset.geom;
      document.querySelectorAll("[data-geom]").forEach((x) => x.classList.toggle("active", x === b));
      dirty = true;
    }),
);
document.querySelectorAll("input,select").forEach((x) => (x.oninput = () => (dirty = true)));
document.querySelectorAll("[data-preset]").forEach(
  (b) =>
    (b.onclick = () => {
      let [m, l] = { standard: [0.315, 0.685], open: [0.3, 0], closed: [1.5, 0], matter: [1, 0] }[
        b.dataset.preset
      ];
      $("m").value = m;
      $("l").value = l;
      $("a").value = 0;
      dirty = true;
    }),
);
$("play").onclick = () => {
  playing = !playing;
  if (playing && val("a") >= 1) $("a").value = -4;
  $("play").textContent = playing ? "Ⅱ Παύση" : "▶ Αναπαραγωγή";
};
$("reset").onclick = () => {
  $("a").value = 0;
  dirty = true;
};
$("plus").onclick = () => {
  zoom = clamp(zoom * 1.2, 0.45, 3);
  draw();
};
$("minus").onclick = () => {
  zoom = clamp(zoom / 1.2, 0.45, 3);
  draw();
};
$("rotate").onclick = () => {
  rotating = !rotating;
  $("rotate").classList.toggle("active", rotating);
};
let cv = $("view");
cv.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY];
  cv.setPointerCapture(e.pointerId);
};
cv.onpointermove = (e) => {
  if (!drag) return;
  yaw += (e.clientX - drag[0]) * 0.009;
  pitch = clamp(pitch + (e.clientY - drag[1]) * 0.009, -1.5, 1.5);
  drag = [e.clientX, e.clientY];
  draw();
};
cv.onpointerup = cv.onpointercancel = () => (drag = null);
cv.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.45, 3);
    draw();
  },
  { passive: false },
);
window.addEventListener("resize", () => (dirty = true));

// ======================= PHENOMENA (tab 06) =======================
surfaces.gwplane = (u, v) => [u, v, 0];
DOMAINS.gwplane = [-3, 3, -3, 3];
let phSel = "gw",
  phClock = 0,
  phPaused = false,
  lastFrameT = 0;
const PH_PLOT = { gw: "Κυματομορφή h(t)", micro: "Καμπύλη φωτός A(t)", dist: "Διάγραμμα Hubble: μέτρο απόστασης μ(z)" };
const PH_DESC = {
  gw: "Παραμόρφωση του χωροχρόνου που παρατηρεί ένας ακίνητος παρατηρητής καθώς το δυαδικό συγχωνεύεται (chirp, συγχώνευση, ringdown).",
  micro: "Μεγέθυνση της πηγής καθώς περνά πίσω από τον φακό (Paczyński).",
  dist: "Καμπύλες για το τρέχον μοντέλο της καρτέλας 03, για σύμπαν ύλης Ωm=1 και για κενό σύμπαν.",
};
// --- shared helpers
function plotXY(o) {
  let [ctx, w, h] = size($("plot"));
  ctx.clearRect(0, 0, w, h);
  let L = 52,
    T = 14,
    R = w - 16,
    B = h - 34,
    X = (x) => L + ((x - o.x0) / (o.x1 - o.x0)) * (R - L),
    Y = (y) => B - ((y - o.y0) / (o.y1 - o.y0)) * (B - T);
  ctx.font = "11px system-ui";
  ctx.fillStyle = "#9aaac3";
  for (let i = 0; i <= 4; i++) {
    let yy = T + ((B - T) * i) / 4,
      xx = L + ((R - L) * i) / 4;
    line(ctx, [[L, yy], [R, yy]], "#25334a");
    ctx.fillText(fmt(o.y1 - ((o.y1 - o.y0) * i) / 4, o.yd ?? 1), 4, yy + 4);
    ctx.fillText(fmt(o.x0 + ((o.x1 - o.x0) * i) / 4, o.xd ?? 1), xx - 8, B + 16);
  }
  if (o.zero !== undefined) line(ctx, [[L, Y(o.zero)], [R, Y(o.zero)]], "#3a4d70");
  ctx.fillText(o.xl, Math.max(L, R - 90), h - 4);
  ctx.fillText(o.yl, L, T - 3);
  for (let s of o.series) {
    ctx.save();
    if (s.dash) ctx.setLineDash([5, 4]);
    line(ctx, s.pts.map(([x, y]) => [X(x), Y(clamp(y, o.y0, o.y1))]), s.color, s.w || 2);
    ctx.restore();
  }
  if (o.mark) {
    let [mx, my, lab] = o.mark;
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.arc(X(mx), Y(clamp(my, o.y0, o.y1)), 4.5, 0, TAU);
    ctx.fill();
    if (lab) {
      ctx.fillStyle = "#e8eefb";
      ctx.fillText(lab, Math.min(X(mx) + 8, R - 120), Y(clamp(my, o.y0, o.y1)) - 8);
    }
  }
}
function wlRGB(nm) {
  let r = 0,
    g = 0,
    b = 0;
  if (nm >= 380 && nm < 440) (r = (440 - nm) / 60), (b = 1);
  else if (nm < 490) (g = (nm - 440) / 50), (b = 1);
  else if (nm < 510) (g = 1), (b = (510 - nm) / 20);
  else if (nm < 580) (r = (nm - 510) / 70), (g = 1);
  else if (nm < 645) (r = 1), (g = (645 - nm) / 65);
  else if (nm <= 750) r = 1;
  else return null;
  let f = nm < 420 ? 0.35 + (0.65 * (nm - 380)) / 40 : nm > 700 ? 0.35 + (0.65 * (750 - nm)) / 50 : 1;
  return [r * f, g * f, b * f].map((x) => Math.round(255 * Math.pow(x, 0.8)));
}
// cosmology distances from the parameters of tab 03
function cosmoD(z) {
  let C = cosm(),
    N = 400,
    s = 0;
  for (let i = 0; i < N; i++) {
    let zz = ((i + 0.5) / N) * z,
      zp = 1 + zz,
      e = C.r * zp ** 4 + C.m * zp ** 3 + C.k * zp ** 2 + C.l;
    s += 1 / Math.sqrt(Math.max(e, 1e-9));
  }
  let dh = 299792.458 / C.H,
    chi = (s * z) / N,
    ok = Math.sqrt(Math.abs(C.k)),
    DM = Math.abs(C.k) < 1e-6 ? dh * chi : C.k > 0 ? (dh * Math.sinh(ok * chi)) / ok : (dh * Math.sin(ok * chi)) / ok;
  return { DM, DL: DM * (1 + z), DA: DM / (1 + z), DC: dh * chi, C };
}
const muOf = (DL) => 5 * Math.log10(Math.max(DL, 1e-6)) + 25;
// ---------- 1. gravitational waves
const GW = { O0: 1.6, TC: 22, CW: 1.25 };
const gwOm = (u) => (u < 0 ? GW.O0 : GW.O0 * Math.pow(Math.max(1 - u / GW.TC, 0.0008), -0.375)),
  gwPh = (u) => (u < 0 ? GW.O0 * u : ((8 / 5) * GW.O0 * GW.TC * (1 - Math.pow(Math.max(1 - u / GW.TC, 0), 0.625))));
const GW_CYCLE = GW.TC + 7.5;
function gwStrain(t, r = 1.6) {
  let u = t - r / GW.CW,
    fade = clamp(t / 1.5, 0, 1) * (1 - clamp((t - GW.TC - 5) / 2, 0, 1)),
    h;
  if (u < GW.TC) h = Math.pow(gwOm(u) / GW.O0, 0.667) * Math.cos(2 * gwPh(u));
  else {
    let ud = u - GW.TC,
      of = gwOm(GW.TC * 0.9992);
    h = Math.pow(of / GW.O0, 0.667) * Math.exp(-ud * 1.1) * Math.cos(2 * (gwPh(GW.TC * 0.9992) + of * 1.25 * ud));
  }
  return ((0.16 * h) / Math.sqrt(r + 0.35)) * fade * clamp(u + 2 + 3, 0, 3) / 3;
}
function gwPlot() {
  let t = phClock % GW_CYCLE,
    pts = [];
  for (let i = 0; i <= 700; i++) pts.push([(i / 700) * GW_CYCLE, gwStrain((i / 700) * GW_CYCLE) * 1]);
  plotXY({ x0: 0, x1: GW_CYCLE, y0: -0.17, y1: 0.17, zero: 0, xl: "t (s)", yl: "h (σχετικά)", yd: 2, xd: 0, series: [{ pts, color: "#7da0ff" }], mark: [t, gwStrain(t), ""] });
}
// ---------- 2. perihelion precession
function precessionDraw(ctx, w, h) {
  let e = val("phE"),
    eps = val("phEps"),
    p = 1,
    NORB = 9,
    dphi = 0.01,
    u = (1 + e) / p,
    v = 0,
    pts = [],
    peri = [],
    ph = 0,
    prevU = u,
    prevPrev = u;
  const f = (uu) => -uu + 1 / p + eps * uu * uu;
  for (let i = 0; i < (NORB * TAU) / dphi; i++) {
    let k1u = v,
      k1v = f(u),
      k2u = v + (dphi / 2) * k1v,
      k2v = f(u + (dphi / 2) * k1u),
      k3u = v + (dphi / 2) * k2v,
      k3v = f(u + (dphi / 2) * k2u),
      k4u = v + dphi * k3v,
      k4v = f(u + dphi * k3u);
    u += (dphi / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    v += (dphi / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    ph += dphi;
    if (u <= 0.02) break;
    pts.push([ph, u]);
    if (pts.length > 2 && prevU > prevPrev && prevU > u) peri.push(ph - dphi);
    prevPrev = prevU;
    prevU = u;
  }
  let rmax = Math.max(...pts.map((q) => 1 / q[1])),
    S = (0.43 * Math.min(w, h)) / Math.max(rmax, 1.2),
    cx = w / 2,
    cy = h / 2,
    P = ([a, uu]) => [cx + (cos(a) / uu) * S, cy + (sin(a) / uu) * S];
  ctx.save();
  let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 36);
  g.addColorStop(0, "rgba(255,255,255,.95)");
  g.addColorStop(0.25, "rgba(196,181,253,.7)");
  g.addColorStop(1, "rgba(125,160,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 36, 0, TAU);
  ctx.fill();
  line(ctx, pts.map(P), "rgba(125,160,255,.55)", 1.3);
  peri.slice(0, NORB).forEach((a, i) => {
    let uu = pts.find((q) => Math.abs(q[0] - a) < dphi)?.[1] ?? 1;
    let [x, y] = P([a, uu]);
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, TAU);
    ctx.fill();
  });
  // planet
  let cur = pts[Math.floor(phClock * 70) % pts.length];
  let [px, py] = P(cur);
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "#7da0ff";
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(px, py, 5.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#a6bbd1";
  ctx.font = "12px system-ui";
  ctx.fillText("Κόκκινες τελείες: περιήλια · η ελλειπτική τροχιά προωθείται λόγω καμπύλωσης", 18, 46);
  return null;
}
// ---------- 3. microlensing
function microDraw(ctx, w, h) {
  let u0 = val("phU0"),
    t = ((phClock * 0.45) % 6) - 3,
    R = Math.min(w, h) * 0.17,
    cx = w / 2,
    cy = h / 2,
    sx = t,
    sy = u0,
    u = Math.hypot(sx, sy),
    ux = sx / u,
    uy = sy / u;
  ctx.save();
  ctx.strokeStyle = "rgba(125,160,255,.45)";
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  line(ctx, [[cx - 3 * R, cy - u0 * R], [cx + 3 * R, cy - u0 * R]], "rgba(255,255,255,.12)", 1);
  // lens
  let lg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 16);
  lg.addColorStop(0, "#000");
  lg.addColorStop(0.6, "#000");
  lg.addColorStop(1, "rgba(196,181,253,.5)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, TAU);
  ctx.fill();
  // images: θ± = (u ± √(u²+4))/2 along the lens→source line
  let sq = Math.sqrt(u * u + 4),
    A = (u * u + 2) / (u * sq),
    th = [(u + sq) / 2, (u - sq) / 2];
  th.forEach((q, i) => {
    let x = cx + ux * q * R,
      y = cy - uy * q * R,
      m = Math.abs(1 / (1 - Math.pow(1 / q, 4))),
      rr = clamp(3 + 3.4 * Math.sqrt(m), 3, 26);
    let gg = ctx.createRadialGradient(x, y, 0, x, y, rr * 2.2);
    gg.addColorStop(0, i ? "rgba(255,143,163,.95)" : "rgba(196,181,253,.95)");
    gg.addColorStop(1, "rgba(125,160,255,0)");
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(x, y, rr * 2.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, rr * 0.45, 0, TAU);
    ctx.fill();
  });
  // true source
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx + sx * R, cy - sy * R, 5, 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#a6bbd1";
  ctx.font = "12px system-ui";
  ctx.fillText("Κύκλος = ακτίνα Einstein · λευκός κύκλος = πραγματική θέση πηγής · φωτεινές κουκκίδες = είδωλα", 18, 46);
  return { u, A, t };
}
function microPlot(t, u0) {
  let pts = [];
  for (let i = 0; i <= 300; i++) {
    let tt = -3 + (6 * i) / 300,
      u = Math.hypot(tt, u0);
    pts.push([tt, (u * u + 2) / (u * Math.sqrt(u * u + 4))]);
  }
  let Am = Math.max(...pts.map((q) => q[1])),
    u = Math.hypot(t, u0);
  plotXY({ x0: -3, x1: 3, y0: 1, y1: Math.ceil(Am + 0.5), xl: "t / t_E", yl: "A (μεγέθυνση)", series: [{ pts, color: "#7da0ff" }], mark: [t, (u * u + 2) / (u * Math.sqrt(u * u + 4)), "A=" + fmt((u * u + 2) / (u * Math.sqrt(u * u + 4)), 2)] });
}
// ---------- 4. cosmological redshift spectrum
const LINES = [[656.3, "Hα"], [486.1, "Hβ"], [434.0, "Hγ"], [410.2, "Hδ"], [589.3, "Na D"], [396.8, "Ca H"], [393.4, "Ca K"]];
function redshiftDraw(ctx, w, h) {
  let z = val("phZ"),
    X0 = 70,
    X1 = w - 24,
    L0 = 300,
    L1 = 2200,
    X = (nm) => X0 + ((nm - L0) / (L1 - L0)) * (X1 - X0),
    bar = (y, hh, shift, label) => {
      for (let px = 0; px < X1 - X0; px++) {
        let nm = L0 + (px / (X1 - X0)) * (L1 - L0),
          c = wlRGB(nm);
        ctx.fillStyle = c ? `rgb(${c})` : nm < 380 ? "#1a1236" : "#2b0f1c";
        ctx.fillRect(X0 + px, y, 1.5, hh);
      }
      ctx.fillStyle = "#9aaac3";
      ctx.font = "11px system-ui";
      ctx.fillText(label, X0, y - 8);
      for (let [nm, name] of LINES) {
        let x = X(nm * (1 + shift));
        ctx.fillStyle = "rgba(0,0,0,.85)";
        ctx.fillRect(x - 1, y, 2.4, hh);
        if (shift && x < X1) {
          ctx.fillStyle = "#fff";
          ctx.fillText(name, x - 8, y + hh + 14 + (name.startsWith("Ca") ? 12 : 0));
        }
      }
    },
    y1 = h * 0.2,
    y2 = h * 0.58,
    bh = Math.min(70, h * 0.16);
  bar(y1, bh, 0, "ΡΕΣΤ-πλαίσιο: φάσμα με γραμμές απορρόφησης");
  bar(y2, bh, z, `ΠΑΡΑΤΗΡΟΥΜΕΝΟ (z = ${fmt(z, 2)}): κάθε μήκος κύματος × (1+z) = ×${fmt(1 + z, 2)}`);
  // arrows
  ctx.strokeStyle = "rgba(255,143,163,.6)";
  ctx.lineWidth = 1;
  for (let [nm] of LINES.slice(0, 5)) {
    let a = X(nm),
      b = X(nm * (1 + z));
    if (b > X1) continue;
    ctx.beginPath();
    ctx.moveTo(a, y1 + bh);
    ctx.lineTo(b, y2);
    ctx.stroke();
  }
  ctx.fillStyle = "#9aaac3";
  ctx.font = "11px system-ui";
  for (let nm = 400; nm <= 2200; nm += 400) ctx.fillText(nm + " nm", X(nm) - 14, h - 10);
  ctx.fillText("UV", X0, h - 26);
  ctx.fillText("ορατό", X(560), h - 26);
  ctx.fillText("υπέρυθρο →", X(1300), h - 26);
}
// ---------- 5. relativistic flight
const FSTARS = (() => {
  let s = 424242,
    r = () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 2600 }, () => {
    let z = r() * 2 - 1,
      a = r() * TAU,
      q = Math.sqrt(1 - z * z);
    return [z, q * cos(a), q * sin(a), r()];
  });
})();
function flightDraw(ctx, w, h) {
  let b = val("phBeta"),
    gm = 1 / Math.sqrt(1 - b * b),
    cx = w / 2,
    cy = h / 2,
    R = Math.min(w, h) * 0.46,
    TM = Math.PI * 0.82;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "#02040a";
  ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  for (let [c, y, z, m] of FSTARS) {
    let den = 1 + b * c,
      cp = (c + b) / den,
      sp = Math.sqrt(Math.max(0, 1 - c * c)) / (gm * den),
      th = Math.atan2(sp, cp),
      D = gm * den;
    if (th > TM) continue;
    let rr = (th / TM) * R,
      az = Math.atan2(z, y),
      x = cx + rr * cos(az),
      yy = cy + rr * sin(az),
      t = clamp(Math.log2(D) / 2.5, -1, 1),
      col = t > 0 ? [255 - 120 * t, 255 - 60 * t, 255] : [255, 255 + 90 * t, 255 + 190 * t],
      br = clamp(0.35 + 0.65 * m, 0, 1) * clamp(Math.pow(D, 1.2), 0.15, 3);
    ctx.fillStyle = `rgba(${col.map((x) => clamp(x | 0, 0, 255))},${clamp(br, 0.05, 1)})`;
    let sz = 0.9 + 1.8 * m * clamp(D, 0.5, 2.5);
    ctx.fillRect(x - sz / 2, yy - sz / 2, sz, sz);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(125,160,255,.35)";
  ctx.lineWidth = 1;
  for (let k of [30, 60, 90, 120]) {
    ctx.beginPath();
    ctx.arc(cx, cy, (k * Math.PI) / 180 / TM * R, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "#7f93b5";
    ctx.font = "10px system-ui";
    ctx.fillText(k + "°", cx + ((k * Math.PI) / 180 / TM) * R * 0.707 + 3, cy - ((k * Math.PI) / 180 / TM) * R * 0.707);
  }
  ctx.strokeStyle = "#7da0ff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = "#a6bbd1";
  ctx.font = "12px system-ui";
  ctx.fillText("Προς τα εμπρός (έως 148°) · απόκλιση φωτός και Doppler χρώμα · β=" + fmt(b, 3), 18, 46);
}
// ---------- 6. tidal forces
const BH = { stellar: { M: 10, name: "Αστρική 10 M☉" }, smbh: { M: 4e6, name: "Υπερμεγέθης 4×10⁶ M☉" } };
let tidalType = "stellar";
function tidalCalc() {
  let x = 10 ** val("phTr"),
    Ms = BH[tidalType].M,
    rs = 2953 * Ms,
    L = 1.8,
    c = 299792458,
    da = (c * c * L) / (x ** 3 * rs * rs),
    tau = (Math.PI / 2) * (rs / c) * x ** 1.5;
  return { x, rs, da, g: da / 9.81, tau };
}
function tidalDraw(ctx, w, h) {
  let T = tidalCalc(),
    s = 1 + 2.1 * Math.tanh(Math.log10(1 + T.g) / 5),
    cx = w * 0.64,
    cy = h * 0.52,
    sc = Math.min(w, h) / 480;
  // black hole + distance rail
  let bx = w * 0.17,
    bg = ctx.createRadialGradient(bx, cy, 0, bx, cy, 120 * sc);
  bg.addColorStop(0, "#000");
  bg.addColorStop(0.45, "#000");
  bg.addColorStop(0.5, "rgba(196,181,253,.9)");
  bg.addColorStop(0.62, "rgba(255,143,163,.25)");
  bg.addColorStop(1, "rgba(125,160,255,0)");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(bx, cy, 120 * sc, 0, TAU);
  ctx.fill();
  line(ctx, [[bx + 55 * sc, cy + 130 * sc], [w - 30, cy + 130 * sc]], "#25334a", 1);
  let fx = bx + 55 * sc + ((val("phTr") - 0.004) / 1.996) * (w - 30 - bx - 55 * sc);
  ctx.fillStyle = "#ff8fa3";
  ctx.beginPath();
  ctx.arc(fx, cy + 130 * sc, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#9aaac3";
  ctx.font = "11px system-ui";
  ctx.fillText("ορίζοντας", bx + 50 * sc, cy + 148 * sc);
  ctx.fillText("100 rₛ", w - 70, cy + 148 * sc);
  // figure (stretched along the radial axis = vertical here)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1 / Math.sqrt(s), s);
  ctx.strokeStyle = "#e8eefb";
  ctx.fillStyle = "#e8eefb";
  ctx.lineWidth = 4 * sc;
  ctx.lineCap = "round";
  let u = 26 * sc;
  ctx.beginPath();
  ctx.arc(0, -4 * u, 0.8 * u, 0, TAU);
  ctx.fill();
  for (let [a, b2, c2, d] of [[0, -3.1, 0, -0.2], [0, -2.6, -1.1, -1.5], [0, -2.6, 1.1, -1.5], [0, -0.2, -0.7, 2.3], [0, -0.2, 0.7, 2.3]]) {
    ctx.beginPath();
    ctx.moveTo(a * u, b2 * u);
    ctx.lineTo(c2 * u, d * u);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "#a6bbd1";
  ctx.font = "12px system-ui";
  ctx.fillText("Σχήμα: " + BH[tidalType].name + " · διάταση " + fmt(s, 2) + "× (λογαριθμική κλίμακα)", 18, 46);
  return T;
}
// ---------- 7. Hubble diagram
function distPlot() {
  let C = cosm(),
    z1 = 2.2,
    ser = (fnz) => Array.from({ length: 121 }, (_, i) => [0.01 + (z1 * i) / 120, fnz(0.01 + (z1 * i) / 120)]),
    mu = (zz) => muOf(cosmoD(zz).DL),
    eds = (zz) => muOf((2 * 299792.458 / C.H) * (1 + zz) * (1 - 1 / Math.sqrt(1 + zz))),
    emp = (zz) => muOf((299792.458 / C.H) * zz * (1 + zz / 2)),
    z = val("phZ2");
  plotXY({ x0: 0, x1: z1, y0: 34, y1: 47.5, xl: "z", yl: "μ = m−M", xd: 1, yd: 0, series: [{ pts: ser(mu), color: "#7da0ff" }, { pts: ser(eds), color: "#c4b5fd", dash: true, w: 1.6 }, { pts: ser(emp), color: "#ff8fa3", dash: true, w: 1.6 }], mark: [z, mu(z), "z=" + fmt(z, 2)] });
}
// ---------- dispatcher
function drawPhen(ctx, w, h) {
  let info = null;
  if (phSel === "prec") info = precessionDraw(ctx, w, h);
  else if (phSel === "micro") {
    info = microDraw(ctx, w, h);
    microPlot(info.t, val("phU0"));
  } else if (phSel === "redshift") redshiftDraw(ctx, w, h);
  else if (phSel === "flight") flightDraw(ctx, w, h);
  else if (phSel === "tidal") tidalDraw(ctx, w, h);
  else if (phSel === "dist") {
    distPlot();
    // illustrative: expanding grid of galaxies
    let C = cosm();
    ctx.fillStyle = "#a6bbd1";
    ctx.font = "13px system-ui";
    ctx.fillText("Μπλε: τρέχον μοντέλο (καρτέλα 03) · μωβ: Ωm=1 · κοραλί: κενό σύμπαν", 18, 46);
    ctx.fillText("Πιο αμυδρές πηγές στο ίδιο z ⇒ επιταχυνόμενη διαστολή (ΩΛ>0)", 18, 68);
    drawGalaxies(ctx, w, h);
  } else if (phSel === "gw") {
    ctx.fillStyle = "#ff8fa3";
    ctx.font = "14px system-ui";
    ctx.fillText("Τα βαρυτικά κύματα χρειάζονται WebGL2", 18, 60);
  }
  return info;
}
function drawGalaxies(ctx, w, h) {
  // a comoving grid: points spread with the scale factor chosen by z2 (a=1/(1+z))
  let a = 1 / (1 + val("phZ2")),
    cx = w / 2,
    cy = h * 0.62,
    sp = 24 + 70 * a;
  for (let i = -8; i <= 8; i++)
    for (let j = -3; j <= 3; j++) {
      let x = cx + i * sp,
        y = cy + j * sp * 0.8;
      if (x < 20 || x > w - 20) continue;
      ctx.fillStyle = (i + j) % 3 === 0 ? "rgba(255,143,163,.8)" : "rgba(125,160,255,.75)";
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, TAU);
      ctx.fill();
    }
  ctx.fillStyle = "#9aaac3";
  ctx.font = "11px system-ui";
  ctx.fillText("Συγκινούμενο πλέγμα στο z επιλεγμένο: κλίμακα a=" + fmt(a, 3), 18, h - 14);
}
function phenStats() {
  let rows = [];
  if (phSel === "gw") {
    let t = phClock % GW_CYCLE,
      o = t < GW.TC ? gwOm(t) : gwOm(GW.TC * 0.9992) * 1.25;
    rows = [["Φάση", t < GW.TC ? "Σπείρα (inspiral)" : "Συγχώνευση · ringdown"], ["f_GW (σχ.)", fmt(o / Math.PI, 2) + " Hz"], ["Χρόνος στον κύκλο", fmt(t, 1) + " s"], ["Διαδρομή", "Ω ∝ (1−t/T)^(−3/8)"]];
  } else if (phSel === "prec") {
    let e = val("phE"),
      eps = val("phEps"),
      th = ((TAU * eps) / 1) * (180 / Math.PI);
    rows = [["Μετατόπιση / τροχιά", fmt(th, 1) + "°"], ["Εκκεντρότητα e", fmt(e, 2)], ["Ερμής (πραγματική)", "43″ / αιώνα"], ["Τύπος", "Δφ = 6πGM/(c²p)"]];
  } else if (phSel === "micro") {
    let u0 = val("phU0");
    rows = [["Μέγιστη μεγέθυνση", fmt((u0 * u0 + 2) / (u0 * Math.sqrt(u0 * u0 + 4)), 2) + "×"], ["Παράμετρος κρούσης u₀", fmt(u0, 2) + " θ_E"], ["Είδωλα", "2 (εκτός από u=0: δακτύλιος)"], ["Ανάλυση", "Einstein θ_E = √(4GM/c²·D_ls/(D_l D_s))"]];
  } else if (phSel === "redshift") {
    let z = val("phZ"),
      D = cosmoD(z),
      C = D.C,
      a = 1 / (1 + z),
      lb = integral(1, C) - integral(a, C);
    rows = [["Συγκινούμενη απόσταση", fmt(D.DC * 3.2616e-3, 2) + " Gly"], ["Lookback time", fmt(lb, 2) + " Gyr"], ["Θερμοκρασία CMB", fmt(2.725 * (1 + z), 2) + " K"], ["Hα παρατηρείται στα", fmt(656.3 * (1 + z), 0) + " nm"]];
  } else if (phSel === "flight") {
    let b = val("phBeta"),
      gm = 1 / Math.sqrt(1 - b * b);
    rows = [["Παράγοντας γ", fmt(gm, 2)], ["Διαστολή χρόνου", "1 s πλοίου = " + fmt(gm, 2) + " s Γης"], ["Συστολή μήκους", "×" + fmt(1 / gm, 3)], ["Doppler εμπρός", "×" + fmt(Math.sqrt((1 + b) / (1 - b)), 2) + " συχνότητα"]];
  } else if (phSel === "tidal") {
    let T = tidalCalc();
    rows = [["Απόσταση", fmt(T.x, 2) + " rₛ (" + ((T.rs * T.x) / 1000 >= 1e6 ? ((T.rs * T.x) / 1000).toExponential(1) : fmt((T.rs * T.x) / 1000, 1)) + " km)"], ["Δια-παλιρροϊκή (1.8 m)", T.g >= 1e3 || T.g < 0.01 ? T.g.toExponential(1) + " g" : fmt(T.g, 2) + " g"], ["rₛ", fmt(T.rs / 1000, 1) + " km"], ["Χρόνος πτώσης στο κέντρο", T.tau < 1 ? T.tau.toExponential(1) + " s" : fmt(T.tau, 1) + " s"]];
  } else if (phSel === "dist") {
    let z = val("phZ2"),
      D = cosmoD(z);
    rows = [["D_L (φωτεινότητας)", fmt(D.DL, 0) + " Mpc"], ["D_A (γωνιακή)", fmt(D.DA, 0) + " Mpc"], ["Κλίμακα", fmt((D.DA * 1000) / 206265, 2) + " kpc/″"], ["μ = m−M", fmt(muOf(D.DL), 2)]];
  }
  stats("phStats", rows);
}
const PH_NOTES = {
  gw: "Η σπείρα είναι το πεδίο τετραπόλου cos 2(Φ(t−r/c)−θ). Οι μάζες ‘βυθίζουν’ τον χωροχρόνο· στο τέλος συγχωνεύονται και η νέα μαύρη τρύπα ‘χτυπά’ (ringdown). Κλίμακες ποιοτικές.",
  prec: "Το GR προσθέτει όρο 3GM·u²/c² στην τροχιά, οπότε η έλλειψη δεν κλείνει: το περιήλιο προχωρά. Εδώ το φαινόμενο είναι υπερβολικά μεγαλωμένο· στον Ερμή είναι 43″ ανά αιώνα.",
  micro: "Όταν μια πηγή περνά πίσω από ένα αντικείμενο, το φως διπλώνεται σε δύο είδωλα και η συνολική φωτεινότητα ανεβαίνει και πέφτει συμμετρικά — έτσι ανιχνεύονται εξωπλανήτες και σκοτεινά σώματα.",
  redshift: "Η διαστολή τεντώνει το φως: κάθε μήκος κύματος πολλαπλασιάζεται επί (1+z). Οι γραμμές Balmer του υδρογόνου μετακινούνται προς το υπέρυθρο· οι αποστάσεις προέρχονται από το μοντέλο της καρτέλας 03.",
  flight: "Σε σχετικιστική ταχύτητα η εικόνα του ουρανού συμπιέζεται προς την κατεύθυνση κίνησης (aberration), τα αστέρια εμπρός γίνονται μπλε και φωτεινότερα (Doppler & beaming), πίσω κόκκινα.",
  tidal: "Η παλιρροϊκή διαφορά 2GM·L/r³ μεγαλώνει απότομα κοντά στη μικρή μαύρη τρύπα (σπαγγετοποίηση), ενώ σε υπερμεγέθη διαβαίνεις τον ορίζοντα σχεδόν ανεπαίσθητα.",
  dist: "Οι αποστάσεις φωτεινότητας εξαρτώνται από Ωm και ΩΛ. Αν η διαστολή επιταχύνεται, οι μακρινές supernovae φαίνονται πιο αμυδρές από ό,τι σε σύμπαν ύλης.",
};
const PH_PLOT_ON = { gw: 1, micro: 1, dist: 1 };
function phenSetup() {
  phSel = $("phSel").value;
  document.querySelectorAll(".ph").forEach((d) => d.classList.toggle("hidden", d.dataset.ph !== phSel));
  $("phNote").textContent = PH_NOTES[phSel];
  $("phSpeedRow").classList.toggle("hidden", !["gw", "prec", "micro"].includes(phSel));
  $("plotPanel").classList.toggle("hidden", !PH_PLOT_ON[phSel]);
  if (PH_PLOT_ON[phSel]) {
    $("plotTitle").textContent = PH_PLOT[phSel];
    $("plotDesc").textContent = PH_DESC[phSel];
    $("legend").textContent = phSel === "dist" ? "Μπλε: μοντέλο καρτέλας 03 · μωβ: Ωm=1 · κοραλί: κενό" : "";
  }
  for (let [id, v] of [["phEV", fmt(val("phE"), 2)], ["phEpsV", fmt(val("phEps"), 3)], ["phU0V", fmt(val("phU0"), 2)], ["phZV", fmt(val("phZ"), 2)], ["phBetaV", fmt(val("phBeta"), 3) + " c"], ["phTrV", fmt(10 ** val("phTr"), 2) + " rₛ"], ["phZ2V", fmt(val("phZ2"), 2)], ["phSV", fmt(val("phSpeed"), 2) + "×"]]) $(id).textContent = v;
  phenStats();
}

// controls
$("phSel").onchange = () => { phClock = 0; dirty = true; };
$("phPause").onclick = () => { phPaused = !phPaused; $("phPause").textContent = phPaused ? "▶ Συνέχεια" : "⏸ Παύση"; };
for (let [id, k] of [["phStellar", "stellar"], ["phSmbh", "smbh"]])
  $(id).onclick = () => {
    tidalType = k;
    $("phStellar").classList.toggle("active", k === "stellar");
    $("phSmbh").classList.toggle("active", k === "smbh");
    dirty = true;
  };

let lastLens = 0, lastPh = 0;
function frame(t) {
  let dtp = Math.min(0.05, (t - lastFrameT) / 1000);
  lastFrameT = t;
  if (playing && t - last > 100) {
    let v = val("a") + 0.025;
    if (v >= 1 || !Number.isFinite(integral(10 ** v, cosm()))) {
      playing = false;
      $("play").textContent = "▶ Αναπαραγωγή";
    } else {
      $("a").value = v;
      dirty = true;
    }
    last = t;
  }
  if (dirty) {
    dirty = false;
    update();
  } else if (tab === "phen" && ["gw", "prec", "micro"].includes(phSel)) {
    if (!phPaused) phClock += dtp * val("phSpeed");
    if (t - lastPh > 33) {
      lastPh = t;
      if (phSel === "gw" && !drag && rotating) yaw += 0.004;
      draw();
      if (t % 6 < 1) phenStats();
    }
  } else if (tab === "phen" && phSel === "gw") {
    draw();
  } else if (tab === "lens") {
    if (t - lastLens > 33) {
      lastLens = t;
      if (!drag && rotating) yaw += 0.004;
      draw();
    }
  } else if (morphing() || (GL.ok && GL.morphing())) {
    draw();
  } else if (ptOn) {
    ptT = Math.min(3, ptT + 0.011);
    if (ptT >= 3) ptOn = false;
    draw();
  } else if (rotating && !drag) {
    yaw += 0.006;
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Render style + curvature color controls
document.querySelectorAll("[data-style]").forEach(
  (b) =>
    (b.onclick = () => {
      renderStyle = b.dataset.style;
      document.querySelectorAll("[data-style]").forEach((x) => x.classList.toggle("active", x === b));
      dirty = true;
    }),
);
$("curv").onclick = () => {
  curvColor = !curvColor;
  $("curv").classList.toggle("active", curvColor);
  $("curvLegend").classList.toggle("hidden", !curvColor);
  dirty = true;
};

// Shareable state in the URL hash + PNG export
const STATE_IDS = ["side", "shape", "shapeP", "h", "m", "l", "a", "mass", "lensMass", "phSel", "phE", "phEps", "phU0", "phZ", "phBeta", "phTr", "phZ2"];
function saveState() {
  let q = new URLSearchParams({ tab, geom });
  for (let id of STATE_IDS) q.set(id, $(id).value);
  history.replaceState(null, "", "#" + q.toString());
}
function loadState() {
  let q = new URLSearchParams(location.hash.slice(1));
  if (!q.has("tab")) return;
  for (let id of STATE_IDS) if (q.has(id)) $(id).value = q.get(id);
  if (["flat", "sphere", "hyper"].includes(q.get("geom"))) {
    geom = q.get("geom");
    document.querySelectorAll("[data-geom]").forEach((x) => x.classList.toggle("active", x.dataset.geom === geom));
  }
  if (["geo", "math", "cosmo", "gravity", "lens", "phen"].includes(q.get("tab"))) switchTab(q.get("tab"));
  dirty = true;
}
document.querySelectorAll("input,select,[data-geom],[data-preset],#reset").forEach((x) => x.addEventListener(x.matches("input,select") ? "input" : "click", () => setTimeout(saveState, 0)));
document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => setTimeout(saveState, 0)));
$("shot").onclick = () => {
  draw();
  let src = $("view"),
    out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  let oc = out.getContext("2d");
  oc.drawImage(src, 0, 0);
  if (GL.ok && GL.canvas.style.visibility !== "hidden") oc.drawImage(GL.canvas, 0, 0, out.width, out.height);
  oc.drawImage($("ov"), 0, 0, out.width, out.height);
  out.toBlob((blob) => {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "manifold-" + tab + ".png";
    a.click();
    URL.revokeObjectURL(a.href);
  });
};
$("share").onclick = () => {
  saveState();
  navigator.clipboard?.writeText(location.href);
  $("share").textContent = "Αντιγράφηκε ✓";
  setTimeout(() => ($("share").textContent = "Κοινοποίηση"), 1500);
};
loadState();
$("ptBtn").onclick = () => {
  if (ptT >= 3) ptT = 0;
  ptShow = ptOn = true;
};

document.querySelectorAll("[data-epoch]").forEach(
  (b) =>
    (b.onclick = () => {
      $("a").value = b.dataset.epoch;
      dirty = true;
      saveState();
    }),
);
$("tessBtn").onclick = () => {
  tessOn = !tessOn;
  $("tessBtn").classList.toggle("active", tessOn);
  dirty = true;
};
$("disk").onclick = () => {
  $("disk").classList.toggle("active");
  dirty = true;
};

// Quiz
const QUIZ = [
  ["Το άθροισμα των γωνιών ενός γεωδαισιακού τριγώνου σε σφαίρα είναι…", ["μεγαλύτερο από 180°", "ακριβώς 180°", "μικρότερο από 180°"], 0],
  ["Ποια επιφάνεια ΔΕΝ είναι προσανατολίσιμη;", ["Τόρος", "Λωρίδα Möbius", "Σφαίρα"], 1],
  ["Πού βρίσκεται η φωτονιακή σφαίρα μιας μαύρης τρύπας Schwarzschild;", ["1.5 rₛ", "1 rₛ", "3 rₛ"], 0],
  ["Η ψευδοσφαίρα έχει σταθερή…", ["θετική καμπυλότητα", "αρνητική καμπυλότητα", "μηδενική καμπυλότητα"], 1],
  ["Παράλληλη μεταφορά διανύσματος σε κλειστό τρίγωνο στη σφαίρα το στρέφει κατά…", ["0°", "180°", "την περίσσεια γωνιών"], 2],
  ["Σε ένα σύμπαν με Ω_m+Ω_Λ>1 η χωρική γεωμετρία είναι…", ["σφαιρική", "υπερβολική", "επίπεδη"], 0],
];
let quizI = 0,
  quizScore = 0;
function quizRender() {
  let box = $("quizBody");
  if (quizI >= QUIZ.length) {
    box.replaceChildren(Object.assign(document.createElement("p"), { textContent: `Σκορ: ${quizScore}/${QUIZ.length} ${quizScore >= 5 ? "🔥 παίζεις μπάλα!" : quizScore >= 3 ? "👌 καλό" : "↻ ξαναδοκίμασε"}` }));
    let again = document.createElement("button");
    again.textContent = "Από την αρχή";
    again.onclick = () => ((quizI = quizScore = 0), quizRender());
    box.append(again);
    return;
  }
  let [q, opts, ok] = QUIZ[quizI],
    h = document.createElement("h3"),
    row = document.createElement("div"),
    fb = document.createElement("p");
  h.textContent = `${quizI + 1}/${QUIZ.length} · ${q}`;
  row.className = "buttons";
  opts.forEach((t, i) => {
    let b = document.createElement("button");
    b.textContent = t;
    b.onclick = () => {
      row.querySelectorAll("button").forEach((x, j) => {
        x.disabled = true;
        if (j === ok) x.classList.add("good");
        else if (j === i) x.classList.add("bad");
      });
      if (i === ok) quizScore++;
      fb.textContent = i === ok ? "Σωστά ✓" : "Λάθος — η σωστή είναι η πράσινη.";
      let nx = document.createElement("button");
      nx.textContent = quizI + 1 < QUIZ.length ? "Επόμενη →" : "Αποτέλεσμα";
      nx.onclick = () => (quizI++, quizRender());
      row.append(nx);
    };
    row.append(b);
  });
  box.replaceChildren(h, row, fb);
}
quizRender();

// Keyboard shortcuts
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  let tabs = ["geo", "math", "cosmo", "gravity", "lens", "phen"];
  if (e.key >= "1" && e.key <= "6") switchTab(tabs[e.key - 1]), saveState();
  else if (e.key === " ") {
    e.preventDefault();
    if (tab === "cosmo") $("play").click();
    else if (tab === "geo" && geom === "sphere") $("ptBtn").click();
  } else if (e.key === "r") $("rotate").click();
  else if (e.key === "+" || e.key === "=") $("plus").click();
  else if (e.key === "-") $("minus").click();
  else if (e.key === "k") $("curv").click();
  else if (e.key === "w") document.querySelector(`[data-style=${renderStyle === "wire" ? "shaded" : "wire"}]`).click();
});
