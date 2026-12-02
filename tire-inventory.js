// Tela 9 · Inventário de pneus (SQL 18 + 19). Contagem cega, como no rotativo: almoxarife e líder lançam todo dia até as
// 10h o código SAP e a quantidade física de cada pneu, sem ver SAP nem Praxio, com pelo menos 1 foto do estoque; gerente, PCM e admin consultam o histórico e o relatório do dia (o mesmo
// conteúdo do e-mail das 11h). Tudo pelo gateway (JTP_RPC). A tela só é redesenhada quando os dados dela mudam, para a
// atualização automática do site não apagar o que está sendo digitado.
(function(){
const PAGE=9,ROLES=['Admin','Líder de almoxarifado','Almoxarife','Gerente','PCM'],DEADLINE=10;
const T={branch:'',ctx:null,tab:'lancar',busy:false,err:'',msg:'',dirty:{},saveTimer:null,saving:false,savedAt:null,
  photos:{},hist:null,histFrom:'',histTo:'',view:null,report:null,reportDate:'',painted:false};
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0=v=>v==null||v===''?'—':Number(v).toLocaleString('pt-BR');
const sg=v=>v==null?'—':(v>0?'+':'')+Number(v).toLocaleString('pt-BR');
const cls=v=>v==null||v===0?'':(v>0?' tire-pos':' tire-neg');
const brD=iso=>{const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:String(iso||'');};
const brDT=iso=>{if(!iso)return '—';const d=new Date(iso);return isNaN(d)?String(iso):d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});};
const role=()=>{try{return selectedUser()?.role||'';}catch{return '';}};
const allowed=()=>ROLES.includes(role());
const rpc=(op,args)=>window.JTP_RPC(op,args||{});
const content=()=>document.getElementById('content');
const inv=()=>T.ctx&&T.ctx.inventory;
const editable=()=>!!(T.ctx&&T.ctx.canEdit&&(!inv()||inv().status!=='Finalizado'));

// ---------- menu ----------
function navButton(){
  const nav=document.getElementById('nav');if(!nav)return;
  let b=nav.querySelector(`button[data-page="${PAGE}"]`);
  if(!b){b=document.createElement('button');b.dataset.page=PAGE;b.innerHTML='<span class="nav-icon">◎</span>Inventário de pneus';nav.append(b);}
  b.hidden=!allowed();b.classList.toggle('active',page===PAGE);
}

// ---------- dados ----------
async function loadCtx(branch){
  T.busy=true;T.err='';paint();
  try{
    const c=await rpc('jtp_tire_context',{p_branch:branch||null});
    if(!branch||!c.branch){
      const list=c.branches||[];const pick=(list.find(b=>b.canEdit)||list[0]||{}).id;
      if(pick&&pick!==branch){T.busy=false;return loadCtx(pick);}
    }
    T.ctx=c;T.branch=c.branch||'';T.dirty={};
  }catch(e){T.err=msgOf(e);}
  T.busy=false;paint();
  if(inv())(inv().photos||[]).forEach(p=>loadPhoto(p.id));
}
const msgOf=e=>String(e?.message||e||'Erro').replace(/^.*?:\s*(?=[A-ZÁÉÍÓÚ])/,'');
async function loadPhoto(id){
  if(T.photos[id])return;T.photos[id]='loading';
  try{const p=await rpc('jtp_tire_photo_get',{p_photo:id});T.photos[id]=`data:${p.mime};base64,${p.data}`;}catch{T.photos[id]='error';}
  const img=document.querySelector(`img[data-photo="${id}"]`);if(img&&T.photos[id].startsWith('data:'))img.src=T.photos[id];
}

