import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import * as cheerio from 'cheerio';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schemes = [
  { _id:'s1',title:'Kissan Package',desc:'Subsidized agricultural inputs and support for eligible small farmers.',tag:'Financial Aid',category:'income',link:'https://mnfsr.gov.pk',badge:'Government of Pakistan',icon:'farm',eligible:'Verify current eligibility with MNFSR',benefit:'Current benefit varies by announced package',features:['Official registration required','Eligibility varies by active package'],isActive:true,status:'active' },
  { _id:'s2',title:'Kissan Credit Card',desc:'Agricultural credit information through participating Pakistani banks.',tag:'Credit & Loans',category:'credit',link:'https://ztbl.com.pk',badge:'ZTBL',icon:'credit',eligible:'Subject to bank eligibility',benefit:'Terms confirmed by participating bank',features:['Agricultural financing','Bank verification required'],isActive:true,status:'active' },
  { _id:'s3',title:'Crop Insurance Information',desc:'Crop insurance information and participating-bank guidance.',tag:'Insurance',category:'insurance',link:'https://mnfsr.gov.pk',badge:'Government information',icon:'shield',eligible:'Varies by crop, province and lender',benefit:'Coverage varies by current policy',features:['Confirm current participating crops','Confirm terms before enrollment'],isActive:true,status:'active' },
  { _id:'s4',title:'Soil Testing Services',desc:'Soil testing and nutrient guidance from provincial agriculture departments.',tag:'Infrastructure',category:'infra',link:'https://agripunjab.gov.pk',badge:'Punjab Agriculture Department',icon:'soil',eligible:'Contact the nearest agriculture office',benefit:'Service availability varies by district',features:['Soil analysis','Nutrient guidance'],isActive:true,status:'active' },
  { _id:'s5',title:'High-Efficiency Irrigation Support',desc:'Provincial information for drip and sprinkler irrigation support.',tag:'Infrastructure',category:'infra',link:'https://agripunjab.gov.pk',badge:'Punjab Agriculture Department',icon:'water',eligible:'Verify current project criteria',benefit:'Subsidy varies by active project',features:['Drip irrigation information','Water conservation guidance'],isActive:true,status:'active' },
  { _id:'s6',title:'Pakistan Single Window',desc:'Official digital trade and export facilitation services.',tag:'Technology',category:'tech',link:'https://www.psw.gov.pk',badge:'Pakistan Single Window',icon:'digital',eligible:'Traders and registered stakeholders',benefit:'Digital trade facilitation',features:['Online services','Export facilitation'],isActive:true,status:'active' },
  { _id:'s7',title:'Agricultural Machinery Programs',desc:'Provincial machinery and mechanization program information.',tag:'Infrastructure',category:'infra',link:'https://agripunjab.gov.pk',badge:'Punjab Agriculture Department',icon:'tractor',eligible:'Depends on current provincial program',benefit:'Verify active subsidy with department',features:['Mechanization information','Official application guidance'],isActive:true,status:'active' },
  { _id:'s8',title:'PM Youth Business & Agriculture Loan',desc:'Official youth business and agriculture financing information.',tag:'Financial Aid',category:'income',link:'https://pmyp.gov.pk',badge:'Prime Minister Youth Programme',icon:'subsidy',eligible:'Check current official criteria',benefit:'Financing terms shown on official portal',features:['Online eligibility information','Official application portal'],isActive:true,status:'active' },
];

const seedReviews = [
  { _id:'seed-1',userName:'Ahmed Raza',rating:5,comment:'Mandi rates aur weather ek jagah dekhna asaan hai.',verified:false,createdAt:'2026-12-20T00:00:00.000Z' },
  { _id:'seed-2',userName:'Fatima Bibi',rating:5,comment:'Weather forecast farm planning mein madad karta hai.',verified:false,createdAt:'2026-12-18T00:00:00.000Z' },
];

const json = (body, status = 200) => NextResponse.json(body, { status });

function safeUser(user) {
  return {
    _id:String(user._id),name:user.name,email:user.email,phone:user.phone || '',city:user.city || '',
    province:user.province || '',farmSize:user.farmSize || '',farmUnit:user.farmUnit || 'acres',
    crops:user.crops || [],language:user.language || 'ur',role:user.role || 'farmer',createdAt:user.createdAt,
  };
}

