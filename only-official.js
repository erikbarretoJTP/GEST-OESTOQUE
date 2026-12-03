// Quem não é Admin enxerga somente "Inventário oficial", "Inventário rotativo" e "Inventário de pneus" (tela 9; o tire-inventory.js esconde para quem não tem o perfil).
// O Líder de almoxarifado vê também Dashboard, Valor de estoque e Itens sem WMS (ROLE_EXTRA).
(function(){
const BASE=[4,3,9,10],HOME=4; // 10 = Entradas sem saída (estoque-extras.js esconde de quem não é Gerente/Líder)
// Líder de almoxarifado também vê Dashboard (0), Valor de estoque (1) e Itens sem WMS (5); o filtro de estoque já fica só nas filiais dele (inventory-bp.js)
const ROLE_EXTRA={'Líder de almoxarifado':[0,1,5]};
let ALLOWED=BASE;
const restricted=()=>{try{return !!currentOperator()&&!isAdmin();}catch{return false;}};
const allowedNow=()=>{let role='';try{role=selectedUser()?.role||'';}catch{}return BASE.concat(ROLE_EXTRA[role]||[]);};
const prev=render;
render=function(){
  const r=restricted();ALLOWED=allowedNow();
  if(r&&!ALLOWED.includes(page))page=HOME;
  prev.apply(this,arguments);
  document.querySelectorAll('nav button').forEach(b=>{b.hidden=r&&!ALLOWED.includes(Number(b.dataset.page));});
  document.body.classList.toggle('only-official',r);
};
document.addEventListener('click',e=>{const b=e.target.closest('nav button');ALLOWED=allowedNow();if(b&&restricted()&&!ALLOWED.includes(Number(b.dataset.page))){e.stopImmediatePropagation();e.preventDefault();page=HOME;render();}},true);
try{render();}catch{}
})();
