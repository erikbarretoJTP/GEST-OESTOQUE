// Dashboard: card IUP (saídas ÷ entradas no mês, meta ≥ 95%) no lugar do card "Entradas sem saída".
// A aba "Entradas sem saída" (tela 10) sai do menu: o mesmo acompanhamento fica em Movimentações → Recebimento de peças.
// IUP = saídas SO (baixa de material) ÷ entradas REC (recebimento), em R$, dos meses marcados (só 2026); respeita os filtros de
// estoque e grupo do dashboard; grupos de serviço (SERV...) não entram. Dados: window.JTP_MOVES (robô do Azure).
(function(){
const META=95;
const brl=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const monthLabel=k=>k.slice(5,7)+'/'+k.slice(0,4);
let chosen=null,aberto=false;   // chosen: Set de meses 'AAAA-MM' (null = último mês)
function calc(meses){
  const u=$('unit')?.value||'all';let ent=0,sai=0;
  for(const m of window.JTP_MOVES||[]){
    if(!meses.has(String(m.day).slice(0,7)))continue;
    if(u!=='all'&&m.unit!==u)continue;
    if(/^SERV/i.test(m.group||''))continue;
    if(typeof matchesGroup==='function'&&!matchesGroup(m.group))continue;
    if(m.kind==='REC')ent+=m.value;else if(m.kind==='SO')sai+=-m.value;
  }
  return{ent,sai,pct:ent>0?sai/ent*100:null};
}
function card(){
  const cards=document.getElementById('content')?.querySelector('.cards');if(!cards)return;
  cards.querySelector('.inflow-kpi')?.classList.add('kpi-hidden');
  let el=cards.querySelector('.iup-kpi');
  if(!el){el=document.createElement('div');el.className='card iup-kpi';const ref=cards.querySelector('.inflow-kpi')||cards.querySelector('.pending-entry-kpi');if(ref)ref.after(el);else cards.append(el);}
  el.title='IUP = saídas (SO) ÷ entradas (recebimento) dos meses marcados, em R$. Meta: 95% ou mais. Serviços não entram.';
  const months=[...new Set((window.JTP_MOVES||[]).filter(m=>m.kind==='REC'&&String(m.day).startsWith('2026')).map(m=>String(m.day).slice(0,7)))].sort();
  if(!months.length){el.innerHTML='<div class="card-top"><span class="label">IUP</span></div><div class="value">—</div><small>Sem movimento de 2026 importado.</small>';return;}
  if(!chosen||![...chosen].some(m=>months.includes(m)))chosen=new Set([months[months.length-1]]);
  const sel=new Set([...chosen].filter(m=>months.includes(m))),todos=sel.size===months.length;
  const rot=todos?'2026 inteiro':sel.size===1?monthLabel([...sel][0]):`${sel.size} meses`;
  const r=calc(sel),ok=r.pct!=null&&r.pct>=META,cor=r.pct==null?'':ok?'#166534':'#B91C1C';
  el.innerHTML=`<div class="card-top"><span class="label">IUP</span><details class="iup-meses"${aberto?' open':''}><summary>${rot}</summary><div class="iup-lista">`+
    `<label><input type="checkbox" data-iup="todos" ${todos?'checked':''}> <b>Todos os meses</b></label>`+
    months.slice().reverse().map(k=>`<label><input type="checkbox" data-iup="${k}" ${sel.has(k)?'checked':''}> ${monthLabel(k)}</label>`).join('')+
    `</div></details></div>`+
    `<div class="value" style="color:${cor}">${r.pct==null?'—':Math.round(r.pct)+'%'}</div>`+
    `<div class="material-exit-counts">Saídas <b>${brl(r.sai)}</b> / Entradas <b>${brl(r.ent)}</b></div><small>Saída ÷ entrada · meta 95% ${r.pct==null?'':ok?'· <b style="color:#166534">dentro da meta</b>':'· <b style="color:#B91C1C">abaixo da meta</b>'}</small>`;
  const det=el.querySelector('details');det.ontoggle=()=>{aberto=det.open;};
  el.querySelectorAll('input[data-iup]').forEach(cb=>cb.onchange=()=>{
    const k=cb.dataset.iup;
    if(k==='todos')chosen=cb.checked?new Set(months):new Set([months[months.length-1]]);
    else{const s2=new Set(sel);cb.checked?s2.add(k):s2.delete(k);chosen=s2.size?s2:new Set([k]);}
    card();
  });
}
document.addEventListener('click',e=>{if(aberto&&!e.target.closest('.iup-meses')){aberto=false;document.querySelector('.iup-meses')?.removeAttribute('open');}});
function hideTab(){const b=document.getElementById('nav')?.querySelector('button[data-page="10"]');if(b)b.hidden=true;}
const prev=render;
render=function(){
  if(page===10)page=11;
  const out=prev.apply(this,arguments);
  hideTab();
  if(page===0){try{card();}catch(e){}}
  return out;
};
try{hideTab();}catch{}
})();
