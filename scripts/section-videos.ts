// Gera os vídeos das seções da página inicial (public/videos/<seção>-<idioma>-<tema>.mp4 e .webp).
// Os textos dos formulários e serviços vêm de src/data; se eles mudarem, rode de novo.
//   npm.cmd run video:sections                          gera todos (exige ffmpeg no PATH)
//   npm.cmd run video:sections -- --so=contato,sobre    gera só estas seções
//   npm.cmd run video:sections -- --quadros=1.5,6       só salva quadros de prova em FRAMES_DIR
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import sharp from 'sharp';
import { redesignCopy } from '../src/data/redesignCopy';
import { translations } from '../src/data/translations';

const FPS = 30;
const asset = (path: string, type: string) => `data:${type};base64,${readFileSync(`public/${path}`).toString('base64')}`;
const font = (file: string) => asset(`fonts/${file}`, 'font/woff2');
const picture = (path: string) => asset(path, 'image/webp');
const themes = {
  dark: { bg: '#020916', fg: '#ffffff', accent: '#22d3ee', ink: '#020916', bubble: '#0f4a45' },
  light: { bg: '#f6fbff', fg: '#06111f', accent: '#0e7490', ink: '#ffffff', bubble: '#c9f0e4' },
};
type Language = 'pt-BR' | 'en';
type Theme = keyof typeof themes;

// ---------- Contato ----------
const contactText = {
  'pt-BR': { steps: ['Toque no que você quer criar', 'Diga o seu nome', 'Envie no WhatsApp'], done: 'Pronto! Agora é com a AXIS.', person: 'Maria', chat: 'Conversa no WhatsApp', example: 'Exemplo' },
  en: { steps: ['Tap what you want to create', 'Tell us your name', 'Send it on WhatsApp'], done: 'Done! AXIS takes it from here.', person: 'Maria', chat: 'WhatsApp chat', example: 'Example' },
};
function contactScene(language: Language, theme: Theme) {
  const copy = redesignCopy[language].contact, text = contactText[language], color = themes[theme];
  const lines = [translations[language].contact.briefingIntro, '', `${copy.goalLabel}: ${copy.goals[0].label}`, `${copy.problemsLabel}: ${copy.problems[0]}`, `${translations[language].contact.fields.name}: ${text.person}`];
  const arrow = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:400;src:url(${font('inter-1.woff2')})}
