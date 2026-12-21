export class ActivityTimer {
  constructor(now=()=>performance.now()){this.now=now;this.active=null;this.since=null;this.values=new Map()}
  pause(){
    if(this.active!==null&&this.since!==null){
      this.values.set(this.active,(this.values.get(this.active)||0)+Math.max(0,this.now()-this.since));
      this.since=null;
    }
  }
  start(id){this.pause();this.active=id;this.since=this.now()}
  elapsed(id){return (this.values.get(id)||0)+(this.active===id&&this.since!==null?Math.max(0,this.now()-this.since):0)}
  take(id){
    if(this.active===id)this.pause();
    const value=Math.round(this.values.get(id)||0);this.values.delete(id);
    if(this.active===id){this.active=null;this.since=null}
    return value;
  }
  restore(id,ms){this.values.set(id,(this.values.get(id)||0)+ms)}
}
export function formatDuration(ms){
  const seconds=Math.floor(Math.max(0,ms||0)/1000);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
