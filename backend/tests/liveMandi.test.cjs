const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const source = fs.readFileSync(require('node:path').join(__dirname, '../server/services/liveMandi.js'), 'utf8');
function service(fetch, collection = null) {
  const exports = {};
  const context = {
    module: { exports }, process: { env: { PAKDATAHUB_API_KEY: 'test' } },
    console: { warn() {} }, Date, URLSearchParams, setTimeout: fn => { fn(); },
    require(name) {
      if (name === 'node-fetch') return fetch;
      if (name === 'mongoose') return { connection: collection ?
        { readyState: 1, db: { collection: () => collection } } : { readyState: 0 } };
      if (name === 'cheerio') return {};
      if (name === 'crypto') return { randomUUID };
      throw Error(name);
    },
  };
  vm.runInNewContext(source, context);
  return context.module.exports;
}
function record(date) {
  return { commodity: 'Tomato', market: 'Lahore', province: 'Punjab', date, fqp: 4400, fqp_per_kg: 44, min: 4000, max: 4800 };
}
function mockCollection() {
  const docs = new Map();
  return {
    async findOne(q) { return docs.get(q._id); },
    async updateOne(q, patch) {
      const old = docs.get(q._id);
      if (q.token && old?.token !== q.token) return;
      if (old) docs.set(q._id, { ...old, ...patch.$set });
      else docs.set(q._id, { _id: q._id, ...patch.$setOnInsert, ...patch.$set });
    },
    async findOneAndUpdate(q, patch) {
      const old = docs.get(q._id);
      if (!old || old.nextAllowedAt > q.nextAllowedAt.$lte) return null;
      const doc = { ...old, ...patch.$set }; docs.set(q._id, doc); return doc;
    },
  };
}
test('normalizes documented raw vs per-kg values without fabricating bounds', () => {
  const svc = service(async()=>{});
  const [row] = svc.normalizeRows([record(svc.localDate())]);
  assert.equal(row.priceAvg, 44);
  assert.equal(row.priceMin, 40);
  assert.equal(row.priceMax, 48);
  assert.equal(row.unit, 'PKR/kg');
  assert.equal(svc.normalizeRows([{ ...record(svc.localDate()), date: 'bad' }]).length, 0);
});
test('provider cache persists between independent instances', async () => {
  const db = mockCollection();
  let count = 0;
  const fetch = async () => { count++; return { ok: true, json: async () => [record(svc.localDate())] }; };
  const svc = service(fetch, db);
  const next = service(fetch, db);
  const first = await svc.getLiveMandiPrices({ market: 'lahore' });
  const second = await next.getLiveMandiPrices({ market: 'lahore' });
  assert.equal(first.rows[0].priceAvg, 44);
  assert.equal(second.cached, true);
  assert.equal(count, 1);
});
test('429 starts provider-wide cooldown instead of retrying another query', async () => {
  let count = 0;
  const db = mockCollection();
  const fetch = async () => { count++; return { ok: false, status: 429, headers: { get: () => '30' } }; };
  const svc = service(fetch, db);
  await assert.rejects(svc.getLiveMandiPrices({ market: 'multan' }), /temporarily unavailable/);
  await assert.rejects(service(fetch, db).getLiveMandiPrices({ market: 'karachi' }), /temporarily unavailable/);
  assert.equal(count, 1);
  const now = Date.parse('2026-12-23T12:00:00Z');
  assert.equal(svc.nextReset(now, '30'), Date.parse('2026-12-24T00:00:00Z'));
});
