/* Showroom: cuatro espacios fijos en un carrusel y, en todos, la obra elegida.
   Cada imagen se hizo con la pared paralela a la cámara, así que el cuadro es un rectángulo exacto y un centímetro vale siempre lo mismo. */
const Salon = (() => {
  // vista: centro de la imagen y ancho de pared que abarca, en metros. zona: pared libre [izq, der, abajo, arriba]. largo: lado mayor si la ficha no trae medidas
  const ESPACIOS = [
    { id: 'sala', nombre: 'Sala', en: 'en una sala', vista: [.05, .98, 5.9], zona: [-1.3, 1.5, 1.05, 2.5], centro: [.1, 1.66], largo: 120, madera: '#b08d62', liston: 2, sx: 1 },
    { id: 'oficina', nombre: 'Oficina', en: 'en una oficina', vista: [-.05, 1.02, 5.9], zona: [-1.45, 1.6, 1.24, 2.55], centro: [.1, 1.8], largo: 100, madera: '#171615', liston: 1.8, sx: -1 },
    { id: 'comedor', nombre: 'Comedor', en: 'en un comedor', vista: [0, 1, 5.9], zona: [-1.22, 1.22, 1.06, 2.52], centro: [0, 1.7], largo: 110, madera: '#5a3a22', liston: 2, sx: 1 },
    { id: 'lobby', nombre: 'Lobby', en: 'en un lobby', vista: [0, 1.62, 8.8], zona: [-1.95, 2.35, 1.48, 3.85], centro: [.1, 2.58], largo: 180, madera: '#1b1917', liston: 3, sx: 1 }
  ];
  const $ = id => document.getElementById(id);
  let act = 0, obra = null, ops = {}, elegir = () => { }, mio = 0;

  // «50 × 70 cm», «1,2 x 0,8 m», «20x30 in»… → lado mayor en centímetros
  function ladoMayor(t) {
    const m = String(t || '').toLowerCase().replace(/,/g, '.').match(/(\d+(?:\.\d+)?)\s*(mm|cm|m|in|pulg\w*|")?\s*(?:x|×|\*|por)\s*(\d+(?:\.\d+)?)\s*(?:(?:x|×|\*|por)\s*\d+(?:\.\d+)?\s*)?(mm|cm|m\b|in|pulg|")?/); if (!m) return 0;
    const k = u => u === 'mm' ? .1 : u === 'm' ? 100 : /^(in|pulg|")/.test(u || '') ? 2.54 : 1, l = Math.max(m[1] * k(m[2] || m[4]), m[3] * k(m[4] || m[2])); return l >= 4 && l <= 1200 ? l : 0;
  }
  // La proporción es siempre la del cuadro: las medidas solo deciden el tamaño
  function tamano(e, ar) {
    const real = ladoMayor(obra.medidas), l = real || e.largo, w = ar >= 1 ? l : l * ar, h = w / ar, [x0, x1, y0, y1] = e.zona, k = Math.min(1, ((x1 - x0) * 100 - 2 * e.liston) / w, ((y1 - y0) * 100 - 2 * e.liston) / h); return { w: w * k, h: h * k, real: !!real, cabe: k > .999 };
  }
  function medir() {
    if (!obra) return; ESPACIOS.forEach(e => {
      const [X, Y, A] = e.vista, B = A * 9 / 16, t = tamano(e, obra.ar), w = t.w + 2 * e.liston, h = t.h + 2 * e.liston, [x0, x1, y0, y1] = e.zona, mete = (c, a, b, m) => Math.min(b - m, Math.max(a + m, c)), cx = mete(e.centro[0], x0, x1, w / 200), cy = mete(e.centro[1], y0, y1, h / 200), pw = w / A, ph = h / B, px = ((cx - X) / A + .5) * 100, py = (.5 - (cy - Y) / B) * 100;
      e.cuadro.style.cssText = `left:${px}%;top:${py}%;width:${pw}%;height:${ph}%`; e.lumbre.style.clipPath = `inset(${py - ph / 2}% ${100 - px - pw / 2}% ${100 - py - ph / 2}% ${px - pw / 2}%)`; e.t = t;
    }); rotular();
  }
  function rotular() {
    if (!obra) return; const e = ESPACIOS[act], t = e.t, m = String(obra.medidas || '').trim().replace(/\.+$/, '');
    $('s-medida').textContent = `«${obra.titulo}» ${e.en}. ` + (!t.real ? `Aquí mide ${Math.round(t.w)} × ${Math.round(t.h)} cm${ops.verLaObra?.() && !obra.muestra ? '. Escribe sus medidas en «Editar obra» y se verá a escala real.' : ', un tamaño de ejemplo.'}` : t.cabe ? `A escala real: ${m}.` : `Mide ${m}, más que esta pared: se ve reducida.`);
  }
  const pista = () => $('carrusel'), izq = i => { const c = pista(), f = c.children[i]; return f.offsetLeft - (c.clientWidth - f.offsetWidth) / 2; };
  function ir(i, ya) { i = (i + ESPACIOS.length) % ESPACIOS.length; mio = performance.now(); poner(i); pista().scrollTo({ left: izq(i), behavior: ya || ops.quieto?.matches ? 'instant' : 'smooth' }); }
  function poner(i) { act = i; ESPACIOS.forEach((e, j) => { e.fig.setAttribute('aria-hidden', j !== i); e.boton.setAttribute('aria-pressed', j === i); }); rotular(); }

  return {
    ladoMayor, medir,
    iniciar(o) {
      ops = o; const luces = window.LUCES || {};
      for (const [i, e] of ESPACIOS.entries()) {
        const f = document.createElement('figure'), s = document.createElement('div'), im = new Image(), c = document.createElement('div'), q = new Image(), l = document.createElement('div'), b = document.createElement('button');
        f.className = 'ambiente'; s.className = 'escena'; c.className = 'colgada'; l.className = 'lumbre'; im.loading = 'lazy'; im.decoding = 'async'; im.alt = ''; im.src = `ambientes/${e.id}.webp`; im.draggable = q.draggable = false; q.decoding = 'async';
        s.style.setProperty('--foco', (e.centro[0] - e.vista[0]) / e.vista[2] + .5); s.style.setProperty('--pared-cm', e.vista[2] * 100); s.style.setProperty('--madera', e.madera); s.style.setProperty('--liston', e.liston); s.style.setProperty('--sx', e.sx); if (luces[e.id]) s.style.setProperty('--mapa', `url(${luces[e.id]})`);
        c.append(q); s.append(im, c, l); f.append(s); f.onclick = () => { if (act !== i) ir(i); }; pista().append(f); b.type = 'button'; b.textContent = e.nombre; b.onclick = () => ir(i); $('s-espacios').append(b); Object.assign(e, { fondo: im, fig: f, cuadro: c, img: q, lumbre: l, boton: b });
      }
      // Los fondos se piden al acercarse a la sección, no al abrir la página
      const cerca = new IntersectionObserver(v => { if (!v.some(x => x.isIntersecting)) return; cerca.disconnect(); for (const e of ESPACIOS) e.fondo.loading = 'eager'; }, { rootMargin: '900px 0px' }); cerca.observe($('salon'));
      poner(0); $('s-antes').onclick = () => ir(act - 1); $('s-luego').onclick = () => ir(act + 1);
      let t; pista().addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { if (performance.now() - mio < 700) return; const c = pista(), x = c.scrollLeft; let m = 0; ESPACIOS.forEach((_, i) => { if (Math.abs(izq(i) - x) < Math.abs(izq(m) - x)) m = i; }); if (m !== act) poner(m); }, 90); }, { passive: true });
      $('salon').addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); ir(act + (e.key === 'ArrowRight' ? 1 : -1)); });
      new ResizeObserver(() => { if (pista().clientWidth) ir(act, true); }).observe(pista());
    },
    // La misma imagen que está en la pared de arriba, sin recortar ni deformar
    colgar(o, ar, { ya } = {}) {
      const otra = !obra || obra.id !== o.id; obra = { id: o.id, titulo: o.titulo, medidas: o.medidas, muestra: !!o.muestra, ar }; medir(); if (!otra) return;
      for (const e of ESPACIOS) { e.img.src = o.src; e.img.alt = `${o.titulo}, ${e.en}`; if (!ya && !ops.quieto?.matches) e.cuadro.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' }); }
    },
    obras(lista, alElegir) { elegir = alElegir; $('s-obras').replaceChildren(...lista.map((o, i) => { const b = document.createElement('button'), im = new Image(); b.type = 'button'; b.setAttribute('aria-label', o.titulo); im.alt = ''; im.loading = 'lazy'; im.src = o.src; b.append(im); b.onclick = () => elegir(i); return b; })); $('s-obras').hidden = lista.length < 2; },
    marcar(i) { const t = $('s-obras'), b = t.children[i]; [...t.children].forEach((x, j) => x.setAttribute('aria-current', i === j)); if (b) t.scrollTo({ left: b.offsetLeft - t.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: ops.quieto?.matches ? 'instant' : 'smooth' }); }
  };
})();
