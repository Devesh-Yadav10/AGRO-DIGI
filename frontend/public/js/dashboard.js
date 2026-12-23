
'use strict';
const $=id=>document.getElementById(id);
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function lsGet(k,fb=null){return AgriStore.read(k,fb)}
function lsSet(k,v){AgriStore.write(k,v)}
function debounce(fn,d=300){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),d)}}
function timeNow(){return new Date().toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'})}
async function readApiJson(response,label='Service'){return AgriAPI.readJson(response,label);}
window.readApiJson=readApiJson;

// Toast
function showToast(msg,type='success'){
  document.querySelector('.toast')?.remove();
  const t=document.createElement('div');
  t.className=`toast toast-${type}`;
  t.innerHTML=`<span>${msg}</span><button onclick="this.parentElement.remove()">✕</button>`;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),3500);
}

function runFeature(name, initialize) {
  try { initialize(); } catch (error) {
    console.error('Dashboard feature:', name, error);
    const targets = {MANDI:'mandiBody',SCHEMES:'schemesGrid',GALLERY:'galleryGrid',REVIEWS:'reviewsList','CROP CALENDAR':'calBody','EXPENSE TRACKER':'expBody','NEWS SECTION':'newsGrid','VIDEO TUTORIALS':'videoGrid','MANDI ALERTS':'alertBody'};
    const target = document.getElementById(targets[name]);
    if (target) {
      target.textContent = '';
      const row = document.createElement(target.tagName==='TBODY'?'tr':'div');
      const message = target.tagName==='TBODY'?document.createElement('td'):row;
      if (target.tagName==='TBODY') { message.colSpan=20; row.appendChild(message); }
      message.className='section-state'; message.textContent='Unable to initialize this section. Refresh and try again.';
      target.appendChild(row);
    }
  }
}

// ── HERO ANIMATIONS ──
runFeature("HERO ANIMATIONS",function(){
  // Particles
  const c=$('hpts');
  for(let i=0;i<30;i++){
    const p=document.createElement('div');p.className='hp';
    const size=2+Math.random()*5;
    p.style.cssText=`--x:${Math.random()*100}%;--d:${6+Math.random()*9}s;--dl:${Math.random()*10}s;width:${size}px;height:${size}px`;
    c.appendChild(p);
  }
  // Wheat floats
  const wc=$('wfloats');
  const wheats=['wheat','leaf','leaf'];
  for(let i=0;i<10;i++){
    const w=document.createElement('div');w.className='wf';
    w.innerHTML=ICONS[wheats[i%3]];
    w.style.cssText=`--wx:${5+Math.random()*90}%;--wd:${8+Math.random()*12}s;--wdl:${Math.random()*12}s`;
    wc.appendChild(w);
  }
  // Image crossfade
  const img2=$('hbg2');
  let show2=false;
  setInterval(()=>{
    show2=!show2;
    img2.style.opacity=show2?'1':'0';
  },10000);
  // Counter animation
  const statsObs=new IntersectionObserver(entries=>{
    if(entries[0].isIntersecting){
      document.querySelectorAll('[data-count]').forEach(el=>{
        const target=+el.dataset.count;
        const start=Date.now();
        const tick=()=>{
          const p=Math.min((Date.now()-start)/2500,1);
          const v=Math.round((1-Math.pow(1-p,3))*target);
          el.textContent=v.toLocaleString('en-PK')+(target>=98?'%':'+');
          if(p<1)requestAnimationFrame(tick);
        };
        tick();
      });
      statsObs.disconnect();
    }
  },{threshold:0.3});
  const hsEl=document.querySelector('.hero-stats-grid');
  if(hsEl)statsObs.observe(hsEl);
});

// ── NAV ACTIVE ──
runFeature("NAV ACTIVE",function(){
  const links=document.querySelectorAll('.nav-links-d a');
  const sections=[...document.querySelectorAll('section[id],div[id$="-sec"]')].filter(s=>links.length&&[...links].some(a=>a.getAttribute('href')==='#'+s.id));
  const io=new IntersectionObserver(entries=>{
    entries.forEach(e=>{
      if(e.isIntersecting){
        links.forEach(a=>a.classList.remove('active'));
        const active=[...links].find(a=>a.getAttribute('href')==='#'+e.target.id);
        if(active)active.classList.add('active');
      }
    });
  },{threshold:0.35});
  document.querySelectorAll('section[id]').forEach(s=>io.observe(s));
});

