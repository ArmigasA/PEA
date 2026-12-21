import { doc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { db } from './firebase-config.js';

const enums = { theme:['light','dark','system'], font:['sans','serif','dyslexic'], visualMode:['standard','ancient','console','christmas','infantil','kawaii'], language:['es','en','pt'], addressAs:['','hombre','mujer','otro'] };
const booleans = ['notifications','linkCheck','colorblind','vision','epilepsy','animations','browserPush','experimental'];
const pendingWrites = new Map();
export function cleanSettings(source = {}) {
  const result = {};
  for (const [key, values] of Object.entries(enums)) if (values.includes(source[key])) result[key] = source[key];
  for (const key of booleans) if (typeof source[key] === 'boolean') result[key] = source[key];
  for (const [key,min,max] of [['fontScale',85,130],['snowCount',1,200],['rgbIntensity',0,100]]) {
    if (Number.isInteger(source[key]) && source[key] >= min && source[key] <= max) result[key] = source[key];
  }
  if (Array.isArray(source.notificationReadIds)) result.notificationReadIds = source.notificationReadIds.filter(x=>typeof x==='string'&&x.length<=150).slice(-200);
  return result;
}
export async function saveUserSettings(uid, settings) {
  const clean = cleanSettings(settings);
  const previous = pendingWrites.get(uid) || Promise.resolve();
  const write = previous.catch(()=>{}).then(()=>setDoc(doc(db,'users',uid), {uid,settings:clean,updatedAt:serverTimestamp()}, {mergeFields:['uid','settings','updatedAt']}));
  pendingWrites.set(uid,write);
  try { await write; } finally { if(pendingWrites.get(uid)===write)pendingWrites.delete(uid); }
  return clean;
}
