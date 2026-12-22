/**
 * ============================================================
 *  AgriPortal Pakistan — script.js
 *  Localized for Pakistan:
 *  - Pakistani cities for weather
 *  - Pakistani mandis & crops (PKR)
 *  - Pakistani government schemes
 *  - Urdu language toggle
 *  - Kissan helpdesk with Pakistan-specific advice
 *  - Updated contact & branding
 * ============================================================
 */

'use strict';

/* ══════════════════════════════════════════════════════════
   1. UTILITIES & API HELPER
══════════════════════════════════════════════════════════ */
const $ = id => document.getElementById(id);
const API_BASE = window.AGRI_API_BASE || (window.location.origin + '/api');

async function apiCall(endpoint, options = {}) {
  const token = lsGet('kissan_token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Server error');
    return data;
  } catch (error) {
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      throw new Error('Server se connection nahi ho raha. Internet check karein.');
    }
    throw error;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function lsGet(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('localStorage write failed:', e);
  }
}

function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function timeNow() {
  return new Date().toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' });
}

function showToast(message, type = 'success') {
  document.querySelector('.toast')?.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${message}</span>
    <button onclick="this.parentElement.remove()" aria-label="Close">✕</button>
  `;

  if (!document.getElementById('toastStyles')) {
    const style = document.createElement('style');
    style.id = 'toastStyles';
    style.textContent = `
      .toast {
        position: fixed; bottom: 24px; right: 24px; z-index: 9999;
        display: flex; align-items: center; gap: 12px;
        padding: 14px 20px; border-radius: 10px;
        font-family: 'Poppins', sans-serif; font-size: 0.9rem; font-weight: 500;
        box-shadow: 0 8px 24px rgba(0,0,0,0.15);
        animation: slideInToast 0.3s ease;
        max-width: 340px;
      }
      .toast-success { background:#2e7d32; color:white; }
      .toast-error   { background:#c62828; color:white; }
      .toast-info    { background:#1565c0; color:white; }
      .toast-warning { background:#f57f17; color:white; }
      .toast button  { background:none; border:none; color:inherit; cursor:pointer; font-size:1rem; padding:0; }
      @keyframes slideInToast {
        from { transform: translateY(20px); opacity:0; }
        to   { transform: translateY(0);    opacity:1; }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}


/* ══════════════════════════════════════════════════════════
   2. NAVBAR
══════════════════════════════════════════════════════════ */
(function initNavbar() {
  const toggle   = $('navToggle');
  const navLinks = $('navLinks');
  const navbar   = document.querySelector('.navbar');

  if (!toggle || !navLinks) return;

  toggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.classList.toggle('is-open', isOpen);
  });

  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.classList.remove('is-open');
    });
  });

  document.addEventListener('click', e => {
    if (!navbar.contains(e.target)) {
      navLinks.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.classList.remove('is-open');
    }
  });

  const sections = document.querySelectorAll('section[id]');
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinks.querySelectorAll('a').forEach(a => a.classList.remove('active'));
        const active = navLinks.querySelector(`a[href="#${entry.target.id}"]`);
        if (active) active.classList.add('active');
      }
    });
  }, { threshold: 0.35 });

  sections.forEach(s => io.observe(s));

  window.addEventListener('scroll', () => {
    navbar.style.boxShadow = window.scrollY > 10
      ? '0 4px 20px rgba(0,0,0,0.2)'
      : '0 4px 12px rgba(0,0,0,0.1)';
  }, { passive: true });
})();


/* ══════════════════════════════════════════════════════════
   3. DARK / LIGHT THEME TOGGLE
══════════════════════════════════════════════════════════ */
(function initTheme() {
  const btn = $('themeBtn');
  if (!btn) return;

  const style = document.createElement('style');
  style.textContent = `
    body.dark-mode {
      --bg-color:    #0f1a11;
      --surface:     #1a2e1c;
      --border:      #2e4a30;
      --text-dark:   #e8f5e9;
      --text-muted:  #a5d6a7;
      --glass-bg:    rgba(26,46,28,0.92);
    }
    body.dark-mode .card,
    body.dark-mode .modern-table,
    body.dark-mode .chat-container,
    body.dark-mode .chart-container { background: var(--surface); color: var(--text-dark); }
    body.dark-mode .modern-table td { border-color: var(--border); color: var(--text-dark); }
    body.dark-mode input, body.dark-mode textarea, body.dark-mode select {
      background: #1a2e1c; color: #e8f5e9; border-color: #2e4a30;
    }
    body.dark-mode .msg-bubble { background: #1e3a20; color:#e8f5e9; }
    body.dark-mode .review-card { background: #1e3a20; }
    body.dark-mode .scheme-card { background: #0f1f11; }
  `;
  document.head.appendChild(style);

  const saved = lsGet('agri_theme', 'light');
  if (saved === 'dark') {
    document.body.classList.add('dark-mode');
    btn.textContent = 'Light';
  }

  btn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    btn.textContent = isDark ? 'Light' : 'Dark';
    lsSet('agri_theme', isDark ? 'dark' : 'light');
  });
})();


