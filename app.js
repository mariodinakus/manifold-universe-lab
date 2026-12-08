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
  gravity: (u, v, p) => {
    let r = p + v * v;
    return [r * cos(u), r * sin(u), 2 * Math.sqrt(p * (r - p))];
  },
};
const info = {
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
  return den > 1e-9 ? (dot(n, fuu) * dot(n, fvv) - dot(n, fuv) ** 2) / (den * den) * den / den : 0;
}
let quadCache = { key: "", quads: [] };
function quads(name) {
  let p = tab === "gravity" ? val("mass") : val("shapeP"),
    key = name + p,
    NU = 32,
    NV = 72;
  if (quadCache.key === key) return quadCache.quads;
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
  quadCache = { key, quads: out };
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
  for (let q of quads(name)) {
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
  if (!ptShow) return;
  let m = ptModel(ptT);
  arrow(ctx, project, m.p0, m.v0, "rgba(255,255,255,.45)", 2);
  arrow(ctx, project, m.pos, m.vec, "#ffffff", 3);
  ctx.fillStyle = "#e8eefb";
  ctx.font = "12px system-ui";
  let end = ptModel(2.999);
  ctx.fillText("Στροφή διανύσματος μετά τον κύκλο: " + fmt((end.hol * 180) / Math.PI, 1) + "° (= περίσσεια γωνιών)", 18, 62);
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
      s = Math.min(w, h) * 0.205 * zoom;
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
  for (let i = 0; i < 18; i++) {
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
function draw() {
  let [ctx, w, h] = size($("view"));
  ctx.clearRect(0, 0, w, h);
  for (let [x, y, r] of stars) {
    ctx.fillStyle = "rgba(180,205,245," + (0.12 + r * 0.4) + ")";
    ctx.fillRect(x * w, y * h, r > 0.97 ? 2 : 1, r > 0.97 ? 2 : 1);
  }
  let project = projection(w, h);
  if (tab === "geo" && geom === "hyper") {
    $("ptBtn").classList.add("hidden");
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
    $("shapeP").disabled = ["sphere", "saddle"].includes(n);
    $("shapeV").textContent = $("shapeP").disabled ? "σταθερή" : fmt(val("shapeP"));
    $("mathEq").textContent = info[n][0];
    $("mathNote").textContent = info[n][1];
  }
  if (tab === "gravity") $("massV").textContent = fmt(val("mass"));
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
  for (let id of ["geo", "math", "cosmo", "gravity"]) $(id).classList.toggle("hidden", id !== n);
  $("stageTitle").textContent = {
    geo: "SPATIAL GEOMETRY",
    math: "MATHEMATICAL MANIFOLDS",
    cosmo: "COSMIC EXPANSION / COMOVING POINTS",
    gravity: "FLAMM PARABOLOID",
  }[n];
  $("plotPanel").classList.toggle("hidden", n === "math" || n === "gravity");
  $("plotTitle").textContent = n === "cosmo" ? "Ιστορία της διαστολής" : "Εργαστήριο τριγώνων";
  $("plotDesc").textContent =
    n === "cosmo"
      ? "Αριθμητικός υπολογισμός a(t). Ο κλάδος σταματά σε μη επιτρεπτή περιοχή."
      : "Άθροισμα γωνιών ισόπλευρου γεωδαισιακού τριγώνου έναντι μήκους πλευράς.";
  playing = false;
  $("play").textContent = "▶ Αναπαραγωγή";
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
function frame(t) {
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
const STATE_IDS = ["side", "shape", "shapeP", "h", "m", "l", "a", "mass"];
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
  if (["geo", "math", "cosmo", "gravity"].includes(q.get("tab"))) switchTab(q.get("tab"));
  dirty = true;
}
document.querySelectorAll("input,select,[data-geom],[data-preset],#reset").forEach((x) => x.addEventListener(x.matches("input,select") ? "input" : "click", () => setTimeout(saveState, 0)));
document.querySelectorAll("#tabs button").forEach((b) => b.addEventListener("click", () => setTimeout(saveState, 0)));
$("shot").onclick = () => {
  draw();
  $("view").toBlob((blob) => {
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
