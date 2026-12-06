'use strict';
let draft, onboarding, typing, serial=0;
const dialog=$('#drawer');
dialog.addEventListener('close',()=>clearInterval(typing));
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()});
const closeButton=button(icon('close'),'dialog.close()','closebtn').replace('<button','<button aria-label="关闭"');
function sheet(title,steps,step,body,footer=''){
 clearInterval(typing);
 $('#drawerContent').innerHTML='<header class="sheethead"><div><small>'+current().name+' / 工作空间</small><h2 id="drawerTitle">'+title+'</h2></div>'+closeButton+'</header>'+
 (steps.length?'<ol class="steps">'+steps.map((s,i)=>'<li class="'+(i===step?'here':i<step?'done':'')+'"><b>'+(i<step?'✓':i+1)+'</b>'+s+'</li>').join('')+'</ol>':'')+
 '<div class="sheetbody">'+body+'</div><footer class="sheetfoot">'+footer+'</footer>';
 if(!dialog.open)dialog.showModal();$('.sheetbody').scrollTop=0;
}
function newPlan(){draft={step:0,scene:0,c:M.config(0),request:M.scenarios[0][1]};planForm()}
function selectScene(i){draft.scene=i;draft.c=M.config(i);draft.request=M.scenarios[i][1];planForm()}
const fields=[
 ['budget','活动预算'],['base','阶段及其他奖励成本'],['chest','宝箱奖励成本'],['chestBudget','另配宝箱预算'],['prize','单个大奖价值'],['cap','大奖数量上限（0 为缺失）'],['output','活动期产出'],['sink','活动期消耗'],['newReward','新号奖励价值'],['acquire','新号获取成本'],['maximum','单用户日最高积分'],['average','日人均积分'],['income','预计收入'],['unbacked','无预算来源的发放笔数']
];
function configEditor(c){
 return '<div class="fields">'+fields.map(([k,l])=>'<label>'+l+'<input type="number" required min="'+(['budget','sink','acquire','average','income'].includes(k)?1:0)+'" step="1" value="'+(k==='unbacked'?c.ledger.find(e=>!e.source).count:c[k])+'" data-field="'+k+'"></label>').join('')+
 '<label class="wide">各奖项概率（%，用逗号分隔）<input id="chances" value="'+c.chances.join(', ')+'"></label></div><div class="checks">'+[['active','邀请需完成首日活跃'],['public','已公示概率'],['pity','保底可达']].map(([k,l])=>'<label><input type="checkbox" data-field="'+k+'" '+(c[k]?'checked':'')+'>'+l+'</label>').join('')+'</div>';
}
function ruleTable(c){
 const x=current();return table(['规则 / 公式','计算值','阈值','结论','建议'],M.assess(c,x.limits).map(([risk,val,threshold,advice],i)=>['<b>R'+(i+1)+' '+M.rules[i][0]+'</b><small class="formula">'+M.rules[i][1]+'</small>',val,threshold,x.enabled[i]?dot(risk,['通过','提醒','风险'][risk]):badge('已停用'),risk&&x.enabled[i]?advice:'—']));}
function cases(scene,c){
 const [include,exclude,cap]=M.counts(scene,c);
 return [[include,'增加对应的有效计数'],[exclude,'计数保持不变'],[cap,'达到上限后禁止重复领取'],...M.assess(c,current().limits).flatMap(([risk,value,threshold],i)=>current().enabled[i]?[[M.rules[i][0]+' · '+value,threshold+'，预计'+['通过','提醒','拦截'][risk]]]:[])];}
