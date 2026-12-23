(function(){
  const gate=document.getElementById('authGate'), dash=document.getElementById('dashWrap'), token=localStorage.getItem('token');
  if (!token) { gate.querySelector('.gate-txt').textContent='Redirecting to login…'; location.replace('/login'); return; }
  let user={}; try { user=JSON.parse(localStorage.getItem('user')||'{}'); } catch {}
  const name=user.name||localStorage.getItem('agri_user_name')||'Kisan';
  const h=new Date().getHours();
  document.getElementById('userNameDisplay').textContent=name;
  document.getElementById('heroGreeting').textContent=(h<12?'Good Morning':h<17?'Good Afternoon':'Good Evening')+', '+name.split(' ')[0];
  gate.style.display='none'; dash.style.display='block';
  function logout(){ localStorage.removeItem('token');localStorage.removeItem('user');location.replace('/login'); }
  document.getElementById('logoutBtn')?.addEventListener('click',logout);
  fetch('/api/auth/me',{headers:{Authorization:'Bearer '+token}}).then(r=>{if(r.status===401)logout();}).catch(()=>{});
})();
