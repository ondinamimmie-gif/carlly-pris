/* Carlly - Pris | lit un .ffx pour compter ses moments de clés (toutes propriétés confondues) */
window.CPFfx = (function () {
  function count(bytes) {
    var seen = {}, n = 0, i, L = bytes.length;
    function u32(o) { return ((bytes[o] << 24) >>> 0) + (bytes[o + 1] << 16) + (bytes[o + 2] << 8) + bytes[o + 3]; }
    function u16(o) { return (bytes[o] << 8) + bytes[o + 1]; }
    for (i = 0; i < L - 60; i++) {
      if (bytes[i] !== 0x6C || bytes[i + 1] !== 0x68 || bytes[i + 2] !== 0x64 || bytes[i + 3] !== 0x33) continue; /* 'lhd3' */
      var h = i + 8, keys = u16(h + 10), rs = u16(h + 18);
      var hs = u32(i + 4), j = h + hs + (hs & 1);
      if (keys < 1 || rs < 4) continue;
      /* le bloc 'ldat' suit : une fiche par clé, le temps au début de chaque fiche */
      if (!(bytes[j] === 0x6C && bytes[j + 1] === 0x64 && bytes[j + 2] === 0x61 && bytes[j + 3] === 0x74)) continue;
      var d = j + 8;
      for (var k = 0; k < keys; k++) { var t = u32(d + k * rs); if (!seen[t]) { seen[t] = 1; n++; } }
    }
    return n;
  }
  function fromFile(path) {
    try {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64); if (r.err) return 0;
      var bin = atob(r.data), b = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return count(b);
    } catch (e) { return 0; }
  }
  /* -> {n: nb de moments de clé, peak: n° (1..n) de la clé la plus haute} */
  function info(bytes) {
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), all = {}, score = {}, i;
    for (i = 0; i < bytes.length - 60; i++) {
      if (bytes[i] !== 0x6C || bytes[i + 1] !== 0x68 || bytes[i + 2] !== 0x64 || bytes[i + 3] !== 0x33) continue;
      var h = i + 8, keys = dv.getUint16(h + 10), rs = dv.getUint16(h + 18), hs = dv.getUint32(i + 4), j = h + hs + (hs & 1);
      if (keys < 1 || rs < 16 || !(bytes[j] === 0x6C && bytes[j + 1] === 0x64 && bytes[j + 2] === 0x61 && bytes[j + 3] === 0x74)) continue;
      var d = j + 8, ks = [], mn = 1e12, mxv = -1e12, ma = 0, k;
      for (k = 0; k < keys; k++) { var t = dv.getUint32(d + k * rs), v = dv.getFloat64(d + k * rs + 8); all[t] = 1; ks.push([t, v]); if (v < mn) mn = v; if (v > mxv) mxv = v; if (Math.abs(v) > ma) ma = Math.abs(v); }
      /* la clé la plus éloignée de zéro (positive ou négative) */
      if (mxv - mn > 1e-9 && ma > 1e-9) ks.forEach(function (q) { score[q[0]] = (score[q[0]] || 0) + Math.abs(q[1]) / ma; });
    }
    var ts = Object.keys(all).map(Number).sort(function (a, b) { return a - b; }), best = 0, bs = -1;
    ts.forEach(function (t, idx) { if ((score[t] || 0) > bs + 1e-9) { bs = score[t] || 0; best = idx; } });
    return { n: ts.length, peak: ts.length ? best + 1 : 0 };
  }
  function infoFile(path) {
    try {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64); if (r.err) return { n: 0, peak: 0 };
      var bin = atob(r.data), b = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return info(b);
    } catch (e) { return { n: 0, peak: 0 }; }
  }
  return { count: count, fromFile: fromFile, info: info, infoFile: infoFile };
})();
