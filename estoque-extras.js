// Listas do robô do Azure (SQL 21, data-sync → window.JTP_EXTRA):
//  * aba própria "Entradas sem saída" (tela 10, Admin/Gerente/Líder): entradas dos últimos 90 dias com linha acima de R$ 1.000 e sem saída do item depois;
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
// ---------- aba "Entradas sem saída" (tela 10) ----------
const PAGE=10,SEE=['Admin','Gerente','Líder de almoxarifado'];
let inflowQuery='',inflowSort='value';
const canSee=()=>{try{const u=selectedUser();return !!u&&SEE.includes(u.role);}catch(e){return false;}};
function navBtn(){
  const nav=document.getElementById('nav');if(!nav)return;
  let b=nav.querySelector(`button[data-page="${PAGE}"]`);
  if(!b){b=document.createElement('button');b.dataset.page=PAGE;b.innerHTML='<span class="nav-icon">↧</span>Entradas sem saída';
    const after=nav.querySelector('button[data-page="1"]');if(after)after.after(b);else nav.append(b);}
  b.hidden=!canSee();b.classList.toggle('active',page===PAGE);
}
const SORTS={value:['Valor da entrada · maior primeiro',(a,b)=>b.value-a.value],days:['Dias sem saída · mais antigo primeiro',(a,b)=>String(a.day).localeCompare(String(b.day))||b.value-a.value],
  stock:['Valor em estoque hoje · maior primeiro',(a,b)=>b.stockValue-a.stockValue],unit:['Garagem',(a,b)=>a.u.localeCompare(b.u)||b.value-a.value]};
