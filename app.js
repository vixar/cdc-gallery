/* La galería tiene dos caras. La visita elige una obra y lee sobre ella; la artista, además, tiene su panel y su editor. El color lo decide color.js, la luz la pinta sala.js y almacen.js las guarda. */
{
  const $ = id => document.getElementById(id), raiz = document.documentElement, quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const estado = { obras: [], guardadas: [], ajustes: {}, i: -1, apagada: false, tema: null, lleva: false, vista: 'galeria', ed: null, volver: false };
  const cache = new Map();                       // id → { img, an, tex }
  const pct = x => Math.round(x * 100) + ' %', num = (x, d = 2) => x.toFixed(d).replace('.', ',');
  const recordar = (k, v) => { try { v === undefined ? 0 : localStorage.setItem('galeria.' + k, v); return localStorage.getItem('galeria.' + k); } catch { return null; } };
  const nodo = (etq, txt, cls) => { const e = document.createElement(etq); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  let avisoT; const avisar = (t, fijo) => { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisoT); if (!fijo) avisoT = setTimeout(() => a.classList.remove('ver'), 4200); };

  const cargar = src => new Promise((r, no) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => no(Error('imagen ilegible')); im.src = src; });
  async function preparar(o) {
    if (cache.has(o.id)) return cache.get(o.id);
    const img = await cargar(o.src || await Almacen.fuente(o)), an = Color.analizar(img), d = { img, an, ar: img.naturalWidth / img.naturalHeight, tex: Sala.textura(an.medio), sem: [...o.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) / 997 };
    cache.set(o.id, d); return d;
  }

  // ---------- medidas: el cuadro siempre conserva su proporción ----------
  function medidas(ar) {
    const c = $('lienzo'), s = getComputedStyle(c), W = c.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), H = c.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom), m = getComputedStyle($('marco')), b = 2 * (parseFloat(m.paddingLeft) + parseFloat(m.borderLeftWidth));
    const mw = Math.min(W - b, 860), mh = Math.min(H - b, 640), area = mw * mh * .74; let w = Math.sqrt(area * ar); w = Math.min(w, mw, mh * ar); return [Math.max(80, w), Math.max(80, w) / ar];
  }
  function medirSala() {
    const o = estado.obras[estado.i], d = o && cache.get(o.id); if (!d || estado.vista !== 'galeria') return; const [w, h] = medidas(d.ar), im = $('obra'); im.style.width = w + 'px'; im.style.height = h + 'px';
    ajustarTitulo(); raiz.style.setProperty('--piso-y', pisoY() + 'px'); Sala.activo && Sala.medir(rectMarco(), pisoY());
  }
  const rel = r => { const s = $('sala').getBoundingClientRect(); return [r.left - s.left, r.top - s.top, r.width, r.height]; };
  const rectMarco = () => { const m = $('marco'), l = $('lienzo'); return [l.offsetLeft + m.offsetLeft, l.offsetTop + m.offsetTop, m.offsetWidth, m.offsetHeight]; },   // sin contar la animación
     pisoY = () => rel(document.querySelector('.suelo').getBoundingClientRect())[1];

  // El título se encoge lo justo para que ninguna palabra se parta
  const regla = document.createElement('canvas').getContext('2d');
  function ajustarTitulo() {
    const t = $('titulo'); t.style.fontSize = ''; const s = getComputedStyle(t), p = getComputedStyle($('ficha')), W = $('ficha').clientWidth - parseFloat(p.paddingLeft) - parseFloat(p.paddingRight), n = t.textContent.length, px = parseFloat(s.fontSize) * (n > 52 ? .52 : n > 28 ? .72 : 1);
    regla.font = `${s.fontWeight} ${px}px ${s.fontFamily}`; const m = Math.max(...t.textContent.split(/\s+/).map(w => regla.measureText(w).width)) * 1.05; t.style.fontSize = Math.min(px, px * W / m) + 'px';
  }
  // ---------- vestir la página ----------
  function vestir(t) {
    const p = (k, v) => raiz.style.setProperty(k, v), off = estado.apagada, claro = t.cla.hex, oscuro = t.osc.hex, noche = off ? Color.crear(.2, Math.min(.05, t.muro.C), t.muro.h).hex : 0;
    const tinta = off ? claro : t.tinta.hex, sobre = off ? noche : t.tinta === t.osc ? claro : oscuro;
    p('--muro', off ? noche : t.muro.hex); p('--piso', off ? '#0d0c0c' : t.piso.hex); p('--mural', t.mural.hex); p('--pared', t.muro.hex); p('--tinta-pared', t.tinta.hex); p('--acento', t.acento.hex); p('--tinta', tinta); p('--sobre-tinta', sobre);
    p('--pie', oscuro); p('--tinta-pie', claro); p('--tinta-piso', off ? claro : t.sobrePiso.hex); p('--sobre-mural', t.sobreMural.hex); p('--sobre-acento', t.sobreAcento.hex); raiz.dataset.estilo = t.estilo;
  }
  const ruedita = (gs, col) => { const pt = (g, r) => [22 + r * Math.sin(g * Math.PI / 180), 22 - r * Math.cos(g * Math.PI / 180)], u = [...new Set(gs.map(g => Math.round(((g % 360) + 360) % 360)))];
    return `<svg viewBox="0 0 44 44" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => { const [x, y] = pt(i * 30, 15); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.7" fill="currentColor" opacity=".45"/>`; }).join('')}<polygon points="${[...u.map(g => pt(g, 15).map(v => v.toFixed(1)).join()), u.length < 3 ? '22,22' : ''].join(' ')}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>${gs.map((g, i) => { const [x, y] = pt(g, 15); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i ? 5 : 6}" fill="${col[i]}" stroke="currentColor" stroke-width="1.2"/>`; }).join('')}</svg>`; };
  const MODOS = [['auto', 'Del cuadro'], ['mono', 'Monocroma'], ['analoga', 'Análoga'], ['comp', 'Opuesta'], ['dividida', 'Dividida'], ['triada', 'Tríada']];
  // Cada obra guarda su propia ambientación; aquí se elige con la sala a la vista
  function pintarArmonias(an, estilo) {
    $('armonias').replaceChildren(...MODOS.map(([id, n]) => { const t = Color.sala(an, id, estilo), b = nodo('button'); b.type = 'button'; b.dataset.modo = id; b.setAttribute('aria-pressed', id === (estado.ed.armonia || 'auto')); b.innerHTML = ruedita(t.g, [t.muro.hex, t.mural.hex, t.acento.hex]); b.append(nodo('span', n)); return b; }));
  }

  const FRASES = {
    mono: (a) => `Un solo tono, ${a}, llevado del claro al oscuro.`, analoga: (a) => `Tonos vecinos alrededor del ${a}: calma y continuidad.`, comp: (a, b) => `${a} frente a ${b}: opuestos en el círculo, cada uno enciende al otro.`,
    dividida: (a, b) => `${a} frente a los vecinos de su opuesto, con el ${b} al otro lado.`, triada: (a, b, c) => `${a}, ${b} y ${c}: tres voces a la misma distancia.`, tetrada: (a, b) => `Dos parejas de opuestos, guiadas por ${a} y ${b}.`, acroma: () => 'Sin color dominante: mandan el claro y el oscuro.'
  };
  function fraseDe(an) { const A = an.armonia, e = Color.ESQUEMAS[A.id]; if (!e) return FRASES.acroma(); const peso = e.ang.map(a => [a, an.hist.reduce((s, w, i) => s + (Color.dist(i * 5 + 2.5, A.giro + a) <= e.sem ? w : 0), 0)]).sort((a, b) => b[1] - a[1]);
    const nom = peso.map(([a]) => { let x = 0, y = 0; an.hist.forEach((w, i) => { const g = i * 5 + 2.5; if (Color.dist(g, A.giro + a) <= e.sem) { x += w * Math.cos(g * Math.PI / 180); y += w * Math.sin(g * Math.PI / 180); } }); return Color.familia(Math.atan2(y, x) * 180 / Math.PI).nombre; }); const f = FRASES[A.id](...nom); return f[0].toUpperCase() + f.slice(1); }

  function pintarFicha(o, d, ya) {
    $('titulo').textContent = o.titulo; $('datos').textContent = [o.tecnica, o.anio, o.muestra && 'obra de muestra'].filter(Boolean).join(', '); $('frase').textContent = fraseDe(d.an); $('editar').hidden = !!o.muestra; ajustarTitulo(); document.fonts?.load(getComputedStyle($('titulo')).font).then(ajustarTitulo, () => { });
    if (!ya && !quieto.matches) [...$('ficha').children].forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 260 + i * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  }

  // ---------- información de la obra ----------
  const HISTORIAS = {
    'muestra-marea': 'Un velero cruza la bahía cuando el sol ya toca el agua. El naranja del cielo baja en trazos cortos y se rompe sobre el azul.', 'muestra-limones': 'Seis limones y un cuenco blanco sobre un mantel lila. El violeta del fondo hace que el amarillo parezca tener luz propia.',
    'muestra-tres': 'Un círculo azul, una media luna roja y un triángulo amarillo se reparten el papel como tres notas de una misma melodía.', 'muestra-gato': 'Un gato mira la noche desde una colina. El cielo gira a su alrededor y abajo quedan encendidas unas pocas ventanas.',
    'muestra-invernadero': 'Hojas de papel recortado en cinco casillas. Cambian de tamaño y de verde, como las plantas que crecen en el mismo cristal.', 'muestra-peonias': 'Tres peonías hechas de manchas transparentes. Donde se cruzan dos pétalos aparece un rojo que no estaba en la paleta.'
  };
  function pintarInfo(o, { an }) {
    const h = o.historia || HISTORIAS[o.id] || ''; $('i-historia').textContent = h; $('i-historia').hidden = !h; $('info').classList.toggle('breve', !h);
    const top = [...an.paleta].sort((a, b) => b.area - a.area).filter((c, i, v) => v.findIndex(x => x.nombre === c.nombre) === i).slice(0, 4), col = nodo('dd', null, 'tonos'); col.append(...top.map(c => { const s = nodo('span', c.nombre), i = nodo('i'); i.style.background = c.hex; s.prepend(i); return s; }));
    const filas = [['Título', o.titulo], ['Artista', o.muestra ? 'Obra de muestra, pintada por programa' : estado.ajustes.artista], ['Técnica', o.tecnica], ['Año', o.anio], ['Medidas', o.medidas], ['Armonía', an.armonia.id === 'acroma' ? 'Acromática' : an.armonia.nombre]].filter(f => f[1]);
    $('i-datos').replaceChildren(...filas.map(([a, b]) => { const f = nodo('div'); f.append(nodo('dt', a), nodo('dd', b)); return f; }), (() => { const f = nodo('div'); f.append(nodo('dt', 'Colores'), col); return f; })());
  }

  // ---------- taller de color ----------
  const CONTRASTES = [['tono', 'De tono', 'Cuántos colores distintos conviven.'], ['luz', 'Claroscuro', 'Distancia entre lo más claro y lo más oscuro.'], ['temp', 'Cálido y frío', 'Equilibrio entre tonos cálidos y fríos.'], ['comp', 'De complementarios', 'Color que tiene a su opuesto dentro del cuadro.'], ['simul', 'Simultáneo', 'Neutros junto a color vivo, que el ojo tiñe del opuesto.'], ['calidad', 'De saturación', 'Tonos puros junto a tonos apagados.'], ['cantidad', 'De cantidad', 'Superficies grandes frente a toques pequeños.']];
  function pintarTeoria(o, { an }) {
    $('t-obra').textContent = o.titulo; const A = an.armonia; $('arm-nombre').textContent = A.id === 'acroma' ? 'Acromática' : A.nombre;
    $('arm-texto').textContent = A.id === 'acroma' ? 'Casi no hay color saturado, así que la sala se queda en neutros.' : `El ${pct(A.ajuste)} del color del cuadro cae dentro de este esquema${A.ajuste < .8 ? ', así que es una aproximación' : ''}.`;
    const suma = an.paleta.reduce((s, c) => s + c.area, 0);
    $('cinta').replaceChildren(...an.paleta.map(c => { const i = nodo('i'); i.style.cssText = `flex:${c.area / suma} 1 0;background:${c.hex}`; return i; }));
    $('colores').replaceChildren(...an.paleta.map(c => { const li = nodo('li'), b = nodo('button'), i = nodo('i'), s = nodo('span'); b.type = 'button'; b.title = 'Copiar ' + c.hex; b.onclick = () => navigator.clipboard?.writeText(c.hex).then(() => avisar(c.hex + ' copiado'), () => avisar(c.hex)); i.style.background = c.hex; s.append(nodo('b', c.nombre), nodo('small', `${pct(c.area / suma)}, ${c.hex}`), nodo('br'), nodo('small', `L ${num(c.L)}  C ${num(c.C)}  H ${Math.round(c.h)}°`)); b.append(i, s); li.append(b); return li; }));
    $('contrastes').replaceChildren(...CONTRASTES.map(([k, n, t]) => { const v = an.contrastes[k], f = nodo('div'), i = nodo('i'), b = nodo('b'); b.style.width = v * 100 + '%'; i.append(b); f.append(nodo('dt', n), nodo('dd', Math.round(v * 100)), i, nodo('p', t)); return f; }));
    // cinco valores: se ordena por claridad y se reduce a cinco grises
    const m = an.medio, c = $('valores'), g = c.getContext('2d', { willReadFrequently: true }); c.width = m.width; c.height = m.height; g.filter = 'blur(1.6px)'; g.drawImage(m, 0, 0); g.filter = 'none'; const I = g.getImageData(0, 0, c.width, c.height), D = I.data; for (let i = 0; i < D.length; i += 4) { const Y = .2126 * (D[i] / 255) ** 2.2 + .7152 * (D[i + 1] / 255) ** 2.2 + .0722 * (D[i + 2] / 255) ** 2.2, v = Math.min(4, Math.cbrt(Y) * 5 | 0); D[i] = D[i + 1] = D[i + 2] = [22, 78, 128, 184, 244][v]; } g.putImageData(I, 0, 0);
    pintarRueda(an);
  }
  function pintarRueda(an) {
    const c = $('rueda'), T = c.clientWidth || 380, k = Math.min(2, devicePixelRatio || 1); c.width = c.height = T * k; const g = c.getContext('2d'), R = T / 2, r1 = R * .97, r0 = R * .8, rad = a => (a - 90) * Math.PI / 180; g.scale(k, k); g.translate(R, R);
    Color.ITTEN.forEach((t, i) => { g.beginPath(); g.arc(0, 0, r1, rad(i * 30 - 15), rad(i * 30 + 15)); g.arc(0, 0, r0, rad(i * 30 + 15), rad(i * 30 - 15), true); g.closePath(); g.fillStyle = t.hex; g.fill(); });
    const A = an.armonia, e = Color.ESQUEMAS[A.id]; if (e) for (const a of e.ang) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r0 - 4, rad(A.giro + a - e.sem), rad(A.giro + a + e.sem)); g.closePath(); g.fillStyle = '#f1f1f1'; g.fill(); }
    for (const [a, C, L, h] of an.puntos) { const r = Math.min(1, C / .2) * (r0 - 10), q = rad(a); g.beginPath(); g.arc(Math.cos(q) * r, Math.sin(q) * r, Math.max(1.6, T / 190), 0, 7); g.fillStyle = `oklch(${L} ${C} ${h})`; g.fill(); }
    for (const p of an.paleta.filter(p => p.C > .04)) { const q = rad(p.g), r = Math.min(1, p.C / .2) * (r0 - 10), s = 6 + Math.sqrt(p.area) * T * .05; g.beginPath(); g.arc(Math.cos(q) * r, Math.sin(q) * r, s, 0, 7); g.fillStyle = p.hex; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#1c1c1c'; g.stroke(); }
    c.setAttribute('aria-label', `Círculo cromático de Itten con los colores del cuadro. Armonía ${A.nombre.toLowerCase()}.`);
  }
  function pintarReparto(t, an) {
    const ct = (a, b) => num(Color.contraste(a, b), 1), modo = t.modo === 'auto';
    $('r-muro').textContent = t.dom.C ? `El tono que más pesa en el cuadro, ${Color.familia(t.dom.g).nombre}, con la saturación rebajada de ${num(t.dom.C)} a ${num(t.muro.C)}. Así la pared acompaña y el cuadro queda como lo más vivo. El texto contrasta ${ct(t.tinta, t.muro)} a 1.` : `El cuadro casi no tiene color, así que la pared es un neutro. El texto contrasta ${ct(t.tinta, t.muro)} a 1.`;
    const n = Color.familia(t.g[1]).nombre, o = Math.round(Color.dist(t.g[0], t.g[1])); $('r-mural').textContent = o < 12 ? `El mismo ${n}, en otra claridad.` : `${n[0].toUpperCase() + n.slice(1)}, a ${o}° de la pared en el círculo${modo && t.propio2 ? ' y tomado del propio cuadro' : ''}.`;
    $('r-acento').textContent = `${t.acento.hex}. Botones y detalles.`;
  }
  function pintarTaburete(an) {
    const p = [...an.paleta].sort((a, b) => b.C - a.C).slice(0, 5); while (p.length < 5) p.push(p[p.length - 1]); const V = [[58, 14, -17], [77, 2, -7], [95, 10, 2], [112, 0, 10], [131, 18, 19]];
    $('taburete').innerHTML = `<ellipse cx="102" cy="252" rx="82" ry="9" fill="#000" opacity=".28"/><g stroke-linecap="round" fill="none"><path d="M56 158 38 250M134 158l18 92" stroke="#6d4a2c" stroke-width="10"/><path d="M95 160v88" stroke="#523519" stroke-width="9"/><path d="M48 208h94" stroke="#7c5634" stroke-width="7"/></g>
      ${V.map(([x, y, a], i) => `<g transform="rotate(${a} 95 118)"><path d="M95 ${y + 44}V122" stroke="${['#d9a45c', '#b5452f', '#e3ddcf', '#2f3e46', '#c98d49'][i]}" stroke-width="5.5" stroke-linecap="round"/><path d="M90.5 ${y + 30}h9l1 17h-11z" fill="#c9ccd0"/><path d="M90 ${y + 31}c-5-13 1-22 6-31 5 9 9 18 4 31z" fill="${p[i].hex}"/><path d="M93 ${y + 28}c-3-9 0-16 3-22" stroke="#fff" stroke-opacity=".4" stroke-width="1.6" fill="none"/></g>`).join('')}
      <path d="M66 88h58l-4 62H70z" fill="#eef4f4" fill-opacity=".5"/><path d="M68 112h54l-2.500 38H70.500z" fill="${p[1].hex}" fill-opacity=".62"/><path d="M72 92l2.500 54" stroke="#fff" stroke-width="4" stroke-opacity=".75" stroke-linecap="round"/><ellipse cx="95" cy="88" rx="29" ry="4.500" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2"/>
      <ellipse cx="95" cy="156" rx="62" ry="11" fill="#5d3e22"/><ellipse cx="95" cy="151" rx="62" ry="11" fill="#93683f"/><ellipse cx="95" cy="149.500" rx="30" ry="4.500" fill="#000" opacity=".22"/><path d="M66 88h58l-4 60c-14 4-36 4-50 0z" fill="#fff" fill-opacity=".1"/><path d="M128 151c10-5 20-3 19 1s-15 5-19-1z" fill="${p[0].hex}"/><path d="M42 150c6-4 13-3 13 0s-10 4-13 0z" fill="${p[2].hex}"/>`;
  }

  // ---------- fila de obras ----------
  function pintarFila() {
    const mini = ar => { const h = Math.min(122, Math.sqrt(11800 / ar)), w = Math.min(138, h * ar); return [w, w / ar]; };
    const items = estado.obras.map((o, i) => { const b = nodo('button'), a = nodo('span', null, 'apoyo'), im = nodo('img'); b.type = 'button'; b.dataset.i = i; im.alt = ''; im.draggable = false; const poner = () => { const [w, h] = mini(im.naturalWidth / im.naturalHeight); im.style.width = w + 'px'; im.style.height = h + 'px'; }; im.onload = poner; im.src = o.muestra ? o.src : Almacen.vista(o); im.onerror = () => { im.onerror = null; if (o.mini) im.src = Almacen.web ? Almacen.url(o.archivo) : o.src || '/_blob/' + o.archivo; }; im.style.width = im.style.height = '96px'; if (im.complete && im.naturalWidth) poner(); a.append(im); b.append(a, nodo('span', o.titulo, 'rotulo')); return b; });
    $('fila').replaceChildren(...items); marcar();
  }
  function marcar() { document.querySelectorAll('#fila [data-i]').forEach(b => { const si = +b.dataset.i === estado.i; b.setAttribute('aria-current', si); b.setAttribute('aria-label', estado.obras[b.dataset.i].titulo + (si ? ', en la pared' : '')); }); }
  const miniDe = i => document.querySelector(`#fila [data-i="${i}"] img`);

  // ---------- colgar una obra ----------
  let turno = 0;
  async function colgar(i, { ya = false } = {}) {
    if (i === estado.i && !ya) return; const o = estado.obras[i], mio = ++turno; if (!o) return; let d; const lento = o.src ? 0 : setTimeout(() => avisar('Trayendo la obra…'), 900);
    try { d = await preparar(o); } catch { avisar(`No se pudo abrir «${o.titulo}».`); return; } finally { clearTimeout(lento); } if (mio !== turno) return; i = estado.obras.indexOf(o); if (i < 0) return;   // la lista pudo cambiar mientras llegaba
    const im = $('obra'), marco = $('marco'), prev = estado.i, anima = !ya && !quieto.matches, r0 = im.getBoundingClientRect(), m0 = miniDe(i)?.getBoundingClientRect(), src0 = im.src;
    estado.i = i; im.src = o.src; im.alt = o.titulo; marcar(); ambientar(o, d, { espera: anima ? 420 : 0, ya: ya && !!src0 && estado.vista !== 'galeria' });
    { const f = $('fila'), b = miniDe(i)?.closest('button'); if (b) f.scrollTo({ left: b.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: anima ? 'smooth' : 'auto' }); }
    if (anima && prev >= 0 && prev !== i && miniDe(prev) && r0.width) {      // la anterior baja al suelo
      const f = nodo('img', null, 'volando'), m1 = miniDe(prev).getBoundingClientRect(); f.src = src0; f.style.cssText = `left:${r0.left}px;top:${r0.top}px;width:${r0.width}px;height:${r0.height}px`; $('sala').append(f); miniDe(prev).style.opacity = 0;
      f.animate([{ transform: 'none' }, { transform: `translate(${m1.left - r0.left}px,${m1.top - r0.top}px) scale(${m1.width / r0.width})` }], { duration: 720, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.finally(() => { f.remove(); const q = miniDe(prev); if (q) q.style.opacity = ''; });
    }
    if (anima && m0?.width) { const r = im.getBoundingClientRect(), dx = m0.left + m0.width / 2 - r.left - r.width / 2, dy = m0.top + m0.height / 2 - r.top - r.height / 2; $('lienzo').style.zIndex = 5;
      marco.animate([{ transform: `translate(${dx}px,${dy}px) scale(${m0.width / r.width}) rotate(-2deg)` }, { transform: 'rotate(1.1deg)', offset: .78 }, { transform: 'none' }], { duration: 880, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.finally(() => { $('lienzo').style.zIndex = ''; }); }
    pintarFicha(o, d, ya); pintarInfo(o, d); pintarTeoria(o, d); pintarTaburete(d.an); recordar('ultima', o.id);
  }
  // Viste la página y pinta la sala con la ambientación de la obra
  const LUZ = 4000;
  function ambientar(o, d, { espera = 0, ya = false } = {}) {
    const t = estado.tema = Color.sala(d.an, o.armonia || 'auto', o.estilo || d.an.estilo); vestir(t); Sala.temperatura(Color.kelvin(o.luz || LUZ)); medirSala(); pintarReparto(t, d.an);
    if (Sala.activo) Sala.colgar(Sala.escena(t, d.an, d.tex, rectMarco(), d.sem), { espera, ya });
  }
  const tonosDe = (o, d) => { const t = Color.sala(d.an, o.armonia || 'auto', o.estilo || d.an.estilo); return [t.muro.hex, t.mural.hex, t.acento.hex]; };

  // ---------- la lista sale siempre de lo guardado, más lo que aún se está guardando ----------
  function mezclar() {
    const hay = new Map(estado.obras.map(o => [o.id, o])), mias = estado.guardadas.map(r => { const o = hay.get(r.id); if (!o) return { ...r }; if (!o.guardando) Object.assign(o, r); return o; }), ids = new Set(mias.map(o => o.id));
    const propias = [...estado.obras.filter(o => o.sinGuardar && !ids.has(o.id)), ...mias].sort((a, b) => b.fecha - a.fecha); return [...propias, ...(estado.ajustes.sinMuestras && propias.length ? [] : MUESTRAS)];
  }
  function fusionar() {
    const act = estado.obras[estado.i], era = estado.i, firma = l => l.map(o => o.id + o.titulo).join('|'), fich = o => o && Almacen.CAMPOS.map(k => o[k]).join('|'), antes = firma(estado.obras), f0 = fich(act);
    const lista = mezclar(), i = lista.indexOf(act); estado.obras = lista; estado.i = i; if (firma(lista) !== antes) pintarFila(); pintarPanel(); notaVisita();
    if (i < 0) { if (estado.ed) cerrarEditor(); colgar(Math.max(0, Math.min(era, lista.length - 1))); }
    else if (fich(act) !== f0 && !estado.ed) refrescar(act);
  }
  function refrescar(o) { const d = cache.get(o.id); if (!d) return; pintarFicha(o, d, true); pintarInfo(o, d); $('t-obra').textContent = o.titulo; ambientar(o, d, { ya: true }); }
  const porque = (e, si) => Almacen.web && e?.code === 'upstream_auth' ? 'Tu sesión ha terminado. Entra otra vez desde el pie de la página.' : ({ unsupported_type: e?.message, too_large: 'Pesa más de 32 MB. Expórtala un poco más ligera.', quota_or_state: 'La galería está llena. Quita alguna obra para hacer sitio.', quota_exceeded: 'La galería está llena. Quita alguna obra para hacer sitio.', upstream_auth: 'Vuelve a entrar en claude.ai y prueba otra vez.', rate_limited: 'Demasiado rápido. Espera un momento y prueba otra vez.' })[e?.code] || si;

  // ---------- subir obras ----------
  async function subir(archivos) {
    const todos = [...archivos]; if (!todos.length || !estado.lleva) return; if (estado.ed) return avisar('Guarda primero la obra que estás editando.');
    const v = todos.filter(f => Almacen.nube ? Almacen.tipos.split(',').includes(f.type) : f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(f.name)); if (!v.length) return avisar('Ese archivo no sirve. Prueba con JPG, PNG, WebP o GIF.');
    const nuevas = []; let mal = todos.length - v.length, grande = 0;
    for (const f of v) {
      if (f.size > Almacen.maximo) { grande++; continue; }
      const titulo = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), generico = !titulo || /^(img|dsc|pxl|image|imagen|photo|foto|captura|screenshot|whatsapp( image)?)?[\s\d()]*$/i.test(titulo) || /^[\da-f]{8}( [\da-f]{4}){3} [\da-f]{12}$/i.test(titulo);
      const o = { id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), blob: f, src: URL.createObjectURL(f), titulo: generico ? 'Sin título' : titulo[0].toUpperCase() + titulo.slice(1), tecnica: '', anio: '', medidas: '', historia: '', estilo: '', armonia: '', luz: '', fecha: Date.now() + nuevas.length, sinGuardar: true };
      try { o.tonos = tonosDe(o, await preparar(o)); } catch { mal++; URL.revokeObjectURL(o.src); continue; } nuevas.push(o);
    }
    const quejas = [mal && `No se pudo abrir ${mal === 1 ? 'un archivo' : mal + ' archivos'}. Prueba con JPG, PNG, WebP o GIF.`, grande && `${grande === 1 ? 'Una obra pesa' : grande + ' obras pesan'} más de 32 MB.`].filter(Boolean).join(' ');
    if (!nuevas.length) return avisar(quejas);
    estado.obras = [...[...nuevas].reverse(), ...estado.obras]; if (estado.i >= 0) estado.i += nuevas.length; pintarFila(); estado.volver = estado.vista === 'panel'; ver('galeria'); notaVisita(); avisar(Almacen.nube ? 'Guardando en tu galería…' : 'Colgando…', true);
    const ultima = nuevas[nuevas.length - 1]; colgar(estado.obras.indexOf(ultima)).then(() => setTimeout(() => { if (estado.obras[estado.i] === ultima && estado.vista === 'galeria') abrirEditor(); }, quieto.matches ? 0 : 2300));
    let fallo = null, bien = 0; for (const o of nuevas) try { await Almacen.guardar(o); bien++; } catch (e) { fallo = e; }      // de una en una
    avisar(fallo ? porque(fallo, Almacen.nube ? 'Está en la pared, pero no se pudo guardar. Abre «Editar obra» y guarda para reintentarlo.' : 'Colgada, pero este navegador no permite guardarla.') : (bien > 1 ? `${bien} obras guardadas. ` : 'Obra guardada. ') + quejas);
  }

  // ---------- editor: la sala cambia mientras se escribe ----------
  const TEXTOS = ['titulo', 'historia', 'tecnica', 'anio', 'medidas', 'estilo'];
  const leer = () => ({ ...Object.fromEntries(TEXTOS.map(k => [k, $('f-' + k).value.trim()])), armonia: estado.ed.armonia, luz: +$('f-luz').value === LUZ ? '' : +$('f-luz').value });
  const quietos = si => { for (const e of ['cab', 'ficha', 'fila', 'marco', 'info']) $(e).inert = si; };
  const verLuz = () => { const K = +$('f-luz').value; $('luz-v').textContent = K + ' K'; $('f-luz').setAttribute('aria-valuetext', `${K} kelvin, ${K < 3300 ? 'cálida' : K < 5300 ? 'neutra' : 'fría'}`); };
  function abrirEditor() {
    const o = estado.obras[estado.i], d = o && cache.get(o.id); if (!d || o.muestra || !estado.lleva || estado.ed || $('d-cerca').open) return;
    estado.ed = { armonia: o.armonia || '' }; for (const k of TEXTOS) $('f-' + k).value = o[k] || ''; $('f-luz').value = o.luz || LUZ; verLuz(); pintarArmonias(d.an, o.estilo || d.an.estilo); const b = $('borrar'); b.dataset.seguro = ''; b.textContent = 'Quitar esta obra';
    raiz.classList.add('editando'); $('editor').hidden = false; $('f-ficha').querySelector('.e-campos').scrollTop = 0; quietos(true); scrollTo({ top: 0, behavior: 'instant' }); medirSala(); $('e-t').focus({ preventScroll: true });
  }
  function cerrarEditor() { estado.ed = null; raiz.classList.remove('editando'); $('editor').hidden = true; quietos(false); medirSala(); if (estado.volver) { estado.volver = false; ver('panel'); } }
  function probar(e) {
    const o = estado.obras[estado.i], d = cache.get(o?.id); if (!estado.ed || !d) return; const b = { ...o, ...leer() }, k = e?.target?.id; if (k === 'f-luz') { verLuz(); Sala.temperatura(Color.kelvin(b.luz || LUZ)); return; }
    b.titulo ||= 'Sin título'; pintarFicha(b, d, true); pintarInfo(b, d); if (k === 'f-estilo' || !k) { pintarArmonias(d.an, b.estilo || d.an.estilo); ambientar(b, d); }
  }
  $('f-ficha').oninput = probar; $('armonias').onclick = e => { const b = e.target.closest('button'); if (b) { estado.ed.armonia = b.dataset.modo === 'auto' ? '' : b.dataset.modo; probar(); $('armonias').querySelector(`[data-modo=${b.dataset.modo}]`).focus(); } };
  const cancelar = () => { const o = estado.obras[estado.i]; if (!estado.ed) return; if (o) refrescar(o); cerrarEditor(); };
  // Se guarda por script: dentro del marco de claude.ai un formulario no tiene adónde enviarse
  async function guardarObra() {
    if (!estado.ed || !$('f-ficha').reportValidity()) return; const o = estado.obras[estado.i]; Object.assign(o, leer()); o.titulo ||= 'Sin título'; o.tonos = tonosDe(o, cache.get(o.id)); const guardado = Almacen.guardar(o); pintarFila(); refrescar(o); cerrarEditor(); avisar('Guardando…', true);
    try { await guardado; avisar('Obra guardada'); } catch (e) { avisar(porque(e, 'El cambio se ve aquí, pero no se pudo guardar. Prueba otra vez.')); }
  }
  $('guardar').onclick = guardarObra; $('cancelar').onclick = cancelar; $('f-ficha').onsubmit = e => { e.preventDefault(); guardarObra(); }; $('f-ficha').onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); guardarObra(); } if (e.key === 'Escape') cancelar(); };
  $('borrar').onclick = async e => {
    const b = e.currentTarget; if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = 'Sí, quitarla para siempre'; return; } const o = estado.obras[estado.i]; cerrarEditor(); avisar('Quitando la obra…', true); const suelta = o.sinGuardar; o.sinGuardar = false;
    try { await Almacen.quitar(o); cache.delete(o.id); if (o.src?.startsWith('blob:')) URL.revokeObjectURL(o.src); avisar('Obra quitada'); } catch (x) { o.sinGuardar = suelta; avisar(porque(x, 'No se pudo quitar. Prueba otra vez.')); }
  };

  // ---------- panel de la artista ----------
  function ver(v) {
    const antes = estado.vista; estado.vista = v === 'panel' && estado.lleva ? 'panel' : 'galeria'; raiz.dataset.vista = estado.vista; if (estado.lleva) recordar('vista', estado.vista); scrollTo({ top: 0, behavior: 'instant' });
    if (estado.vista === 'panel') return pintarPanel(); if (antes === 'galeria') return; const o = estado.obras[estado.i], d = o && cache.get(o.id); if (d) { refrescar(o); pintarRueda(d.an); }
  }
  function pintarPanel() {
    const hay = estado.obras.filter(o => o.muestra).length, mias = estado.obras.filter(o => !o.muestra); $('muestras').textContent = hay ? 'Quitar las muestras' : 'Volver a poner las muestras'; $('nota-muestras').textContent = hay ? `Hay ${hay} cuadros de muestra en la galería, pintados por programa.` : 'La galería enseña solo tus obras.'; $('muestras').hidden = !mias.length;
    if (estado.vista !== 'panel') return; const nueva = nodo('li'), sb = nodo('button', null, 'subir'); sb.type = 'button'; sb.id = 'subir'; sb.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 7v26M7 20h26"/></svg>'; sb.append(nodo('b', mias.length ? 'Subir otra obra' : 'Sube tu primera obra'), nodo('span', Almacen.nube ? 'JPG, PNG, WebP o GIF, hasta 32 MB' : 'Una foto o un archivo de imagen')); sb.onclick = () => $('archivo').click(); nueva.append(sb);
    $('p-lista').replaceChildren(nueva, ...mias.map(o => { const li = nodo('li'), b = nodo('button', null, 'carta'), m = nodo('span', null, 'muro'), im = nodo('img'), falta = [!o.historia && 'su historia', !o.tecnica && 'la técnica'].filter(Boolean).join(' y '); b.type = 'button'; b.dataset.id = o.id; const t = o.tonos || ['#b9b9b9', '#a3a3a3', '#5a5a5a']; m.style.cssText = `--a:${t[0]};--b:${t[1]};--c:${t[2]}`; im.alt = ''; im.src = Almacen.vista(o); m.append(im); b.append(m, nodo('b', o.titulo), nodo('span', o.sinGuardar ? 'Guardando…' : falta ? `Falta ${falta}` : [o.tecnica, o.anio].filter(Boolean).join(', '))); b.setAttribute('aria-label', 'Editar ' + o.titulo); li.append(b); return li; }));
  }
  $('p-lista').onclick = async e => { const b = e.target.closest('[data-id]'), i = b ? estado.obras.findIndex(o => o.id === b.dataset.id) : -1; if (i < 0) return; await colgar(i, { ya: true }); if (estado.obras[estado.i]?.id !== b.dataset.id) return; ver('galeria'); estado.volver = true; abrirEditor(); };
  $('ver-galeria').onclick = () => ver('galeria'); $('ir-panel').onclick = () => ver('panel'); $('editar').onclick = () => { estado.volver = false; abrirEditor(); }; $('editar-pie').onclick = () => { ver('panel'); $('f-firma').scrollIntoView({ block: 'center' }); $('n-artista').focus({ preventScroll: true }); };
  $('muestras').onclick = async () => { const hay = estado.obras.some(o => o.muestra); estado.ajustes = { ...estado.ajustes, sinMuestras: hay }; fusionar(); try { await Almacen.ajustar({ sinMuestras: hay }); } catch { avisar('El cambio se ve aquí, pero no se pudo guardar.'); } };

  // ---------- nombre y mensaje ----------
  const MENSAJE = 'Atrévete a mezclar: de ahí salen los colores nuevos.', FIRMA = ['artista', 'mensaje', 'nombre']; let firmaSucia = false;
  function pintarFirma(a, solo) { for (const c of solo ? ['previa'] : ['previa', 'pie']) for (const [k, v] of [['mensaje', a.mensaje ?? MENSAJE], ['artista', a.artista]]) { const e = $(c).querySelector('.' + k); e.textContent = v || ''; e.hidden = !v; } if (!solo) $('marca').textContent = a.nombre || 'matiz'; }
  function llegaFirma(a) { pintarFirma(a); if (!firmaSucia) for (const k of FIRMA) $('n-' + k).value = k === 'mensaje' ? a.mensaje ?? MENSAJE : a[k] || ''; else pintarFirma(leerFirma(), true); const o = estado.obras[estado.i], d = o && cache.get(o.id); if (d && !estado.ed) pintarInfo(o, d); }
  const leerFirma = () => Object.fromEntries(FIRMA.map(k => [k, $('n-' + k).value.trim()]));
  $('f-firma').oninput = () => { firmaSucia = true; $('guardar-firma').disabled = false; pintarFirma(leerFirma(), true); };
  async function guardarFirma() { const v = leerFirma(); $('guardar-firma').disabled = true; avisar('Guardando…', true); try { await Almacen.ajustar(v); firmaSucia = false; estado.ajustes = { ...estado.ajustes, ...v }; llegaFirma(estado.ajustes); avisar('Nombre y mensaje guardados'); } catch (e) { $('guardar-firma').disabled = false; avisar(porque(e, 'No se pudo guardar. Prueba otra vez.')); } }
  $('guardar-firma').onclick = guardarFirma; $('f-firma').onsubmit = e => { e.preventDefault(); if (firmaSucia) guardarFirma(); }; $('f-firma').onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); if (firmaSucia) guardarFirma(); } };
  function notaVisita() { const t = estado.sinDatos ? 'Para ver las obras de la artista, entra en claude.ai con tu cuenta. Sin entrar solo se ven los cuadros de muestra.' : estado.obras.some(o => o.muestra) ? 'Los cuadros marcados como obra de muestra se pintaron por programa.' : ''; $('nota-visita').textContent = t; $('nota-visita').hidden = !t; }

  // ---------- gestos ----------
  const mover = d => colgar((estado.i + d + estado.obras.length) % estado.obras.length);
  $('fila').onclick = e => { const b = e.target.closest('[data-i]'); if (b) colgar(+b.dataset.i); }; $('antes').onclick = () => mover(-1); $('luego').onclick = () => mover(1);
  addEventListener('keydown', e => { if (estado.vista !== 'galeria' || estado.ed || $('d-cerca').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); } });
  $('apagar').onclick = () => { estado.apagada = !estado.apagada; $('apagar').setAttribute('aria-pressed', estado.apagada); $('apagar').textContent = estado.apagada ? 'Encender la sala' : 'Apagar la sala'; Sala.encender(!estado.apagada); vestir(estado.tema); };
  $('sala').addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = $('sala').getBoundingClientRect(), [x, y, w, h] = rectMarco(); Sala.mirar(e.clientX - r.left - x - w / 2, Math.min(0, e.clientY - r.top - y - h / 2 - 200) + 200); }); $('sala').addEventListener('pointerleave', () => Sala.mirar(0, 0));
  $('archivo').onchange = e => { subir(e.target.files); e.target.value = ''; };
  let dentro = 0; const conArchivos = e => estado.lleva && [...(e.dataTransfer?.types || [])].includes('Files'), encima = si => raiz.classList.toggle('encima', si);
  addEventListener('dragenter', e => { if (conArchivos(e)) { dentro++; encima(true); } }); addEventListener('dragleave', e => { if (conArchivos(e) && --dentro <= 0) { dentro = 0; encima(false); } }); addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); }); addEventListener('drop', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); if (!conArchivos(e)) return; dentro = 0; encima(false); subir(e.dataTransfer.files); });
  addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) subir(f); });
  const cerca = () => { const o = estado.obras[estado.i]; const im = $('cerca-img'), fino = Almacen.original && !o.muestra ? Almacen.original(o) : o.src; im.src = o.src; im.alt = o.titulo; if (fino && fino !== o.src) { const g = new Image(); g.onload = () => { if (estado.obras[estado.i] === o && $('d-cerca').open) im.src = fino; }; g.src = fino; } $('lupa').classList.remove('real'); $('zoom').textContent = 'Tamaño real'; $('d-cerca').showModal(); }, zoom = () => { const r = $('lupa').classList.toggle('real'); $('zoom').textContent = r ? 'Ver entera' : 'Tamaño real'; if (r) { const l = $('lupa'); l.scrollTo((l.scrollWidth - l.clientWidth) / 2, (l.scrollHeight - l.clientHeight) / 2); } };
  $('cerca').onclick = $('marco').onclick = cerca; $('zoom').onclick = $('cerca-img').onclick = zoom; $('cerrar').onclick = () => $('d-cerca').close();

  // ---------- entrada de la artista (solo en la web abierta) ----------
  if (Almacen.web) {
    $('soy-artista').onclick = () => { $('en-fallo').textContent = ''; $('d-entrar').showModal(); }; $('en-no').onclick = () => $('d-entrar').close(); $('d-entrar').onclose = () => { $('en-clave').value = ''; };
    $('f-entrar').onsubmit = async e => {
      e.preventDefault(); const c = $('en-correo'), k = $('en-clave'), b = $('en-si'); if (!c.value.trim() || !k.value) { $('en-fallo').textContent = 'Escribe tu correo y tu contraseña.'; (c.value.trim() ? k : c).focus(); return; }
      b.disabled = true; b.textContent = 'Entrando…'; $('en-fallo').textContent = '';
      try { await Almacen.entrar(c.value.trim(), k.value); $('d-entrar').close(); ver('panel'); }
      catch (x) { $('en-fallo').textContent = ({ not_granted: 'Esa cuenta no administra la galería.', unavailable: 'No hay conexión con la galería. Prueba otra vez.', rate_limited: 'Demasiados intentos. Espera un minuto.' })[x?.code] || 'El correo o la contraseña no coinciden.'; k.select(); }
      finally { b.disabled = false; b.textContent = 'Entrar'; }
    };
    $('salir').onclick = async () => { if (firmaSucia) { firmaSucia = false; llegaFirma(estado.ajustes); $('guardar-firma').disabled = true; } await Almacen.salir(); avisar('Sesión cerrada'); };
  }

  // ---------- abrir la galería ----------
  function permiso(si) { estado.lleva = si; raiz.classList.toggle('lleva', si); recordar('lleva', si ? '1' : ''); if (Almacen.web) { $('soy-artista').hidden = si; $('salir').hidden = !si; } if (!si && estado.ed) { estado.volver = false; cancelar(); } $('nota-guardado').textContent = Almacen.web ? 'Las visitas no ven este panel ni pueden cambiar nada. Lo que guardas aparece en la web para todo el mundo.' : Almacen.nube ? 'Las visitas no ven este panel ni pueden cambiar nada. Lo que guardas aparece en todos tus dispositivos.' : 'Aquí las obras se guardan solo en este navegador. Conserva siempre tus originales.'; if (!si && estado.vista === 'panel') ver('galeria'); }
  (async () => {
    raiz.classList.add('abriendo'); $('archivo').accept = Almacen.tipos; Sala.init($('luz')); Sala.temperatura(Color.kelvin(LUZ)); if (recordar('lleva') === '1' && recordar('vista') !== 'galeria') raiz.dataset.vista = estado.vista = 'panel';
    let abierta = false; const llegadas = new Set(), cartel = setTimeout(() => avisar('Abriendo la galería…', true), 700);
    await new Promise(listo => {
      const llega = q => { llegadas.add(q); if (abierta) fusionar(); else if (llegadas.size > 2) listo(); };
      setTimeout(listo, recordar('conObras') === '1' ? 9000 : 3500);                  // si la red tarda, se abre con las muestras y las obras entran al llegar
      Almacen.abrir({ permiso: si => { permiso(si); llega('permiso'); }, obras: v => { estado.guardadas = v; recordar('conObras', v.length ? '1' : ''); llega('obras'); }, ajustes: a => { estado.ajustes = a; llegaFirma(a); llega('ajustes'); },
        fallo: c => { if (c === 'sinDatos') { estado.sinDatos = true; notaVisita(); } else avisar(c === 'lento' ? 'Las obras guardadas tardan en llegar. Sigo intentándolo.' : 'Se perdió la conexión con las obras. Recarga la página.'); if (c !== 'lento') listo(); } });
    });
    clearTimeout(cartel); $('aviso').classList.remove('ver'); estado.obras = mezclar(); pintarFila(); if (estado.ajustes.mensaje === undefined) pintarFirma({});
    const u = Math.max(0, estado.obras.findIndex(o => o.id === recordar('ultima'))); await colgar(u, { ya: true }); for (let j = 0; estado.i < 0 && j < estado.obras.length; j++) await colgar(j, { ya: true });
    abierta = true; ver(estado.lleva && recordar('vista') !== 'galeria' ? 'panel' : 'galeria'); fusionar(); setTimeout(() => raiz.classList.remove('abriendo'), 120);
    // Si llega una versión nueva de la página con algo a medio escribir, se recupera
    const hot = window.claude?.hot; hot?.snapshot?.(() => ({ apagada: estado.apagada, firma: firmaSucia ? leerFirma() : null, ed: estado.ed ? { id: estado.obras[estado.i]?.id, volver: estado.volver, v: leer() } : null }));
    hot?.ready?.(async d => {
      if (d?.apagada && !estado.apagada) $('apagar').click(); if (d?.firma) { for (const k of FIRMA) $('n-' + k).value = d.firma[k] ?? ''; $('f-firma').oninput(); }
      const i = d?.ed ? estado.obras.findIndex(o => o.id === d.ed.id) : -1; if (i >= 0) { await colgar(i, { ya: true }); ver('galeria'); estado.volver = !!d.ed.volver; abrirEditor(); if (estado.ed) { for (const k of TEXTOS) $('f-' + k).value = d.ed.v[k] ?? ''; estado.ed.armonia = d.ed.v.armonia || ''; $('f-luz').value = d.ed.v.luz || LUZ; verLuz(); probar(); } }
    });
    let t; new ResizeObserver(() => { medirSala(); clearTimeout(t); t = setTimeout(() => { const o = estado.obras[estado.i], d = o && cache.get(o.id); if (d) pintarRueda(d.an); }, 160); }).observe($('sala')); document.fonts?.ready.then(medirSala); for (const f of ['Knewave', '700 1em Unbounded', '700 1em Gwendolyn', '"Lilita One"', '900 1em "Elsie Swash Caps"']) document.fonts?.load(/1em/.test(f) ? f.replace('1em', '40px') : '40px ' + f).catch(() => { });
  })();
}
