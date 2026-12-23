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
const { getLiveMandiPrices } = require('./services/liveMandi');

const app = express();
const PORT = process.env.PORT || 3001;
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV !== 'production') process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
}
const production = process.env.NODE_ENV === 'production';
function publicUser(user) {
  if (typeof user.toJSON === 'function') return user.toJSON();
  const { password, ...safe } = user;
  return safe;
}
function requirePersistentStorage(res) {
  if (!production || isDatabaseReady()) return true;
  res.status(503).json({ error: 'Persistent storage unavailable. Configure MONGODB_URI on the backend.' });
  return false;
}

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
  { name: 'Wheat', urdu: 'گندم' }, { name: 'Rice (Basmati)', urdu: 'باسمتی' },
  { name: 'Cotton', urdu: 'کپاہ' }, { name: 'Sugarcane', urdu: 'گنا' },
  { name: 'Maize', urdu: 'مکئی' }, { name: 'Potato', urdu: 'آلو' },
  { name: 'Onion', urdu: 'پیاز' }, { name: 'Tomato', urdu: 'ٹماٹر' },
  { name: 'Mango', urdu: 'آم' }, { name: 'Citrus', urdu: 'مالٹا' },
  { name: 'Gram', urdu: 'چنا' }, { name: 'Chili', urdu: 'مرچ' },
  { name: 'Turmeric', urdu: 'ہلدی' }, { name: 'Garlic', urdu: 'لہسن' },
  { name: 'Pea', urdu: 'مٹر' },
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
  { _id:'s1',title:'Kissan Package',desc:'Subsidized agricultural inputs and support for eligible small farmers.',tag:'Financial Aid',category:'income',link:'https://mnfsr.gov.pk',badge:'Government of Pakistan',icon:'farm',eligible:'Verify current eligibility with MNFSR',benefit:'Current benefit varies by announced package',features:['Official registration required','Eligibility varies by active package'],isActive:true,status:'active' },
  { _id:'s2',title:'Kissan Credit Card',desc:'Agricultural credit information through participating Pakistani banks.',tag:'Credit & Loans',category:'credit',link:'https://ztbl.com.pk',badge:'ZTBL',icon:'credit',eligible:'Subject to bank eligibility',benefit:'Terms confirmed by participating bank',features:['Agricultural financing','Bank verification required'],isActive:true,status:'active' },
  { _id:'s3',title:'Crop Insurance Information',desc:'Crop insurance information and participating-bank guidance.',tag:'Insurance',category:'insurance',link:'https://mnfsr.gov.pk',badge:'Government information',icon:'shield',eligible:'Varies by crop, province and lender',benefit:'Coverage varies by current policy',features:['Confirm current participating crops','Confirm terms before enrollment'],isActive:true,status:'active' },
  { _id:'s4',title:'Soil Testing Services',desc:'Soil testing and nutrient guidance from provincial agriculture departments.',tag:'Infrastructure',category:'infra',link:'https://agripunjab.gov.pk',badge:'Punjab Agriculture Department',icon:'soil',eligible:'Contact the nearest agriculture office',benefit:'Service availability varies by district',features:['Soil analysis','Nutrient guidance'],isActive:true,status:'active' },
  { _id:'s5',title:'High-Efficiency Irrigation Support',desc:'Provincial information for drip and sprinkler irrigation support.',tag:'Infrastructure',category:'infra',link:'https://agripunjab.gov.pk',badge:'Punjab Agriculture Department',icon:'water',eligible:'Verify current project criteria',benefit:'Subsidy varies by active project',features:['Drip irrigation information','Water conservation guidance'],isActive:true,status:'active' },
  { _id:'s6',title:'Pakistan Single Window',desc:'Official digital trade and export facilitation services.',tag:'Technology',category:'tech',link:'https://www.psw.gov.pk',badge:'Pakistan Single Window',icon:'digital',eligible:'Traders and registered stakeholders',benefit:'Digital trade facilitation',features:['Online services','Export facilitation'],isActive:true,status:'active' },
  { _id:'s7',title:'Agricultural Machinery Programs',desc:'Provincial machinery and mechanization program information.',tag:'Infrastructure',category:'infra',link:'https://agripunjab.gov.pk',badge:'Punjab Agriculture Department',icon:'tractor',eligible:'Depends on current provincial program',benefit:'Verify active subsidy with department',features:['Mechanization information','Official application guidance'],isActive:true,status:'active' },
  { _id:'s8',title:'PM Youth Business & Agriculture Loan',desc:'Official youth business and agriculture financing information.',tag:'Financial Aid',category:'income',link:'https://pmyp.gov.pk',badge:'Prime Minister Youth Programme',icon:'subsidy',eligible:'Check current official criteria',benefit:'Financing terms shown on official portal',features:['Online eligibility information','Official application portal'],isActive:true,status:'active' },
];

