/* Pentarch Systems demos: shared storage guard.
   All demos on this site share one browser storage allowance (about 5 MB).
   When a demo's save does not fit, clear other demos' large saved data and
   try again; if it still does not fit, keep the data in memory for this visit
   so the demo always opens. */
(function () {
  try {
    var S = window.Storage && Storage.prototype;
    if (!S || S.__pentarchGuard) return;
    S.__pentarchGuard = true;
    var m = location.pathname.match(/\/demo\/([^\/]+)\//) || location.pathname.match(/\/([^\/]+)\/(?:index\.html)?$/);
    var slug = m ? m[1].toLowerCase() : '';
    var setItem = S.setItem, getItem = S.getItem, removeItem = S.removeItem;
    var memory = {};
    function isQuota(e) {
      return e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
    }
    function evictOthers(store, keep) {
      var keys = [];
      for (var i = 0; i < store.length; i++) {
        var k = store.key(i);
        if (!k || k === keep) continue;
        if (slug && k.toLowerCase().indexOf(slug) !== -1) continue;
        var v = getItem.call(store, k) || '';
        if (v.length > 20000) keys.push([k, v.length]);
      }
      keys.sort(function (a, b) { return b[1] - a[1]; });
      return keys;
    }
    S.setItem = function (key, value) {
      try {
        setItem.call(this, key, value);
        delete memory[key];
      } catch (e) {
        if (!isQuota(e)) throw e;
        var others = evictOthers(this, key);
        for (var i = 0; i < others.length; i++) {
          removeItem.call(this, others[i][0]);
          try { setItem.call(this, key, value); delete memory[key]; return; } catch (e2) { if (!isQuota(e2)) throw e2; }
        }
        memory[key] = String(value);
      }
    };
    S.getItem = function (key) {
      if (Object.prototype.hasOwnProperty.call(memory, key)) return memory[key];
      return getItem.call(this, key);
    };
    S.removeItem = function (key) {
      delete memory[key];
      return removeItem.call(this, key);
    };
  } catch (err) { /* never block a demo */ }
})();
