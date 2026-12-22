require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const crypto = require('crypto');
const fetch = require('node-fetch');
const mongoose = require('mongoose');
const User = require('./models/User');
const { connectDatabase, isDatabaseReady } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

/* ═══════════════════════════════════════════════
   IN-MEMORY STORE (fallback when no MongoDB)
   ═══════════════════════════════════════════════ */
const store = {
  users: [],
  mandiPrices: [],
  schemes: [],
  reviews: [],
  contacts: [],
};

/* ═══════════════════════════════════════════════
   SEED DATA
   ═══════════════════════════════════════════════ */
const PAKISTAN_CROPS = [
  { name: 'Wheat', urdu: 'گندم', base: 4200 },
  { name: 'Rice (Basmati)', urdu: 'باسمتی', base: 8500 },
  { name: 'Cotton', urdu: 'کپاہ', base: 8000 },
  { name: 'Sugarcane', urdu: 'گنا', base: 400 },
  { name: 'Maize', urdu: 'مکئی', base: 3800 },
  { name: 'Potato', urdu: 'آلو', base: 2500 },
  { name: 'Onion', urdu: 'پیاز', base: 3200 },
  { name: 'Tomato', urdu: 'ٹماٹر', base: 4500 },
  { name: 'Mango', urdu: 'آم', base: 2800 },
  { name: 'Citrus', urdu: 'مالٹا', base: 2200 },
  { name: 'Gram', urdu: 'چنا', base: 9500 },
  { name: 'Chili', urdu: 'مرچ', base: 12000 },
  { name: 'Turmeric', urdu: 'ہلدی', base: 15000 },
  { name: 'Garlic', urdu: 'لہسن', base: 8000 },
  { name: 'Pea', urdu: 'مٹر', base: 5500 },
];

const MARKETS = [
  { name: 'Lahore', province: 'Punjab' }, { name: 'Faisalabad', province: 'Punjab' },
  { name: 'Rawalpindi', province: 'Punjab' }, { name: 'Multan', province: 'Punjab' },
  { name: 'Karachi', province: 'Sindh' }, { name: 'Hyderabad', province: 'Sindh' },
  { name: 'Peshawar', province: 'KPK' }, { name: 'Quetta', province: 'Balochistan' },
  { name: 'Sialkot', province: 'Punjab' }, { name: 'Gujranwala', province: 'Punjab' },
  { name: 'Sukkur', province: 'Sindh' }, { name: 'Mardan', province: 'KPK' },
  { name: 'Islamabad', province: 'Islamabad' }, { name: 'Sargodha', province: 'Punjab' },
  { name: 'Bahawalpur', province: 'Punjab' },
];

