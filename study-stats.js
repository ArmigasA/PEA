export function summarizeStudy(records){
  let correct=0,incorrect=0,durationMs=0,missingTime=false;
  for(const record of records){
    const completed=new Set(record.completed||[]);
    correct+=completed.size;
    const metrics=record.metrics||{};
    for(const item of Object.values(metrics)){
      incorrect+=Number(item.incorrect)||0;durationMs+=Number(item.durationMs)||0;
    }
    if([...completed].some(id=>!metrics[id]))missingTime=true;
  }
  return {correct,incorrect,durationMs,missingTime};
}
export function keyDate(key){
  return new Date(Date.UTC(Math.floor(key/10000),Math.floor(key/100)%100-1,key%100,12));
}
export function dateKey(date){
  return date.getUTCFullYear()*10000+(date.getUTCMonth()+1)*100+date.getUTCDate();
}
export function monthKey(key){return Math.floor(key/100)}
export function shiftMonth(month,amount){
  const year=Math.floor(month/100),index=month%100-1;
  const date=new Date(Date.UTC(year,index+amount,1,12));
  return date.getUTCFullYear()*100+date.getUTCMonth()+1;
}
