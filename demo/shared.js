const byId=id=>document.getElementById(id);
const section=(id,title,body)=>'<section id="'+id+'" class="panel"><h2>'+title+'</h2>'+body+'</section>';
const fields=(items)=>'<div class="grid">'+items.map(([id,label,value,step=1,min=0])=>'<label>'+label+'<input type="number" id="'+id+'" step="'+step+'" min="'+min+'" value="'+value+'"></label>').join('')+'</div>';
const read=id=>Math.max(0,Number(byId(id).value)||0);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:3}):'∞';
const rating=(v,y,r)=>v>r?'红':v>y?'黄':'绿';
const grandRule=(share,cap,red)=>cap<=0?'红':rating(share,.05,red);
const marginRule=(income,cost)=>income<cost?'红':income===0||((income-cost)/income)<.1?'黄':'绿';
const chanceRule=(total,publicOdds,reachable)=>Math.abs(total-100)<1e-7&&publicOdds&&reachable?'绿':'红';
const status=(name,grade,detail)=>'<div class="status '+grade+'"><b>'+grade+' · '+name+'</b><br>'+detail+'</div>';
const metrics=rows=>'<div class="metrics">'+rows.map(([label,value])=>'<div><small>'+label+'</small><b>'+value+'</b></div>').join('')+'</div>';
function chart(series){const width=520,height=160, peak=Math.max(1,...series.flatMap(s=>s.values));return '<svg class="chart" viewBox="0 0 550 192" role="img" aria-label="按时间排列的累计曲线"><text x="6" y="16" font-size="12">'+fmt(peak)+'</text>'+series.map(({values,color,dash})=>'<polyline fill="none" stroke="'+color+'" stroke-width="3" '+(dash?'stroke-dasharray="6 4"':'')+' points="'+values.map((v,i)=>(16+i*width/Math.max(1,values.length-1))+','+(178-height*v/peak)).join(' ')+'"/>').join('')+'</svg>';}
function typeText(el,text,ms=1000){let start=performance.now();function tick(now){const n=Math.min(text.length,Math.ceil(text.length*(now-start)/ms));el.textContent=text.slice(0,n);if(n<text.length)requestAnimationFrame(tick);}requestAnimationFrame(tick);}