// ── THEME ──
runFeature("THEME",function(){
  const btn=$('themeBtn');if(!btn)return;
  if(lsGet('agri_theme')==='dark'){document.body.classList.add('dark-mode');btn.innerHTML='<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.sun + '</span> Light'}
  btn.addEventListener('click',()=>{const d=document.body.classList.toggle('dark-mode');btn.innerHTML=d?'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.sun + '</span> Light':'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.moon + '</span> Dark';lsSet('agri_theme',d?'dark':'light')});
});

// ── WEATHER ── (Live via server proxy — OpenWeatherMap key sirf server par)
runFeature("WEATHER",function(){
  const btn=$('getWeatherBtn'),ci=$('cityInput');
  if(!btn)return;
  btn.addEventListener('click',()=>fw());
  ci.addEventListener('keydown',e=>{if(e.key==='Enter')fw()});

  let lastCity=null,refreshTimer=null,geoCity=false;

  function getWeatherIcon(weather){
    const icons={
      Clear:ICONS.sun,Clouds:ICONS.cloud,Rain:ICONS.cloudRain,Drizzle:ICONS.cloudRain,Thunderstorm:ICONS.cloudLightning,
      Mist:ICONS.cloudFog,Haze:ICONS.cloudFog,Fog:ICONS.cloudFog,Snow:ICONS.snowflake,Smoke:ICONS.cloudFog,Dust:ICONS.cloudFog
    };
    return icons[weather]||ICONS.cloudSun;
  }

  async function fw(silent){
    const city=ci.value.trim()||lastCity;
    if(!city){showMsg('<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.warning+'</span> Please enter a city name.','#fff3cd','#856404');return}

    if(!silent){
      showMsg('<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.hourglass+'</span> Fetching live weather data…','#e3f2fd','#0d47a1');
      btn.disabled=true;btn.innerHTML='<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.hourglass+'</span> Loading…';
    }

    try{
      const [wRes,fRes]=await Promise.all([AgriAPI.weather(city),AgriAPI.forecast(city)]);
      const wData=await readApiJson(wRes,'Weather service');
      const fData=fRes.ok?await readApiJson(fRes,'Forecast service'):null;

      lastCity=wData.weather.city;
      const w=wData.weather;
      const desc=w.description.charAt(0).toUpperCase()+w.description.slice(1);
      const fetchedTime=new Date(wData.fetchedAt||Date.now()).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'});

      showMsg('<span style="display:inline-flex;align-items:center;vertical-align:middle">'+getWeatherIcon(w.main)+'</span> '+esc(desc)+' — '+esc(w.city)+', '+esc(w.country)+' <span style="opacity:0.6;font-size:0.8rem">(updated '+fetchedTime+')</span>','#e8f5e9','#1b5e20');

      const metrics=[
        {icon:'<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.thermometer+'</span>',val:`${w.temp}°C`,label:'Temperature'},
        {icon:'<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.droplet+'</span>',val:`${w.humidity}%`,label:'Humidity'},
        {icon:'<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.wind+'</span>',val:`${w.windSpeed} km/h`,label:'Wind Speed'},
        {icon:'<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.thermometer+'</span>',val:`${w.feelsLike}°C`,label:'Feels Like'},
        {icon:'<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.cloud+'</span>',val:`${w.clouds}%`,label:'Cloud Cover'},
        {icon:'<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.sprout+'</span>',val:w.advice,label:'Farm Advice',wide:true},
      ];

      $('weatherCards').innerHTML=metrics.map(m=>
        `<div class="wmetric${m.wide?' wide':''}"><div class="wmetric-icon">${m.icon}</div><div class="wmetric-val">${esc(String(m.val))}</div><div class="wmetric-label">${m.label}</div></div>`
      ).join('');

      // 5-day live forecast
      if(fData&&fData.forecast&&fData.forecast.length){
        $('forecastWrap').style.display='block';
        $('forecastCards').innerHTML=fData.forecast.map(d=>{
          const dayName=new Date(d.date+'T12:00:00').toLocaleDateString('en-PK',{weekday:'short',day:'numeric',month:'short'});
          return `<div class="wmetric"><div class="wmetric-icon"><span style="display:inline-flex;align-items:center;vertical-align:middle">${getWeatherIcon(d.main)}</span></div><div class="wmetric-val">${d.tempMin}° / ${d.tempMax}°C</div><div class="wmetric-label">${dayName}</div><div style="font-size:0.72rem;color:var(--muted);margin-top:4px">${d.main}${d.rainMm?` • ${d.rainMm}mm rain`:''} • ${d.humidity}% RH</div></div>`;
        }).join('');
      }
    }catch(e){
      console.error('Weather fetch error:',e);
      // Geolocation se bogus/unknown city aaye to silently Lahore par fallback
      if(geoCity&&city.toLowerCase()!=='lahore'){
        geoCity=false;ci.value='Lahore';return fw(true);
      }
      showMsg('<span style="display:inline-flex;align-items:center;vertical-align:middle">'+ICONS.x+'</span> '+esc(e.message)+'. Try: Lahore, Karachi, Islamabad, Multan, Faisalabad, Quetta, Peshawar…','#fff3cd','#856404');
    }finally{
      btn.disabled=false;btn.innerHTML='Get Live Weather';
    }
  }

  function showMsg(msg,bg,color){
    const el=$('weatherResult');if(!el)return;
    el.style.display='block';el.innerHTML=msg;
    el.style.background=bg;el.style.color=color;el.style.borderLeftColor=color;
  }

  // Auto-load: profile city > geolocation > default, phir har 5 min refresh
  function autoCity(){
    try{
      const prof=AgriStore.read('agri_user_profile',{});
      if(prof.pDistrict)return prof.pDistrict;
      if(prof.pTehsil)return prof.pTehsil;
    }catch(e){}
    return null;
  }
  const pre=autoCity();
  if(pre){ci.value=pre;fw();}
  else if(navigator.geolocation){
    navigator.geolocation.getCurrentPosition(
      pos=>{
        AgriAPI.reverseGeo(pos.coords.latitude,pos.coords.longitude)
          .then(r=>readApiJson(r,'Location service')).then(g=>{
            geoCity=true;ci.value=g.city||'Lahore';fw();
          }).catch(()=>{ci.value='Lahore';fw();});
      },
      ()=>{ci.value='Lahore';fw();},
      {timeout:5000}
    );
  }else{ci.value='Lahore';fw();}

  refreshTimer=setInterval(()=>{if(lastCity)fw(true)},5*60*1000);
});

// ── MANDI ── (published daily quotations, shared server cache)
runFeature("MANDI",function(){
  const CROP_CAT={
    'Wheat':'grain','Rice (Basmati)':'grain','Maize':'grain','Gram':'grain','Pea':'grain',
    'Potato':'vegetable','Onion':'vegetable','Tomato':'vegetable','Chili':'vegetable','Garlic':'vegetable',
    'Mango':'fruit','Citrus':'fruit',
    'Cotton':'cash','Sugarcane':'cash','Turmeric':'cash'
  };
  let MD=[],prevPrices={},sk=null,sa=true,mc=null,firstLoad=true,fetching=false,feedError=false;
  const ms=$('mandiSearch'),mf=$('mandiFilter'),mb=$('mandiBody'),rb=$('refreshMandi');
  if(!mb)return;

  mb.innerHTML='<tr><td colspan="6" style="text-align:center;color:#999;padding:24px">Live mandi feed load ho rahi hai…</td></tr>';

  document.querySelectorAll('#mandiTable th[data-sort]').forEach(th=>{
    th.addEventListener('click',()=>{
      if(sk===th.dataset.sort)sa=!sa;else{sk=th.dataset.sort;sa=true}
      document.querySelectorAll('#mandiTable th[data-sort]').forEach(h=>h.textContent=h.textContent.replace(/ [▲▼]$/,''));
      th.textContent+=sa?' ▲':' ▼';render();
    });
  });

  async function fetchLive(){
    if(fetching)return false;
    fetching=true;rb.disabled=true;
    try{
      const r=await AgriAPI.mandi(250);
      const data=await readApiJson(r,'Mandi feed');
      // price change detection (flash ke liye)
      const newMap={};
      data.prices.forEach(p=>{newMap[p._id]=p.priceAvg});
      prevPrices=window.__mandiPrev||{};
      window.__mandiPrev=newMap;
      MD=data.prices.map(p=>({
        _id:p._id,crop:p.crop,cropUrdu:p.cropUrdu,market:/mandi/i.test(p.market)?p.market:p.market+' Mandi',province:p.province,
        min:p.priceMin,max:p.priceMax,modal:p.priceAvg,trend:p.trend,change:p.changePercent,
        cat:p.category||CROP_CAT[p.crop]||'grain',updatedAt:p.updatedAt,date:p.date,unit:p.unit,source:p.source,sourceUrl:p.sourceUrl,priceType:p.priceType
      }));
      window.AGRI_LIVE_MANDI=data.live&&!data.stale&&data.priceType==='fqp'?MD.filter(p=>p.date===data.dataDate&&p.unit==='PKR/kg'&&p.modal!=null):[];
      document.dispatchEvent(new CustomEvent('mandi:update',{detail:{prices:window.AGRI_LIVE_MANDI,updatedAt:data.updatedAt}}));
      // Stats consume the same response, avoiding a second initial request.
      window.AGRI_MANDI_FEED=data;
      document.dispatchEvent(new CustomEvent('mandi:feed',{detail:data}));
      const el=$('mandiUpdated'),badge=$('mandiLiveBadge');
      if(el)el.textContent=(data.dataDate?'Published '+data.dataDate+' • ':'')+(data.source||'Published market reference')+(data.stale?' • Older quotation':data.priceType==='range'?' • Min/max only; FQP not published':' • Daily quotations')+(data.cached?' • Cached':'');
      if(badge)badge.textContent=data.stale?'OLDER RATES':data.priceType==='range'?'PRICE RANGE':'DAILY RATES';
      feedError=false;
      render(firstLoad);
      firstLoad=false;
      return true;
    }catch(e){
      console.error('Mandi feed error:',e);
      window.AGRI_LIVE_MANDI=[];
      window.AGRI_MANDI_FEED=null;
      document.dispatchEvent(new CustomEvent('mandi:feed',{detail:null}));
      const el=$('mandiUpdated'),badge=$('mandiLiveBadge');
      if(el)el.textContent=MD.length?'Refresh unavailable — previously displayed quotations retained':'Published feed temporarily unavailable — check the market reference below';
      if(badge)badge.textContent=MD.length?'OLDER RATES':'UNAVAILABLE';
      feedError=true;
      if(!MD.length)render();
      return false;
    }finally{fetching=false;rb.disabled=false;}
  }

  function getF(){
    const q=ms.value.trim().toLowerCase(),f=mf.value;
    let d=MD.filter(x=>(!q||x.crop.toLowerCase().includes(q)||x.market.toLowerCase().includes(q))&&(f==='all'||x.cat===f));
    if(sk){d=[...d].sort((a,b)=>{const va=a[sk],vb=b[sk];return typeof va==='number'?(sa?va-vb:vb-va):(sa?String(va).localeCompare(String(vb)):String(vb).localeCompare(String(va)))})}
    return d;
  }
  const MAX_ROWS=60;
  function render(animate){
    const d=getF();
    const shown=d.slice(0,MAX_ROWS);
    mb.innerHTML=shown.length?shown.map(x=>{
      const prev=prevPrices[x._id];
      const flash=(prev!=null&&x.modal!=null&&prev!==x.modal)?(x.modal>prev?'background:rgba(76,175,80,0.18)':'background:rgba(198,40,40,0.15)'):'';
      const arrow=x.trend==='up'?ICONS.chartUp:x.trend==='down'?ICONS.chartDown:ICONS.chartBar;
      const chg=x.change?` <small style="color:${x.change>0?'#2e7d32':x.change<0?'#c62828':'#888'}">(${x.change>0?'+':''}${x.change}%)</small>`:'';
      const min=x.min==null?'Not reported':'Rs '+x.min.toLocaleString('en-PK');
      const max=x.max==null?'Not reported':'Rs '+x.max.toLocaleString('en-PK');
      return `<tr style="${flash}transition:background 1s"><td><strong>${esc(x.crop)}</strong><br><small style="color:var(--muted)">${esc(x.cropUrdu||'')}</small></td><td>${esc(x.market)}<br><small>${esc(x.date||'')}</small></td><td style="color:#c0392b">${min}</td><td style="color:#27ae60">${max}</td><td><strong>${x.modal==null?'Not reported':'Rs '+x.modal.toLocaleString('en-PK')}</strong><br><small>${esc(x.unit||'')}</small>${chg}</td><td style="font-size:.72rem;color:#2e7d32">${x.priceType==='range'?'Published range':'Published FQP'}</td></tr>`;
    }).join(''):'<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px">'+(feedError?'Published mandi feed temporarily unavailable. Please check the linked Lahore market reference or retry later.':'No matching quotations found.')+'</td></tr>';
    if(d.length>MAX_ROWS){
      mb.innerHTML+=`<tr><td colspan="6" style="text-align:center;color:#1b5e20;padding:12px;font-size:0.82rem;background:#f0f7ee">Showing ${MAX_ROWS} of ${d.length} published rates — search ya filter se apni crop/mandi dekhein</td></tr>`;
    }
    renderChart(d.slice(0,7));
  }
  function renderChart(d){
    const cv=$('mandiChart');if(!cv||typeof Chart==='undefined')return;
    const ctx=cv.getContext('2d');
    if(mc){mc.destroy();mc=null;}
    // Compare one unit only; chart published ranges rather than invented FQP.
    d=d.filter(x=>x.unit==='PKR/kg');
    if(!d.length)return;
    const range=d.some(x=>x.modal==null);
    const dataset=(label,data,color)=>({label,data,backgroundColor:color,borderRadius:4});
    const datasets=range?[dataset('Published minimum',d.map(x=>x.min),'#81c784'),dataset('Published maximum',d.map(x=>x.max),'#388e3c')]:[dataset('Published FQP',d.map(x=>x.modal),'#1e88e5')];
    mc=new Chart(ctx,{type:'bar',data:{labels:d.map(x=>x.crop),datasets},options:{responsive:true,plugins:{legend:{position:'top'},title:{display:true,text:'Daily wholesale quotations (Rs/kg)',font:{size:12}}},scales:{y:{ticks:{callback:v=>'Rs '+v.toLocaleString('en-PK')}}}}});
  }

  ms.addEventListener('input',debounce(render,250));
  mf.addEventListener('change',()=>render());
  rb.addEventListener('click',async()=>{const ok=await fetchLive();showToast(ok?'Latest available mandi quotations loaded.':'Mandi feed unavailable. Try later.',''+(ok?'success':'error'))});

  fetchLive();
  setInterval(fetchLive,5*60*1000);

});

// ── SCHEMES ──
runFeature("SCHEMES",function(){
  var g=$('schemesGrid'),searchIn=$('scSearch'),pillsWrap=$('scPills'),countBadge=$('scCount'),noRes=$('scNoResults');
  if(!g)return;

  var svgCheck='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#81c784" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
  var svgArrow='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

  var schemeIcons={
    farm:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><path d="M12 22c4-4 8-7.5 8-12a8 8 0 1 0-16 0c0 4.5 4 8 8 12z"/><path d="M12 12V8"/><path d="M9 11l3-3 3 3"/></svg>',
    soil:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><path d="M2 22h20"/><path d="M7 22V12a5 5 0 0 1 10 0v10"/><path d="M7 12h10"/></svg>',
    water:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>',
    shield:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    credit:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>',
    digital:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    tractor:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="2"/><path d="M5 17H3v-5l2-4h8l3 4h4v5h-2"/><path d="M14 8l-3-4"/></svg>',
    export:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    subsidy:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
  };

  var sc=[];
  var activeCat='all';
  var schemeRetries=0;

  // Live schemes feed from server (view counts real-time)
  async function loadSchemes(){
    try{
      var r=await AgriAPI.schemes();
      var data=await readApiJson(r,'Schemes feed');
      sc=data.schemes.map(function(s){
        return {cat:s.category,tag:s.tag,title:s.title,desc:s.desc,badge:s.badge||'Government of Pakistan',icon:s.icon||'farm',img:s.image||'government.png',status:s.status||'active',eligible:s.eligible||'All farmers',benefit:s.benefit||'—',features:s.features||[],link:s.link||'#',views:s.viewCount||0};
      });
      schemeRetries=0;
      renderSchemes(activeCat,searchIn?searchIn.value:'');
    }catch(e){
      console.error('Schemes feed error:',e);
      g.innerHTML='<p style="color:rgba(255,255,255,0.5);grid-column:1/-1;text-align:center;padding:30px">Schemes feed load nahi ho saki. Server check karein.</p>';
      if(schemeRetries<3){schemeRetries++;setTimeout(loadSchemes,schemeRetries*5000)}
    }
  }

  function renderSchemes(filter,searchText){
    var filtered=sc;
    if(filter&&filter!=='all')filtered=filtered.filter(function(s){return s.cat===filter});
    if(searchText){var q=searchText.toLowerCase();filtered=filtered.filter(function(s){return s.title.toLowerCase().indexOf(q)!==-1||s.desc.toLowerCase().indexOf(q)!==-1||s.tag.toLowerCase().indexOf(q)!==-1||s.badge.toLowerCase().indexOf(q)!==-1})}
    countBadge.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg> '+filtered.length+' Active Scheme'+(filtered.length!==1?'s':'');
    if(!filtered.length){g.innerHTML='';noRes.style.display='block';return}
    noRes.style.display='none';
    g.innerHTML=filtered.map(function(s,idx){
      var featuresHtml=s.features.map(function(f){return '<li>'+svgCheck+' '+f+'</li>'}).join('');
      var statusClass=s.status==='active'?'active':'upcoming';
      var statusLabel=s.status==='active'?'Active':'Upcoming';
      return '<a href="'+s.link+'" target="_blank" rel="noopener" class="scheme-card-d" style="text-decoration:none;color:inherit;display:block;animation-delay:'+(idx*0.06)+'s"><div class="sc-cover" style="background:url('+s.img+') center/cover no-repeat #0a1a0c"><div class="sc-badge">'+s.badge+'</div><div class="sc-status '+statusClass+'">'+statusLabel+'</div><div class="sc-icon-wrap">'+(schemeIcons[s.icon]||schemeIcons.farm)+'</div><h3>'+s.title+'</h3><span class="sc-tag">'+s.tag+'</span></div><div class="sc-body"><p class="sc-desc"><span class="sc-desc-highlight">'+s.desc.substring(0,80)+'...</span></p><div class="sc-stats"><div class="sc-stat"><div class="sc-stat-label">Eligibility</div><div class="sc-stat-val">'+s.eligible+'</div></div><div class="sc-stat"><div class="sc-stat-label">Benefit</div><div class="sc-stat-val">'+s.benefit+'</div></div></div><ul class="sc-features">'+featuresHtml+'</ul><span class="sc-btn">'+svgArrow+' View Official Details</span></div></a>';
    }).join('');
  }

  loadSchemes();
  setInterval(loadSchemes,60*1000); // view counts live refresh

  if(pillsWrap){
    pillsWrap.querySelectorAll('.sc-pill').forEach(function(pill){
      pill.addEventListener('click',function(){
        pillsWrap.querySelectorAll('.sc-pill').forEach(function(p){p.classList.remove('active')});
        pill.classList.add('active');
        activeCat=pill.dataset.cat;
        renderSchemes(activeCat,searchIn?searchIn.value:'');
      });
    });
  }
  if(searchIn){
    searchIn.addEventListener('input',function(){
      renderSchemes(activeCat,searchIn.value);
    });
  }
});

// ── GALLERY ── (Improved with lazy loading)
runFeature("GALLERY",function(){
  const g=$('galleryGrid');if(!g)return;
  const items=[
    {img:'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=900&q=80',cap:'Wheat fields of Punjab — golden harvest season',tag:'Punjab',big:true},
    {img:'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=700&q=80',cap:'Organic vegetable farming in Sindh',tag:'Sindh'},
    {img:'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=700&q=80',cap:'Modern farm machinery improving efficiency',tag:'Technology'},
    {img:'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=700&q=80',cap:'Mango orchards — Multan, City of Saints',tag:'Multan'},
    {img:'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=700&q=80',cap:'Sunrise over rice paddy fields in Punjab',tag:'Rice'},
    {img:'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?w=700&q=80',cap:'Drip irrigation — water conservation',tag:'Balochistan'},
  ];
  
  // Create gallery with lazy loading
  g.innerHTML=items.map((x,i)=>`
    <div class="gitem${x.big?' big':''}" data-i="${i}" tabindex="0" role="button" aria-label="View: ${x.cap}">
      <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 400'%3E%3Crect fill='%23f0f7ee' width='600' height='400'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dy='.3em' fill='%235a7a5e'%3ELoading...%3C/text%3E%3C/svg%3E" 
           data-src="${x.img}" 
           alt="${esc(x.cap)}" 
           loading="lazy"
           class="lazy-img"
           onerror="this.src='https://via.placeholder.com/600x400?text=Farm+Photo'"/>
      <div class="gcaption"><div class="gcap-tag">${x.tag}</div><div>${x.cap}</div></div>
    </div>`).join('');
  
  // Lazy loading with IntersectionObserver
  const lazyObserver=new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        const img=entry.target;
        if(img.dataset.src){
          img.src=img.dataset.src;
          img.removeAttribute('data-src');
        }
        lazyObserver.unobserve(img);
      }
    });
  },{rootMargin:'50px'});
  
  g.querySelectorAll('.lazy-img').forEach(img=>lazyObserver.observe(img));

  // Lightbox
  const lb=document.createElement('div');lb.id='gallLb';
  lb.innerHTML=`<div id="glBd"></div><div id="glBox"><button id="glCl" aria-label="Close lightbox">✕</button><button id="glPv" aria-label="Previous image">‹</button><button id="glNx" aria-label="Next image">›</button><img id="glImg" src="" alt=""/><p id="glCap"></p></div>`;
  document.body.appendChild(lb);
  const lbs=document.createElement('style');
  lbs.textContent=`#gallLb{display:none;position:fixed;inset:0;z-index:8000;align-items:center;justify-content:center}#gallLb.open{display:flex}#glBd{position:absolute;inset:0;background:rgba(0,0,0,0.92)}#glBox{position:relative;z-index:1;text-align:center;max-width:min(960px,95vw);padding:20px}#glImg{max-height:78vh;border-radius:14px;box-shadow:0 24px 80px rgba(0,0,0,0.5)}#glCap{color:rgba(255,255,255,0.75);margin-top:14px;font-size:0.95rem}#glCl,#glPv,#glNx{position:absolute;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:#fff;cursor:pointer;border-radius:50%;font-size:1.4rem;width:42px;height:42px;display:flex;align-items:center;justify-content:center;transition:background .2s}#glCl:hover,#glPv:hover,#glNx:hover{background:rgba(255,255,255,0.3)}#glCl{top:-12px;right:-12px}#glPv{left:-24px;top:50%;transform:translateY(-50%)}#glNx{right:-24px;top:50%;transform:translateY(-50%)}`;
  document.head.appendChild(lbs);
  let cur=0;
  function openLb(i){cur=i;$('glImg').src=items[i].img;$('glImg').alt=items[i].cap;$('glCap').textContent=items[i].cap;lb.classList.add('open');document.body.style.overflow='hidden'}
  function closeLb(){lb.classList.remove('open');document.body.style.overflow=''}
  g.querySelectorAll('.gitem').forEach(el=>{const fn=()=>openLb(+el.dataset.i);el.addEventListener('click',fn);el.addEventListener('keydown',e=>{if(e.key==='Enter')fn()})});
  $('glCl').addEventListener('click',closeLb);$('glBd').addEventListener('click',closeLb);
  $('glPv').addEventListener('click',()=>openLb((cur-1+items.length)%items.length));
  $('glNx').addEventListener('click',()=>openLb((cur+1)%items.length));
  document.addEventListener('keydown',e=>{if(!lb.classList.contains('open'))return;if(e.key==='Escape')closeLb();if(e.key==='ArrowLeft')openLb((cur-1+items.length)%items.length);if(e.key==='ArrowRight')openLb((cur+1)%items.length)});
});

// ── CHAT ── (Improved with better responses)
runFeature("CHAT",function(){
  const ci=$('chatInput'),cs=$('chatSendBtn'),cm=$('chatMessages');
  if(!ci||!cm)return;
  
  const responses={
    // Crop-specific advice
    wheat:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.wheat + '</span> Wheat (Gandum) Guide:\n• Sowing: Oct–Dec (Rabi season)\n• Varieties: Faisalabad-2008, NARC-2009, Punjab-96\n• Seed rate: 40–50 kg per acre\n• Irrigation: 5–6 irrigations critical\n• Fertilizer: DAP at sowing + Urea top-dress\n• Harvest: April–May when grain hardens',
    
    rice:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.wheat + '</span> Basmati Rice Guide:\n• Transplant: June–July\n• Water: 5cm standing water for first 3 weeks\n• Drain: 2 weeks before harvest\n• Varieties: Basmati-385, Super Basmati\n• Yield: 25–30 maunds per acre',
    
    cotton:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.leaf + '</span> Cotton (Kapas) Guide:\n• Sowing: April–May\n• Spacing: 30" between rows\n• Major pest: Pink Bollworm\n• Use pheromone traps early\n• Pick at 60–70% boll opening\n• Yield: 8–12 maunds per acre',
    
    sugarcane:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.sprout + '</span> Sugarcane Guide:\n• Plant: Feb–March (spring crop)\n• Apply FYM before planting\n• Ratoon: 2–3 seasons from one planting\n• Irrigation: Regular watering needed\n• Harvest: Dec–March',
    
    mango:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.mango + '</span> Mango Guide:\n• Prune after harvest (Oct–Nov)\n• Apply potassium in Feb for fruit set\n• Watch for mango malformation virus\n• Multan, Muzaffargarh are major areas\n• Harvest: May–July',
    
    tomato:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.tomato + '</span> Tomato Guide:\n• Sowing: Sept–Oct or Feb–March\n• Stake plants at 40cm height\n• Watch for early blight\n• Use copper-based spray at first signs\n• Harvest: 60–70 days after transplant',
    
    onion:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.potato + '</span> Onion (Piyaz) Guide:\n• Sow: Oct–Nov for Rabi season\n• Stop irrigation 15 days before harvest\n• Store in cool, ventilated conditions\n• Varieties: Phulkara, Sariwal\n• Yield: 200–250 maunds per acre',
    
    potato:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.potato + '</span> Potato Guide:\n• Best in cool weather (Oct–Dec)\n• Use certified seed from PARI\n• Earth up twice during growth\n• Harvest when foliage yellows\n• Yield: 150–200 maunds per acre',
    
    // Input-related
    fertilizer:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.pill + '</span> Fertilizer Guide:\n• DAP (18-46-0): Apply at sowing\n• Urea (46% N): Top-dress in 2 splits\n• For potassium: SOP or MOP\n• Get soil tested at NARC/Agriculture Dept\n• Cost: Rs 3,000–5,000 per acre',
    
    pest:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.bug + '</span> Pest Control:\n• Start with biopesticides\n• Cotton: Pheromone traps for bollworm\n• Vegetables: Neem spray every 10 days\n• Severe cases: Contact Agriculture Extension\n• Prevention: Crop rotation helps',
    
    disease:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.microscope + '</span> Disease Management:\n• Fungal diseases: Spread in humid conditions\n• Bacterial: Spread in wet weather\n• Send samples to Ayub ARI Faisalabad\n• Or NARC Islamabad for diagnosis\n• Early detection saves crops',
    
    // Services
    weather:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.cloudSun + '</span> Weather Check:\n• Use the Weather section above\n• Enter your city name\n• Get real-time forecast\n• Farm-specific advice included\n• Updated every 3 hours',
    
    scheme:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.clipboard + '</span> Government Schemes:\n• Kissan Package: Direct support\n• Kissan Credit Card (ZTBL)\n• Fasal Bima: Crop insurance\n• PM Agriculture Emergency Programme\n• See Schemes section above',
    
    loan:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.bank + '</span> Loan Information:\n• ZTBL: Main agricultural bank\n• Kissan Credit Cards available\n• Subsidized interest rates\n• Visit: ztbl.com.pk\n• Call: 051-9252170',
    
    // Water & soil
    water:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.droplet + '</span> Water Management:\n• Drip irrigation: Cuts usage by 50%\n• Get subsidy from Agriculture Dept\n• PCRWR can assist\n• Rainwater harvesting helps\n• Mulching reduces evaporation',
    
    soil:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.sprout + '</span> Soil Health:\n• Get tested at NARC or ARI\n• Proper NPK balance increases yield 30%\n• Use organic matter\n• Test annually for best results\n• Free/subsidized testing available',
    
    organic:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.leaf + '</span> Organic Farming:\n• Growing demand for export\n• Apply FYM, compost, green manure\n• NAPHIS certification for organic\n• Reduce input costs\n• Premium prices in market',
    
    seed:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.sprout + '</span> Seed Selection:\n• Buy certified seeds only\n• From FSCD or provincial seed corps\n• Guaranteed germination\n• Disease resistance\n• Better yields than local varieties',
    
    // General
    help:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.thumbsUp + '</span> I can help with:\n\n<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.wheat + '</span> Crops: wheat, rice, cotton, sugarcane, mango, tomato, onion, potato\n<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.pill + '</span> Inputs: fertilizer, pest, disease, seed\n<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.droplet + '</span> Resources: water, soil, organic\n<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.bank + '</span> Services: weather, scheme, loan, mandi\n\nJust type your question!',
    
    mandi:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.chartBar + '</span> Mandi Rates:\n• Check Mandi section above\n• Search by crop or market\n• Sort by price columns\n• Chart comparison available\n• Updated daily with PKR prices',
    
    price:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.moneyBag + '</span> Price Information:\n• Check Mandi Rates section\n• Prices use the unit shown in the table\n• Compare min/max/modal prices\n• See trend indicators\n• Make informed selling decisions',
    
    sell:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.moneyBag + '</span> Selling Tips:\n• Check mandi rates before selling\n• Sell when prices are highest\n• Store properly if possible\n• Avoid middlemen when possible\n• Use AgriPortal for price alerts',
    
    harvest:'<span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">' + ICONS.wheat + '</span> Harvest Guide:\n• Timing is crucial\n• Check weather before harvesting\n• Store in dry conditions\n• Sort and grade before selling\n• Get best prices in mandi',
  };

  // Default responses for unmatched queries
  const defaultResponses=[
    "<span style=\"display:inline-flex;align-items:center;vertical-align:middle\">" + ICONS.helpCircle + "</span> I'm not sure about that. Try asking about specific crops, fertilizer, pest control, or government schemes.",
    "<span style=\"display:inline-flex;align-items:center;vertical-align:middle\">" + ICONS.lightbulb + "</span> Try asking about: wheat, rice, cotton, fertilizer, weather, schemes, or loan. Type 'help' for full list.",
    "<span style=\"display:inline-flex;align-items:center;vertical-align:middle\">" + ICONS.wheat + "</span> I can help with farming queries! Ask about crops, soil, water, or government schemes.",
    "<span style=\"display:inline-flex;align-items:center;vertical-align:middle\">" + ICONS.clipboard + "</span> For detailed information, check the Weather, Mandi, or Schemes sections above."
  ];

  function getLocalReply(msg){
    const lower=msg.toLowerCase();

    // Check for exact matches first
    for(const[key,reply]of Object.entries(responses)){
      if(lower.includes(key))return reply;
    }

    // Check for common misspellings or variations (Urdu → English key)
    const variations={
      'gandum':'wheat','chawal':'rice','kapas':'cotton','ganna':'sugarcane',
      'aam':'mango','tamatar':'tomato','piyaz':'onion','aloo':'potato',
      'khad':'fertilizer','keet':'pest','bimari':'disease',
      'mausam':'weather','sarkari':'scheme','qarz':'loan',
      'pani':'water','zameen':'soil','organk':'organic'
    };

    for(const[key,target]of Object.entries(variations)){
      if(lower.includes(key)&&responses[target])return responses[target];
    }

    // Return random default response
    return defaultResponses[Math.floor(Math.random()*defaultResponses.length)];
  }

  function appendMsg(text,isUser=false){
    const wrap=document.createElement('div');
    wrap.style.cssText=`display:flex;flex-direction:column;align-items:${isUser?'flex-end':'flex-start'}`;
    const b=document.createElement('div');b.className='chat-bubble'+(isUser?' user':'');
    // Support line breaks in bot responses
    if(!isUser){
      b.innerHTML=text.replace(/\n/g,'<br>');
    }else{
      b.textContent=text;
    }
    const ts=document.createElement('span');ts.className='chat-ts';ts.textContent=timeNow();
    wrap.appendChild(b);wrap.appendChild(ts);cm.appendChild(wrap);cm.scrollTop=cm.scrollHeight;
  }

  function showTyping(){
    const typing=document.createElement('div');typing.id='tind';
    typing.style.cssText='display:flex;flex-direction:column;align-items:flex-start';
    const tb=document.createElement('div');tb.className='chat-bubble';
    tb.style.cssText='font-size:1.2rem;letter-spacing:4px;opacity:.6';
    tb.textContent='•••';
    typing.appendChild(tb);cm.appendChild(typing);cm.scrollTop=cm.scrollHeight;
  }

  // ── REAL AI CHAT via server (Gemini); never fabricate an offline answer ──
  const chatHistory=[];

  async function send(){
    const msg=ci.value.trim();if(!msg)return;
    appendMsg(msg,true);ci.value='';cs.disabled=true;
    showTyping();

    let replied=false;
    try{
      const r=await AgriAPI.chat({message:msg,history:chatHistory.slice(-10)});
      const data=await readApiJson(r,'AI chat');
      if(r.ok&&data.reply&&!data.offline){
        $('tind')?.remove();
        appendMsg(esc(data.reply));
        chatHistory.push({role:'user',content:msg},{role:'assistant',content:data.reply});
        replied=true;
      }
    }catch(e){
      console.warn('AI chat unavailable:',e.message);
    }

    if(!replied){
      $('tind')?.remove();
      appendMsg('AI service abhi verified response nahi de sakti. Koi jawab generate nahi kiya gaya.');
    }
    cs.disabled=false;
    ci.focus();
  }

  cs.addEventListener('click',send);
  ci.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});
});

// ── REVIEWS ── (Live community feed — server API, localStorage fallback)
runFeature("REVIEWS",function(){
  const ni=$('reviewName'),ti=$('reviewText'),sb=$('submitReviewBtn'),rl=$('reviewsList'),sr=$('starRating');
  if(!sb||!rl)return;
  let sel=0,reviews=[];
  const stars=sr?sr.querySelectorAll('span'):[];

  // Logged-in user ka naam auto-fill
  try{
    const prof=AgriStore.read('agri_user_profile',{});
    const autoName=prof.pName||AgriStore.get('agri_user_name');
    if(autoName&&ni)ni.value=autoName;
  }catch(e){}

  function timeAgo(dateStr){
    const d=new Date(dateStr);const s=Math.floor((Date.now()-d.getTime())/1000);
    if(isNaN(s))return'';
    if(s<60)return'abhi';if(s<3600)return Math.floor(s/60)+' min pehle';
    if(s<86400)return Math.floor(s/3600)+' ghante pehle';return Math.floor(s/86400)+' din pehle';
  }

  let reviewRetries=0;
  async function loadReviews(){
    try{
      const r=await AgriAPI.reviews();
      const data=await readApiJson(r,'Reviews feed');
      reviews=data.reviews.map(rv=>({id:rv._id,name:rv.userName,rating:rv.rating,text:rv.comment,date:new Date(rv.createdAt).toLocaleDateString('en-PK'),ago:timeAgo(rv.createdAt),verified:rv.verified}));
      reviewRetries=0;
      renderReviews();
    }catch(e){
      reviews=lsGet('agri_reviews_pk',[]);
      renderReviews();
      if(reviewRetries<3){reviewRetries++;setTimeout(loadReviews,reviewRetries*5000)}
    }
  }
  
  function updateStars(v=sel){stars.forEach(s=>s.classList.toggle('active',+s.dataset.val<=v))}
  
  stars.forEach(s=>{
    s.addEventListener('click',()=>{sel=+s.dataset.val;updateStars()});
    s.addEventListener('mouseenter',()=>updateStars(+s.dataset.val));
    s.addEventListener('mouseleave',()=>updateStars());
    // Keyboard accessibility
    s.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        sel=+s.dataset.val;
        updateStars();
      }
    });
  });

  // Input validation with visual feedback
  function validateField(input,isValid){
    input.style.borderColor=isValid?'#66bb6a':'#c62828';
    input.style.boxShadow=isValid?'0 0 0 3px rgba(102,187,106,0.2)':'0 0 0 3px rgba(198,40,40,0.1)';
  }

  ni?.addEventListener('input',()=>validateField(ni,ni.value.trim().length>0));
  ti?.addEventListener('input',()=>validateField(ti,ti.value.trim().length>=10));

  sb.addEventListener('click',()=>{
    const name=ni.value.trim(),text=ti.value.trim();
    
    // Validation
    let isValid=true;
    if(!name){
      showToast('Please enter your name.','error');
      validateField(ni,false);
      isValid=false;
    }else{
      validateField(ni,true);
    }
    
    if(!sel){
      showToast('Please select a star rating.','error');
      isValid=false;
    }
    
    if(!text||text.length<10){
      showToast('Review must be at least 10 characters.','error');
      validateField(ti,false);
      isValid=false;
    }else{
      validateField(ti,true);
    }
    
    if(!isValid)return;

    sb.disabled=true;
    // Server par post karein (community feed) — fail hone par local fallback
    (async()=>{
      let posted=false;
      try{
        const r=await AgriAPI.submitReview({rating:sel,comment:text,name});
        if(r.ok)posted=true;
      }catch(e){console.warn('Reviews API unavailable:',e.message)}

      if(posted){
        await loadReviews();
      }else{
        // Offline fallback — sirf is device par
        reviews.unshift({id:Date.now(),name,rating:sel,text,date:new Date().toLocaleDateString('en-PK'),ago:'abhi',timestamp:Date.now()});
        try{lsSet('agri_reviews_pk',reviews)}catch(e){}
        renderReviews();
      }

      // Reset form
      ni.value='';ti.value='';sel=0;updateStars();
      validateField(ni,true);
      validateField(ti,true);
      sb.disabled=false;

      showToast(posted?'Review live post ho gaya! Shukriya':'Review locally saved (server offline)','success');
    })();
  });

  function renderReviews(){
    if(!reviews.length){
      rl.innerHTML='<p style="color:var(--muted);padding:10px;text-align:center">No reviews yet. Be the first to share your experience!</p>';
      return;
    }

    rl.innerHTML=reviews.map(r=>`
      <div class="review-card-d">
        <div class="rc-head">
          <span class="rc-name">${esc(r.name)}${r.verified?' <span style="color:#2e7d32;font-size:0.72rem">✓ Verified</span>':''}</span>
          <span class="rc-date">${r.ago||r.date||''}</span>
        </div>
        <div class="rc-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div>
        <p class="rc-text">"${esc(r.text)}"</p>
      </div>
    `).join('');
  }

  loadReviews();
  setInterval(loadReviews,45*1000); // community feed live refresh
});

