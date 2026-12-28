/* Atualizar o identificador a cada alteração dos arquivos essenciais.
 * A instalação é atômica: qualquer falha impede a ativação da nova versão.
 * Não apagar o cache anterior até confirmar todos os itens da nova versão.
 */
const CACHE = 'peregrino-guia-v24';
const REQUIRED = [
  "index.html",
  "portal-offline.html",
  "resumo-emergencia.html",
  "modo-caminhada.html",
  "dicas-do-peregrino.html",
  "diario-do-peregrino.html",
  "sementes-de-reflexao.html",
  "visitor-essentials.html",
  "boas-praticas-acolhimento.html",
  "catalogo.html",
  "croqui-digital.html",
  "ficha-individual.html",
  "pomar-no-caminho.html",
  "sintonia-do-peregrino.html",
  "menu-pomar.js",
  "dados-plantas.js",
  "idiomas.js",
  "estatisticas.js",
  "offline-pomar.js",
  "arvore_pomar_aprovada.png",
  "amigo-peregrino.webp",
  "amigo-peregrino-icone.webp",
  "peregrino-icon.svg",
  "caminhada-icon.svg",
  "manifest-pomar.webmanifest",
  "manifest-caminhada.webmanifest",
  "manifest-peregrino.json",
  "nova foto aerea.jpeg"
].map(p=>new URL(p,self.registration.scope).href);
const REQUIRED_SET = new Set(REQUIRED);
async function inspect(cache) {
  const results = await Promise.all(REQUIRED.map(async key=>{
    const response=await cache.match(key);
    return response && response.ok;
  }));
  return {version:CACHE,total:REQUIRED.length,present:results.filter(Boolean).length,complete:results.every(Boolean)};
}
self.addEventListener('install', event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try {
      await cache.addAll(REQUIRED.map(url=>new Request(url,{cache:'reload'})));
      if(!(await inspect(cache)).complete) throw new Error('Cache incompleto');
    } catch(error) {
      await caches.delete(CACHE);
      throw error;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{
    const current=await caches.open(CACHE);
    if((await inspect(current)).complete) {
      // Conservar uma versão anterior para recuperação, sem misturar seus arquivos com a versão ativa.
      const previous=(await caches.keys()).filter(k=>/^peregrino-guia-v\d+$/.test(k)&&k!==CACHE).sort((a,b)=>Number(b.split('v').pop())-Number(a.split('v').pop()));
      await Promise.all(previous.slice(1).map(k=>caches.delete(k)));
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event=>{
  if(event.data?.type!=='POMAR_OFFLINE_STATUS'||!event.ports[0])return;
  event.waitUntil((async()=>{
    try{event.ports[0].postMessage(await inspect(await caches.open(CACHE)))}
    catch{event.ports[0].postMessage({version:CACHE,total:REQUIRED.length,present:0,complete:false})}
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  const scope=new URL(self.registration.scope);
  if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  // Os parâmetros da ficha e da versão de scripts não mudam o arquivo estático.
  const canonical=url.pathname===scope.pathname?new URL('index.html',scope).href:new URL(url.pathname,url.origin).href;
  if(!REQUIRED_SET.has(canonical))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),request.mode==='navigate'?4500:3500);
    try {
      const response=await fetch(request,{signal:controller.signal,cache:'no-cache'});
      if(response.ok){
        try{await cache.put(canonical,response.clone())}catch{/* acesso online ainda funciona se o armazenamento estiver cheio */}
        return response;
      }
      return await cache.match(canonical)||response;
    } catch {
      const stored=await cache.match(canonical);
      if(stored)return stored;
      if(request.mode==='navigate')return new Response('Conteúdo indisponível offline. Abra com internet antes de sair.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      return Response.error();
    } finally{clearTimeout(timer)}
  })());
});
