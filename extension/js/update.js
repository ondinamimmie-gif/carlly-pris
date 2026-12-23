/* Carlly Auto | mises à jour en un clic, sans fermer After Effects */
window.CAUpdate = (function () {
  var REPO = 'ondinamimmie-gif/carlly-pris', BR = 'carlly-auto', cep = window.__adobe_cep__;
  function sys(t) { if (!cep) return ''; var p = decodeURI(cep.getSystemPath(t).replace(/^file:\/\//, '')); return (/^\/[A-Za-z]:/.test(p) ? p.substring(1) : p).replace(/\\/g, '/').replace(/\/$/, ''); }
  function local() { try { return JSON.parse(window.cep.fs.readFile(sys('extension') + '/version.json').data); } catch (e) { return { version: '1.0.0', files: {} }; } }
  function newer(a, b) { a = a.split('.'); b = b.split('.'); for (var i = 0; i < 3; i++) { var d = (+a[i] || 0) - (+b[i] || 0); if (d) return d > 0; } return false; }
  function get(u) { return fetch(u + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }); }
  function text(b) { return new TextDecoder('utf-8').decode(b); }
  function check() {
    /* on vise l'envoi exact, pour ne jamais tomber sur une vieille copie en cache */
    return get('https://api.github.com/repos/' + REPO + '/commits/' + BR).then(function (b) { return JSON.parse(text(b)).sha; }, function () { return BR; }).then(function (ref) {
      var base = 'https://raw.githubusercontent.com/' + REPO + '/' + ref + '/extension/';
      return get(base + 'version.json').then(function (b) { var r = JSON.parse(text(b)), l = local(); return { base: base, remote: r, local: l, available: newer(r.version, l.version) }; });
    });
  }
  function sha(buf) { return window.crypto && crypto.subtle ? crypto.subtle.digest('SHA-1', buf).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }) : Promise.resolve(null); }
  /* tout est téléchargé et vérifié AVANT d'écrire : une coupure internet ne peut rien casser */
  function install(u) {
    var dir = sys('extension'), fs = window.cep.fs, L = Object.keys(u.remote.files).filter(function (f) { return u.local.files[f] !== u.remote.files[f]; });
    return Promise.all(L.map(function (f) {
      return get(u.base + f.split('/').map(encodeURIComponent).join('/')).then(function (b) { return sha(b).then(function (h) { if (h && h !== u.remote.files[f]) throw new Error('bad file'); return { f: f, b: new Uint8Array(b) }; }); });
    })).then(function (A) {
      A.forEach(function (x) {
        var s = '', i, p = dir; for (i = 0; i < x.b.length; i += 8192) s += String.fromCharCode.apply(null, x.b.subarray(i, i + 8192));
        x.f.split('/').slice(0, -1).forEach(function (d) { p += '/' + d; fs.makedir(p); });
        if (fs.writeFile(dir + '/' + x.f, btoa(s), window.cep.encoding.Base64).err) throw new Error("can't write");
      });
      if (fs.writeFile(dir + '/version.json', JSON.stringify(u.remote)).err) throw new Error("can't write");
    });
  }
  return { check: check, install: install, sys: sys, local: local };
})();
