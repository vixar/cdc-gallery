/* La sala: pared de yeso, mural y suelo pintados con luz (WebGL 2).
   La obra NO pasa por aquí: se muestra como imagen original. Aquí solo se calcula
   la luz que el cuadro arroja sobre lo que lo rodea. */
const Sala = (() => {
  const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 res,luz;uniform float dpr,piso,prog,on,radio;uniform vec3 kel;
uniform vec3 muro[2],mural[2],acento[2],suelo[2];uniform vec4 marco[2];uniform float est[2],sem[2];uniform vec3 E[32];uniform sampler2D T0,T1;
float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*no(p);p=p*2.03+17.;a*=.5;}return s/.9375;}
float yeso(vec2 p){return fb(p/80.)*1.5+fb(p/vec2(19.,12.))*.5+no(p/2.7)*.05;}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float caja(vec2 p,vec4 m,float r){vec2 d=abs(p-m.xy-m.zw*.5)-m.zw*.5+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}

// --- un lenguaje de mural por cada tipo de obra ---
float trazo(vec2 q,vec2 c,float a,float l,float w,float s){vec2 u=ro(a)*(q-c);u.y+=.045*sin(u.x*2.4+s*6.);
  float b=no(vec2(u.y*30.,u.x*.8+s*31.))*.55+no(vec2(u.y*105.,u.x*2.+s*7.))*.45;
  float lado=smoothstep(0.,.02,w*(.88+.2*no(vec2(u.x*2.6,s*9.)))-abs(u.y)+(b-.5)*.05),fin=smoothstep(0.,.03,l-abs(u.x)+(b-.62)*.42);
  return lado*fin*mix(1.,smoothstep(.0,.16,b-.62*smoothstep(.25,1.05,u.x/l)),.95);}
float mancha(vec2 q,vec2 c,float r,float s){return r-length(q-c)-(fb(q*2.4+s*10.)*.6+fb(q*8.+s)*.14-.34)*r;}
float hoja(vec2 q,vec2 c,float r,float n,float g){vec2 u=q-c;float a=atan(u.y,u.x)+g;return r*(.5+.5*pow(abs(cos(a*n*.5)),.55))-length(u);}
vec3 pintura(vec2 p,int k,float gr){
  vec4 m=marco[k];vec2 q=(p-m.xy-m.zw*.5)/radio;float s=sem[k],e=est[k];vec3 c=muro[k],M=mural[k],A=acento[k];
  if(e<.5){float z=fb(p/vec2(90.,7.));
    c=mix(c,M*(.88+.3*z),trazo(q,vec2(.66,-.5),.1,1.42,.42,s));c=mix(c,M*(.72+.3*z),trazo(q,vec2(.7,.3),.13,1.4,.38,s+.37));
    c=mix(c,A*(.85+.3*z),trazo(q,vec2(.2,.93),.04,1.15,.085,s+.71));}
  else if(e<1.5){float w=1.5/radio;c=mix(c,M,smoothstep(w,-w,length(q-vec2(.6,-.3))-.74));
    vec2 t=q-vec2(.86,.98);c=mix(c,A,smoothstep(w,-w,max(length(t)-.62,t.y)));
    vec2 g=q-vec2(-.74,-1.02);float d=length(g);c=mix(c,A,smoothstep(w,-w,d-.1));for(int i=0;i<3;i++)c=mix(c,mix(M,muro[k],.25),smoothstep(w,-w,abs(d-.19-.09*float(i))-.018));}
  else if(e<2.5){for(int i=0;i<4;i++){float f=float(i);vec2 z=i==0?vec2(.44,-.4):i==1?vec2(-.34,.12):i==2?vec2(.95,.34):vec2(-.62,-.62);float d=mancha(q,z,i<2?.78:.42,s+f*.31),a=smoothstep(0.,.018,d)*(.62+.3*smoothstep(.1,0.,d)+.24*(fb(q*3.+f)-.5));c=mix(c,(i==2?mix(A,muro[k],.55):M)*(1.-.16*smoothstep(.05,0.,d)),clamp(a,0.,1.));}}
  else if(e<3.5){for(int i=0;i<5;i++){float f=float(i);vec2 z=i==0?vec2(.52,-.52):i==1?vec2(1.02,.28):i==2?vec2(-.52,.5):i==3?vec2(1.42,-.62):vec2(-.62,-.74);float r=i<2?.62:.36,n=i<2?13.:9.,w=1.5/radio;
      c*=1.-.3*smoothstep(-.02,.03,hoja(q-vec2(.012,.022),z,r,n,f+s));vec3 h=i==1?A:i==3?mix(M,muro[k]*1.2,.6):M;c=mix(c,h,smoothstep(-w,w,hoja(q,z,r,n,f+s)));}}
  else{float r=length(q*vec2(.94,1.)),b=r*10.5+fb(q*1.7+s)*2.2,i=floor(b),f=abs(fract(b)-.5),a=atan(q.y,q.x);float t=a*(2.+floor(i*.5))+i*2.4+s*9.,g=smoothstep(.43,.3,f+.1*no(q*26.))*smoothstep(-.5,-.2,sin(t));
    c=mix(c,mix(muro[k]*.62,M*1.15,ha(vec2(i,s))),g*.86*smoothstep(1.9,.5,r));
    vec2 z=q*2.6,id=floor(z),v=fract(z)-.5-(vec2(ha(id+s),ha(id+9.+s))-.5)*.6;float h=ha(id+3.7+s),d=length(v);if(h>.72)c=mix(c,A,smoothstep(.05,.03,d)+.22*smoothstep(.2,.0,d));}
  return c*(.97+.06*gr);}
