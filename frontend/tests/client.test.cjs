const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = file => fs.readFileSync(path.join(__dirname, '..', 'public','js',file),'utf8');
function setup(fetchImpl){
  const storage = new Map();
  const calls = [];
  const browser = {
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key,value) => storage.set(key,String(value)), removeItem: key => storage.delete(key) },
    addEventListener() {}
  };
  const context = vm.createContext({ window:browser, console, Headers, FormData, URLSearchParams, AbortController, setTimeout, clearTimeout,
    fetch: async (url,options) => {calls.push({url,options});if(fetchImpl)return fetchImpl(url,options);return new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json'}});} });
  vm.runInContext(source('store.js'),context);vm.runInContext(source('api.js'),context);
  return { ...browser, calls };
}
test('global store preserves browser state and publishes session updates',()=>{
 const {AgriStore}=setup();const changes=[];
 const unsubscribe=AgriStore.subscribe(key=>changes.push(key));
 AgriStore.write('agri_expenses',[{amount:100}]);assert.equal(AgriStore.read('agri_expenses')[0].amount,100);
 AgriStore.setSession('abc',{_id:'1',name:'Farmer'});assert.equal(AgriStore.session().token,'abc');
 AgriStore.clearSession();assert.equal(AgriStore.session().token,null);assert.equal(AgriStore.read('agri_expenses')[0].amount,100);
 assert.ok(changes.includes('token'));unsubscribe();
});
test('API endpoints are routed through /api and authenticated centrally',async()=>{
 const {AgriAPI,AgriStore,calls}=setup();AgriStore.setSession('test-token',{name:'Farmer'});
 await AgriAPI.weather('Chakwal');await AgriAPI.mandi(250);await AgriAPI.login({email:'farmer@example.test',password:'example'});await AgriAPI.submitReview({rating:5,comment:'Great'});
 assert.deepEqual(calls.map(c=>c.url),['/api/weather/Chakwal','/api/mandi?limit=250','/api/auth/login','/api/reviews']);
 assert.equal(calls[0].options.headers.get('Authorization'),'Bearer test-token');
 assert.equal(calls[2].options.headers.get('Authorization'),null);
 assert.equal(calls[3].options.headers.get('Content-Type'),'application/json');
 const invalid = new Response(JSON.stringify({error:'unavailable'}),{status:503,headers:{'Content-Type':'application/json'}});
 await assert.rejects(AgriAPI.readJson(invalid),/unavailable/);
});
test('dashboard uses only centralized API calls and keeps tomato photo diagnosis local',()=>{
 for(const file of ['dashboard.js','dashboard-summary.js','dashboard-profile.js','home.js','auth.js']){
  const code=source(file);assert.doesNotMatch(code,/\bfetch\(/);assert.doesNotMatch(code,/\blocalStorage\./);new vm.Script(code);
 }
 const dashboard=fs.readFileSync(path.join(__dirname,'..','templates','dashboard.html'),'utf8');
 assert.match(dashboard,/src="\/crop-diagnosis\.js"/);assert.doesNotMatch(dashboard,/\/diagnose['"]|firebase-config|type="module"/);
});

test('API reports network failures', async () => {
  const {AgriAPI} = setup(async () => {
    throw new Error('offline');
  });
  await assert.rejects(
    AgriAPI.request('/weather/test'),
    /Backend unavailable/
  );
});

test('API rejects malformed JSON responses', async () => {
  const {AgriAPI} = setup();
  const response = new Response('{invalid', {
    headers: {'Content-Type': 'application/json'}
  });
  await assert.rejects(
    AgriAPI.readJson(response, 'Weather'),
    /Weather returned invalid data/
  );
});

test('API rejects non-JSON provider responses', async () => {
  const {AgriAPI} = setup();
  const response = new Response('Unavailable', {
    headers: {'Content-Type': 'text/html'}
  });
  await assert.rejects(
    AgriAPI.readJson(response, 'Weather'),
    /Weather is unavailable/
  );
});

test('API reports request timeouts', async () => {
  const {AgriAPI} = setup((_url, {signal}) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      }, {once: true});
    })
  );
  await assert.rejects(
    AgriAPI.request('/weather/test', {timeout: 5}),
    /Request timed out/
  );
});

test('API preserves HTTP failure status and message', async () => {
  const {AgriAPI} = setup();
  const response = new Response(
    JSON.stringify({error: 'Provider unavailable'}),
    {
      status: 503,
      headers: {'Content-Type': 'application/json'}
    }
  );
  await assert.rejects(
    AgriAPI.readJson(response),
    error => error.status === 503 &&
      error.message === 'Provider unavailable'
  );
});