@font-face{font-family:Editorial;src:url(${font('instrument-serif-0.woff2')})}
*{box-sizing:border-box;margin:0}
body{width:360px;height:630px;overflow:hidden;background:${color.bg};color:${color.fg};font:400 15px/1.35 Inter,sans-serif;position:relative}
svg{width:18px;height:18px;fill:none;stroke:${color.accent};stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.glow{position:absolute;inset:-20% -30% auto;height:70%;background:radial-gradient(closest-side,color-mix(in srgb,${color.accent} 17%,transparent),transparent)}
.cap{position:absolute;top:30px;left:26px;right:26px;height:92px;display:flex;flex-direction:column;justify-content:center;font:400 35px/1 Editorial,serif;letter-spacing:-.01em;text-wrap:balance}
.cap small{font:600 13px/1 Inter;color:${color.accent};margin-bottom:9px;letter-spacing:.02em}
.phone{position:absolute;left:9px;right:9px;top:138px;height:580px;transform:scale(.9);transform-origin:50% 0;border:1px solid color-mix(in srgb,${color.fg} 24%,transparent);border-radius:34px;background:color-mix(in srgb,${color.fg} 5%,${color.bg});overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.28)}
.screen{position:absolute;inset:0;padding:26px 18px}
h2{font:650 20px/1.2 Inter;letter-spacing:-.02em;margin-bottom:15px}
.goal{display:flex;align-items:center;justify-content:space-between;gap:8px;height:66px;padding:0 14px;margin-bottom:9px;border:1px solid color-mix(in srgb,${color.fg} 20%,transparent);border-radius:14px;background:color-mix(in srgb,${color.fg} 4%,transparent)}
.goal strong{display:block;font-weight:600;font-size:16px}.goal span span{font-size:12.5px;line-height:1.25;display:block;color:color-mix(in srgb,${color.fg} 66%,transparent)}
.on{border-color:${color.accent}!important;background:color-mix(in srgb,${color.accent} 18%,transparent)!important}
label{font-size:13px;color:color-mix(in srgb,${color.fg} 66%,transparent)}
.input{height:42px;border-bottom:2px solid ${color.accent};font-size:21px;display:flex;align-items:center;margin-bottom:22px}.caret{width:2px;height:23px;background:${color.accent};margin-left:2px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:11px 0 26px}.chip{border:1px solid color-mix(in srgb,${color.fg} 20%,transparent);border-radius:12px;padding:10px 12px;font-size:13.5px}
.button{height:52px;border-radius:26px;background:${color.accent};color:${color.ink};font-weight:650;font-size:15px;display:flex;align-items:center;justify-content:center}
.head{display:flex;align-items:center;gap:11px;padding-bottom:15px;border-bottom:1px solid color-mix(in srgb,${color.fg} 14%,transparent)}.head i{width:40px;height:40px;border-radius:50%;background:${color.accent};color:${color.ink};font:800 11px/40px Inter;text-align:center}.head strong{display:block;font-size:16px}.head span{font-size:12.5px;color:color-mix(in srgb,${color.fg} 66%,transparent)}
.msg{position:absolute;left:18px;width:250px;border-radius:18px;padding:13px 14px;font-size:14px;line-height:1.42}.msg p{min-height:8px}
.send{position:absolute;right:15px;top:374px;width:46px;height:46px;border-radius:50%;background:${color.accent};display:grid;place-items:center}.send svg{stroke:${color.ink}}
.tick{position:absolute;right:13px;bottom:7px}.tick svg{width:15px;height:15px}
.tap{position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;background:color-mix(in srgb,${color.fg} 26%,transparent);border:2px solid ${color.fg};z-index:5}
.ring{position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;border:2px solid ${color.accent};z-index:4}
.ex{position:absolute;right:18px;top:38px;font-size:11.5px;color:color-mix(in srgb,${color.fg} 66%,transparent)}
</style><div class="glow"></div>
${text.steps.map((step, i) => `<div class="cap"><small>${i + 1} / 3</small>${step}</div>`).join('')}<div class="cap">${text.done}</div>
<div class="phone">
<div class="screen" id="s0"><h2>${copy.goalsTitle}</h2>${copy.goals.map((goal, i) => `<div class="goal" id="g${i}"><span><strong>${goal.label}</strong><span>${goal.hint}</span></span>${arrow}</div>`).join('')}</div>
<div class="screen" id="s1"><h2>${copy.contactTitle}</h2><label>${copy.nameLabel}</label><div class="input"><span id="name"></span><i class="caret"></i></div><label>${copy.problemsTitle}</label><div class="chips">${copy.problems.slice(0, 4).map((problem, i) => `<div class="chip" id="c${i}">${problem}</div>`).join('')}</div><div class="button" id="submit">${copy.submit}</div></div>
<div class="screen" id="s2"><div class="head"><i>AXIS</i><div><strong>AXIS</strong><span>${text.chat}</span></div></div><span class="ex">${text.example}</span><div class="msg" id="msg">${lines.map(line => `<p>${line}</p>`).join('')}<div class="tick"><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5"/></svg></div></div><div class="send" id="send">${arrow}</div></div>
<div class="ring"></div><div class="tap"></div></div>
<script>
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],clamp=v=>Math.min(1,Math.max(0,v));
const ease=v=>1-Math.pow(1-clamp(v),3),p=(t,a,b)=>clamp((t-a)/(b-a)),mix=(a,b,v)=>a+(b-a)*v,smooth=v=>v*v*(3-2*v);
const center=s=>{const a=$(s).getBoundingClientRect(),b=$('.phone').getBoundingClientRect();return[(a.left-b.left+a.width/2)/.9,(a.top-b.top+a.height/2)/.9]};
// O celular é desenhado em 90%; as medidas voltam à escala dele.
function measure(){all('.screen').forEach(e=>e.style.transform='none');const g=center('#g0'),c=center('#c0'),s=center('#submit'),w=center('#send');
  // [instante, x, y]; o dedo anda até cada ponto e toca nele.
  at=[[0,250,480],[1.5,250,480],[2.3,g[0]+60,g[1]+4],[3.3,g[0]+60,g[1]+4],[5.2,250,440],[5.9,c[0],c[1]+4],[6.5,c[0],c[1]+4],[7.3,s[0]+40,s[1]],[8.3,s[0]+40,s[1]],[9.6,240,470],[10.2,w[0],w[1]],[11,w[0],w[1]],[11.6,300,560]]}
