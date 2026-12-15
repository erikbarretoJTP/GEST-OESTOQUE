// Inventário oficial (SQL 21): se a 1ª contagem bater com o saldo SAP do item, ele fica apurado e não vai para a 2ª contagem.
// Quem conta não vê o SAP; o servidor manda '_skip2' por item. Aqui o site tira esses itens da 2ª e da 3ª contagem
// e usa a 1ª como quantidade final.
(function(){
function skip(inv,line){
  if(!inv||inv.type!=='Oficial'||!line)return false;
  const a=line.counts&&line.counts[0];
  if(a&&line.balance!=null&&line.balance!=='')return Number(a.qty)===Number(line.balance);
  return !!line._skip2;
}
window.jtpSkipSecond=skip;
const prevFinal=finalQuantity;
finalQuantity=function(inv,line){
  if(skip(inv,line)){const a=line.counts&&line.counts[0];return a?a.qty:Number(line.balance);}
  return prevFinal(inv,line);
};
const prevLines=assignmentLines;
assignmentLines=function(inv,a){const l=prevLines(inv,a);return a&&a.stage>0?l.filter(x=>!skip(inv,x)):l;};
if(typeof assignedWmsRows==='function'){
  const prevRows=assignedWmsRows;
  // na 2ª e 3ª só aparecem os endereços dos itens da dupla que ainda precisam ser contados
  // (sem posições vazias/SEM ID e sem itens de outras duplas ou já apurados na 1ª)
  assignedWmsRows=function(inv,a,q){const r=prevRows(inv,a,q);if(!(a&&a.stage>0))return r;const mine=new Set(assignmentLines(inv,a));return r.filter(x=>x.line&&mine.has(x.line)&&!skip(inv,x.line));};
}
if(typeof officialDivergences==='function'){
  const prevDiv=officialDivergences;
  officialDivergences=function(inv){return prevDiv(inv).filter(r=>!skip(inv,r.line));};
}
// aviso na tela da 2ª contagem
const prevRender=render;
render=function(){
  prevRender.apply(this,arguments);
  try{
    if(page!==4)return;
    const h=document.querySelector('.counting-screen .panel-heading h2');
    if(!h||!/2ª contagem/.test(h.textContent)||document.getElementById('skip2-note'))return;
    const inv=inventories.find(i=>i.id===selectedInventory)||inventories.find(i=>i.type==='Oficial'&&i.status==='Em andamento');
    const n=inv?inv.lines.filter(l=>skip(inv,l)).length:0;
    const p=document.createElement('p');p.id='skip2-note';p.className='assignment-help';
    p.textContent='Itens em que a 1ª contagem bateu com o saldo do sistema já estão apurados e não aparecem aqui'+(n?' ('+n+' no inventário)':'')+'.';
    h.closest('.panel-heading').after(p);
  }catch(e){}
};
})();
