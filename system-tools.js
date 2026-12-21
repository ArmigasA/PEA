import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {collection,doc,getDoc,getDocs,query,where,limit,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {loadCatalog,loadCollection,tiers} from './collectibles.js';
import {isAuthorizedDeveloper,OWNER_UID} from './developer-access.js';
import {insertEditorBlock} from './editor-format.js';
import {canonicalLink} from './svl-utils.js';

const $=id=>document.getElementById(id);
let allowed=false, catalog=new Map(), savedRange=null;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function audit(batch,action,fields={}){
  batch.set(doc(collection(db,'systemAudit')),{actorUid:auth.currentUser.uid,action,...fields,createdAt:serverTimestamp()});
}
function status(node,message){node.textContent=message}
function field(label,control){const wrap=el('label',label,'system-tool-field');wrap.append(control);return wrap}
function input(type,placeholder,max){const n=el('input');n.type=type;n.placeholder=placeholder||'';if(max)n.maxLength=max;return n}
function button(text,fn){const b=el('button',text,'secondary-system-button');b.type='button';b.addEventListener('click',fn);return b}
function select(values){const s=el('select');for(const value of values){const o=el('option',value);o.value=value;s.append(o)}return s}
async function refreshCatalog(){catalog=await loadCatalog()}
function panel(title){const p=el('section','','system-tool-panel');p.append(el('h3',title));return p}

async function manageCollectibles(){
  if(!allowed)return;
  const target=$('target-uid-display')?.textContent.trim()||'';
  if(!target||target==='—')return;
  const host=$('user-action-panel');host.hidden=false;host.replaceChildren();
  const p=panel('Logros, títulos y rango visual'),msg=el('p');p.append(msg);host.append(p);status(msg,'Cargando coleccionables…');
  try{
    await refreshCatalog();const [grants,profile]=await Promise.all([loadCollection(target),getDoc(doc(db,'publicProfiles',target))]);
    if(!profile.exists())throw Error('El perfil seleccionado ya no existe.');
    const isDeveloper=profile.data().rank==='Equipo de Desarrollo'&&profile.data().developerBadge===true;
    if(!allowed||!p.isConnected)return;
    status(msg,'Los rangos visuales no conceden permisos administrativos.');
    const checks={achievement:[],title:[]};
    for(const kind of ['achievement','title']){
      const group=el('fieldset');group.append(el('legend',kind==='achievement'?'Logros':'Títulos'));
      for(const item of catalog.values())if(item.kind===kind){
        const box=input('checkbox');box.checked=(kind==='achievement'?grants.achievementIds||[]:grants.titleIds||[]).includes(item.id);
        if((item.exclusive&&!isDeveloper)||item.id==='administrator'){
          if(item.id==='administrator')box.checked=target===OWNER_UID;
          else box.checked=false;
          box.disabled=true;
        }
        const label=el('label','','system-tool-check');label.append(box,document.createTextNode(item.name));group.append(label);checks[kind].push([item.id,box]);
      }p.append(group);
    }
    const rank=select(['Sin rango visual']);rank.options[0].value='';
    for(const item of catalog.values())if(item.kind==='rank'){const option=el('option',item.name);option.value=item.id;rank.append(option)}
    rank.value=grants.rankId||'';p.append(field('Rango visual personalizado',rank));
    p.append(button('GUARDAR LOGROS Y TÍTULOS',async()=>{
      if(!allowed)return;
      try{
        const batch=writeBatch(db),ids=kind=>checks[kind].filter(([,box])=>box.checked).map(([id])=>id);
        batch.set(doc(db,'userCollectibles',target),{achievementIds:ids('achievement'),titleIds:ids('title'),rankId:rank.value,updatedAt:serverTimestamp()});
        audit(batch,'set_collectibles',{targetUid:target});await batch.commit();status(msg,'Cambios guardados.');
      }catch(error){status(msg,'No se pudo guardar: '+(error.code||error.message))}
    }));
  }catch(error){status(msg,'No se pudo cargar: '+(error.code||error.message))}
}
function installUserTools(){
  const menu=$('user-more-options');if(!menu)return;
  const option=el('option','Agregar o quitar logros y títulos');option.value='collectibles';menu.append(option);
  const roleOption=el('option','Acceso de desarrollador');roleOption.value='developer-access';menu.append(roleOption);
  menu.addEventListener('change',()=>{
    if(menu.value==='collectibles')queueMicrotask(manageCollectibles);
    if(menu.value==='developer-access')queueMicrotask(manageDeveloper);
  });
  const host=$('system-users'),cleanup=el('div','','system-tool-panel'),message=el('p');
  cleanup.append(button('MIGRAR RANGOS ANTIGUOS',async()=>{
    if(!allowed||!confirm('¿Convertir los perfiles con el rango retirado al rango Usuario?'))return;
    try{
      let count=0;
      while(allowed){
        const snap=await getDocs(query(collection(db,'publicProfiles'),where('rank','==','GOB'),limit(100)));
        if(snap.empty)break;
        const batch=writeBatch(db);
        for(const item of snap.docs){batch.update(item.ref,{rank:'Usuario',developerBadge:false,badges:[],updatedAt:serverTimestamp()});audit(batch,'set_rank',{targetUid:item.id})}
        await batch.commit();count+=snap.size;
      }
      status(message,'Perfiles migrados: '+count+'.');
    }catch(error){status(message,'No se pudo completar la migración: '+(error.code||error.message))}
  }),message);
  host.append(cleanup);
}
async function manageDeveloper(){
  if(!allowed)return;
  const uid=$('target-uid-display').textContent.trim(),host=$('user-action-panel');
  host.hidden=false;host.replaceChildren();
  const p=panel('Acceso de desarrollador'),msg=el('p');p.append(msg);host.append(p);
  if(!uid||uid===OWNER_UID||uid===auth.currentUser?.uid){status(msg,'La cuenta original y tu propia cuenta están protegidas.');return}
  try{
    const [profile,role]=await Promise.all([getDoc(doc(db,'publicProfiles',uid)),getDoc(doc(db,'adminRoles',uid))]);
    if(!profile.exists()||!p.isConnected){status(msg,'El perfil no está disponible.');return}
    const active=role.exists()&&role.data().role==='developer'&&role.data().active===true;
    status(msg,active?'Esta cuenta tiene acceso a SYSTEM.':'Esta cuenta no tiene acceso a SYSTEM.');
    p.append(button(active?'REVOCAR ACCESO':'OTORGAR ACCESO',async()=>{
      if(!allowed||!confirm(active?'¿Revocar el acceso a SYSTEM?':'¿Otorgar acceso administrativo completo a esta cuenta?'))return;
      try{
        const batch=writeBatch(db);
        batch.set(doc(db,'adminRoles',uid),{role:'developer',active:!active,updatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
        batch.update(doc(db,'publicProfiles',uid),{rank:active?'Usuario':'Equipo de Desarrollo',developerBadge:!active,badges:active?[]:['developer'],updatedAt:serverTimestamp()});
        audit(batch,'set_rank',{targetUid:uid});await batch.commit();
        status(msg,'Permiso actualizado. Vuelve a seleccionar la cuenta para continuar.');p.querySelector('button').disabled=true;
      }catch(error){status(msg,'No se pudo actualizar: '+(error.code||error.message))}
    }));
  }catch(error){status(msg,'No se pudo consultar el acceso: '+(error.code||error.message))}
}

function installBuilder(){
  const host=$('system-editor');if(!host)return;
  const p=panel('Herramientas de inserción'),kind=select(['Tarjeta de borde','Tarjeta rellena','Tarjeta de acento','Tarjeta destacada','Botón principal','Botón secundario','Botón de contorno','Artículo educativo','Actividad interactiva','Crear rango','Crear título','Crear logro']);
  const choices=[...kind.options];
  for(const [label,from,to] of [['Elementos',0,7],['Educar',7,9],['Extras',9,12]]){
    const group=el('optgroup');group.label=label;group.append(...choices.slice(from,to));kind.append(group);
  }
  const title=input('text','Título o nombre',80),body=el('textarea'),url=input('url','https://…'),image=input('file'),tier=select(tiers),msg=el('p');
  body.maxLength=3000;body.rows=4;image.accept='image/png,image/jpeg,image/webp';
  const imageField=field('Imagen opcional, hasta 110 KB',image);
  p.append(field('Tipo de elemento',kind),field('Título',title),field('Texto o respuesta de la actividad',body),field('Enlace del botón',url),imageField,field('Categoría del coleccionable',tier));
  function sync(){
    const custom=kind.selectedIndex>=9;
    imageField.hidden=!custom;url.parentElement.hidden=!(kind.selectedIndex>=4&&kind.selectedIndex<=6);tier.parentElement.hidden=!custom;
    const previous=tier.value;
    tier.replaceChildren(...tiers.filter(value=>kind.selectedIndex!==10||value!=='Mítico').map(value=>new Option(value,value)));
    if([...tier.options].some(option=>option.value===previous))tier.value=previous;
  }
  kind.addEventListener('change',sync);sync();
  const tools=$('editor-insert-tools');
  const upload=$('editor-image')?.closest('label');
  if(upload)p.append(upload);
  p.hidden=true;
  const groups=[...kind.querySelectorAll('optgroup')];
  tools?.querySelectorAll('[data-insert-group]').forEach(b=>b.addEventListener('click',()=>{
    const index=Number(b.dataset.insertGroup),wasOpen=!p.hidden&&p.dataset.group===String(index);
    p.hidden=wasOpen;p.dataset.group=String(index);
    tools.querySelectorAll('button').forEach(x=>x.setAttribute('aria-expanded',String(!wasOpen&&x===b)));
    if(wasOpen)return;
    groups.forEach((g,i)=>g.hidden=i!==index);
    kind.selectedIndex=[0,7,9][index];if(upload)upload.hidden=index!==0;sync();
  }));
  const editor=$('visual-editor'),code=$('code-editor');
  document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&editor.contains(s.anchorNode)&&editor.contains(s.focusNode))savedRange=s.getRangeAt(0).cloneRange()});
  async function readImage(file){
    if(!file)return '';
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>110000)throw Error('La imagen debe ser PNG, JPEG o WebP de hasta 110 KB.');
    return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
  }
  p.append(button('CREAR O INSERTAR',async()=>{
    if(!allowed)return;
    try{
      const name=title.value.trim(),description=body.value.trim(),i=kind.selectedIndex;
      if(!name)throw Error('Escribe un título.');
      if(i>=9){
        const imageData=await readImage(image.files[0]),batch=writeBatch(db),id=crypto.randomUUID();
        if(description.length>500)throw Error('La descripción admite hasta 500 caracteres.');
        batch.set(doc(db,'collectibleCatalog',id),{kind:['rank','title','achievement'][i-9],name,description,tier:tier.value,image:imageData,exclusive:false,updatedAt:serverTimestamp()});
        audit(batch,'manage_catalog');await batch.commit();await refreshCatalog();status(msg,'Coleccionable creado.');return;
      }
      if($('published-state').textContent.includes('SIN PÁGINA ABIERTA'))throw Error('Abre primero una página en el editor.');
      let node;
      if(i<4){node=el('article','','editor-card editor-card-'+['outline','filled','accent','feature'][i]);node.append(el('h3',name),el('p',description))}
      else if(i<7){
        const link=new URL(url.value,document.baseURI);
        if(!['https:','http:'].includes(link.protocol)||link.username||link.password||!url.value.trim())throw Error('Escribe un enlace HTTP o HTTPS válido.');
        node=el('a',name,'button editor-link editor-link-'+['primary','secondary','outline'][i-4]);node.href=link.href;
      }else if(i===7){node=el('article','','educational-article');node.append(el('h2',name),el('p',description))}
      else{node=el('details','','learning-activity');node.append(el('summary',name),el('p',description))}
      if(!editor.hidden){
        editor.focus();const selection=getSelection();
          if(savedRange&&editor.contains(savedRange.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(savedRange);insertEditorBlock(editor,savedRange,node)}
          else editor.append(node);
        editor.dispatchEvent(new Event('input',{bubbles:true}));
      }else{code.setRangeText(node.outerHTML,code.selectionStart,code.selectionEnd,'end');code.dispatchEvent(new Event('input',{bubbles:true}))}
      status(msg,'Elemento insertado en el borrador.');
    }catch(error){status(msg,error.message||'No se pudo crear el elemento.')}
  }),msg);
  tools?.closest('.system-toolbar')?.insertAdjacentElement('afterend',p);
}

