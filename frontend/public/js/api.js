/* Single frontend API client. Secrets belong only in backend/.env. */
(function (root) {
  'use strict';
  const BASE = '/api';
  root.AGRI_API_BASE = BASE;
  async function request(endpoint, options = {}) {
    if (typeof endpoint !== 'string' || !endpoint.startsWith('/') || endpoint.startsWith('//')) throw new Error('Invalid API endpoint');
    const { body, auth = true, timeout = 18000, ...init } = options;
    const headers = new Headers(init.headers || {});
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    const token = root.AgriStore.session().token;
    if (auth && token && !headers.has('Authorization')) headers.set('Authorization', 'Bearer ' + token);
    let payload = body;
    if (body != null && !(body instanceof FormData) && typeof body !== 'string') {
      headers.set('Content-Type', 'application/json'); payload = JSON.stringify(body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      return await fetch(BASE + endpoint, { ...init, body: payload, headers, signal: init.signal || controller.signal, cache: 'no-store' });
    } catch (error) {
      throw new Error(error.name === 'AbortError' ? 'Request timed out. Please try again.' : 'Backend unavailable. Check your connection and try again.');
    } finally { clearTimeout(timer); }
  }
  async function readJson(response, label = 'Service') {
    if (!(response.headers.get('content-type') || '').includes('application/json')) throw new Error(label + ' is unavailable. Check backend deployment.');
    let data;
    try { data = await response.json(); } catch { throw new Error(label + ' returned invalid data.'); }
    if (!response.ok) { const error = new Error(data?.error || label + ' request failed'); error.status = response.status; throw error; }
    return data;
  }
  const post = (path, body, options = {}) => request(path, { ...options, method: 'POST', body });
  const query = (key, value) => '?' + new URLSearchParams({[key]: value});
  root.AgriAPI = Object.freeze({
    request, readJson,
    login: body => post('/auth/login', body, { auth: false }),
    register: body => post('/auth/register', body, { auth: false }),
    me: () => request('/auth/me'),
    weather: city => request('/weather/' + encodeURIComponent(city)),
    forecast: city => request('/forecast/' + encodeURIComponent(city)),
    reverseGeo: (lat, lon) => request('/reverse-geo?' + new URLSearchParams({lat,lon})),
    mandi: (limit = 250) => request('/mandi' + query('limit', limit)),
    mandiSummary: () => request('/mandi/summary'),
    schemes: () => request('/schemes'),
    chat: body => post('/chat', body, {timeout: 30000}),
    reviews: () => request('/reviews'),
    submitReview: body => post('/reviews', body),
    news: () => request('/news'),
    contact: body => post('/contact', body)
  });
})(window);
