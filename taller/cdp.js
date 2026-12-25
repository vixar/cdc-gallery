const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
module.exports=async function(fn,puerto=9377){
  const perfil=path.join(__dirname,'perfil'+puerto);const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+puerto,'--user-data-dir='+perfil,...(process.env.GPU?['--use-angle='+(process.env.ANGLE||'d3d11'),'--disable-gpu-watchdog','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),'--hide-scrollbars','about:blank'],{stdio:'ignore'});
  const pausa=ms=>new Promise(r=>setTimeout(r,ms));let t;for(let i=0;i<40&&!t;i++){await pausa(250);try{t=(await (await fetch('http://127.0.0.1:'+puerto+'/json')).json()).find(x=>x.type==='page')}catch{}}
  const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const esp=new Map(),errores=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){if(!esp.has(m.id))return;const[r,n]=esp.get(m.id);esp.delete(m.id);m.error?n(Error(m.error.message)):r(m.result)}else if(m.method==='Runtime.exceptionThrown')errores.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method==='Runtime.consoleAPICalled'&&/error|warn/.test(m.params.type))errores.push(m.params.args.map(a=>a.value).join(' '))};
  const s=(method,params={})=>new Promise((r,n)=>{const k=++id,t0=setTimeout(()=>{esp.delete(k);n(Error('sin respuesta en 15 s: '+method+' '+JSON.stringify(params).slice(0,160)))},15000);esp.set(k,[v=>{clearTimeout(t0);r(v)},e=>{clearTimeout(t0);n(e)}]);ws.send(JSON.stringify({id:k,method,params}))});
  await s('Page.enable');await s('Runtime.enable');
  const api={s,pausa,errores,
    tam:(w,h,m=false)=>s('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:m}),
    ir:async u=>{await s('Page.navigate',{url:u});await pausa(2500)},
    js:async x=>{const r=await s('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value},
    foto:async f=>{const r=await s('Page.captureScreenshot',{format:'jpeg',quality:82});fs.writeFileSync(path.join(__dirname,f),Buffer.from(r.data,'base64'))}};
  try{await fn(api)}catch(e){console.log('FALLO',e.message)}finally{if(errores.length)console.log('ERRORES',errores);try{await s('Browser.close')}catch{}p.kill()}
};
