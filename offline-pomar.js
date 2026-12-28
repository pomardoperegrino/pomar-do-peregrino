/* Confirma os recursos com o service worker ativo, sem abrir caches de versões antigas. */
(()=>{
  const statuses=[...document.querySelectorAll('[data-pomar-offline-status]')];
  const button=document.getElementById('offline-retry');
  let sequence=0;
  function report(message){statuses.forEach(el=>{el.textContent=message})}
  function ask(worker){
    return new Promise((resolve,reject)=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>{channel.port1.close();reject(Error('Sem resposta do service worker'))},4000);
      channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data)};
      try{worker.postMessage({type:'POMAR_OFFLINE_STATUS'},[channel.port2])}
      catch(err){clearTimeout(timer);channel.port1.close();reject(err)}
    });
  }
  async function verify(){
    const id=++sequence;
    if(button)button.disabled=true;
    if(!('serviceWorker'in navigator)){report('Este navegador não oferece preparação offline. Salve os contatos de emergência e o guia em PDF.');if(button)button.disabled=false;return}
    report('Verificando arquivos essenciais para acesso offline…');
    try {
      if(navigator.onLine){try{await navigator.serviceWorker.register('./sw-peregrino.js',{updateViaCache:'none'})}catch{/* uma versão ativa ainda pode servir os arquivos armazenados */}}
      const worker=navigator.serviceWorker.controller;
      if(!worker){if(id===sequence)report('Preparação offline ainda não confirmada. Mantenha a conexão enquanto o site prepara os arquivos e verifique novamente.');return}
      const result=await ask(worker);
      if(id!==sequence)return;
      if(result.complete&&result.present===result.total&&Number.isInteger(result.total)&&result.total>0){
        report(result.present+' de '+result.total+' arquivos essenciais armazenados. Teste o SOS e as páginas em modo avião antes de partir. Fotos externas, mapas, clima e mensagens podem exigir conexão.');
      }else{
        report('Preparação offline incompleta. Abra novamente com internet e verifique antes de sair; use cópias dos contatos e do guia.');
      }
    }catch{
      if(id===sequence)report('Não foi possível confirmar o acesso offline. Verifique a conexão, tente novamente e salve os contatos de emergência.');
    }finally{if(button&&id===sequence)button.disabled=false}
  }
  if(button)button.addEventListener('click',verify);
  if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('controllerchange',verify);
  window.addEventListener('online',verify);
  window.addEventListener('offline',verify);
  verify();
})();