// cada zona del cuadro es una lámpara: el lado azul da luz azul; el naranja, naranja
vec3 rebote(vec2 p,int k){vec3 s=vec3(0);vec4 m=marco[k];float h=max(m.z,m.w)*.3;for(int i=0;i<16;i++){vec2 d=(p-m.xy-m.zw*(vec2(i%4,i/4)+.5)/4.)/h;s+=E[k*16+i]/pow(1.+dot(d,d),1.3);}return s*.24;}
vec3 obra(vec2 u,int k,float l){return pow(k==0?textureLod(T0,u,l).rgb:textureLod(T1,u,l).rgb,vec3(2.2));}

vec3 escena(vec2 p,int k,vec2 gd,float gr){
  vec4 m=marco[k];vec2 c=m.xy+m.zw*.5,foco=c+luz*vec2(.16,.12);vec3 col;
  if(p.y<piso){
    vec3 al=pintura(p,k,gr);float zoc=smoothstep(piso-14.,piso-13.,p.y);al=mix(al,mix(muro[k],vec3(1.),.22),zoc);
    vec2 d=(p-foco-vec2(0.,radio*.08))/(radio*vec2(1.25,.98)),ld=normalize(vec2(foco.x,-radio*.35)-p);float pool=exp(-dot(d,d)*.85);
    float rel=dot(gd,ld)*(1.-zoc);vec2 off=vec2(-luz.x*.045,16.+12.*(1.-luz.y/radio));
    float so=.5*(1.-smoothstep(-22.,40.,caja(p-off,m,4.)))+.3*(1.-smoothstep(-4.,12.,caja(p-off*.3,m,2.)));
    float dir=(.7+.42*pool)*(1.+rel*1.5)*(1.-so);vec3 R=rebote(p,k);vec2 rd=normalize(c-p+.01);
    vec3 L=kel*mix(.03,dir,on)+R*(1.+dot(gd,rd)*1.8)*mix(1.75-1.38*dot(muro[k],vec3(.2126,.7152,.0722)),.24,on)*(1.-so*.4);
    col=al*L+R*R*mix(.12,.02,on);
    col*=1.-.5*(1.-on)*(1.-smoothstep(10.,150.,p.y));   // a oscuras, el techo queda en sombra
    col*=1.-.55*smoothstep(piso-16.,piso-13.,p.y)*(1.-smoothstep(piso-14.,piso-12.5,p.y));
  }else{
    float y=p.y-piso,f=y/(res.y/dpr-piso),n=fb(vec2(p.x/150.,y/20.)),br=no(vec2(p.x/4.,y/1.6));
    float lum=(.62+.34*exp(-pow((p.x-foco.x)/(radio*1.25),2.))*(1.-.5*f));vec3 R=rebote(vec2(p.x,piso-60.-y*.4),k);
    col=suelo[k]*(.88+.2*n+.05*br)*(kel*mix(.035,lum,on)+R*mix(1.5,.35,on));
    col=mix(col,muro[k]*kel*mix(.03,lum,on),.1*(1.-f)*(1.-f));
    vec2 q=vec2(p.x+(no(vec2(p.x/40.,y/5.))-.5)*(6.+16.*f),piso-y*2.5),u=(q-m.xy)/m.zw,e=smoothstep(vec2(-.03),vec2(.04),u)*smoothstep(vec2(1.03),vec2(.96),u);
    col=mix(col,obra(clamp(u,0.,1.),k,2.2+3.*f)*.2,.62*e.x*e.y*(1.-.75*f)*mix(.8,1.,on));
    col*=1.-.45*exp(-y/7.);
  }
  vec2 v=p/(res/dpr)-.5;return col*(1.-.34*dot(v,v));}

