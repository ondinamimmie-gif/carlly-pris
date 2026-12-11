/* Carlly - Pris | mises à jour automatiques depuis GitHub */
window.CPUpdate = (function () {
  var RAW = 'https://raw.githubusercontent.com/ondinamimmie-gif/carlly-pris/main/extension/';
  var cep = window.__adobe_cep__;

  function sysPath(type) {
    if (!cep) return null;
    var p = cep.getSystemPath(type);
    p = decodeURI(p.replace(/^file:\/\//, ''));
    if (/^\/[A-Za-z]:/.test(p)) p = p.substring(1);
    return p.replace(/\/$/, '');
  }
  function extDir() { return sysPath('extension'); }
  function readLocal() {
    try { var r = window.cep.fs.readFile(extDir() + '/version.json'); if (!r.err) return JSON.parse(r.data); } catch (e) { }
    return { version: '0', files: {} };
  }
  function get(url, bin) {
    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return bin ? r.arrayBuffer() : r.text();
    });
  }
  function b64(buf) {
    var s = '', a = new Uint8Array(buf), i;
    for (i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function newer(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d > 0; }
    return false;
  }

  /* -> {available, local, remote} */
  function check() {
    var local = readLocal();
    return get(RAW + 'version.json').then(function (t) {
      var remote = JSON.parse(t);
      return { available: newer(remote.version, local.version), local: local, remote: remote };
    });
  }

  /* télécharge uniquement les fichiers qui ont changé, puis écrit version.json */
  function install(info, progress) {
    var dir = extDir(), todo = [];
    Object.keys(info.remote.files).forEach(function (f) { if (info.local.files[f] !== info.remote.files[f]) todo.push(f); });
    var i = 0;
    function next() {
      if (i >= todo.length) {
        window.cep.fs.writeFile(dir + '/version.json', JSON.stringify(info.remote, null, 1));
        return Promise.resolve(todo);
      }
      var f = todo[i++], bin = true; /* octets exacts (garde le BOM du .jsx) */
      if (progress) progress(i, todo.length, f);
      return get(RAW + f.split('/').map(encodeURIComponent).join('/'), bin).then(function (data) {
        var full = dir + '/' + f, folder = full.substring(0, full.lastIndexOf('/'));
        window.cep.fs.makedir(folder);
        var w = bin ? window.cep.fs.writeFile(full, b64(data), window.cep.encoding.Base64) : window.cep.fs.writeFile(full, data);
        if (w.err) throw new Error('écriture impossible : ' + f);
        return next();
      });
    }
    return next();
  }
  return { check: check, install: install, extDir: extDir, sysPath: sysPath, local: readLocal };
})();
