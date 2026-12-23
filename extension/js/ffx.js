/* Carlly Auto | lit un .ffx : sa vraie courbe et son moment fort (celui qui tombe sur le beat) */
window.CAFfx = (function () {
  function info(b) {
    var dv = new DataView(b.buffer, b.byteOffset, b.length), P = [], i, k, s = '';
    for (i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    var kind = /twixtor/i.test(s) || s.indexOf('ADBE Time Remapping') >= 0 ? 'time' : s.indexOf('ADBE Transform Group') >= 0 ? 'layer' : 'fx';
    for (i = s.indexOf('lhd3'); i >= 0; i = s.indexOf('lhd3', i + 4)) {
      var h = i + 8; if (h + 20 > b.length) break;
      var n = dv.getUint16(h + 10), rs = dv.getUint16(h + 18), hs = dv.getUint32(i + 4), j = h + hs + (hs & 1);
      if (n < 2 || rs < 16 || s.substr(j, 4) !== 'ldat' || j + 8 + n * rs > b.length) continue;
      var q = []; for (k = 0; k < n; k++) q.push([dv.getInt32(j + 8 + k * rs), dv.getFloat64(j + 16 + k * rs)]);
      if (q.every(function (p) { return isFinite(p[1]); })) P.push(q);
    }
    /* même règle que dans After Effects (ca_span) */
    var sc = {}, best = null, bs = -1, main = null, ms = -1, a = 1e12, z = -1e12;
    P.forEach(function (q) {
      var v = q.map(function (p) { return p[1]; }), mn = Math.min.apply(0, v), mx = Math.max.apply(0, v), r = mx - mn, ma = Math.max(Math.abs(mn), Math.abs(mx)), bump = 0;
      a = Math.min(a, q[0][0]); z = Math.max(z, q[q.length - 1][0]); if (r < 1e-9) return;
      var d = v.map(function (x) { var y = Math.min(Math.abs(x - v[0]), Math.abs(x - v[v.length - 1])) / r; bump = Math.max(bump, y); return y; });
      q.forEach(function (p, i) { sc[p[0]] = (sc[p[0]] || 0) + (bump > 0.1 ? d[i] / bump : Math.abs(v[i]) / ma); });
      if (bump + q.length / 100 > ms) { ms = bump + q.length / 100; main = q; }
    });
    Object.keys(sc).map(Number).sort(function (x, y) { return x - y; }).forEach(function (t) { if (sc[t] > bs + 1e-9) { bs = sc[t]; best = t; } });
    if (!main || z <= a) return { kind: kind, pts: null };
    if (kind === 'time') best = a;
    var v = main.map(function (p) { return p[1]; }), mn = Math.min.apply(0, v), mx = Math.max.apply(0, v);
    return { kind: kind, peak: (best - a) / (z - a), pts: main.map(function (p) { return [(p[0] - a) / (z - a), (p[1] - mn) / (mx - mn)]; }) };
  }
  function file(path) {
    try {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64); if (r.err) return { kind: 'fx', pts: null };
      var s = atob(r.data), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return info(u);
    } catch (e) { return { kind: 'fx', pts: null }; }
  }
  /* dessin : la courbe, et un trait là où tombe le beat */
  function svg(o) {
    var X = function (t) { return (14 + t * 102).toFixed(1); }, Y = function (v) { return (58 - v * 42).toFixed(1); }, d, i, p = o.pts;
    if (!p) return '<svg viewBox="0 0 130 74" preserveAspectRatio="none"><path d="M14 37H116"/></svg>';
    d = 'M' + X(p[0][0]) + ' ' + Y(p[0][1]);
    for (i = 1; i < p.length; i++) { var m = (+X(p[i - 1][0]) + +X(p[i][0])) / 2; d += 'C' + m + ' ' + Y(p[i - 1][1]) + ' ' + m + ' ' + Y(p[i][1]) + ' ' + X(p[i][0]) + ' ' + Y(p[i][1]); }
    return '<svg viewBox="0 0 130 74" preserveAspectRatio="none"><line x1="' + X(o.peak) + '" x2="' + X(o.peak) + '" y1="0" y2="74"/><path d="' + d + '"/></svg>';
  }
  return { info: info, file: file, svg: svg };
})();
