// Layout no padrão do Guardian: menu lateral escuro com seções e ícones, topo branco com usuário e avatar.
// Só visual: não muda páginas, permissões nem dados. Carregado por último.
(function(){
const P='<path stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" d="';
const I={
  0:'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',                       // início
  1:'M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6',                                // valor
  10:'M4 4h16v10h-5l-1 3h-4l-1-3H4zM8 9h8',                                              // entradas sem saída
  5:'M5 21V4h11l-2 4 2 4H5',                                                             // sem WMS
  2:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',                               // WMS
  4:'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 13l2 2 4-4',                                         // oficial
  3:'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4',                 // rotativo
  9:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',           // pneus
  7:'M4 8h13l-3-3M20 16H7l3 3',                                                          // requisição
  8:'M12 16V4M7 9l5-5 5 5M4 20h16',                                                      // importação
  11:'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',                                   // recebimento (caixa)
  6:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1-1-3-2 .2-1.5-1.5L16.7 4.5 13.7 3.6 12.6 5.4h-1.2L10.3 3.6 7.3 4.5 7.5 6.7 6 8.2 4 8 3 11l2 1-2 1 1 3 2-.2 1.5 1.5-.2 2.2 3 .9 1.1-1.8h1.2l1.1 1.8 3-.9-.2-2.2 1.5-1.5 2 .2 1-3z'
};
const GROUPS=[['Visão geral',[0,1,10,5,2]],['Inventários',[4,3,9]],['Movimentações',[11]],['Operação',[7,8]],['Administração',[6]]];
const svg=d=>`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">${P}${d}"/></svg>`;
const shown=b=>!b.hidden&&b.style.display!=='none';
let busy=false;

function brand(){
  const el=document.querySelector('aside .brand');
  if(!el||el.dataset.g)return;
  el.dataset.g='1';
  el.innerHTML='<svg class="g-logo" viewBox="0 0 32 36" aria-hidden="true"><path d="M16 2 29 7v10c0 8.5-5.6 14.6-13 17C8.6 31.6 3 25.5 3 17V7z" fill="none" stroke="#E9B84A" stroke-width="2.4" stroke-linejoin="round"/><path d="M21 13.5a6 6 0 1 0 0 7.5h-5" fill="none" stroke="#E9B84A" stroke-width="2.4" stroke-linecap="round"/></svg><b>Gestão de Estoques</b><small>Grupo JTP</small>';
  const lab=document.querySelector('aside .nav-label');if(lab)lab.hidden=true;
}

function nav(){
  const n=document.getElementById('nav');if(!n)return;
  const btns=[...n.querySelectorAll(':scope > button')];
  btns.forEach(b=>{
    const p=Number(b.dataset.page),ic=b.querySelector('.nav-icon');
    if(ic&&I[p]&&ic.dataset.g!==String(p)){ic.innerHTML=svg(I[p]);ic.dataset.g=String(p);}
    [...b.childNodes].forEach(t=>{if(t.nodeType===3&&t.textContent.trim()){const sp=document.createElement('span');sp.className='g-text';t.replaceWith(sp);sp.append(t);}});
    const txt=(b.querySelector('.g-text')||b).textContent.trim();if(b.title!==txt)b.title=txt;
  });
  const byPage=new Map(btns.map(b=>[Number(b.dataset.page),b]));
  const used=new Set();
  const order=[];
  GROUPS.forEach(([name,pages],gi)=>{
    let lab=n.querySelector(`:scope > .g-section[data-g="${gi}"]`);
    if(!lab){lab=document.createElement('div');lab.className='g-section';lab.dataset.g=gi;lab.textContent=name;}
    const mine=pages.map(p=>byPage.get(p)).filter(Boolean);
    if(gi===GROUPS.length-1)btns.forEach(b=>{if(!pages.includes(Number(b.dataset.page))&&!GROUPS.some(g=>g[1].includes(Number(b.dataset.page))))mine.push(b);});
    mine.forEach(b=>used.add(b));
    lab.hidden=!mine.some(shown);
    order.push(lab,...mine);
  });
  const cur=[...n.children];
  if(cur.length!==order.length||cur.some((c,i)=>c!==order[i]))order.forEach(el=>n.appendChild(el));
}

function header(){
  const h=document.querySelector('header');if(!h)return;
  const u=typeof selectedUser==='function'?selectedUser():null;
  const av=h.querySelector('.avatar');
  if(av){av.title=u?u.name+' · '+(u.role||''):'';const ini=u?String(u.name||'').trim().split(/\s+/).filter(Boolean).map(w=>w[0]).filter((_,i,a)=>i===0||i===a.length-1).join('').toUpperCase():'JTP';if(av.textContent!==ini)av.textContent=ini;}
}

// recolher o menu (só ícones), como no Guardian; a escolha fica salva neste navegador
const KEY='jtp-menu-recolhido';
function collapse(){
  const h=document.querySelector('header');if(!h||h.querySelector('#g-collapse'))return;
  const b=document.createElement('button');b.type='button';b.id='g-collapse';
  b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 4.5v15" stroke="currentColor" stroke-width="1.8"/></svg>';
  const set=on=>{document.body.classList.toggle('g-collapsed',on);b.setAttribute('aria-label',on?'Mostrar menu':'Recolher menu');b.title=on?'Mostrar menu':'Recolher menu';try{localStorage.setItem(KEY,on?'1':'0');}catch(e){}};
  b.onclick=()=>set(!document.body.classList.contains('g-collapsed'));
  h.prepend(b);
  let on=false;try{on=localStorage.getItem(KEY)==='1';}catch(e){}
  set(on);
}

function paint(){
  if(busy)return;busy=true;
  try{brand();nav();header();collapse();}finally{busy=false;}
}

document.body.classList.add('g-layout');
if(typeof render==='function'){const before=render;render=function(){const r=before.apply(this,arguments);paint();return r;};}
const n=document.getElementById('nav');
if(n){let q=0;new MutationObserver(()=>{if(busy||q)return;q=requestAnimationFrame(()=>{q=0;paint();});}).observe(n,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style']});}
setInterval(header,5000);
paint();
})();