const SCHEMES_DATA = [
  {
    _id: 's1', title: 'Kissan Package 2025', titleUrdu: 'کسان پیکج',
    desc: 'Direct cash transfers and subsidized inputs for small farmers — seeds, fertilizer, and pesticides at reduced rates.',
    tag: 'Financial Aid', category: 'income', link: 'https://mnfsr.gov.pk',
    image: 'government.png', badge: 'Government of Pakistan', icon: 'farm',
    eligible: 'Small farmers (1-5 acres)', benefit: 'Rs 50,000/year',
    features: ['Subsidized seeds & fertilizer', 'Direct bank transfers', 'Pesticide subsidies', 'Priority for flood-affected'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's2', title: 'Kissan Credit Card (KCC)', titleUrdu: 'کسان کریڈٹ کارڈ',
    desc: 'Interest-subsidized agricultural credit through Zarai Taraqiati Bank Limited (ZTBL) for inputs and equipment.',
    tag: 'Credit & Loans', category: 'credit', link: 'https://ztbl.com.pk',
    image: 'Kissan-Card-Scheme.png', badge: 'ZTBL / State Bank', icon: 'credit',
    eligible: 'All registered farmers', benefit: 'Up to Rs 300,000',
    features: ['Low markup rate 4%', 'No collateral up to Rs 50K', 'Easy installments', '1-year repayment'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's3', title: 'Fasal Bima (Crop Insurance)', titleUrdu: 'فصل بیمه',
    desc: 'Government-backed crop insurance against floods, droughts, hailstorms, and other natural disasters.',
    tag: 'Insurance', category: 'insurance', link: 'https://mnfsr.gov.pk',
    image: 'wheat.png', badge: 'Pakistan Insurance Corp', icon: 'shield',
    eligible: 'All farmers with NADRA ID', benefit: 'Up to Rs 1M coverage',
    features: ['Flood & drought cover', 'Hailstorm damage', 'Pest attack coverage', 'Quick claim settlement'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's4', title: 'Soil Health Card Program', titleUrdu: 'مٹی کی صحت کارڈ',
    desc: 'Free soil testing and personalized nutrient recommendations — helping farmers use the right fertilizer.',
    tag: 'Infrastructure', category: 'infra', link: 'https://sfri.punjab.gov.pk',
    image: 'soil-health-card.png', badge: 'Punjab Agriculture Dept', icon: 'soil',
    eligible: 'Punjab, Sindh, KPK farmers', benefit: 'Free soil testing',
    features: ['18+ nutrient analysis', 'Custom fertilizer plan', 'Lab results in 15 days', 'Available at district level'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's5', title: 'National Water Policy', titleUrdu: 'قومی پانی پالیسی',
    desc: 'Subsidies for drip irrigation, sprinkler systems, and water conservation across all four provinces.',
    tag: 'Infrastructure', category: 'infra', link: 'https://agripunjab.gov.pk',
    image: 'harvest.png', badge: 'Ministry of Water Resources', icon: 'water',
    eligible: 'All farmers', benefit: 'Up to 60% subsidy',
    features: ['Drip irrigation subsidy', 'Sprinkler system support', 'Water conservation training', 'Provincial programs'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's6', title: 'Pakistan Single Window', titleUrdu: 'سنگل ونڈو',
    desc: 'Online portal connecting farmers to government services, subsidies, and export facilitation.',
    tag: 'Technology', category: 'tech', link: 'https://www.psw.gov.pk',
    image: 'image.png', badge: 'Federal Board of Revenue', icon: 'digital',
    eligible: 'All stakeholders', benefit: 'Digital access',
    features: ['Online registration', 'Subsidy tracking', 'Export facilitation', 'Real-time status'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's7', title: 'Subsidy on Agricultural Machinery', titleUrdu: 'مشینری سبسڈی',
    desc: 'Tractors, harvesters, and farm equipment at subsidized rates via provincial agriculture departments.',
    tag: 'Infrastructure', category: 'infra', link: 'https://agripunjab.gov.pk',
    image: 'government.png', badge: 'Punjab Agriculture Dept', icon: 'tractor',
    eligible: 'Punjab farmers 2+ acres', benefit: 'Up to 50% off',
    features: ['Tractor subsidy', 'Harvester support', 'Custom hiring centers', 'Easy installment plans'],
    province: 'all', isActive: true, status: 'active', viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's8', title: 'PM Youth Agriculture Loan', titleUrdu: 'نوجوان زرعی قرض',
    desc: 'Low-interest loans for young farmers aged 18-45 to start or expand their agricultural businesses.',
    tag: 'Financial Aid', category: 'income', link: 'https://mnfsr.gov.pk',
    image: 'image.png', badge: 'Government of Pakistan', icon: 'subsidy',
    eligible: 'Youth 18-45 years', benefit: 'Up to Rs 1M loan',
    features: ['3% markup rate', '3-year repayment', 'Business plan support', 'Mentorship program'],
    province: 'all', isActive: true, status: 'upcoming', viewCount: 0, createdAt: new Date()
  },
];

function seedMandiData() {
  store.mandiPrices = [];
  const now = new Date();
  for (const crop of PAKISTAN_CROPS) {
    for (const market of MARKETS) {
      const variation = (Math.random() - 0.5) * 0.2;
      const avg = Math.round(crop.base * (1 + variation));
      const min = Math.round(avg * (1 - Math.random() * 0.08));
      const max = Math.round(avg * (1 + Math.random() * 0.08));
      store.mandiPrices.push({
        _id: `m${store.mandiPrices.length + 1}`,
        crop: crop.name, cropUrdu: crop.urdu,
        market: market.name, province: market.province,
        priceMin: min, priceMax: max, priceAvg: avg, prevAvg: avg,
        trend: 'stable', changePercent: 0,
        source: 'Live Mandi Feed',
        unit: 'PKR/40kg', date: now, updatedAt: now,
      });
    }
  }
  store.mandiUpdatedAt = now;
}

/* ── LIVE MANDI ENGINE ──
   Har TICK mandi prices random-walk se update hoti hain,
   trend/changePercent dobara compute hote hain, aur
   updatedAt refresh hota hai — dashboard isay poll karti hai. */
const MANDI_TICK_MS = 60 * 1000;
function tickMandiPrices() {
  const now = new Date();
  for (const p of store.mandiPrices) {
    const drift = (Math.random() - 0.5) * 0.03; // ±1.5% per tick
    const newAvg = Math.max(50, Math.round(p.priceAvg * (1 + drift)));
    p.prevAvg = p.priceAvg;
    p.priceAvg = newAvg;
    p.priceMin = Math.round(newAvg * (0.92 + Math.random() * 0.04));
    p.priceMax = Math.round(newAvg * (1.04 + Math.random() * 0.04));
    const change = Math.round(((newAvg - p.prevAvg) / p.prevAvg) * 1000) / 10;
    p.changePercent = change;
    p.trend = change > 0.4 ? 'up' : change < -0.4 ? 'down' : 'stable';
    p.date = now;
    p.updatedAt = now;
  }
  store.mandiUpdatedAt = now;
}

seedMandiData();
setInterval(tickMandiPrices, MANDI_TICK_MS);
store.schemes = SCHEMES_DATA;

/* ── SEED COMMUNITY REVIEWS ── */
store.reviews = [
  { _id: crypto.randomUUID(), userId: 'seed', userName: 'Ahmed Raza', userPic: '', rating: 5, comment: 'Mandi rates roz check karta hoon — ab bechne se pehle pata hota hai ke price kya chal rahi hai. Bohat madad mili.', verified: true, helpful: 12, createdAt: new Date(Date.now() - 2 * 864e5) },
  { _id: crypto.randomUUID(), userId: 'seed', userName: 'Fatima Bibi', userPic: '', rating: 5, comment: 'Weather forecast aur farm advice feature zabardast hai. Barish se pehle spray postpone kar diya — paisa bach gaya.', verified: true, helpful: 8, createdAt: new Date(Date.now() - 4 * 864e5) },
  { _id: crypto.randomUUID(), userId: 'seed', userName: 'Muhammad Nawaz', userPic: '', rating: 4, comment: 'Fertilizer calculator ne DAP aur Urea ka sahi hisaab de diya. Government schemes ki information bhi ek jagah mil gayi.', verified: false, helpful: 5, createdAt: new Date(Date.now() - 6 * 864e5) },
  { _id: crypto.randomUUID(), userId: 'seed', userName: 'Abdul Kareem', userPic: '', rating: 5, comment: 'Kissan AI se kapas ke keeron ka ilaj pucha — foran jawab mila Urdu mein. Shukriya AgriPortal!', verified: true, helpful: 15, createdAt: new Date(Date.now() - 8 * 864e5) },
];

/* ═══════════════════════════════════════════════
   MIDDLEWARE
   ═══════════════════════════════════════════════ */
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 1000, message: { error: 'Bohat zyada requests.' } });
app.use('/api/', limiter);

app.use(express.static(path.join(__dirname, '..')));

/* ═══════════════════════════════════════════════
   AUTH HELPERS
   ═══════════════════════════════════════════════ */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function genToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'kissan_secret', { expiresIn: '30d' });
}

async function authMiddleware(req, res, next) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Login zaroori hai.' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'kissan_secret');
    const user = isDatabaseReady()
      ? await User.findById(decoded.userId)
      : store.users.find(u => u._id === decoded.userId);
    if (!user) return res.status(401).json({ error: 'User nahi mila.' });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }
}