function installLinks(){
  const host=$('system-security');if(!host)return;
  const p=panel('Enlaces verificados por el equipo'),url=input('url','https://ejemplo.org',2048),msg=el('p'),list=el('div');
  async function refresh(){
    const snap=await getDocs(collection(db,'verifiedLinks'));list.replaceChildren();
    for(const item of snap.docs){const row=el('div','','system-tool-row');row.append(el('span',item.data().url),button('QUITAR',async()=>{
      try{const batch=writeBatch(db);batch.delete(item.ref);audit(batch,'verify_link');await batch.commit();await refresh()}catch(error){status(msg,error.code||error.message)}
    }));list.append(row)}
  }
  p.append(field('URL HTTPS revisada manualmente',url),button('VERIFICAR ENLACE',async()=>{
    if(!allowed)return;
    try{
      const parsed=new URL(url.value);
        const normalized=canonicalLink(url.value);
        if(!normalized||!['https:','mailto:'].includes(parsed.protocol)||parsed.origin===location.origin)throw Error('Usa una URL HTTPS externa o un correo válido.');
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normalized));
      const id=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
      const batch=writeBatch(db);batch.set(doc(db,'verifiedLinks',id),{url:normalized,updatedAt:serverTimestamp()});audit(batch,'verify_link');await batch.commit();
      status(msg,'Enlace marcado como revisado.');await refresh();
    }catch(error){status(msg,error.code||error.message)}
  }),msg,list);host.append(p);
  const observer=new MutationObserver(()=>{if(allowed&&!host.hidden){refresh().catch(()=>{});observer.disconnect()}});
  observer.observe(host,{attributes:true,attributeFilter:['hidden']});
}
onAuthStateChanged(auth,async user=>{
  allowed=!!user&&!user.isAnonymous&&sessionStorage.getItem('pea-system-unlocked')==='true'&&await isAuthorizedDeveloper(user.uid);
  if(allowed&&!$('system-editor')?.querySelector('.system-tool-panel')){installUserTools();installBuilder();installLinks()}
});