// ---------- linhas lançadas (contagem cega: só código e quantidade) ----------
function rows(){
  const i=inv();
  const base=(i?.items||[]).filter(x=>x.counted!=null).map(x=>({sku:x.sku,description:x.description,measure:x.measure,kind:x.kind,sap:x.sap==null?null:Number(x.sap),counted:x.counted,extra:x.extra}));
  for(const [sku,d] of Object.entries(T.dirty)){
    const k=base.findIndex(x=>x.sku===sku);
    if(d.counted==null){if(k>=0)base.splice(k,1);}
    else if(k>=0)base[k].counted=d.counted;
    else base.push({sku,description:d.description||'',measure:d.measure||null,kind:d.kind||'',sap:null,counted:d.counted,extra:false});
  }
  base.forEach(r=>{if(!r.description)r.description=codeOf(r.sku)?.description||(window.JTP_ITEM_DESCRIPTIONS||{})[r.sku]||'';});
  return base;
}
const codeOf=sku=>(T.ctx?.codes||[]).find(c=>c.sku===sku);
function praxioOf(measure,kind){const p=(T.ctx?.praxio||[]).find(x=>x.measure===measure&&x.kind===kind);return p?Number(p.qty):0;}
function groups(list){
  const g=new Map();
  for(const r of list){const k=(r.measure||'Sem medida')+'|'+(r.kind||'Novo');if(!g.has(k))g.set(k,{measure:r.measure||'Sem medida',kind:r.kind||'Novo',items:[]});g.get(k).items.push(r);}
  // medidas que só existem no Praxio
  for(const p of T.ctx?.praxio||[]){const k=p.measure+'|'+p.kind;if(!g.has(k))g.set(k,{measure:p.measure,kind:p.kind,items:[]});}
  return [...g.values()].sort((a,b)=>String(a.measure).localeCompare(String(b.measure))||a.kind.localeCompare(b.kind));
}