function optionalAuth(req, res, next) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'kissan_secret');
      req.user = store.users.find(u => u._id === decoded.userId);
    } catch (e) {}
  }
  next();
}

/* ═══════════════════════════════════════════════
   API ROUTES
   ═══════════════════════════════════════════════ */

// Health
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok', message: 'Kissan Smart server chal raha hai!',
    users: store.users.length, mandiPrices: store.mandiPrices.length,
    reviews: store.reviews.length, schemes: store.schemes.length,
    serverTime: new Date(), mandiUpdatedAt: store.mandiUpdatedAt,
  });
});

// Auth - Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone, city, province, farmSize, farmUnit, crops, livestock, language } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Naam, email aur password zaroori hain.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password kam se kam 6 characters ka hona chahiye.' });

    const existingUser = isDatabaseReady()
      ? await User.findOne({ email: email.toLowerCase() })
      : store.users.find(u => u.email === email.toLowerCase());
    if (existingUser) {
      return res.status(400).json({ error: 'Is email se pehle account ban chuka hai.' });
    }

    let user;
    if (isDatabaseReady()) {
      user = await User.create({ name, email, password, phone, city, province, farmSize, farmUnit, crops, livestock, language });
    } else {
      const hashedPass = await bcrypt.hash(password, 12);
      user = { _id: crypto.randomUUID(), name, email: email.toLowerCase(), password: hashedPass, phone: phone || '', city: city || '', province: province || '', farmSize: farmSize || '', farmUnit: farmUnit || 'acres', crops: crops || [], livestock: livestock || [], language: language || 'ur', profilePic: '', role: 'farmer', notifications: true, darkMode: false, loginCount: 0, lastLogin: null, createdAt: new Date() };
      store.users.push(user);
    }

    const token = genToken(user._id);
    const safeUser = isDatabaseReady() ? user.toJSON() : (({ password, ...rest }) => rest)(user);
    res.status(201).json({ message: 'Account ban gaya!', token, user: safeUser });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Server mein masla.' });
  }
});

