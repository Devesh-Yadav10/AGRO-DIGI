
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

  // ── Quick stats bar (live mandi averages, har 45s) ──
  async function loadStatsBar(){
    try {
      const r = await AgriAPI.mandiSummary();
      const data = await window.readApiJson(r,'Mandi summary');
      const find = n => data.summary.find(c => c.crop === n);
      const set = (id, c) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (!c) {el.textContent='—';return;}
        const arrow = c.trend === 'up' ? ' \u25B2' : c.trend === 'down' ? ' \u25BC' : '';
        el.textContent = 'Rs ' + c.avgPrice.toLocaleString('en-PK') + arrow;
      };
      set('qsWheat', find('Wheat'));
      set('qsRice', find('Rice (Basmati)'));
      set('qsCotton', find('Cotton'));
      set('qsTomato', find('Tomato'));
      set('qsMango', find('Mango'));
      const hsC = document.getElementById('hsCrops');
      const hsM = document.getElementById('hsMandis');
      if (hsC) hsC.textContent = data.totalCrops;
      if (hsM) hsM.textContent = data.totalPrices;
      const upd = document.getElementById('statsUpdated');
      if (upd && data.updatedAt) upd.textContent = '(updated ' + new Date(data.updatedAt).toLocaleTimeString('en-PK', {hour:'2-digit',minute:'2-digit'}) + ')';
    } catch(e) {
      console.warn('Stats bar:', e.message);
      ['qsWheat','qsRice','qsCotton','qsTomato','qsMango','hsCrops','hsMandis'].forEach(id=>{const el=document.getElementById(id);if(el)el.textContent='—';});
      const upd=document.getElementById('statsUpdated');if(upd)upd.textContent='(Live feed unavailable)';
    }
  }

  loadHeroWeather();
  loadStatsBar();
  setInterval(loadHeroWeather, 60 * 1000);
  setInterval(loadStatsBar, 45 * 1000);

  // Footer year dynamic
  const yr = document.getElementById('dashYear');
  if (yr) yr.textContent = new Date().getFullYear();
})();
