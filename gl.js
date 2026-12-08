// MANIFOLD — WebGL2 renderer (no libraries). Exposes window.GL.
// Three programs: shaded/wireframe parametric surfaces (with Gaussian-curvature colouring and morphing),
// a per-pixel Schwarzschild geodesic ray tracer, and a point-sprite cosmic web.
// If WebGL2 is unavailable, GL.ok is false and app.js falls back to Canvas 2D.
window.GL = (function () {
  const cv = document.getElementById("gl");
  let gl = null;
  try {
    gl = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  } catch (e) {}
  if (!gl) return { ok: false };
  try {
    const TAU = Math.PI * 2;
    const prog = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        u[info.name] = gl.getUniformLocation(p, info.name);
      }
      return { p, u };
    };
    const fit = (scale) => {
      const r = cv.getBoundingClientRect(),
        d = Math.min(devicePixelRatio || 1, 2) * scale,
        W = Math.max(1, Math.round(r.width * d)),
        H = Math.max(1, Math.round(r.height * d));
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
      }
      gl.viewport(0, 0, W, H);
      return d;
    };

    // ---- shared view transform: identical maths to projection() in app.js (perspective, camera distance 7)
    const VIEW = `
uniform vec2 uYP; uniform vec2 uRes; uniform float uScale;
vec3 rotv(vec3 p){ float cy=cos(uYP.x), sy=sin(uYP.x), cp=cos(uYP.y), sp=sin(uYP.y);
  float X=p.x*cy-p.y*sy, Y=p.x*sy+p.y*cy; return vec3(X, Y*cp-p.z*sp, Y*sp+p.z*cp); }
vec4 toClip(vec3 v){ float s=uScale/(1.0-v.z/7.0); return vec4(v.x*s*2.0/uRes.x, -v.y*s*2.0/uRes.y, -v.z/8.0, 1.0); }`;

    // ============================ surfaces ============================
    const surf = prog(
      `#version 300 es
precision highp float;
layout(location=0) in vec3 aP0; layout(location=1) in vec3 aN0; layout(location=2) in float aK0;
layout(location=3) in vec3 aP1; layout(location=4) in vec3 aN1; layout(location=5) in float aK1;
uniform float uMix; uniform int uMode; uniform float uT;
${VIEW}
out vec3 vN; out float vK; out vec3 vV;
// ---- gravitational waves from an inspiralling binary (quadrupole spiral, chirp, merger, ringdown)
const float O0=1.6, TC=22., CW=1.25;
float Om(float u){ return u<0.? O0 : O0*pow(max(1.-u/TC,.0008),-.375); }
float Ph(float u){ return u<0.? O0*u : (8./5.)*O0*TC*(1.-pow(max(1.-u/TC,0.),.625)); }
float wells(vec2 x,float t){
  float s=0.;
  if(t<TC){
    float o=Om(t), d=.85*pow(O0/o,.667), ph=Ph(t);
    vec2 a=d*vec2(cos(ph),sin(ph));
    s-=.42/sqrt(dot(x-a,x-a)+.05)+.42/sqrt(dot(x+a,x+a)+.05);
  } else { s-=.84/sqrt(dot(x,x)+.05+.4*exp(-(t-TC)*2.)); }
  return max(s,-1.6);
}
float gwH(vec2 x,float t){
  float r=length(x), th=atan(x.y,x.x), u=t-r/CW, h;
  float fade=smoothstep(0.,1.5,t)*(1.-smoothstep(TC+5.,TC+7.,t));
  if(u<TC){ float o=Om(u); h=pow(o/O0,.667)*cos(2.*(Ph(u)-th)); }
  else { float ud=u-TC, of=Om(TC*.9992); h=pow(of/O0,.667)*exp(-ud*1.1)*cos(2.*(Ph(TC*.9992)+of*1.25*ud-th)); }
  return (.16*h/sqrt(r+.35))*fade*smoothstep(-3.,0.,u+2.);
}
float Hg(vec2 x,float t){ return gwH(x,t)+wells(x,t)*.55; }
void main(){
  vec3 p=mix(aP0,aP1,uMix); vec3 n=mix(aN0,aN1,uMix); vK=mix(aK0,aK1,uMix);
  if(uMode==1){
    vec2 x=aP1.xy; float e=.03;
    float h=Hg(x,uT), hx=Hg(x+vec2(e,0.),uT), hx0=Hg(x-vec2(e,0.),uT), hy=Hg(x+vec2(0.,e),uT), hy0=Hg(x-vec2(0.,e),uT);
    n=normalize(vec3(-(hx-hx0)/(2.*e), -(hy-hy0)/(2.*e), 1.));
    vK=(hx+hx0+hy+hy0-4.*h)/(e*e)*.05;
    p=vec3(x*.62, h*.62);
  }
  vec3 v=rotv(p); vN=rotv(n); vV=v;
  gl_Position=toClip(v);
}`,
      `#version 300 es
precision highp float;
in vec3 vN; in float vK; in vec3 vV;
uniform float uCurv; uniform int uPass; uniform vec4 uLine;
out vec4 o;
void main(){
  if(uPass==1){ o=vec4(uLine.rgb*uLine.a,uLine.a); return; }
  vec3 N=normalize(vN); vec3 V=vec3(0.,0.,1.);
  if(dot(N,V)<0.) N=-N;
  vec3 L=normalize(vec3(-.45,.55,.75)), L2=normalize(vec3(.7,-.35,.35));
  float d=max(dot(N,L),0.), d2=max(dot(N,L2),0.);
  vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),110.);
  float fr=pow(1.-max(dot(N,V),0.),3.);
  vec3 base=mix(vec3(.30,.46,.90), vec3(.62,.55,.98), .5+.5*N.y);
  if(uCurv>.5){
    float t=tanh(vK*1.6);
    vec3 grey=vec3(.62,.66,.75);
    base = t>0. ? mix(grey, vec3(1.,.50,.62), t) : mix(grey, vec3(.40,.58,1.), -t);
  }
  vec3 col=base*(.20+.80*d+.22*d2) + vec3(.85,.92,1.)*sp*.32 + vec3(.40,.52,1.)*fr*.38;
  col=pow(col,vec3(.92));
  o=vec4(col,1.);
}`,
    );
    const NU = 120,
      NV = 240,
      nvert = (NU + 1) * (NV + 1);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const mkBuf = (loc, size) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, nvert * size * 4, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };
    const B = { P0: mkBuf(0, 3), N0: mkBuf(1, 3), K0: mkBuf(2, 1), P1: mkBuf(3, 3), N1: mkBuf(4, 3), K1: mkBuf(5, 1) };
    const tri = [],
      lin = [];
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = i * (NV + 1) + j,
          b = a + NV + 1;
        tri.push(a, b, b + 1, a, b + 1, a + 1);
      }
    for (let i = 0; i <= NU; i += 5) for (let j = 0; j < NV; j++) lin.push(i * (NV + 1) + j, i * (NV + 1) + j + 1);
    for (let j = 0; j <= NV; j += 10) for (let i = 0; i < NU; i++) lin.push(i * (NV + 1) + j, (i + 1) * (NV + 1) + j);
    const triBuf = gl.createBuffer(),
      linBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(tri), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, linBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(lin), gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // normal + Gaussian curvature K=(LN−M²)/(EG−F²) by central differences
    function frame(fn, u, v, p) {
      const e = 1e-3,
        P = (x, y) => fn(x, y, p),
        c = P(u, v),
        a1 = P(u + e, v),
        a0 = P(u - e, v),
        b1 = P(u, v + e),
        b0 = P(u, v - e),
        fu = [0, 1, 2].map((i) => (a1[i] - a0[i]) / (2 * e)),
        fv = [0, 1, 2].map((i) => (b1[i] - b0[i]) / (2 * e)),
        fuu = [0, 1, 2].map((i) => (a1[i] - 2 * c[i] + a0[i]) / (e * e)),
        fvv = [0, 1, 2].map((i) => (b1[i] - 2 * c[i] + b0[i]) / (e * e)),
        d1 = P(u + e, v + e),
        d2 = P(u + e, v - e),
        d3 = P(u - e, v + e),
        d4 = P(u - e, v - e),
        fuv = [0, 1, 2].map((i) => (d1[i] - d2[i] - d3[i] + d4[i]) / (4 * e * e)),
        cr = cross(fu, fv),
        len = Math.hypot(...cr);
      if (len < 1e-7) return null;
      const n = cr.map((x) => x / len),
        E = dot(fu, fu),
        F = dot(fu, fv),
        G = dot(fv, fv),
        den = E * G - F * F,
        K = den > 1e-9 ? (dot(n, fuu) * dot(n, fvv) - dot(n, fuv) ** 2) / den : 0;
      return { c, n, K };
    }
    function build(fn, dom, p) {
      const [a, b, c, d] = dom,
        P = new Float32Array(nvert * 3),
        N = new Float32Array(nvert * 3),
        K = new Float32Array(nvert);
      for (let i = 0; i <= NU; i++)
        for (let j = 0; j <= NV; j++) {
          const u = a + ((b - a) * i) / NU,
            v = c + ((d - c) * j) / NV,
            k = i * (NV + 1) + j;
          let f = frame(fn, u, v, p);
          if (!f) {
            // degenerate point (pole): take the frame from a nudged parameter
            const g = frame(fn, u + (i < NU / 2 ? 1 : -1) * 0.004 * (b - a), v + (j < NV / 2 ? 1 : -1) * 0.004 * (d - c), p);
            f = { c: fn(u, v, p), n: g ? g.n : [0, 0, 1], K: g ? g.K : 0 };
          }
          P.set(f.c, k * 3);
          N.set(f.n, k * 3);
          K[k] = Number.isFinite(f.K) ? Math.max(-50, Math.min(50, f.K)) : 0;
        }
      return { P, N, K };
    }
    let cur = null,
      curKey = "",
      curName = "",
      mixStart = 0,
      mixing = false;
    const up = (buf, data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    };

    function surface(o) {
      const key = o.name + "|" + o.p;
      if (key !== curKey) {
        const prev = cur,
          morph = prev && curName !== o.name;
        cur = build(o.fn, o.dom, o.p);
        if (morph) {
          up(B.P0, prev.P);
          up(B.N0, prev.N);
          up(B.K0, prev.K);
          mixStart = performance.now();
          mixing = true;
        } else if (!mixing) {
          up(B.P0, cur.P);
          up(B.N0, cur.N);
          up(B.K0, cur.K);
        }
        up(B.P1, cur.P);
        up(B.N1, cur.N);
        up(B.K1, cur.K);
        curKey = key;
        curName = o.name;
      }
      let mix = 1;
      if (mixing) {
        const t = Math.min(1, (performance.now() - mixStart) / 650);
        mix = t * t * (3 - 2 * t);
        if (t >= 1) mixing = false;
      }
      const d = fit(1);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(surf.p);
      gl.bindVertexArray(vao);
      const u = surf.u;
      gl.uniform1f(u.uMix, mix);
      gl.uniform1i(u.uMode, o.mode | 0);
      gl.uniform1f(u.uT, o.t || 0);
      gl.uniform2f(u.uYP, o.yaw, o.pitch);
      gl.uniform2f(u.uRes, o.w, o.h);
      gl.uniform1f(u.uScale, Math.min(o.w, o.h) * 0.205 * o.zoom);
      gl.uniform1f(u.uCurv, o.curv ? 1 : 0);
      const wire = o.style === "wire" || (o.name === "flat" && !o.mode);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (!wire) {
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.disable(gl.BLEND);
        gl.uniform1i(u.uPass, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triBuf);
        gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_INT, 0);
      } else {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.uniform1i(u.uPass, 1);
        gl.uniform4f(u.uLine, 0.49, 0.63, 1.0, 0.5);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, linBuf);
        gl.drawElements(gl.LINES, lin.length, gl.UNSIGNED_INT, 0);
      }
      gl.bindVertexArray(null);
      return d;
    }

    // ============================ black hole (geodesic ray tracing) ============================
    const lensP = prog(
      `#version 300 es
in vec2 aPos; void main(){ gl_Position=vec4(aPos,0.,1.); }`,
      `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes; uniform float uEl, uSky, uR0, uTime, uDisk;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 sky(vec3 d){
  float c=cos(uSky), s=sin(uSky); d=vec3(c*d.x-s*d.y, s*d.x+c*d.y, d.z);
  float band=exp(-pow(dot(d,normalize(vec3(.35,.15,1.)))*3.0,2.));
  float neb=.5+.5*sin(d.x*6.+3.*sin(d.y*5.+d.z*3.))*sin(d.z*7.+d.x*2.);
  vec3 col=vec3(.006,.010,.026)+band*(.35+.65*neb)*vec3(.10,.085,.24)+pow(band,3.)*vec3(.08,.05,.07);
  for(int k=0;k<3;k++){
    float sc=34.+46.*float(k); vec3 q=d*sc, id=floor(q), f=fract(q)-.5;
    float r=h31(id+float(k)*17.31);
    if(r>.955){
      vec3 jit=vec3(h31(id+1.7),h31(id+4.3),h31(id+9.1))-.5;
      float dd=length(f-jit*.55);
      float b=smoothstep(.20-.04*float(k),0.,dd)*((r-.955)/.045);
      col+=b*mix(vec3(.65,.78,1.),vec3(1.,.72,.78),h31(id+3.))*(1.4+2.2*h31(id+8.));
    }
  }
  return col;
}
vec3 ramp(float t){
  t=clamp(t,0.,1.);
  vec3 c0=vec3(.22,.04,.30), c1=vec3(.95,.32,.55), c2=vec3(.70,.74,1.), c3=vec3(1.);
  return t<.4? mix(c0,c1,t/.4) : t<.75? mix(c1,c2,(t-.4)/.35) : mix(c2,c3,(t-.75)/.25);
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  const float tanH=.34;
  vec3 z=vec3(0.,0.,1.);
  vec3 c=uR0*vec3(cos(uEl),0.,sin(uEl));
  vec3 fw=-normalize(c), rt=normalize(cross(fw,z)), up=cross(rt,fw);
  vec3 d=normalize(fw+(uv.x*2.*tanH)*rt+(uv.y*2.*tanH)*up);
  vec3 e1=normalize(c);
  vec3 t=d-dot(d,e1)*e1; float st=length(t);
  vec3 e2= st>1e-6 ? t/st : normalize(cross(e1,z));
  float u=1./uR0, du=-u*dot(d,e1)/max(st,1e-5);
  float phi=0., dphi=.05;
  float hPrev=e1.z, uPrev=u, phPrev=0.;
  vec3 acc=vec3(0.); float trans=1.; bool cap=false, esc=false;
  for(int i=0;i<300;i++){
    float a=-u+1.5*u*u;
    du+=a*dphi; u+=du*dphi; phi+=dphi;
    if(u>=1.){ cap=true; break; }
    if(u<.016 && du<0.){ esc=true; break; }
    float h=cos(phi)*e1.z+sin(phi)*e2.z;
    if(uDisk>.5 && h*hPrev<0.){
      float f=hPrev/(hPrev-h);
      float rh=1./mix(uPrev,u,f), ph=mix(phPrev,phi,f);
      if(rh>3. && rh<9.5){
        vec3 er=cos(ph)*e1+sin(ph)*e2, et=-sin(ph)*e1+cos(ph)*e2;
        float drdphi=-du/(u*u);
        vec3 T=normalize(rh*et+drdphi*er);
        vec3 P=rh*er;
        vec3 vel=normalize(cross(z,P))*sqrt(.5/(rh-1.));
        float v2=dot(vel,vel);
        float g=sqrt(1.-v2)/(1.+dot(vel,T))*sqrt(max(1.-1./rh,.01));
        float ang=atan(P.y,P.x)-uTime*pow(rh,-1.5)*5.;
        float pat=.80+.20*sin(7.*log(rh)+2.*ang)*sin(3.*ang+rh);
        float prof=pow(rh/3.,-1.1)*smoothstep(3.,3.35,rh)*(1.-smoothstep(7.5,9.5,rh));
        float Tn=pow(rh/3.,-.75)*g;
        vec3 em=ramp(Tn*.8)*pow(g,3.)*prof*pat*2.4;
        float al=.88;
        acc+=trans*em*al; trans*=(1.-al);
      }
    }
    hPrev=h; uPrev=u; phPrev=phi;
  }
  vec3 col=acc;
  if(esc){
    vec3 dir=cos(phi)*e1+sin(phi)*e2;
    col+=trans*sky(dir);
  }
  col=1.-exp(-col*1.25);
  col=pow(col,vec3(.88));
  o=vec4(col,1.);
}`,
    );
    const quad = gl.createVertexArray();
    gl.bindVertexArray(quad);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    function lens(o) {
      fit(o.scale || 0.6);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(lensP.p);
      const u = lensP.u;
      gl.uniform2f(u.uRes, cv.width, cv.height);
      gl.uniform1f(u.uEl, Math.max(-1.25, Math.min(1.25, o.pitch * 0.8)));
      gl.uniform1f(u.uSky, o.yaw);
      gl.uniform1f(u.uR0, Math.max(5, 21 / (o.mass * o.zoom)));
      gl.uniform1f(u.uTime, performance.now() * 0.001);
      gl.uniform1f(u.uDisk, o.disk ? 1 : 0);
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }

    // ============================ cosmic web (points) ============================
    const ptsP = prog(
      `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in float aC;
uniform float uF; uniform float uDpr;
${VIEW}
out vec3 vC; out float vA;
void main(){
  vec3 v=rotv(aP*1.7*uF);
  gl_Position=toClip(v);
  float persp=1.0/(1.0-v.z/7.0);
  gl_PointSize=(2.4+aC*4.2)*uDpr*persp*clamp(.55+.45*uF,.6,1.5);
  vC = aC>.82 ? vec3(.80,.72,1.) : mix(vec3(.45,.72,1.),vec3(.85,.92,1.),aC);
  vA = clamp(.55+.25*v.z,.25,1.);
}`,
      `#version 300 es
precision highp float;
in vec3 vC; in float vA; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float a=exp(-d*d*3.2)*vA*1.15; o=vec4(vC*a,a); }`,
    );
    const NP = 9000,
      pd = new Float32Array(NP * 4);
    {
      let s = 987654;
      const rnd = () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296),
        gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
      const centers = Array.from({ length: 70 }, () => [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]);
      for (let i = 0; i < NP; i++) {
        let p;
        const r = rnd();
        if (r < 0.2) p = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1];
        else if (r < 0.55) {
          const c = centers[(rnd() * 70) | 0],
            k = 0.07 + 0.06 * rnd();
          p = [c[0] + gauss() * k, c[1] + gauss() * k, c[2] + gauss() * k];
        } else {
          // filaments between nearby centres
          const a = centers[(rnd() * 70) | 0];
          let best = null,
            bd = 9;
          for (let t = 0; t < 4; t++) {
            const b = centers[(rnd() * 70) | 0],
              dd = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            if (dd > 0.05 && dd < bd) (bd = dd), (best = b);
          }
          const t = rnd(),
            b = best || a;
          p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t + gauss() * 0.018);
        }
        pd.set([p[0], p[1], p[2], rnd()], i * 4);
      }
    }
    const pvao = gl.createVertexArray();
    gl.bindVertexArray(pvao);
    const pb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pb);
    gl.bufferData(gl.ARRAY_BUFFER, pd, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    gl.bindVertexArray(null);
    function points(o) {
      const d = fit(1);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!o.f) return;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.useProgram(ptsP.p);
      const u = ptsP.u;
      gl.uniform2f(u.uYP, o.yaw, o.pitch);
      gl.uniform2f(u.uRes, o.w, o.h);
      gl.uniform1f(u.uScale, Math.min(o.w, o.h) * 0.205 * o.zoom);
      gl.uniform1f(u.uF, o.f);
      gl.uniform1f(u.uDpr, d);
      gl.bindVertexArray(pvao);
      gl.drawArrays(gl.POINTS, 0, NP);
      gl.bindVertexArray(null);
    }

    return {
      ok: true,
      canvas: cv,
      surface,
      lens,
      points,
      clear() {
        fit(1);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },
      morphing: () => mixing,
    };
  } catch (err) {
    console.warn("WebGL2 init failed, using Canvas 2D:", err);
    return { ok: false };
  }
})();
