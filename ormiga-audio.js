export function attachDictation({form,input,status,getLanguage}){
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  const button=document.createElement('button');button.type='button';button.className='audio-button';button.textContent='Dictar';
  button.setAttribute('aria-label','Dictar una pregunta con el micrófono');button.setAttribute('aria-pressed','false');
  form.insertBefore(button,form.lastElementChild);
  let recognition=null,consented=false;
  const reset=()=>{button.textContent='Dictar';button.setAttribute('aria-pressed','false');recognition=null};
  const stop=()=>{if(recognition){try{recognition.abort()}catch{}reset()}};
  if(!Recognition){button.disabled=true;button.title='Tu navegador no admite reconocimiento de voz';return stop}
  button.addEventListener('click',()=>{
    if(recognition){recognition.stop();return}
    if(!consented){
      if(!confirm('El navegador puede enviar tu voz a un servicio de reconocimiento externo. ¿Quieres activar el micrófono para dictar?'))return;
      consented=true;
    }
    const instance=new Recognition();recognition=instance;
    instance.lang=({es:'es-AR',en:'en-US',pt:'pt-BR'})[getLanguage()]||'es-AR';
    instance.continuous=false;instance.interimResults=false;
    instance.onresult=event=>{
      let text='';
      for(let i=event.resultIndex;i<event.results.length;i++)if(event.results[i].isFinal)text+=event.results[i][0].transcript;
      if(text){input.value=(input.value.trim()+' '+text.trim()).trim().slice(0,input.maxLength);input.focus();status.textContent='Transcripción lista. Revísala antes de enviarla.'}
    };
    instance.onerror=event=>{status.textContent=event.error==='not-allowed'?'No se concedió permiso al micrófono.':'No se pudo reconocer la voz. Intenta nuevamente.'};
    instance.onend=()=>{if(recognition===instance)reset()};
    try{instance.start();button.textContent='Detener';button.setAttribute('aria-pressed','true');status.textContent='Escuchando…'}
    catch{reset();status.textContent='No se pudo iniciar el micrófono.'}
  });
  return stop;
}
export function addReadAloud(container,text,language){
  if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window))return;
  const button=document.createElement('button');button.type='button';button.className='audio-read';button.textContent='Escuchar';
  let speaking=false;
  const reset=()=>{speaking=false;button.textContent='Escuchar';button.setAttribute('aria-pressed','false')};
  button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>{
    if(speaking){speechSynthesis.cancel();reset();return}
    speechSynthesis.cancel();
    const speech=new SpeechSynthesisUtterance(text);speech.lang=({es:'es-AR',en:'en-US',pt:'pt-BR'})[language()]||'es-AR';
    speech.onend=reset;speech.onerror=reset;speaking=true;button.textContent='Detener lectura';button.setAttribute('aria-pressed','true');
    speechSynthesis.speak(speech);
  });
  container.append(button);
}
