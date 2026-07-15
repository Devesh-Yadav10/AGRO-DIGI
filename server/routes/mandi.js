const express = require('express');
const MandiPrice = require('../models/MandiPrice');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

const PAKISTAN_CROPS = [
  { name: 'Wheat', urdu: 'گندم' }, { name: 'Rice (Basmati)', urdu: 'باسmatی چاول' },
  { name: 'Cotton', urdu: 'کپاہ' }, { name: 'Sugarcane', urdu: 'گنا' },
  { name: 'Maize', urdu: 'مکئی' }, { name: 'Potato', urdu: 'آلو' },
  { name: 'Onion', urdu: 'پیاز' }, { name: 'Tomato', urdu: 'ٹماٹر' },
  { name: 'Mango', urdu: 'آم' }, { name: 'Citrus', urdu: 'مالٹا' },
  { name: 'Gram', urdu: 'چنا' }, { name: 'Millet', urdu: 'بajra' },
  { name: 'Sesame', urdu: 'تل' }, { name: 'Groundnut', urdu: 'مونگ پھلی' },
  { name: 'Chili', urdu: 'مرچ' }, { name: 'Turmeric', urdu: 'ہلدی' },
  { name: 'Cabbage', urdu: 'بند گوبھی' }, { name: 'Pea', urdu: 'مٹر' },
  { name: 'Carrot', urdu: 'گاجر' }, { name: 'Garlic', urdu: 'لہسن' },
];

const PAKISTAN_MARKETS = [
  { name: 'Lahore', province: 'Punjab' }, { name: 'Faisalabad', province: 'Punjab' },
  { name: 'Rawalpindi', province: 'Punjab' }, { name: 'Multan', province: 'Punjab' },
  { name: 'Gujranwala', province: 'Punjab' }, { name: 'Sialkot', province: 'Punjab' },
  { name: 'Karachi', province: 'Sindh' }, { name: 'Hyderabad', province: 'Sindh' },
  { name: 'Sukkur', province: 'Sindh' }, { name: 'Peshawar', province: 'KPK' },
  { name: 'Mardan', province: 'KPK' }, { name: 'Quetta', province: 'Balochistan' },
  { name: 'Islamabad', province: 'Islamabad' }, { name: 'Sargodha', province: 'Punjab' },
  { name: 'Bahawalpur', province: 'Punjab' },
];

router.get('/', optionalAuth, async (req, res) => {
  try {
    const { crop, province, market, trend, sort = '-date', limit = 50 } = req.query;
    const filter = {};
    if (crop) filter.crop = new RegExp(crop, 'i');
    if (province) filter.province = new RegExp(province, 'i');
    if (market) filter.market = new RegExp(market, 'i');
    if (trend) filter.trend = trend;

    const prices = await MandiPrice.find(filter)
      .sort(sort)
      .limit(parseInt(limit))
      .lean();

    res.json({
      count: prices.length,
      prices,
      crops: PAKISTAN_CROPS,
      markets: PAKISTAN_MARKETS,
    });
  } catch (error) {
    console.error('Mandi fetch error:', error);
    res.status(500).json({ error: 'Mandi rates load nahi ho payeen.' });
  }
});

router.get('/crops', (req, res) => {
  res.json({ crops: PAKISTAN_CROPS });
});

router.get('/markets', (req, res) => {
  res.json({ markets: PAKISTAN_MARKETS });
});

router.get('/alerts', async (req, res) => {
  try {
    const recentPrices = await MandiPrice.find()
      .sort({ date: -1 })
      .limit(200)
      .lean();

    const alerts = [];
    const cropMap = {};

    recentPrices.forEach(p => {
      if (!cropMap[p.crop]) cropMap[p.crop] = [];
      cropMap[p.crop].push(p);
    });

    Object.entries(cropMap).forEach(([crop, prices]) => {
      if (prices.length >= 2) {
        const latest = prices[0];
        if (latest.trend === 'up' && latest.changePercent > 5) {
          alerts.push({
            type: 'price_increase',
            crop,
            message: `${crop} ki qeemat ${latest.changePercent}% barh gayi hai!`,
            price: latest.priceAvg,
            market: latest.market,
            date: latest.date,
          });
        } else if (latest.trend === 'down' && latest.changePercent > 5) {
          alerts.push({
            type: 'price_decrease',
            crop,
            message: `${crop} ki qeemat ${latest.changePercent}% gir gayi hai.`,
            price: latest.priceAvg,
            market: latest.market,
            date: latest.date,
          });
        }
      }
    });

    res.json({ alerts: alerts.slice(0, 10) });
  } catch (error) {
    res.status(500).json({ error: 'Alerts load nahi ho paye.' });
  }
});

router.get('/trending', async (req, res) => {
  try {
    const latest = await MandiPrice.find()
      .sort({ date: -1 })
      .limit(100)
      .lean();

    const cropAvg = {};
    latest.forEach(p => {
      if (!cropAvg[p.crop]) cropAvg[p.crop] = { prices: [], trend: p.trend, change: p.changePercent };
      cropAvg[p.crop].prices.push(p.priceAvg);
    });

    const trending = Object.entries(cropAvg).map(([crop, data]) => ({
      crop,
      avgPrice: Math.round(data.prices.reduce((a, b) => a + b, 0) / data.prices.length),
      trend: data.trend,
      changePercent: data.change,
      marketCount: data.prices.length,
    })).sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));

    res.json({ trending });
  } catch (error) {
    res.status(500).json({ error: 'Trending data load nahi ho paya.' });
  }
});

module.exports = router;
