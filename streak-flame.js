let flameId=0;
export function flameTier(days){
  return days>=50?'rainbow':days>=30?'violet':days>=20?'crimson':days>=10?'gold':'orange';
}
export function makeFlame(days,{large=false,showCount=false}={}){
  const tier=flameTier(days),id='streak-fire-'+(++flameId);
  const wrap=document.createElement('span');wrap.className='streak-flame fire-'+tier+(large?' fire-large':'');
  wrap.setAttribute('aria-hidden','true');
  const colors={
    orange:['#ffb943','#f47719','#d9500d'],
    gold:['#fff3a0','#ffd22e','#ef9e0c'],
    crimson:['#ff7160','#ed253b','#a60c35'],
    violet:['#e6a5ff','#a23af0','#6121c7'],
    rainbow:['#ff526f','#ffd742','#26d9a1','#42a5ff','#b36aff','#ff526f']
  }[tier];
  const stops=colors.map((c,i)=>'<stop offset="'+(i/(colors.length-1)*100)+'%" stop-color="'+c+'"/>').join('');
  wrap.innerHTML='<svg viewBox="0 0 80 96" focusable="false"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2=".8" y2="1">'+stops+'</linearGradient></defs><path fill="url(#'+id+')" d="M40 93C20 93 7 81 7 62c0-13 6-24 17-35-1 10 2 16 7 20C41 34 44 19 39 3c16 9 28 24 29 40 4-3 7-8 9-13 5 12 5 28 0 40-6 15-19 23-37 23Z"/><path class="fire-core" d="M40 91c-12 0-20-8-20-19 0-9 6-17 13-25 0 9 3 13 6 16 7-9 11-18 10-29 12 12 19 23 18 35-1 13-11 22-27 22Z"/></svg>';
  if(tier!=='orange'){
    const sparks=document.createElement('span');sparks.className='fire-sparks';
    for(let i=0;i<5;i++){const s=document.createElement('i');s.style.setProperty('--spark-i',String(i));sparks.append(s)}
    wrap.append(sparks);
  }
  if(showCount){const count=document.createElement('strong');count.className='fire-number';count.textContent=String(days);wrap.append(count)}
  return wrap;
}

