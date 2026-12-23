require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const MandiPrice = require('./models/MandiPrice');
const Scheme = require('./models/Scheme');

const PAKISTAN_CROPS = [
  { name: 'Wheat', urdu: 'گندم', basePrice: 4200 },
  { name: 'Rice (Basmati)', urdu: 'باسматی چاول', basePrice: 8500 },
  { name: 'Cotton', urdu: 'کپاہ', basePrice: 8000 },
  { name: 'Sugarcane', urdu: 'گنا', basePrice: 400 },
  { name: 'Maize', urdu: 'مکئی', basePrice: 3800 },
  { name: 'Potato', urdu: 'آلو', basePrice: 2500 },
  { name: 'Onion', urdu: 'پیاز', basePrice: 3200 },
  { name: 'Tomato', urdu: 'ٹماٹر', basePrice: 4500 },
  { name: 'Mango', urdu: 'آم', basePrice: 2800 },
  { name: 'Citrus', urdu: 'مالٹا', basePrice: 2200 },
  { name: 'Gram', urdu: 'چنا', basePrice: 9500 },
  { name: 'Chili', urdu: 'مرچ', basePrice: 12000 },
  { name: 'Turmeric', urdu: 'ہلدی', basePrice: 15000 },
  { name: 'Garlic', urdu: 'لہسن', basePrice: 8000 },
  { name: 'Pea', urdu: 'مٹر', basePrice: 5500 },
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

const SCHEMES = [
  {
    title: 'Kissan Package', titleUrdu: 'کسان پیکج',
    desc: 'Direct financial support for small farmers — subsidized inputs including seeds, fertilizer, and pesticides.',
    descUrdu: 'چھوٹے کسانوں کی مالی مدد — سبسڈی والے اInputs جیسے بیج، کھاد اور کیشٹنائڈ۔',
    tag: 'Income', category: 'income', link: 'https://mnfsr.gov.pk',
    image: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=600&h=200&fit=crop',
    eligibility: 'Small farmers with less than 5 acres', province: 'all'
  },
  {
    title: 'Soil Health Program', titleUrdu: 'مٹی کی صحت پروگرام',
    desc: 'Free soil testing services and soil health cards for farmers across Punjab, Sindh, and KPK.',
    descUrdu: 'پنجاب، سندھ اور KPK کے کسانوں کے لیے مفت مٹی کی جانچ اور صحت کارڈ۔',
    tag: 'Soil', category: 'soil', link: '#',
    image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=200&fit=crop',
    eligibility: 'All farmers', province: 'all'
  },
  {
    title: 'National Water Policy', titleUrdu: 'قومی پانی پالیسی',
    desc: 'Promoting efficient water use through drip & sprinkler irrigation — subsidies available.',
    descUrdu: 'ڈرپ اور اسپرنکلر آبپاشی کے ذریعے پانی کی کارکردگی کو فروغ۔',
    tag: 'Water', category: 'water', link: '#',
    image: 'https://images.unsplash.com/photo-1468421870903-4df1664ac249?w=600&h=200&fit=crop',
    eligibility: 'Farmers with tube wells', province: 'all'
  },
  {
    title: 'Fasal Bima (Crop Insurance)', titleUrdu: 'فصل بیمه',
    desc: 'Government-backed crop insurance against floods, droughts, hailstorms, and natural disasters.',
    descUrdu: 'سیلاب، خشک سالی، ہگلی کے طوفان اور قدرتی آفات کے خلاف حکومتی فصل بیمه۔',
    tag: 'Insurance', category: 'insurance', link: '#',
    image: 'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=600&h=200&fit=crop',
    eligibility: 'All registered farmers', province: 'all'
  },
  {
    title: 'Kissan Credit Card (KCC)', titleUrdu: 'کسان کریڈٹ کارڈ',
    desc: 'Easy agricultural credit at subsidized interest rates through ZTBL.',
    descUrdu: 'ZTBL کے ذریعے سبسڈی شدہ شرح پر آسان زرعی کریڈٹ۔',
    tag: 'Credit', category: 'credit', link: 'https://ztbl.com.pk',
    image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=600&h=200&fit=crop',
    eligibility: 'Farmers with land records', province: 'all'
  },
  {
    title: 'Pakistan Single Window (Agri)', titleUrdu: 'پاکستان سنگل ونڈو',
    desc: 'Online portal connecting farmers to government services, input subsidies, and export facilitation.',
    descUrdu: 'کسانوں کو حکومتی خدمات، سبسڈی اور برآمد کی سہولیات سے جوکنے والا آنلائن پورٹل۔',
    tag: 'Digital', category: 'digital', link: 'https://www.psw.gov.pk',
    eligibility: 'All citizens', province: 'all'
  },
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected for seeding...');

    await MandiPrice.deleteMany({});
    await Scheme.deleteMany({});

    const mandiDocs = [];
    const now = new Date();

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = new Date(now);
      date.setDate(date.getDate() - dayOffset);

      for (const crop of PAKISTAN_CROPS) {
        const numMarkets = 3 + Math.floor(Math.random() * 5);
        const shuffledMarkets = [...MARKETS].sort(() => 0.5 - Math.random()).slice(0, numMarkets);

        for (const market of shuffledMarkets) {
          const variation = (Math.random() - 0.5) * 0.2;
          const priceAvg = Math.round(crop.basePrice * (1 + variation));
          const priceMin = Math.round(priceAvg * (1 - Math.random() * 0.1));
          const priceMax = Math.round(priceAvg * (1 + Math.random() * 0.1));
          const changePercent = Math.round((Math.random() - 0.5) * 15 * 10) / 10;
          const trend = changePercent > 2 ? 'up' : changePercent < -2 ? 'down' : 'stable';

          mandiDocs.push({
            crop: crop.name, cropUrdu: crop.urdu,
            market: market.name, province: market.province,
            priceMin, priceMax, priceAvg,
            trend, changePercent,
            source: ['Punjab Agriculture Dept', 'Sindh Agriculture Dept', 'Market Committee'][Math.floor(Math.random() * 3)],
            date,
          });
        }
      }
    }

    await MandiPrice.insertMany(mandiDocs);
    console.log(`${mandiDocs.length} mandi prices inserted.`);

    await Scheme.insertMany(SCHEMES);
    console.log(`${SCHEMES.length} schemes inserted.`);

    console.log('Seeding complete!');
    process.exit(0);
  } catch (error) {
    console.error('Seeding error:', error);
    process.exit(1);
  }
}

seed();
