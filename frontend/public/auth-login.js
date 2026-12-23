async function postAuth(endpoint, body) {
  const response=await fetch('/api/auth/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  let data; try {data=await response.json();} catch {throw new Error('Backend unavailable. Please try again.');}
  if (!response.ok || !data.token || !data.user) throw new Error(data.error || 'Authentication failed.');
  return data;
}


  // Pre-fill email if registered
  const regEmail = localStorage.getItem('agri_registered_email');
  const userName = localStorage.getItem('agri_user_name');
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
      const cred = await postAuth('login',{email,password:pass});
      localStorage.setItem('token',cred.token); localStorage.setItem('user',JSON.stringify(cred.user));
      localStorage.setItem('agri_last_login',email);
      // Store user info for dashboard
      if(cred.user.name) localStorage.setItem('agri_user_name',cred.user.name);
      localStorage.setItem('agri_uid', cred.user._id);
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
