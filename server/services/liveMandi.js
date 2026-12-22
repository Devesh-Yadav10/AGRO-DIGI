const fetch = require('node-fetch');

const API_ROOT = 'https://api.pakdatahub.com/v1/agri';
const CACHE_MS = 15 * 60 * 1000;
let cache = { key: '', rows: [], fetchedAt: 0 };

function requireKey() {
  const key = process.env.PAKDATAHUB_API_KEY;
  if (!key) {
    const error = new Error('Live mandi data is not configured. Set PAKDATAHUB_API_KEY.');
    error.status = 503;
    throw error;
  }
  return key;
}

function normalizeRows(payload) {
  const raw = Array.isArray(payload) ? payload : payload.data || payload.prices || payload.results || [];
  return raw.filter(row => row && (row.fqp != null || row.fqp_per_kg != null)).map((row, index) => {
    const fqp = Number(row.fqp_per_kg ?? row.fqp);
    const min = row.min_per_kg ?? row.min;
    const max = row.max_per_kg ?? row.max;
    return {
      _id: String(row.id || `${row.market_slug || row.market}-${row.commodity_slug || row.commodity}-${row.date || index}`),
      crop: row.commodity_name || row.commodity || row.crop_name || row.crop,
      cropUrdu: row.commodity_urdu || '',
      market: row.market_name || row.market,
      province: row.province || '',
      priceAvg: fqp,
      priceMin: min == null ? null : Number(min),
      priceMax: max == null ? null : Number(max),
      unit: row.unit === 'dozen' ? 'PKR/dozen' : 'PKR/kg',
      date: row.date || row.price_date || row.updated_at,
      updatedAt: row.updated_at || row.date || row.price_date,
      source: row.source || 'AMIS Punjab / Sindh Agriculture Department via PakDataHub',
      sourceUrl: 'https://pakdatahub.com/docs/data-agri-prices',
      verified: true,
    };
  }).filter(row => row.crop && row.market && Number.isFinite(row.priceAvg));
}

async function getLiveMandiPrices(query = {}) {
  const key = requireKey();
  const params = new URLSearchParams();
  if (query.market) params.set('market', query.market);
  if (query.commodity || query.crop) params.set(query.crop ? 'crop' : 'commodity', query.commodity || query.crop);
  if (query.province) params.set('province', query.province);
  const cacheKey = params.toString();
  if (cache.key === cacheKey && Date.now() - cache.fetchedAt < CACHE_MS) return cache;

  const response = await fetch(`${API_ROOT}/latest?${params}`, { headers: { 'X-API-Key': key, Accept: 'application/json' }, timeout: 15000 });
  if (!response.ok) {
    const error = new Error(`Live mandi provider returned ${response.status}.`);
    error.status = 502;
    throw error;
  }
  const rows = normalizeRows(await response.json());
  if (!rows.length) {
    const error = new Error('The official source returned no current prices for this selection.');
    error.status = 404;
    throw error;
  }
  cache = { key: cacheKey, rows, fetchedAt: Date.now() };
  return cache;
}

module.exports = { getLiveMandiPrices };
