/**
 * Kayakanatha Trust - Co-Op Bank Andolana
 * GitHub Pages API Bridge (replaces google.script.run with Zero-/u/1/ fetch)
 */
(function() {
  'use strict';

  const KT_API_URL = 'https://script.google.com/macros/s/AKfycbxyjD7Y3hcJQ_uotx6lxw6hUl6x5ljGPe5TCFciX7BvpZsY-o9HiH-KCuq7NnCSHxY0/exec';
  window.KT_API_URL = KT_API_URL;
  window.KT_DEFAULT_APP_ID = new URLSearchParams(window.location.search).get('app') || '';

  function callApi(fnName, args, onOk, onErr) {
    fetch(KT_API_URL, {
      method: 'POST',
      credentials: 'omit',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fnName, args: args })
    })
      .then(function(r) { return r.text(); })
      .then(function(txt) {
        let data;
        try { data = JSON.parse(txt); }
        catch (e) { throw new Error('Invalid server response.'); }
        if (typeof onOk === 'function') onOk(data);
      })
      .catch(function(err) {
        if (typeof onErr === 'function') onErr(err);
        else console.error('KT API Error [' + fnName + ']:', err);
      });
  }

  function makeRunner(onOk, onErr) {
    return new Proxy({}, {
      get: function(_target, prop) {
        if (prop === 'withSuccessHandler') {
          return function(fn) { return makeRunner(fn, onErr); };
        }
        if (prop === 'withFailureHandler') {
          return function(fn) { return makeRunner(onOk, fn); };
        }
        if (prop === 'withUserObject') {
          return function() { return makeRunner(onOk, onErr); };
        }
        return function() {
          var args = Array.prototype.slice.call(arguments);
          callApi(String(prop), args, onOk, onErr);
        };
      }
    });
  }

  // Only install shim when running outside Google Apps Script iframe
  if (!window.google || !window.google.script || !window.google.script.run) {
    window.google = window.google || {};
    window.google.script = window.google.script || {};
    window.google.script.run = makeRunner(null, null);
  }
})();
