import {db} from './firebase-config.js';
import {doc,getDoc} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
export const OWNER_UID='Jj7pIHpuqBNzaRT5i9FSoqRWTnD3';
export async function isAuthorizedDeveloper(uid){
  if(!uid)return false;
  if(uid===OWNER_UID)return true;
  try{const role=await getDoc(doc(db,'adminRoles',uid));return role.exists()&&role.data().role==='developer'&&role.data().active===true}catch{return false}
}
