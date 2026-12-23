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
    const normalizeBound = value => {
      if (value == null) return null;
      const number = Number(value);
      if (!Number.isFinite(number)) return null;
      return number > fqp * 10 ? number / 100 : number;
    };
    const min = normalizeBound(row.min_per_kg ?? row.min);
    const max = normalizeBound(row.max_per_kg ?? row.max);
    const commodity = row.commodity_name || row.commodity || row.crop_name || row.crop;
    const isDozen = row.unit === 'dozen' || /dozen/i.test(commodity || '');
    return {
      _id: String(row.id || `${row.market_slug || row.market}-${row.commodity_slug || row.commodity}-${row.date || index}`),
      crop: commodity,
      cropUrdu: row.commodity_urdu || '',
      market: row.market_name || row.market,
      province: row.province || '',
      priceAvg: fqp,
      priceMin: min,
      priceMax: max,
      unit: isDozen ? 'PKR/dozen' : 'PKR/kg',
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
  // PakDataHub's latest endpoint requires at least one selector. Lahore is the
  // transparent default for dashboard-wide requests; callers can select a
  // different market explicitly.
  if (query.market) params.set('market', query.market);
  if (query.commodity || query.crop) params.set(query.crop ? 'crop' : 'commodity', query.commodity || query.crop);
  if (query.province) params.set('province', query.province);
  if (![...params.keys()].length) params.set('market', process.env.PAKDATAHUB_DEFAULT_MARKET || 'lahore');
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
