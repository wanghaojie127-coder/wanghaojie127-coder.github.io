// All amounts are integer demo points. Past dates and series are reproducible fixtures.
const HubMock = (() => {
  const names = ['休闲社交','仙侠 RPG','塔防策略','消除休闲'];
  const limits = [[1.5,5,10],[1.3,3,15],[1.6,6,8],[1.4,4,12]];
  const statuses = ['草稿','校验中','待审批','运行中','已结束'];
  const scenarios = [
    ['春节拉新冲榜','春节 7 天，做个邀请好友冲榜活动，预算 5 万，前 10 名给大奖，目标拉新 3 万。','邀请好友加入冲榜，以有效邀请数排序。活动持续 7 天，前 10 名领取榜单奖励。提交前需核对领奖数量和好友活跃条件。'],
    ['未来之旅','跳格子活动，掷骰子前进，满 10/20/35 次探险给阶段奖励，宝箱格给额外奖励，活动 7 天。','每掷一次骰子计入一次探险，达到 10、20、35 次可领取阶段奖励。开宝箱不计入探险次数。单独核算宝箱奖励及预算来源。'],
    ['神像祈愿','用积分换祈愿石抽奖，单抽和十连，最高奖是战犬，要有阶梯奖励。','每消耗一颗祈愿石计入一次祈愿，十连计十次。按累计次数发放阶梯奖励，公示战犬及其他奖励的概率并校验保底。']
  ];
  const rules = [
    ['预算占用','预计奖励总成本 ÷ 活动预算'],['大奖上限','单个奖品价值 ÷ 活动预算'],
    ['积分通胀','活动期积分产出 ÷ 积分消耗'],['新号套利','新号奖励价值 ÷ 获取成本'],
    ['人均产出上限','单用户日最高积分 ÷ 日人均积分'],['活动毛利','预计收入 − 奖励成本'],
    ['概率与保底','概率合计、概率公示、保底可达'],['积分守恒','逐笔核对发放与预算来源']
  ];
  function config(scene) {
    return {budget:50000,base:36000,chest:scene===1?11000:0,chestBudget:0,prize:scene===2?4000:1800,cap:scene===0?0:10,
      output:10800,sink:10000,newReward:60,acquire:100,active:scene!==0,maximum:220,average:100,income:65000,
      chances:scene===2?[0.5,2,3,4.5,1,4,12,13,59.5]:[100],public:true,pity:true,ledger:[{source:'活动预算',count:80},{source:'积分扣减',count:20},{source:null,count:0}]};
  }
  function counts(scene,c) {
    return [
      ['好友注册'+(c.active?'并完成首日活跃':''),'重复邀请、已有账号',c.cap?'前 10 名，最多 '+c.cap+' 份':'缺少大奖数量上限'],
      ['实际掷骰子','开宝箱不计入探险次数，问号事件也不计入','10 / 20 / 35 次各领一次'],
      ['消耗祈愿石，十连计十次','开启奖励宝箱','各阶梯奖励限领一次']
    ][scene];
  }
  const pct = n => Number((n*100).toFixed(2))+'%';
  const ratio = (a,b) => b ? a/b : a ? Infinity : 0;
  const tier = (v,y,r) => v>r?2:v>y?1:0;
  function assess(c,t) {
    const cost=c.base+c.chest, budget=c.budget+c.chestBudget;
    const usage=ratio(cost,budget), prize=ratio(c.prize,budget), inflation=ratio(c.output,c.sink);
    const arbitrage=ratio(c.newReward,c.acquire), daily=ratio(c.maximum,c.average);
    const margin=c.income-cost, sum=c.chances.reduce((a,b)=>a+b,0);
    const unbacked=c.ledger.reduce((sum,entry)=>sum+(entry.source?0:entry.count),0);
    const fmt=n=>Number.isFinite(n)?String(+n.toFixed(2)):'∞';
    return [
      [tier(usage,.9,1),pct(usage),'黄 >90% / 红 >100%',c.chest>c.chestBudget?'补足宝箱预算':'补足活动预算'],
      [c.cap?tier(prize,.05,t[2]/100):2,pct(prize)+(c.cap?'':' · 无上限'),'黄 >5% / 红 >'+t[2]+'% 或无上限','限定大奖数量及单件价值'],
      [tier(inflation,1.2,t[0]),fmt(inflation),'黄 >1.2 / 红 >'+t[0],'降低活动期产出'],
      [Math.max(tier(arbitrage,.7,1),c.active?0:1),fmt(arbitrage)+(c.active?'':' · 无门槛'),'黄 >0.7 或无门槛 / 红 >1','设置活跃门槛并限制新号奖励'],
      [tier(daily,3,t[1]),fmt(daily)+' 倍','黄 >3 / 红 >'+t[1]+' 倍','限制单账号日发放'],
      [margin<0?2:ratio(margin,c.income)<.1?1:0,margin.toLocaleString()+' / '+pct(ratio(margin,c.income)),'红 <0 / 黄 毛利率 <10%','提高收入覆盖或减少奖励成本'],
      [Math.abs(sum-100)>1e-8||!c.public||!c.pity?2:0,fmt(sum)+'%','合计 100% · 已公示 · 保底可达','归一化概率，公示并启用可达保底'],
      [unbacked?2:0,unbacked+' 笔','无来源发放 = 0','为未对账发放匹配预算来源']
    ];
  }
  function repair(c,t) {
    const risks=assess(c,t).map(r=>r[0]);
    if(risks[0]) {c.chestBudget=c.chest;c.budget=Math.max(c.budget,Math.ceil((c.base+c.chest)/.89)-c.chestBudget)}
    if(risks[1]) {c.cap=c.cap||10;c.prize=Math.min(c.prize,Math.floor((c.budget+c.chestBudget)*Math.min(5,t[2])/100))}
    if(risks[2]) c.output=Math.floor(c.sink*Math.min(1.2,t[0]));
    if(risks[3]) {c.active=true;c.newReward=Math.min(c.newReward,Math.floor(c.acquire*.7))}
    if(risks[4]) c.maximum=Math.floor(c.average*Math.min(3,t[1]));
    if(risks[5]) c.income=Math.max(1,Math.ceil((c.base+c.chest)/.89));
    if(risks[6]) {const sum=c.chances.reduce((a,b)=>a+b,0);let left=10000;
      c.chances=c.chances.map((n,i)=>{const share=i===c.chances.length-1?left:sum?Math.floor(n/sum*10000):0;left-=share;return share/100});
      c.public=true;c.pity=true}
    if(risks[7]) {const pending=c.ledger.find(e=>!e.source);c.ledger[0].count+=pending.count;pending.count=0}
  }
  const activities=['未来之旅','神像祈愿','周末集章','好友补给站','星图签到','夏日寻宝','组队挑战','连续登录','每日任务','里程奖励','月度冲刺','活跃回馈'];
  const reviews=['计数口径：开宝箱不计入探险次数','抽奖配置：概率公示与保底同步校验','邀请奖励：以首日活跃确认有效拉新'];
  const bad=[
    ['宝箱格触发三连开','探险次数不变','累计三次','口径模糊','补规则'],
    ['榜单奖励未填份数','拦截提交','通过','模型抽取遗漏','改 Prompt'],
    ['十连祈愿','累计十次','累计一次','口径模糊','补规则'],
    ['跨品类复用预算线','使用业务红线','沿用默认线','阈值不当','调参数'],
    ['未录入宝箱成本','计入总成本','仅计阶段奖励','模型抽取遗漏','改 Prompt'],
    ['重复邀请同一好友','去重计数','重复计数','口径模糊','补规则'],
    ['低消耗期积分发放','按业务预警','漏报','阈值不当','调参数'],
    ['保底次数超活动上限','拦截方案','通过','模型抽取遗漏','补规则']
  ];
  function monitor(b,activity) {
    const unit=(b+2)*(activity?410:560);
    return {unit,minutes:[0,10,20,30,40,50,60],expected:Array.from({length:7},(_,i)=>i*unit),actual:[0],funded:[0],times:[0],stopped:false,warns:0,warning:false};
  }
  function tick(m,fault) {
    const i=m.actual.length;if(i>=m.minutes.length||m.stopped)return;
    const deviation=fault?[0,.32,.36,1.4][i]:.02;
    const next=Math.round(m.expected[i]*(1+deviation));
    m.actual.push(next);m.funded.push(fault?m.expected[i]:next);m.times.push(m.minutes[i]);
    const delta=next/m.expected[i]-1;m.warns=delta>.3?m.warns+1:0;
    m.warning=m.warns>=2;m.stopped=delta>.5;
  }
  function create(){
    return names.map((name,b)=>{
      const running=[12,8,10,6][b], pending=[3,2,1,2][b];
      const make=(title,status,i,scene)=>{
        const c=config(scene);if(status==='运行中'){repair(c,limits[b]);if(title==='未来之旅')c.output=14500}
        return {id:'OP-'+(26001+b*100+i),title,status,scene,c,owner:['林舟','Jerry','陈一','季宁'][i%4],date:['06/05','06/04','06/03','06/02','06/01'][Math.min(4,Math.floor(i/4))]+' '+['09:40','09:25','09:12','08:55'][i%4]};
      };
      const plans=Array.from({length:pending},(_,i)=>make(scenarios[i][0],'待审批',i,i));
      for(let i=0;i<running;i++) plans.push(make(activities[i],'运行中',pending+i,i===0?1:i===1?2:i%3));
      plans.push(...['草稿','校验中','已结束','已结束'].map((s,i)=>make(['跨年集章','好友里程计划','秋日签到','周末回馈'][i],s,30+i,i%3)));
      const alerts=Array.from({length:[1,2,1,1][b]+2},(_,i)=>({activity:i===0?'未来之旅':'神像祈愿',today:i<[1,2,1,1][b],time:i===0?'12/05 09:30':i<[1,2,1,1][b]?'12/05 08:20':'12/0'+(5-i)+' 16:40',status:i===0?'已熔断':'已恢复',description:i===0?'阶段奖励发放高于同期预期':'核对奖励预算后恢复发放'}));
      const monitorStates=[monitor(b,0),monitor(b,1)];while(!monitorStates[0].stopped)tick(monitorStates[0],true); tick(monitorStates[1],false);
      return {name,plans,alerts,monitorStates,enabled:rules.map(()=>true),limits:[...limits[b]],date:['2026.05.08','2026.06.12','2026.07.03','2026.08.14'][b],kb:['计数口径','奖励预算','发放与对账'],actual:[24,32,29,42,36,48,46].map(n=>n*(1000+b*225)),budget:[32,36,36,45,43,50,52].map(n=>n*(1000+b*225))};
    });
  }
  const evaluation={size:200,recall:[65,73,79,84,88,92],falseRate:[30,25,19,15,11,8],error:['±15%','0']};
  const snapshot={date:'2026.12.05',days:['11/29','11/30','12/01','12/02','12/03','12/04','12/05'],reviews:reviews.map((title,i)=>({title,activity:scenarios[[1,2,0][i]][0],owner:['Jerry','林舟','陈一'][i],date:'2026.12.0'+(4-i)}))};
  return {snapshot,names,statuses,scenarios,rules,config,counts,assess,repair,create,monitor,tick,reviews,bad,evaluation};
})();