void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr;float g0=yeso(p);vec2 gd=vec2(yeso(p+vec2(1.6,0.)),yeso(p+vec2(0.,1.6)))-g0;
  vec3 c=escena(p,1,gd,g0);
  if(prog<1.){vec4 m=marco[1];float f=max(0.,caja(p,m,0.))/(length(res/dpr)*.74),n=fb(p/105.+sem[1]*9.)*.3+fb(p/17.)*.05,x=prog*1.38-.02-f-n*smoothstep(0.,.1,f+prog*.3),k=smoothstep(0.,.006,x);
    c=mix(escena(p,0,gd,g0),c,k);c*=1.-.28*k*smoothstep(.022,0.,x)*(1.-smoothstep(.85,1.,prog));}
  c=mix(c,1.-exp(-c*1.25),smoothstep(.7,1.3,max(c.r,max(c.g,c.b))));
  c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));o=vec4(c+(ha(gl_FragCoord.xy*.71)-.5)/180.,1.);}`;

  const IDX = { gestual: 0, geometrico: 1, acuarela: 2, recorte: 3, nocturno: 4 };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let gl, U = {}, cv, dpr = 1, raf = 0, A = null, B = null, ini = 0, dura = 1700, prog = 1, piso = 0, on = 1, onT = 1, antes = 0, seguido = false, encendida = false;
  const luz = [0, 0], luzT = [0, 0], kel = [1, 1, 1], kelT = [1, 1, 1];

  function init(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    // Preparar la luz puede tardar segundos la primera vez: se hace de fondo y, mientras, la sala se ve con color plano
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram(), vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS), aparte = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); cv.addEventListener('webglcontextlost', () => { gl = null; cv.hidden = true; });
    const lista = () => {
      if (!gl) return; if (aparte && !gl.getProgramParameter(pr, aparte.COMPLETION_STATUS_KHR)) return setTimeout(lista, 40);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('Sala sin WebGL:', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr)); gl = null; return; }
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['res', 'luz', 'dpr', 'piso', 'prog', 'on', 'radio', 'kel', 'muro', 'mural', 'acento', 'suelo', 'marco', 'est', 'sem', 'E', 'T0', 'T1']) U[n] = gl.getUniformLocation(pr, n);
      gl.uniform1i(U.T0, 0); gl.uniform1i(U.T1, 1); encendida = true; if (performance.now() - t0 > 900) prog = 1; document.documentElement.classList.add('con-luz'); pedir();
    };
    setTimeout(lista, 0); return true;
  }
  function textura(fuente) {
    if (!gl) return null; const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(fuente, 0, 0, 256, 256);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); return t;
  }
  const escena = (tema, an, tex, marco, sem) => ({ muro: tema.muro.lin, mural: tema.mural.lin, acento: tema.acento.lin, suelo: tema.piso.lin, est: IDX[tema.estilo], E: an.luz, tex, marco, sem });
  const YESO = m => ({ muro: [.72, .7, .66], mural: [.72, .7, .66], acento: [.6, .58, .55], suelo: [.3, .29, .27], est: 0, E: new Float32Array(48), tex: null, marco: m, sem: 0 });

  function colgar(e, { espera = 0, ya = false } = {}) { A = B || YESO(e.marco); B = e; if (!A.tex) A.tex = e.tex; ya = ya || quieto.matches; prog = ya ? 1 : 0; ini = performance.now() + espera; pedir(); }
  function medir(m, p) { const r = cv.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 1.5, 2600 / r.width); const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } piso = p; if (B && m) B.marco = m; pedir(); }
  function pedir() { if (gl && !raf) raf = requestAnimationFrame(pintar); }
  function pintar(t) {
    raf = 0; if (!gl || !encendida || !B || !cv.clientWidth) return;   // con el panel abierto la sala no se dibuja
    let sigue = false; const dt = Math.max(8, t - antes > 400 && !seguido ? 16 : t - antes), hacia = k => quieto.matches ? 1 : 1 - Math.exp(-dt * k); antes = t;
    if (prog < 1) { const x = Math.max(0, Math.min(1, (t - ini) / dura)); prog = x >= 1 ? 1 : x * x * (3 - 2 * x); sigue = true; }
    const v = hacia(.0055); for (const [x, y, n] of [[luz, luzT, 2], [kel, kelT, 3]]) for (let i = 0; i < n; i++) { const d = y[i] - x[i]; x[i] += d * v; if (Math.abs(d) > (n === 2 ? .3 : .002)) sigue = true; else x[i] = y[i]; }
    { const d = onT - on; on += d * hacia(.0045); if (Math.abs(d) > .003) sigue = true; else on = onT; }
    const W = cv.width / dpr, dos = n => [...A[n], ...B[n]]; gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.res, cv.width, cv.height); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.piso, piso); gl.uniform1f(U.prog, prog); gl.uniform1f(U.on, on); gl.uniform1f(U.radio, Math.max(230, Math.min(W * .44, piso * .6))); gl.uniform2f(U.luz, ...luz); gl.uniform3f(U.kel, ...kel);
    for (const n of ['muro', 'mural', 'acento', 'suelo']) gl.uniform3fv(U[n], dos(n)); gl.uniform4fv(U.marco, dos('marco')); gl.uniform1fv(U.est, [A.est, B.est]); gl.uniform1fv(U.sem, [A.sem, B.sem]); gl.uniform3fv(U.E, [...A.E, ...B.E]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3); seguido = sigue; if (sigue) pedir();
  }
  return { init, textura, escena, colgar, medir, get activo() { return !!gl; },
    mirar(x, y) { luzT[0] = x; luzT[1] = y; pedir(); }, temperatura(v) { kelT.splice(0, 3, ...v); pedir(); }, encender(v) { onT = v ? 1 : 0; pedir(); } };
})();