const taps=[2.5,6.1,7.6,10.4],name=${JSON.stringify(text.person)},edges=[0,3.2,8.2,11.1,99];
window.frame=t=>{
  all('.cap').forEach((e,i)=>{const inn=i?ease(p(t,edges[i],edges[i]+.45)):1,out=i<3?ease(p(t,edges[i+1]-.12,edges[i+1]+.12)):0;e.style.opacity=inn*(1-out);e.style.transform='translateY('+(mix(14,0,inn)-10*out)+'px)'});
  [[0,3.2],[3.2,8.2],[8.2,99]].forEach(([a,b],i)=>{const inn=i?ease(p(t,a,a+.55)):1,out=ease(p(t,b,b+.55));$('#s'+i).style.transform='translateX('+(mix(110,0,inn)-110*out)+'%)'});
  $('#g0').classList.toggle('on',t>=2.5);$('#c0').classList.toggle('on',t>=6.1);
  $('#name').textContent=name.slice(0,Math.round(p(t,4.1,5)*name.length));$('.caret').style.opacity=t<5.6&&(t>4&&t<5||Math.floor(t*2)%2===0)?1:0;
  const press=(s,a)=>$(s).style.scale=1-.05*Math.sin(Math.PI*p(t,a,a+.3));press('#g0',2.5);press('#c0',6.1);press('#submit',7.6);press('#send',10.4);
  // A mensagem sai da caixa de texto e sobe para a conversa.
  const sent=ease(p(t,10.5,11.1)),m=$('#msg');m.style.top=mix(424-m.offsetHeight,112,sent)+'px';m.style.left=mix(15,72,sent)+'px';
  m.style.background=sent>0?'color-mix(in srgb,${color.bubble} '+sent*100+'%,transparent)':'transparent';m.style.boxShadow='inset 0 0 0 1px color-mix(in srgb,${color.fg} '+(1-sent)*28+'%,transparent)';$('.tick').style.opacity=ease(p(t,11.1,11.4));
  let k=0;while(k<at.length-2&&t>at[k+1][0])k++;const v=smooth(p(t,at[k][0],at[k+1][0])),x=mix(at[k][1],at[k+1][1],v),y=mix(at[k][2],at[k+1][2],v);
  const tap=$('.tap'),ring=$('.ring'),hit=taps.find(a=>t>=a-.12&&t<a+.5);
  tap.style.left=ring.style.left=x+'px';tap.style.top=ring.style.top=y+'px';
  tap.style.opacity=Math.max(p(t,1.4,1.8)*(1-p(t,3,3.3)),p(t,5.3,5.6)*(1-p(t,7.9,8.2)),p(t,9.5,9.8)*(1-p(t,10.8,11.1)));
  tap.style.scale=hit?1-.22*Math.sin(Math.PI*p(t,hit-.12,hit+.2)):1;const r=hit?p(t,hit,hit+.5):0;ring.style.opacity=r?1-r:0;ring.style.scale=1+r*1.3;
  document.body.style.opacity=1-ease(p(t,13.4-.35,13.4))*(1);
};
document.documentElement.style.background='${color.bg}';
window.ready=document.fonts.ready.then(()=>Promise.all([document.fonts.load('600 16px Inter'),document.fonts.load('35px Editorial')])).then(()=>{measure();window.frame(0)});
</script>`;
}

// ---------- Base das cenas de Sobre, Proposta, Serviços e fechamento ----------
// A borda é lisa, na cor do fundo do site: a moldura pode ter outro formato sem aparecer emenda.
type Scene = { width: number; height: number; css: string; body: string; captions: string[]; edges: number[]; frame: string; duration: number };

function page(theme: Theme, scene: Scene) {
  const color = themes[theme];
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:400;src:url(${font('inter-1.woff2')})}
@font-face{font-family:Editorial;src:url(${font('instrument-serif-0.woff2')})}
*{box-sizing:border-box;margin:0}
body{--bg:${color.bg};--fg:${color.fg};--accent:${color.accent};--ink:${color.ink};--bubble:${color.bubble};--line:color-mix(in srgb,var(--fg) 20%,transparent);--soft:color-mix(in srgb,var(--fg) 66%,transparent);--card:color-mix(in srgb,var(--fg) 5%,var(--bg));
width:${scene.width}px;height:${scene.height}px;overflow:hidden;background:var(--bg);color:var(--fg);font:400 15px/1.35 Inter,sans-serif;position:relative}
.glow{position:absolute;inset:4%;background:radial-gradient(closest-side,color-mix(in srgb,var(--accent) 15%,transparent),transparent)}
svg{width:18px;height:18px;fill:none;stroke:var(--accent);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;flex:none}
.cap{position:absolute;top:24px;left:24px;right:24px;height:80px;display:flex;align-items:center;font:400 32px/1 Editorial,serif;letter-spacing:-.01em;text-wrap:balance}
.stage{position:absolute;left:24px;right:24px;top:118px;bottom:24px}.layer{position:absolute;inset:0}
.card{border:1px solid var(--line);border-radius:18px;background:var(--card)}
.bubble{position:absolute;max-width:236px;padding:12px 15px;border-radius:18px;font-size:16px;line-height:1.35}
.them{background:var(--card);border:1px solid var(--line)}.me{background:var(--bubble)}
.tag{font-size:12.5px;color:var(--soft)}
${scene.css}
</style><div class="glow"></div>
${scene.captions.map(caption => `<div class="cap"><span>${caption}</span></div>`).join('')}
<div class="stage">${scene.body}</div>
<script>
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],clamp=v=>Math.min(1,Math.max(0,v));
const p=(t,a,b)=>clamp((t-a)/(b-a)),ease=v=>1-Math.pow(1-clamp(v),3),mix=(a,b,v)=>a+(b-a)*v,smooth=v=>v*v*(3-2*v);
const show=(e,t,a,dy=16)=>{const v=ease(p(t,a,a+.5));e.style.opacity=v;e.style.transform='translateY('+mix(dy,0,v)+'px)'};
const edges=${JSON.stringify([...scene.edges, 99])},END=${scene.duration};
const between=(e,t,a,b,first)=>{const i=first?1:ease(p(t,a,a+.5)),o=ease(p(t,b-.1,b+.3));e.style.opacity=i*(1-o);e.style.transform='translateX('+(mix(40,0,i)-40*o)+'px)'};
const draw=t=>{${scene.frame}};
window.frame=t=>{
  all('.cap').forEach((e,i)=>{const n=i?ease(p(t,edges[i]+.1,edges[i]+.55)):1,o=ease(p(t,edges[i+1]-.15,edges[i+1]+.1));e.style.opacity=n*(1-o);e.style.transform='translateY('+(mix(14,0,n)-10*o)+'px)'});
  draw(t);document.body.style.opacity=1-ease(p(t,END-.35,END));
};
document.documentElement.style.background='${color.bg}';
window.ready=Promise.all([document.fonts.load('16px Inter'),document.fonts.load('32px Editorial'),...all('img').map(i=>i.decode())]).then(()=>window.frame(0));
</script>`;
}
const tick = '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5"/></svg>';