function seedMandiData() {
  // Prices must only come from a verified live source. Never seed fabricated rates.
  store.mandiPrices = [];
  store.mandiUpdatedAt = null;
}

/* Mandi prices are fetched from the verified provider on request and cached briefly. */

seedMandiData();
store.schemes = SCHEMES_DATA;

/* ── SEED COMMUNITY REVIEWS ── */
store.reviews = [];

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

// API-only service; never expose backend files or environment configuration.
app.set('trust proxy', 1);
// In serverless deployment, public routes remain available even if a secret is
// missing. Authentication must fail closed rather than using a default key.
app.use(['/api/auth', '/api/profile', '/api/erp'], (req,res,next) => {
  if (!process.env.JWT_SECRET) return res.status(503).json({error:'JWT_SECRET is missing on the API server.'});
  if (production && !isDatabaseReady()) return res.status(503).json({error:'MongoDB is unavailable. Configure MONGODB_URI on the API server.'});
  next();
});

/* ═══════════════════════════════════════════════
   AUTH HELPERS
   ═══════════════════════════════════════════════ */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function genToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

async function authMiddleware(req, res, next) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Login zaroori hai.' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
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

async function optionalAuth(req, res, next) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = isDatabaseReady() ? await User.findById(decoded.userId) : store.users.find(u => u._id === decoded.userId);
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
    status: 'ok', message: 'Kissan Smart server chal raha hai!', database: isDatabaseReady() ? 'connected' : 'unavailable', authReady: Boolean(process.env.JWT_SECRET && (!production || isDatabaseReady())),
    users: store.users.length, mandiPrices: store.mandiPrices.length,
    reviews: store.reviews.length, schemes: store.schemes.length,
    serverTime: new Date(), mandiUpdatedAt: store.mandiUpdatedAt,
  });
});