function planForm(){
 const {step,scene,c}=draft, scenario=M.scenarios[scene];let body='';
 if(step===0)body='<h3>选择活动场景</h3><div class="choices">'+M.scenarios.map((s,i)=>button(s[0],'selectScene('+i+')',scene===i?'chosen':'')).join('')+'</div><label class="stack">需求原文<textarea id="request" oninput="draft.request=this.value">'+esc(draft.request)+'</textarea></label>';
 if(step===1)body='<h3>'+scenario[0]+'</h3><blockquote>'+esc(draft.request)+'</blockquote>'+badge('预置模型输出')+'<p id="typed"></p>';
 if(step===2)body='<div class="split"><details open><summary>结构化配置 · JSON</summary><pre>'+esc(JSON.stringify(c,null,2))+'</pre></details><div><h3>计数口径</h3>'+table(['字段','定义'],M.counts(scene,c).map((s,i)=>[['计入','不计入','上限'][i],s.includes('缺少')?'<mark>'+s+'</mark>':s]))+
 (scene===0&&!c.active?'<p><mark>缺少邀请活跃门槛</mark></p>':'')+(c.chest>c.chestBudget?'<p><mark>宝箱奖励尚未单列预算</mark></p>':'')+'</div></div>';
 if(step===3)body='<div class="sectiontitle"><h3>规则校验</h3>'+button('一键采纳建议','adopt()','primary')+'</div><div id="ruleResults">'+ruleTable(c)+'</div><details open><summary>调整配置参数</summary>'+configEditor(c)+'</details>';
 if(step===4)body='<h3>验收用例 · '+scenario[0]+'</h3>'+table(['配置 / 测试输入','预期结果'],cases(scene,c));
 sheet('新建活动方案',['输入需求','AI 生成','结构化配置','规则校验','验收用例'],step,body,
 (step?button('上一步','draft.step--;planForm()'):button('取消','dialog.close()'))+button(step===4?'提交审批':'下一步 →',step===4?'submitPlan()':'nextStep()','primary'));
 if(step===1){const text=scenario[2],target=$('#typed');let i=0;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)target.textContent=text;
 else {target.textContent=text.slice(0,1);typing=setInterval(()=>{i+=3;target.textContent=text.slice(0,i);if(i>=text.length)clearInterval(typing)},22)}}
 if(step===3)bindConfig();
}
function bindConfig(){
 $('#drawerContent').querySelectorAll('[data-field]').forEach(input=>{
 input.oninput=()=>{if(!input.validity.valid)return;if(input.dataset.field==='unbacked') draft.c.ledger.find(e=>!e.source).count=+input.value;
 else draft.c[input.dataset.field]=input.type==='checkbox'?input.checked:+input.value;$('#ruleResults').innerHTML=ruleTable(draft.c)}});
 $('#chances').oninput=e=>{const input=e.target,items=input.value.split(/[,，]/).map(v=>v.trim());
 const valid=items.every(v=>/^\d+(\.\d+)?$/.test(v)&&+v<=100);
 input.setCustomValidity(valid?'':'请填写 0 至 100 的概率，并用逗号分隔');if(!valid)return;
 draft.c.chances=items.map(Number);$('#ruleResults').innerHTML=ruleTable(draft.c)};
}
function nextStep(){
 if(draft.step===0&&!draft.request.trim()){toast('请填写活动需求');$('#request').focus();return}
 if(draft.step===3){const invalid=dialog.querySelector('input:invalid');if(invalid){invalid.reportValidity();return}
 if(grade(draft.c,current())===2){toast('请修正红色风险后继续');return}}
 draft.step++;planForm();
}
function adopt(){M.repair(draft.c,current().limits);planForm();toast('已采纳建议并重新计算')}
function submitPlan(){current().plans.unshift({id:'OP-N'+(++serial),title:M.scenarios[draft.scene][0],scene:draft.scene,status:'待审批',date:'12/05 10:'+String(serial%60).padStart(2,'0'),owner:'Jerry',c:draft.c,request:draft.request});dialog.close();openPlans('待审批');toast('已提交审批')}
function detail(i,navigate=false){
 if(navigate)openPlans('待审批');
 const p=current().plans[i];
 sheet(esc(p.title),[],0,'<p>'+badge(p.status)+'　'+p.id+'　'+p.owner+'　'+p.date+'</p><blockquote>'+esc(p.request||M.scenarios[p.scene][1])+'</blockquote><h3>当前业务规则结论</h3>'+ruleTable(p.c),button('关闭','dialog.close()'))}
function newBusiness(){onboarding={idx:b,step:0,limits:[...current().limits],knowledge:current().kb.join('\n')};bizForm()}
function changeTemplate(i){onboarding.idx=i;onboarding.limits=[...businesses[i].limits];onboarding.knowledge=businesses[i].kb.join('\n');bizForm()}
function bizForm(){
 const o=onboarding;
 const body=[()=>'<label class="stack">选择品类模板<select onchange="changeTemplate(+this.value)">'+M.names.map((n,i)=>opt(i,n,o.idx===i)).join('')+'</select></label><p>完成后将更新该品类在当前工作空间的接入配置。</p>',
 ()=>'<div class="fields">'+o.limits.map((v,i)=>'<label>'+limitLabels[i]+limitInput(v,'oninput="onboarding.limits['+i+']=+this.value"',limitLabels[i])+'</label>').join('')+'</div>',
 ()=>'<label class="stack">导入知识库条目（每行一条）<textarea oninput="onboarding.knowledge=this.value">'+esc(o.knowledge)+'</textarea></label>'][o.step]();
 sheet('接入新业务',['品类模板','参数配置','导入知识库'],o.step,body,
 (o.step?button('上一步','onboarding.step--;bizForm()'):'')+button(o.step===2?'完成接入':'下一步 →','bizNext()','primary'));
}
function bizNext(){const invalid=dialog.querySelector(':invalid');if(invalid){invalid.reportValidity();return}
 const o=onboarding;if(o.step<2){o.step++;bizForm();return}
 const kb=o.knowledge.split('\n').map(s=>s.trim()).filter(Boolean);if(!kb.length){toast('请至少填写一条知识库条目');return}
 businesses[o.idx].kb=kb;businesses[o.idx].limits=[...o.limits];b=o.idx;dialog.close();render();toast('接入完成，用时约 3 天（演示）');
}
