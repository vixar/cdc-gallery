/* Dónde viven las obras. Tres almacenes con las mismas órdenes:
   Nube  → la página está publicada en claude.ai: el archivo original va a `assets` y su ficha a `db`. Se ve en todos los dispositivos.
   Web   → la página está en internet, abierta a cualquiera (config.js dice dónde): las obras viven en Supabase y solo la cuenta de la artista puede cambiarlas.
	   Disco → la página se abre desde una carpeta: todo se queda en el IndexedDB de este navegador.
   En todos los casos el archivo original se guarda tal cual, sin recomprimir. */
const Almacen = (() => {
  const CAMPOS = ['titulo', 'historia', 'tecnica', 'anio', 'medidas', 'estilo', 'armonia', 'luz'], ARMONIAS = ['mono', 'analoga', 'comp', 'dividida', 'triada'], ESTILOS = ['gestual', 'geometrico', 'acuarela', 'recorte', 'nocturno'];
  const pausa = ms => new Promise(r => setTimeout(r, ms)), texto = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', clave = v => /^[\w-]{6,80}$/.test(v) ? v : '', ruta = v => /^[\w-]+\/[\w.-]+$/.test(v) ? v : '';
  const ficha = o => ({ ...Object.fromEntries(CAMPOS.map(k => [k, o[k] || ''])), tonos: o.tonos || [] }), hex = v => Array.isArray(v) && v.length === 3 && v.every(c => /^#[\da-f]{6}$/i.test(c)) ? [...v] : null;
  // Lo que llega de fuera se revisa antes de usarlo
  const limpia = r => ({ titulo: texto(r.titulo, 80) || 'Sin título', historia: texto(r.historia, 900), tecnica: texto(r.tecnica, 60), anio: texto(r.anio, 12), medidas: texto(r.medidas, 30), estilo: ESTILOS.includes(r.estilo) ? r.estilo : '', armonia: ARMONIAS.includes(r.armonia) ? r.armonia : '', luz: r.luz >= 2200 && r.luz <= 7000 ? +r.luz : '', tonos: hex(r.tonos), fecha: +r.fecha || 0 });
  // El mensaje sin escribir (null) no es lo mismo que el mensaje borrado ('')
  const firma = a => ({ nombre: texto(a.nombre, 22), artista: texto(a.artista, 60), mensaje: typeof a.mensaje === 'string' ? texto(a.mensaje, 160) : null, sinMuestras: a.sinMuestras === true });
  // Las escrituras de una misma obra van en fila: nunca dos a la vez
  const enFila = (o, f) => { o.guardando = (o.guardando || 0) + 1; const p = (o.cola || Promise.resolve()).catch(() => { }).then(f); o.cola = p; return p.finally(() => { o.guardando--; }); };

  const Disco = {
    nube: false, regs: new Map(), db: null, tipos: 'image/*', maximo: Infinity, puede: async () => true, vista: o => o.src, original: o => o.src, fuente: async o => o.src,
    abrirBase() { return new Promise(r => { try { const q = indexedDB.open('galeria', 1); q.onupgradeneeded = () => q.result.createObjectStore('obras', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } }); },
    op(modo, f) { return new Promise((r, no) => { if (!this.db) return no(Error('sin almacén')); const t = this.db.transaction('obras', modo), q = f(t.objectStore('obras')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => no(t.error); }); },
    emitir() { this.oye.obras([...this.regs.values()]); },
    async abrir(oye) {
      this.oye = oye; oye.permiso(true); const lee = k => { try { return localStorage.getItem('galeria.' + k); } catch { return null; } }; oye.ajustes(firma({ nombre: lee('nombre'), artista: lee('artista'), mensaje: lee('mensaje'), sinMuestras: lee('sinMuestras') === '1' }));
      this.db = await this.abrirBase(); let v = []; try { v = await this.op('readonly', s => s.getAll()); } catch { }
      for (const r of v) this.regs.set(r.id, { id: r.id, ...limpia(r), blob: r.blob, src: URL.createObjectURL(r.blob) }); this.emitir();
    },
    guardar(o) { return enFila(o, async () => { const r = { id: o.id, ...ficha(o), fecha: o.fecha, blob: o.blob }; await this.op('readwrite', s => s.put(r)); o.sinGuardar = false; this.regs.set(o.id, { ...r, src: o.src }); this.emitir(); }); },
    quitar(o) { return enFila(o, async () => { if (this.regs.has(o.id)) await this.op('readwrite', s => s.delete(o.id)); this.regs.delete(o.id); this.emitir(); }); },
    async ajustar(v) { for (const k in v) localStorage.setItem('galeria.' + k, v[k] === true ? '1' : v[k] || ''); }
  };

  // Un tropiezo pasajero se reintenta una sola vez
  const conReintento = async f => { try { return await f(); } catch (e) { if (!/^(store_)?unavailable$/.test(e?.code)) throw e; await pausa(700 + Math.random() * 600); return f(); } };
  async function miniatura(o, lado = 440, q = .88) {
    const im = await new Promise((r, no) => { const i = new Image(); i.onload = () => r(i); i.onerror = no; i.src = o.src; }), k = Math.min(1, lado / Math.max(im.naturalWidth, im.naturalHeight)); if (k === 1) return null;
    const c = document.createElement('canvas'); c.width = Math.max(1, im.naturalWidth * k); c.height = Math.max(1, im.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/webp', q));
  }
  const Nube = {
    nube: true, tipos: 'image/jpeg,image/png,image/webp,image/gif', maximo: 32 * 1024 * 1024, ultimas: [], quitadas: new Set(), ajustesEnFila: {},
    vista: o => o.mini ? '/_blob/' + o.mini : o.src || '/_blob/' + o.archivo,
    original: o => o.src,
    async fuente(o) { if (o.src) return o.src; const u = '/_blob/' + o.archivo; try { const r = await fetch(u); if (!r.ok) return u; return o.src = URL.createObjectURL(await r.blob()); } catch { return u; } },
    puede() { return this.archivos.then(a => !!a); },
    emitir() { this.oye.obras(this.ultimas.filter(r => !this.quitadas.has(r.id))); },
    async abrir(oye) {
      this.oye = oye; this.archivos = window.claude.use('assets').catch(() => null); this.puede().then(oye.permiso);
      this.db = await window.claude.use('db').catch(() => null); if (!this.db) return oye.fallo('sinDatos');
      const reloj = setTimeout(() => oye.fallo('lento'), 10000), fin = e => { clearTimeout(reloj); oye.fallo(e?.code || 'unavailable'); };
      this.db.collection('obras').onSnapshot(s => { if (!s.metadata.fromCache) clearTimeout(reloj); this.ultimas = s.docs.map(d => ({ id: d.id, ...limpia(d.data()), archivo: clave(d.data().archivo), mini: clave(d.data().mini) })).filter(r => r.archivo); this.emitir(); }, fin);
      this.db.doc('galeria/ajustes').onSnapshot(s => { oye.ajustes(firma(s.exists ? s.data() : {})); }, () => { });
    },
    guardar(o) {
      return enFila(o, async () => {
        if (this.quitadas.has(o.id)) return; const as = await this.archivos; if (!as || !this.db) throw { code: 'not_granted' };
        if (!o.archivo) { if (o.rechazo) throw o.rechazo; try { o.archivo = (await conReintento(() => as.upload(o.blob))).id; } catch (e) { if (/^(unsupported_type|too_large)$/.test(e?.code)) o.rechazo = e; throw e; } }
        if (!o.mini && o.blob) try { const m = await miniatura(o); if (m) o.mini = (await as.upload(m)).id; } catch { }        // sin miniatura la fila usa el original
        await conReintento(() => this.db.doc('obras/' + o.id).set({ ...ficha(o), fecha: o.fecha, archivo: o.archivo, mini: o.mini || '' })); o.sinGuardar = false;
      });
    },
    quitar(o) {
      this.quitadas.add(o.id); this.emitir();
      return enFila(o, async () => { try { if (o.archivo) await conReintento(() => this.db.doc('obras/' + o.id).delete()); } catch (e) { this.quitadas.delete(o.id); this.emitir(); throw e; } const as = await this.archivos; for (const a of [o.archivo, o.mini]) if (a) await as?.delete(a).catch(() => { }); });
    },
    ajustar(v) { return enFila(this.ajustesEnFila, async () => { if (!this.db) throw { code: 'not_granted' }; const ref = this.db.doc('galeria/ajustes'), s = await ref.get(); await (s.exists ? ref.update(v) : ref.set(v)); }); }
  };

  // Web abierta: cualquiera mira; para guardar hay que entrar con la cuenta de la artista. Quien decide es el servidor (supabase/migrations), no esta página.
  const Web = {
    nube: true, web: true, tipos: 'image/jpeg,image/png,image/webp,image/gif', maximo: 32 * 1024 * 1024, ultimas: [], quitadas: new Set(), ajustesEnFila: {}, sesion: null, renovando: null,
    url: r => r ? `${window.GALERIA.url}/storage/v1/object/public/obras/${r}` : '',
    vista(o) { return o.src || this.url(o.mini || o.pared || o.archivo); }, original(o) { return o.blob ? o.src : this.url(o.archivo) || o.src; },
    async fuente(o) { if (o.src) return o.src; const r = await fetch(this.url(o.pared || o.archivo)); if (!r.ok) throw Error('imagen no disponible'); return o.src = URL.createObjectURL(await r.blob()); },
    puede: async () => Web.admin === true,
    recordar(s) { this.sesion = s; try { s ? localStorage.setItem('galeria.sesion', JSON.stringify(s)) : localStorage.removeItem('galeria.sesion'); } catch { } },
    async llave() {
      const s = this.sesion; if (!s) return null; if (s.caduca - Date.now() > 60000) return s.llave;
      return this.renovando ||= this.auth('token?grant_type=refresh_token', { refresh_token: s.renueva }).then(() => this.sesion.llave).catch(e => { if (e.code === 'upstream_auth') { this.recordar(null); this.admin = false; this.oye.permiso(false); } throw e; }).finally(() => { this.renovando = null; });
    },
    async auth(ruta, datos) {
      const r = await this.red('/auth/v1/' + ruta, { method: 'POST', body: JSON.stringify(datos), headers: { 'Content-Type': 'application/json' } }, false), d = await r.json();
      this.recordar({ llave: d.access_token, renueva: d.refresh_token, caduca: Date.now() + (d.expires_in || 3600) * 1000 });
    },
    // Todas las llamadas pasan por aquí, y los fallos salen con los mismos códigos que en los otros almacenes
    async red(ruta, op = {}, firmada = true) {
      const k = firmada ? await this.llave() : null; let r; try { r = await fetch(window.GALERIA.url + ruta, { cache: 'no-store', ...op, headers: { apikey: window.GALERIA.clave, ...(k ? { Authorization: 'Bearer ' + k } : {}), ...op.headers } }); } catch { throw { code: 'unavailable' }; }
      if (r.ok) return r; const d = await r.json().catch(() => ({})), n = +d.statusCode || r.status;
      throw { code: n === 413 ? 'too_large' : n === 415 ? 'unsupported_type' : n === 429 ? 'rate_limited' : n >= 500 ? 'unavailable' : n === 401 || n === 403 || /^(invalid_credentials|refresh_token|session)/.test(d.error_code || '') ? 'upstream_auth' : 'invalid', message: 'Ese formato no se admite. Prueba con JPG, PNG, WebP o GIF.' };
    },
    emitir() { this.oye.obras(this.ultimas.filter(r => !this.quitadas.has(r.id))); },
    async traer() { const v = await (await this.red('/rest/v1/obras?select=*&order=fecha.desc', {}, false)).json(); this.ultimas = v.map(r => ({ id: r.id, ...limpia(r), archivo: ruta(r.archivo), pared: ruta(r.pared), mini: ruta(r.mini) })).filter(r => r.archivo && clave(r.id)); this.emitir(); },
    async quien() { if (!this.sesion) return this.admin = false; return this.admin = await (await this.red('/rest/v1/rpc/soy_admin', { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } })).json() === true; },
    async abrir(oye) {
      this.oye = oye; try { this.sesion = JSON.parse(localStorage.getItem('galeria.sesion')); } catch { }
      this.quien().catch(() => false).then(si => oye.permiso(si === true)); const reloj = setTimeout(() => oye.fallo('lento'), 10000);
      conReintento(() => this.traer()).catch(() => oye.fallo('unavailable')).finally(() => clearTimeout(reloj));
      conReintento(async () => (await this.red('/rest/v1/ajustes?select=*', {}, false)).json()).then(([a = {}]) => oye.ajustes(firma({ ...a, sinMuestras: a.sin_muestras })), () => oye.ajustes(firma({})));
      let vez = Date.now(); addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - vez > 60000) { vez = Date.now(); this.traer().catch(() => { }); } });
    },
    async entrar(correo, clave) { await this.auth('token?grant_type=password', { email: correo, password: clave }); if (await this.quien()) return this.oye.permiso(true); await this.salir(); throw { code: 'not_granted' }; },
    async salir() { await this.red('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => { }); this.recordar(null); this.admin = false; this.oye.permiso(false); },
    async subir(o, nombre, blob) { const r = `${o.id}/${nombre}`; await conReintento(() => this.red('/storage/v1/object/obras/' + r, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' } })); return r; },
    guardar(o) {
      return enFila(o, async () => {
        if (this.quitadas.has(o.id)) return; if (!this.admin) throw { code: 'upstream_auth' };
        if (!o.archivo) o.archivo = await this.subir(o, 'original.' + ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[o.blob.type], o.blob);
        // La pared usa una copia: el original solo viaja cuando alguien lo mira de cerca
        if (o.blob) for (const [k, lado, q] of [['pared', 1800, .92], ['mini', 440, .88]]) if (!o[k]) try { const m = await miniatura(o, lado, q); if (m && m.size < o.blob.size) o[k] = await this.subir(o, k + '.webp', m); } catch { }
        const { luz, tonos, ...resto } = ficha(o), fila = { id: o.id, ...resto, luz: luz || null, tonos: tonos || [], fecha: o.fecha, archivo: o.archivo, pared: o.pared || '', mini: o.mini || '' };
        await conReintento(() => this.red('/rest/v1/obras?on_conflict=id', { method: 'POST', body: JSON.stringify(fila), headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' } })); o.sinGuardar = false;
        this.ultimas = [{ id: o.id, ...limpia(fila), archivo: o.archivo, pared: o.pared || '', mini: o.mini || '' }, ...this.ultimas.filter(r => r.id !== o.id)]; this.emitir();
      });
    },
    quitar(o) {
      this.quitadas.add(o.id); this.emitir();
      return enFila(o, async () => {
        try { if (!this.admin) throw { code: 'upstream_auth' }; const v = await (await conReintento(() => this.red('/rest/v1/obras?id=eq.' + encodeURIComponent(o.id), { method: 'DELETE', headers: { Prefer: 'return=representation' } }))).json(); if (!v.length && !o.sinGuardar && this.ultimas.some(r => r.id === o.id)) throw { code: 'upstream_auth' }; } catch (e) { this.quitadas.delete(o.id); this.emitir(); throw e; }
        const f = [o.archivo, o.pared, o.mini].filter(Boolean); if (f.length) await this.red('/storage/v1/object/obras', { method: 'DELETE', body: JSON.stringify({ prefixes: f }), headers: { 'Content-Type': 'application/json' } }).catch(() => { });
      });
    },
    // Sin permiso, la base de datos no da error: cambia cero filas. Por eso se cuenta
    ajustar(v) { return enFila(this.ajustesEnFila, async () => { const { sinMuestras, ...r } = v; if (sinMuestras !== undefined) r.sin_muestras = sinMuestras; const d = await (await conReintento(() => this.red('/rest/v1/ajustes?unica=is.true', { method: 'PATCH', body: JSON.stringify(r), headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' } }))).json(); if (!d.length) throw { code: 'upstream_auth' }; }); }
  };

  return Object.assign(window.claude?.use ? Nube : window.GALERIA?.url ? Web : Disco, { CAMPOS });
})();