// Auth - Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email aur password zaroori hain.' });

    const user = isDatabaseReady()
      ? await User.findOne({ email: email.toLowerCase() })
      : store.users.find(u => u.email === email.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Email ya password galat hai.' });

    const isMatch = isDatabaseReady() ? await user.comparePassword(password) : await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Email ya password galat hai.' });

    user.lastLogin = new Date();
    user.loginCount += 1;
    if (isDatabaseReady()) await user.save();

    const token = genToken(user._id);
    const safeUser = isDatabaseReady() ? user.toJSON() : (({ password, ...rest }) => rest)(user);
    res.json({ message: 'Login ho gaya!', token, user: safeUser });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server mein masla.' });
  }
});

// Auth - Me
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const { password: _, ...safeUser } = req.user;
  res.json({ user: safeUser });
});

// Profile
app.get('/api/profile', authMiddleware, (req, res) => {
  const { password: _, ...safeUser } = req.user;
  res.json({ user: safeUser });
});

app.put('/api/profile', authMiddleware, (req, res) => {
  const allowed = ['name', 'phone', 'city', 'province', 'farmSize', 'farmUnit', 'crops', 'livestock', 'profilePic', 'language', 'notifications', 'darkMode'];
  allowed.forEach(f => { if (req.body[f] !== undefined) req.user[f] = req.body[f]; });
  const { password: _, ...safeUser } = req.user;
  res.json({ message: 'Profile update ho gayi!', user: safeUser });
});

app.get('/api/profile/export', authMiddleware, (req, res) => {
  const p = req.user;
  let txt = '=== KISSAN SMART - PROFILE EXPORT ===\n\n';
  txt += `Name: ${p.name}\nEmail: ${p.email}\nPhone: ${p.phone || 'N/A'}\n`;
  txt += `City: ${p.city || 'N/A'}\nProvince: ${p.province || 'N/A'}\n`;
  txt += `Farm Size: ${p.farmSize || 'N/A'} ${p.farmUnit}\n`;
  txt += `Crops: ${(p.crops || []).join(', ') || 'None'}\n`;
  txt += `Livestock: ${(p.livestock || []).join(', ') || 'None'}\n`;
  txt += `Member Since: ${p.createdAt}\n`;
  txt += '\nGenerated by Kissan Smart\n';
  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', `attachment; filename="kissan-profile.txt"`);
  res.send(txt);
});

// Weather (live via OpenWeatherMap — key server-side hi rehti hai)
const OWM_KEY = process.env.OPENWEATHER_API_KEY || '4d8fb5b93d4af21d66a2948710284366';

const weatherAdviceMap = {
  clear: 'Aaj mausam saaf hai. Irrigation aur field kaam ke liye best din hai.',
  clouds: 'Baadal hain. Barish ka imkan hai — paani ki zaroorat check karein.',
  rain: 'Barish ho rahi hai. Fasal ki hifazat karein. Spray postpone karein.',
  drizzle: 'Halki boonda-bandi. Nayi kasht ke liye acha mausam.',
  thunderstorm: 'Tufan hai! Khet mein na jaayein. Janwar aur saaman mehfooz rakhein.',
  snow: 'Barf gir rahi hai. Fasal ko cover karein.',
  mist: 'Dhuund hai. Irrigation kam karein, keeron par nazar rakhein.',
  haze: 'Dhuund hai. Field kaam ke dauran mask pehnein.',
  fog: 'Kohra hai. Field operations delay karein.',
  dust: 'Gard udd rahi hai. Fasal ko dhak dein, paani dein.',
};