// ---------- Sobre: conversa, proposta, aprovação e entrega ----------
const aboutText = {
  'pt-BR': { captions: ['Conversamos sobre a sua rotina', 'Você recebe a proposta', 'Aprovou? Acompanhe cada etapa'], ask: 'Como a sua empresa trabalha hoje?', answer: 'Quase tudo em planilha. Toma muito tempo.', reply: 'Vamos resolver isso.', example: 'Exemplo de conversa', proposal: 'Proposta', rows: ['O que será feito', 'Prazo', 'Valor'], approve: 'Aprovar proposta', approved: 'Proposta aprovada', steps: ['Planejamento', 'Criação', 'Testes', 'Entrega'] },
  en: { captions: ['We talk about how you work', 'You get a proposal', 'Approved? Follow every step'], ask: 'How does your business work today?', answer: 'Mostly spreadsheets. It takes too long.', reply: "Let's fix that.", example: 'Sample chat', proposal: 'Proposal', rows: ['What will be done', 'Timeline', 'Price'], approve: 'Approve proposal', approved: 'Proposal approved', steps: ['Planning', 'Building', 'Testing', 'Delivery'] },
};
function aboutScene(language: Language, theme: Theme) {
  const text = aboutText[language];
  return page(theme, {
    width: 360, height: 450, duration: 13, captions: text.captions, edges: [0, 4, 8],
    css: `#doc{padding:20px;height:268px}.row{display:flex;align-items:center;gap:12px;height:58px;border-top:1px solid var(--line)}.row div{flex:1}.row strong{font-weight:600;display:block}.row i{display:block;height:6px;margin-top:8px;border-radius:6px;background:color-mix(in srgb,var(--fg) 22%,transparent);transform-origin:0 0}
.approve{height:52px;border-radius:26px;display:grid;place-items:center;font-weight:600;font-size:16px;background:var(--accent);color:var(--ink)}
.step{display:flex;align-items:center;gap:12px;height:51px;font-size:17px}.dot{width:28px;height:28px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center}.dot svg{width:15px;height:15px}`,
    body: `<div class="layer" id="a"><div class="bubble them" style="left:0;top:4px">${text.ask}</div><div class="bubble me" style="right:0;top:82px">${text.answer}</div><div class="bubble them" style="left:0;top:162px">${text.reply}</div><span class="tag" style="position:absolute;left:0;bottom:8px">${text.example}</span></div>
<div class="layer" id="b"><div class="card" id="doc"><h2 style="font:400 28px/1 Editorial;margin-bottom:16px">${text.proposal}</h2>${text.rows.map((row, i) => `<div class="row"><div><strong>${row}</strong><i style="width:${[92, 54, 40][i]}%"></i></div>${tick}</div>`).join('')}</div></div>
<div class="layer" id="c"><div class="approve"><span>${text.approve}</span></div><div style="margin-top:14px">${text.steps.map(step => `<div class="step"><span class="dot">${tick}</span>${step}</div>`).join('')}</div></div>`,
    frame: `between($('#a'),t,0,4,1);between($('#b'),t,4,8);between($('#c'),t,8,99);
all('.bubble').forEach((e,i)=>show(e,t,[.1,1.2,2.4][i]));
all('.row i').forEach((e,i)=>e.style.transform='scaleX('+ease(p(t,4.6+i*.7,5.3+i*.7))+')');all('.row svg').forEach((e,i)=>e.style.opacity=ease(p(t,5.2+i*.7,5.5+i*.7)));
const b=$('.approve');b.style.scale=1-.05*Math.sin(Math.PI*p(t,9,9.3));b.firstChild.textContent=t<9.2?${JSON.stringify(text.approve)}:${JSON.stringify(text.approved)};
all('.step').forEach((e,i)=>{const v=ease(p(t,9.5+i*.6,9.9+i*.6));e.style.opacity=.45+.55*v;e.querySelector('svg').style.opacity=v;e.firstChild.style.borderColor=v>.5?'var(--accent)':'var(--line)'});`,
  });
}

