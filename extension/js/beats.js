/* Carlly - Pris | détection des beats (dans le panneau, sans AE) */
window.CPBeats = (function () {
  /* samples : Float32Array mono, sr : fréquence. sens : 'low' | 'normal' | 'high' */
  function detect(samples, sr, sens) {
    var hop = Math.round(sr / 100), n = Math.floor(samples.length / hop);
    var low = new Float32Array(n), full = new Float32Array(n);
    var a = Math.exp(-2 * Math.PI * 160 / sr), y = 0, i, j;
    for (i = 0; i < n; i++) {
      var sl = 0, sf = 0, base = i * hop;
      for (j = 0; j < hop; j++) { var s = samples[base + j]; y = (1 - a) * s + a * y; sl += y * y; sf += s * s; }
      low[i] = Math.log(1e-7 + sl / hop); full[i] = Math.log(1e-7 + sf / hop);
    }
    var flux = new Float32Array(n);
    for (i = 1; i < n; i++) flux[i] = Math.max(0, low[i] - low[i - 1]) * 0.75 + Math.max(0, full[i] - full[i - 1]) * 0.25;
    var cfg = { low: [2.2, 0.36], normal: [1.6, 0.26], high: [1.1, 0.17] }[sens || 'normal'];
    var W = 50, out = [], lastT = -9;
    for (i = 2; i < n - 2; i++) {
      var f = flux[i];
      if (f <= flux[i - 1] || f < flux[i + 1] || f < flux[i - 2] || f < flux[i + 2]) continue;
      var lo = Math.max(0, i - W), hi = Math.min(n, i + W), m = 0, v = 0, c = hi - lo;
      for (j = lo; j < hi; j++) m += flux[j]; m /= c;
      for (j = lo; j < hi; j++) v += (flux[j] - m) * (flux[j] - m); v = Math.sqrt(v / c);
      if (f < m + cfg[0] * v || f < 0.08) continue;
      var t = i * hop / sr;
      if (t - lastT < cfg[1]) { if (out.length && f > out[out.length - 1].f) { out[out.length - 1] = { t: t, f: f }; lastT = t; } continue; }
      out.push({ t: t, f: f }); lastT = t;
    }
    return out.map(function (o) { return Math.max(0, o.t - 0.01); });
  }

  /* lit un fichier audio via CEP et renvoie les beats (en secondes du fichier) */
  function fromFile(path, sens, cb) {
    try {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64);
      if (r.err) return cb('Impossible de lire le fichier audio (' + r.err + ').');
      var bin = atob(r.data), buf = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.decodeAudioData(buf.buffer, function (ab) {
        var L = ab.getChannelData(0), R = ab.numberOfChannels > 1 ? ab.getChannelData(1) : L, m = new Float32Array(L.length);
        for (var k = 0; k < L.length; k++) m[k] = (L[k] + R[k]) * 0.5;
        try { ctx.close(); } catch (e) { }
        cb(null, detect(m, ab.sampleRate, sens));
      }, function () { cb('Format audio non lu. Convertis ta musique en .wav ou .mp3, ou marque les beats toi-même.'); });
    } catch (e) { cb('Erreur de lecture : ' + e.message); }
  }
  return { detect: detect, fromFile: fromFile };
})();