function paintTab(){
  const ex=window.JTP_EXTRA&&window.JTP_EXTRA.inflow||{};
  $('title').textContent='Entradas sem saída';
  $('subtitle').textContent='Recebimentos acima de R$ 1.000 (últimos 90 dias, com 15 dias ou mais) de itens que ainda têm saldo e não tiveram saída.';
  if(!Object.keys(ex).length){$('content').innerHTML='<div class="panel"><p class="source-note">A lista ainda não chegou. Ela é gravada pelo robô do Azure às 7h05 e às 12h05.</p></div>';exported=[];return;}
  const q=inflowQuery.toLocaleLowerCase('pt-BR');
  const rows=inflowRows().filter(r=>!q||`${r.sku} ${r.name} ${r.supplier} ${r.doc}`.toLocaleLowerCase('pt-BR').includes(q)).sort(SORTS[inflowSort][1]);
  const total=rows.reduce((s,r)=>s+r.value,0),skus=new Set(rows.map(r=>r.u+'|'+r.sku)).size,stockNow=[...new Map(rows.map(r=>[r.u+'|'+r.sku,r.stockValue])).values()].reduce((s,v)=>s+v,0);
  const byUnit={};rows.forEach(r=>{const x=byUnit[r.u]=byUnit[r.u]||{n:0,v:0};x.n++;x.v+=r.value;});
  const pages=Math.max(1,Math.ceil(rows.length/50));inflowPage=Math.min(Math.max(1,inflowPage),pages);
  const shown=rows.slice((inflowPage-1)*50,inflowPage*50);
  const upto=Object.values(ex).map(x=>x.until).filter(Boolean).sort().pop();
  exported=rows.map(r=>({Estoque:r.u,Garagem:unitName(r.u),Codigo:r.sku,Descricao:r.name,Grupo:r.group,DataEntrada:brD(r.day),Documento:r.doc,Fornecedor:r.supplier,QtdEntrada:r.qty,ValorEntrada:r.value,DiasSemSaida:days(r.day),SaldoHoje:r.stock,Unidade:r.measure,ValorSaldoHoje:r.stockValue}));
  $('content').innerHTML=`<div class="cards stock-cards">
   <div class="card"><span class="label">VALOR DAS ENTRADAS SEM SAÍDA</span><div class="value">${brl(total)}</div><small>${n0(rows.length)} entradas · últimos 90 dias</small></div>
   <div class="card"><span class="label">ITENS</span><div class="value">${n0(skus)}</div><small>Códigos distintos por garagem</small></div>
   <div class="card"><span class="label">ESSES ITENS EM ESTOQUE HOJE</span><div class="value">${brl(stockNow)}</div><small>Saldo SAP · ${esc(sourceMeta.sapBalanceDate||'')}</small></div></div>
  ${Object.keys(byUnit).length>1?`<div class="panel table-panel"><div class="panel-heading"><h2>Por garagem</h2><small>${upto?'Movimento do SAP até '+brD(upto):''}</small></div>${table(['GARAGEM','ENTRADAS','VALOR'],Object.keys(byUnit).sort((a,b)=>byUnit[b].v-byUnit[a].v).map(u=>`<tr><td>${esc(unitName(u))}<small>Estoque ${esc(u)}</small></td><td>${n0(byUnit[u].n)}</td><td><b>${brl(byUnit[u].v)}</b></td></tr>`))}</div>`:''}
  <div class="filters"><label>CÓDIGO, DESCRIÇÃO, FORNECEDOR OU DOCUMENTO<input id="inflow-query" value="${esc(inflowQuery)}" placeholder="Digite para filtrar" autocomplete="off"></label>
   <label class="stock-order">ORDENAR POR<select id="inflow-sort">${Object.entries(SORTS).map(([k,v])=>`<option value="${k}" ${k===inflowSort?'selected':''}>${v[0]}</option>`).join('')}</select></label></div>
  <div class="panel table-panel" id="inflow-panel"><div class="panel-heading"><h2>Entradas acima de R$ 1.000 sem saída</h2><small>${n0(rows.length)} entradas${upto?' · movimento até '+brD(upto):''}</small></div>
  <p class="source-note">Conta como saída: SO, ajuste negativo (AS) ou transferência, na mesma garagem, depois da entrada. Fora: recebimentos estornados, entradas com menos de 15 dias até o último dia de movimento, itens sem saldo hoje e o CD (a saída do CD para as garagens não aparece como SO/TF). Ajuda a achar compras que estão inflando o estoque.</p>
  ${rows.length?table(['GARAGEM','CÓDIGO / DESCRIÇÃO','GRUPO','ENTRADA','QTD. ENTRADA','VALOR ENTRADA','SALDO HOJE'],shown.map(r=>{const d=days(r.day);return `<tr><td>${esc(unitName(r.u))}<small>Estoque ${esc(r.u)}</small></td><td><b>${esc(r.sku)}</b><small>${esc(r.name)}</small></td><td>${esc(r.group)}</td><td>${esc(brD(r.day))}<small>${esc(r.doc?'Doc. '+r.doc:'')}${r.supplier?' · '+esc(r.supplier):''}</small><small>${d!=null?'há '+d+' dias sem saída':''}</small></td><td>${n0(r.qty)}</td><td><b>${brl(r.value)}</b></td><td>${n0(r.stock)} ${esc(r.measure)}<small>${brl(r.stockValue)}</small></td></tr>`;})):'<p class="source-note">Nenhuma entrada nessa condição para o filtro escolhido.</p>'}
  <div class="actions pagination"><button class="secondary" id="inflow-prev" ${inflowPage===1?'disabled':''}>Anterior</button><span>${inflowPage} / ${pages}</span><button class="secondary" id="inflow-next" ${inflowPage===pages?'disabled':''}>Próxima</button></div></div>`;
  $('inflow-prev').onclick=()=>{inflowPage--;render();$('inflow-panel')?.scrollIntoView();};
  $('inflow-next').onclick=()=>{inflowPage++;render();$('inflow-panel')?.scrollIntoView();};
  $('inflow-sort').onchange=e=>{inflowSort=e.target.value;inflowPage=1;render();};
  $('inflow-query').oninput=e=>{const v=e.target.value,pos=e.target.selectionStart;inflowQuery=v;inflowPage=1;render();const i=$('inflow-query');if(i){i.focus();i.setSelectionRange(pos,pos);}};
}
// card no Dashboard executivo (tela 0), depois de "Entradas de notas"; respeita estoque e grupo escolhidos
function dashCard(){
  const cards=$('content').querySelector('.cards');if(!cards)return;
  const ex=window.JTP_EXTRA&&window.JTP_EXTRA.inflow||{};
  let el=cards.querySelector('.inflow-kpi');
  if(!el){el=document.createElement('div');el.className='card inflow-kpi';const after=cards.querySelector('.pending-entry-kpi');if(after)after.after(el);else cards.append(el);}
  cards.classList.add('has-inflow');
  el.title='Recebimentos acima de R$ 1.000 (últimos 90 dias, com 15 dias ou mais) de itens que ainda têm saldo e não tiveram saída (SO, ajuste negativo ou transferência) depois da entrada.';
  if(!Object.keys(ex).length){el.innerHTML='<div class="card-top"><span class="label">ENTRADAS SEM SAÍDA</span></div><div class="value">—</div><small>A lista chega pelo robô do Azure (7h05 e 12h05).</small>';return;}
  const u=$('unit')&&$('unit').value;
  if(u==='2002'){el.innerHTML='<div class="card-top"><span class="label">ENTRADAS SEM SAÍDA</span></div><div class="value">—</div><small>Não se aplica ao CD: a saída para as garagens não aparece como SO/TF.</small>';return;}
  const rows=inflowRows(),total=rows.reduce((s,r)=>s+r.value,0),itens=new Set(rows.map(r=>r.u+'|'+r.sku)).size;
  el.innerHTML=`<div class="card-top"><span class="label">ENTRADAS SEM SAÍDA</span></div><div class="value" style="color:${total?'#B91C1C':'#166534'}">${brl(total).replace(/,\d{2}$/,'')}</div><div class="material-exit-counts"><b>${n0(rows.length)}</b> ${rows.length===1?'entrada':'entradas'} · <b>${n0(itens)}</b> ${itens===1?'item':'itens'} · 90 dias</div>${canSee()&&rows.length?'<button type="button" class="secondary dashboard-card-link" id="inflow-open">Ver entradas →</button>':'<small>Acima de R$ 1.000 e parado há 15 dias ou mais</small>'}`;
  const b=el.querySelector('#inflow-open');if(b)b.onclick=()=>{page=PAGE;inflowPage=1;render();window.scrollTo(0,0);};
}
// visual dos cards do dashboard: some o card "Saídas de material" enquanto for só aviso, colunas = cards visíveis,
// e todos os números com o mesmo tamanho (o maior que cabe no card mais apertado)
function polishCards(){
  const cards=$('content').querySelector('.cards.has-inflow');if(!cards)return;
  const ex=cards.querySelector('.material-exit-kpi');
  if(ex)ex.classList.toggle('kpi-hidden',/será entregue/i.test(ex.textContent)&&ex.querySelector('.value')?.textContent.trim()==='—');
  const vis=[...cards.children].filter(c=>!c.classList.contains('kpi-hidden'));
  cards.style.setProperty('--kpi-n',vis.length);
  const vals=vis.map(c=>c.querySelector('.value')).filter(Boolean);
  vals.forEach(v=>v.style.fontSize='');
  let fs=Math.min(...vals.map(v=>parseFloat(getComputedStyle(v).fontSize)||28));
  const fits=()=>vals.every(v=>v.scrollWidth<=v.clientWidth+1);
  vals.forEach(v=>v.style.fontSize=fs+'px');
  while(!fits()&&fs>16){fs--;vals.forEach(v=>v.style.fontSize=fs+'px');}
}
let polishT=null;window.addEventListener('resize',()=>{clearTimeout(polishT);polishT=setTimeout(()=>{try{if(page===0)polishCards();}catch(e){}},120);});
const prev=render;
render=function(){
  navBtn();
  if(page===PAGE&&!canSee())page=4;
  document.body.classList.toggle('inflow-page',page===PAGE);
  if(page===PAGE){
    page=1;try{prev.apply(this,arguments);}finally{page=PAGE;}
    try{paintTab();if($('new'))$('new').hidden=true;if($('export'))$('export').hidden=false;}catch(e){console.warn('entradas sem saída',e);}
    document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',Number(b.dataset.page)===PAGE));
    navBtn();return;
  }
  prev.apply(this,arguments);
  navBtn();
  try{if(page===0){dashCard();polishCards();}}catch(e){console.warn('card entradas sem saída',e);}
  try{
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
