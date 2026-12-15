'use strict';
const M=HubMock, $=s=>document.querySelector(s);
const pages=['工作台','活动方案','规则中心','监控告警','评测中心','业务接入'];
const glyphs={
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 plan:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6',
 rules:'M4 6h9m4 0h3 M4 12h3m4 0h9 M4 18h9m4 0h3 M13 3v6 M8 9v6 M15 15v6',
 monitor:'M2 12h4l3-8 5 16 3-9h5',eval:'M4 3v17h17 M8 15v-4m5 4V6m5 9V9',
 biz:'M4 3h7v7H4z M14 14h7v7h-7z M7 10v7h7 M15 6h5v5',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M10 20q2 2 4 0',
 search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 date:'M3 6h18v15H3z M3 10h18 M7 3v5m10-5v5', arrow:'M5 12h14m-5-5 5 5-5 5',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-6',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
 book:'M4 4h14v15H6a2 2 0 0 0 0 4h13 M4 4v17 M8 8h6 M8 12h4',
 layers:'M12 3l10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
 plus:'M12 5v14 M5 12h14',warn:'M12 3l10 17H2z M12 9v4m0 3v1',
 check:'M4 12l5 5L20 6', close:'M6 6l12 12 M18 6L6 18'};
const menuIcons=['home','plan','rules','monitor','eval','biz'];
function icon(key,size=18){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[key]+'"/></svg>'}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const opt=(v,label,sel)=>'<option value="'+esc(v)+'" '+(sel?'selected':'')+'>'+esc(label)+'</option>';
const button=(label,fn,cls='')=>'<button class="'+cls+'" onclick="'+fn+'">'+label+'</button>';
const panel=(title,body,extra='')=>'<section class="panel"><div class="panelhead"><h2>'+title+'</h2>'+extra+'</div>'+body+'</section>';
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const num=n=>n.toLocaleString('en-US');
const dot=(n,label)=>'<span class="signal s'+n+'"><i></i>'+label+'</span>';
const badge=s=>'<span class="badge">'+s+'</span>';
let businesses=M.create(), b=0, page=0, filter='全部状态', activity=0, timer,toastTimer, notice='';
const current=()=>businesses[b];
const activeCount=x=>x.plans.filter(p=>p.status==='运行中').length;
const todays=x=>x.alerts.filter(a=>a.today);
const grade=(c,x)=>Math.max(0,...M.assess(c,x.limits).map((r,i)=>x.enabled[i]?r[0]:0));
function toast(s){const host=$('#drawer').open?$('#drawer'):document.body;host.append($('#toast'));$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2600)}
function go(i){page=i;notice='';render();window.scrollTo(0,0)}
function openPlans(status='全部状态'){filter=status;go(1)}
function chart(first,second,labels,area=false){
  const max=area?Math.ceil(Math.max(...first,...second)/20000)*20000:100;
  const X=i=>47+i*510/(labels.length-1),Y=n=>155-n/max*134;
  const points=arr=>arr.map((n,i)=>X(i)+','+Y(n)).join(' ');
  const grid=[0,.25,.5,.75,1].map(k=>'<line x1="47" x2="557" y1="'+Y(k*max)+'" y2="'+Y(k*max)+'"/><text x="37" y="'+(Y(k*max)+4)+'" text-anchor="end">'+(area?(max*k/10000)+'万':k*100+'%')+'</text>').join('');
  return '<div class="plot"><svg viewBox="0 0 574 185" role="img" aria-label="'+(area?'近七日积分产出与预算':'各版本召回率与误报率')+'">'+grid+
   (area?'<polygon fill="var(--blue)" opacity=".085" points="47,155 '+points(first)+' 557,155"/>':'')+
   '<polyline class="secondary" points="'+points(second)+'"/><polyline class="primaryline" points="'+points(first)+'"/>'+
   labels.map((l,i)=>'<circle cx="'+X(i)+'" cy="'+Y(first[i])+'" r="3"><title>'+l+' · '+num(first[i])+' / '+num(second[i])+'</title></circle><text x="'+X(i)+'" y="178" text-anchor="middle">'+l+'</text>').join('')+'</svg></div>';
}
function kpi(title,value,unit,foot,glyph,theme){return '<article class="kpi '+theme+'"><div class="kpih">'+title+'<span class="tileicon">'+icon(glyph)+'</span></div><div class="value">'+value+'<small>'+unit+'</small></div><footer>'+foot+'</footer></article>'}
function dashboard(){
  const x=current(), pending=x.plans.filter(p=>p.status==='待审批'),alerts=todays(x);
  const cards=kpi('今日运行活动',activeCount(x),'个','当前业务 · 运行中','layers','featured')+kpi('待审方案',pending.length,'份','等待负责人审批','plan','')+kpi('今日告警',alerts.length,'条','<i class="reddot"></i> 监控事件','bell','alarm')+kpi('本周拦截超发',x.alerts.length,'次','规则引擎 · 本周累计','shield','');
  const tasks=[...alerts.map(a=>[a.activity+' · 发放异常','监控告警',a.time.slice(-5),'warn','go(3)']),...pending.map(p=>[p.title,'方案审批',p.date.slice(-5),'plan','detail('+x.plans.indexOf(p)+',true)'])];
  const dates=M.snapshot.days;
  return '<div class="metrics">'+cards+'</div><div class="dashgrid">'+panel('积分产出与预算','<div class="chartsummary"><div><small>近 7 日累计产出</small><strong>'+num(x.actual.reduce((a,n)=>a+n,0))+' <em>积分</em></strong></div></div><div class="legend"><span>实际产出</span><span>活动预算</span></div>'+chart(x.actual,x.budget,dates,true),badge('近 7 日'))+
   panel('待我处理','<div class="tasks">'+tasks.map(([title,type,time,g,fn])=>'<button onclick="'+fn+'"><i class="taskicon '+(g==='warn'?'alerticon':'')+'">'+icon(g)+'</i><span><b>'+title+'</b><small>'+type+' · '+time+'</small></span><em>›</em></button>').join('')+'</div>',badge(tasks.length+' 项'))+'</div>'+
   panel('最近复盘入库',table(['复盘主题','关联活动','归档人','入库日期'],M.snapshot.reviews.map(r=>['<span class="docname">'+icon('book',16)+r.title+'</span>',r.activity,r.owner,'<code>'+r.date+'</code>'])),badge('知识库'));
}
function plans(){
  const x=current(),list=x.plans.filter(p=>filter==='全部状态'||p.status===filter);
  return panel('方案列表 <small>'+list.length+'</small>',table(['方案名称','业务','状态','规则结论','负责人','更新时间'],list.map(p=>{const n=grade(p.c,x);return [button(esc(p.title),'detail('+x.plans.indexOf(p)+')','textlink')+'<small class="subid">'+p.id+'</small>',x.name,badge(p.status),dot(n,['通过','提醒','风险'][n]),p.owner,'<code>'+p.date+'</code>']})),
    '<select aria-label="状态筛选" onchange="filter=this.value;render()">'+['全部状态',...M.statuses].map(v=>opt(v,v,v===filter)).join('')+'</select>');}
