(function(){
  const nav=document.querySelector('.mainnav'), button=document.getElementById('menuToggleD'), list=document.getElementById('navLinksD');
  if(!nav||!button||!list)return;
  nav.classList.add('menu-ready');
  function setOpen(open){nav.classList.toggle('menu-open',open);button.setAttribute('aria-expanded',String(open));}
  button.addEventListener('click',()=>setOpen(!nav.classList.contains('menu-open')));
  list.addEventListener('click',event=>{if(event.target.closest('a'))setOpen(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')setOpen(false);});
  window.matchMedia('(min-width:961px)').addEventListener('change',()=>setOpen(false));
})();