/* ══════════════════════════════════════════════════════════
   4. LANGUAGE TOGGLE  (English / Urdu)
══════════════════════════════════════════════════════════ */
(function initLang() {
  const btn = $('langBtn');
  if (!btn) return;

  const translations = {
    EN: {
      heroTitle:  'Empowering Pakistani Farmers',
      heroMoto:   '"Zameen Se Aasman Tak — Aapka Digital Kissan Saathi"',
      weatherH:   'Weather Forecast',
      mandiH:     'Live Mandi Rates',
      schemesH:   'Government Schemes',
      galleryH:   'Farm Gallery',
      chatH:      'Kissan Helpdesk',
      reviewsH:   'Farmer Reviews',
      adminH:     'Admin Panel',
    },
    UR: {
      heroTitle:  'پاکستانی کسانوں کو بااختیار بنانا',
      heroMoto:   '"زمین سے آسمان تک — آپ کا ڈیجیٹل کسان ساتھی"',
      weatherH:   'موسم کی پیشگوئی',
      mandiH:     'لائیو منڈی نرخ',
      schemesH:   'سرکاری اسکیمیں',
      galleryH:   'فارم گیلری',
      chatH:      'کسان ہیلپ ڈیسک',
      reviewsH:   'کسانوں کے تجربات',
      adminH:     'ایڈمن پینل',
    },
  };

  const targets = {
    heroTitle: document.querySelector('.hero h1'),
    heroMoto:  document.querySelector('.moto'),
    weatherH:  document.querySelector('#weather h2'),
    mandiH:    document.querySelector('#mandi h2'),
    schemesH:  document.querySelector('#schemes h2'),
    galleryH:  document.querySelector('#gallery h2'),
    chatH:     document.querySelector('#chat h2'),
    reviewsH:  document.querySelector('#reviews h2'),
    adminH:    document.querySelector('#admin h2'),
  };

  let lang = lsGet('agri_lang', 'EN');
  btn.textContent = `🌐 ${lang}`;

  function applyLang(l) {
    const t = translations[l];
    // Set RTL direction for Urdu
    document.documentElement.setAttribute('dir', l === 'UR' ? 'rtl' : 'ltr');
    Object.entries(targets).forEach(([key, el]) => {
      if (el && t[key]) el.textContent = t[key];
    });
  }
  applyLang(lang);

  btn.addEventListener('click', () => {
    lang = lang === 'EN' ? 'UR' : 'EN';
    btn.textContent = `🌐 ${lang}`;
    lsSet('agri_lang', lang);
    applyLang(lang);
    showToast(lang === 'UR' ? 'زبان اردو میں تبدیل ہو گئی' : 'Language changed to English', 'info');
  });
})();


/* ══════════════════════════════════════════════════════════
   5. LOGIN MODAL
══════════════════════════════════════════════════════════ */
(function initLogin() {
  const btn = $('loginBtn');
  if (!btn) return;

  const modal = document.createElement('div');
  modal.id = 'loginModal';
  modal.innerHTML = `
    <div class="modal-backdrop" id="modalBackdrop"></div>
    <div class="modal-box" role="dialog" aria-modal="true" aria-label="Login">
      <button class="modal-close" id="modalClose" aria-label="Close">✕</button>
      <h3>🔐 Kissan Login</h3>
      <p style="color:#666;font-size:0.9rem;margin-bottom:16px;">
        Login to access personalized crop recommendations, saved searches, and more.
      </p>
      <input type="text"     id="loginUser" placeholder="Mobile / Username" style="margin-bottom:10px;" />
      <input type="password" id="loginPwd"  placeholder="Password"          style="margin-bottom:16px;" />
      <button class="btn btn-primary" id="loginSubmit" style="width:100%;">Login</button>
      <p style="text-align:center;margin-top:12px;font-size:0.85rem;color:#888;">
        Demo: use any username + password
      </p>
    </div>
  `;
  document.body.appendChild(modal);

  const style = document.createElement('style');
  style.textContent = `
    #loginModal { display:none; position:fixed; inset:0; z-index:9000; }
    #loginModal.open { display:block; }
    .modal-backdrop { position:absolute; inset:0; background:rgba(0,0,0,0.5); backdrop-filter:blur(3px); }
    .modal-box {
      position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
      background:#fff; border-radius:16px; padding:32px; width:min(400px,90vw);
      box-shadow:0 20px 60px rgba(0,0,0,0.25);
      display:flex; flex-direction:column; gap:4px;
    }
    .modal-box h3 { font-size:1.3rem; color:#2e7d32; margin-bottom:6px; }
    .modal-close {
      position:absolute; top:16px; right:16px;
      background:none; border:none; font-size:1.2rem; cursor:pointer; color:#999;
    }
    .modal-close:hover { color:#333; }
    body.dark-mode .modal-box { background:#1a2e1c; color:#e8f5e9; }
  `;
  document.head.appendChild(style);

  const openModal  = () => modal.classList.add('open');
  const closeModal = () => modal.classList.remove('open');

  btn.addEventListener('click', openModal);
  $('modalClose').addEventListener('click', closeModal);
  $('modalBackdrop').addEventListener('click', closeModal);

  $('loginSubmit').addEventListener('click', async () => {
    const user = $('loginUser').value.trim();
    const pwd  = $('loginPwd').value.trim();
    if (!user || !pwd) { showToast('Please fill in all fields.', 'error'); return; }

    try {
      const data = await apiCall('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: user, password: pwd })
      });

      lsSet('kissan_token', data.token);
      lsSet('kissan_user', data.user);

      closeModal();
      btn.textContent = `${escapeHtml(data.user.name)}`;
      showToast(`خوش آمدید، ${escapeHtml(data.user.name)}!`, 'success');
    } catch (err) {
      showToast(err.message || 'Login mein masla hai.', 'error');
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });
})();


