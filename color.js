/* Teoría del color de la sala.
   - Los tonos y las armonías se miden en el círculo de Itten (rojo, amarillo y azul), el del pintor.
   - La claridad y la saturación se miden en OKLCH, que se comporta como el ojo.
   - Los contrastes de texto se miden con la fórmula de WCAG. */
const Color = (() => {
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

  const linALab = (r, g, b) => {
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  const labALin = (L, a, b) => {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  const aHex = v => '#' + v.map(x => Math.round(lim(gam(lim(x))) * 255).toString(16).padStart(2, '0')).join('');
  const deHex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  const tono = (a, b) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;

  // Un color OKLCH; si la pantalla no puede mostrarlo se baja solo la saturación, nunca el tono ni la claridad.
  function crear(L, C, h) {
    L = lim(L); const r = h * Math.PI / 180, cabe = c => labALin(L, c * Math.cos(r), c * Math.sin(r)).every(v => v >= -.0005 && v <= 1.0005);
    if (!cabe(C)) { let a = 0, b = C; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; cabe(m) ? a = m : b = m; } C = a; }
    const v = labALin(L, C * Math.cos(r), C * Math.sin(r)).map(x => lim(x));
    return { L, C, h, lin: v, hex: aHex(v) };
  }
  const luminancia = v => .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  const contraste = (a, b) => { const x = luminancia(a.lin), y = luminancia(b.lin); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

  // ---- Círculo de Itten: doce colores, amarillo arriba y en sentido horario ----
  const ITTEN = [['amarillo', '#f4e500'], ['amarillo anaranjado', '#fdc60b'], ['naranja', '#f18e1c'], ['rojo anaranjado', '#ea621f'], ['rojo', '#e32322'], ['rojo violáceo', '#c4037d'], ['violeta', '#6d398b'], ['azul violáceo', '#444e99'], ['azul', '#2a71b0'], ['azul verdoso', '#0696bb'], ['verde', '#008e5b'], ['amarillo verdoso', '#8cbb26']]
    .map(([nombre, hex]) => ({ nombre, hex }));
  const HT = []; ITTEN.forEach((c, i) => { const [, a, b] = linALab(...deHex(c.hex)); let h = tono(a, b); if (i) while (h > HT[i - 1]) h -= 360; HT.push(h); }); HT.push(HT[0] - 360);
  const aItten = h => { while (h > HT[0]) h -= 360; while (h <= HT[12]) h += 360; let i = 0; while (h < HT[i + 1]) i++; return 30 * (i + (HT[i] - h) / (HT[i] - HT[i + 1])); };
  const deItten = g => { g = ((g % 360) + 360) % 360; const i = Math.floor(g / 30), t = g / 30 - i; return (HT[i] + (HT[i + 1] - HT[i]) * t + 720) % 360; };
  const dist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const familia = g => ITTEN[Math.round((((g % 360) + 360) % 360) / 30) % 12];

  // Claridad natural de cada tono (Itten): el amarillo puro es claro, el violeta puro es oscuro.
  const NAT = ITTEN.map(c => { const [L, a, b] = linALab(...deHex(c.hex)); return { L, C: Math.hypot(a, b) }; });
  const natural = g => { g = (((g % 360) + 360) % 360) / 30; const i = Math.floor(g), t = g - i, p = NAT[i], q = NAT[(i + 1) % 12]; return { L: p.L + (q.L - p.L) * t, C: p.C + (q.C - p.C) * t }; };

  function nombrar({ L, C, g }) {
    if (C < .022) return L > .93 ? 'blanco' : L > .78 ? 'gris claro' : L > .45 ? 'gris' : L > .25 ? 'gris oscuro' : 'negro';
    let n = familia(g).nombre;
    if (g > 85 && g < 165 && L > .7) n = C > .12 ? 'rosa vivo' : 'rosa';
    else if (g > 25 && g < 110 && (L < .55 && C < .13 || L < .72 && C < .1)) n = 'tierra';
    else if (g < 75 && L > .86 && C < .09) n = 'crema';
    const claro = L > .82 ? ' claro' : L < .36 ? ' oscuro' : '', viveza = C > .15 ? ' vivo' : C < .06 ? ' apagado' : '';
    return /rosa|crema|tierra/.test(n) ? n + (L < .36 ? ' oscura' : '') : n + (claro || viveza);
  }

  // ---- Esquemas armónicos: ángulos en el círculo de Itten y anchura de cada sector ----
  const ESQUEMAS = {
    mono: { nombre: 'Monocroma', ang: [0], sem: 22 },
    analoga: { nombre: 'Análoga', ang: [0], sem: 50 },
    comp: { nombre: 'Complementaria', ang: [0, 180], sem: 30 },
    dividida: { nombre: 'Dividida', ang: [0, 150, 210], sem: 17 },
    triada: { nombre: 'Tríada', ang: [0, 120, 240], sem: 22 },
    tetrada: { nombre: 'Tétrada', ang: [0, 60, 180, 240], sem: 18 }
  };
  function detectar(hist, total) {
    if (total < 1e-6) return { id: 'acroma', nombre: 'Acromática', giro: 0, ajuste: 1 };
    const res = [];
    for (const [id, e] of Object.entries(ESQUEMAS)) {
      let mejor = null;
      for (let giro = 0; giro < 360; giro += 5) {
        const peso = e.ang.map(() => 0); let dentro = 0, desvio = 0;
        hist.forEach((w, i) => { if (!w) return; let d = 999, k = 0; e.ang.forEach((a, j) => { const x = dist(i * 5 + 2.5, giro + a); if (x < d) { d = x; k = j; } }); if (d <= e.sem) { dentro += w; peso[k] += w; } desvio += w * Math.max(0, d - e.sem); });
        if (e.ang.length > 1 && peso.some(p => p / total < .05)) continue;      // cada brazo del esquema tiene que existir en el cuadro
        const m = { id, nombre: e.nombre, giro, ajuste: dentro / total, desvio: desvio / total };
        if (!mejor || m.desvio < mejor.desvio - 1e-9 || (Math.abs(m.desvio - mejor.desvio) < 1e-9 && m.ajuste > mejor.ajuste)) mejor = m;
      }
      if (mejor) res.push(mejor);
    }
    // Gana el esquema más sencillo que explica el cuadro; si ninguno llega, el que más color abarca.
    return res.find(r => r.ajuste > .93) || res.map((r, i) => [r.ajuste - i * .035, r]).sort((a, b) => b[0] - a[0])[0][1];
  }

  // ---- Análisis de una obra ----
  function lienzo(img, max) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c;
  }
  const pixeles = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = linALab(lin(d[i * 4] / 255), lin(d[i * 4 + 1] / 255), lin(d[i * 4 + 2] / 255)); v.set(p, i * 3); } return v; };

  function agrupar(v, K = 8) {
    const n = v.length / 3; let s = 11; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const peso = i => 1 + 7 * Math.hypot(v[i * 3 + 1], v[i * 3 + 2]), d2 = (i, c) => (v[i * 3] - c[0]) ** 2 + (v[i * 3 + 1] - c[1]) ** 2 * 1.6 + (v[i * 3 + 2] - c[2]) ** 2 * 1.6;
    const cen = [[...v.subarray(0, 3)]], D = new Float32Array(n).fill(1e9);
    while (cen.length < K) { let t = 0; const u = cen[cen.length - 1]; for (let i = 0; i < n; i++) { D[i] = Math.min(D[i], d2(i, u)); t += D[i] * peso(i); } let r = azar() * t, i = 0; while (i < n - 1 && (r -= D[i] * peso(i)) > 0) i++; cen.push([v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]); }
    const de = new Uint8Array(n); let cuenta;
    for (let vuelta = 0; vuelta < 14; vuelta++) {
      const sum = cen.map(() => [0, 0, 0, 0]); cuenta = cen.map(() => 0);
      for (let i = 0; i < n; i++) { let m = 0, b = 1e9; for (let k = 0; k < cen.length; k++) { const x = d2(i, cen[k]); if (x < b) { b = x; m = k; } } de[i] = m; cuenta[m]++; const w = peso(i); sum[m][0] += v[i * 3] * w; sum[m][1] += v[i * 3 + 1] * w; sum[m][2] += v[i * 3 + 2] * w; sum[m][3] += w; }
      sum.forEach((q, k) => { if (q[3]) cen[k] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; });
    }
    let g = cen.map((c, k) => ({ c, a: cuenta[k] / n })).filter(x => x.a > .004);
    for (let junto = true; junto;) { junto = false; fuera: for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (Math.hypot(g[i].c[0] - g[j].c[0], g[i].c[1] - g[j].c[1], g[i].c[2] - g[j].c[2]) < .075) { const A = g[i], B = g[j], t = A.a + B.a; g[i] = { c: A.c.map((x, q) => (x * A.a + B.c[q] * B.a) / t), a: t }; g.splice(j, 1); junto = true; break fuera; } }
    return g.sort((a, b) => b.a - a.a).map(({ c, a }) => { const C = Math.hypot(c[1], c[2]), h = tono(c[1], c[2]), o = { L: c[0], C, h, g: aItten(h), area: a, hex: aHex(labALin(...c)) }; o.nombre = nombrar(o); return o; });
  }

  function analizar(img) {
    const peq = lienzo(img, 128), v = pixeles(peq), n = v.length / 3, W = peq.width, H = peq.height;
    const paleta = agrupar(v), hist = new Array(72).fill(0), fam = new Array(12).fill(0), Ls = [], Cs = []; let total = 0, neutro = 0, cal = 0, fri = 0, bL = 0, bn = 0;
    const puntos = [];
    for (let i = 0; i < n; i++) {
      const L = v[i * 3], C = Math.hypot(v[i * 3 + 1], v[i * 3 + 2]); Ls.push(L); Cs.push(C); const x = i % W, y = i / W | 0;
      if (x < W * .05 || x > W * .95 || y < H * .05 || y > H * .95) { bL += L; bn++; }
      const g = aItten(tono(v[i * 3 + 1], v[i * 3 + 2]));
      if (C > .04) { hist[Math.floor(g / 5) % 72] += C; fam[Math.round(g / 30) % 12] += C; total += C; (g < 165 || g > 345) ? cal += C : fri += C; } else neutro++;
      if (i % Math.ceil(n / 2200) === 0) puntos.push([g, C, L, tono(v[i * 3 + 1], v[i * 3 + 2])]);
    }
    const orden = a => [...a].sort((p, q) => p - q), oL = orden(Ls), oC = orden(Cs), pc = (a, p) => a[Math.min(n - 1, Math.floor(p * n))];
    const croma = total / n > .012 ? total : 0, armonia = detectar(hist, croma);
    const F = fam.map(x => croma ? x / total : 0), ent = -F.reduce((s, p) => s + (p > 0 ? p * Math.log(p) : 0), 0) / Math.log(12);
    const areas = paleta.map(p => p.area), sA = areas.reduce((a, b) => a + b, 0), eA = -areas.reduce((s, a) => s + a / sA * Math.log(a / sA), 0) / Math.log(Math.max(2, areas.length));
    const med = Cs.reduce((a, b) => a + b, 0) / n, pn = neutro / n;
    // Los siete contrastes de Itten, de 0 a 1, medidos píxel a píxel
    const contrastes = {
      tono: lim(ent * 1.25), luz: lim((pc(oL, .97) - pc(oL, .03)) / .82), temp: croma ? 2 * Math.min(cal, fri) / (cal + fri) : 0,
      comp: croma ? lim([0, 1, 2, 3, 4, 5].reduce((s, i) => s + Math.min(F[i], F[i + 6]) + .5 * Math.min(F[i], F[(i + 5) % 12]) + .5 * Math.min(F[i], F[(i + 7) % 12]), 0) * 2) : 0,
      simul: lim(4 * pn * (1 - pn) * lim(pc(oC, .9) / .15)), calidad: lim((pc(oC, .97) - pc(oC, .05)) / .22), cantidad: lim((1 - eA) * 2.6)
    };
    // Textura y trazo, para saber con qué lenguaje se viste la sala
    const gr = lienzo(img, 360), q = pixeles(gr), w = gr.width, h = gr.height; let plano = 0, tot = 0, bordes = 0; const ori = new Array(18).fill(0);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 3, gx = q[i + 3] - q[i - 3], gy = q[i + w * 3] - q[i - w * 3], m = Math.hypot(gx, gy, q[i + 4] - q[i - 2], q[i + 5] - q[i - 1], q[i + w * 3 + 1] - q[i - w * 3 + 1], q[i + w * 3 + 2] - q[i - w * 3 + 2]); tot++; if (m < .022) plano++; if (Math.hypot(gx, gy) > .1) { bordes++; ori[Math.floor(((Math.atan2(gy, gx) + Math.PI) % Math.PI) / Math.PI * 18 + .5) % 18]++; } }
    const rasgos = { plano: plano / tot, recto: bordes ? [...ori].sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b) / bordes : 0, L: Ls.reduce((a, b) => a + b, 0) / n, C: med };
    const estilo = rasgos.L > .82 ? 'acuarela' : rasgos.plano > .55 ? (rasgos.recto > .42 ? 'geometrico' : 'recorte') : rasgos.L < .47 ? 'nocturno' : 'gestual';
    // Luz que el cuadro emite: su color medio, en luz lineal, en una rejilla de 4 × 4
    const luz = new Float32Array(48), cu = new Array(16).fill(0), dd = peq.getContext('2d').getImageData(0, 0, W, H).data;
    for (let i = 0; i < n; i++) { const k = Math.min(3, (i / W | 0) / H * 4 | 0) * 4 + Math.min(3, (i % W) / W * 4 | 0); cu[k]++; for (let j = 0; j < 3; j++) luz[k * 3 + j] += lin(dd[i * 4 + j] / 255); }
    for (let k = 0; k < 16; k++) for (let j = 0; j < 3; j++) luz[k * 3 + j] /= cu[k] || 1;
    return { paleta, armonia, contrastes, rasgos, estilo, luz, puntos, hist, borde: bL / bn, neutro: pn, peq, medio: gr };
  }

  // ---- La sala: 60 % pared, 30 % mural, 10 % acento ----
  const LENGUAJE = { //        pared        mural        acento
    gestual:    { muro: [.79, .085], mural: [.66, .145], acento: [.55, .19] },
    geometrico: { muro: [.84, .125], mural: [.62, .19], acento: [.55, .2] },
    acuarela:   { muro: [.91, .04], mural: [.81, .1], acento: [.56, .17] },
    recorte:    { muro: [.82, .115], mural: [.63, .125], acento: [.52, .15] },
    nocturno:   { muro: [.35, .085], mural: [.5, .125], acento: [.8, .14] }
  };
  function sala(an, modo = 'auto', estilo = an.estilo) {
    const viv = an.paleta.filter(p => p.C > .04), acroma = !viv.length || an.armonia.id === 'acroma', peso = p => p.area * p.C;
    const dom = acroma ? { g: 60, C: 0, L: .6, nombre: 'gris' } : viv.reduce((a, b) => peso(b) > peso(a) ? b : a);
    const lejos = (gs, min) => viv.filter(p => gs.every(g => dist(p.g, g) > min)).sort((a, b) => peso(b) - peso(a))[0];
    let g2, g3, propio2 = false;
    if (modo === 'auto') { const s = lejos([dom.g], 42); g2 = s ? s.g : dom.g + (an.armonia.id === 'analoga' ? 26 : 0); propio2 = !!s; const t = s && lejos([dom.g, s.g], 38); g3 = t ? t.g : s ? s.g : viv.slice().sort((a, b) => b.C - a.C)[0]?.g ?? dom.g; if (!t && !s) { const chispa = an.paleta.filter(p => p.C > .09 && dist(p.g, dom.g) > 30)[0]; g3 = chispa ? chispa.g : dom.g; } }
    else { const d = { mono: [0, 0], analoga: [30, -30], comp: [180, 180], dividida: [150, 210], triada: [120, 240] }[modo];
      const iman = g => { const p = viv.filter(p => dist(p.g, g) < 18).sort((a, b) => peso(b) - peso(a))[0]; return p ? p.g : g; }; // si el cuadro ya tiene ese tono, se usa el suyo exacto
      g2 = iman(dom.g + d[0]); g3 = iman(dom.g + d[1]); }
    const f = LENGUAJE[estilo], k = acroma && modo === 'auto' ? .08 : 1, h = deItten;
    const muro = crear(f.muro[0], Math.min(f.muro[1], acroma ? .012 : Math.max(.03, dom.C * .8)) * k, h(dom.g));
    // Mural y acento se acercan a la claridad natural de su tono, para que un amarillo siga siendo amarillo.
    const noche = estilo === 'nocturno', nM = natural(g2), nA = natural(g3), otro = dist(g2, dom.g) > 40;
    const mural = crear(noche ? f.mural[0] : otro ? lim(f.mural[0] * .25 + nM.L * .75, estilo === 'acuarela' ? .78 : .67, .88) : muro.L - .15, Math.min(f.mural[1], nM.C) * k, h(g2));
    let acento = crear(noche ? f.acento[0] : f.acento[0] * .2 + nA.L * .8, Math.min(f.acento[1], nA.C) * (k < 1 ? .05 : 1), h(g3));
    const piso = crear(estilo === 'nocturno' ? .22 : .44, Math.min(.05, muro.C * .6), h(dom.g));
    const osc = crear(.2, Math.min(.05, muro.C), h(dom.g)), cla = crear(.975, .012, h(dom.g)), mejor = c => contraste(osc, c) >= contraste(cla, c) ? osc : cla;
    while (contraste(mejor(acento), acento) < 4.6 && acento.L > .3) acento = crear(acento.L - .02, acento.C, acento.h);
    return { modo, estilo, dom, g: [dom.g, g2, g3], muro, mural, acento, piso, tinta: mejor(muro), osc, cla, sobreMural: mejor(mural), sobreAcento: mejor(acento), sobrePiso: mejor(piso), propio2 };
  }

  // Luz de lámpara: de la temperatura en kelvin a un filtro, con la adaptación parcial que hace el ojo
  function kelvin(K) {
    const t = K / 100, r = t <= 66 ? 255 : 329.7 * (t - 60) ** -.1332, g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -.0755, b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    const v = [r, g, b].map(x => lin(lim(x / 255))), Y = luminancia(v); return v.map(x => 1 + (x / Y - 1) * .42);
  }
  return { analizar, sala, crear, contraste, kelvin, familia, nombrar, dist, deItten, aItten, ITTEN, ESQUEMAS, LENGUAJE };
})();