const limitLabels=['积分通胀红线','人均产出红线（倍）','大奖占预算红线（%）'];
function limitInput(v,attrs,label){return '<input type="number" min="0.01" max="10000" step="0.01" required value="'+v+'" aria-label="'+label+'" '+attrs+'>'}
function rulesCenter(){
 const x=current();return '<p class="info">'+icon('rules')+'规则逻辑通用，阈值按业务配置。新业务接入只需配置参数。</p><div class="rulegrid">'+M.rules.map(([name,formula],i)=>{
 const hits=x.plans.filter(p=>M.assess(p.c,x.limits)[i][0]>0).length;
 return '<article class="rulecard"><header><code>R'+String(i+1).padStart(2,'0')+'</code><button class="switch" role="switch" aria-checked="'+x.enabled[i]+'" aria-label="启用'+name+'" onclick="current().enabled['+i+']=!current().enabled['+i+'];render()"></button></header><h3>'+name+'</h3><p>'+formula+'</p><small>当前方案命中 <b>'+(x.enabled[i]?hits:0)+'</b> 次</small></article>'}).join('')+'</div>'+
 panel('业务参数',table(['业务品类',...limitLabels],businesses.map((bus,j)=>[bus.name,...bus.limits.map((v,k)=>limitInput(v,'onchange="updateLimit(this,'+j+','+k+')"',bus.name+limitLabels[k]))])), '<span class="note">'+notice+'</span>');}