// ---------- tela ----------
function head(){
  const list=T.ctx?.branches||[];
  const opts=list.map(b=>`<option value="${h(b.id)}"${b.id===T.branch?' selected':''}>${h(b.id)} · ${h(b.name)}</option>`).join('');
  const tab=(k,l)=>`<button class="${T.tab===k?'primary':'secondary'}" data-tire-tab="${k}">${l}</button>`;
  return `<div class="tire-head"><label class="tire-branch">GARAGEM<select id="tire-branch">${opts||'<option>—</option>'}</select></label>
   <div class="tire-tabs">${tab('lancar','Inventário de hoje')}${tab('hist','Histórico')}${T.ctx?.canCompare?tab('rel','Relatório do dia'):''}</div></div>`;
}
function statusBadge(i){
  if(!i)return '<span class="badge warn">Não iniciado</span>';
  if(i.status==='Finalizado'){const late=new Date(i.finishedAt).getHours()>=DEADLINE;return `<span class="badge">Finalizado ${h(brDT(i.finishedAt))}${i.finishedBy?' · '+h(i.finishedBy):''}</span>${late?' <span class="badge warn">depois das 10h</span>':''}`;}
  return '<span class="badge warn">Em andamento</span>';
}
function countTable(list,ro){
  const gs=groups(list);if(!gs.length)return '<p class="source-note">Nenhum pneu no saldo SAP desta garagem. Importe o saldo (Administração) ou adicione o item abaixo.</p>';
  let body='';
  for(const g of gs){
    const px=praxioOf(g.measure,g.kind),sap=g.items.reduce((s,r)=>s+r.sap,0);
    const done=g.items.length&&g.items.every(r=>r.counted!=null),cnt=g.items.reduce((s,r)=>s+Number(r.counted||0),0);
    for(const r of g.items){
      const d=r.counted==null?null:Number(r.counted)-r.sap;
      const input=ro?`<b>${n0(r.counted)}</b>`:`<input class="tire-count" type="number" inputmode="numeric" min="0" step="1" data-sku="${h(r.sku)}" value="${r.counted==null?'':h(r.counted)}" aria-label="Contado ${h(r.sku)}">`;
      body+=`<tr><td><b>${h(r.sku)}</b>${r.extra?'<small>fora do saldo SAP</small>':''}</td><td>${h(r.description)}</td><td class="tire-num">${input}</td><td class="tire-num">${n0(r.sap)}</td><td class="tire-num${cls(d)}">${sg(d)}</td><td></td><td></td></tr>`;
    }
    const dS=done?cnt-sap:null,dP=done?cnt-px:null;
    body+=`<tr class="tire-sub"><td>${h(g.measure)} · ${h(g.kind)}</td><td>${g.items.length?'Total da medida':'<small>Só no Praxio: adicione o código do SAP abaixo para contar</small>'}</td><td class="tire-num">${done?n0(cnt):'—'}</td><td class="tire-num">${n0(sap)}</td><td class="tire-num${cls(dS)}">${sg(dS)}</td><td class="tire-num">${n0(px)}</td><td class="tire-num${cls(dP)}">${sg(dP)}</td></tr>`;
  }
  return `<div class="table-scroll"><table class="tire-table"><thead><tr><th>CÓDIGO SAP</th><th>DESCRIÇÃO</th><th class="tire-num">CONTADO</th><th class="tire-num">SAP</th><th class="tire-num">CONTADO − SAP</th><th class="tire-num">PRAXIO</th><th class="tire-num">CONTADO − PRAXIO</th></tr></thead><tbody>${body}</tbody></table></div>
   <p class="source-note">Praxio = pneus em ESTOQUE da mesma medida e tipo (novo = vida 0; recapado = vida 1 ou mais). A comparação com o Praxio é feita na linha da medida (soma dos códigos SAP da medida).</p>`;
}
function photosBlock(i,ro){
  const ph=(i?.photos||[]).map(p=>{const src=T.photos[p.id];return `<figure class="tire-photo"><img data-photo="${h(p.id)}" alt="Foto do estoque" src="${src&&src.startsWith('data:')?src:''}"><figcaption>${h(brDT(p.at))}${p.by?' · '+h(p.by):''}${ro?'':` <button class="secondary tire-photo-del" data-photo-del="${h(p.id)}">Excluir</button>`}</figcaption></figure>`;}).join('');
  const add=ro?'':`<label class="secondary tire-photo-add">＋ Adicionar foto<input id="tire-photo-input" type="file" accept="image/*" capture="environment" multiple hidden></label>`;
  return `<div class="tire-photos">${ph||'<p class="source-note">Nenhuma foto ainda. Pelo menos 1 foto do estoque é obrigatória para finalizar.</p>'}</div>${add}`;
}
function blindTable(list,ro){
  if(!list.length)return `<p class="source-note">${ro?'Nenhum pneu lançado.':'Nenhum pneu lançado ainda. Escolha o código SAP do pneu que está contando, informe a quantidade e clique em Adicionar.'}</p>`;
  const body=list.map(r=>`<tr><td><b>${h(r.sku)}</b></td><td>${h(r.description)}</td><td>${h(r.measure||'')}</td><td class="tire-num">${ro?`<b>${n0(r.counted)}</b>`:`<input class="tire-count" type="number" inputmode="numeric" min="0" step="1" data-sku="${h(r.sku)}" value="${h(r.counted)}" aria-label="Quantidade ${h(r.sku)}">`}</td>${ro?'':`<td class="tire-num"><button class="secondary tire-del" data-tire-del="${h(r.sku)}" aria-label="Remover ${h(r.sku)}">Remover</button></td>`}</tr>`).join('');
  const tot=list.reduce((s,r)=>s+Number(r.counted||0),0);
  return `<div class="table-scroll"><table class="tire-table"><thead><tr><th>CÓDIGO SAP</th><th>DESCRIÇÃO</th><th>MEDIDA</th><th class="tire-num">QUANTIDADE</th>${ro?'':'<th></th>'}</tr></thead><tbody>${body}
   <tr class="tire-sub"><td>Total contado</td><td></td><td></td><td class="tire-num">${n0(tot)}</td>${ro?'':'<td></td>'}</tr></tbody></table></div>`;
}
function addForm(list){
  const codes=(T.ctx?.codes||[]);
  const opt=c=>`<option value="${h(c.sku)}">${h(c.sku)} · ${h(c.description)}</option>`;
  const sap=codes.filter(c=>c.inSap),outros=codes.filter(c=>!c.inSap);
  return `<div class="tire-add"><select id="tire-add-sku" aria-label="Código SAP"><option value="">Código SAP do pneu…</option>
     ${sap.length?`<optgroup label="Pneus da garagem">${sap.map(opt).join('')}</optgroup>`:''}${outros.length?`<optgroup label="Outros códigos de pneu">${outros.map(opt).join('')}</optgroup>`:''}</select>
   <input id="tire-add-qty" type="number" inputmode="numeric" min="0" step="1" placeholder="Qtd" aria-label="Quantidade">
   <button class="primary" id="tire-add-btn">Adicionar</button></div>`;
}
function lancar(){
  const c=T.ctx;if(!c)return '';
  if(!c.branch)return '<div class="panel"><p class="source-note">Seu perfil não tem acesso ao inventário de pneus de nenhuma garagem (BP, EG e RB). Fale com o admin.</p></div>';
  const i=inv(),ro=!editable(),list=rows();
  const now=new Date(),late=now.getHours()>=DEADLINE&&(!i||i.status!=='Finalizado');
  const compare=i&&i.status==='Finalizado'&&!i.blind&&c.canCompare;
  return `<div class="panel tire-panel">
   <div class="panel-heading"><div><h2>Inventário de pneus · ${h(brD(c.today))}</h2><small>${compare?`Saldo SAP de ${h(c.sapDate||'—')} · Praxio copiado às ${h(brDT(c.praxioCopy))}`:'Contagem cega: lance só o que está fisicamente no estoque'}</small></div><div>${statusBadge(i)}</div></div>
   ${late?'<p class="tire-alert">Já passou das 10h e o inventário de hoje não foi finalizado. O e-mail das 11h sai com o aviso "inventário não lançado".</p>':''}
   ${!c.canEdit?'<p class="source-note">Seu perfil só consulta. Quem lança é o almoxarife ou o líder da garagem.</p>':''}
   ${!ro?'<p class="source-note">Conte os pneus do estoque e lance cada código SAP com a quantidade encontrada. O saldo do SAP e o estoque do Praxio não aparecem aqui; a comparação é feita depois de finalizar.</p>'+addForm(list):''}
   ${compare?countTable(i.items.map(x=>({...x,sap:Number(x.sap||0)})),true):blindTable(list,ro)}
   <h3 class="tire-h3">Fotos do estoque</h3>${photosBlock(i,ro)}
   <h3 class="tire-h3">Observação</h3>
   ${ro?`<p class="tire-obs">${h(i?.observation||'—')}</p>`:`<textarea id="tire-obs" rows="3" maxlength="2000" placeholder="Ex.: 4 pneus aguardando retirada da recapadora">${h(i?.observation||'')}</textarea>`}
   <div class="actions">
    <span class="tire-save-state">${T.saving?'Salvando…':T.savedAt?'Salvo às '+T.savedAt:''}</span>
    ${!ro?'<button class="secondary" id="tire-save">Salvar</button><button class="primary" id="tire-finish">Finalizar inventário</button>':''}
    ${i&&i.status==='Finalizado'&&['Admin','Líder de almoxarifado'].includes(c.role)&&c.canEdit?'<button class="secondary" id="tire-reopen">Reabrir</button>':''}
   </div></div>`;
}
function historico(){
  const cmp=!!T.ctx?.canCompare;
  const rowsH=(T.hist||[]).map(r=>`<tr data-tire-open="${h(r.id)}" class="tire-click"><td><b>${h(brD(r.date))}</b></td><td>${r.status==='Finalizado'?'<span class="badge">Finalizado</span>':'<span class="badge warn">Em andamento</span>'}</td><td>${h(brDT(r.finishedAt))}<small>${h(r.finishedBy||r.startedBy||'')}</small></td><td class="tire-num">${n0(r.counted)}</td>${cmp?`<td class="tire-num">${n0(r.sap)}</td><td class="tire-num${cls(r.difSap)}">${sg(r.difSap)}</td>`:''}<td class="tire-num">${n0(r.photos)}</td><td>${h(r.observation||'')}</td></tr>`).join('');
  const v=T.view;
  return `<div class="panel table-panel"><div class="panel-heading"><h2>Histórico do inventário de pneus</h2>
   <div class="tire-range"><input type="date" id="tire-from" value="${h(T.histFrom)}"><input type="date" id="tire-to" value="${h(T.histTo)}"><button class="secondary" id="tire-hist-go">Ver</button></div></div>
   <div class="table-scroll"><table><thead><tr><th>DATA</th><th>SITUAÇÃO</th><th>FINALIZADO</th><th class="tire-num">CONTADO</th>${cmp?'<th class="tire-num">SAP</th><th class="tire-num">CONTADO − SAP</th>':''}<th class="tire-num">FOTOS</th><th>OBSERVAÇÃO</th></tr></thead>
   <tbody>${T.hist==null?'<tr><td colspan="8" class="empty">Carregando…</td></tr>':rowsH||'<tr><td colspan="8" class="empty">Nenhum inventário no período.</td></tr>'}</tbody></table></div></div>
   ${v?`<div class="panel tire-panel" style="margin-top:20px"><div class="panel-heading"><div><h2>Inventário de ${h(brD(v.date))}</h2><small>${v.blind?'Contagem':`Saldo SAP de ${h(v.sapDate||'—')} · Praxio de ${h(brDT(v.praxioCopy))}`}</small></div><div>${statusBadge(v)}</div></div>
     ${v.blind?blindTable(v.items,true):countTable(v.items.map(x=>({...x,sap:Number(x.sap||0)})),true)}<h3 class="tire-h3">Fotos</h3>${photosBlock(v,true)}<h3 class="tire-h3">Observação</h3><p class="tire-obs">${h(v.observation||'—')}</p></div>`:''}`;
}
function relatorio(){
  const r=T.report;
  const top=`<div class="panel"><div class="panel-heading"><div><h2>Relatório do dia</h2><small>O mesmo conteúdo do e-mail das 11h</small></div><div class="tire-range"><input type="date" id="tire-rel-date" value="${h(T.reportDate)}"><button class="secondary" id="tire-rel-go">Ver</button></div></div>`;
  if(!r)return top+'<p class="source-note">Carregando…</p></div>';
  const tbl=(head,rws,empty)=>`<div class="table-scroll"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rws.join('')||`<tr><td colspan="${head.length}" class="empty">${empty}</td></tr>`}</tbody></table></div>`;
  const a=r.alocacao||{};
  const inv=r.inventario;
  return top+`<p class="source-note">Saldo SAP de ${h(r.sapDate||'—')} · Praxio copiado às ${h(brDT(r.praxioCopy))}</p>
   ${r.inventarioLancado?'':'<p class="tire-alert">Inventário não lançado (não finalizado) neste dia.</p>'}
   <h3 class="tire-h3">1. Praxio × SAP por medida</h3>${tbl(['MEDIDA','PRAXIO NOVO','PRAXIO RECAP','PRAXIO','SAP NOVO','SAP RECAP','SAP','DIFERENÇA'],(r.conciliacao||[]).map(x=>`<tr><td><b>${h(x.measure)}</b></td><td>${n0(x.praxioNovo)}</td><td>${n0(x.praxioRecap)}</td><td><b>${n0(x.praxio)}</b></td><td>${n0(x.sapNovo)}</td><td>${n0(x.sapRecap)}</td><td><b>${n0(x.sap)}</b></td><td class="${cls(x.dif)}">${sg(x.dif)}</td></tr>`),'Sem estoque.')}
   <h3 class="tire-h3">2. Alocação por posição de pneu: ${a.pct==null?'—':String(a.pct).replace('.',',')+'%'}</h3>
   <p class="source-note">${n0(a.ocupadas)} de ${n0(a.posicoes)} posições com pneu · ${n0(a.faltando)} posições vazias · ${n0(a.mancos)} carros mancos · ${n0(a.veiculos)} carros ativos</p>
   ${tbl(['PREFIXO','PLACA','TIPO','POSIÇÕES','VAZIAS'],(r.mancos||[]).map(x=>`<tr><td><b>${h(x.prefixo)}</b></td><td>${h(x.placa)}</td><td>${h(x.tipo)}</td><td>${n0(x.ocupadas)}/${n0(x.posicoes)}</td><td>${h((x.vazias||[]).join(', '))}</td></tr>`),'Nenhum carro manco.')}
   <h3 class="tire-h3">3. Pneus na recapadora: ${n0((r.recapadora||[]).length)}</h3>${tbl(['Nº DE FOGO','MEDIDA','VIDA','RECAPADORA','SAÍDA DO CARRO','DIAS FORA'],(r.recapadora||[]).map(x=>`<tr><td><b>${h(x.fogo)}</b></td><td>${h(x.medida)}</td><td>${n0(x.vida)}</td><td>${h(x.fornecedor)}</td><td>${h(brDT(x.saida))}</td><td>${n0(x.dias)}</td></tr>`),'Nenhum pneu na recapadora.')}
   <h3 class="tire-h3">4. Sucateamentos: ${n0((r.sucataDia||[]).length)} no dia · ${n0((r.sucataMes||[]).length)} no mês</h3>${tbl(['DATA','Nº DE FOGO','MEDIDA','VIDA','MOTIVO'],(r.sucataMes||[]).map(x=>`<tr><td>${h(brD(x.data))}</td><td><b>${h(x.fogo)}</b></td><td>${h(x.medida)}</td><td>${n0(x.vida)}</td><td>${h(x.motivo)}</td></tr>`),'Nenhum sucateamento no mês.')}
   <h3 class="tire-h3">5. Inventário do dia</h3>${inv?countTable(inv.items.map(x=>({...x,sap:Number(x.sap||0)})),true)+`<p class="tire-obs">Observação: ${h(inv.observation||'—')}</p><h3 class="tire-h3">6. Fotos</h3>${photosBlock(inv,true)}`:'<p class="tire-alert">Inventário não lançado.</p>'}
  </div>`;
}
function paint(){
  if(page!==PAGE)return;
  const el=content();if(!el)return;
  document.getElementById('title').textContent='Inventário de pneus';
  document.getElementById('subtitle').textContent='Contagem diária dos pneus em estoque (até as 10h), com foto, comparada com o SAP e o Praxio.';
  let body;
  if(!allowed())body='<div class="panel"><p class="source-note">Seu perfil não tem acesso ao inventário de pneus.</p></div>';
  else if(T.err&&!T.ctx)body=`<div class="panel"><p class="tire-alert">${h(T.err)}</p><button class="secondary" id="tire-retry">Tentar de novo</button></div>`;
  else if(!T.ctx)body='<div class="panel"><p class="source-note">Carregando…</p></div>';
  else body=head()+(T.err?`<p class="tire-alert">${h(T.err)}</p>`:'')+(T.msg?`<p class="tire-ok">${h(T.msg)}</p>`:'')+(T.tab==='hist'?historico():T.tab==='rel'?relatorio():lancar());
  el.innerHTML=`<div class="tire-root">${body}</div>`;
  T.painted=true;
  if(T.view)(T.view.photos||[]).forEach(p=>loadPhoto(p.id));
  if(T.report?.inventario)(T.report.inventario.photos||[]).forEach(p=>loadPhoto(p.id));
}

