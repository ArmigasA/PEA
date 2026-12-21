import {auth,db} from './firebase-config.js';
import {doc,collection,getDoc,getDocs,onSnapshot,runTransaction,serverTimestamp,query,where} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {articles,studyDay,previousDay} from './study-data.js';
export {auth,db};
export const validArticle=id=>articles.some(x=>x.id===id);
export async function getStudyRecords(uid){
  const snap=await getDocs(collection(db,'users',uid,'studyDays'));
  return snap.docs.map(x=>x.data());
}
export async function getStudyName(uid){
  try{const snap=await getDoc(doc(db,'publicProfiles',uid));return snap.data()?.visibleName||auth.currentUser?.displayName||'Usuario'}
  catch{return auth.currentUser?.displayName||'Usuario'}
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
  const today=studyDay();let since=today;
  for(let i=0;i<50;i++)since=previousDay(since);
  // Fifty prior days suffice to determine the highest flame tier.
  return onSnapshot(query(collection(db,'users',uid,'studyDays'),where('dayKey','>=',since),where('dayKey','<=',today)),snap=>{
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
    const next={dayKey,articleId,read:true,completed,metrics:previous.metrics||{},updatedAt:serverTimestamp()};
    tx.set(ref,next);
    return {...next,updatedAt:null};
  });
}
export async function recordAttempt(uid,articleId,questionId,correct,elapsed){
  if(!validArticle(articleId)||!['q1','q2','q3'].includes(questionId)||typeof correct!=='boolean')throw Error('Actividad inválida.');
  const dayKey=studyDay(),ref=doc(db,'users',uid,'studyDays',dayKey+'_'+articleId);
  return runTransaction(db,async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists()||!snap.data().read)throw Error('Primero completa la lectura.');
    const previous=snap.data(),completed=[...(previous.completed||[])],metrics={...(previous.metrics||{})};
    if(completed.includes(questionId))throw Error('Esta actividad ya está completada.');
    const old=metrics[questionId]||{correct:0,incorrect:0,durationMs:0};
    metrics[questionId]={
      correct:correct?1:0,incorrect:Math.min(1000,old.incorrect+(correct?0:1)),
      durationMs:Math.min(86400000,old.durationMs+Math.max(0,Math.min(86400000,Math.round(elapsed)||0)))
    };
    if(correct)completed.push(questionId);
    const next={dayKey,articleId,read:true,completed,metrics,updatedAt:serverTimestamp()};
    tx.set(ref,next);return {...next,updatedAt:null};
  });
}
