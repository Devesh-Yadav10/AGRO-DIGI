const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'expense-csv.js'), 'utf8');
const header = 'Date,Description,Category,Amount (Rs)\r\n';
function setup() {
  const effects = [];
  const timers = [];
  let blob;
  const link = { click() { effects.push('click'); }, remove() { effects.push('remove'); } };
  const window = {
    Blob,
    URL: {
      createObjectURL(value) { blob = value; effects.push('create'); return 'blob:synthetic'; },
      revokeObjectURL(url) { assert.equal(url, 'blob:synthetic'); effects.push('revoke'); }
    },
    document: {
      createElement(tag) { assert.equal(tag, 'a'); return link; },
      body: { appendChild(value) { assert.equal(value, link); effects.push('append'); } }
    },
    setTimeout(fn) { timers.push(fn); }
  };
  vm.runInNewContext(source, { window });
  return { csv: window.AgriExpenseCsv, effects, timers, link, getBlob: () => blob };
}

test('empty export has a header and triggers no download', () => {
  const { csv, effects } = setup();
  assert.equal(csv.serialize([]), header);
  assert.equal(csv.download([]), false);
  assert.deepEqual(effects, []);
});

test('normal rows retain numeric amounts and existing records', () => {
  const { csv } = setup();
  const record = Object.freeze({ date: '26/12/2026', desc: 'DAP fertilizer', category: 'fertilizer', amount: 1250.5 });
  assert.equal(csv.serialize(Object.freeze([record])), header + '"26/12/2026","DAP fertilizer","fertilizer",1250.5\r\n');
  assert.equal(record.desc, 'DAP fertilizer');
});

test('commas, double quotes, line breaks and Unicode remain part of one quoted cell', () => {
  const { csv } = setup();
  const record = { date: '26/12/2026', desc: 'Seeds, "premium"\nبیج', category: 'seeds', amount: 20 };
  assert.equal(csv.serialize([record]), header + '"26/12/2026","Seeds, ""premium""\nبیج","seeds",20\r\n');
});

test('formula-like text is prefixed even after whitespace and in unexpected stored fields', () => {
  const { csv } = setup();
  for (const value of ['=1+1', '+1', '-1', '@SUM(A1)', '  =1+1', '\ttext', '\rtext', '\ntext', '＝1+1', '\uFEFF=1']) {
    const row = { date: value, desc: value, category: value, amount: value };
    const safe = '"' + "'" + value + '"';
    assert.equal(csv.serialize([row]), header + [safe, safe, safe, safe].join(',') + '\r\n');
  }
});

test('download only occurs when called, includes a UTF-8 BOM, and releases the object URL', async () => {
  const { csv, effects, timers, link, getBlob } = setup();
  assert.deepEqual(effects, []);
  assert.equal(csv.download([{ date: 'today', desc: 'Seeds', category: 'seeds', amount: 10 }]), true);
  assert.deepEqual(effects, ['create', 'append', 'click', 'remove']);
  assert.equal(link.href, 'blob:synthetic');
  assert.equal(link.download, 'agriportal_expenses.csv');
  const blob = getBlob();
  assert.equal(blob.type, 'text/csv;charset=utf-8');
  assert.deepEqual(Array.from(new Uint8Array(await blob.arrayBuffer()).slice(0, 3)), [239, 187, 191]);
  assert.equal(await blob.text(), header + '"today","Seeds","seeds",10\r\n');
  timers[0]();
  assert.deepEqual(effects, ['create', 'append', 'click', 'remove', 'revoke']);
});

test('dashboard loads the CSV helper before the expense handler', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'templates', 'dashboard.html'), 'utf8');
  const helper = html.indexOf('src="/js/expense-csv.js"');
  assert.ok(helper >= 0 && helper < html.indexOf('src="/js/dashboard.js"'));
  const dashboard = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'dashboard.js'), 'utf8');
  assert.match(dashboard, /AgriExpenseCsv\.download\(expenses\)/);
});
