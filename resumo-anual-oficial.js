// Dashboard executivo (tela 0) — painel "Inventário oficial · acuracidade histórica" (historical-accuracy.js):
// acrescenta o seletor de meses (igual ao do card IUP) e o resumo do período: quantidade de inventários e acuracidade.
// A garagem segue o filtro de garagem do próprio dashboard (unitMatch). Fonte: reportedAccuracy
// (ajustes importados em "Importação de dados" + informados em historical-accuracy.js). Só leitura.
(function(){
let chosen=null,aberto=false;   // chosen: Set de meses 'AAAA-MM' (mesmo seletor do card IUP); null = todos do último ano
const monthLabel=k=>k.slice(5,7)+'/'+k.slice(0,4);
const pct=n=>n==null||!isFinite(n)?'—':n.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
const mk=r=>String(r.date).slice(0,7);
function summary(list){
  const t={n:0,pos:0,neg:0,net:0,abs:0,stock:0,unk:0};
  for(const r of list){const net=historicalDeviation(r);t.n++;t.pos+=r.positive||0;t.neg+=r.negative||0;t.net+=net||0;
    if(r.positive==null&&r.negative==null)t.unk+=net||0;
    if(r.stockValue){t.abs+=Math.abs(net||0);t.stock+=r.stockValue;}}
  t.acc=t.stock?100-t.abs/t.stock*100:null;return t;
}
function record(r){
  return '<div class="accuracy-record"><div class="accuracy-heading"><div><b>'+esc(units.find(u=>u.id===r.unit)?.name)+'</b><small>'+historicalDate(r)+' · Estoque '+r.unit+'</small></div><strong>'+historicalPercentLabel(r)+'</strong></div><div class="track"><div class="fill" style="width:'+Math.max(0,Math.min(100,historicalAccuracy(r)||0))+'%"></div></div><div class="accuracy-values"><span>Desvio financeiro <b>'+money(historicalDeviation(r))+'</b></span><span>Estoque na data <b>'+historicalMoney(r.stockValue)+'</b></span></div></div>';
}
function enhance(){
  if(page!==0||typeof reportedAccuracy==='undefined')return;
  const panel=document.querySelector('.official-history-panel'),scroll=panel&&panel.querySelector('.official-history-scroll');
  if(!scroll)return;
  const mine=reportedAccuracy.filter(r=>r.date&&unitMatch(r.unit));
  const months=[...new Set(mine.map(mk))].sort();
  if(!months.length)return;
  const lastYear=months[months.length-1].slice(0,4);
  if(!chosen||![...chosen].some(m=>months.includes(m)))chosen=new Set(months.filter(m=>m.startsWith(lastYear)));
  const sel=new Set([...chosen].filter(m=>months.includes(m))),todos=sel.size===months.length;
  const anos=[...new Set([...sel].map(m=>m.slice(0,4)))],anoInteiro=anos.length===1&&months.filter(m=>m.startsWith(anos[0])).every(m=>sel.has(m));
  const rot=todos?'Todos os meses':anoInteiro?anos[0]+' inteiro':sel.size===1?monthLabel([...sel][0]):sel.size+' meses';
  const list=mine.filter(r=>sel.has(mk(r))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const t=summary(list);
  const box=document.createElement('div');box.className='oh-period';
  box.innerHTML='<div class="oh-filters"><details class="iup-meses oh-meses"'+(aberto?' open':'')+'><summary>'+rot+'</summary><div class="iup-lista oh-lista">'+
    '<label><input type="checkbox" data-oh="todos" '+(todos?'checked':'')+'> <b>Todos os meses</b></label>'+
    months.slice().reverse().map(k=>'<label><input type="checkbox" data-oh="'+k+'" '+(sel.has(k)?'checked':'')+'> '+monthLabel(k)+'</label>').join('')+
    '</div></details></div>'+
    '<div class="oh-sum"><div><span>Inventários</span><b>'+t.n+'</b></div><div class="acc"><span>Acuracidade</span><b>'+pct(t.acc)+'</b></div></div>';
  panel.querySelector('.oh-period')?.remove();
  scroll.before(box);
  scroll.innerHTML=list.length?list.map(record).join(''):'<p class="empty">Nenhum inventário oficial nos meses marcados.</p>';
  const small=panel.querySelector('.panel-heading small');if(small)small.textContent=rot;
  const det=box.querySelector('details');det.ontoggle=()=>{aberto=det.open;};
  box.querySelectorAll('input[data-oh]').forEach(cb=>cb.onchange=()=>{
    const k=cb.dataset.oh;
    if(k==='todos')chosen=cb.checked?new Set(months):new Set(months.filter(m=>m.startsWith(lastYear)));
    else{const s2=new Set(sel);cb.checked?s2.add(k):s2.delete(k);chosen=s2.size?s2:new Set([k]);}
    enhance();
  });
}
document.addEventListener('click',e=>{if(aberto&&!e.target.closest('.oh-meses')){aberto=false;document.querySelector('.oh-meses')?.removeAttribute('open');}});
const prev=render;
render=function(){const out=prev.apply(this,arguments);try{enhance();}catch(e){console.error('oficial por período',e);}return out;};
try{enhance();}catch{}
})();
