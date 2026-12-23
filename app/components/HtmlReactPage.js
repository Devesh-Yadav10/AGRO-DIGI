import fs from 'node:fs';
import path from 'node:path';
import parse from 'html-react-parser';
import RuntimeScripts from './RuntimeScripts';

function normalizeAssetPaths(html) {
  return html
    .replace(/\b(href|src)=(['"])index\.html\2/gi, '$1=$2/$2')
    .replace(/\b(href|src)=(['"])(login|register|dashboard)\.html\2/gi, '$1=$2/$3$2')
    .replace(/\b(href|src)=(['"])(?!https?:|data:|#|\/|mailto:|tel:)([^'"]+)\2/gi, '$1=$2/$3$2')
    .replace(/url\((['"]?)(?!https?:|data:|\/)([^)'"\s]+)\1\)/gi, 'url($1/$2$1)');
}

function normalizeScriptCode(code) {
  return code
    .replace(/(['"])index\.html\1/g, "'/'")
    .replace(/(['"])(login|register|dashboard)\.html\1/g, (_, quote, route) => `'/${route}'`);
}

function moduleBridge(file) {
  if (file === 'login.html') return `(function(){
    const email = document.getElementById('email');
    const saved = localStorage.getItem('agri_registered_email');
    if (saved && email) email.value = saved;
    document.getElementById('loginBtn')?.addEventListener('click', async function(){
      const error = document.getElementById('alertErr');
      const ok = document.getElementById('alertOk');
      this.disabled = true; this.textContent = 'Logging in…';
      try {
        const response = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ email:email.value.trim(), password:document.getElementById('password').value }) });
        const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Login failed.');
        localStorage.setItem('token', data.token); localStorage.setItem('user', JSON.stringify(data.user)); localStorage.setItem('agri_user_name', data.user.name);
        ok.textContent = 'Login successful!'; ok.classList.add('show'); setTimeout(()=>location.href='/dashboard', 700);
      } catch (e) { error.textContent=e.message; error.classList.add('show'); this.disabled=false; this.textContent='Login to Dashboard'; }
    });
  })();`;
  if (file === 'register.html') return `(function(){
    document.getElementById('regBtn')?.addEventListener('click', async function(){
      const name=document.getElementById('fullname').value.trim(), email=document.getElementById('email').value.trim(), password=document.getElementById('password').value;
      const error=document.getElementById('alertErr'), ok=document.getElementById('alertOk');
      if(password !== document.getElementById('confirm').value){ error.textContent='Passwords do not match.'; error.classList.add('show'); return; }
      this.disabled=true; this.textContent='Creating account…';
      try {
        const response=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password})});
        const data=await response.json(); if(!response.ok) throw new Error(data.error||'Registration failed.');
        localStorage.setItem('token',data.token); localStorage.setItem('user',JSON.stringify(data.user)); localStorage.setItem('agri_registered_email',email); localStorage.setItem('agri_user_name',name);
        ok.textContent='Account created!'; ok.classList.add('show'); setTimeout(()=>location.href='/dashboard',700);
      } catch(e){ error.textContent=e.message; error.classList.add('show'); this.disabled=false; this.textContent='Create Free Account'; }
    });
  })();`;
  if (file === 'dashboard.html') return `(function(){
    const gate=document.getElementById('authGate'), dash=document.getElementById('dashWrap'), token=localStorage.getItem('token');
    if(!token){ gate.querySelector('.gate-txt').textContent='Redirecting to login…'; setTimeout(()=>location.href='/login',800); return; }
    gate.style.display='none'; dash.style.display='block';
    const saved=JSON.parse(localStorage.getItem('user')||'{}'), name=saved.name||localStorage.getItem('agri_user_name')||'Kisan';
    const nameEl=document.getElementById('userNameDisplay'); if(nameEl) nameEl.textContent=name;
    const greeting=document.getElementById('heroGreeting'); if(greeting){const h=new Date().getHours(); greeting.textContent=(h<12?'Good Morning':h<17?'Good Afternoon':'Good Evening')+', '+name.split(' ')[0];}
    document.getElementById('logoutBtn')?.addEventListener('click',()=>{localStorage.removeItem('token');localStorage.removeItem('user');location.href='/login';});
  })();`;
  return '';
}

export default function HtmlReactPage({ file }) {
  const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
  const head = source.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  const body = (source.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] || '')
    .replace(/;background-image:url\(\\"data:image\/svg\+xml,[\s\S]*?;background-position:right 12px center"/gi, '')
    .replace(/<option([^>]*)>([\s\S]*?)<\/option>/gi, (_, attrs, content) => `<option${attrs}>${content.replace(/<[^>]+>/g, '')}</option>`)
    .replace(/\sonclick=(['"])([\s\S]*?)\1/gi, (_, quote, code) => ` data-legacy-onclick=${quote}${code}${quote}`);
  const styles = [...head.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi), ...body.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(match => match[1]).join('\n');
  const links = [...head.matchAll(/<link[^>]+rel=['"]stylesheet['"][^>]*>/gi)].map(match => match[0]).join('');
  const scripts = [...source.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].map(match => {
    const isModule = /type=['"]module['"]/i.test(match[1]);
    const legacySrc = match[1].match(/src=['"]([^'"]+)['"]/i)?.[1];
    // Root-level legacy assets are not served by Next.js as public files.
    const localScript = legacySrc?.replace(/^\//, '');
    if (!isModule && ['icons.js', 'api-config.js'].includes(localScript)) {
      return { src: '', code: fs.readFileSync(path.join(process.cwd(), localScript), 'utf8') };
    }
    return {
      src: isModule ? '' : (match[1].match(/src=['"]([^'"]+)['"]/i)?.[1]?.replace(/^(?!https?:|\/)/, '/') || ''),
      code: isModule ? moduleBridge(file) : (match[2]?.trim() ? `(function(){\n${normalizeScriptCode(match[2])}\n})();` : ''),
    };
  });
  const markup = normalizeAssetPaths(body.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ''));

  return <>
    {links ? parse(normalizeAssetPaths(links)) : null}
    {styles ? <style dangerouslySetInnerHTML={{ __html: normalizeAssetPaths(styles) }} /> : null}
    {parse(markup)}
    <RuntimeScripts scripts={scripts} />
  </>;
}