// ---------- Proposta: do espalhado para um sistema, entregue em partes ----------
const proposalText = {
  'pt-BR': { captions: ['Informação espalhada', 'Tudo em um só sistema', 'Você usa cada parte assim que fica pronta'], loose: ['Planilhas', 'Mensagens', 'Papéis', 'E-mails', 'Anotações'], parts: ['Estoque', 'Pedidos', 'Clientes', 'Relatórios'], system: 'Seu sistema', ready: 'Em uso', doing: 'Em construção' },
  en: { captions: ['Scattered information', 'Everything in one system', 'Use each part as soon as it is ready'], loose: ['Spreadsheets', 'Messages', 'Papers', 'Emails', 'Notes'], parts: ['Stock', 'Orders', 'Customers', 'Reports'], system: 'Your system', ready: 'In use', doing: 'In progress' },
};
function proposalScene(language: Language, theme: Theme) {
  const text = proposalText[language];
  return page(theme, {
    width: 360, height: 450, duration: 13, captions: text.captions, edges: [0, 3.6, 7.4],
    css: `.loose{position:absolute;padding:15px 18px;font-size:17px;box-shadow:0 14px 34px rgba(0,0,0,.18)}#sys{position:absolute;inset:0 0 6px;padding:18px}.top{display:flex;align-items:center;gap:9px;margin-bottom:16px;font-weight:600;font-size:17px}.top i{width:10px;height:10px;border-radius:50%;background:var(--accent)}
.parts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.part{height:98px;padding:14px;border:1.5px solid var(--line);border-radius:14px;display:flex;flex-direction:column;justify-content:space-between;font-size:17px;background:var(--bg)}.state{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--soft)}.state svg{width:15px;height:15px}`,
    body: `<div class="card" id="sys"><div class="top"><i></i>${text.system}</div><div class="parts">${text.parts.map(part => `<div class="part">${part}<span class="state">${tick}<span></span></span></div>`).join('')}</div></div>${text.loose.map(item => `<div class="card loose">${item}</div>`).join('')}`,
    frame: `const spot=[[4,10,-7],[168,34,6],[92,104,-3],[6,186,5],[172,200,-6]];
all('.loose').forEach((e,i)=>{const v=ease(p(t,.05+i*.12,.5+i*.12)),g=smooth(p(t,3.3+i*.12,4.2+i*.12)),w=e.offsetWidth/2,x=mix(spot[i][0],156-w,g)+Math.sin(t*1.5+i*2)*5*(1-g),y=mix(spot[i][1],110,g)+Math.cos(t*1.3+i)*5*(1-g);e.style.transform='translate('+x+'px,'+y+'px) rotate('+spot[i][2]*(1-g)+'deg) scale('+mix(1,.3,g)+')';e.style.opacity=v*(1-p(g,.75,1))});
const s=ease(p(t,3.9,4.7));$('#sys').style.opacity=s;$('#sys').style.transform='scale('+mix(.8,1,s)+')';
all('.part').forEach((e,i)=>{const v=ease(p(t,4.6+i*.3,5.1+i*.3)),d=t>=8.2+i*.95,later=p(t,7.5,7.9);e.style.opacity=v;e.style.borderColor=d?'var(--accent)':'var(--line)';const q=e.querySelector('.state');q.style.opacity=later;q.querySelector('svg').style.display=d?'block':'none';q.lastChild.textContent=d?${JSON.stringify(text.ready)}:${JSON.stringify(text.doing)};e.style.scale=1+.04*Math.sin(Math.PI*p(t,8.2+i*.95,8.5+i*.95))});`,
  });
}

