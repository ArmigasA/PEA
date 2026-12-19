export const publicPages=[
  ['index','Inicio','./'],['recursos','Recursos Educativos','recursos/'],
  ['historia','Historia de Anérica','historia/'],['politica','Política','politica/'],
  ['lenguaje','Lengua y lenguaje','lenguaje/'],['matematicas','Matemáticas','matematicas/'],
  ['tecnologia','Tecnología','tecnologia/'],['biologia','Biología y Naturales','biologia/'],
  ['educar','EDU+','educar/'],['info','Información del portal','info/'],
  ['pea','P.E.A','pea/'],['noticias','Noticias','noticias/'],
  ['noticia-pea','Proyecto PEA','noticia-pea/'],['actualizacion','Actualizaciones','actualizacion/'],
  ['creditos','Créditos','creditos/'],['terminos','Términos y Condiciones','terminos/'],
  ['privacidad','Políticas de Privacidad','privacidad/']
];
const helpPages=[
  ['login','Inicio de sesión y registro','login/'],['perfil','Mi perfil','perfil/'],
  ['configuracion','Configuración','configuracion/'],['funciones','Funciones+','funciones/'],
  ['inventario','Inventario','inventario/']
];
export const seedKnowledge=[
  {id:'seed-portal',question:'¿Qué es el PEA?',answer:'El Portal Educativo Amiguense es un proyecto educativo independiente administrado por Development Armiguense Group. Reúne recursos de distintas áreas del conocimiento.',keywords:['portal','pea','proyecto'],sources:['pea'],published:true},
  {id:'seed-login',question:'¿Cómo inicio sesión o me registro?',answer:'Abre Inicio de sesión. Puedes ingresar con tu correo y contraseña, usar Google para iniciar sesión o seleccionar Registrarme para crear una cuenta.',keywords:['cuenta','login','registro','contraseña','google'],sources:['login'],published:true},
  {id:'seed-profile',question:'¿Cómo edito mi perfil?',answer:'Inicia sesión y abre tu perfil. En Sobre mí puedes cambiar tu nombre visible, biografía, imagen y otros datos disponibles.',keywords:['perfil','nombre','foto','biografia','banner'],sources:['perfil'],published:true},
  {id:'seed-settings',question:'¿Cómo cambio la configuración?',answer:'Inicia sesión y entra en Configuración desde tu perfil. Allí puedes ajustar el tema, la tipografía y las preferencias disponibles.',keywords:['ajustes','tema','fuente','notificaciones','configuracion'],sources:['configuracion'],published:true},
  {id:'seed-password',question:'¿Cómo cambio mi contraseña?',answer:'Con tu sesión iniciada, abre Configuración y selecciona Cambiar contraseña. Confirma tu identidad y escribe la nueva contraseña.',keywords:['cambiar','modificar','clave','contraseña','seguridad'],sources:['configuracion'],published:true},
  {id:'seed-recovery',question:'¿Cómo recupero mi contraseña?',answer:'En Inicio de sesión selecciona Recuperar contraseña e introduce el correo de tu cuenta para solicitar las instrucciones.',keywords:['recuperar','restablecer','olvidé','contraseña','clave'],sources:['login'],published:true},
  {id:'seed-effects',question:'¿Dónde activo los efectos?',answer:'Entra a tu perfil y abre Funciones+ para consultar los efectos y ajustes de personalización disponibles para tu cuenta.',keywords:['efectos','kawaii','navidad','personalizar'],sources:['funciones'],published:true},
  {id:'seed-inventory',question:'¿Dónde veo mis logros y títulos?',answer:'Con tu sesión iniciada, abre Inventario para ver los logros y títulos disponibles y tu progreso.',keywords:['insignias','logros','titulos','inventario'],sources:['inventario'],published:true}
];
const staticMap=new Map([...publicPages,...helpPages].map(([id,title,path])=>[id,{id,title,path}]));
export function sourceFor(id,custom=new Map()){
  if(staticMap.has(id))return staticMap.get(id);
  if(typeof id==='string'&&/^custom-[a-z0-9-]{1,48}$/.test(id)&&custom.has(id))return {id,title:custom.get(id),path:'pagina/?id='+encodeURIComponent(id)};
  return null;
}
export const normalize=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const stop=new Set('a al de del el la los las un una unos unas y o en por para que quien quienes como cual cuales cuando donde es son se me mi tu su puedo puedo saber sobre explica explicame dime el lo esta este esto hay fue eran ser del hacer'.split(' '));
const aliases={emperador:['emperadores','emperatriz'],imperio:['imperios','imperial'],historia:['historico','historica'],revolucion:['revoluciones','rebelion'],clave:['contrasena','password'],contrasena:['clave','password'],cambiar:['cambio','modificar','actualizar'],registro:['registrarme','registrar','cuenta'],perfil:['perfiles','profile'],matematicas:['matematica'],lengua:['lenguaje','gramatica'],tecnologia:['tecnologias'],biologia:['naturales']};
function singular(t){return t.length>5&&t.endsWith('es')?t.slice(0,-2):t.length>4&&t.endsWith('s')?t.slice(0,-1):t}
export function tokens(value){return [...new Set(normalize(value).split(' ').filter(x=>x.length>1&&!stop.has(x)).map(singular))]}
export function queryTokens(value){
  const base=tokens(value),expanded=new Set(base);
  for(const word of base)for(const [key,values] of Object.entries(aliases)){
    const group=[key,...values].map(singular);
    if(group.includes(word))group.forEach(x=>expanded.add(x));
  }
  return {base,expanded:[...expanded]};
}
function distanceOne(a,b){
  if(Math.abs(a.length-b.length)>1||a.length<5||b.length<5)return false;
  let i=0,j=0,edits=0;
  while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++edits>1)return false;if(a.length>=b.length)i++;if(b.length>=a.length)j++}
  return edits+(a.length-i)+(b.length-j)<=1;
}
export function rankEntries(question,entries){
  const {base}=queryTokens(question),q=normalize(question);
  if(!base.length)return [];
  return entries.map(entry=>{
    const title=normalize(entry.question||entry.title),titleWords=tokens(title);
    const keyWords=tokens((entry.keywords||[]).join(' ')),bodyWords=tokens(entry.answer);
    const match=(word,list)=>{
      if(list.includes(word))return 1;
      const group=Object.entries(aliases).find(([key,values])=>[key,...values].map(singular).includes(word));
      if(group&&[group[0],...group[1]].map(singular).some(x=>list.includes(x)))return .7;
      return list.some(x=>distanceOne(word,x))?.45:0;
    };
    let score=title===q?12:0,coverage=0;
    for(const word of base){
      const t=match(word,titleWords),k=match(word,keyWords),b=match(word,bodyWords);
      score+=Math.max(t*4,k*3,b*(base.length===1&&word.length>=5?2.6:1.2));if(t||k||b)coverage++;
    }
    score*=coverage/base.length;
    return {entry,score,coverage};
  }).filter(x=>x.score>=2.4&&x.coverage>=Math.max(1,Math.ceil(base.length*.45)))
    .sort((a,b)=>b.score-a.score).slice(0,5);
}