function authToken(userId) {
  const secret=process.env.JWT_SECRET;
  if (!secret) throw Object.assign(new Error('JWT_SECRET Vercel par configure nahi hai.'),{status:503});
  return jwt.sign({userId:String(userId)},secret,{expiresIn:'30d'});
}

async function authenticatedUser(request,db) {
  const header=request.headers.get('authorization') || '';
  const token=header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw Object.assign(new Error('Login zaroori hai.'),{status:401});
  try {
    const payload=jwt.verify(token,process.env.JWT_SECRET);
    const user=await db.collection('users').findOne({_id:new mongoose.Types.ObjectId(payload.userId)});
    if (!user) throw new Error('User not found');
    return user;
  } catch (_) {
    throw Object.assign(new Error('Session invalid ya expire ho gayi.'),{status:401});
  }
}

async function database() {
  if (!process.env.MONGODB_URI) return null;
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    }
    return mongoose.connection.db;
  } catch (error) {
    console.warn('MongoDB unavailable; using non-persistent fallback:', error.message);
    return null;
  }
}

function normalizeMandiRows(payload) {
  const raw = Array.isArray(payload) ? payload : payload.data || payload.prices || payload.results || [];
  return raw.map((row, index) => {
    const avg = Number(row.fqp_per_kg ?? row.fqp);
    const bound = value => {
      const number = Number(value);
      if (!Number.isFinite(number)) return null;
      return number > avg * 10 ? number / 100 : number;
    };
    const crop = row.commodity_name || row.commodity || row.crop_name || row.crop;
    return {
      _id:String(row.id || `${row.market_slug || row.market}-${row.commodity_slug || crop}-${row.date || index}`),
      crop,cropUrdu:row.commodity_urdu || '',market:row.market_name || row.market,province:row.province || '',
      priceAvg:avg,priceMin:bound(row.min_per_kg ?? row.min),priceMax:bound(row.max_per_kg ?? row.max),
      unit:row.unit === 'dozen' || /dozen/i.test(crop || '') ? 'PKR/dozen' : 'PKR/kg',
      date:row.date || row.price_date || row.updated_at,updatedAt:row.updated_at || row.date || row.price_date,
      source:row.source || 'AMIS Punjab / Sindh Agriculture Department via PakDataHub',verified:true,
    };
  }).filter(row => row.crop && row.market && Number.isFinite(row.priceAvg));
}

async function mandiRows(searchParams) {
  const key = process.env.PAKDATAHUB_API_KEY;
  if (!key) throw Object.assign(new Error('Live mandi API key is not configured on Vercel.'), { status:503 });
  const params = new URLSearchParams();
  params.set('market', searchParams.get('market') || process.env.PAKDATAHUB_DEFAULT_MARKET || 'lahore');
  if (searchParams.get('commodity')) params.set('commodity', searchParams.get('commodity'));
  const response = await fetch(`https://api.pakdatahub.com/v1/agri/latest?${params}`, {
    headers:{ 'X-API-Key':key,Accept:'application/json' }, cache:'no-store',
  });
  if (!response.ok) throw Object.assign(new Error(`Live mandi provider returned ${response.status}.`), { status:502 });
  const rows = normalizeMandiRows(await response.json());
  if (!rows.length) throw Object.assign(new Error('Official source returned no current prices.'), { status:404 });
  return rows;
}

async function weather(city) {
  const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city + ', Pakistan')}&count=1&countryCode=PK&language=en&format=json`, { cache:'no-store' });
  const geo = await geoResponse.json();
  const place = geo.results?.[0];
  if (!place) throw Object.assign(new Error('Sheher nahi mila.'), { status:404 });
  const current = 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m';
  const daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum';
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=${current}&daily=${daily}&timezone=auto&forecast_days=5`, { cache:'no-store' });
  const data = await response.json();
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