// ---------- Serviços: um exemplo por serviço, com telas reais dos projetos ----------
const servicesText = {
  'pt-BR': { site: 'Site da CrisOn Imóveis', system: 'ASTOCK, sistema de estoque', app: 'AXIS CLIPES, em desenvolvimento', question: 'Qual é o horário de atendimento?', answer: 'De segunda a sexta, das 9h às 18h. Posso ajudar em algo mais?', example: 'Exemplo de atendimento' },
  en: { site: 'CrisOn Imóveis website', system: 'ASTOCK, inventory system', app: 'AXIS CLIPES, in development', question: 'What are your opening hours?', answer: 'Monday to Friday, 9 am to 6 pm. Can I help with anything else?', example: 'Sample support chat' },
};
function servicesScene(language: Language, theme: Theme) {
  const text = servicesText[language];
  const view = (id: string, sources: string[], label: string, ratio: string) => `<div class="layer view" id="${id}"><div class="window"><div class="dots"><i></i><i></i><i></i></div><div class="shot" style="aspect-ratio:${ratio}">${sources.map(source => `<img src="${picture(source)}">`).join('')}</div></div><p>${label}</p></div>`;
  return page(theme, {
    width: 360, height: 450, duration: 15.2, captions: translations[language].services.items.map(item => item.title), edges: [0, 3.7, 7.4, 11.1],
    css: `.cap{font-size:29px}.window{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--card);box-shadow:0 20px 46px rgba(0,0,0,.24)}.dots{display:flex;gap:6px;padding:10px 12px}.dots i{width:8px;height:8px;border-radius:50%;background:color-mix(in srgb,var(--fg) 28%,transparent)}.shot{position:relative;overflow:hidden}.shot img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top}.view p{margin-top:12px;font-size:14px;color:var(--soft)}
.wait{display:flex;gap:6px;padding:17px 18px}.wait i{width:8px;height:8px;border-radius:50%;background:var(--soft)}`,
    body: view('v0', ['portfolio/crison-card.webp'], text.site, '1.36') + view('v1', ['Astock/web/01-dashboard.webp', 'Astock/web/03-produtos.webp'], text.system, '1.36') + view('v2', ['portfolio/clipes-card.webp'], text.app, '1.6')
      + `<div class="layer" id="v3"><div class="bubble me" style="right:0;top:6px">${text.question}</div><div class="bubble them wait" style="left:0;top:92px"><i></i><i></i><i></i></div><div class="bubble them" id="answer" style="left:0;top:92px">${text.answer}</div><span class="tag" style="position:absolute;left:0;bottom:8px">${text.example}</span></div>`,
    frame: `[0,1,2,3].forEach(i=>{between($('#v'+i),t,edges[i],edges[i+1],!i);all('#v'+i+' img').forEach(e=>e.style.transform='scale('+mix(1,1.07,p(t,edges[i],edges[i]+3.9))+')')});
const second=all('#v1 img')[1];second.style.opacity=smooth(p(t,5.4,5.9));
show($('#v3 .me'),t,11.4);const w=$('.wait');w.style.opacity=p(t,12,12.2)*(1-p(t,12.9,13));all('.wait i').forEach((e,i)=>e.style.transform='translateY('+(-4*Math.max(0,Math.sin(t*8-i*.8)))+'px)');show($('#answer'),t,13,8);`,
  });
}

// ---------- Fechamento: projetos reais e o convite ----------
const closingText = { 'pt-BR': 'O próximo projeto pode ser o seu.', en: 'The next project can be yours.' };
function closingScene(language: Language, theme: Theme) {
  const projects = [['CrisOn Imóveis', 'portfolio/crison-card.webp'], ['Pizza Fire', 'portfolio/pizzafire-card.webp'], ['ASTOCK', 'Astock/web/01-dashboard.webp']];
  return page(theme, {
    width: 450, height: 360, duration: 11, captions: [], edges: [0],
    css: `.stage{inset:0}.project{position:absolute;left:75px;top:46px;width:300px;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--card);box-shadow:0 24px 54px rgba(0,0,0,.3)}.project img{display:block;width:100%;height:212px;object-fit:cover;object-position:top}.project p{padding:13px 16px;font-size:17px}
#end{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center}#end img{height:88px}#end h2{font:400 42px/1.02 Editorial;letter-spacing:-.01em;max-width:330px;text-wrap:balance}`,
    body: projects.map(([name, source]) => `<div class="project"><img src="${picture(source)}"><p>${name}</p></div>`).join('') + `<div class="layer" id="end"><img src="${picture('logo-axis-mark.webp')}"><h2>${closingText[language]}</h2></div>`,
    // Cada cartão chega à frente e empurra os anteriores para trás; no fim todos recuam.
    frame: `all('.project').forEach((e,i)=>{const a=i*2.3,n=i?ease(p(t,a,a+.8)):1;let back=0;for(let k=i+1;k<3;k++)back+=smooth(p(t,k*2.3,k*2.3+.8));const out=smooth(p(t,6.9,7.6));e.style.transform='translate('+(mix(330,0,n)-back*34)+'px,'+(-back*16-out*30)+'px) scale('+(1-back*.09-out*.12)+') rotate('+mix(8,0,n)+'deg)';e.style.opacity=(i?p(n,0,.4):1)*(1-back*.32)*(1-out);e.style.zIndex=i});
const end=$('#end');end.style.opacity=ease(p(t,7.4,8));end.style.transform='scale('+mix(.94,1,ease(p(t,7.4,8.3)))+')';`,
  });
}

