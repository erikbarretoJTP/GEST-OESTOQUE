// Filtro de garagens com várias escolhas (igual ao de grupo de itens) no Dashboard, Valor de estoque e Itens sem WMS.
// Guarda a escolha em selectedUnits (app.js); unitMatch(u) é o teste usado pelas telas. Nas outras telas continua o
// seletor normal de um estoque; mexer nele lá limpa a escolha múltipla. Respeita as garagens que o perfil pode ver.
(function(){
const sel=document.getElementById('unit');if(!sel)return;
const label=sel.closest('label');
const box=document.createElement('div');box.className='group-picker unit-picker';
box.innerHTML='<span class="group-caption">GARAGEM</span><details id="unit-details"><summary id="unit-summary">Todas as garagens</summary><div class="group-options" id="unit-options"></div></details><div class="unit-chips"></div>';
label.after(box);
const opts=()=>[...sel.options].filter(o=>o.value&&o.value!=='all');
function sync(){
  const all=opts(),ids=all.map(o=>o.value);
  [...selectedUnits].forEach(u=>{if(!ids.includes(u))selectedUnits.delete(u);});
  const n=selectedUnits.size,todos=n===0||n===ids.length;
  document.getElementById('unit-options').innerHTML='<div class="group-select-actions"><button type="button" class="secondary" data-unit-all>Marcar todas</button><button type="button" class="secondary" data-unit-none>Limpar seleção</button></div><p>Marque uma ou mais garagens.</p>'+
    all.map(o=>`<label><input type="checkbox" value="${o.value}" ${selectedUnits.has(o.value)?'checked':''}><span>${o.textContent}</span></label>`).join('');
  document.getElementById('unit-summary').textContent=todos?'Todas as garagens':n===1?all.find(o=>o.value===[...selectedUnits][0]).textContent:n+' garagens selecionadas';
  box.querySelector('.unit-chips').innerHTML='';
}
function apply(){
  const ids=opts().map(o=>o.value);
  if(selectedUnits.size===ids.length&&[...sel.options].some(o=>o.value==='all'))selectedUnits.clear();
  const hasAll=[...sel.options].some(o=>o.value==='all');
  if(selectedUnits.size===1)sel.value=[...selectedUnits][0];
  else if(hasAll)sel.value='all';
  else if(!selectedUnits.size)ids.forEach(u=>selectedUnits.add(u));  // perfil sem "todos": nada marcado = todas as suas
  if(typeof stockPage!=='undefined'){stockPage=1;missingPage=1;}
  render();
}
box.addEventListener('change',e=>{const i=e.target;if(i.type!=='checkbox')return;i.checked?selectedUnits.add(i.value):selectedUnits.delete(i.value);apply();});
box.addEventListener('click',e=>{
  if(e.target.closest('[data-unit-all]')){opts().forEach(o=>selectedUnits.add(o.value));apply();}
  else if(e.target.closest('[data-unit-none]')){selectedUnits.clear();apply();}
});
// seletor normal (outras telas): escolheu um estoque lá, vale ele só
sel.addEventListener('change',()=>{selectedUnits.clear();if(sel.value&&sel.value!=='all')selectedUnits.add(sel.value);});
document.addEventListener('click',e=>{const d=document.getElementById('unit-details');if(d?.open&&!e.target.closest('.unit-picker'))d.open=false;});
const prev=render;
render=function(){
  const out=prev.apply(this,arguments);
  const multi=page===0||page===1||page===5;
  document.body.classList.toggle('unit-multi',multi);
  if(multi){const open=document.getElementById('unit-details')?.open;sync();if(open)document.getElementById('unit-details').open=true;}
  return out;
};
})();
