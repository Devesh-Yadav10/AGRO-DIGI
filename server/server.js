require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fetch = require('node-fetch');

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
    _id: 's1', title: 'Kissan Package', titleUrdu: 'کسان پیکج',
    desc: 'Direct financial support for small farmers — subsidized inputs including seeds, fertilizer, and pesticides.',
    tag: 'Income', category: 'income', link: 'https://mnfsr.gov.pk',
    image: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=600&h=200&fit=crop',
    province: 'all', isActive: true, viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's2', title: 'Soil Health Program', titleUrdu: 'مٹی کی صحت',
    desc: 'Free soil testing services and soil health cards for farmers across Punjab, Sindh, and KPK.',
    tag: 'Soil', category: 'soil', link: '#',
    image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=200&fit=crop',
    province: 'all', isActive: true, viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's3', title: 'National Water Policy', titleUrdu: 'قومی پانی پالیسی',
    desc: 'Promoting efficient water use through drip and sprinkler irrigation — subsidies available.',
    tag: 'Water', category: 'water', link: '#',
    image: 'https://images.unsplash.com/photo-1468421870903-4df1664ac249?w=600&h=200&fit=crop',
    province: 'all', isActive: true, viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's4', title: 'Fasal Bima (Crop Insurance)', titleUrdu: 'فصل بیمه',
    desc: 'Government-backed crop insurance against floods, droughts, hailstorms, and natural disasters.',
    tag: 'Insurance', category: 'insurance', link: '#',
    image: 'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=600&h=200&fit=crop',
    province: 'all', isActive: true, viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's5', title: 'Kissan Credit Card (KCC)', titleUrdu: 'کسان کریڈٹ کارڈ',
    desc: 'Easy agricultural credit at subsidized interest rates through ZTBL.',
    tag: 'Credit', category: 'credit', link: 'https://ztbl.com.pk',
    image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=600&h=200&fit=crop',
    province: 'all', isActive: true, viewCount: 0, createdAt: new Date()
  },
  {
    _id: 's6', title: 'Pakistan Single Window (Agri)', titleUrdu: 'سنگل ونڈو',
    desc: 'Online portal connecting farmers to government services, input subsidies, and export facilitation.',
    tag: 'Digital', category: 'digital', link: 'https://www.psw.gov.pk',
    image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&h=200&fit=crop',
    province: 'all', isActive: true, viewCount: 0, createdAt: new Date()
  },
];

function seedMandiData() {
  store.mandiPrices = [];
  const now = new Date();
  for (let day = 0; day < 7; day++) {
    const date = new Date(now);
    date.setDate(date.getDate() - day);
    for (const crop of PAKISTAN_CROPS) {
      const numMarkets = 3 + Math.floor(Math.random() * 5);
      const shuffled = [...MARKETS].sort(() => 0.5 - Math.random()).slice(0, numMarkets);
      for (const market of shuffled) {
        const variation = (Math.random() - 0.5) * 0.2;
        const avg = Math.round(crop.base * (1 + variation));
        const min = Math.round(avg * (1 - Math.random() * 0.1));
        const max = Math.round(avg * (1 + Math.random() * 0.1));
        const change = Math.round((Math.random() - 0.5) * 15 * 10) / 10;
        store.mandiPrices.push({
          _id: `m${store.mandiPrices.length + 1}`,
          crop: crop.name, cropUrdu: crop.urdu,
          market: market.name, province: market.province,
          priceMin: min, priceMax: max, priceAvg: avg,
          trend: change > 2 ? 'up' : change < -2 ? 'down' : 'stable',
          changePercent: change,
          source: 'Punjab Agriculture Dept',
          unit: 'PKR/40kg', date,
        });
      }
    }
  }
}

seedMandiData();
store.schemes = SCHEMES_DATA;

/* ═══════════════════════════════════════════════
   MIDDLEWARE
   ═══════════════════════════════════════════════ */
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200, message: { error: 'Bohat zyada requests.' } });
app.use('/api/', limiter);

app.use(express.static(path.join(__dirname, '..')));

/* ═══════════════════════════════════════════════
   AUTH HELPERS
   ═══════════════════════════════════════════════ */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

function genToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'kissan_secret', { expiresIn: '30d' });
}

function authMiddleware(req, res, next) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Login zaroori hai.' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'kissan_secret');
    const user = store.users.find(u => u._id === decoded.userId);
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
  res.json({ status: 'ok', message: 'Kissan Smart server chal raha hai!', users: store.users.length, mandiPrices: store.mandiPrices.length });
});

