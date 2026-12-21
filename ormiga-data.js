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
  ['inventario','Inventario','inventario/'],['racha','Mi racha · Beta','racha/'],
  ['lectura','Lecturas y actividades · Beta','lectura/']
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
seedKnowledge.push(
  {id:'seed-resources',question:'¿Dónde encuentro los recursos educativos?',answer:'Abre Recursos Educativos desde el encabezado. Allí encontrarás las materias disponibles y podrás entrar a cada una para consultar sus contenidos.',keywords:['materias','recursos','aprender','secciones'],sources:['recursos'],published:true},
  {id:'seed-history',question:'¿Dónde puedo leer la historia de Anérica?',answer:'En Recursos Educativos, selecciona Historia. Allí se reúne el material sobre Anérica y los antecedentes del Imperio Armiguense. Los nombres y acontecimientos pertenecen al universo ficticio del proyecto.',keywords:['anerica','imperio armiguense','historia','armigas'],sources:['historia'],published:true},
  {id:'seed-empire',question:'¿Qué es un imperio?',answer:'Un imperio es una forma de organización política en la que una autoridad ejerce poder sobre distintos territorios o pueblos. Su organización varía según la época y el contexto. En Historia puedes explorar el ejemplo ficticio del Imperio Armiguense.',keywords:['imperio','emperador','territorio','politica'],sources:['historia','politica'],published:true},
  {id:'seed-language',question:'¿Qué contenidos hay en Lengua?',answer:'En Lengua puedes consultar los materiales de lenguaje, ortografía y lectura que estén publicados. Usa el buscador del portal para localizar un tema concreto.',keywords:['lenguaje','gramatica','ortografia','lectura'],sources:['lenguaje'],published:true},
  {id:'seed-math',question:'¿Dónde aprendo matemáticas?',answer:'En Recursos Educativos, abre Matemáticas para consultar los temas disponibles. El buscador también permite localizar contenidos como aritmética o geometría.',keywords:['matematicas','aritmetica','geometria','algebra','sumas'],sources:['matematicas','recursos'],published:true},
  {id:'seed-tech',question:'¿Dónde están los recursos de tecnología?',answer:'Abre Tecnología desde Recursos Educativos para consultar los materiales publicados sobre informática, programación y robótica.',keywords:['tecnologia','informatica','programacion','robotica','inteligencia artificial'],sources:['tecnologia'],published:true},
  {id:'seed-natural',question:'¿Dónde encuentro biología y ciencias naturales?',answer:'En Recursos Educativos, entra a Naturales o Biología para revisar los contenidos disponibles. También puedes usar los filtros del buscador por tema.',keywords:['naturales','biologia','fisica','quimica','geologia'],sources:['biologia','recursos'],published:true},
  {id:'seed-search',question:'¿Cómo uso el buscador del portal?',answer:'Escribe una palabra o tema en el buscador del encabezado y pulsa Buscar. Puedes usar los filtros por etiquetas para acotar los resultados del portal.',keywords:['buscar','filtros','etiquetas','encontrar','buscador'],sources:['recursos','index'],published:true},
  {id:'seed-news',question:'¿Dónde están las noticias y cómo voto?',answer:'Entra en Noticias y abre la nota que quieras leer. Si tienes una cuenta y la votación está disponible, puedes elegir una opinión al final de la nota y cambiarla después.',keywords:['noticias','votar','votacion','opinion','neutral'],sources:['noticias','noticia-pea'],published:true},
  {id:'seed-updates',question:'¿Dónde veo las últimas actualizaciones?',answer:'Abre Info Web y selecciona Actualizaciones. Las tarjetas se pueden desplegar para leer el registro de cada versión y consultar sus novedades.',keywords:['actualizacion','version','novedades','registro de cambios'],sources:['actualizacion','info'],published:true},
  {id:'seed-privacy',question:'¿Dónde consulto las políticas de privacidad?',answer:'Abre Info Web y selecciona Políticas de Privacidad. Allí se explica el tratamiento de datos y el medio de contacto para consultas.',keywords:['privacidad','privacidad de datos','datos personales','politicas'],sources:['privacidad'],published:true},
  {id:'seed-terms',question:'¿Dónde leo los términos y condiciones?',answer:'En Info Web encontrarás Términos y Condiciones. Te recomendamos leerlos junto con las Políticas de Privacidad.',keywords:['terminos','condiciones','uso','legal'],sources:['terminos','privacidad'],published:true},
  {id:'seed-notifications',question:'¿Cómo veo mis notificaciones?',answer:'Con tu sesión iniciada, abre el botón de notificaciones del encabezado. Allí puedes consultar avisos y marcar las notificaciones como leídas.',keywords:['notificaciones','avisos','leidas','campana'],sources:['configuracion','perfil'],published:true},
  {id:'seed-accessibility',question:'¿Qué opciones de accesibilidad hay?',answer:'Entra a Funciones+ desde tu perfil para consultar las opciones de accesibilidad y personalización disponibles. En Configuración también puedes ajustar la apariencia y la tipografía.',keywords:['accesibilidad','daltonismo','vision','epilepsia','fuente'],sources:['funciones','configuracion'],published:true},
  {id:'seed-language-ui',question:'¿Cómo cambio el idioma del sitio?',answer:'Con tu cuenta abierta, entra a Funciones+ y busca la opción de idioma. Allí puedes seleccionar español, inglés o portugués para la interfaz.',keywords:['idioma','lenguage','ingles','portugues','traduccion'],sources:['funciones'],published:true},
  {id:'seed-share',question:'¿Cómo comparto mi perfil?',answer:'Abre Mi perfil e identifica el botón Compartir perfil. El enlace permite a otras personas consultar la información pública que hayas elegido mostrar.',keywords:['compartir','perfil publico','enlace'],sources:['perfil'],published:true},
  {id:'seed-account-data',question:'¿Cómo descargo mis datos de cuenta?',answer:'En Configuración, busca la sección Perfil y selecciona Solicitar datos guardados. El portal prepara un archivo de texto con la información disponible de tu cuenta.',keywords:['datos','descargar','archivo txt','cuenta'],sources:['configuracion'],published:true},
  {id:'seed-contact',question:'¿Cómo contacto al equipo del portal?',answer:'En el pie de página encontrarás Contacto. También puedes escribir a armigas.aa@gmail.com para consultas o sugerencias sobre el portal.',keywords:['contacto','correo','gmail','ayuda','soporte'],sources:['info','pea'],published:true},
  {id:'seed-credits',question:'¿Quiénes desarrollaron el portal?',answer:'En Info Web, abre Créditos para consultar los equipos de dirección, diseño, desarrollo y contenidos que figuran en el portal.',keywords:['creditos','desarrollo','equipo','autores'],sources:['creditos'],published:true},
  {id:'seed-ormiga',question:'¿Qué puede hacer Ormiga?',answer:'Puedo ayudarte a localizar información del portal y responder con respuestas preparadas o fragmentos de sus artículos. Si no encuentro una respuesta adecuada, puedes consultar las fuentes sugeridas o enviar una sugerencia al equipo.',keywords:['ormiga','bot','asistente','preguntas','ayuda'],sources:['index','recursos'],published:true}
);
seedKnowledge.push(
  {id:'seed-first-peoples',question:'¿Quiénes fueron los primeros habitantes de Anérica?',answer:'Antes de la llegada vocchiana, Anérica estaba habitada por distintos pueblos indígenas. Se conocen pocos datos sobre sus nombres y relaciones. Los estudios mencionados en el relato favorecen un origen local, aunque no hay certeza absoluta.',keywords:['pueblos originarios','indigenas','primeros habitantes','Uáht','Adutea'],sources:['historia'],published:true},
  {id:'seed-heise',question:'¿Quién fue Heise I?',answer:'Heise I fue el capitán de la Segunda Flota Vocchia. Antes del 500 a.M. su expedición llegó a las costas que después se llamarían Guhul, donde encontró poblaciones que ya habitaban el territorio.',keywords:['Heise','vocchiano','flota','descubrimiento','Guhul'],sources:['historia'],published:true},
  {id:'seed-guhul',question:'¿Qué es Guhul?',answer:'Guhul es la región costera de Anérica a la que llegó la expedición de Heise I. El relato también relaciona sus costas con el acceso al océano Tukul.',keywords:['costas','oceano Tukul','territorio','geografia'],sources:['historia'],published:true},
  {id:'seed-mambinas',question:'¿Qué son las Cordilleras Mambinas?',answer:'Son una extensa formación montañosa que separa las costas del océano Tukul del interior de Anérica. El relato menciona picos nevados, terremotos y dificultades para establecer asentamientos permanentes.',keywords:['montañas','geografia','cordillera','terremotos','Tukul'],sources:['historia'],published:true},
  {id:'seed-corvexia',question:'¿Qué ocurrió en la revolución de Corvexia?',answer:'En 306 d.M., la revolución de Corvexia puso fin al gobierno de Nahouel y dio paso a la proclamación de Armigas. El relato sitúa este acontecimiento en la transición del Reino Alkarí al Imperio Armiguense.',keywords:['revolucion','Corvexia','Nahouel','Armigas','306'],sources:['historia'],published:true},
  {id:'seed-armigas',question:'¿Quién fue Armigas Ormiga?',answer:'Armigas Ormiga fue militar, participó en la resistencia y llegó a ser el primer gobernante del Imperio Armiguense tras la caída del Reino Alkarí. El relato destaca su compromiso con la población y su visión del gobierno.',keywords:['armigas','fundador','emperador','resistencia','rey'],sources:['historia'],published:true},
  {id:'seed-alkari',question:'¿Qué fue el Reino Alkarí?',answer:'El Reino Alkarí fue una monarquía anterior al Imperio Armiguense. La historia describe su debilitamiento por pérdidas territoriales, conflictos diplomáticos y descontento popular, hasta la revolución de 306 d.M.',keywords:['alkari','reino','monarquia','Nahouel','Alcázar'],sources:['historia'],published:true},
  {id:'seed-rebellion',question:'¿Qué es una rebelión?',answer:'Una rebelión es un movimiento de oposición a una autoridad establecida. Puede surgir por descontento con sus decisiones o su forma de gobierno. En la historia de Anérica, la revolución de Corvexia ofrece un ejemplo ficticio.',keywords:['rebelion','resistencia','revolucion','autoridad'],sources:['historia','politica'],published:true}
);
seedKnowledge.push(
  {id:'seed-beta',question:'¿Qué son las funciones experimentales?',answer:'Son funciones en desarrollo que pueden fallar. Para probarlas, inicia sesión y entra en Perfil → Funciones+. Allí puedes habilitarlas o deshabilitarlas.',keywords:['beta','experimental','pruebas','activar'],sources:['funciones'],published:true},
  {id:'seed-streak',question:'¿Cómo consigo un día de racha?',answer:'Habilita las funciones experimentales en Funciones+. Abre una lectura, marca que terminaste de leer y completa correctamente al menos dos actividades de ese tema durante el mismo día.',keywords:['racha','dias','actividad','actividades','lectura','duolingo'],sources:['lectura','racha'],published:true},
  {id:'seed-streak-time',question:'¿Cuándo cambia el día de la racha?',answer:'La racha utiliza el día de Argentina, con cambio a las 00:00 (UTC−3). Si no completas la lectura y dos actividades relacionadas en una jornada, la racha se interrumpe.',keywords:['racha','medianoche','hora','dia','argentina'],sources:['racha'],published:true},
  {id:'seed-streak-repeat',question:'¿Puedo sumar varios días de racha hoy?',answer:'Cada fecha cuenta como máximo un día, aunque completes varias lecturas. Las actividades repetidas no suman días adicionales.',keywords:['racha','repetir','dias','duplicado'],sources:['racha'],published:true},
  {id:'seed-voice',question:'¿Cómo dicto una pregunta a Ormiga?',answer:'Si tu navegador admite reconocimiento de voz, pulsa el botón del micrófono en Ormiga y acepta el permiso. La transcripción aparecerá en el campo para que puedas revisarla antes de enviarla.',keywords:['audio','voz','microfono','dictar','transcribir'],sources:['index'],published:true},
  {id:'seed-read-aloud',question:'¿Cómo escucho una respuesta de Ormiga?',answer:'Pulsa Escuchar en la respuesta de Ormiga. Puedes detener la lectura con el mismo control. La disponibilidad de voces depende del navegador y del dispositivo.',keywords:['audio','escuchar','leer','voz','respuesta'],sources:['index'],published:true},
  {id:'seed-activity-retry',question:'¿Puedo volver a intentar una actividad?',answer:'Sí. Si una respuesta es incorrecta, revisa la lectura y vuelve a intentarlo. Solo las preguntas correctas y distintas cuentan para la racha del día.',keywords:['actividad','actividades','intentar','pregunta','respuesta'],sources:['lectura'],published:true},
  {id:'seed-activity-topics',question:'¿Qué temas tienen actividades?',answer:'En Lecturas y actividades encontrarás temas de Historia, Lengua, Matemáticas, Tecnología y Naturales. Cada lectura incluye preguntas relacionadas.',keywords:['temas','materias','actividades','lecturas'],sources:['lectura'],published:true},
  {id:'seed-civilization',question:'¿Qué es una civilización?',answer:'Una civilización es una sociedad con formas de organización, cultura e instituciones desarrolladas. Al estudiar la historia de Anérica, conviene distinguir los hechos del relato y las preguntas que aún siguen abiertas.',keywords:['civilizacion','sociedad','historia','cultura'],sources:['historia'],published:true},
  {id:'seed-monarchy',question:'¿Qué es una monarquía?',answer:'Es una forma de gobierno en la que un monarca ocupa la jefatura del Estado. Sus poderes y la forma de sucesión pueden variar. El Reino Alkarí es una monarquía dentro del relato.',keywords:['monarquia','rey','reino','gobierno'],sources:['historia','politica'],published:true},
  {id:'seed-colony',question:'¿Qué es una colonia?',answer:'Una colonia es un territorio sometido al dominio de una potencia externa. En el relato, la expansión vocchiana dio lugar a asentamientos en Anérica.',keywords:['colonia','colonizacion','vocchia','territorio'],sources:['historia'],published:true},
  {id:'seed-algorithm',question:'¿Qué es un algoritmo?',answer:'Un algoritmo es una secuencia ordenada de pasos para resolver un problema. Por ejemplo, una receta puede describir pasos claros para preparar un alimento.',keywords:['algoritmo','programacion','pasos','computadora'],sources:['tecnologia','lectura'],published:true},
  {id:'seed-cell',question:'¿Qué es una célula?',answer:'La célula es una unidad básica de los seres vivos. Su membrana delimita su interior y regula el intercambio con el entorno.',keywords:['celula','biologia','membrana','organismo'],sources:['biologia','lectura'],published:true},
  {id:'seed-division',question:'¿Qué es una división?',answer:'La división permite repartir una cantidad en partes iguales. Si repartes 12 objetos entre 3 personas, cada una recibe 4.',keywords:['division','dividir','matematicas','repartir'],sources:['matematicas','lectura'],published:true}
);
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