function updateLimit(input,j,k){if(!input.reportValidity()){input.value=businesses[j].limits[k];return}businesses[j].limits[k]=+input.value;notice='已对该业务生效';render()}
function monitoring(){
 const x=current(),m=x.monitorStates[activity],actual=m.actual.at(-1),source=m.funded.at(-1);
 return panel('累计奖励发放','<div id="curve"></div><div class="monitorfoot"><span>采样至 <code>'+m.times.at(-1)+' min</code>　'+dot(m.stopped?2:m.warning?1:0,m.stopped?'回放 · 人工确认后已熔断':m.warning?'预警':'监控中')+'</span>'+button('重新回放','replay()')+'</div>',
 '<select aria-label="监控活动" onchange="activity=+this.value;render()">'+['未来之旅','神像祈愿'].map((v,i)=>opt(i,v,i===activity)).join('')+'</select>')+
 panel('守恒对账','<div class="reconcile">'+[['发放总量',actual],['预算来源',source],['差额',actual-source]].map(([l,v])=>'<div><small>'+l+'</small><strong>'+num(v)+'</strong></div>').join('')+'</div>')+
 panel('告警记录',table(['时间','活动','级别','描述','状态'],x.alerts.filter(a=>a.activity===['未来之旅','神像祈愿'][activity]).map(a=>[a.time,a.activity,dot(2,'红色'),a.description,badge(a.status)])))+
 '<a class="btn" href="../journey/?ops=1&amp;fault=1">去未来之旅复现这次故障 →</a>';
}
function replay(){current().monitorStates[activity]=M.monitor(b,activity);render()}
function evalPage(){
 const e=M.evaluation;
 const stats=[['评测集',e.size,'条','覆盖四个业务品类'],['召回率',e.recall.at(-1)+'%','','人工 65% → 中台 92%'],['误报率',e.falseRate.at(-1)+'%','','人工 30% → 中台 8%'],['成本误差',e.error[1],'','人工 ±15% → 中台 0']];
 return '<div class="metrics">'+stats.map(([t,v,u,f],i)=>kpi(t,v,u,f,['book','eval','rules','shield'][i],i===0?'featured':'')).join('')+'</div>'+
 panel('版本对比','<div class="legend"><span>召回率</span><span>误报率</span></div>'+chart(e.recall,e.falseRate,['v1','v2','v3','v4','v5','v6']),badge('版本趋势为演示数据'))+
 panel('Bad case 复盘',table(['配置摘要','期望','实际','原因','处理'],M.bad),badge('8 条'));}
function bizPage(){return '<div class="bizgrid">'+businesses.map((x,i)=>panel(x.name,'<dl>'+[['接入日期',x.date],['接入耗时',i?'3 天':'2 周'],['已配置参数数',x.limits.length+' 项'],['运行活动数',activeCount(x)+' 个'],['知识库条目',x.kb.length+' 条']].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>',i===b?badge('当前业务'):icon('biz'))).join('')+'</div>'}
const captions=['活动运行、审批与风险概览','管理活动配置、规则校验与审批记录','维护通用规则与各业务风险阈值','跟踪活动发放进度与预算差额','人工审核与中台评测结果对照','管理品类模板、业务参数与知识库'];
function render(){
 clearTimeout(timer);
 const x=current();
 $('nav').innerHTML=pages.map((p,i)=>'<button '+(page===i?'aria-current="page"':'')+' onclick="go('+i+')">'+icon(menuIcons[i])+'<span>'+p+'</span></button>').join('');
 $('#bell').innerHTML=icon('bell')+'<b>'+todays(x).length+'</b>';$('#business').value=b;
 document.title=pages[page]+' · 运营活动中台';
 const action=page<2?button(icon('plus',16)+'新建方案','newPlan()','primary'):page===5?button(icon('plus',16)+'接入新业务','newBusiness()','primary'):'';
 $('#main').innerHTML='<div class="crumb">工作空间 <span>/</span> '+pages[page]+'</div><div class="heading"><div><h1>'+pages[page]+'</h1><p>'+captions[page]+'</p></div><div class="actions">'+(page===0?'<span class="date">'+icon('date',16)+M.snapshot.date+'</span>':'')+action+'</div></div>'+[dashboard,plans,rulesCenter,monitoring,evalPage,bizPage][page]();
 if(page===3){if(location.protocol==='file:') $('#main a.btn').href='../journey/index.html?ops=1&fault=1';
 const m=x.monitorStates[activity];JerryMonitor.render($('#curve'),{expectedMinutes:m.minutes,expected:m.expected,actualMinutes:m.times,actual:m.actual,stopped:m.stopped,animate:false});
 if(!m.stopped&&m.actual.length<m.minutes.length)timer=setTimeout(()=>{M.tick(m,!activity);render()},1000)}
}
$('#workspaceLabel').insertAdjacentHTML('afterbegin',icon('layers'));
$('.search').innerHTML=icon('search',15)+'搜索工作空间';$('#bell').onclick=()=>go(3);
$('#business').innerHTML=M.names.map((n,i)=>opt(i,n,false)).join('');
$('#business').onchange=e=>{b=+e.target.value;filter='全部状态';activity=0;notice='';render()};
$('#reset').onclick=()=>{businesses=M.create();serial=0;b=0;activity=0;filter='全部状态';go(0);toast('已恢复初始演示数据')};
render();
