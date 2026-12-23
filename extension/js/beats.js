/* Carlly Auto | détection des beats, au millième de seconde (dans le panneau, sans After Effects) */
window.CABeats = (function () {
  /* force des attaques, 200 fois par seconde : ce qui apparaît dans chaque bande du spectre (kick, voix, claps…) */
  function novelty(x, sr) {
    var N = 2048, H = N / 2, hop = sr / 200, n = Math.floor((x.length - 1) / hop), i, j, k, b;
    var win = new Float32Array(N), cs = new Float32Array(H), sn = new Float32Array(H), rev = new Uint16Array(N), re = new Float32Array(N), im = new Float32Array(N);
    for (i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); var r = 0; for (j = 0; j < 11; j++) if (i & (1 << j)) r |= 1 << (10 - j); rev[i] = r; }
    for (i = 0; i < H; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = -Math.sin(2 * Math.PI * i / N); }
    var B = 30, ed = [], f0 = 35, f1 = Math.min(14000, sr / 2.1); for (b = 0; b <= B; b++) ed.push(Math.max(1 + b, Math.round(f0 * Math.pow(f1 / f0, b / B) * N / sr)));
    var S = new Float32Array(n * B), F = new Float32Array(n), Lo = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var c = Math.round(i * hop) - H;
      for (j = 0; j < N; j++) { k = c + j; re[rev[j]] = k >= 0 && k < x.length ? x[k] * win[j] : 0; im[j] = 0; }
      for (var sz = 2; sz <= N; sz <<= 1) { var h = sz >> 1, st = N / sz; for (j = 0; j < N; j += sz) for (k = 0; k < h; k++) { var w = k * st, p = j + k, q = p + h, tr = re[q] * cs[w] - im[q] * sn[w], ti = re[q] * sn[w] + im[q] * cs[w]; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; } }
      for (b = 0; b < B; b++) { var s = 0; for (k = ed[b]; k < Math.max(ed[b] + 1, ed[b + 1]); k++) s += Math.sqrt(re[k] * re[k] + im[k] * im[k]); S[i * B + b] = Math.log(1 + s * 0.5); }
    }
    for (i = 4; i < n; i++) for (b = 0; b < B; b++) {
      var o = (i - 4) * B, m = Math.max(S[o + b], b ? S[o + b - 1] : 0, b < B - 1 ? S[o + b + 1] : 0), d = S[i * B + b] - m;
      if (d > 0) { F[i] += d; if (b < 8) Lo[i] += d; }
    }
    var mf = 0, ml = 0; for (i = 0; i < n; i++) { mf += F[i]; ml += Lo[i]; }
    if (!mf) return F;
    for (i = 0; i < n; i++) F[i] = F[i] / mf + (ml ? 0.6 * Lo[i] / ml : 0);
    /* moins la moyenne locale, puis mis à l'échelle */
    var G = new Float32Array(n), cum = new Float64Array(n + 1), sd = 0; for (i = 0; i < n; i++) cum[i + 1] = cum[i] + F[i];
    for (i = 0; i < n; i++) { var a = Math.max(0, i - 80), z = Math.min(n, i + 80); G[i] = Math.max(0, F[i] - (cum[z] - cum[a]) / (z - a)); sd += G[i] * G[i]; }
    sd = Math.sqrt(sd / n) || 1; for (i = 0; i < n; i++) G[i] = Math.min(6, G[i] / sd);
    return G;
  }
  /* tempo : l'écart qui se répète le mieux (autour de 60 à 190 bpm) */
  function tempo(G) {
    var n = G.length, ac = [], L, i, best = 0, bs = -1, sm = new Float32Array(n);
    for (i = 3; i < n - 3; i++) sm[i] = (G[i - 3] + 2 * G[i - 2] + 3 * G[i - 1] + 4 * G[i] + 3 * G[i + 1] + 2 * G[i + 2] + G[i + 3]) / 16;
    for (L = 0; L <= 860; L++) { var s = 0; if (L >= 55) for (i = L; i < n; i++) s += sm[i] * sm[i - L]; ac.push(L < n ? s / Math.max(1, n - L) : 0); }
    for (L = 63; L <= 200; L++) {
      var o = Math.log(L / 100) / Math.LN2, v = (ac[L] + 0.5 * Math.max(ac[2 * L - 1], ac[2 * L], ac[2 * L + 1]) + 0.35 * Math.max(ac[4 * L - 2], ac[4 * L - 1], ac[4 * L], ac[4 * L + 1], ac[4 * L + 2])) * Math.exp(-0.5 * o * o / 0.81);
      if (v > bs) { bs = v; best = L; }
    }
    /* affine sur 4 temps */
    var q = 4 * best, m = q; for (L = q - 3; L <= q + 3; L++) if (ac[L] > ac[m]) m = L;
    return m / 4;
  }
  /* suit le tempo d'un beat à l'autre en passant par les attaques les plus fortes */
  function track(G, P) {
    var n = G.length, C = new Float32Array(n), prev = new Int32Array(n), i, d, lo = Math.round(P * 0.6), hi = Math.round(P * 1.6), pen = [];
    for (d = lo; d <= hi; d++) { var l = Math.log(d / P); pen[d] = 90 * l * l; }
    for (i = 0; i < n; i++) { var b = -1e9, w = -1; for (d = lo; d <= hi && d <= i; d++) { var s = C[i - d] - pen[d]; if (s > b) { b = s; w = i - d; } } var g = Math.max(G[i], i ? G[i - 1] * 0.8 : 0, i < n - 1 ? G[i + 1] * 0.8 : 0); if (b > 0) { C[i] = g + b; prev[i] = w; } else { C[i] = g; prev[i] = -1; } }
    var e = n - 1; for (i = Math.max(0, n - Math.round(P)); i < n; i++) if (C[i] > C[e]) e = i;
    var o = []; while (e >= 0) { o.push(e); e = prev[e]; }
    return o.reverse();
  }
  /* attaques nettes, une par une */
  function hits(G) {
    var n = G.length, o = [], i, j, R = 8;
    for (i = 1; i < n - 1; i++) {
      if (G[i] < 1.3) continue; var ok = true; for (j = Math.max(0, i - R); j <= Math.min(n - 1, i + R); j++) if (G[j] > G[i] || (G[j] === G[i] && j < i)) { ok = false; break; }
      if (ok && (!o.length || i - o[o.length - 1] >= 24)) o.push(i);
    }
    return o;
  }
  /* mode : 'half' un beat sur deux · 'beat' chaque beat · 'hit' chaque coup -> temps en secondes */
  var last = { x: null };
  function detect(x, sr, mode) {
    if (last.x !== x) { var g = novelty(x, sr); last = { x: x, G: g, P: tempo(g) }; }
    var G = last.G, P = last.P, F = 200, H = hits(G), i, j, o, hop = Math.round(sr / F), at = function (i) { return refine(x, sr, Math.round(i * sr / F), hop); };
    if (!H.length) return [];
    if (mode === 'hit') o = H.map(at);
    else {
      var T = track(G, P); o = [];
      for (i = 0; i < T.length; i++) {
        /* un vrai coup à moins de 45 ms : on se cale dessus ; sinon on garde le tempo */
        var b = -1; for (j = 0; j < H.length; j++) if (Math.abs(H[j] - T[i]) <= 9 && (b < 0 || Math.abs(H[j] - T[i]) < Math.abs(H[b] - T[i]))) b = j;
        o.push({ t: b >= 0 ? at(H[b]) : T[i] / F, f: b >= 0 ? G[H[b]] : 0 });
      }
      /* pas de beat avant le premier son ni après le dernier */
      var e = 0; for (i = 0; i < x.length; i += 50) e = Math.max(e, Math.abs(x[i])); var a = 0, z = x.length - 1; while (a < z && Math.abs(x[a]) < e * 0.01) a++; while (z > a && Math.abs(x[z]) < e * 0.01) z--;
      o = o.filter(function (q) { return q.t >= a / sr - 0.02 && q.t <= z / sr; });
      if (mode === 'half') { var s0 = 0, s1 = 0; o.forEach(function (q, i) { if (i % 2) s1 += q.f; else s0 += q.f; }); o = o.filter(function (q, i) { return i % 2 === (s1 > s0 ? 1 : 0); }); }
      o = o.map(function (q) { return q.t; });
    }
    return o.filter(function (t, i) { return !i || t - o[i - 1] > 0.09; });
  }
  /* le vrai début du coup : montée d'énergie la plus nette, par pas d'1 ms */
  function refine(x, sr, at, hop) {
    var w = Math.max(1, Math.round(sr / 1000)), a = Math.max(0, at - 5 * hop), k = Math.floor((Math.min(x.length, at + 4 * hop) - a) / w), e = [], i, j, mx = 0;
    for (i = 0; i < k; i++) { var s = 0; for (j = 0; j < w; j++) { var y = x[a + i * w + j]; s += y * y; } e.push(Math.sqrt(s / w)); }
    var best = 0, bs = -1, S = 6;
    for (i = 1; i < k - S; i++) { var p = 0, q = 0, c = Math.min(S, i); for (j = 1; j <= c; j++) p += e[i - j]; p /= c; for (j = 0; j < S; j++) q += e[i + j]; q /= S; if (q - p > bs) { bs = q - p; best = i; } }
    for (i = best; i < Math.min(k, best + S); i++) mx = Math.max(mx, e[i]);
    var base = 0, c2 = 0; for (i = Math.max(0, best - 8); i < best - 2; i++) { base += e[i]; c2++; } base = c2 ? base / c2 : 0;
    for (i = Math.max(0, best - 3); i < Math.min(k, best + S); i++) if (e[i] > base + (mx - base) * 0.25) return (a + i * w) / sr;
    return (a + best * w) / sr;
  }
  function wave(m, n) {
    var o = [], s = m.length / n, mx = 0, i, j; for (i = 0; i < n; i++) { var p = 0; for (j = Math.floor(i * s); j < (i + 1) * s; j += 32) p = Math.max(p, Math.abs(m[j])); o.push(p); mx = Math.max(mx, p); }
    return o.map(function (v) { return +(mx ? v / mx : 0).toFixed(2); });
  }
  var cache = { path: null };
  function load(path) {
    if (cache.path === path) return Promise.resolve(cache);
    return new Promise(function (ok, no) {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64);
      if (r.err) return no(new Error("Can't read your song file."));
      var s = atob(r.data), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.decodeAudioData(u.buffer, function (ab) {
        var L = ab.getChannelData(0), Q = ab.numberOfChannels > 1 ? ab.getChannelData(1) : L, m = new Float32Array(L.length), k; for (k = 0; k < m.length; k++) m[k] = (L[k] + Q[k]) / 2;
        try { ctx.close(); } catch (e) { }
        cache = { path: path, m: m, sr: ab.sampleRate, dur: ab.duration, wave: wave(m, 900) }; ok(cache);
      }, function () { try { ctx.close(); } catch (e) { } no(new Error('This song format can\'t be read. Use an .mp3 or .wav.')); });
    });
  }
  return { detect: detect, load: load };
})();
