async function postAuth(endpoint, body) {
  const response=await fetch('/api/auth/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  let data; try {data=await response.json();} catch {throw new Error('Backend unavailable. Please try again.');}
  if (!response.ok || !data.token || !data.user) throw new Error(data.error || 'Authentication failed.');
  return data;
}


  // Progress indicator based on field fill
  const fields = ['fullname','email','password','confirm'];
  const sis = [1,2,3,4].map(i=>document.getElementById('si'+i));
  function updateSteps(){
    fields.forEach((id,i)=>{
      const val = document.getElementById(id).value.trim();
      sis[i].className = 'si ' + (val ? 'done' : (i===fields.findIndex(f=>!document.getElementById(f).value.trim()) ? 'active' : ''));
    });
  }
  fields.forEach(id=>document.getElementById(id).addEventListener('input', updateSteps));

  // Strength bar
  document.getElementById('password').addEventListener('input', function(){
    const v = this.value; let s=0;
    if(v.length>=6) s++;
    if(v.length>=10) s++;
    if(/[A-Z]/.test(v)) s++;
    if(/[0-9]/.test(v)) s++;
    if(/[^a-zA-Z0-9]/.test(v)) s++;
    const lvl=[
      {w:'0%',bg:'#e0e0e0',t:'—'},
      {w:'25%',bg:'#ef5350',t:'Weak'},
      {w:'50%',bg:'#ffa726',t:'Fair'},
      {w:'75%',bg:'#66bb6a',t:'Good'},
      {w:'100%',bg:'#2e7d32',t:'Strong ✓'},
    ][Math.min(s,4)];
    const fill=document.getElementById('sFill');
    const val=document.getElementById('sVal');
    fill.style.width=lvl.w; fill.style.background=lvl.bg;
    val.textContent=lvl.t; val.style.color=lvl.bg;
  });

  const show=id=>{document.getElementById(id)?.classList.add('show');document.getElementById(id.replace('Err',''))?.classList.add('err')};
  const hide=id=>{document.getElementById(id)?.classList.remove('show');document.getElementById(id.replace('Err',''))?.classList.remove('err')};

  document.getElementById('regBtn').addEventListener('click', async()=>{
    const name=document.getElementById('fullname').value.trim();
    const email=document.getElementById('email').value.trim();
    const pass=document.getElementById('password').value;
    const conf=document.getElementById('confirm').value;
    const btn=document.getElementById('regBtn');
    const errEl=document.getElementById('alertErr');
    const okEl=document.getElementById('alertOk');

    ['nameErr','emailErr','passErr','confErr'].forEach(hide);
    errEl.classList.remove('show');

    let ok=true;
    if(!name){show('nameErr');ok=false}
    if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){show('emailErr');ok=false}
    if(pass.length<6){show('passErr');ok=false}
    if(pass!==conf){show('confErr');ok=false}
    if(!ok) return;

    btn.disabled=true;
    btn.innerHTML='<div class="spinner"></div> Creating account…';

    try{
      await postAuth('register',{name,email,password:pass});
      localStorage.setItem('agri_registered_email',email);
      localStorage.setItem('agri_user_name',name);
      okEl.classList.add('show');
      setTimeout(()=>window.location.href='/login',2000);
    }catch(e){
      btn.disabled=false;
      btn.innerHTML='Create Free Account';
      let msg=e.message||'Registration failed.';
      if(e.code==='auth/email-already-in-use') msg='This email is already registered. Please login instead.';
      if(e.code==='auth/invalid-email') msg='Invalid email address format.';
      if(e.code==='auth/weak-password') msg='Password too weak. Use at least 6 characters.';
      errEl.textContent=' '+msg;
      errEl.classList.add('show');
    }
  });

  ['fullname','email','password','confirm'].forEach(id=>{
    document.getElementById(id)?.addEventListener('keydown',e=>{
      if(e.key==='Enter') document.getElementById('regBtn').click();
    });
  });
