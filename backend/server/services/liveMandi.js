const fetch = require('node-fetch');
const mongoose = require('mongoose');
const cheerio = require('cheerio');
const { randomUUID } = require('crypto');

const API_ROOT = 'https://api.pakdatahub.com/v1/agri';
const ARM_URL = 'https://armpk.pk/mandi-rates/lahore/';
const REFRESH_MS = 2 * 60 * 60 * 1000;
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const memory = new Map();
const inFlight = new Map();

function dateOnly(value) {
  const d = String(value || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) ? d : null;
}
function localDate(now = Date.now()) {
  return new Date(now + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
function nextReset(now = Date.now(), retryAfter) {
  const seconds = Number(retryAfter);
  const retry = retryAfter && Number.isFinite(seconds) ? now + seconds * 1000 : Date.parse(retryAfter || '');
  const d = new Date(now);
  d.setUTCHours(24, 0, 0, 0);
  return Math.max(now + REFRESH_MS, +d, Number.isFinite(retry) ? retry : 0);
}
function number(value) {
  if (value == null || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/,/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function normalizeRows(payload) {
  const raw = Array.isArray(payload) ? payload : payload?.data || payload?.prices || payload?.results || [];
  if (!Array.isArray(raw)) return [];
  return raw.filter(Boolean).map((row, index) => {
    const crop = row.commodity_name || row.commodity || row.crop_name || row.crop;
    const market = row.market_name || row.market;
    const date = dateOnly(row.date || row.price_date || row.updated_at);
    const rawUnit = String(row.unit || '').toLowerCase();
    const isDozen = /dozen/.test(rawUnit);
    const isPieces = /piece/.test(rawUnit);
    const fqp = number(row.fqp);
    const perKg = number(row.fqp_per_kg);
    // Only use explicit units, documented Punjab wholesale units, or a
    // conversion established by the provider's own raw and normalized FQP.
    const province = String(row.province || '').toLowerCase();
    const factor = isDozen || isPieces ? 1 : /100\s*kg|quintal/.test(rawUnit) ? 100
      : /kg/.test(rawUnit) ? 1
      : fqp > 0 && perKg > 0 && Math.abs(fqp / perKg - 100) < 1 ? 100
      : fqp > 0 && perKg > 0 && Math.abs(fqp / perKg - 1) < 0.01 ? 1
      : province.includes('punjab') ? 100 : province.includes('sindh') ? 1 : null;
    const bound = (normalized, original) => {
      const n = number(normalized), r = number(original);
      return isDozen || isPieces ? r : n != null ? n : r != null && factor ? r / factor : null;
    };
    const priceAvg = isDozen || isPieces ? fqp : perKg ?? (fqp != null && factor ? fqp / factor : null);
    return {
      _id: String(row.id || `${market}-${crop}-${date || index}`),
      crop, cropUrdu: row.commodity_urdu || '', market, province: row.province || '',
      priceAvg, priceMin: bound(row.min_per_kg, row.min), priceMax: bound(row.max_per_kg, row.max),
      unit: isDozen ? 'PKR/dozen' : isPieces ? 'PKR/piece' : 'PKR/kg',
      date, updatedAt: date, source: 'PakDataHub / published wholesale rates',
      sourceUrl: 'https://pakdatahub.com/docs/data-agri-prices', verified: true, priceType: 'fqp',
    };
  }).filter(row => typeof row.crop === 'string' && typeof row.market === 'string' && row.date && row.priceAvg != null && row.priceAvg > 0 && row.date <= localDate());
}

function normalizeArmRows(html) {
  const $ = cheerio.load(html);
  const table = $('table').filter((_, t) => $(t).find('caption').text().includes('Lahore mandi')).first();
  const date = dateOnly(table.find('caption time').attr('datetime'));
  if (!date || date > localDate()) return [];
  let category = 'grain';
  const rows = [];
  table.find('tbody tr').each((_, row) => {
    const cells = $(row).find('td');
    if (!cells.length) {
      const group = $(row).text().toLowerCase();
      category = /vegetable/.test(group) ? 'vegetable' : /fruit/.test(group) ? 'fruit' : 'grain';
      return;
    }
    const quotedDate = dateOnly(cells.eq(0).find('time').attr('datetime')) || date;
    // The publisher shows older individual quotations in the current table.
    // Do not promote those into today's snapshot.
    if (quotedDate !== date) return;
    const crop = cells.eq(0).find('a').first().text().trim() || cells.eq(0).text().trim();
    const unit = cells.eq(1).text().trim().toLowerCase();
    const range = cells.eq(2).text().trim().match(/^([\d,.]+)\s*[–—-]\s*([\d,.]+)$/);
    const factor = unit === '100 kg' || unit === '100 pieces' ? 100 : /^(kg|dozen|piece)$/.test(unit) ? 1 : null;
    if (!crop || !range || !factor) return;
    const min = number(range[1]), max = number(range[2]);
    if (min == null || max == null || min <= 0 || max < min) return;
    rows.push({
      _id: 'arm-lahore-' + crop.toLowerCase().replace(/[^a-z0-9]+/g, '-'), crop, cropUrdu: '',
      market: 'Lahore', province: 'Punjab', category,
      priceMin: min / factor, priceMax: max / factor, priceAvg: null,
      unit: unit.includes('piece') ? 'PKR/piece' : unit === 'dozen' ? 'PKR/dozen' : 'PKR/kg',
      date, updatedAt: date, source: 'ARM Pakistan, citing AMIS Punjab',
      sourceUrl: ARM_URL, priceType: 'range', verified: false,
    });
  });
  return rows;
}

function collection() {
  if (mongoose.connection.readyState === 1) return mongoose.connection.db.collection('mandi_feed_cache');
  if (process.env.NODE_ENV === 'production') {
    const error = new Error('Mandi cache database unavailable. Please try again later.');
    error.status = 503;
    throw error;
  }
  return null;
}
async function read(id) {
  const db = collection();
  return db ? db.findOne({ _id: id }) : memory.get(id);
}
async function write(id, fields) {
  const db = collection();
  if (db) await db.updateOne({ _id: id }, { $set: fields }, { upsert: true });
  else memory.set(id, { ...memory.get(id), ...fields });
}
// One atomic reservation for the entire provider, not per browser/query,
// so concurrent serverless instances and manual refreshes cannot spend quota.
async function reserve(id) {
  const db = collection();
  const now = new Date();
  const lease = { nextAllowedAt: new Date(+now + REFRESH_MS), token: randomUUID() };
  if (!db) {
    if (+(memory.get(id)?.nextAllowedAt || 0) > +now) return null;
    memory.set(id, lease);
    return lease;
  }
  try {
    await db.updateOne({ _id: id }, { $setOnInsert: { nextAllowedAt: new Date(0) } }, { upsert: true });
  } catch (e) { if (e.code !== 11000) throw e; }
  return db.findOneAndUpdate({ _id: id, nextAllowedAt: { $lte: now } }, { $set: lease }, { returnDocument: 'after' });
}
async function cooldown(id, token, until) {
  const db = collection();
  if (db) await db.updateOne({ _id: id, token }, { $set: { nextAllowedAt: new Date(until) } });
  else if (memory.get(id)?.token === token) memory.set(id, { ...memory.get(id), nextAllowedAt: new Date(until) });
}
function usable(doc) {
  return doc?.rows?.length && Date.now() - doc.fetchedAt < MAX_AGE && doc.rows.some(r => Date.now() - Date.parse(r.date) < MAX_AGE);
}
function result(doc, cached, nextRetryAt = null) {
  const rows = doc.rows.filter(r => Date.now() - Date.parse(r.date) < MAX_AGE)
    // Exclude older inline-date rows left over from the original parser's
    // first deployed cache without refetching or spending provider quota.
    .filter(r => r.priceType !== 'range' || !/\s·\s\d{1,2}\s+[A-Za-z]+\s+\d{4}/.test(r.crop))
    .map(r => r.priceType === 'range' ? { ...r, source: 'ARM Pakistan, citing AMIS Punjab' } : r);
  const date = rows.map(r => r.date).sort().at(-1);
  const stale = date !== localDate();
  return { rows, fetchedAt: doc.fetchedAt, dataDate: date, stale, cached, priceType: rows[0].priceType,
    source: rows[0].source, sourceUrl: rows[0].sourceUrl, nextRetryAt, live: !stale && rows[0].priceType === 'fqp' };
}
async function fromProvider(id, control, loader) {
  const existing = await read(id);
  if (usable(existing) && Date.now() - existing.fetchedAt < REFRESH_MS) return result(existing, true);
  const lease = await reserve(control);
  if (!lease) {
    if (usable(existing)) return result(existing, true, (await read(control))?.nextAllowedAt);
    // Another instance may be fetching the first result. Briefly wait for it.
    for (let i = 0; i < 3; i++) {
      await new Promise(resolve => setTimeout(resolve, 300));
      const fresh = await read(id);
      if (usable(fresh)) return result(fresh, true);
    }
    return null;
  }
  try {
    const rows = await loader();
    if (!rows.length) throw new Error('No recent published quotations received.');
    const doc = { rows, fetchedAt: Date.now() };
    if (!usable(doc)) throw new Error('Source quotations are older than seven days.');
    await write(id, doc);
    return result(doc, false);
  } catch (error) {
    if (error.upstreamStatus === 429) await cooldown(control, lease.token, nextReset(Date.now(), error.retryAfter));
    console.warn('Mandi provider unavailable:', control, error.message);
    if (usable(existing)) return result(existing, true, (await read(control))?.nextAllowedAt);
    return null;
  }
}
function selection(query) {
  const params = new URLSearchParams();
  for (const k of ['market', 'province', 'commodity', 'crop']) {
    if (typeof query[k] === 'string' && /^[a-z0-9 _()-]{1,60}$/i.test(query[k])) params.set(k, query[k].trim().toLowerCase());
  }
  if (!params.size) params.set('market', (process.env.PAKDATAHUB_DEFAULT_MARKET || 'lahore').toLowerCase());
  params.sort();
  return params;
}
async function loadPrices(params) {
  const key = process.env.PAKDATAHUB_API_KEY;
  const control = 'pakdatahub:control';
  const main = key ? await fromProvider('pakdatahub:' + params, control, async () => {
    const response = await fetch(`${API_ROOT}/latest?${params}`, { headers: { 'X-API-Key': key, Accept: 'application/json' }, timeout: 6500 });
    if (!response.ok) {
      const e = new Error('Upstream HTTP ' + response.status);
      e.upstreamStatus = response.status;
      e.retryAfter = response.headers.get('retry-after');
      throw e;
    }
    return normalizeRows(await response.json());
  }) : null;
  // Prefer current daily FQP; otherwise offer the independently published
  // Lahore price range without claiming that it is FQP or an official API.
  if (main && !main.stale) return main;
  const lahore = params.get('market') === 'lahore' && !params.has('province') && !params.has('crop') && !params.has('commodity');
  if (lahore) {
    const fallback = await fromProvider('arm:lahore', 'arm:control', async () => {
      const response = await fetch(ARM_URL, { headers: { Accept: 'text/html' }, timeout: 6500, size: 2 * 1024 * 1024 });
      if (!response.ok) {
        const e = new Error('Upstream HTTP ' + response.status);
        e.upstreamStatus = response.status;
        e.retryAfter = response.headers.get('retry-after');
        throw e;
      }
      return normalizeArmRows(await response.text());
    });
    if (fallback && (!main || fallback.dataDate > main.dataDate)) return { ...fallback, primaryUnavailable: true };
  }
  if (main) return main;
  const error = new Error('Published mandi rates temporarily unavailable. Try again later or check the linked market reference.');
  error.status = 503;
  error.nextRetryAt = (await read(control))?.nextAllowedAt || null;
  throw error;
}
async function getLiveMandiPrices(query = {}) {
  const params = selection(query);
  const id = params.toString();
  if (!inFlight.has(id)) inFlight.set(id, loadPrices(params).finally(() => inFlight.delete(id)));
  return inFlight.get(id);
}
module.exports = { getLiveMandiPrices, normalizeRows, normalizeArmRows, nextReset, localDate };