/* ══════════════════════════════════════════════════════════
   6. WEATHER  — Pakistani cities
══════════════════════════════════════════════════════════ */
(function initWeather() {
  const getWeatherBtn = $('getWeatherBtn');
  const cityInput     = $('cityInput');

  if (!getWeatherBtn) return;

  getWeatherBtn.addEventListener('click', fetchWeather);
  cityInput.addEventListener('keydown', e => { if (e.key === 'Enter') fetchWeather(); });

  function fetchWeather() {
    const city = cityInput.value.trim();
    const resultEl = $('weatherResult');
    const cardsEl  = $('weatherCards');

    if (!city) {
      showWeatherMsg('Sheher ka naam daalein.', 'error');
      return;
    }

    showWeatherMsg('Weather data la raha hai...', 'info');
    cardsEl.innerHTML = '';
    getWeatherBtn.disabled = true;
    getWeatherBtn.textContent = 'Loading...';

    apiCall(`/weather/${encodeURIComponent(city)}`)
      .then(data => {
        getWeatherBtn.disabled = false;
        getWeatherBtn.textContent = 'Get Forecast';

        const w = data.weather;
        showWeatherMsg(`${w.description} — ${w.city}`, 'success');

        const metrics = [
          { icon:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#e65100" stroke-width="2"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z"/></svg>', label:'Temperature', value:`${w.temp}°C (Feels ${w.feelsLike}°C)`, color:'#fff3e0' },
          { icon:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1565c0" stroke-width="2"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>', label:'Humidity', value:`${w.humidity}%`, color:'#e3f2fd' },
          { icon:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#7b1fa2" stroke-width="2"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/></svg>', label:'Wind Speed', value:`${w.windSpeed} km/h`, color:'#f3e5f5' },
          { icon:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2e7d32" stroke-width="2"><path d="M20 17.58A5 5 0 0 0 18 8h-1.26A8 8 0 1 0 4 16.25"/><path d="M8 16l-1.5 3"/><path d="M13 20l-1 2"/><path d="M17 18l1.5 2.5"/></svg>', label:'Condition', value:w.main, color:'#e8f5e9' },
          { icon:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1a6b2a" stroke-width="2"><path d="M12 22c4-4 8-7.5 8-12a8 8 0 1 0-16 0c0 4.5 4 8 8 12z"/><path d="M12 12V8"/><path d="M9 11l3-3 3 3"/></svg>', label:'Farm Advice', value:w.advice, color:'#e8f5e9', wide:true },
        ];

        cardsEl.innerHTML = metrics.map(m => `
          <div class="scheme-card" style="background:${m.color};${m.wide ? 'grid-column:1/-1;' : ''}">
            <div style="font-size:2rem;">${m.icon}</div>
            <h3 style="margin:6px 0 4px;font-size:${m.wide ? '0.95rem' : '1.1rem'};">${escapeHtml(String(m.value))}</h3>
            <p style="font-size:0.8rem;">${m.label}</p>
          </div>
        `).join('');
      })
      .catch(err => {
        getWeatherBtn.disabled = false;
        getWeatherBtn.textContent = 'Get Forecast';
        showWeatherMsg(err.message || 'Weather load nahi ho paya.', 'error');
      });
  }

  function showWeatherMsg(msg, type) {
    const el = $('weatherResult');
    if (!el) return;
    el.style.display = 'block';
    el.textContent   = msg;
    const styles = {
      success: { bg:'#e8f5e9', color:'#1b5e20', border:'#2e7d32' },
      error:   { bg:'#fff3cd', color:'#856404', border:'#ffc107' },
      info:    { bg:'#e3f2fd', color:'#0d47a1', border:'#1976d2' },
    };
    const s = styles[type] || styles.info;
    el.style.background      = s.bg;
    el.style.color           = s.color;
    el.style.borderLeftColor = s.border;
  }
})();


/* ══════════════════════════════════════════════════════════
   7. MANDI RATES  — Pakistani markets & PKR prices
══════════════════════════════════════════════════════════ */
(function initMandi() {
  let mandiData = [];
  let sortKey = null;
  let sortAsc = true;
  let mandiChart = null;

  const mandiSearch  = $('mandiSearch');
  const mandiFilter  = $('mandiFilter');
  const refreshBtn   = $('refreshMandi');
  const mandiBody    = $('mandiBody');

  if (!mandiBody) return;

  async function loadMandiData() {
    try {
      mandiBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#999;padding:20px;">Loading mandi data...</td></tr>';
      const data = await apiCall('/mandi?limit=50');
      mandiData = data.prices.map(p => ({
        crop: p.cropUrdu ? `${p.crop} (${p.cropUrdu})` : p.crop,
        market: `${p.market} Mandi`,
        min: p.priceMin,
        max: p.priceMax,
        modal: p.priceAvg,
        trend: p.trend,
        cat: ['Wheat', 'Rice', 'Maize', 'Cotton', 'Sugarcane', 'Gram', 'Millet', 'Sesame', 'Groundnut'].some(c => p.crop.includes(c)) ? 'grain'
          : ['Mango', 'Citrus', 'Banana', 'Guava', 'Apple'].some(c => p.crop.includes(c)) ? 'fruit'
          : 'vegetable',
        change: p.changePercent,
        province: p.province,
      }));
      renderMandi();
    } catch (err) {
      console.error('Mandi load error:', err);
      mandiBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#c62828;padding:20px;">Mandi data load nahi ho payi. Server check karein.</td></tr>';
    }
  }

  document.querySelectorAll('#mandiTable th[data-sort]').forEach(th => {
    th.style.cursor = 'pointer';
    th.title = 'Click to sort';
    th.addEventListener('click', () => {
      if (sortKey === th.dataset.sort) {
        sortAsc = !sortAsc;
      } else {
        sortKey = th.dataset.sort;
        sortAsc = true;
      }
      document.querySelectorAll('#mandiTable th[data-sort]').forEach(h => {
        h.textContent = h.textContent.replace(/ [▲▼]$/, '');
      });
      th.textContent += sortAsc ? ' ▲' : ' ▼';
      renderMandi();
    });
  });

  function getFiltered() {
    const query  = mandiSearch.value.trim().toLowerCase();
    const filter = mandiFilter.value;

    let data = mandiData.filter(d => {
      const matchSearch = !query ||
        d.crop.toLowerCase().includes(query) ||
        d.market.toLowerCase().includes(query);
      const matchFilter = filter === 'all' || d.cat === filter;
      return matchSearch && matchFilter;
    });

    if (sortKey) {
      data = [...data].sort((a, b) => {
        const va = a[sortKey], vb = b[sortKey];
        if (typeof va === 'number') return sortAsc ? va - vb : vb - va;
        return sortAsc
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      });
    }
    return data;
  }

  function renderMandi() {
    const data = getFiltered();

    if (!data.length) {
      mandiBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#999;padding:20px;">No results found.</td></tr>';
    } else {
      mandiBody.innerHTML = data.map(d => `
        <tr>
          <td><strong>${escapeHtml(d.crop)}</strong></td>
          <td>${escapeHtml(d.market)}</td>
          <td>Rs ${d.min.toLocaleString('en-PK')}</td>
          <td>Rs ${d.max.toLocaleString('en-PK')}</td>
          <td><strong>Rs ${d.modal.toLocaleString('en-PK')}</strong></td>
          <td title="${d.trend === 'up' ? 'Rising' : d.trend === 'down' ? 'Falling' : 'Stable'}">${d.trend === 'up' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2e7d32" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>' : d.trend === 'down' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c62828" stroke-width="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>' : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#666" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg>'}</td>
        </tr>
      `).join('');
    }

    renderMandiChart(data.slice(0, 7));
  }

  function renderMandiChart(data) {
    const canvas = $('mandiChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (mandiChart) mandiChart.destroy();
    if (!data.length) return;

    mandiChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.map(d => d.crop.split('(')[0].trim()),
        datasets: [
          {
            label: 'Min Rs',
            data: data.map(d => d.min),
            backgroundColor: 'rgba(46,125,50,0.55)',
            borderColor: '#2e7d32',
            borderWidth: 1.5,
            borderRadius: 4,
          },
          {
            label: 'Max Rs',
            data: data.map(d => d.max),
            backgroundColor: 'rgba(255,179,0,0.55)',
            borderColor: '#ffb300',
            borderWidth: 1.5,
            borderRadius: 4,
          },
          {
            label: 'Modal Rs',
            data: data.map(d => d.modal),
            backgroundColor: 'rgba(30,136,229,0.55)',
            borderColor: '#1e88e5',
            borderWidth: 1.5,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        animation: { duration: 500 },
        plugins: {
          legend: { position: 'top' },
          title: {
            display: true,
            text: 'Crop Rate Comparison (Rs / Maund)',
            font: { size: 13, family: 'Poppins' },
          },
          tooltip: {
            callbacks: {
              label: ctx => ` Rs ${ctx.parsed.y.toLocaleString('en-PK')}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: false,
            ticks: { callback: v => 'Rs ' + v.toLocaleString('en-PK') },
          },
        },
      },
    });
  }

  mandiSearch.addEventListener('input', debounce(renderMandi, 250));
  mandiFilter.addEventListener('change', renderMandi);
  refreshBtn.addEventListener('click', () => {
    mandiSearch.value = '';
    mandiFilter.value = 'all';
    sortKey = null;
    sortAsc = true;
    document.querySelectorAll('#mandiTable th[data-sort]').forEach(h => {
      h.textContent = h.textContent.replace(/ [▲▼]$/, '');
    });
    loadMandiData();
    showToast('Mandi rates refresh ho rahi hain...', 'info');
  });

  loadMandiData();
})();


/* ══════════════════════════════════════════════════════════
   8. GOVERNMENT SCHEMES — Pakistani schemes
══════════════════════════════════════════════════════════ */
(function initSchemes() {
  var grid = $('schemesGrid');
  if (!grid) return;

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
    subsidy:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="1.5"><path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'
  };

  var schemes=[
    {cat:'income',tag:'Financial Aid',title:'Kissan Package 2025',desc:'Direct cash transfers and subsidized inputs for small farmers — seeds, fertilizer, and pesticides at reduced rates.',badge:'Government of Pakistan',icon:'farm',img:'government.png',status:'active',eligible:'Small farmers (1-5 acres)',benefit:'Rs 50,000/year',features:['Subsidized seeds & fertilizer','Direct bank transfers','Pesticide subsidies','Priority for flood-affected'],link:'https://mnfsr.gov.pk'},
    {cat:'credit',tag:'Credit & Loans',title:'Kissan Credit Card (KCC)',desc:'Interest-subsidized agricultural credit through Zarai Taraqiati Bank Limited (ZTBL) for inputs and equipment.',badge:'ZTBL / State Bank',icon:'credit',img:'Kissan-Card-Scheme.png',status:'active',eligible:'All registered farmers',benefit:'Up to Rs 300,000',features:['Low markup rate 4%','No collateral up to Rs 50K','Easy installments','1-year repayment'],link:'https://ztbl.com.pk'},
    {cat:'insurance',tag:'Insurance',title:'Fasal Bima (Crop Insurance)',desc:'Government-backed crop insurance against floods, droughts, hailstorms, and other natural disasters.',badge:'Pakistan Insurance Corp',icon:'shield',img:'wheat.png',status:'active',eligible:'All farmers with NADRA ID',benefit:'Up to Rs 1M coverage',features:['Flood & drought cover','Hailstorm damage','Pest attack coverage','Quick claim settlement'],link:'https://mnfsr.gov.pk'},
    {cat:'infra',tag:'Infrastructure',title:'Soil Health Card Program',desc:'Free soil testing and personalized nutrient recommendations — helping farmers use the right fertilizer.',badge:'Punjab Agriculture Dept',icon:'soil',img:'soil-health-card.png',status:'active',eligible:'Punjab, Sindh, KPK farmers',benefit:'Free soil testing',features:['18+ nutrient analysis','Custom fertilizer plan','Lab results in 15 days','Available at district level'],link:'https://sfri.punjab.gov.pk'},
    {cat:'infra',tag:'Infrastructure',title:'National Water Policy',desc:'Subsidies for drip irrigation, sprinkler systems, and water conservation across all four provinces.',badge:'Ministry of Water Resources',icon:'water',img:'harvest.png',status:'active',eligible:'All farmers',benefit:'Up to 60% subsidy',features:['Drip irrigation subsidy','Sprinkler system support','Water conservation training','Provincial programs'],link:'https://agripunjab.gov.pk'},
    {cat:'tech',tag:'Technology',title:'Pakistan Single Window',desc:'Online portal connecting farmers to government services, subsidies, and export facilitation.',badge:'Federal Board of Revenue',icon:'digital',img:'image.png',status:'active',eligible:'All stakeholders',benefit:'Digital access',features:['Online registration','Subsidy tracking','Export facilitation','Real-time status'],link:'https://www.psw.gov.pk'},
    {cat:'subsidy',tag:'Subsidy',title:'Subsidy on Agricultural Machinery',desc:'Tractors, harvesters, and farm equipment at subsidized rates via provincial agriculture departments.',badge:'Punjab Agriculture Dept',icon:'tractor',img:'government.png',status:'active',eligible:'Punjab farmers 2+ acres',benefit:'Up to 50% off',features:['Tractor subsidy','Harvester support','Custom hiring centers','Easy installment plans'],link:'https://agripunjab.gov.pk'},
    {cat:'income',tag:'Financial Aid',title:'PM Youth Agriculture Loan',desc:'Low-interest loans for young farmers aged 18-45 to start or expand their agricultural businesses.',badge:'Government of Pakistan',icon:'subsidy',img:'image.png',status:'upcoming',eligible:'Youth 18-45 years',benefit:'Up to Rs 1M loan',features:['3% markup rate','3-year repayment','Business plan support','Mentorship program'],link:'https://mnfsr.gov.pk'},
  ];

  grid.innerHTML = schemes.map(function(s, idx) {
    var featuresHtml = s.features.map(function(f){ return '<li>'+svgCheck+' '+f+'</li>'; }).join('');
    var statusClass = s.status==='active'?'active':'upcoming';
    var statusLabel = s.status==='active'?'Active':'Upcoming';
    return '<a href="'+s.link+'" target="_blank" rel="noopener" class="scheme-card-d" style="text-decoration:none;color:inherit;display:block;animation-delay:'+(idx*0.06)+'s"><div class="sc-cover" style="background:url('+s.img+') center/cover no-repeat #0a1a0c"><div class="sc-badge">'+s.badge+'</div><div class="sc-status '+statusClass+'">'+statusLabel+'</div><div class="sc-icon-wrap">'+schemeIcons[s.icon]+'</div><h3>'+s.title+'</h3><span class="sc-tag">'+s.tag+'</span></div><div class="sc-body"><p class="sc-desc"><span class="sc-desc-highlight">'+s.desc.substring(0,80)+'...</span></p><div class="sc-stats"><div class="sc-stat"><div class="sc-stat-label">Eligibility</div><div class="sc-stat-val">'+s.eligible+'</div></div><div class="sc-stat"><div class="sc-stat-label">Benefit</div><div class="sc-stat-val">'+s.benefit+'</div></div></div><ul class="sc-features">'+featuresHtml+'</ul><span class="sc-btn">'+svgArrow+' View Official Details</span></div></a>';
  }).join('');
})();


/* ══════════════════════════════════════════════════════════
   9. GALLERY — Pakistani farming images
══════════════════════════════════════════════════════════ */
(function initGallery() {
  const grid = $('galleryGrid');
  if (!grid) return;

  const items = [
    { img:'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&q=80', caption:'Wheat fields of Punjab — golden harvest season in Pakistan' },
    { img:'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=800&q=80', caption:'Organic vegetable farming in Sindh' },
    { img:'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&q=80', caption:'Modern farm machinery improving efficiency across Pakistan' },
    { img:'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&q=80', caption:'Mango orchards — Multan, the City of Saints' },
    { img:'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&q=80', caption:'Sunrise over rice paddy fields in Punjab' },
    { img:'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?w=800&q=80', caption:'Drip irrigation — water conservation in Balochistan' },
  ];

  grid.innerHTML = items.map((item, i) => `
    <div class="gallery-item" data-index="${i}" style="cursor:pointer;" tabindex="0" role="button" aria-label="View: ${item.caption}">
      <img src="${item.img}" alt="${escapeHtml(item.caption)}" loading="lazy"
           onerror="this.src='https://via.placeholder.com/600x250?text=Image+Not+Found'" />
      <div class="caption">${item.caption}</div>
    </div>
  `).join('');

  // Lightbox
  const lb = document.createElement('div');
  lb.id = 'lightbox';
  lb.innerHTML = `
    <div id="lbBackdrop"></div>
    <div id="lbContent">
      <button id="lbClose" aria-label="Close lightbox">✕</button>
      <button id="lbPrev"  aria-label="Previous image">‹</button>
      <button id="lbNext"  aria-label="Next image">›</button>
      <img id="lbImg" src="" alt="" />
      <p id="lbCaption"></p>
    </div>
  `;
  document.body.appendChild(lb);

  const lbStyle = document.createElement('style');
  lbStyle.textContent = `
    #lightbox { display:none; position:fixed; inset:0; z-index:8000; }
    #lightbox.open { display:flex; align-items:center; justify-content:center; }
    #lbBackdrop { position:absolute; inset:0; background:rgba(0,0,0,0.9); }
    #lbContent {
      position:relative; z-index:1; text-align:center;
      max-width:min(900px,95vw); padding:20px;
    }
    #lbImg { max-height:75vh; border-radius:12px; box-shadow:0 20px 60px rgba(0,0,0,0.5); }
    #lbCaption { color:white; margin-top:12px; font-size:0.95rem; }
    #lbClose,#lbPrev,#lbNext {
      position:absolute; background:rgba(255,255,255,0.15); border:none;
      color:white; cursor:pointer; border-radius:50%; font-size:1.4rem;
      width:40px; height:40px; display:flex; align-items:center; justify-content:center;
      transition:background 0.2s;
    }
    #lbClose:hover,#lbPrev:hover,#lbNext:hover { background:rgba(255,255,255,0.35); }
    #lbClose { top:-10px; right:-10px; }
    #lbPrev  { left:-20px; top:50%; transform:translateY(-50%); }
    #lbNext  { right:-20px; top:50%; transform:translateY(-50%); }
  `;
  document.head.appendChild(lbStyle);

  let current = 0;

  function openLightbox(i) {
    current = i;
    $('lbImg').src     = items[i].img;
    $('lbImg').alt     = items[i].caption;
    $('lbCaption').textContent = items[i].caption;
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
  }

  grid.querySelectorAll('.gallery-item').forEach(el => {
    const open = () => openLightbox(parseInt(el.dataset.index));
    el.addEventListener('click', open);
    el.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  });

  $('lbClose').addEventListener('click', closeLightbox);
  $('lbBackdrop').addEventListener('click', closeLightbox);
  $('lbPrev').addEventListener('click', () => { current = (current - 1 + items.length) % items.length; openLightbox(current); });
  $('lbNext').addEventListener('click', () => { current = (current + 1) % items.length; openLightbox(current); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape')     closeLightbox();
    if (e.key === 'ArrowLeft')  { current = (current - 1 + items.length) % items.length; openLightbox(current); }
    if (e.key === 'ArrowRight') { current = (current + 1) % items.length; openLightbox(current); }
  });
})();


/* ══════════════════════════════════════════════════════════
   10. KISSAN AI CHATBOT — Google Gemini powered
═══════════════════════════════════════════════════════════ */
(function initChat() {
  const chatInput   = $('chatInput');
  const chatSendBtn = $('chatSendBtn');
  const chatMsgs    = $('chatMessages');

  if (!chatInput || !chatMsgs) return;

  const SYSTEM_PROMPT = `You are "Kissan AI" — an expert agricultural advisor for farmers in Pakistan.

CRITICAL RULES:
- Always reply in the SAME language the user writes in (Urdu, Punjabi, English, or mixed Roman Urdu)
- Keep replies concise (2-4 sentences max) unless the user asks for detail
- Give practical, actionable advice specific to Pakistan's climate, soil, and markets
- Mention specific Pakistani institutions (NARC, ZTBL, ARI, provincial agri depts) when relevant
- Mention PKR prices when discussing costs
- For crop diseases: suggest specific medicines with approximate PKR prices
- For fertilizer: recommend specific NPK ratios and brands available in Pakistan
- Warn users if advice needs local verification ("apne zila ke agriculture office se verify karein")
- Never make up fake data — if unsure, say "is baare mein mazeed jaankari ke liye apne nearest agriculture office raabta karein"
- Be friendly, use farming metaphors, and address the farmer respectfully

YOUR EXPERTISE:
- All major Pakistani crops: wheat, rice, cotton, sugarcane, maize, mango, citrus, tomato, potato, onion, garlic
- Crop diseases, pest management, organic farming
- Fertilizer schedules (DAP, Urea, SOP, MOP) with PKR costs
- Government schemes: Kissan Package, KCC, Fasal Bima, ZTBL loans
- Irrigation methods: canal, tube well, drip, sprinkler
- Weather impact on farming seasons (Rabi: Oct-Mar, Kharif: Apr-Sep, Zaid: Feb-Jun)
- Mandi rates and market trends in Punjab, Sindh, KPK, Balochistan
- Soil testing, seed selection, and certified varieties from FSCD

You are integrated into AgriPortal Pakistan — a digital platform for Pakistani farmers.`;

  let conversationHistory = [];
  const MAX_HISTORY = 10;

  function appendMsg(text, isUser, time) {
    time = time || timeNow();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:' + (isUser ? 'flex-end' : 'flex-start') + ';';

    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble' + (isUser ? ' user' : '');
    bubble.textContent = text;

    const ts = document.createElement('span');
    ts.className = 'chat-ts';
    ts.textContent = time;

    wrap.appendChild(bubble);
    wrap.appendChild(ts);
    chatMsgs.appendChild(wrap);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
  }

  function showTyping() {
    const el = document.createElement('div');
    el.id = 'typingIndicator';
    el.style.cssText = 'display:flex;flex-direction:column;align-items:flex-start;margin-bottom:8px;';
    el.innerHTML = '<div class="chat-bubble" style="display:flex;align-items:center;gap:6px;padding:12px 18px"><span class="ai-dot" style="width:7px;height:7px;background:#1a6b2a;border-radius:50%;animation:aiPulse 1s infinite"></span><span class="ai-dot" style="width:7px;height:7px;background:#1a6b2a;border-radius:50%;animation:aiPulse 1s infinite 0.2s"></span><span class="ai-dot" style="width:7px;height:7px;background:#1a6b2a;border-radius:100%;animation:aiPulse 1s infinite 0.4s"></span></div>';
    chatMsgs.appendChild(el);
    chatMsgs.scrollTop = chatMsgs.scrollHeight;
  }

  function removeTyping() { var el = $('typingIndicator'); if (el) el.remove(); }

  async function callGemini(userMessage) {
    try {
      const data = await apiCall('/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: userMessage,
          history: conversationHistory.slice(-MAX_HISTORY * 2).map(msg => ({
            role: msg.role === 'model' ? 'assistant' : 'user',
            content: msg.parts[0].text
          }))
        })
      });

      conversationHistory.push({ role: 'user', parts: [{ text: userMessage }] });
      if (data.reply) {
        conversationHistory.push({ role: 'model', parts: [{ text: data.reply }] });
      }
      if (conversationHistory.length > MAX_HISTORY * 2) {
        conversationHistory = conversationHistory.slice(-MAX_HISTORY * 2);
      }

      return data.reply || 'Jawaab mila lekin samajh nahi aaya. Dobara poochein.';
    } catch (err) {
      console.error('Chat error:', err);
      return err.message || 'Internet ya server se connection nahi ho paya.';
    }
  }

  async function send() {
    var msg = chatInput.value.trim();
    if (!msg) return;
    appendMsg(msg, true);
    chatInput.value = '';
    chatSendBtn.disabled = true;
    chatInput.disabled = true;
    showTyping();

    try {
      var reply = await callGemini(msg);
      removeTyping();
      appendMsg(reply, false);
    } catch (e) {
      removeTyping();
      appendMsg('Kuch gadbad ho gayi. Dubara try karein.', false);
    } finally {
      chatSendBtn.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();
    }
  }

  chatSendBtn.addEventListener('click', send);
  chatInput.addEventListener('keydown', function(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
})();


/* ══════════════════════════════════════════════════════════
   11. REVIEWS & RATINGS
══════════════════════════════════════════════════════════ */
(function initReviews() {
  const nameInput   = $('reviewName');
  const textInput   = $('reviewText');
  const submitBtn   = $('submitReviewBtn');
  const reviewsList = $('reviewsList');
  const starEl      = $('starRating');

  if (!submitBtn || !reviewsList) return;

  let selectedRating = 0;
  let reviews = [];

  async function loadReviews() {
    try {
      const data = await apiCall('/reviews');
      reviews = data.reviews || [];
      renderReviews(reviewsList, false);
    } catch (err) {
      console.error('Reviews load error:', err);
      reviews = lsGet('agri_reviews_pk', []);
      renderReviews(reviewsList, false);
    }
  }

  const stars = starEl ? starEl.querySelectorAll('span') : [];

  function updateStars(hoverVal = selectedRating) {
    stars.forEach(s => s.classList.toggle('active', parseInt(s.dataset.val) <= hoverVal));
  }

  stars.forEach(star => {
    star.addEventListener('click', () => {
      selectedRating = parseInt(star.dataset.val);
      updateStars();
    });
    star.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectedRating = parseInt(star.dataset.val);
        updateStars();
      }
    });
    star.addEventListener('mouseenter', () => updateStars(parseInt(star.dataset.val)));
    star.addEventListener('mouseleave', () => updateStars());
  });

  submitBtn.addEventListener('click', async () => {
    const name = nameInput.value.trim();
    const text = textInput.value.trim();

    if (!name)           { showToast('Please enter your name.', 'error'); return; }
    if (!selectedRating) { showToast('Please select a star rating.', 'error'); return; }
    if (!text)           { showToast('Please write your review.', 'error'); return; }
    if (text.length < 10){ showToast('Review must be at least 10 characters.', 'error'); return; }

    try {
      await apiCall('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          rating: selectedRating,
          comment: text
        })
      });

      nameInput.value = '';
      textInput.value = '';
      selectedRating  = 0;
      updateStars();

      await loadReviews();
      showToast('Review post ho gaya! Shukriya.', 'success');
    } catch (err) {
      reviews.unshift({
        id: Date.now(),
        name,
        rating: selectedRating,
        text,
        date: new Date().toLocaleDateString('en-PK'),
      });
      lsSet('agri_reviews_pk', reviews);
      renderReviews(reviewsList, false);
      syncAdmin();

      nameInput.value = '';
      textInput.value = '';
      selectedRating  = 0;
      updateStars();

      showToast('Review save ho gaya (offline mode).', 'success');
    }
  });

  function renderReviews(container, showDelete) {
    if (!container) return;
    if (!reviews.length) {
      container.innerHTML = '<p class="text-muted" style="padding:10px;">No reviews yet. Be the first!</p>';
      return;
    }
    container.innerHTML = reviews.map(r => `
      <div class="review-card" data-id="${r.id || r._id}">
        <h4>${escapeHtml(r.name || r.userName)}
          <span style="font-weight:400;color:#999;font-size:0.8rem;">— ${r.date || new Date(r.createdAt).toLocaleDateString('en-PK')}</span>
        </h4>
        <div class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
        <p style="color:#555;font-size:0.9rem;margin-top:4px;">${escapeHtml(r.text || r.comment)}</p>
        ${showDelete ? `<button class="delete-btn" data-id="${r.id || r._id}">Delete</button>` : ''}
      </div>
    `).join('');

    if (showDelete) {
      container.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          reviews = reviews.filter(r => (r.id || r._id) !== parseInt(btn.dataset.id) && (r.id || r._id) !== btn.dataset.id);
          lsSet('agri_reviews_pk', reviews);
          renderReviews(reviewsList, false);
          syncAdmin();
          showToast('Review deleted.', 'info');
        });
      });
    }
  }

  function syncAdmin() {
    const adminList = $('adminReviewsList');
    if (adminList && !$('adminPanel')?.classList.contains('hidden')) {
      renderReviews(adminList, true);
    }
  }

  window._renderReviews = renderReviews;
  loadReviews();
})();


/* ══════════════════════════════════════════════════════════
   12. ADMIN PANEL
══════════════════════════════════════════════════════════ */
(function initAdmin() {
  const loginArea  = $('adminLoginArea');
  const panel      = $('adminPanel');
  const loginBtn   = $('adminLoginBtn');
  const logoutBtn  = $('adminLogoutBtn');
  const adminList  = $('adminReviewsList');
  const userInput  = $('adminUser');
  const passInput  = $('adminPass');

  if (!loginBtn) return;
  if (passInput) passInput.type = 'password';

  const CREDS = { user: 'admin', pass: 'kissan123' };
  let attempts = 0;
  const MAX_ATTEMPTS = 5;

  loginBtn.addEventListener('click', () => {
    if (attempts >= MAX_ATTEMPTS) {
      showToast('Too many failed attempts. Please refresh the page.', 'error');
      return;
    }
    const u = userInput?.value.trim();
    const p = passInput?.value.trim();
    if (u === CREDS.user && p === CREDS.pass) {
      attempts = 0;
      loginArea?.classList.add('hidden');
      panel?.classList.remove('hidden');
      if (window._renderReviews && adminList) window._renderReviews(adminList, true);
      showToast('Admin access granted ✅', 'success');
    } else {
      attempts++;
      const left = MAX_ATTEMPTS - attempts;
      showToast(`Invalid credentials. ${left} attempt${left !== 1 ? 's' : ''} left.`, 'error');
    }
  });

  [userInput, passInput].forEach(inp => {
    inp?.addEventListener('keydown', e => { if (e.key === 'Enter') loginBtn.click(); });
  });

  logoutBtn?.addEventListener('click', () => {
    loginArea?.classList.remove('hidden');
    panel?.classList.add('hidden');
    if (userInput) userInput.value = '';
    if (passInput) passInput.value = '';
    showToast('Logged out successfully.', 'info');
  });
})();


/* ══════════════════════════════════════════════════════════
   13. SCROLL REVEAL
══════════════════════════════════════════════════════════ */
(function initScrollReveal() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity   = '1';
        entry.target.style.transform = 'translateY(0)';
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('.card, .scheme-card, .gallery-item').forEach((el, i) => {
    el.style.opacity    = '0';
    el.style.transform  = 'translateY(28px)';
    el.style.transition = `opacity 0.5s ease ${i * 40}ms, transform 0.5s ease ${i * 40}ms`;
    io.observe(el);
  });
})();


/* ══════════════════════════════════════════════════════════
   14. BACK-TO-TOP BUTTON
══════════════════════════════════════════════════════════ */
(function initBackToTop() {
  const btn = document.createElement('button');
  btn.id = 'backToTop';
  btn.innerHTML = '▲';
  btn.setAttribute('aria-label', 'Back to top');
  document.body.appendChild(btn);

  const style = document.createElement('style');
  style.textContent = `
    #backToTop {
      position: fixed; bottom: 80px; right: 24px; z-index: 7000;
      background: var(--primary); color: white;
      border: none; border-radius: 50%;
      width: 44px; height: 44px; font-size: 1rem;
      cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
      opacity: 0; pointer-events: none;
      transition: opacity 0.3s, transform 0.3s;
    }
    #backToTop.visible { opacity: 1; pointer-events: auto; }
    #backToTop:hover { transform: translateY(-3px); background: var(--primary-hover); }
  `;
  document.head.appendChild(style);

  window.addEventListener('scroll', () => {
    btn.classList.toggle('visible', window.scrollY > 400);
  }, { passive: true });

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();
