const chat = document.createElement('dialog');
chat.id='jerry-panel';
chat.innerHTML='<form method="dialog"><button class="dismiss">关闭</button></form><h2>问杰瑞</h2><small>简历问答 · 预置模型输出</small><div class="messages" aria-live="polite"></div><div class="suggest"></div><form class="chat-input"><input required maxlength="180" aria-label="你的问题" placeholder="输入你的问题"><button>发送</button></form>';
document.body.append(chat);
const messages=chat.querySelector('.messages');
function message(value,cls){const p=document.createElement('p');p.className=cls;p.textContent=value;messages.append(p);messages.scrollTop=messages.scrollHeight;return p;}
function ask(q){message(q,'question');const reply=message('','reply'),answer=answerJerry(q);let n=0;const timer=setInterval(()=>{reply.textContent=answer.slice(0,n+=4);messages.scrollTop=messages.scrollHeight;if(n>=answer.length)clearInterval(timer);},20);}
for(const q of ['中台团队有多少人？','你的次留数据是多少？','怎么联系你？']){const b=document.createElement('button');b.textContent=q;b.onclick=()=>ask(q);chat.querySelector('.suggest').append(b);}
chat.querySelector('.chat-input').onsubmit=e=>{e.preventDefault();const input=e.target.querySelector('input');if(input.value.trim())ask(input.value.trim());input.value='';};
document.querySelectorAll('[data-jerry-open]').forEach(b=>b.onclick=()=>{chat.showModal();chat.querySelector("input").focus();b.setAttribute('aria-expanded','true');});

chat.setAttribute('aria-label','问杰瑞');chat.onclose=()=>document.querySelectorAll('[data-jerry-open]').forEach(b=>b.setAttribute('aria-expanded','false'));
