/* Page-specific auth UI, shared API client and shared session store. */
(function () {
  'use strict';
  async function authenticate(action, body) {
    const res = await (action === 'login' ? AgriAPI.login(body) : AgriAPI.register(body));
    const data = await AgriAPI.readJson(res, 'Authentication');
    if (!data.token || !data.user) throw new Error('Authentication response incomplete.');
    return data;
  }
  function initLogin() {
  // Pre-fill email if registered
  const regEmail = AgriStore.get('agri_registered_email');
  const userName = AgriStore.get('agri_user_name');
  if(regEmail){
    document.getElementById('email').value = regEmail;
    const notice = document.getElementById('prefillNotice');
    notice.textContent = `👋 Welcome${userName ? ', '+userName : ''}! Enter your password to continue.`;
    notice.classList.add('show');
  }

  document.getElementById('loginBtn').addEventListener('click', async()=>{
    const email=document.getElementById('email').value.trim();
    const pass=document.getElementById('password').value;
    const btn=document.getElementById('loginBtn');
    const errEl=document.getElementById('alertErr');
    const okEl=document.getElementById('alertOk');

    errEl.classList.remove('show');
    if(!email||!pass){
      errEl.textContent='Please enter both email and password.';
      errEl.classList.add('show');
      return;
    }
    btn.disabled=true;
    btn.innerHTML='<div class="spinner"></div> Logging in…';
    try{
      const cred = await authenticate('login',{email,password:pass});
      AgriStore.setSession(cred.token,cred.user);
      AgriStore.set('agri_last_login',email);
      // Store user info for dashboard
      
      
      okEl.classList.add('show');
      setTimeout(()=>window.location.href='/dashboard',1800);
    }catch(e){
      btn.disabled=false;
      btn.innerHTML='🔐 Login to Dashboard';
      let msg=e.message || 'Login failed. Please check your credentials.';
      if(e.code==='auth/user-not-found') msg='No account found with this email.';
      if(e.code==='auth/wrong-password'||e.code==='auth/invalid-credential') msg='Incorrect password. Please try again.';
      if(e.code==='auth/too-many-requests') msg='Too many attempts. Please wait a moment.';
      if(e.code==='auth/invalid-email') msg='Invalid email address format.';
      errEl.textContent=' '+msg;
      errEl.classList.add('show');
    }
  });

  document.getElementById('forgotLink').addEventListener('click',async e=>{
    e.preventDefault();
    const email=document.getElementById('email').value.trim();
    const errEl=document.getElementById('alertErr');
    const okEl=document.getElementById('alertOk');
    errEl.classList.remove('show');
    if(!email){errEl.textContent='Enter your email above first.';errEl.classList.add('show');return}
    errEl.textContent='Password reset is not available yet. Please contact support.';
    errEl.classList.add('show');
  });

  ['email','password'].forEach(id=>{
    document.getElementById(id).addEventListener('keydown',e=>{
      if(e.key==='Enter') document.getElementById('loginBtn').click();
    });
  });

  }
  function initRegister() {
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
      await authenticate('register',{name,email,password:pass});
      AgriStore.set('agri_registered_email',email);
      AgriStore.set('agri_user_name',name);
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

  }
  function initDashboard() {
    const gate = document.getElementById('authGate'), dash = document.getElementById('dashWrap');
    const { token, user } = AgriStore.session();
    if (!token) { gate.querySelector('.gate-txt').textContent='Redirecting to login…'; location.replace('/login'); return; }
    const status = document.getElementById('sessionStatus');
    function renderUser(info) {
      const name = info?.name || AgriStore.get('agri_user_name') || 'Kisan';
      const h = new Date().getHours();
      document.getElementById('userNameDisplay').textContent = name;
      document.getElementById('heroGreeting').textContent = (h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening') + ', ' + name.split(' ')[0];
    }
    function logout() { AgriStore.clearSession(); location.replace('/login'); }
    renderUser(user);
    gate.style.display = 'none'; dash.style.display = 'block';
    if (status) status.textContent='Checking connection…';
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
    AgriStore.subscribe((key, value) => { if (key === 'token' && !value) location.replace('/login'); });
    AgriAPI.me().then(async response => {
      if (response.status === 401) { logout(); return; }
      const result = await AgriAPI.readJson(response, 'Session');
      if (result.user) { AgriStore.setSession(token, result.user); renderUser(result.user); }
      if (status) status.textContent='Online';
    }).catch(() => { if (status) status.textContent='API offline'; });
  }
  if (document.getElementById('loginBtn')) initLogin();
  else if (document.getElementById('regBtn')) initRegister();
  else if (document.getElementById('authGate')) initDashboard();
})();