// ---------- ações ----------
function queueSave(){clearTimeout(T.saveTimer);T.saveTimer=setTimeout(save,1500);}
async function save(){
  clearTimeout(T.saveTimer);
  if(T.saving||!editable())return;
  const items=Object.entries(T.dirty).map(([sku,d])=>({sku,counted:d.counted,description:d.description||null}));
  const obsEl=document.getElementById('tire-obs');const obs=obsEl?obsEl.value:null;
  if(!items.length&&inv()&&obs===(inv().observation||''))return;
  T.saving=true;setState();
  try{
    const out=await rpc('jtp_tire_save',{p_branch:T.branch,p_items:items,p_observation:obs});
    for(const it of items)if(T.dirty[it.sku]&&T.dirty[it.sku].counted===it.counted)delete T.dirty[it.sku];
    T.ctx.inventory=out;T.savedAt=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});T.err='';
  }catch(e){T.err='Não salvou: '+msgOf(e);}
  T.saving=false;
  const typing=document.activeElement?.matches?.('.tire-count,#tire-obs');
  if(typing&&!T.err)setState();else paint();
}
function setState(){const s=document.querySelector('.tire-save-state');if(s)s.textContent=T.saving?'Salvando…':T.savedAt?'Salvo às '+T.savedAt:'';}
async function act(fn,okMsg){
  T.busy=true;T.err='';T.msg='';
  try{const out=await fn();if(out&&out.items){T.ctx.inventory=out;}if(okMsg)T.msg=okMsg;}catch(e){T.err=msgOf(e);}
  T.busy=false;paint();
}
async function addPhotos(files){
  if(!inv()){await save();if(!inv()){await act(()=>rpc('jtp_tire_save',{p_branch:T.branch,p_items:[],p_observation:null}));}}
  if(!inv())return;
  for(const f of files){
    try{
      const {mime,data}=await shrink(f);
      const out=await rpc('jtp_tire_photo_add',{p_inventory:inv().id,p_mime:mime,p_data:data});
      T.ctx.inventory=out;T.err='';
    }catch(e){T.err='Foto não enviada: '+msgOf(e);}
  }
  paint();(inv()?.photos||[]).forEach(p=>loadPhoto(p.id));
}
// reduz a foto para no máximo 1600 px (JPEG ~80%) antes de enviar
function shrink(file){
  return new Promise((ok,fail)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');
      c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);
      const d=c.toDataURL('image/jpeg',0.8);ok({mime:'image/jpeg',data:d.slice(d.indexOf(',')+1)});
    };
    img.onerror=()=>{URL.revokeObjectURL(url);fail(Error('Arquivo não é uma imagem'));};
    img.src=url;
  });
}
async function loadHist(){
  T.hist=null;paint();
  try{T.hist=await rpc('jtp_tire_history',{p_branch:T.branch,p_from:T.histFrom,p_to:T.histTo});T.err='';}catch(e){T.hist=[];T.err=msgOf(e);}
  paint();
}
async function loadReport(){
  T.report=null;paint();
  try{T.report=await rpc('jtp_tire_report',{p_branch:T.branch,p_date:T.reportDate});T.err='';}catch(e){T.err=msgOf(e);T.report={};}
  paint();
}
const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);