// Auth - Register
app.post('/api/auth/register', async (req, res) => {
  try {
    if (!requirePersistentStorage(res)) return;
    const { name, email, password, phone, city, province, farmSize, farmUnit, crops, livestock, language } = req.body;
    if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string') return res.status(400).json({ error: 'Naam, email aur password zaroori hain.' });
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
    if (!requirePersistentStorage(res)) return;
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) return res.status(400).json({ error: 'Email aur password zaroori hain.' });

    const user = isDatabaseReady()
      ? await User.findOne({ email: email.toLowerCase() })
      : store.users.find(u => u.email === email.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Email ya password galat hai.' });

    const isMatch = isDatabaseReady() ? await user.comparePassword(password) : await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Email ya password galat hai.' });

    user.lastLogin = new Date();
    user.loginCount = (user.loginCount || 0) + 1;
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
  res.json({ user: publicUser(req.user) });
});

// Profile
app.get('/api/profile', authMiddleware, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.put('/api/profile', authMiddleware, async (req, res, next) => {
  try {
  const allowed = ['name', 'phone', 'city', 'province', 'farmSize', 'farmUnit', 'crops', 'livestock', 'profilePic', 'language', 'notifications', 'darkMode'];
  allowed.forEach(f => { if (req.body[f] !== undefined) req.user[f] = req.body[f]; });
  if (isDatabaseReady()) await req.user.save();
  res.json({ message: 'Profile update ho gayi!', user: publicUser(req.user) });
  } catch (error) { next(error); }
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
const OWM_KEY = process.env.OPENWEATHER_API_KEY;

async function openMeteoWeather(city) {
  const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.replace(/,\s*Pakistan$/i, ''))}&count=1&countryCode=PK&language=en&format=json`, { timeout: 15000 });
  if (!geoResponse.ok) throw Object.assign(new Error('Weather location service unavailable.'), {status:502});
  const geo = await geoResponse.json();
  const place = geo.results?.[0];
  if (!place) throw Object.assign(new Error('Sheher nahi mila.'), { status:404 });
  const current = 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m';
  const daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum';
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=${current}&daily=${daily}&timezone=auto&forecast_days=5`, { timeout: 15000 });
  if (!response.ok) throw Object.assign(new Error('Weather forecast service unavailable.'), {status:502});
  const data = await response.json();
  if (!data.current || !data.daily) throw Object.assign(new Error('Incomplete weather data.'), {status:502});
  return { place, data };
}

function weatherInfo(code) {
  if (code === 0) return ['Clear','clear sky'];
  if (code <= 3) return ['Clouds','partly cloudy'];
  if (code === 45 || code === 48) return ['Fog','foggy'];
  if (code >= 51 && code <= 57) return ['Drizzle','drizzle'];
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return ['Rain','rain'];
  if (code >= 95) return ['Thunderstorm','thunderstorm'];
  return ['Clouds','mixed weather'];
}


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

async function sendOpenMeteoCurrent(city, res) {
    const { place, data } = await openMeteoWeather(city);
    const current = data.current, info = weatherInfo(current.weather_code);
    return res.json({weather:{city:place.name,country:place.country_code || 'PK',temp:Math.round(current.temperature_2m),feelsLike:Math.round(current.apparent_temperature),tempMin:Math.round(data.daily.temperature_2m_min[0]),tempMax:Math.round(data.daily.temperature_2m_max[0]),humidity:current.relative_humidity_2m,windSpeed:Math.round(current.wind_speed_10m),description:info[1],main:info[0],clouds:current.cloud_cover,advice:'Mausam ko dekh kar irrigation aur spray plan karein.'},fetchedAt:new Date()});
}

app.get('/api/weather/:city', async (req, res) => {
  try {
    const { city } = req.params;
    if (!OWM_KEY) return await sendOpenMeteoCurrent(req.params.city, res);
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${OWM_KEY}&units=metric`, { timeout: 10000 }
    );
    if (!response.ok) return await sendOpenMeteoCurrent(req.params.city, res);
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
    if (OWM_KEY && !res.headersSent) {
      try { return await sendOpenMeteoCurrent(req.params.city, res); } catch (fallbackError) { error = fallbackError; }
    }
    console.error('weather unavailable:', error.status || 'network error');
    if (!res.headersSent) res.status(error.status || 502).json({error:error.status ? error.message : 'Weather load nahi ho paya.'});
  }
});

// Reverse geocode (lat/lon → city name) — key server-side
app.get('/api/reverse-geo', async (req, res) => {
  try {
    const { lat, lon } = req.query;
    if (!OWM_KEY) return res.status(503).json({ error: 'Reverse geocoding requires OPENWEATHER_API_KEY.' });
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
async function sendOpenMeteoForecast(city, res) {
    const { place, data } = await openMeteoWeather(city);
    const forecast = data.daily.time.map((date,i)=>({date,tempMin:Math.round(data.daily.temperature_2m_min[i]),tempMax:Math.round(data.daily.temperature_2m_max[i]),humidity:data.current.relative_humidity_2m,main:weatherInfo(data.daily.weather_code[i])[0],rainMm:data.daily.precipitation_sum[i] || 0}));
    return res.json({city:place.name,country:place.country_code || 'PK',forecast,fetchedAt:new Date()});
}

app.get('/api/forecast/:city', async (req, res) => {
  try {
    const { city } = req.params;
    if (!OWM_KEY) return await sendOpenMeteoForecast(req.params.city, res);
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${OWM_KEY}&units=metric`, { timeout: 10000 }
    );
    if (!response.ok) return await sendOpenMeteoForecast(req.params.city, res);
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
    if (OWM_KEY && !res.headersSent) {
      try { return await sendOpenMeteoForecast(req.params.city, res); } catch (fallbackError) { error = fallbackError; }
    }
    console.error('forecast unavailable:', error.status || 'network error');
    if (!res.headersSent) res.status(error.status || 502).json({error:error.status ? error.message : 'Forecast load nahi ho paya.'});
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
    if (!apiKey) return res.status(503).json({ error: 'Crop diagnosis model is not configured.' });
    const visionModel = process.env.GEMINI_VISION_MODEL || 'gemini-2.0-flash';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(visionModel)}:generateContent?key=${apiKey}`,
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
  "medications": ["Active ingredient or treatment option", "Second treatment option if justified"],
  "prevention": "prevention tips",
  "isHealthy": false
}

IMPORTANT RULES:
- Never invent medicine prices, confidence, symptoms, or a diagnosis
- If the image is unclear or not a crop, set disease to "Inconclusive" and confidence below 40
- Recommend laboratory/agriculture-extension confirmation for serious cases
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
      return res.status(502).json({ error: 'The vision model did not return a verifiable diagnosis. Please retry with a clear photo.' });
    }
    if (!diagnosis.disease || !Number.isFinite(Number(diagnosis.confidence))) {
      return res.status(502).json({ error: 'The vision model response was incomplete. No diagnosis has been shown.' });
    }
    res.json({ diagnosis, model: visionModel, analyzedAt: new Date(), disclaimer: 'AI screening is not a laboratory diagnosis. Confirm serious cases with an agriculture extension specialist.' });
  } catch (error) {
    console.error('Diagnose error:', error);
    res.status(500).json({ error: 'Diagnosis mein masla aa gaya.' });
  }
});

// Published quotations, with a durable shared provider cache.
function mandiMetadata(feed) {
  const { rows, fetchedAt, ...meta } = feed;
  return { ...meta, updatedAt: new Date(fetchedAt), simulated: false };
}
function mandiError(res, error, field) {
  const retry = error.nextRetryAt || null;
  if (retry) res.set('Retry-After', String(Math.max(1, Math.ceil((+new Date(retry) - Date.now()) / 1000))));
  res.status(error.status || 503).json({
    error: error.status ? error.message : 'Published mandi rates temporarily unavailable.',
    [field]: [], live: false, simulated: false, nextRetryAt: retry,
  });
}
app.get('/api/mandi', async (req, res) => {
  try {
    const feed = await getLiveMandiPrices(req.query);
    const prices = feed.rows.slice(0, Math.max(1, Math.min(Number(req.query.limit) || 250, 500)));
    res.json({ count: prices.length, prices, ...mandiMetadata(feed) });
  } catch (error) { mandiError(res, error, 'prices'); }
});

app.get('/api/mandi/summary', async (req, res) => {
  try {
    const feed = await getLiveMandiPrices(req.query);
    const groups = new Map();
    for (const row of feed.rows.filter(p => p.date === feed.dataDate)) {
      const key = JSON.stringify([row.crop, row.unit]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const summary = [...groups.values()].map(rows => {
      const fqp = rows.filter(p => p.priceAvg != null).map(p => p.priceAvg);
      const mins = rows.filter(p => p.priceMin != null).map(p => p.priceMin);
      const maxes = rows.filter(p => p.priceMax != null).map(p => p.priceMax);
      return {
        crop: rows[0].crop, cropUrdu: rows[0].cropUrdu, unit: rows[0].unit,
        avgPrice: fqp.length ? Math.round(fqp.reduce((a, b) => a + b, 0) / fqp.length * 100) / 100 : null,
        minPrice: mins.length ? Math.min(...mins) : null,
        maxPrice: maxes.length ? Math.max(...maxes) : null,
        markets: new Set(rows.map(p => p.market)).size, trend: 'unavailable',
      };
    }).sort((a, b) => a.crop.localeCompare(b.crop));
    res.json({ summary, totalPrices: feed.rows.length,
      totalMarkets: new Set(feed.rows.map(p => p.market)).size,
      totalCrops: new Set(feed.rows.map(p => p.crop)).size, ...mandiMetadata(feed) });
  } catch (error) { mandiError(res, error, 'summary'); }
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
app.get('/api/reviews', async (req, res, next) => {
  try {
    const reviews = isDatabaseReady() ? await mongoose.connection.db.collection('reviews').find({}).sort({createdAt:-1}).limit(100).toArray() : store.reviews.slice().reverse();
    res.json({count:reviews.length,reviews,updatedAt:new Date(),persistent:isDatabaseReady()});
  } catch (error) { next(error); }
});

app.post('/api/reviews', optionalAuth, async (req, res, next) => {
  try {
  if (!requirePersistentStorage(res)) return;
  const { rating, comment, name } = req.body;
  if (!Number.isInteger(Number(rating)) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating 1-5.' });
  if (typeof comment !== 'string' || comment.trim().length < 5) return res.status(400).json({ error: 'Comment 5+ characters.' });

  const review = {
    _id: crypto.randomUUID(),
    userId: req.user?._id || 'guest',
    userName: req.user?.name || (name && String(name).trim().slice(0, 60)) || 'Kisan',
    userPic: req.user?.profilePic || '',
    rating: parseInt(rating), comment: String(comment).trim().slice(0, 500),
    verified: req.user ? req.user.loginCount > 5 : false,
    helpful: 0, createdAt: new Date(),
  };
  if (isDatabaseReady()) await mongoose.connection.db.collection('reviews').insertOne(review);
  else store.reviews.push(review);
  res.status(201).json({ message: 'Review post ho gaya!', review });
  } catch (error) { next(error); }
});

// Contact
app.post('/api/contact', async (req, res, next) => {
  try {
  if (!requirePersistentStorage(res)) return;
  const { name, email, subject, message, category } = req.body;
  if (!name || !email || !subject || !message) return res.status(400).json({ error: 'Sab fields zaroori hain.' });
  const contact = {
    _id: crypto.randomUUID(),
    name, email, subject, message, category: category || 'general',
    status: 'pending', createdAt: new Date(),
  };
  if (isDatabaseReady()) await mongoose.connection.db.collection('contacts').insertOne(contact);
  else store.contacts.push(contact);
  res.status(201).json({ message: 'Message mil gaya! Shukriya.' });
  } catch (error) { next(error); }
});

// Farm ERP — MongoDB-backed inventory, finance, sales and task records
app.use('/api/erp', authMiddleware, require('./routes/erp'));

/* ═══════════════════════════════════════════════
   CATCH-ALL
   ═══════════════════════════════════════════════ */
app.use((req, res) => res.status(404).json({ error: 'API endpoint nahi mila.' }));

app.use((err, req, res, next) => {
  console.error('Server error:', err.stack);
  res.status(500).json({ error: 'Server mein masla.' });
});

// Shared startup for the long-running Render service and Vercel API functions.
let dbAttempt = null;
let retryAfter = 0;
async function ensureDatabase() {
  if (isDatabaseReady()) return true;
  if (!process.env.MONGODB_URI) return false;
  if (dbAttempt) return dbAttempt;
  if (Date.now() < retryAfter) return false;
  dbAttempt = connectDatabase().catch(() => false).then(ready => {
    if (!ready) retryAfter = Date.now() + 15000;
    return ready;
  }).finally(() => { dbAttempt = null; });
  return dbAttempt;
}

module.exports = { app, ensureDatabase };

if (require.main === module) {
ensureDatabase().finally(() => app.listen(PORT, () => {
  console.log(`\n  KISSAN SMART SERVER CHAL RAHA HAI`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  Mandi prices: verified live provider only (simulation disabled)`);
  console.log(`  ${store.schemes.length} schemes loaded`);
  console.log(`  ${store.reviews.length} community reviews loaded`);
  console.log(`  Weather: OpenWeatherMap or Open-Meteo | News: Google News RSS`);
  console.log(`  MongoDB configured for persistence; local development permits temporary records\n`);
}));
}