// ---------- Início: a foto da seção com o ASTOCK real rodando na tela ----------
// Cantos da tela do monitor, medidos em cada foto (1536 x 1024).
const heroScreens = { dark: [[611, 319], [1134.5, 321.6], [1133.6, 650.6], [612.5, 668]], light: [[600, 323], [1211.5, 323], [1214, 690], [601, 691]] };
// Luz e sombra da cena, em coordenadas da foto: [centro x, centro y, largura, altura, força].
// contact = sombra de contato (oclusão) sob cada objeto; light = luz que a tela e o ambiente espalham.
const heroLight = {
  dark: {
    contact: [[890, 772, 330, 54, .75], [702, 868, 190, 46, .7], [490, 822, 210, 50, .7], [985, 856, 400, 54, .55], [1246, 738, 150, 34, .5], [872, 700, 720, 120, .4]],
    light: [[872, 470, 1250, 900, '48,110,205', .24], [900, 800, 620, 90, '150,190,255', .1], [1300, 480, 420, 620, '120,170,240', .1]],
    vignette: 'radial-gradient(75% 80% at 60% 52%,#fff 45%,#7c86a0 100%)', shade: 'radial-gradient(95% 95% at 46% 40%,#eef2fa 20%,#aab6cd 100%)',
  },
  light: {
    contact: [[895, 800, 340, 50, .42], [585, 880, 190, 44, .4], [492, 828, 200, 46, .4], [960, 868, 460, 52, .32], [905, 745, 760, 120, .16]],
    light: [[1420, 120, 1300, 1000, '255,236,205', .42], [905, 845, 760, 110, '255,255,255', .2]],
    vignette: 'radial-gradient(85% 90% at 66% 42%,#fff 45%,#cdd3da 100%)', shade: 'linear-gradient(200deg,#fff 30%,#e3e9f0 100%)',
  },
};
function heroScene(_language: Language, theme: Theme) {
  const shots = ['03-produtos', '27-lotes-validades', '33-relatorios', '01-dashboard'];
  const mood = heroLight[theme];
  const spot = ([x, y, w, h]: (number | string)[], paint: string) => `<div class="spot" style="left:${Number(x) - Number(w) / 2}px;top:${Number(y) - Number(h) / 2}px;width:${w}px;height:${h}px;background:${paint}"></div>`;
  const lighting = `<div class="blend" style="mix-blend-mode:multiply">${mood.contact.map(item => spot(item, `radial-gradient(closest-side,rgba(6,8,16,${item[4]}),rgba(6,8,16,${item[4] * .45}) 50%,transparent)`)).join('')}</div>
<div class="blend" style="mix-blend-mode:screen">${mood.light.map(item => spot(item, `radial-gradient(closest-side,rgba(${item[4]},${item[5]}),transparent)`)).join('')}</div>
<div class="blend" style="mix-blend-mode:multiply;background:${mood.vignette}"></div>`;
  return `<!doctype html><meta charset="utf-8"><style>*{margin:0}.blend{position:absolute;inset:0;pointer-events:none}.spot{position:absolute}#shade{position:absolute;left:0;top:0;width:1200px;height:750px;transform-origin:0 0;mix-blend-mode:multiply}body{width:1536px;height:1024px;overflow:hidden;background:#000}#scene{position:absolute;inset:0;transform-origin:58% 48%}#photo{position:absolute;width:1536px;height:1024px}
#screen{position:absolute;left:0;top:0;width:1200px;height:750px;overflow:hidden;transform-origin:0 0;filter:brightness(1)}#screen img{position:absolute;left:0;top:0;width:1200px}
#lamp{position:absolute;left:1000px;top:210px;width:520px;height:460px;background:radial-gradient(closest-side,rgba(255,176,84,.34),transparent);mix-blend-mode:screen}</style>
<div id="scene"><img id="photo" src="${picture(`photos/hero-${theme}.webp`)}"><div id="screen">${shots.map(shot => `<img src="${picture(`Astock/web/${shot}.webp`)}">`).join('')}</div>${theme === 'dark' ? '<div id="lamp"></div>' : ''}${lighting}<div id="shade" style="background:${mood.shade};box-shadow:inset 0 0 26px rgba(10,16,30,.28)"></div></div>
<script>
const END=14,all=s=>[...document.querySelectorAll(s)],p=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a))),smooth=v=>v*v*(3-2*v);
// Homografia: leva o retângulo da captura aos quatro cantos do monitor.
function warp(w,h,[a,b,c,d]){const dx1=b[0]-c[0],dy1=b[1]-c[1],dx2=d[0]-c[0],dy2=d[1]-c[1],sx=a[0]-b[0]+c[0]-d[0],sy=a[1]-b[1]+c[1]-d[1],det=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/det,k=(dx1*sy-sx*dy1)/det;
return 'matrix3d('+[(b[0]-a[0]+g*b[0])/w,(b[1]-a[1]+g*b[1])/w,0,g/w,(d[0]-a[0]+k*d[0])/h,(d[1]-a[1]+k*d[1])/h,0,k/h,0,0,1,0,a[0],a[1],0,1].join()+')'}
document.querySelector('#screen').style.transform=document.querySelector('#shade').style.transform=warp(1200,750,${JSON.stringify(heroScreens[theme])});
// Começa e termina no quadro da capa, para emendar com a imagem da página e consigo mesmo.
window.frame=t=>{const loop=Math.sin(Math.PI*t/END)**2;document.querySelector('#scene').style.transform='scale('+(1+.045*loop)+')';
  all('#screen img').forEach((e,i)=>{const a=1.4+i*2.9;e.style.opacity=smooth(p(t,a,a+.5))*(i===3?1-smooth(p(t,12.6,13.4)):1);e.style.transform='translateY('+(-150*smooth(p(t,a+.7,a+2.6)))*(i===3?0:1)+'px)'});
  const lamp=document.querySelector('#lamp');if(lamp)lamp.style.opacity=loop*(.75+.25*Math.sin(t*Math.PI*2))};
window.ready=Promise.all(all('img').map(i=>i.decode())).then(()=>window.frame(0));
</script>`;
}

