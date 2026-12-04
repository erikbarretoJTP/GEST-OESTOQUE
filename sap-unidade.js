// "Exportar SAP" (rotativo e oficial) com a unidade de medida.
// As 5 colunas do modelo SAP continuam iguais e na mesma ordem; no fim entram:
//   Unidade de medida             = unidade do estoque (a da "Quantidade contada")
//   Quantidade na unidade contada = o que foi digitado na contagem que valeu
//   Unidade contada               = a unidade escolhida nessa contagem (CX, PC, L…)
(function(){
if(typeof finalSapRows!=='function')return;
const base=finalSapRows;
// contagem que definiu a quantidade final: a última com a mesma quantidade (oficial: 3ª > 2ª > 1ª)
const countOf=(inv,l)=>{const q=finalQuantity(inv,l);const cs=(l.counts||[]).filter(Boolean);
  for(let i=cs.length-1;i>=0;i--)if(Number(cs[i].qty)===Number(q))return cs[i];return cs[cs.length-1]||null;};
finalSapRows=function(inv){
  const rows=base.apply(this,arguments);
  const bySku=new Map((inv.lines||[]).map(l=>[String(l.sku),l]));
  return rows.map(r=>{
    const l=bySku.get(String(r['Nº do item'])),c=l?countOf(inv,l):null,m=c&&c.measurement;
    const und=(l&&l.measure)||(m&&m.baseUnit)||'';
    return {...r,'Unidade de medida':und,
      'Quantidade na unidade contada':m&&Number.isFinite(Number(m.quantity))?Number(m.quantity):(c?c.qty:''),
      'Unidade contada':(m&&m.unit)||und};
  });
};
})();