// ── SCROLL REVEAL ──
runFeature("SCROLL REVEAL",function(){
  // threshold 0: lambe (14k px) elements ke liye bhi 1px dikhte hi reveal ho jaye
  const io=new IntersectionObserver(entries=>{
    entries.forEach((e,i)=>{
      if(e.isIntersecting){
        e.target.style.transitionDelay=(i*0.08)+'s';
        e.target.classList.add('vis');
        io.unobserve(e.target);
      }
    });
  },{threshold:0,rootMargin:'0px 0px 60px 0px'});
  document.querySelectorAll('.reveal-d').forEach(el=>io.observe(el));
  // Safety net: 3s baad jo sections reveal na hue hon (anchor jump etc.) unhe reveal kar do
  setTimeout(()=>document.querySelectorAll('.reveal-d:not(.vis)').forEach(el=>{
    const r=el.getBoundingClientRect();
    if(r.top<window.innerHeight)el.classList.add('vis');
  }),3000);
});

// ── BACK TO TOP ──
window.addEventListener('scroll',()=>$('btt')?.classList.toggle('vis',scrollY>400),{passive:true});
$('btt')?.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));

// ══════════════════════════════════════
// NEW FEATURES
// ══════════════════════════════════════

// ── FERTILIZER CALCULATOR ──
runFeature("FERTILIZER CALCULATOR",function(){
  const cropSel=$('fertCrop'),acresIn=$('fertAcres'),calcBtn=$('calcFertBtn'),resultEl=$('fertResult'),cardsEl=$('fertCards');
  if(!calcBtn)return;

  const fertData={
    wheat:{dap:100,urea:130,sop:40,mop:30,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Wheat needs balanced NPK. Apply DAP at sowing, Urea in 2 splits.'},
    rice:{dap:80,urea:150,sop:50,mop:40,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Rice needs high nitrogen. Apply in 3 splits during growth stages.'},
    cotton:{dap:120,urea:170,sop:60,mop:50,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Cotton needs heavy nutrition. Split Urea into 3 applications.'},
    sugarcane:{dap:90,urea:200,sop:70,mop:60,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Sugarcane is a long-duration crop. Apply FYM + chemical fertilizers.'},
    maize:{dap:110,urea:160,sop:50,mop:40,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Maize responds well to nitrogen. Apply at sowing and 30 days later.'},
    potato:{dap:130,urea:120,sop:80,mop:60,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Potato needs high potassium. Use SOP for better tuber quality.'},
    tomato:{dap:100,urea:140,sop:60,mop:50,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Tomato needs balanced nutrition. Apply calcium for fruit quality.'},
    onion:{dap:90,urea:110,sop:50,mop:40,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Onion needs moderate nitrogen. Too much delays bulb formation.'},
    mango:{dap:60,urea:80,sop:100,mop:80,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Mango needs potassium for fruit set. Apply in Feb before flowering.'},
    citrus:{dap:70,urea:100,sop:90,mop:70,costDap:5500,costUrea:3200,costSop:2800,costMop:2200,desc:'Citrus needs balanced nutrition. Apply split doses every 2 months.'}
  };

  calcBtn.addEventListener('click',()=>{
    const crop=cropSel.value;
    const acres=parseFloat(acresIn.value);
    if(!crop){showToast('Please select a crop.','error');return}
    if(!acres||acres<=0){showToast('Please enter valid acres.','error');return}

    const d=fertData[crop];
    const totalDap=Math.round(d.dap*acres);
    const totalUrea=Math.round(d.urea*acres);
    const totalSop=Math.round(d.sop*acres);
    const totalMop=Math.round(d.mop*acres);
    const totalCost=Math.round((d.costDap*d.dap+d.costUrea*d.urea+d.costSop*d.sop+d.costMop*d.mop)*acres/100);

    resultEl.style.display='block';
    resultEl.style.background='#e8f5e9';
    resultEl.style.borderLeft='4px solid var(--g)';
    resultEl.style.padding='16px';
    resultEl.style.borderRadius='12px';
    resultEl.innerHTML=`<strong style="color:var(--g)">Fertilizer Plan for ${cropSel.options[cropSel.selectedIndex].text} (${acres} acres)</strong><p style="color:var(--muted);margin-top:6px;font-size:0.85rem">${d.desc}</p>`;

    cardsEl.innerHTML=[
      {icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>',val:`${totalDap} kg`,label:'DAP (18-46-0)',cost:`Rs ${(d.costDap*d.dap*acres/100).toLocaleString('en-PK')}`},
      {icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e6a817" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>',val:`${totalUrea} kg`,label:'Urea (46% N)',cost:`Rs ${(d.costUrea*d.urea*acres/100).toLocaleString('en-PK')}`},
      {icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>',val:`${totalSop} kg`,label:'SOP (0-50-50)',cost:`Rs ${(d.costSop*d.sop*acres/100).toLocaleString('en-PK')}`},
      {icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#555" stroke-width="2"><circle cx="12" cy="12" r="10" fill="#ddd"/></svg>',val:`${totalMop} kg`,label:'MOP (0-0-60)',cost:`Rs ${(d.costMop*d.mop*acres/100).toLocaleString('en-PK')}`},
      {icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a6b2a" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',val:`Rs ${totalCost.toLocaleString('en-PK')}`,label:'Estimated Total Cost',cost:''},
    ].map(m=>`<div class="fert-item"><div class="fert-item-icon">${m.icon}</div><div class="fert-item-val">${m.val}</div><div class="fert-item-label">${m.label}</div>${m.cost?`<div class="fert-item-cost">${m.cost}</div>`:''}</div>`).join('');

    showToast('Fertilizer plan calculated!','success');
  });
});

// ── CROP CALENDAR ──
runFeature("CROP CALENDAR",function(){
  const calBody=$('calBody'),seasonSel=$('calSeason'),refreshBtn=$('refreshCal');
  if(!calBody)return;

  const calendar=[
    {crop:'Wheat',season:'rabi',sowing:'Oct–Dec',transplant:'Direct Sowing',irrigation:'5–6 times',harvest:'Apr–May',tips:'Use certified seed. Apply DAP at sowing.'},
    {crop:'Rice',season:'kharif',sowing:'May–Jun',transplant:'Jun–Jul',irrigation:'Standing water',harvest:'Oct–Nov',tips:'Transplant at 21 days. Drain 2 weeks before harvest.'},
    {crop:'Cotton',season:'kharif',sowing:'Apr–May',transplant:'Direct Sowing',irrigation:'4–5 times',harvest:'Sep–Dec',tips:'Sow after last frost. Monitor for bollworm.'},
    {crop:'Sugarcane',season:'kharif',sowing:'Feb–Mar',transplant:'Setts',irrigation:'Regular',harvest:'Dec–Mar',tips:'Plant setts 3 feet apart. Apply FYM before planting.'},
    {crop:'Maize',season:'kharif',sowing:'Apr–May',transplant:'Direct Sowing',irrigation:'3–4 times',harvest:'Jul–Aug',tips:'Sow at 60cm row spacing. Apply nitrogen in splits.'},
    {crop:'Potato',season:'rabi',sowing:'Oct–Dec',transplant:'Seed tubers',irrigation:'4–5 times',harvest:'Feb–Apr',tips:'Earth up twice. Harvest when foliage yellows.'},
    {crop:'Tomato',season:'zaid',sowing:'Feb–Mar',transplant:'Transplanting',irrigation:'Regular',harvest:'May–Jul',tips:'Stake plants. Watch for early blight.'},
    {crop:'Onion',season:'rabi',sowing:'Oct–Nov',transplant:'Transplanting',irrigation:'4–5 times',harvest:'Mar–May',tips:'Stop irrigation 15 days before harvest.'},
    {crop:'Mango',season:'kharif',sowing:'—',transplant:'—',irrigation:'—',harvest:'May–Jul',tips:'Prune Oct–Nov. Apply potassium in Feb.'},
    {crop:'Citrus',season:'kharif',sowing:'—',transplant:'—',irrigation:'—',harvest:'Nov–Mar',tips:'Apply split doses of fertilizer. Prune after harvest.'},
  ];

  function render(filter='all'){
    const data=filter==='all'?calendar:calendar.filter(c=>c.season===filter);
    calBody.innerHTML=data.map(c=>{
      const badge=c.season==='rabi'?'cal-rabi':c.season==='kharif'?'cal-kharif':'cal-zaid';
      return `<tr><td><strong>${c.crop}</strong></td><td><span class="cal-season-badge ${badge}">${c.season.charAt(0).toUpperCase()+c.season.slice(1)}</span></td><td>${c.sowing}</td><td>${c.transplant}</td><td>${c.irrigation}</td><td>${c.harvest}</td><td style="font-size:0.82rem;color:var(--muted)">${c.tips}</td></tr>`;
    }).join('');
  }

  seasonSel.addEventListener('change',()=>render(seasonSel.value));
  refreshBtn?.addEventListener('click',()=>{seasonSel.value='all';render();showToast('Calendar refreshed!','success')});
  render();
});

// ── EXPENSE TRACKER ──
runFeature("EXPENSE TRACKER",function(){
  const descIn=$('expDesc'),catSel=$('expCat'),amtIn=$('expAmount'),addBtn=$('addExpBtn'),body=$('expBody'),summaryEl=$('expSummary'),exportBtn=$('exportExpBtn'),clearBtn=$('clearExpBtn');
  if(!addBtn)return;

  let expenses=lsGet('agri_expenses',[]);
  const catColors={seeds:'#4caf50',fertilizer:'#2196f3',pesticide:'#ff9800',irrigation:'#00bcd4',labor:'#9c27b0',machinery:'#607d8b',other:'#795548'};
  const catIcons={seeds:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22c4-4 8-7.5 8-12a8 8 0 1 0-16 0c0 4.5 4 8 8 12z"/><path d="M12 12V8"/><path d="M9 11l3-3 3 3"/></svg>',fertilizer:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16.5h10"/></svg>',pesticide:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2l1.88 1.88"/><path d="M14.12 3.88L16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/></svg>',irrigation:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>',labor:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',machinery:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/><path d="M5 17H3v-5l4-7h6l4 7v5h-2"/><path d="M10 10h4"/></svg>',other:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'};

  function render(){
    // Summary
    const total=expenses.reduce((s,e)=>s+e.amount,0);
    const cats={};
    expenses.forEach(e=>{cats[e.category]=(cats[e.category]||0)+e.amount});

    summaryEl.innerHTML=`
      <div class="wmetric" style="grid-column:1/-1;background:linear-gradient(135deg,#e8f5e9,#f0f7ee)"><div class="wmetric-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a6b2a" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></div><div class="wmetric-val">Rs ${total.toLocaleString('en-PK')}</div><div class="wmetric-label">Total Expenses</div></div>
      ${Object.entries(cats).map(([cat,amt])=>`<div class="wmetric"><div class="wmetric-icon">${catIcons[cat]||''}</div><div class="wmetric-val">Rs ${amt.toLocaleString('en-PK')}</div><div class="wmetric-label">${cat.charAt(0).toUpperCase()+cat.slice(1)}</div></div>`).join('')}
    `;

    // Table
    if(!expenses.length){body.innerHTML='<tr><td colspan="5" style="text-align:center;color:#999;padding:24px">No expenses yet. Start tracking!</td></tr>';return}
    body.innerHTML=expenses.map((e,i)=>`<tr><td>${e.date}</td><td>${esc(e.desc)}</td><td><span class="exp-cat-badge" style="background:${catColors[e.category]||'#795548'}22;color:${catColors[e.category]||'#795548'}">${e.category}</span></td><td><strong>Rs ${e.amount.toLocaleString('en-PK')}</strong></td><td><button class="exp-delete" data-i="${i}" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></td></tr>`).join('');

    body.querySelectorAll('.exp-delete').forEach(btn=>{
      btn.addEventListener('click',()=>{
        expenses.splice(+btn.dataset.i,1);
        lsSet('agri_expenses',expenses);render();showToast('Expense removed.','info');
      });
    });
  }

  addBtn.addEventListener('click',()=>{
    const desc=descIn.value.trim(),cat=catSel.value,amt=parseFloat(amtIn.value);
    if(!desc){showToast('Enter description.','error');return}
    if(!amt||amt<=0){showToast('Enter valid amount.','error');return}
    expenses.unshift({id:Date.now(),desc,category:cat,amount:amt,date:new Date().toLocaleDateString('en-PK')});
    lsSet('agri_expenses',expenses);
    descIn.value='';amtIn.value='';
    render();showToast('Expense added!','success');
  });

  exportBtn?.addEventListener('click',()=>{
    if(!expenses.length){showToast('No expenses to export.','error');return}
    let csv='Date,Description,Category,Amount (Rs)\n';
    expenses.forEach(e=>{csv+=`"${e.date}","${e.desc}","${e.category}",${e.amount}\n`});
    const blob=new Blob([csv],{type:'text/csv'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='agriportal_expenses.csv';a.click();
    URL.revokeObjectURL(url);showToast('CSV exported!','success');
  });

  clearBtn?.addEventListener('click',()=>{
    if(!confirm('Delete all expenses?'))return;
    expenses=[];lsSet('agri_expenses',expenses);render();showToast('All expenses cleared.','info');
  });

  render();
});

// ── NEWS SECTION ── (LIVE — Google News RSS via server, har 10 min refresh)
runFeature("NEWS SECTION",function(){
  const grid=$('newsGrid');if(!grid)return;
  let newsRetries=0;

  const newsImgs=[
    'https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1437252611977-07f74518abd7?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1468421870903-4df1664ac249?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=250&fit=crop',
    'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=600&h=250&fit=crop'
  ];

  function timeAgo(dateStr){
    const s=Math.floor((Date.now()-new Date(dateStr).getTime())/1000);
    if(isNaN(s)||s<0)return'';
    if(s<3600)return Math.max(1,Math.floor(s/60))+' min ago';
    if(s<86400)return Math.floor(s/3600)+' hours ago';
    return Math.floor(s/86400)+' days ago';
  }

  async function loadNews(){
    try{
      const r=await AgriAPI.news();
      const data=await readApiJson(r,'News feed');
      newsRetries=0;
      grid.innerHTML=data.news.map((n,i)=>{
        const tag=n.source||'News';
        return `<a href="${n.url}" target="_blank" rel="noopener" class="news-card-d"><div style="height:140px;background:url(${newsImgs[i%newsImgs.length]}) center/cover no-repeat #1a6b2a;border-radius:14px 14px 0 0;position:relative"><span class="news-tag" style="position:absolute;top:10px;left:10px;background:#1b5e2015;color:#1b5e20;border:1px solid #1b5e2030">${esc(String(tag).substring(0,28))}</span>${data.live?'<span style="position:absolute;top:10px;right:10px;background:rgba(198,40,40,0.9);color:#fff;font-size:0.62rem;font-weight:700;padding:3px 10px;border-radius:20px;letter-spacing:0.06em">LIVE</span>':''}</div><div style="padding:16px"><h3 class="news-title-d">${esc(n.title)}</h3><div class="news-date"><span style="display:inline-flex;align-items:center;gap:4px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ${timeAgo(n.publishedAt)}</span></div></div></a>`;
      }).join('');
    }catch(e){
      console.error('News load error:',e);
      grid.innerHTML='<p style="color:var(--muted);grid-column:1/-1;text-align:center;padding:24px">News feed abhi available nahi. Internet connection check karein.</p>';
      if(newsRetries<3){newsRetries++;setTimeout(loadNews,newsRetries*5000)}
    }
  }

  loadNews();
  setInterval(loadNews,10*60*1000);
});

// ── VIDEO TUTORIALS ──
runFeature("VIDEO TUTORIALS",function(){
  const grid=$('videoGrid');if(!grid)return;
  const videos=[
    {id:'TmFQvs_uoCk',title:'Wheat Production in Pakistan 2024',desc:'Complete guide to wheat farming in Pakistan — varieties, sowing, fertilizer schedule, and yield management.',channel:'Agri Research'},
    {id:'CN_Ct7r2kkE',title:'How Drip Irrigation Saves Water in Pakistan',desc:'Why drip irrigation saves 40-60% water and how it helps Pakistani farmers reduce costs and increase yield.',channel:'Agri Tech Pakistan'},
    {id:'eZyGfhrzQtU',title:'Fertilizer Application Time in Wheat Crop',desc:'Right timing for nitrogen, phosphorus and potash application in wheat — save money and get better results.',channel:'Farming Guide'},
    {id:'eDLcgYrFDQc',title:'Simple Drip Irrigation Setup Guide',desc:'How to build a simple and quick drip irrigation system for your farm or garden at low cost.',channel:'DIY Agriculture'},
    {id:'Jnv0AuDGErg',title:'Wheat Harvesting in Rural Punjab',desc:'Traditional wheat harvesting methods in rural Punjab — tractors, threshers, and village farming life.',channel:'Pakistan Village Life'},
    {id:'S28ZGrokqdU',title:'Drip Irrigation in Wheat Farming',desc:'How drip irrigation works in wheat fields, benefits over traditional methods, and practical setup tips.',channel:'Smart Farming PK'},
  ];
  grid.innerHTML=videos.map(v=>`<a href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener" class="video-card" style="text-decoration:none;color:inherit"><div class="video-thumb" style="background:url(https://img.youtube.com/vi/${v.id}/mqdefault.jpg) center/cover no-repeat #1a6b2a"><div style="position:absolute;inset:0;background:rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center"><svg width="48" height="48" viewBox="0 0 24 24" fill="white" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg></div></div><div class="video-info"><h3 class="video-title">${v.title}</h3><p class="video-desc">${v.desc}</p><div class="video-meta"><span style="color:var(--g);font-weight:600">${v.channel}</span><span style="display:inline-flex;align-items:center;gap:4px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg> YouTube</span></div></div></a>`).join('');
});

// ── CONTACT FORM ── (Real server POST)
runFeature("CONTACT FORM",function(){
  const sendBtn=$('sendContactBtn'),resultEl=$('contactResult');
  if(!sendBtn)return;
  sendBtn.addEventListener('click',async()=>{
    const name=$('contactName').value.trim(),email=$('contactEmail').value.trim(),msg=$('contactMsg').value.trim();
    const subject=$('contactSubject')?$('contactSubject').value:'general';
    if(!name){showToast('Please enter your name.','error');return}
    if(!email||!email.includes('@')){showToast('Please enter valid email.','error');return}
    if(!msg||msg.length<10){showToast('Message must be at least 10 characters.','error');return}
    sendBtn.disabled=true;sendBtn.textContent='Sending…';
    try{
      const r=await AgriAPI.contact({name,email,subject,message:msg,category:subject});
      const data=await readApiJson(r,'Contact service');
      resultEl.style.display='block';resultEl.style.background='#e8f5e9';resultEl.style.color='#1b5e20';resultEl.style.borderLeft='3px solid #2e7d32';
      resultEl.innerHTML='✅ Message server ko mil gaya! We will get back to you within 24 hours.';
      $('contactName').value='';$('contactEmail').value='';$('contactMsg').value='';
      showToast('Message sent! Shukriya','success');
    }catch(e){
      resultEl.style.display='block';resultEl.style.background='#ffebee';resultEl.style.color='#c62828';resultEl.style.borderLeft='3px solid #c62828';
      resultEl.innerHTML='❌ Message send nahi ho saka — '+esc(e.message)+'. Dobara try karein.';
      showToast('Message send failed.','error');
    }finally{
      sendBtn.disabled=false;sendBtn.textContent='Send Message';
    }
  });
});

// ── MANDI ALERTS ── (REAL monitoring — live mandi feed par check hota hai)
runFeature("MANDI ALERTS",function(){
  const cropSel=$('alertCrop'),typeSel=$('alertType'),priceIn=$('alertPrice'),addBtn=$('addAlertBtn'),body=$('alertBody');
  if(!addBtn)return;
  let alerts=lsGet('agri_price_alerts',[]);

  const upArrow='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2e7d32" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>';
  const downArrow='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c62828" stroke-width="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>';
  const hourglassSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f57f17" stroke-width="2"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>';
  const bellSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2e7d32" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
  const trashSvg='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c62828" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

  // Browser notification permission (optional)
  if('Notification' in window&&Notification.permission==='default'){
    Promise.resolve(Notification.requestPermission()).catch(function(){});
  }

  function currentAvgFor(cropName){
    // Live mandi data se is crop ka best (max) current average
    const prices=(window.AGRI_LIVE_MANDI||[]).filter(function(p){return p.modal!=null&&p.unit==='PKR/kg'&&(p.crop.toLowerCase().indexOf(cropName.toLowerCase())===0||p.crop.toLowerCase().indexOf(cropName.toLowerCase())!==-1)});
    if(!prices.length)return null;
    const avg=Math.round(prices.reduce(function(s,p){return s+p.modal},0)/prices.length);
    return avg;
  }

  function evaluateAlerts(prices){
    if(!prices||!prices.length)return;
    let changed=false;
    alerts.forEach(function(a){
      if(a.triggered)return;
      const cur=currentAvgFor(a.crop);
      if(cur===null)return;
      a.lastPrice=cur;
      const hit=a.type==='above'?cur>=a.target:cur<=a.target;
      if(hit){
        a.triggered=true;a.triggeredAt=new Date().toLocaleString('en-PK');changed=true;
        showToast('🔔 PRICE ALERT: '+a.crop+' '+(a.type==='above'?'upar':'neeche')+' Rs '+a.target.toLocaleString('en-PK')+' — abhi Rs '+cur.toLocaleString('en-PK'),'success');
        if('Notification' in window&&Notification.permission==='granted'){
          try{new Notification('AgriPortal Price Alert',{body:a.crop+' ab Rs '+cur.toLocaleString('en-PK')+' hai (target: Rs '+a.target.toLocaleString('en-PK')+')'})}catch(e){}
        }
      }
    });
    if(changed){lsSet('agri_price_alerts',alerts)}
    render();
  }

  // Live mandi feed ke har update par alerts evaluate karein
  document.addEventListener('mandi:update',function(e){evaluateAlerts(e.detail&&e.detail.prices)});

  function render(){
    if(!alerts.length){body.innerHTML='<tr><td colspan="5" style="text-align:center;color:#999;padding:24px">No alerts set. Create one above to monitor daily FQP.</td></tr>';return}
    body.innerHTML=alerts.map(function(a,i){
      var arrow=a.type==='above'?upArrow:downArrow;
      var label=a.type==='above'?'Goes Above':'Goes Below';
      var status=a.triggered
        ?'<span style="color:#2e7d32;font-weight:700"><span style="display:inline-flex;align-items:center;vertical-align:middle">'+bellSvg+'</span> TRIGGERED</span><br><small style="color:#999">'+esc(a.triggeredAt||'')+'</small>'
        :'<span style="color:#f57f17;font-weight:600"><span style="display:inline-flex;align-items:center;vertical-align:middle">'+hourglassSvg+'</span> Waiting for daily FQP</span><br><small style="color:#999">'+(a.lastPrice?('Abhi: Rs '+a.lastPrice.toLocaleString('en-PK')):'Feed ka intezaar…')+'</small>';
      return '<tr><td><strong>'+esc(a.crop)+'</strong></td><td><span style="display:inline-flex;align-items:center;vertical-align:middle;gap:4px">'+arrow+' '+label+'</span></td><td><strong>Rs '+a.target.toLocaleString('en-PK')+'</strong></td><td>'+status+'</td><td><button class="exp-delete" data-i="'+i+'"><span style="display:inline-flex;align-items:center;vertical-align:middle">'+trashSvg+'</span></button></td></tr>';
    }).join('');
    body.querySelectorAll('.exp-delete').forEach(function(btn){
      btn.addEventListener('click',function(){alerts.splice(+btn.dataset.i,1);lsSet('agri_price_alerts',alerts);render();showToast('Alert removed.','info')});
    });
  }

  addBtn.addEventListener('click',function(){
    var crop=cropSel.value,type=typeSel.value,price=parseFloat(priceIn.value);
    if(!price||price<=0){showToast('Enter valid price.','error');return}
    alerts.push({id:Date.now(),crop:crop,type:type,target:price,created:new Date().toLocaleDateString('en-PK'),triggered:false,lastPrice:null});
    lsSet('agri_price_alerts',alerts);priceIn.value='';
    render();showToast('Price alert saved. It will check available daily FQP while this page is open.','success');
    // Foran ek baar check karein agar feed pehle se loaded hai
    if(window.AGRI_LIVE_MANDI)evaluateAlerts(window.AGRI_LIVE_MANDI);
  });
  render();
});

// ── SOCIAL SHARING ──
runFeature("SOCIAL SHARING",function(){
  const shareData={
    title:'AgriPortal Pakistan',
    text:'Check out AgriPortal — Pakistan\'s #1 Digital Farming Platform with live mandi rates, weather, and AI crop advisor!',
    url:window.location.origin
  };
  window.shareAgriPortal=function(platform){
    const urls={
      whatsapp:`https://wa.me/?text=${encodeURIComponent(shareData.text+' '+shareData.url)}`,
      facebook:`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareData.url)}`,
      twitter:`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareData.text)}&url=${encodeURIComponent(shareData.url)}`,
    };
    if(platform==='copy'){
      navigator.clipboard?.writeText(shareData.text+' '+shareData.url).then(()=>showToast('Link copied! <span style="display:inline-flex;align-items:center;vertical-align:middle">' + ICONS.clipboard + '</span>','success'));
      return;
    }
    if(urls[platform])window.open(urls[platform],'_blank','width=600,height=400');
  };
});
