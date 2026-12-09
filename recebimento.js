// Tela 11 · Recebimento de peças. Consulta por dia o que entrou em cada garagem (recebimento ou NF de entrada no SAP),
// amarrando pedido → solicitação de compra → carro (prefixo) e a baixa (SO) do item depois da entrada.
// Dados: recebimentos-data.js (window.JTP_RECEB), gerado pelo robô recebimento_site.ps1 a partir do Azure. Com valor da linha (r[16]) e preço (r[17]).
// O arquivo só é baixado quando a tela é aberta.
(function(){
const PAGE=11,SRC='recebimentos-data.js?v='+Math.floor(Date.now()/3600000);
const R={loading:false,err:'',unit:'all',grupo:'all',from:'',to:'',q:'',only:'todos',painted:false};
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brD=iso=>{const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:'';};
const brDs=iso=>{const m=String(iso||'').match(/^\d{4}-(\d{2})-(\d{2})/);return m?`${m[2]}/${m[1]}`:'';};
const n=v=>Number(v).toLocaleString('pt-BR');
const brl=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const UN={'300':'BP','200':'PVH','123':'RB','400':'EG','2002':'CD'};
const SEMANA=['dom','seg','ter','qua','qui','sex','sáb'];
const content=()=>document.getElementById('content');
const logged=()=>{try{return !!selectedUser();}catch{return false;}};
const D=()=>window.JTP_RECEB;

function navButton(){
  const nav=document.getElementById('nav');if(!nav)return;
  let b=nav.querySelector(`button[data-page="${PAGE}"]`);
  if(!b){b=document.createElement('button');b.dataset.page=PAGE;b.innerHTML='<span class="nav-icon">⇣</span>Recebimento de peças';nav.append(b);}
  b.hidden=!logged();b.classList.toggle('active',page===PAGE);
}
function load(){
  if(D()||R.loading)return;
  R.loading=true;R.err='';
  const s=document.createElement('script');s.src=SRC;
  s.onload=()=>{R.loading=false;if(!D())R.err='Arquivo de recebimentos vazio.';else if(!R.to){R.to=R.from=D().ate;}paint();};
  s.onerror=()=>{R.loading=false;R.err='Não foi possível carregar os recebimentos.';paint();};
  document.head.append(s);
}

// ---------- regras ----------
function situacao(r){
  const sol=r[10],carros=r[14]||[],baixa=(r[15]||[]),bc=baixa.map(b=>b[0]).filter(p=>p&&p!=='-');
  if(!sol)return['sem','Sem solicitação','Entrada sem solicitação de compra no SAP (estoque/reposição ou lançada direto).'];
  if(!carros.length)return['semcarro','Solicitação sem carro','A solicitação não informa o prefixo do veículo.'];
  if(carros.some(c=>bc.includes(c)))return['ok','Carro confere','Baixado no SAP para o carro solicitado.'];
  if(bc.length)return['outro','Baixado p/ outro carro','O item foi baixado, mas para outro prefixo.'];
  if(baixa.length)return['outro','Baixado sem carro','O item foi baixado sem prefixo de veículo.'];
  return['aguarda','Aguardando baixa',`Sem baixa do item nesta garagem até ${D().janela} dias depois da entrada.`];
}
const CH={ok:'rc-ok',outro:'rc-warn',aguarda:'rc-wait',semcarro:'rc-muted',sem:'rc-muted'};
function filtrar(){
  const q=R.q.trim().toLowerCase(),d=D(),out=[];
  for(const r of d.rows){
    if(r[0]<R.from||r[0]>R.to)continue;
    if(R.unit!=='all'&&r[1]!==R.unit)continue;
    if(R.grupo!=='all'&&(d.itens[r[5]]||[])[2]!==R.grupo)continue;
    const st=situacao(r)[0];
    if(R.only==='solic'&&!r[10])continue;
    if(R.only==='carro'&&!(r[14]||[]).length)continue;
    if(R.only==='pend'&&!(st==='aguarda'||st==='outro'))continue;
    if(q){const it=d.itens[r[5]]||[];const txt=[r[3],r[4],r[5],it[0],d.fornecedores[r[7]],r[8],r[10],r[12],r[13],(r[14]||[]).join(' '),(r[15]||[]).map(b=>b[0]).join(' ')].join(' ').toLowerCase();
      if(!txt.includes(q))continue;}
    out.push(r);
  }
  return out;
}

// ---------- tela ----------
function filtros(){
  const d=D();
  return `<div class="filters rc-filters">
    <label>GARAGEM<select id="rc-unit"><option value="all">Todas as garagens</option>${Object.entries(UN).map(([k,v])=>`<option value="${k}" ${R.unit===k?'selected':''}>${k} · ${v}</option>`).join('')}</select></label>
    <label>GRUPO<select id="rc-grupo"><option value="all">Todos os grupos</option>${[...new Set(Object.values(d.itens).map(i=>i[2]).filter(Boolean))].sort().map(g=>`<option ${R.grupo===g?'selected':''}>${h(g)}</option>`).join('')}</select></label>
    <label>DE<input type="date" id="rc-from" value="${R.from}" min="${d.desde}" max="${d.ate}"></label>
    <label>ATÉ<input type="date" id="rc-to" value="${R.to}" min="${d.desde}" max="${d.ate}"></label>
    <label>MOSTRAR<select id="rc-only">${[['todos','Tudo'],['solic','Só com solicitação'],['carro','Só com carro na solicitação'],['pend','Aguardando baixa / outro carro']].map(([k,v])=>`<option value="${k}" ${R.only===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="rc-search">BUSCAR<input type="search" id="rc-q" value="${h(R.q)}" placeholder="Item, descrição, fornecedor, pedido, carro…"></label>
    <div class="rc-quick"><button type="button" class="secondary" data-rc-dia="-1">◀ Dia anterior</button><button type="button" class="secondary" data-rc-dia="0">Último dia</button><button type="button" class="secondary" data-rc-dia="1">Próximo dia ▶</button><button type="button" class="secondary" data-rc-dia="7">Últimos 7 dias</button><button type="button" class="secondary" id="rc-export">↓ Exportar CSV</button></div>
  </div>`;
}
function resumo(rows){
  const d=D(),tot=rows.reduce((a,r)=>a+(r[16]||0),0),docs=new Set(rows.map(r=>r[1]+r[2]+r[3])).size;
  const et=R.unit==='all'?Object.values(d.estoqueTotal||{}).reduce((a,v)=>a+v,0):(d.estoqueTotal||{})[R.unit]||0;
  return `<div class="rc-sum"><span>Recebido no filtro: <b>${brl(tot)}</b> · ${n(rows.length)} linhas · ${n(docs)} documentos</span><span>Valor em estoque hoje ${R.unit==='all'?'(todas as garagens)':'('+(UN[R.unit]||R.unit)+')'}: <b>${brl(et)}</b></span></div>`;
}
function tabela(rows){
  const d=D(),MAX=1500;
  if(!rows.length)return '<div class="panel"><p class="empty">Nenhuma entrada neste filtro.</p></div>';
  const grupos=new Map();
  for(const r of rows.slice(0,MAX)){const k=r[0]+'|'+r[1]+'|'+r[2]+'|'+r[3];if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(r);}
  let html='',dia='';
  for(const [,g] of grupos){
    const r0=g[0];
    if(r0[0]!==dia){dia=r0[0];const dd=new Date(dia+'T12:00:00');html+=`<tr class="rc-day"><td colspan="9">${SEMANA[dd.getDay()]}, ${brD(dia)}</td></tr>`;}
    html+=`<tr class="rc-doc"><td colspan="9"><span class="rc-unit">${UN[r0[1]]||r0[1]}</span><b>${r0[2]==='R'?'Recebimento':'NF de entrada'} ${h(r0[3])}</b>${r0[4]?` · NF ${h(r0[4])}`:''} · ${h(d.fornecedores[r0[7]]||'—')}${r0[8]?` · Pedido ${h(r0[8])} <small class="rc-inline">(${brDs(r0[9])})</small>`:' · <span class="rc-muted-t">sem pedido</span>'}<span class="rc-doc-total">${brl(g.reduce((a,r)=>a+(r[16]||0),0))}</span></td></tr>`;
    for(const r of g){
      const it=d.itens[r[5]]||['',''],st=situacao(r),carros=r[14]||[],baixa=r[15]||[];
      const bx=baixa.length?baixa.map(([p,q])=>`<span class="rc-car ${carros.includes(p)?'rc-car-ok':''}">${p==='-'?'sem prefixo':h(p)}</span> <small class="rc-inline">${n(q)}</small>`).join(' '):'<span class="rc-muted-t">—</span>';
      html+=`<tr><td class="rc-code">${h(r[5])}</td><td>${h(it[0])}</td><td class="rc-num">${n(r[6])} <small class="rc-inline">${h(it[1])}</small></td><td class="rc-num"><b>${brl(r[16])}</b><small>un. ${brl(r[17])}</small></td>${(()=>{const e=(d.estoque||{})[r[1]+'|'+r[5]];return e?`<td class="rc-num"><b>${n(e[0])}</b> <small class="rc-inline">${h(it[1])}</small><small>${brl(e[1])}</small></td>`:'<td class="rc-num rc-muted-t">0</td>';})()}
        <td>${r[10]?`<b>${h(r[10])}</b><small>${brD(r[11])}${r[13]?' · '+h(r[13]):''}</small>`:'<span class="rc-muted-t">—</span>'}</td>
        <td>${carros.length?carros.map(c=>`<span class="rc-car">${h(c)}</span>`).join(' '):(r[12]?`<small class="rc-inline">${h(r[12])}</small>`:'<span class="rc-muted-t">—</span>')}</td>
        <td>${bx}</td><td><span class="rc-chip ${CH[st[0]]}" title="${h(st[2])}">${st[1]}</span></td></tr>`;
    }
  }
  return `<div class="panel table-panel"><div class="table-scroll"><table class="rc-table"><thead><tr><th>ITEM</th><th>DESCRIÇÃO</th><th>QTD</th><th>VALOR</th><th>ESTOQUE HOJE</th><th>SOLICITAÇÃO</th><th>CARRO SOLICITADO</th><th>BAIXADO PARA (SAP)</th><th>SITUAÇÃO</th></tr></thead><tbody>${html}</tbody></table></div>
    ${rows.length>MAX?`<p class="pagination">Mostrando ${n(MAX)} de ${n(rows.length)} linhas — use os filtros ou exporte o CSV.</p>`:''}</div>`;
}
function paint(){
  if(page!==PAGE)return;
  const el=content();if(!el)return;
  document.getElementById('title').textContent='Recebimento de peças';
  document.getElementById('subtitle').textContent='O que entrou em cada garagem por dia, com pedido, solicitação de compra e o carro para o qual foi pedido.';
  let body;
  if(!logged())body='<div class="panel"><p class="source-note">Entre no sistema para ver os recebimentos.</p></div>';
  else if(R.err)body=`<div class="panel"><p class="source-note">${h(R.err)}</p></div>`;
  else if(!D())body='<div class="panel"><p class="source-note">Carregando recebimentos…</p></div>';
  else{const rows=filtrar(),d=D();
    body=filtros()+resumo(rows)+tabela(rows)+`<p class="rc-note">Fonte: SAP (Azure), entradas de ${brD(d.desde)} a ${brD(d.ate)} · atualizado em ${brD(d.geradoEm)} ${String(d.geradoEm).slice(11,16)}. “Baixado para” = saídas (SO) do mesmo item nesta garagem até ${d.janela} dias depois da entrada. Prefixo de veículo = número a partir de 1.000 (no formato 20.091).</p>`;}
  el.innerHTML=`<div class="rc-root">${body}</div>`;R.painted=true;
}
function exportar(){
  const d=D(),rows=filtrar();
  exportCSV(rows.map(r=>{const it=d.itens[r[5]]||['',''];return{Data:brD(r[0]),Garagem:r[1],Tipo:r[2]==='R'?'Recebimento':'NF de entrada',Documento:r[3],NF:r[4],Fornecedor:d.fornecedores[r[7]]||'',Item:r[5],Descricao:it[0],Unidade:it[1],Quantidade:r[6],PrecoUnitario:r[17]||0,Valor:r[16]||0,Grupo:it[2]||'',EstoqueHojeQtd:((d.estoque||{})[r[1]+'|'+r[5]]||[0])[0],EstoqueHojeValor:((d.estoque||{})[r[1]+'|'+r[5]]||[0,0])[1],Pedido:r[8],DataPedido:brD(r[9]),Solicitacao:r[10],DataSolicitacao:brD(r[11]),Requisitante:r[13],PrefixoSolicitacao:r[12],CarroSolicitado:(r[14]||[]).join(' / '),BaixadoPara:(r[15]||[]).map(b=>`${b[0]} (${b[1]})`).join(' / '),Situacao:situacao(r)[1]};}),'jtp-recebimentos');
}
function moverDia(k){
  const d=D(),dias=[...new Set(d.rows.filter(r=>R.unit==='all'||r[1]===R.unit).map(r=>r[0]))].sort();
  if(!dias.length)return;
  if(k===0){R.from=R.to=dias[dias.length-1];return;}
  if(k===7){R.to=dias[dias.length-1];R.from=dias[Math.max(0,dias.length-7)];return;}
  const i=dias.indexOf(R.to),j=i<0?dias.length-1:Math.min(dias.length-1,Math.max(0,i+k));R.from=R.to=dias[j];
}
document.addEventListener('change',e=>{
  if(page!==PAGE||!D())return;const id=e.target.id;
  if(id==='rc-unit')R.unit=e.target.value;else if(id==='rc-grupo')R.grupo=e.target.value;else if(id==='rc-from'){R.from=e.target.value;if(R.to<R.from)R.to=R.from;}
  else if(id==='rc-to'){R.to=e.target.value;if(R.from>R.to)R.from=R.to;}else if(id==='rc-only')R.only=e.target.value;else return;
  paint();
});
let qt=null;
document.addEventListener('input',e=>{if(page!==PAGE||e.target.id!=='rc-q')return;R.q=e.target.value;clearTimeout(qt);qt=setTimeout(()=>{paint();const i=document.getElementById('rc-q');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},300);});
document.addEventListener('click',e=>{
  if(page!==PAGE||!D())return;const t=e.target.closest('button');if(!t)return;
  if(t.dataset.rcDia!=null){moverDia(Number(t.dataset.rcDia));paint();}
  else if(t.id==='rc-export')exportar();
});

const prev=render;
render=function(){
  navButton();
  if(page!==PAGE){document.body.classList.remove('receb-page');R.painted=false;const out=prev.apply(this,arguments);navButton();return out;}
  document.body.classList.add('receb-page');
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',Number(b.dataset.page)===PAGE));
  if(!R.painted||!content()?.querySelector('.rc-root')){if(logged())load();paint();}
};
try{navButton();}catch{}
})();
