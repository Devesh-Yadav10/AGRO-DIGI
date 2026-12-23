
(function(){

  function profileCity(){
    try{
      const prof = AgriStore.read('agri_user_profile',{});
      return prof.pDistrict || prof.pTehsil || null;
    }catch(e){ return null; }
  }

  // ── Hero weather (har 60s refresh) ──
  async function loadHeroWeather(){
    const city = profileCity() || 'Rawalpindi';
    try {
    const data = await AgriAPI.readJson(await AgriAPI.weather(city),'Weather service');
    const w = data.weather;
    document.getElementById('hwCity').textContent = w.city + ', ' + w.country;
    document.getElementById('hwCondition').textContent = w.description.charAt(0).toUpperCase() + w.description.slice(1) + ' \u2014 ' + w.temp + '\u00B0C';
      document.getElementById('hwHumidity').textContent = w.humidity + '%';
      document.getElementById('hwWind').textContent = w.windSpeed + ' km/h';
      document.getElementById('hwTemp').textContent = w.temp + '\u00B0C';
      const qsW = document.getElementById('qsWeather');
      const qsWC = document.getElementById('qsWeatherCity');
      if (qsW) qsW.textContent = w.temp + '\u00B0C';
      if (qsWC) qsWC.textContent = w.city + ' (Live)';
    } catch(e) {
      document.getElementById('hwCity').textContent = 'Weather unavailable';
      document.getElementById('hwCondition').textContent = 'Check API connection';
      ['hwHumidity','hwWind','hwTemp','qsWeather'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent='—';});
    }
  }

  // Quick stats share the mandi table response instead of polling separately.
  function loadStatsBar(data) {
    const rows=data&&Array.isArray(data.prices)?data.prices.filter(p=>p.date===data.dataDate&&p.unit==='PKR/kg'):[];
    const format=n=>Number(n).toLocaleString('en-PK',{maximumFractionDigits:2});
    const set=(id,pattern)=>{
      const el=document.getElementById(id);
      if(!el)return;
      const matching=rows.filter(p=>pattern.test(p.crop));
      if(!matching.length){el.textContent=data?'Not reported':'Unavailable';return;}
      const fqp=matching.filter(p=>p.priceAvg!=null).map(p=>p.priceAvg);
      const low=matching.filter(p=>p.priceMin!=null).map(p=>p.priceMin);
      const high=matching.filter(p=>p.priceMax!=null).map(p=>p.priceMax);
      // A range across matched varieties is not an official modal average.
      if(fqp.length===1)el.textContent='Rs '+format(fqp[0])+'/kg';
      else if(fqp.length>1)el.textContent='Rs '+format(Math.min(...fqp))+'–'+format(Math.max(...fqp))+'/kg';
      else if(low.length&&high.length)el.textContent='Rs '+format(Math.min(...low))+'–'+format(Math.max(...high))+'/kg';
      else el.textContent='Not reported';
    };
    set('qsWheat',/^wheat\b/i);
    set('qsRice',/basmati/i);
    set('qsCotton',/^cotton\b/i);
    set('qsTomato',/^tomat/i);
    set('qsMango',/^mango\b/i);
    const hsC=document.getElementById('hsCrops'),hsM=document.getElementById('hsMandis');
    if(hsC)hsC.textContent=data?new Set(data.prices.map(p=>p.crop)).size:'—';
    if(hsM)hsM.textContent=data?new Set(data.prices.map(p=>p.market)).size:'—';
    const upd=document.getElementById('statsUpdated');
    if(upd)upd.textContent=data?'('+data.dataDate+' • '+(data.priceType==='range'?'published range':'FQP quotations')+(data.stale?' • older rates':'')+')':'(Published feed unavailable)';
  }
  document.addEventListener('mandi:feed',e=>loadStatsBar(e.detail));
  if(window.AGRI_MANDI_FEED!==undefined)loadStatsBar(window.AGRI_MANDI_FEED);
  loadHeroWeather();
  setInterval(loadHeroWeather, 60 * 1000);

  // Footer year dynamic
  const yr = document.getElementById('dashYear');
  if (yr) yr.textContent = new Date().getFullYear();
})();
