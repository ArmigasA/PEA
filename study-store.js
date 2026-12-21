import {auth,db} from './firebase-config.js';
import {doc,collection,getDoc,getDocs,onSnapshot,runTransaction,serverTimestamp,query,where} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {articles,studyDay,previousDay} from './study-data.js';
export {auth,db};
export const validArticle=id=>articles.some(x=>x.id===id);
export async function getStudyRecords(uid){
  const snap=await getDocs(collection(db,'users',uid,'studyDays'));
  return snap.docs.map(x=>x.data());
}
export async function getTodayRecord(uid,articleId){
  const snap=await getDoc(doc(db,'users',uid,'studyDays',studyDay()+'_'+articleId));
  return snap.exists()?snap.data():null;
}
export function watchExperimental(uid,callback,onError){
  let previous;
  return onSnapshot(doc(db,'users',uid),snap=>{
    const enabled=snap.data()?.settings?.experimental===true;
    if(enabled!==previous){previous=enabled;callback(enabled)}
  },onError);
}
export function watchRecent(uid,callback,onError){
  const today=studyDay(),yesterday=previousDay(today);
  // There are at most eight article records per day in the current catalogue.
  return onSnapshot(query(collection(db,'users',uid,'studyDays'),where('dayKey','in',[today,yesterday])),snap=>{
    callback(snap.docs.map(x=>x.data()));
  },onError);
}
export async function recordStudy(uid,articleId,questionId=null){
  if(!validArticle(articleId)||questionId!==null&&!['q1','q2','q3'].includes(questionId))throw Error('Actividad inválida.');
  const dayKey=studyDay(),ref=doc(db,'users',uid,'studyDays',dayKey+'_'+articleId);
  return runTransaction(db,async tx=>{
    const snap=await tx.get(ref),previous=snap.exists()?snap.data():{read:false,completed:[]};
    if(questionId&&!previous.read)throw Error('Primero marca la lectura como completada.');
    const completed=[...new Set([...(previous.completed||[]),...(questionId?[questionId]:[])])];
    const next={dayKey,articleId,read:true,completed,updatedAt:serverTimestamp()};
    tx.set(ref,next);
    return {...next,updatedAt:null};
  });
}
