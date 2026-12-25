/* =========================================================================
   kt-gas-shim.js — Zero /u/1/ Polyfill for google.script.run (GitHub Pages)
   ========================================================================= */
(function () {
  window.KT_API_URL = window.KT_API_URL ||
    'https://script.google.com/macros/s/AKfycbxyjD7Y3hcJQ_uotx6lxw6hUl6x5ljGPe5TCFciX7BvpZsY-o9HiH-KCuq7NnCSHxY0/exec';

  function makeRunner(state) {
    return new Proxy({}, {
      get: function (_target, prop) {
        if (prop === 'withSuccessHandler') {
          return function (fn) {
            return makeRunner({ ok: fn, fail: state.fail, obj: state.obj });
          };
        }
        if (prop === 'withFailureHandler') {
          return function (fn) {
            return makeRunner({ ok: state.ok, fail: fn, obj: state.obj });
          };
        }
        if (prop === 'withUserObject') {
          return function (obj) {
            return makeRunner({ ok: state.ok, fail: state.fail, obj: obj });
          };
        }
        if (typeof prop !== 'string') return undefined;

        return function () {
          // IMPORTANT: convert `arguments` to a real Array before JSON.stringify
          var args = Array.prototype.slice.call(arguments);
          fetch(window.KT_API_URL, {
            method: 'POST',
            credentials: 'omit',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ fn: prop, args: args })
          })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              if (res && res.ok) {
                if (typeof state.ok === 'function') state.ok(res.data, state.obj);
              } else {
                var errMsg = (res && res.error) ? res.error : 'Server error';
                if (typeof state.fail === 'function') state.fail(new Error(errMsg), state.obj);
              }
            })
            .catch(function (err) {
              if (typeof state.fail === 'function') state.fail(err, state.obj);
            });
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = makeRunner({ ok: null, fail: null, obj: undefined });
})();
