// Listas do robô do Azure (SQL 21, data-sync → window.JTP_EXTRA):
//  * Valor de estoque (tela 1): entradas dos últimos 90 dias com linha acima de R$ 1.000 e sem saída do item depois;
//  * Itens sem WMS (tela 5): última movimentação de cada item (coluna nova e no Exportar).
(function(){
const ORIG={SO:'Saída (SO)',AS:'Ajuste (AS)',EM:'Entrada manual (EM)',REC:'Recebimento',TF:'Transferência'};
let inflowPage=1;
const brD=iso=>{const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+m[1]:'';};
const days=iso=>{const t=Date.parse(String(iso).slice(0,10)+'T12:00:00');return isNaN(t)?null:Math.max(0,Math.floor((Date.now()-t)/864e5));};
const brl=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const n0=v=>Number(v||0).toLocaleString('pt-BR',{maximumFractionDigits:2});
const unitName=u=>(units.find(x=>x.id===u)||{}).name||u;
const desc=sku=>(window.JTP_ITEM_DESCRIPTIONS||{})[sku]||'';
const unitOk=u=>{const f=$('unit')&&$('unit').value;return !f||f==='all'||f===u;};
const grpOk=g=>{try{return typeof groupMatch!=='function'||groupMatch(g);}catch(e){return true;}};
let lastIdx=null,lastKey='';
function lastMoves(){
  const ex=window.JTP_EXTRA&&window.JTP_EXTRA.lastmove||{};
  const key=Object.keys(ex).map(u=>u+(ex[u].at||'')).join('|');
  if(key===lastKey&&lastIdx)return lastIdx;
  const m=new Map();
  Object.keys(ex).forEach(u=>(ex[u].rows||[]).forEach(r=>m.set(u+'|'+r[0],{day:r[1],kind:r[2]})));
  lastIdx=m;lastKey=key;return m;
}
function lastMoveText(u,sku){
  const ex=window.JTP_EXTRA&&window.JTP_EXTRA.lastmove||{};
  if(!ex[u])return null;
  const r=lastMoves().get(u+'|'+sku);
  if(!r)return {txt:'Sem movimentação desde '+brD(ex[u].since||''),sub:'',d:null};
  const d=days(r.day);
  return {txt:brD(r.day),sub:(ORIG[r.kind]||r.kind)+(d!=null?' · há '+d+' dia'+(d===1?'':'s'):''),d};
}
function csv(rows,name){
  const head=Object.keys(rows[0]||{});
  const q=v=>{const s=String(v==null?'':v);return /[";\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  const body='﻿'+[head.join(';')].concat(rows.map(r=>head.map(h=>q(r[h])).join(';'))).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
}
function inflowRows(){
  const ex=window.JTP_EXTRA&&window.JTP_EXTRA.inflow||{},out=[];
  Object.keys(ex).forEach(u=>{if(!unitOk(u))return;(ex[u].rows||[]).forEach(r=>{
    const sku=String(r[0]),st=stockIndex.get(u+'|'+sku),g=String(r[6]||st&&st.group||'');
    if(!grpOk(g))return;
    out.push({u,sku,name:desc(sku)||(st&&st.name)||'',group:g,day:r[1],doc:r[2],supplier:r[3],qty:Number(r[4]),value:Number(r[5]),stock:st?Number(st.qty):0,measure:st?st.measure:'',stockValue:st?Number(st.totalValue):0});
  });});
  return out.sort((a,b)=>b.value-a.value);
}
function inflowPanel(){
  const ex=window.JTP_EXTRA&&window.JTP_EXTRA.inflow||{};
  if(!Object.keys(ex).length)return null;
  const rows=inflowRows(),total=rows.reduce((s,r)=>s+r.value,0),pages=Math.max(1,Math.ceil(rows.length/30));
  inflowPage=Math.min(Math.max(1,inflowPage),pages);
  const shown=rows.slice((inflowPage-1)*30,inflowPage*30);
  const upto=Object.values(ex).map(x=>x.until).filter(Boolean).sort().pop();
  const el=document.createElement('div');el.className='panel table-panel';el.id='inflow-panel';
  el.innerHTML=`<div class="panel-heading"><h2>Entradas acima de R$ 1.000 sem saída</h2><small>${rows.length} entradas · ${brl(total)} · últimos 90 dias${upto?' · movimento até '+brD(upto):''}</small></div>
  <p class="source-note">Recebimentos com valor da linha acima de R$ 1.000 em que o item não teve nenhuma saída (SO, ajuste negativo ou transferência) na garagem depois da entrada. Ajuda a achar compras que estão inflando o estoque.</p>
  ${rows.length?table(['GARAGEM','CÓDIGO / DESCRIÇÃO','GRUPO','ENTRADA','QTD. ENTRADA','VALOR ENTRADA','SALDO HOJE'],shown.map(r=>{const d=days(r.day);return `<tr><td>${esc(unitName(r.u))}<small>Estoque ${esc(r.u)}</small></td><td><b>${esc(r.sku)}</b><small>${esc(r.name)}</small></td><td>${esc(r.group)}</td><td>${esc(brD(r.day))}<small>${esc(r.doc?'Doc. '+r.doc:'')}${r.supplier?' · '+esc(r.supplier):''}</small><small>${d!=null?'há '+d+' dias sem saída':''}</small></td><td>${n0(r.qty)}</td><td><b>${brl(r.value)}</b></td><td>${n0(r.stock)} ${esc(r.measure)}<small>${brl(r.stockValue)}</small></td></tr>`;})):'<p class="source-note">Nenhuma entrada nessa condição para o filtro escolhido.</p>'}
  <div class="actions pagination"><button class="secondary" id="inflow-csv">↓ Exportar lista</button><button class="secondary" id="inflow-prev" ${inflowPage===1?'disabled':''}>Anterior</button><span>${inflowPage} / ${pages}</span><button class="secondary" id="inflow-next" ${inflowPage===pages?'disabled':''}>Próxima</button></div>`;
  el.querySelector('#inflow-prev').onclick=()=>{inflowPage--;render();document.getElementById('inflow-panel')?.scrollIntoView();};
  el.querySelector('#inflow-next').onclick=()=>{inflowPage++;render();document.getElementById('inflow-panel')?.scrollIntoView();};
  el.querySelector('#inflow-csv').onclick=()=>csv(rows.map(r=>({Estoque:r.u,Garagem:unitName(r.u),Codigo:r.sku,Descricao:r.name,Grupo:r.group,DataEntrada:brD(r.day),Documento:r.doc,Fornecedor:r.supplier,QtdEntrada:r.qty,ValorEntrada:r.value,DiasSemSaida:days(r.day),SaldoHoje:r.stock,Unidade:r.measure,ValorSaldoHoje:r.stockValue})),'entradas-sem-saida.csv');
  return el;
}
const prev=render;
render=function(){
  prev.apply(this,arguments);
  try{
    if(page===1){const p=inflowPanel();if(p)$('content').appendChild(p);}
    if(page===5&&window.JTP_EXTRA&&Object.keys(window.JTP_EXTRA.lastmove||{}).length){
      const t=$('content').querySelector('.table-panel table');if(!t)return;
      const hr=t.querySelector('thead tr');if(hr&&!hr.querySelector('.lastmove-h')){const th=document.createElement('th');th.className='lastmove-h';th.textContent='ÚLTIMA MOVIMENTAÇÃO';hr.appendChild(th);}
      t.querySelectorAll('tbody tr').forEach(tr=>{
        if(tr.querySelector('.lastmove'))return;
        const sku=tr.children[1]&&tr.children[1].querySelector('b')?.textContent,u=(tr.children[0]&&tr.children[0].querySelector('small')?.textContent||'').replace(/\D/g,'');
        if(!sku||!u)return;
        const td=document.createElement('td');td.className='lastmove';
        const lm=sku&&u?lastMoveText(u,sku):null;
        td.innerHTML=lm?`${esc(lm.txt)}<small>${esc(lm.sub)}</small>`:'<small>—</small>';
        if(lm&&(lm.d===null||lm.d>180))td.classList.add('lastmove-old');
        tr.appendChild(td);
      });
      if(Array.isArray(exported))exported=exported.map(r=>{const lm=lastMoveText(r.Estoque,r.Codigo);return Object.assign({},r,{UltimaMovimentacao:lm?lm.txt:'',TipoUltimaMovimentacao:lm?lm.sub:''});});
    }
  }catch(e){console.warn('estoque-extras',e);}
};
})();