async function liveNews() {
  const response = await fetch('https://news.google.com/rss/search?q=pakistan+agriculture+farmers&hl=en-PK&gl=PK&ceid=PK:en', { headers:{'User-Agent':'AgriPortal News Reader'}, next:{revalidate:600} });
  if (!response.ok) throw new Error('News provider unavailable.');
  const $ = cheerio.load(await response.text(), { xmlMode:true });
  const items = [];
  $('item').slice(0,9).each((_, element) => {
    const node = $(element);
    items.push({ title:node.find('title').text().trim(),url:node.find('link').text().trim(),source:node.find('source').text().trim() || 'Google News',publishedAt:new Date(node.find('pubDate').text()) });
  });
  return items.filter(item => item.title && item.url);
}

export async function GET(request, context) {
  const parts = (await context.params).path || [];
  const route = parts.join('/');
  const url = new URL(request.url);
  try {
    if (route === 'health') return json({ status:'ok',runtime:'vercel',serverTime:new Date() });
    if (route === 'mandi') {
      const rows = await mandiRows(url.searchParams);
      const limit = Math.min(Number(url.searchParams.get('limit')) || 250, 500);
      return json({ count:Math.min(rows.length,limit),prices:rows.slice(0,limit),updatedAt:new Date(),live:true,simulated:false,source:'AMIS Punjab / Sindh Agriculture Department via PakDataHub' });
    }
    if (route === 'mandi/summary') {
      const rows = await mandiRows(url.searchParams), groups = {};
      for (const row of rows) { const group = groups[row.crop] ||= { crop:row.crop,total:0,n:0 }; group.total += row.priceAvg; group.n++; }
      const summary = Object.values(groups).map(group => ({ crop:group.crop,avgPrice:Math.round(group.total/group.n),markets:group.n,trend:'unavailable' }));
      return json({ summary,totalPrices:rows.length,totalMarkets:new Set(rows.map(row=>row.market)).size,totalCrops:summary.length,updatedAt:new Date(),live:true,simulated:false });
    }
    if (route === 'schemes') return json({ count:schemes.length,schemes,updatedAt:new Date() });
    if (route === 'news') { const news = await liveNews(); return json({ count:news.length,news,live:true,fetchedAt:new Date() }); }
    if (route === 'reviews') {
      const db = await database();
      const reviews = db ? await db.collection('reviews').find({}).sort({createdAt:-1}).limit(100).toArray() : seedReviews.slice().reverse();
      return json({ count:reviews.length,reviews,updatedAt:new Date(),persistent:Boolean(db) });
    }
    if (route === 'auth/me') {
      const db=await database();
      if (!db) return json({error:'Login database configure nahi hai. Vercel par MONGODB_URI add karein.'},503);
      return json({user:safeUser(await authenticatedUser(request,db))});
    }
    if (parts[0] === 'weather' && parts[1]) {
      const { place,data } = await weather(decodeURIComponent(parts.slice(1).join('/'))), current=data.current, info=weatherInfo(current.weather_code);
      return json({ weather:{ city:place.name,country:place.country_code || 'PK',temp:Math.round(current.temperature_2m),feelsLike:Math.round(current.apparent_temperature),humidity:current.relative_humidity_2m,windSpeed:Math.round(current.wind_speed_10m),description:info[1],main:info[0],clouds:current.cloud_cover,advice:'Mausam ko dekh kar irrigation aur spray plan karein.' },fetchedAt:new Date() });
    }
    if (parts[0] === 'forecast' && parts[1]) {
      const { place,data } = await weather(decodeURIComponent(parts.slice(1).join('/')));
      const forecast = data.daily.time.map((date,index) => { const info=weatherInfo(data.daily.weather_code[index]); return { date,tempMin:Math.round(data.daily.temperature_2m_min[index]),tempMax:Math.round(data.daily.temperature_2m_max[index]),humidity:data.current.relative_humidity_2m,main:info[0],rainMm:data.daily.precipitation_sum[index] || 0 }; });
      return json({ city:place.name,country:place.country_code || 'PK',forecast,fetchedAt:new Date() });
    }
    return json({ error:'API endpoint nahi mila.' },404);
  } catch (error) {
    console.error('Vercel API error:', error);
    return json({ error:error.message || 'Service temporarily unavailable.' },error.status || 500);
  }
}

