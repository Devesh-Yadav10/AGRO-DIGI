
  // Navbar scroll
  const nav = document.getElementById('nav');
  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 50));

  // Dynamic footer year
  const yrEl = document.getElementById('yearNow');
  if (yrEl) yrEl.textContent = new Date().getFullYear();

  // Particles
  const pts = document.getElementById('pts');
  for(let i=0;i<28;i++){
    const p = document.createElement('div');
    p.className='pt';
    p.style.cssText=`--x:${Math.random()*100}%;--d:${5+Math.random()*8}s;--dl:${Math.random()*9}s;width:${2+Math.random()*4}px;height:${2+Math.random()*4}px`;
    pts.appendChild(p);
  }

  // Counter
  function counter(el, target) {
    const start = Date.now();
    const tick = () => {
      const p = Math.min((Date.now()-start)/2200, 1);
      const v = Math.round((1-Math.pow(1-p,3))*target);
      el.textContent = v.toLocaleString('en-PK') + (target>=98 ? '%' : '+');
      if(p<1) requestAnimationFrame(tick);
    };
    tick();
  }
  const statsObs = new IntersectionObserver(entries=>{
    if(entries[0].isIntersecting){
      document.querySelectorAll('[data-target]').forEach(el=>counter(el, +el.dataset.target));
      statsObs.disconnect();
    }
  },{threshold:.5});
  const statsEl = document.querySelector('.hero-stats');
  if(statsEl) statsObs.observe(statsEl);

  // Scroll reveal
  const revObs = new IntersectionObserver((entries)=>{
    entries.forEach((e,i)=>{
      if(e.isIntersecting){
        e.target.style.transitionDelay = (i*0.07)+'s';
        e.target.classList.add('vis');
        revObs.unobserve(e.target);
      }
    });
  },{threshold:.1});
  document.querySelectorAll('.reveal').forEach(el=>revObs.observe(el));

  // Smart routing: if already registered, guide to login
  const registered = AgriStore.get('agri_registered_email');
  if(registered){
    const heroReg = document.getElementById('heroRegBtn');
    const ctaReg  = document.getElementById('ctaRegBtn');
    const ctaLog  = document.getElementById('ctaLoginBtn');
    const navReg  = document.getElementById('navRegister');
    const navLog  = document.getElementById('navLogin');
    if(heroReg){ heroReg.href='login.html'; heroReg.innerHTML='<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:6px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Login to Dashboard</span>'; heroReg.style.background='transparent'; heroReg.style.border='2px solid rgba(255,255,255,.4)'; heroReg.style.color='#fff'; }
    if(ctaReg){ ctaReg.href='login.html'; ctaReg.innerHTML='<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:6px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Login to Dashboard</span>'; }
    if(ctaLog){ ctaLog.href='register.html'; ctaLog.textContent='Create new account →'; }
    if(navReg){ navReg.href='login.html'; navReg.textContent='Login'; }
    if(navLog){ navLog.href='register.html'; navLog.textContent='Register Free'; }
  }

  // ── Load Reviews — LIVE community feed (server), fallback localStorage ──
  (async function(){
    var grid=document.getElementById('reviewsGrid');
    if(!grid)return;

    // Live community reviews from server
    var liveReviews=[];
    try{
      var rr=await AgriAPI.reviews();
      if(rr.ok){
        var rd=await rr.json();
        liveReviews=(rd.reviews||[]).map(function(rv){
          return {name:rv.userName,rating:rv.rating,text:rv.comment,role:'AgriPortal Farmer',date:new Date(rv.createdAt).toLocaleDateString('en-PK'),isUser:rv.verified===true};
        });
      }
    }catch(e){/* offline — fallback neeche */}

    // Sample reviews (fallback)
    var sampleReviews=[
      {name:'Muhammad Akram',rating:5,text:'AgriPortal ne meri zindagi badal di. Ab mein sahi waqt par apni fasal bech sakta hun. Mandi rates dekh kar 40% zyada kamai hui is saal.',role:'Wheat Farmer, Faisalabad',icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'},
      {name:'Rukhsana Bibi',rating:5,text:'The AI assistant helped me identify leaf blight in my rice crop early. I saved my entire 5-acre field. This app is a blessing for us farmers.',role:'Rice Farmer, Gujranwala',icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'},
      {name:'Ghulam Hussain',rating:5,text:'Kissan Credit Card ki information yahan se mili. ZTBL loan le kar tractor khareedaya. AgriPortal ne humain sarkaari scheme se connect kiya.',role:'Cotton Farmer, Multan',icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'},
      {name:'Ali Raza',rating:4,text:'Weather forecast bohot accurate hai. Mousam dekh kar spraying ka time decide karta hun. Farmers ke liye bohot useful hai.',role:'Vegetable Farmer, Lahore',icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'},
      {name:'Fatima Bibi',rating:5,text:'Fertilizer calculator se kitna DAP aur Urea chahiye pata chal gaya. Pehle zyada kharch karta tha, ab save ho raha hai.',role:'Rice Farmer, Sindh',icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'},
      {name:'Bashir Ahmed',rating:5,text:'Crop disease scanner ne mere aaloo ke paat pe blight pehchan li. Spray karwa liya aur fasal bach gayi. Shukriya AgriPortal!',role:'Potato Farmer, Gujrat',icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'}
    ];

    // Try loading user reviews from localStorage
    var userReviews=[];
    var userProfile={};
    try{
      var stored=AgriStore.get('agri_reviews_pk');
      if(stored)userReviews=JSON.parse(stored);
      var profStore=AgriStore.get('agri_user_profile');
      if(profStore)userProfile=JSON.parse(profStore);
    }catch(e){userReviews=[];userProfile={}}

    // Merge: live community reviews first, phir device ke local, phir samples
    var allReviews=[];
    liveReviews.slice(0,4).forEach(function(r){
      r.icon='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      r.picture='';
      allReviews.push(r);
    });
    if(userReviews.length>0){
      userReviews.forEach(function(r){
        var exists=allReviews.some(function(a){return a.name===(r.name||'Anonymous Kisan')});
        if(exists)return;
        allReviews.push({
          name:r.name||'Anonymous Kisan',
          rating:r.rating||5,
          text:r.text||'Great platform!',
          role:'AgriPortal User',
          icon:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
          picture:userProfile.picture||'',
          date:r.date||'',
          isUser:true
        });
      });
    }
    // Add sample reviews (avoid duplicates by name)
    sampleReviews.forEach(function(s){
      var exists=allReviews.some(function(a){return a.name===s.name});
      if(!exists)allReviews.push(s);
    });

    // Show max 6 reviews
    var toShow=allReviews.slice(0,6);

    grid.innerHTML=toShow.map(function(r){
      var stars='';
      for(var i=0;i<5;i++)stars+=i<r.rating?'★':'☆';
      var dateTag=r.date?'<div style="font-size:0.72rem;color:#999;margin-top:4px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> '+r.date+'</div>':'';
      var userBadge=r.isUser?'<span style="display:inline-block;background:#e8f5e9;color:#1a6b2a;font-size:0.65rem;font-weight:700;padding:2px 8px;border-radius:10px;margin-left:8px">✓ Verified User</span>':'';
      var avatarContent=r.picture?'<img src="'+r.picture+'" alt="'+r.name+'" style="width:100%;height:100%;border-radius:50%;object-fit:cover"/>':r.icon;
      return '<div class="testi-card reveal" role="listitem"><div class="stars" aria-label="'+r.rating+' out of 5 stars">'+stars+'</div><p class="testi-text">"'+r.text.replace(/"/g,'&quot;')+'"</p><div class="testi-author"><div class="avatar" aria-hidden="true">'+avatarContent+'</div><div><div class="author-name">'+r.name+userBadge+'</div><div class="author-role">'+r.role+'</div>'+dateTag+'</div></div></div>';
    }).join('');

    // Re-observe new cards for scroll reveal
    var revObs2=new IntersectionObserver(function(entries){
      entries.forEach(function(e,i){
        if(e.isIntersecting){
          e.target.style.transitionDelay=(i*0.07)+'s';
          e.target.classList.add('vis');
          revObs2.unobserve(e.target);
        }
      });
    },{threshold:0.1});
    grid.querySelectorAll('.reveal').forEach(function(el){revObs2.observe(el)});
  })();