type Section = { html: (language: Language, theme: Theme) => string; width: number; height: number; scale: number; duration: number; poster: number; localized: boolean; crf: number };
const sections: Record<string, Section> = {
  inicio: { html: heroScene, width: 1536, height: 1024, scale: 0.9375, duration: 14, poster: 0, localized: false, crf: 25 },
  sobre: { html: aboutScene, width: 360, height: 450, scale: 2, duration: 13, poster: 3.4, localized: true, crf: 24 },
  proposta: { html: proposalScene, width: 360, height: 450, scale: 2, duration: 13, poster: 2, localized: true, crf: 24 },
  servicos: { html: servicesScene, width: 360, height: 450, scale: 2, duration: 15.2, poster: 1, localized: true, crf: 30 },
  contato: { html: contactScene, width: 360, height: 630, scale: 2, duration: 13.4, poster: 1.3, localized: true, crf: 24 },
  final: { html: closingScene, width: 450, height: 360, scale: 2, duration: 11, poster: 1, localized: true, crf: 25 },
};

const option = (name: string) => process.argv.find(value => value.startsWith(`--${name}=`))?.split('=')[1].split(',');
const proof = option('quadros')?.map(Number);
const output = proof ? process.env.FRAMES_DIR || tmpdir() : 'public/videos';

async function render(browser: Browser, id: string, language: Language, theme: Theme) {
  const section = sections[id];
  const name = join(output, [id, section.localized && (language === 'en' ? 'en' : 'pt'), theme].filter(Boolean).join('-'));
  const tab = await browser.newPage({ viewport: { width: section.width, height: section.height }, deviceScaleFactor: section.scale });
  await tab.setContent(section.html(language, theme));
  await tab.evaluate('window.ready');
  const shot = async (time: number, type: 'png' | 'jpeg') => {
    await tab.evaluate(`window.frame(${time})`);
    return tab.screenshot(type === 'png' ? { type } : { type, quality: 96 });
  };
  if (proof) {
    for (const time of proof) writeFileSync(`${name}-${time}.png`, await shot(time, 'png'));
    await tab.close();
    return;
  }
  await sharp(await shot(section.poster, 'png')).webp({ quality: 86 }).toFile(`${name}.webp`);
  const encoder = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-threads', '2', '-preset', 'slow', '-crf', String(section.crf), '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-movflags', '+faststart', '-an', `${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = new Promise<void>((resolve, reject) => {
    encoder.on('error', reject);
    encoder.stdin.on('error', reject);
    encoder.on('close', code => code ? reject(new Error(`ffmpeg terminou com código ${code}`)) : resolve());
  });
  for (let index = 0; index < Math.round(section.duration * FPS); index++) {
    if (!encoder.stdin.write(await shot(index / FPS, 'jpeg'))) await Promise.race([finished, new Promise(resolve => encoder.stdin.once('drain', resolve))]);
  }
  encoder.stdin.end();
  await finished;
  await tab.close();
  console.log('Gerado:', `${name}.mp4`);
}

async function main() {
  const ids = option('so') ?? Object.keys(sections);
  const unknown = ids.filter(id => !sections[id]);
  if (unknown.length) throw new Error(`Seção desconhecida: ${unknown.join(', ')}`);
  mkdirSync(output, { recursive: true });
  const jobs = ids.flatMap(id => (sections[id].localized ? ['pt-BR', 'en'] as const : ['pt-BR'] as const)
    .flatMap(language => (['dark', 'light'] as const).map(theme => ({ id, language, theme }))));
  const browser = await chromium.launch();
  try {
    // Quatro por vez, para não sobrecarregar o computador.
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) await render(browser, job.id, job.language, job.theme);
    }));
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