export async function POST(request, context) {
  const parts = (await context.params).path || [];
  const route = parts.join('/');
  try {
    const body = await request.json();
    if (route === 'auth/register') {
      const name=String(body.name || '').trim(),email=String(body.email || '').trim().toLowerCase(),password=String(body.password || '');
      if (name.length<2 || !/^\S+@\S+\.\S+$/.test(email) || password.length<6) return json({error:'Naam, valid email aur 6+ character password zaroori hain.'},400);
      const db=await database();
      if (!db) return json({error:'Registration ke liye Vercel par MONGODB_URI configure karein.'},503);
      const users=db.collection('users');
      if (await users.findOne({email})) return json({error:'Is email se account pehle se maujood hai.'},409);
      const user={name,email,password:await bcrypt.hash(password,12),phone:String(body.phone || ''),city:String(body.city || ''),province:String(body.province || ''),farmSize:body.farmSize || '',farmUnit:body.farmUnit || 'acres',crops:Array.isArray(body.crops)?body.crops:[],language:body.language || 'ur',role:'farmer',loginCount:0,createdAt:new Date()};
      const result=await users.insertOne(user);user._id=result.insertedId;
      return json({message:'Account ban gaya!',token:authToken(user._id),user:safeUser(user)},201);
    }
    if (route === 'auth/login') {
      const email=String(body.email || '').trim().toLowerCase(),password=String(body.password || '');
      if (!email || !password) return json({error:'Email aur password zaroori hain.'},400);
      const db=await database();
      if (!db) return json({error:'Login ke liye Vercel par MONGODB_URI configure karein.'},503);
      const users=db.collection('users'),user=await users.findOne({email});
      if (!user || !await bcrypt.compare(password,user.password)) return json({error:'Email ya password galat hai.'},401);
      await users.updateOne({_id:user._id},{$set:{lastLogin:new Date()},$inc:{loginCount:1}});
      return json({message:'Login ho gaya!',token:authToken(user._id),user:safeUser(user)});
    }
    if (route === 'reviews') {
      const rating = Number(body.rating), comment=String(body.comment || '').trim(), name=String(body.name || 'Kisan').trim().slice(0,60);
      if (rating < 1 || rating > 5 || comment.length < 5) return json({ error:'Valid rating aur 5+ character comment zaroori hai.' },400);
      const review={ userName:name,rating,comment:comment.slice(0,500),verified:false,helpful:0,createdAt:new Date() };
      const db=await database();
      if (!db) return json({ error:'Shared reviews ke liye MONGODB_URI configure karein.' },503);
      const result=await db.collection('reviews').insertOne(review); review._id=result.insertedId;
      return json({ message:'Review post ho gaya!',review },201);
    }
    if (route === 'contact') {
      if (!body.name || !body.email || !body.subject || !body.message) return json({ error:'Sab fields zaroori hain.' },400);
      const db=await database();
      if (!db) return json({ error:'Contact storage ke liye MONGODB_URI configure karein.' },503);
      await db.collection('contacts').insertOne({ name:String(body.name).slice(0,100),email:String(body.email).slice(0,200),subject:String(body.subject).slice(0,100),message:String(body.message).slice(0,2000),status:'pending',createdAt:new Date() });
      return json({ message:'Message mil gaya! Shukriya.' },201);
    }
    if (route === 'chat') {
      if (!process.env.GEMINI_API_KEY) return json({ reply:null,offline:true,error:'AI key configured nahi hai.' });
      const message=String(body.message || '').trim();
      if (!message) return json({ error:'Message khaali hai.' },400);
      const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Pakistani farmers ko short, practical Roman Urdu mein jawab do. Agar yaqeen na ho to wazeh kaho.\n\nSawal: '+message.slice(0,1000)}]}],generationConfig:{temperature:.5,maxOutputTokens:600}})});
      if (!response.ok) return json({ error:'AI service temporarily unavailable.',reply:null },502);
      const data=await response.json(),reply=data.candidates?.[0]?.content?.parts?.[0]?.text;
      return json({ reply:reply?.trim() || null,offline:!reply });
    }
    return json({ error:'API endpoint nahi mila.' },404);
  } catch (error) {
    console.error('Vercel API error:',error);
    return json({ error:error.message || 'Service temporarily unavailable.' },error.status || 500);
  }
}