// Auth - Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone, city, province, farmSize, farmUnit, crops, livestock, language } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Naam, email aur password zaroori hain.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password kam se kam 6 characters ka hona chahiye.' });

    if (store.users.find(u => u.email === email.toLowerCase())) {
      return res.status(400).json({ error: 'Is email se pehle account ban chuka hai.' });
    }

    const hashedPass = await bcrypt.hash(password, 12);
    const user = {
      _id: crypto.randomUUID(),
      name, email: email.toLowerCase(), password: hashedPass,
      phone: phone || '', city: city || '', province: province || '',
      farmSize: farmSize || '', farmUnit: farmUnit || 'acres',
      crops: crops || [], livestock: livestock || [],
      language: language || 'ur', profilePic: '',
      role: 'farmer', notifications: true, darkMode: false,
      loginCount: 0, lastLogin: null, createdAt: new Date(),
    };
    store.users.push(user);

    const token = genToken(user._id);
    const { password: _, ...safeUser } = user;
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

    const user = store.users.find(u => u.email === email.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Email ya password galat hai.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Email ya password galat hai.' });

    user.lastLogin = new Date();
    user.loginCount += 1;

    const token = genToken(user._id);
    const { password: _, ...safeUser } = user;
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

// Weather
app.get('/api/weather/:city', async (req, res) => {
  try {
    const { city } = req.params;
    const apiKey = process.env.OPENWEATHER_API_KEY;
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
    );
    if (!response.ok) {
      if (response.status === 404) return res.status(404).json({ error: 'Sheher nahi mila.' });
      return res.status(response.status).json({ error: 'Weather API se masla hai.' });
    }
    const data = await response.json();
    const adviceMap = {
      clear: 'Aaj mausam saaf hai. Irrigation aur field kaam ke liye best din hai.',
      clouds: 'Baadal hain. Barish ka imkan hai — paani ki zaroorat check karein.',
      rain: 'Barish ho rahi hai. Fasal ki hifazat karein.',
      thunderstorm: 'Tufan hai! Khet mein na jaayein.',
      snow: 'Barf gir rahi hai. Fasal ko cover karein.',
    };
    const adviceKey = Object.keys(adviceMap).find(k => data.weather[0].main.toLowerCase().includes(k));

    res.json({
      weather: {
        city: data.name, country: data.sys.country,
        temp: Math.round(data.main.temp), feelsLike: Math.round(data.main.feels_like),
        humidity: data.main.humidity, windSpeed: Math.round(data.wind.speed * 3.6),
        description: data.weather[0].description, main: data.weather[0].main,
        pressure: data.main.pressure,
        advice: adviceKey ? adviceMap[adviceKey] : 'Mausam theek hai. Apni fasal ka khayal rakhein.',
      }
    });
  } catch (error) {
    console.error('Weather error:', error);
    res.status(500).json({ error: 'Weather load nahi ho paya.' });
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

// Mandi
app.get('/api/mandi', (req, res) => {
  const { crop, province, market, trend, limit = 50 } = req.query;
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

// Schemes
app.get('/api/schemes', (req, res) => {
  const { category, province } = req.query;
  let schemes = store.schemes.filter(s => s.isActive);
  if (category) schemes = schemes.filter(s => s.category === category);
  if (province) schemes = schemes.filter(s => s.province === 'all' || s.province === province);
  res.json({ count: schemes.length, schemes });
});

// Chat (Gemini)
app.post('/api/chat', authMiddleware, async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || message.trim().length === 0) return res.status(400).json({ error: 'Message khaali hai.' });
    if (message.length > 1000) return res.status(400).json({ error: 'Message bohat lambi hai.' });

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
        parts: [{ text: msg.content }]
      });
    });
    contents.push({ role: 'user', parts: [{ text: message }] });

    const apiKey = process.env.GEMINI_API_KEY;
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

// Reviews
app.get('/api/reviews', (req, res) => {
  res.json({ count: store.reviews.length, reviews: store.reviews.slice().reverse() });
});

app.post('/api/reviews', authMiddleware, (req, res) => {
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating 1-5.' });
  if (!comment || comment.length < 5) return res.status(400).json({ error: 'Comment 5+ characters.' });

  const review = {
    _id: crypto.randomUUID(),
    userId: req.user._id, userName: req.user.name,
    userPic: req.user.profilePic || '',
    rating: parseInt(rating), comment,
    verified: req.user.loginCount > 5,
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

app.listen(PORT, () => {
  console.log(`\n  KISSAN SMART SERVER CHAL RAHA HAI`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  ${store.mandiPrices.length} mandi prices loaded`);
  console.log(`  ${store.schemes.length} schemes loaded`);
  console.log(`  In-memory mode (no MongoDB needed)\n`);
});
