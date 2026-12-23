/* Shared state and browser persistence for every AgriPortal page. */
(function (root) {
  'use strict';
  const fallback = new Map();
  const listeners = new Set();
  function get(key, defaultValue = null) {
    try { const value = root.localStorage.getItem(key); return value === null ? defaultValue : value; }
    catch { return fallback.has(key) ? fallback.get(key) : defaultValue; }
  }
  function notify(key, value) { listeners.forEach(fn => { try { fn(key, value); } catch (error) { console.error(error); } }); }
  function set(key, value) {
    const text = String(value); fallback.set(key, text);
    try { root.localStorage.setItem(key, text); } catch {}
    notify(key, text);
  }
  function remove(key) {
    fallback.delete(key); try { root.localStorage.removeItem(key); } catch {}
    notify(key, null);
  }
  function read(key, defaultValue = null) {
    try { return JSON.parse(get(key, 'null')) ?? defaultValue; } catch { return defaultValue; }
  }
  function write(key, value) { set(key, JSON.stringify(value)); }
  function session() { return { token: get('token'), user: read('user', null) }; }
  function setSession(token, user) {
    set('token', token); write('user', user);
    if (user.name) set('agri_user_name', user.name);
    if (user._id) set('agri_uid', user._id);
  }
  function clearSession() { ['token','user','agri_uid','kissan_token'].forEach(remove); }
  root.addEventListener('storage', event => { if (event.key) notify(event.key, event.newValue); });
  root.AgriStore = Object.freeze({ get, set, remove, read, write, session, setSession, clearSession,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  });
})(window);
