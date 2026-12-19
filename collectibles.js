import {db} from './firebase-config.js';
import {collection,getDocs,doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export const tiers=['Común','Especial','Épico','Mítico','Legendario'];
export const builtins=[
  {id:'featured',kind:'achievement',name:'¡Eres una Persona Increíble!',description:'Solo personas que sean muy activos y ayuden a mejorar el Sitio son dignos de esta Insignia...',tier:'Especial',image:'Destacado.png'},
  {id:'hunter',kind:'achievement',name:'¡Te Encontré Error!',description:'Reconoce a quienes encuentran errores del portal.',tier:'Especial',image:'Cazador.png'},
  {id:'detective',kind:'achievement',name:'¡Caso Cerrado!',description:'Reconoce a quienes descubren elementos ocultos.',tier:'Épico',image:'Detective.png'},
  {id:'helper',kind:'achievement',name:'¡Hola!',description:'Reconoce las buenas acciones de la comunidad.',tier:'Especial',image:'Ayudante.png'},
  {id:'news',kind:'achievement',name:'¡Crónicas del Día!',description:'Es necesario a personas que se dediquen a informar sobre las Noticias Revolantes Yo soy un Ejemplo!',tier:'Común',image:'Noticia.png'},
  {id:'developer',kind:'achievement',name:'¡Café y a Trabajar!',description:'Insignia del Equipo de Desarrollo.',tier:'Especial',image:'badge-equipo-desarrollo.png',exclusive:true},
  {id:'administrator',kind:'achievement',name:'¡El Emperador!',description:'Reconocimiento de administración.',tier:'Legendario',image:'Administrador.png',exclusive:true},
  {id:'developer-title',kind:'title',name:'Desarrollador',description:'Título del Equipo de Desarrollo.',tier:'Épico',exclusive:true}
];
export async function loadCatalog(){
  const catalog=new Map(builtins.map(item=>[item.id,item]));
  const snap=await getDocs(collection(db,'collectibleCatalog'));
  snap.forEach(item=>{if(!catalog.has(item.id))catalog.set(item.id,{...item.data(),id:item.id})});
  return catalog;
}
export async function loadCollection(uid){const snap=await getDoc(doc(db,'userCollectibles',uid));return snap.exists()?snap.data():{achievementIds:[],titleIds:[],rankId:''}}