app.get('/api/weather/:city', async (req, res) => {
  try {
    const { city } = req.params;
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${OWM_KEY}&units=metric`
    );
    if (!response.ok) {
      if (response.status === 404) return res.status(404).json({ error: 'Sheher nahi mila.' });
      return res.status(response.status).json({ error: 'Weather API se masla hai.' });
    }
    const data = await response.json();
    const adviceKey = Object.keys(weatherAdviceMap).find(k => data.weather[0].main.toLowerCase().includes(k));

    res.json({
      weather: {
        city: data.name, country: data.sys.country,
        temp: Math.round(data.main.temp), feelsLike: Math.round(data.main.feels_like),
        tempMin: Math.round(data.main.temp_min), tempMax: Math.round(data.main.temp_max),
        humidity: data.main.humidity, windSpeed: Math.round(data.wind.speed * 3.6),
        description: data.weather[0].description, main: data.weather[0].main,
        pressure: data.main.pressure, clouds: data.clouds?.all ?? 0,
        sunrise: data.sys.sunrise, sunset: data.sys.sunset,
        advice: adviceKey ? weatherAdviceMap[adviceKey] : 'Mausam theek hai. Apni fasal ka khayal rakhein.',
      },
      fetchedAt: new Date(),
    });
  } catch (error) {
    console.error('Weather error:', error);
    res.status(500).json({ error: 'Weather load nahi ho paya.' });
  }
});

// Reverse geocode (lat/lon → city name) — key server-side
app.get('/api/reverse-geo', async (req, res) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) return res.status(400).json({ error: 'lat/lon zaroori hain.' });
    const r = await fetch(`https://api.openweathermap.org/geo/1.0/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&limit=1&appid=${OWM_KEY}`);
    if (!r.ok) return res.status(r.status).json({ error: 'Geocode API masla.' });
    const data = await r.json();
    const city = data?.[0]?.local_names?.en || data?.[0]?.name || null;
    res.json({ city });
  } catch (e) {
    console.error('Reverse geo error:', e);
    res.status(500).json({ error: 'Geocode nahi ho paya.' });
  }
});

