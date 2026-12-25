/* Trazador de caminos en WebGL2 para los ambientes del showroom. La pared del cuadro es z = 0, el suelo y = 0 y la cámara mira hacia -z.
   La ventana de la imagen se define en metros sobre la pared, así que la escala del cuadro es exacta. */
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D P, M, G, L; uniform int NG, NL, vez; uniform vec2 res; uniform vec3 cam, solD, solC, cielo; uniform vec4 vent; uniform float solR; out vec4 sal;
const float PI = 3.14159265, E = 3e-4; uint s0;
float az() { s0 = s0 * 747796405u + 2891336453u; uint w = ((s0 >> ((s0 >> 28u) + 4u)) ^ s0) * 277803737u; w = (w >> 22u) ^ w; return float(w >> 8u) / 16777216.; }
vec3 gira(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float h1(vec3 p) { uvec3 q = uvec3(ivec3(floor(p + .5))) * 1664525u + 1013904223u; q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y; q ^= q >> 16u; q.x += q.y * q.z; return float(q.x >> 8u) / 16777216.; }
float ruido(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = .5, r = 0.; for (int i = 0; i < 4; i++) { r += a * ruido(p); p = p * 2.03 + 7.1; a *= .5; } return r; }

float caja(vec3 ro, vec3 rd, vec3 sz, float rad) {
  vec3 m = 1. / rd, n = m * ro, k = abs(m) * (sz + rad), t1 = -n - k, t2 = -n + k; float tN = max(max(t1.x, t1.y), t1.z), tF = min(min(t2.x, t2.y), t2.z); if (tN > tF || tF < 0.) return -1.;
  vec3 pos = ro + tN * rd, s = sign(pos); ro *= s; rd *= s; pos *= s; pos -= sz; pos = max(pos.xyz, pos.yzx); if (min(min(pos.x, pos.y), pos.z) < 0.) return tN;
  vec3 oc = ro - sz, dd = rd * rd, oo = oc * oc, od = oc * rd; float r2 = rad * rad, t = 1e20;
  { float b = od.x + od.y + od.z, c = oo.x + oo.y + oo.z - r2, h = b * b - c; if (h > 0.) t = -b - sqrt(h); }
  { float a = dd.y + dd.z, b = od.y + od.z, c = oo.y + oo.z - r2, h = b * b - a * c; if (h > 0.) { h = (-b - sqrt(h)) / a; if (h > 0. && h < t && abs(ro.x + rd.x * h) < sz.x) t = h; } }
  { float a = dd.z + dd.x, b = od.z + od.x, c = oo.z + oo.x - r2, h = b * b - a * c; if (h > 0.) { h = (-b - sqrt(h)) / a; if (h > 0. && h < t && abs(ro.y + rd.y * h) < sz.y) t = h; } }
  { float a = dd.x + dd.y, b = od.x + od.y, c = oo.x + oo.y - r2, h = b * b - a * c; if (h > 0.) { h = (-b - sqrt(h)) / a; if (h > 0. && h < t && abs(ro.z + rd.z * h) < sz.z) t = h; } }
  return t > 1e19 ? -1. : t;
}
float elipse(vec3 o, vec3 d, vec3 r) { o /= r; d /= r; float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1., h = b * b - a * c; if (h < 0.) return -1.; h = sqrt(h); float t = (-b - h) / a; return t > E ? t : (-b + h) / a; }
float cono(vec3 o, vec3 d, float ra, float rb, float h, bool tapas) {
  float k = (rb - ra) / (2. * h), r0 = .5 * (ra + rb), R = r0 + k * o.y, a = dot(d.xz, d.xz) - k * k * d.y * d.y, b = dot(o.xz, d.xz) - k * d.y * R, c = dot(o.xz, o.xz) - R * R, q = b * b - a * c, t = 1e9;
  if (q > 0. && abs(a) > 1e-9) { q = sqrt(q); for (int i = 0; i < 2; i++) { float u = (-b + (i == 0 ? -q : q)) / a, y = o.y + u * d.y; if (u > E && u < t && abs(y) <= h && r0 + k * y > 0.) t = u; } }
  if (tapas && abs(d.y) > 1e-6) for (int i = 0; i < 2; i++) { float s = i == 0 ? 1. : -1., u = (s * h - o.y) / d.y, r = i == 0 ? rb : ra; vec2 p = o.xz + u * d.xz; if (u > E && u < t && dot(p, p) < r * r) t = u; }
  return t < 1e8 ? t : -1.;
}
float hoja(vec3 o, vec3 d, vec3 z, float corte) {
  vec3 oc = o + vec3(0, z.z, 0); float b = dot(oc, d), c = dot(oc, oc) - z.z * z.z, h = b * b - c; if (h < 0.) return -1.; h = sqrt(h);
  for (int i = 0; i < 2; i++) { float t = -b + (i == 0 ? -h : h); if (t < E) continue; vec3 p = o + t * d; float s = p.z / z.y; if (p.y < -z.z || s <= 0. || s >= 1.) continue; float w = z.x * pow(sin(PI * pow(s, .72)), .8), x = abs(p.x); if (x > w) continue; if (corte > 0. && x > .42 * w && fract(s * 6. - x / z.x * .9) < corte) continue; return t; }
  return -1.;
}
float bulto(vec3 p, vec3 z, float e, float q) { vec2 u = 1. - pow(clamp(abs(p.xz) / z.xz, 1e-3, 1.), vec2(e)); return abs(p.y) - z.y * pow(max(u.x * u.y, 0.), q); }
float cojin(vec3 o, vec3 d, vec3 z, float e, float q) {
  vec3 m = 1. / d, n = m * o, k = abs(m) * (z + vec3(0, z.y * .04, 0)), t1 = -n - k, t2 = -n + k; float a = max(max(max(t1.x, t1.y), t1.z), E), b = min(min(t2.x, t2.y), t2.z); if (a >= b) return -1.; float dt = (b - a) / 30., f0 = bulto(o + a * d, z, e, q), t = a;
  for (int i = 0; i < 30; i++) { t += dt; float f = bulto(o + t * d, z, e, q); if (f < 0. && f0 > 0.) { float lo = t - dt, hi = t; for (int j = 0; j < 9; j++) { float c = .5 * (lo + hi); if (bulto(o + c * d, z, e, q) < 0.) hi = c; else lo = c; } return lo; } f0 = f; } return -1.;
}
vec4 pr(int i, int c) { return texelFetch(P, ivec2(c, i), 0); }
float uno(int i, vec3 ro, vec3 rd) {
  vec4 a = pr(i, 0), b = pr(i, 1), q = pr(i, 2), z = pr(i, 3); vec4 iq = vec4(-q.xyz, q.w); vec3 o = gira(iq, ro - b.xyz), d = gira(iq, rd); int k = int(a.x);
  if (k == 0) return caja(o, d, z.xyz, a.z); if (k == 1) return elipse(o, d, z.xyz); if (k == 2) return cono(o, d, z.x, z.y, z.z, true); if (k == 3) return cono(o, d, z.x, z.y, z.z, false); if (k == 4) return hoja(o, d, z.xyz, a.z); return cojin(o, d, z.xyz, a.z, a.w);
}
bool toca(vec3 ro, vec3 im, vec3 a, vec3 b, float tm) { vec3 u = (a - ro) * im, v = (b - ro) * im, l = min(u, v), h = max(u, v); return max(max(l.x, l.y), max(l.z, 0.)) < min(min(h.x, h.y), min(h.z, tm)); }
float traza(vec3 ro, vec3 rd, float tm, bool sombra, out int id) {
  id = -1; vec3 im = 1. / rd; for (int g = 0; g < NG; g++) { vec4 a = texelFetch(G, ivec2(0, g), 0), b = texelFetch(G, ivec2(1, g), 0); if (!toca(ro, im, a.xyz, b.xyz, tm)) continue; int i0 = int(a.w), i1 = i0 + int(b.w); for (int i = i0; i < i1; i++) { float t = uno(i, ro, rd); if (t > E && t < tm) { tm = t; id = i; if (sombra) return tm; } } } return tm;
}
vec3 normal(int i, vec3 p) {
  vec4 a = pr(i, 0), z = pr(i, 3); int k = int(a.x); if (k == 0) return sign(p) * normalize(max(abs(p) - z.xyz, 1e-7)); if (k == 1) return normalize(p / (z.xyz * z.xyz));
  if (k == 2 && abs(abs(p.y) - z.z) < 2e-4) return vec3(0, sign(p.y), 0); if (k < 4) { float c = (z.y - z.x) / (2. * z.z); return normalize(vec3(p.x, -c * length(p.xz), p.z)); } if (k == 4) return normalize(p + vec3(0, z.z, 0));
  vec2 h = vec2(2e-3, 0); return normalize(vec3(bulto(p + h.xyy, z.xyz, a.z, a.w) - bulto(p - h.xyy, z.xyz, a.z, a.w), bulto(p + h.yxy, z.xyz, a.z, a.w) - bulto(p - h.yxy, z.xyz, a.z, a.w), bulto(p + h.yyx, z.xyz, a.z, a.w) - bulto(p - h.yyx, z.xyz, a.z, a.w)));
}
vec3 veta(vec3 q, vec3 a, vec3 b, float s) { q.yz += .03 * ruido(q * vec3(1.5, 6, 6) + s); float g = fbm(vec3(q.x * 1.6 + s, q.y * 34., q.z * 34.)), f = ruido(vec3(q.x * 9. + s, q.y * 240., q.z * 240.)); return mix(a, b, smoothstep(.25, .75, g)) * (.9 + .16 * f); }
// textura: devuelve el color y, en h, un relieve
vec3 pinta(int t, vec3 A, vec3 B, float e, vec3 p, vec3 w, vec3 n, inout float rug, out float h) {
  h = 0.; if (t == 0) return A;
  if (t == 1) return veta(p, A, B, e);
  if (t == 2) { float an = .145, la = 1.9, f = floor(w.z / an), c = floor((w.x + h1(vec3(f, 3, 1)) * la) / la); vec2 u = vec2(fract((w.x + h1(vec3(f, 3, 1)) * la) / la) * la, fract(w.z / an) * an); float j = min(min(u.x, la - u.x), min(u.y, an - u.y)), r = h1(vec3(f, c, 9)); rug += .1 * ruido(w * 30.); return veta(vec3(w.x, u.y, r * 9.), A, B, r * 40.) * (.82 + .3 * r) * mix(.35, 1., smoothstep(.0006, .0022, j)); }
  if (t == 3) { vec3 q = p * e; vec3 c = abs(n); vec2 u = c.y > c.x && c.y > c.z ? q.xz : c.x > c.z ? q.zy : q.xy; float a = sin(u.x) * .5 + .5, b = sin(u.y) * .5 + .5; h = (mod(floor(u.x / PI) + floor(u.y / PI), 2.) < 1. ? a : b) * .0016; return mix(A, B, .5 * ruido(p * e * .9) + .5 * ruido(vec3(u * .35, 1.))) ; }
  if (t == 4) { vec3 q = w * e; q += 1.4 * vec3(fbm(q), fbm(q + 9.), fbm(q + 17.)); float v = abs(fbm(q * 1.3) - .47), v2 = abs(fbm(q * 2.9 + 5.) - .47); return mix(A, B, clamp(.85 * smoothstep(.035, 0., v) + .35 * smoothstep(.02, 0., v2) + .16 * fbm(q * .7), 0., 1.)); }
  if (t == 5) { vec3 c = A; vec2 g = w.xz * e; vec2 i = floor(g), f = fract(g); float d1 = 9., id = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), r = vec2(h1(vec3(i + o, 1)), h1(vec3(i + o, 2))); float d = length((o + r - f) * vec2(1., .8 + .5 * r.y)); if (d < d1) { d1 = d; id = h1(vec3(i + o, 5)); } } float k = smoothstep(.36, .3, d1 + .18 * id); vec3 pz = id < .3 ? B : id < .55 ? A * .55 : id < .8 ? vec3(.62, .42, .3) : vec3(.8, .78, .74); vec2 j = abs(fract(w.xz / 1.2) - .5) * 1.2; return mix(c * (.94 + .1 * ruido(w * 40.)), pz, k * .75) * mix(1., .55, smoothstep(.5982, .5992, max(j.x, j.y))); }
  if (t == 6) { h = .0022 * fbm(w * 7.) + .00012 * ruido(w * 90.); return A * (.955 + .09 * fbm(w * 1.7)); }
  if (t == 7) { vec2 u = w.xz * e; float l = min(abs(fract(u.x + u.y) - .5), abs(fract(u.x - u.y) - .5)), nn = ruido(w * 210.); h = .004 * nn; return mix(A, B, smoothstep(.055, .035, l + .03 * (ruido(w * 25.) - .5))) * (.82 + .26 * nn); }
  if (t == 8) { vec2 u = vec2(w.x / 1.5 + .5, w.y / 1.02 + .55); vec2 j = abs(fract(u) - .5) * vec2(1.5, 1.02); float k = max(smoothstep(.747, .7485, j.x), smoothstep(.507, .5085, j.y)); vec2 i = floor(u); h = -.004 * k; vec3 q = w * vec3(.7, 5., 1.) + i.x * 7. + i.y * 3.; return A * (.9 + .2 * fbm(q * 1.3)) * (.96 + .08 * h1(vec3(i, 4))) * (1. - .45 * k); }
  if (t == 9) { float v = smoothstep(.02, .0, abs(p.x)) * .5 + .3 * smoothstep(.3, .0, abs(fract(p.z * 26. - abs(p.x) * 14.) - .5)); return mix(A, B, .5 * v + .3 * fbm(w * 14.)); }
  h = .0012 * fbm(w * 60.); return mix(A, B, fbm(w * e));
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); s0 = uint(px.x) * 1973u + uint(px.y) * 9277u + uint(vez) * 26699u + 1u; for (int i = 0; i < 3; i++) az();
  vec2 u = (gl_FragCoord.xy + vec2(az() + az(), az() + az()) - 1.) / res; vec3 ob = vec3(vent.x + (u.x - .5) * vent.z, vent.y + (u.y - .5) * vent.w, 0.), ro = cam, rd = normalize(ob - cam), T = vec3(1), R = vec3(0); bool ver = true;
  for (int b = 0; b < 7; b++) {
    int id, nada; float t = traza(ro, rd, 60., false, id);
    if (ver) for (int l = 0; l < NL; l++) { vec4 c = texelFetch(L, ivec2(0, l), 0); if (c.w < .5) continue; vec3 U = texelFetch(L, ivec2(1, l), 0).xyz, V = texelFetch(L, ivec2(2, l), 0).xyz, N = normalize(cross(U, V)); float dn = dot(rd, N); if (dn > -1e-5) continue; float s = dot(c.xyz - ro, N) / dn; if (s < E || s > t) continue; vec3 q = ro + s * rd - c.xyz; if (abs(dot(q, U)) < dot(U, U) && abs(dot(q, V)) < dot(V, V)) { R += T * texelFetch(L, ivec2(3, l), 0).xyz; id = -2; break; } }
    if (id == -2) break; if (id < 0) { R += T * cielo * (.75 + .5 * max(rd.y, 0.)); break; }
    vec4 a = pr(id, 0), q = pr(id, 2); vec3 w = ro + t * rd, p = gira(vec4(-q.xyz, q.w), w - pr(id, 1).xyz), nl = normal(id, p), n = gira(q, nl); { vec4 z = pr(id, 3); int k = int(a.x); if (((k == 2 || k == 3) && z.z > z.x) || (k == 0 && z.y > z.x && z.y > z.z)) p = p.yxz; else if (k == 0 && z.z > z.x) p = p.zyx; } int mi = int(a.y); vec4 m0 = texelFetch(M, ivec2(0, mi), 0), m1 = texelFetch(M, ivec2(1, mi), 0), m2 = texelFetch(M, ivec2(2, mi), 0), m3 = texelFetch(M, ivec2(3, mi), 0);
    if (dot(n, rd) > 0.) n = -n; float rug = m0.w, hh, hx, hy; int tx = int(m1.w); vec3 col = pinta(tx, m0.xyz, m1.xyz, m3.x, p, w, nl, rug, hh);
    if (hh != 0. && b < 2) { vec3 t1 = normalize(abs(n.y) < .9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), t2 = cross(n, t1); float r2 = rug, d = .0012; vec4 iq = vec4(-q.xyz, q.w); pinta(tx, m0.xyz, m1.xyz, m3.x, p + gira(iq, t1) * d, w + t1 * d, nl, r2, hx); pinta(tx, m0.xyz, m1.xyz, m3.x, p + gira(iq, t2) * d, w + t2 * d, nl, r2, hy); n = normalize(n - m3.z * (t1 * (hx - hh) + t2 * (hy - hh)) / d); if (dot(n, rd) > -.02) n = normalize(n - rd * (dot(n, rd) + .02)); }
    R += T * m2.xyz; float F = m2.w + (1. - m2.w) * pow(1. - clamp(-dot(n, rd), 0., 1.), 5.) * (1. - rug) * (1. - rug);
    if (az() < F) { float z = 2. * az() - 1., f = 2. * PI * az(), s = sqrt(1. - z * z); rd = normalize(reflect(rd, n) + rug * rug * vec3(s * cos(f), s * sin(f), z)); if (dot(rd, n) < 0.) rd = reflect(rd, n); if (m3.w > .5) T *= col; ro = w + n * 8e-4; ver = true; continue; }
    if (m3.w > .5) break; if (az() < m3.y) n = -n; T *= col; ro = w + n * 8e-4;
    if (NL > 0) { int l = min(int(az() * float(NL)), NL - 1); vec3 c = texelFetch(L, ivec2(0, l), 0).xyz, U = texelFetch(L, ivec2(1, l), 0).xyz, V = texelFetch(L, ivec2(2, l), 0).xyz, N = cross(U, V); float ar = 4. * length(N); N = normalize(N); vec3 d = c + (2. * az() - 1.) * U + (2. * az() - 1.) * V - ro; float d2 = dot(d, d), D = sqrt(d2); d /= D; float ci = dot(n, d), cl = -dot(N, d); if (ci > 0. && cl > 0.) { traza(ro, d, D - 1e-3, true, nada); if (nada < 0) R += T * min(texelFetch(L, ivec2(3, l), 0).xyz * ci * cl * ar * float(NL) / (PI * max(d2, 1e-3)), vec3(30.)); } }
    if (solR > 0.) { float z = 2. * az() - 1., f = 2. * PI * az(), s = sqrt(1. - z * z); vec3 d = normalize(solD + solR * vec3(s * cos(f), s * sin(f), z)); float ci = dot(n, d); if (ci > 0.) { traza(ro, d, 60., true, nada); if (nada < 0) R += T * solC * ci; } }
    { float z = 2. * az() - 1., f = 2. * PI * az(), s = sqrt(1. - z * z); rd = normalize(n + .999 * vec3(s * cos(f), s * sin(f), z)); ver = false; }
    if (b > 2) { float k = max(T.x, max(T.y, T.z)); if (az() > k) break; T /= k; }
  }
  if (any(isnan(R)) || any(isinf(R))) R = vec3(0); float mx = max(R.x, max(R.y, R.z)); if (mx > 9.) R *= 9. / mx; sal = vec4(R, 1);
}`;
const FT = `#version 300 es
precision highp float; uniform sampler2D A; uniform float ex; uniform vec2 res; uniform vec3 blanco; out vec4 sal;
void main() { vec4 a = texelFetch(A, ivec2(gl_FragCoord.xy), 0); vec3 c = a.rgb / max(a.a, 1.) * ex * blanco; vec2 v = gl_FragCoord.xy / res - .5; c *= 1. - .32 * dot(v, v);
  c = (c * (2.51 * c * .72 + .03)) / (c * (2.43 * c * .72 + .59) + .14); c = clamp(c, 0., 1.); float g = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(g), c, 1.04); c = mix(12.92 * c, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); sal = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1); }`;

const Trazador = {
  iniciar(cv) {
    const gl = this.gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }); this.cv = cv; if (!gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend')) throw Error('sin coma flotante');
    const vs = '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0, 1); }', pro = fs => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
    this.p = pro(FS); this.pt = pro(FT); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  },
  tex(n, w, filas) { const gl = this.gl, d = new Float32Array(w * 4 * Math.max(1, filas.length)); filas.forEach((f, i) => d.set(f.flat(), i * w * 4)); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, Math.max(1, filas.length), 0, gl.RGBA, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; },
  async pintar(e, W, H, spp, avisa) {
    const gl = this.gl; this.cv.width = W; this.cv.height = H; const u = (p, n) => gl.getUniformLocation(p, n); gl.useProgram(this.p); this.tex(0, 4, e.prims); this.tex(1, 4, e.mats); this.tex(2, 2, e.grupos); this.tex(3, 4, e.luces); ['P', 'M', 'G', 'L'].forEach((n, i) => gl.uniform1i(u(this.p, n), i));
    const ac = this.tex(4, 1, [[0, 0, 0, 0]]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ac, 0); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1i(u(this.p, 'NG'), e.grupos.length); gl.uniform1i(u(this.p, 'NL'), e.luces.length); gl.uniform2f(u(this.p, 'res'), W, H); gl.uniform3fv(u(this.p, 'cam'), e.cam); gl.uniform4f(u(this.p, 'vent'), e.vent[0], e.vent[1], e.vent[2], e.vent[2] * H / W); gl.uniform3fv(u(this.p, 'cielo'), e.cielo); const sd = e.sol?.d || [0, 1, 0], n = Math.hypot(...sd); gl.uniform3fv(u(this.p, 'solD'), sd.map(x => x / n)); gl.uniform3fv(u(this.p, 'solC'), e.sol?.c || [0, 0, 0]); gl.uniform1f(u(this.p, 'solR'), e.sol ? e.sol.r || .02 : 0);
    // Por franjas pequeñas: la tarjeta nunca se queda ocupada mucho rato seguido
    const vez = u(this.p, 'vez'), px = new Uint8Array(4), pf = new Float32Array(4); let filas = 90, t0 = performance.now(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null);
    for (let s = 0; s < spp; s++) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST); gl.uniform1i(vez, s + 1); for (let y = 0; y < H; y += filas) { gl.scissor(0, y, W, filas); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pf); if (s % 4 === 3) { avisa?.(s + 1, (performance.now() - t0) / 1000); await new Promise(r => setTimeout(r, 0)); } }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); this.ac = ac; this.fb = fb; this.revelar(e);
  },
  revelar(e) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(this.pt); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.ac); gl.uniform1i(gl.getUniformLocation(this.pt, 'A'), 4); gl.uniform1f(gl.getUniformLocation(this.pt, 'ex'), e.ex || 1); gl.uniform3fv(gl.getUniformLocation(this.pt, 'blanco'), e.blanco || [1, 1, 1]); gl.uniform2f(gl.getUniformLocation(this.pt, 'res'), this.cv.width, this.cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); }
};