document.addEventListener('input',e=>{
  if(page!==PAGE)return;
  const t=e.target;
  if(t.matches('.tire-count')){
    const v=t.value.trim();if(v===''||!Number.isFinite(Number(v)))return;const q=Math.max(0,Math.round(Number(v)));
    T.dirty[t.dataset.sku]=Object.assign(T.dirty[t.dataset.sku]||{},{counted:q});queueSave();
  }else if(t.id==='tire-obs')queueSave();
});
document.addEventListener('keydown',e=>{if(page===PAGE&&e.key==='Enter'&&e.target.id==='tire-add-qty'){e.preventDefault();document.getElementById('tire-add-btn')?.click();}});
document.addEventListener('change',e=>{
  if(page!==PAGE)return;
  const t=e.target;
  if(t.id==='tire-branch'){T.ctx=null;T.hist=null;T.view=null;T.report=null;T.msg='';loadCtx(t.value).then(()=>{if(T.tab==='hist')loadHist();if(T.tab==='rel')loadReport();});}
  else if(t.matches('.tire-count')){paint();}
  else if(t.id==='tire-photo-input'&&t.files?.length){addPhotos([...t.files]);}
});
document.addEventListener('click',async e=>{
  if(page!==PAGE)return;
  const t=e.target.closest('button,[data-tire-open]');if(!t)return;
  if(t.dataset.tireTab){T.tab=t.dataset.tireTab;T.msg='';T.err='';
    if(T.tab==='hist'){const d=new Date();T.histTo=T.histTo||iso(d);d.setDate(d.getDate()-30);T.histFrom=T.histFrom||iso(d);loadHist();}
    else if(T.tab==='rel'){T.reportDate=T.reportDate||T.ctx?.today||iso(new Date());loadReport();}
    else paint();return;}
  switch(t.id){
    case 'tire-retry':loadCtx(T.branch);return;
    case 'tire-save':await save();T.msg=T.err?'':'Contagem salva.';paint();return;
    case 'tire-finish':{
      await save();if(T.err)return;
      if(!rows().length){T.err='Lance pelo menos 1 pneu contado (código SAP e quantidade).';paint();return;}
      if(!(inv()?.photos||[]).length){T.err='Envie pelo menos 1 foto do estoque para finalizar.';paint();return;}
      if(!confirm('Finalizar o inventário de pneus de hoje? Os códigos que você não lançou contam como 0 (não encontrados). Depois de finalizado, só o líder ou o admin reabre.'))return;
      const obs=document.getElementById('tire-obs')?.value??null;
      return act(()=>rpc('jtp_tire_finish',{p_inventory:inv().id,p_observation:obs}),'Inventário finalizado. Obrigado!');}
    case 'tire-reopen':if(confirm('Reabrir o inventário de hoje?'))act(()=>rpc('jtp_tire_reopen',{p_inventory:inv().id}),'Inventário reaberto.');return;
    case 'tire-add-btn':{
      const sel=document.getElementById('tire-add-sku'),qi=document.getElementById('tire-add-qty');
      const sku=sel?.value,q=qi?.value.trim();
      if(!sku){T.err='Escolha o código SAP do pneu.';paint();return;}
      if(q===''||!Number.isFinite(Number(q))||Number(q)<0){T.err='Informe a quantidade contada.';paint();setTimeout(()=>document.getElementById('tire-add-qty')?.focus(),30);return;}
      const c=codeOf(sku)||{};
      const atual=rows().find(r=>r.sku===sku);
      T.dirty[sku]={counted:Math.round(Number(q))+(atual&&confirm(`${sku} já foi lançado com ${atual.counted}. Somar ${q}? (Cancelar = substituir pela nova quantidade)`)?Number(atual.counted):0),description:c.description||'',measure:c.measure||null};
      T.err='';paint();queueSave();
      setTimeout(()=>document.getElementById('tire-add-sku')?.focus(),30);return;}
    case 'tire-hist-go':T.histFrom=document.getElementById('tire-from').value;T.histTo=document.getElementById('tire-to').value;T.view=null;loadHist();return;
    case 'tire-rel-go':T.reportDate=document.getElementById('tire-rel-date').value;loadReport();return;
  }
  if(t.dataset.tireDel){const sku=t.dataset.tireDel;if(confirm(`Remover ${sku} da contagem?`)){T.dirty[sku]={counted:null};paint();queueSave();}return;}
  if(t.dataset.photoDel){if(confirm('Excluir esta foto?'))act(()=>rpc('jtp_tire_photo_delete',{p_photo:t.dataset.photoDel}));return;}
  if(t.dataset.tireOpen){try{T.view=await rpc('jtp_tire_inventory_get',{p_inventory:t.dataset.tireOpen});}catch(err){T.err=msgOf(err);}paint();
    setTimeout(()=>document.querySelector('.tire-panel')?.scrollIntoView({behavior:'smooth'}),50);}
});

// ---------- encaixe na cadeia de render ----------
const prev=render;
render=function(){
  navButton();
  if(page===PAGE&&!allowed())page=4; // sem login (o porteiro do login está na cadeia) ou perfil sem acesso
  if(page!==PAGE){document.body.classList.remove('tire-page');T.painted=false;const out=prev.apply(this,arguments);navButton();return out;}
  document.body.classList.add('tire-page');
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',Number(b.dataset.page)===PAGE));
  // a atualização automática chama render a cada 15 s: só redesenha se a tela ainda não está montada
  if(!T.painted||!content()?.querySelector('.tire-root')){
    if(!T.ctx&&!T.busy&&allowed()&&window.JTP_RPC)loadCtx(T.branch);else paint();
  }
};
try{navButton();}catch{}
})();