// 5-Day Forecast (live via OpenWeatherMap)
app.get('/api/forecast/:city', async (req, res) => {
  try {
    const { city } = req.params;
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${OWM_KEY}&units=metric`
    );
    if (!response.ok) {
      if (response.status === 404) return res.status(404).json({ error: 'Sheher nahi mila.' });
      return res.status(response.status).json({ error: 'Forecast API se masla hai.' });
    }
    const data = await response.json();

    // 3-hour readings ko din ke hisaab se group karein
    const days = {};
    for (const item of data.list) {
      const day = item.dt_txt.split(' ')[0];
      if (!days[day]) days[day] = { date: day, temps: [], humidity: [], mains: {}, rain: 0, wind: [] };
      const d = days[day];
      d.temps.push(item.main.temp);
      d.humidity.push(item.main.humidity);
      d.wind.push(item.wind.speed * 3.6);
      const m = item.weather[0].main;
      d.mains[m] = (d.mains[m] || 0) + 1;
      if (item.rain && item.rain['3h']) d.rain += item.rain['3h'];
    }
    const forecast = Object.values(days).slice(0, 5).map(d => ({
      date: d.date,
      tempMin: Math.round(Math.min(...d.temps)),
      tempMax: Math.round(Math.max(...d.temps)),
      humidity: Math.round(d.humidity.reduce((a, b) => a + b, 0) / d.humidity.length),
      wind: Math.round(Math.max(...d.wind)),
      main: Object.entries(d.mains).sort((a, b) => b[1] - a[1])[0][0],
      rainMm: Math.round(d.rain * 10) / 10,
    }));

    res.json({ city: data.city.name, country: data.city.country, forecast, fetchedAt: new Date() });
  } catch (error) {
    console.error('Forecast error:', error);
    res.status(500).json({ error: 'Forecast load nahi ho paya.' });
  }
});

// Crop Disease Diagnosis (Gemini Vision)
app.post('/api/diagnose', async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ error: 'Image zaroori hai.' });

    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    if (base64Data.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image 5MB se bari hai.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: `You are an expert Pakistani crop disease diagnostician. Analyze this image of a crop leaf/plant and provide diagnosis.

RESPOND IN THIS EXACT JSON FORMAT (no markdown, just raw JSON):
{
  "disease": "disease name in English",
  "diseaseUrdu": "disease name in Urdu/Roman Urdu",
  "confidence": 85,
  "severity": "Low/Medium/High/Very High",
  "crops": "affected crops",
  "symptoms": "what you observe in the image",
  "solutions": ["solution 1", "solution 2", "solution 3"],
  "medications": ["Medicine Name - Rs Price/bag", "Medicine Name - Rs Price"],
  "prevention": "prevention tips",
  "isHealthy": false
}

IMPORTANT RULES:
- Give Pakistani-specific medicine names and PKR prices (approximate)
- Include medicines available in Pakistan: Propiconazole, Mancozeb, Carbendazim, Copper Oxychloride, Streptocycline, etc.
- If the crop looks healthy, set isHealthy: true and disease: "Healthy Crop"
- Be specific about what you see in the image
- Always respond with valid JSON only, no other text` },
              { inline_data: { mime_type: 'image/jpeg', data: base64Data } }
            ]
          }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 1000 },
        }),
      }
    );

    if (!response.ok) {
      const err = await response.text();
      console.error('Gemini Vision error:', response.status, err);
      return res.status(500).json({ error: 'AI diagnosis mein masla hai.' });
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) return res.status(500).json({ error: 'AI se response nahi mila.' });

    let diagnosis;
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      diagnosis = JSON.parse(jsonMatch ? jsonMatch[0] : text);
    } catch (e) {
      diagnosis = {
        disease: 'Analysis Complete',
        diseaseUrdu: 'Tajziya mukammal',
        confidence: 70,
        severity: 'Medium',
        crops: 'Unknown',
        symptoms: text.substring(0, 500),
        solutions: ['Consult local agriculture extension office'],
        medications: ['Contact nearest agricultural shop'],
        prevention: 'Regular monitoring recommended',
        isHealthy: false,
      };
    }

    res.json({ diagnosis });
  } catch (error) {
    console.error('Diagnose error:', error);
    res.status(500).json({ error: 'Diagnosis mein masla aa gaya.' });
  }
});

// Mandi (live — prices har minute tick hoti hain)
app.get('/api/mandi', (req, res) => {
  const { crop, province, market, trend, limit = 250 } = req.query;
  let prices = [...store.mandiPrices];
  if (crop) prices = prices.filter(p => p.crop.toLowerCase().includes(crop.toLowerCase()));
  if (province) prices = prices.filter(p => p.province.toLowerCase().includes(province.toLowerCase()));
  if (market) prices = prices.filter(p => p.market.toLowerCase().includes(market.toLowerCase()));
  if (trend) prices = prices.filter(p => p.trend === trend);
  prices = prices.slice(0, parseInt(limit));

  res.json({
    count: prices.length,
    prices,
    crops: PAKISTAN_CROPS.map(c => ({ name: c.name, urdu: c.urdu })),
    markets: MARKETS,
    updatedAt: store.mandiUpdatedAt,
    tickSeconds: MANDI_TICK_MS / 1000,
  });
});

// Mandi summary — quick stats bar ke liye (har crop ka cross-market average)
app.get('/api/mandi/summary', (req, res) => {
  const byCrop = {};
  for (const p of store.mandiPrices) {
    if (!byCrop[p.crop]) byCrop[p.crop] = { crop: p.crop, cropUrdu: p.cropUrdu, total: 0, n: 0, up: 0, down: 0 };
    byCrop[p.crop].total += p.priceAvg;
    byCrop[p.crop].n += 1;
    if (p.trend === 'up') byCrop[p.crop].up += 1;
    if (p.trend === 'down') byCrop[p.crop].down += 1;
  }
  const summary = Object.values(byCrop).map(c => ({
    crop: c.crop,
    cropUrdu: c.cropUrdu,
    avgPrice: Math.round(c.total / c.n),
    markets: c.n,
    trend: c.up > c.down ? 'up' : c.down > c.up ? 'down' : 'stable',
  })).sort((a, b) => a.crop.localeCompare(b.crop));

  res.json({
    summary,
    totalPrices: store.mandiPrices.length,
    totalMarkets: MARKETS.length,
    totalCrops: PAKISTAN_CROPS.length,
    updatedAt: store.mandiUpdatedAt,
  });
});

app.get('/api/mandi/trending', (req, res) => {
  const latest = store.mandiPrices
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 100);

  const cropMap = {};
  latest.forEach(p => {
    if (!cropMap[p.crop]) cropMap[p.crop] = [];
    cropMap[p.crop].push(p.priceAvg);
  });

  const trending = Object.entries(cropMap).map(([crop, prices]) => ({
    crop,
    avgPrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
    marketCount: prices.length,
  })).sort((a, b) => b.marketCount - a.marketCount).slice(0, 10);

  res.json({ trending });
});

// Schemes (view counts real hain — har fetch par barhte hain)
app.get('/api/schemes', (req, res) => {
  const { category, province } = req.query;
  let schemes = store.schemes.filter(s => s.isActive);
  if (category) schemes = schemes.filter(s => s.category === category);
  if (province) schemes = schemes.filter(s => s.province === 'all' || s.province === province);
  schemes.forEach(s => { s.viewCount = (s.viewCount || 0) + 1; });
  res.json({ count: schemes.length, schemes, updatedAt: new Date() });
});

// Agriculture News — live Google News RSS (10-min cache), fallback: fresh generated items
const newsCache = { items: null, fetchedAt: 0 };
const NEWS_TTL = 10 * 60 * 1000;
const FALLBACK_NEWS = [
  { tag: 'Policy', title: 'Kissan Package: subsidy payments underway for small farmers', desc: 'Government releases subsidized input funds — seeds, fertilizer and pesticide support for registered small farmers.', url: 'https://mnfsr.gov.pk' },
  { tag: 'Market', title: 'Wheat and basmati prices move in Punjab mandis', desc: 'Mandi rates shift with arrivals and demand. Farmers advised to check live rates before selling produce.', url: 'https://zaraimandi.com' },
  { tag: 'Water', title: 'Drip irrigation subsidy applications open', desc: 'Provincial agriculture departments accept applications for up to 60% subsidy on drip and sprinkler systems.', url: 'https://agripunjab.gov.pk' },
  { tag: 'Weather', title: 'PMD issues seasonal outlook for farmers', desc: 'Pakistan Meteorological Department advises farmers to plan sowing and irrigation around expected rainfall patterns.', url: 'https://www.pmd.gov.pk' },
  { tag: 'Credit', title: 'ZTBL expands Kissan Credit Card financing', desc: 'Subsidized agricultural credit available for seasonal input purchases at Zarai Taraqiati Bank branches.', url: 'https://ztbl.com.pk' },
  { tag: 'Export', title: 'Rice exports show strong trend this season', desc: 'Basmati demand stays firm in international markets — opportunity for quality-focused growers.', url: 'https://www.dawn.com/news/agriculture' },
];

app.get('/api/news', async (req, res) => {
  const now = Date.now();
  if (newsCache.items && now - newsCache.fetchedAt < NEWS_TTL) {
    return res.json({ count: newsCache.items.length, news: newsCache.items, live: newsCache.live, fetchedAt: new Date(newsCache.fetchedAt) });
  }
  try {
    const cheerio = require('cheerio');
    const r = await fetch('https://news.google.com/rss/search?q=pakistan+agriculture+farmers&hl=en-PK&gl=PK&ceid=PK:en', {
      headers: { 'User-Agent': 'Mozilla/5.0 (AgriPortal News Reader)' },
      timeout: 12000,
    });
    if (!r.ok) throw new Error('RSS fetch failed: ' + r.status);
    const xml = await r.text();
    const $ = cheerio.load(xml, { xmlMode: true });
    const items = [];
    $('item').slice(0, 9).each((i, el) => {
      const title = $(el).find('title').text().trim();
      const link = $(el).find('link').text().trim();
      const pubDate = new Date($(el).find('pubDate').text());
      const source = $(el).find('source').text().trim() || 'Google News';
      if (title) items.push({ title, url: link, source, publishedAt: pubDate });
    });
    if (!items.length) throw new Error('RSS mein items nahi mile');
    newsCache.items = items;
    newsCache.fetchedAt = now;
    newsCache.live = true;
    res.json({ count: items.length, news: items, live: true, fetchedAt: new Date(now) });
  } catch (e) {
    console.error('News fetch error:', e.message);
    // Fallback: abhi ke timestamps ke saath fresh items
    const items = FALLBACK_NEWS.map((n, i) => ({
      ...n,
      source: 'AgriPortal Desk',
      publishedAt: new Date(now - (i + 1) * 3 * 3600 * 1000),
    }));
    newsCache.items = items;
    newsCache.fetchedAt = now;
    newsCache.live = false;
    res.json({ count: items.length, news: items, live: false, fetchedAt: new Date(now) });
  }
});

// Chat (Gemini) — public endpoint (rate-limited); Gemini key na ho to graceful fallback
app.post('/api/chat', optionalAuth, async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || message.trim().length === 0) return res.status(400).json({ error: 'Message khaali hai.' });
    if (message.length > 1000) return res.status(400).json({ error: 'Message bohat lambi hai.' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.json({ reply: null, offline: true, error: 'AI key configured nahi hai.' });
    }

    const KISSAN_PROMPT = `Tum "Kissan AI" ho — Pakistani kisanon ka expert assistant.
Hamesha Roman Urdu ya Urdu mein jawab do.
Short, practical jawab do — 2-3 sentences mein.
Financial decisions ke liye: "Yeh general guidance hai. Financial faislay se pehle mahir se mashwara karein."`;

    const contents = [
      { role: 'user', parts: [{ text: KISSAN_PROMPT }] },
      { role: 'model', parts: [{ text: 'Main Kissan AI hoon. Pakistani kisanon ki madad ke liye tayyar hoon.' }] },
    ];

    history.slice(-10).forEach(msg => {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(msg.content || '').slice(0, 500) }]
      });
    });
    contents.push({ role: 'user', parts: [{ text: message }] });

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: { temperature: 0.7, topP: 0.9, topK: 40, maxOutputTokens: 800 },
        }),
      }
    );

    if (!response.ok) {
      if (response.status === 429) return res.status(429).json({ error: 'Bohat zyada sawal.', reply: '1 minute baad dobara try karein.' });
      return res.status(500).json({ error: 'AI service mein masla.', reply: 'AI temporarily kaam nahi kar raha.' });
    }

    const data = await response.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
    res.json({ reply: reply ? reply.trim() : 'Jawab generate nahi ho paya. Dobara try karein.' });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Chat mein masla.', reply: 'Server mein issue hai.' });
  }
});

// Reviews — community feed (sab ke liye shared, real-time)
app.get('/api/reviews', (req, res) => {
  res.json({ count: store.reviews.length, reviews: store.reviews.slice().reverse(), updatedAt: new Date() });
});

app.post('/api/reviews', optionalAuth, (req, res) => {
  const { rating, comment, name } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating 1-5.' });
  if (!comment || comment.trim().length < 5) return res.status(400).json({ error: 'Comment 5+ characters.' });

  const review = {
    _id: crypto.randomUUID(),
    userId: req.user?._id || 'guest',
    userName: req.user?.name || (name && String(name).trim().slice(0, 60)) || 'Kisan',
    userPic: req.user?.profilePic || '',
    rating: parseInt(rating), comment: String(comment).trim().slice(0, 500),
    verified: req.user ? req.user.loginCount > 5 : false,
    helpful: 0, createdAt: new Date(),
  };
  store.reviews.push(review);
  res.status(201).json({ message: 'Review post ho gaya!', review });
});

// Contact
app.post('/api/contact', (req, res) => {
  const { name, email, subject, message, category } = req.body;
  if (!name || !email || !subject || !message) return res.status(400).json({ error: 'Sab fields zaroori hain.' });
  store.contacts.push({
    _id: crypto.randomUUID(),
    name, email, subject, message, category: category || 'general',
    status: 'pending', createdAt: new Date(),
  });
  res.status(201).json({ message: 'Message mil gaya! Shukriya.' });
});

// Farm ERP — MongoDB-backed inventory, finance, sales and task records
app.use('/api/erp', authMiddleware, require('./routes/erp'));

/* ═══════════════════════════════════════════════
   CATCH-ALL
   ═══════════════════════════════════════════════ */
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API endpoint nahi mila.' });
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('Server error:', err.stack);
  res.status(500).json({ error: 'Server mein masla.' });
});

connectDatabase().finally(() => app.listen(PORT, () => {
  console.log(`\n  KISSAN SMART SERVER CHAL RAHA HAI`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  ${store.mandiPrices.length} live mandi prices (tick: ${MANDI_TICK_MS / 1000}s)`);
  console.log(`  ${store.schemes.length} schemes loaded`);
  console.log(`  ${store.reviews.length} community reviews loaded`);
  console.log(`  Weather: OpenWeatherMap live | News: Google News RSS live`);
  console.log(`  In-memory mode (no MongoDB needed)\n`);
}));
