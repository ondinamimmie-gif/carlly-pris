/* Carlly - Pris v2 | interface */
(function () {
  var cep = window.__adobe_cep__, LS = window.localStorage;
  var $ = function (id) { return document.getElementById(id); };
  /* réglages perso : un fichier par utilisateur de l'ordi (AppData\Roaming\Carlly-Pris\settings.json),
     en dehors de l'extension -> rien n'est perdu pendant une mise à jour */
  var SET = {}, SETF = null;
  (function () {
    try {
      if (cep && window.cep && window.cep.fs) {
        var d = CPUpdate.sysPath('userData') + '/Carlly-Pris';
        window.cep.fs.makedir(d); SETF = d + '/settings.json';
        var r = window.cep.fs.readFile(SETF); if (!r.err && r.data) SET = JSON.parse(r.data);
      }
    } catch (e) { SET = {}; }
    if (!SETF) { try { SET = JSON.parse(LS.getItem('cp2.settings') || '{}'); } catch (e) { SET = {}; } }
  })();
  try { if (!SET.folder) { var oldF = JSON.parse(LS.getItem('cp2.folder')); if (oldF) SET.folder = oldF; } } catch (e) { }
  var load = function (k, d) { return SET[k] == null ? d : SET[k]; };
  var store = function (k, v) {
    SET[k] = v; var txt = JSON.stringify(SET, null, 1);
    try { if (SETF) window.cep.fs.writeFile(SETF, txt); else LS.setItem('cp2.settings', txt); } catch (e) { }
  };

  /* ---------------- état ---------------- */
  var S = {
    comp: null, audio: null, clips: [], beats: [],
    beatMode: load('beatMode', 'auto'), sens: load('sens', 'low'),
    folder: load('folder', ''), presets: [], pcfg: load('pcfg', {}),
    place: {}, sug: {}, seed: 0,
    style: load('style', { velo: 'normal', zsize: 'normal', zmotion: 'normal', center: 'mid', blur: 'normal', fade: 'normal' }),
    custom: load('custom', { zsize: 14, blur: 5, fade: 25 }),
    fin: load('fin', { mb: true, grade: null, outro: true, audioFade: true }),
    sl: load('slides2', { on: { twix: true, flash: true, blur: true, fade: true, zoom: true, shake: true, pan: false, tile: true, mute: true, blend: true }, zoom: 'z_inout' }),
    sides: {}, tab: 'velo',
    z: load('zoom', { on: true, size: 125, curve: 'normale', center: 'auto', pull: 30, fx: 'oui' }),
    stage: 'fx', prev: load('prev', {})
  };

  var STYLE = [
    { k: 'velo', t: 'Velocity', d: 'Le clip accélère sur le beat, ralentit entre', o: [['off', 'Off'], ['smooth', 'Smooth'], ['normal', 'Normal'], ['sharp', 'Sharp']] },
    { k: 'zsize', t: 'Taille du zoom', d: 'Aussi gros que tu veux', o: [['off', 'Off'], ['small', 'Small'], ['normal', 'Normal'], ['big', 'Big']], c: ['%', 3, 60] },
    { k: 'zmotion', t: 'Mouvement du zoom', d: 'La forme de la courbe', o: [['smooth', 'Smooth'], ['normal', 'Normal'], ['sharp', 'Sharp']] },
    { k: 'center', t: 'Centre du zoom', d: 'Sur le perso = un point que tu places', o: [['mid', 'Milieu'], ['perso', 'Sur le perso']] },
    { k: 'blur', t: 'Blur', d: 'Flou sur le beat', o: [['off', 'Off'], ['soft', 'Soft'], ['normal', 'Normal'], ['heavy', 'Heavy']], c: ['px', 1, 40] },
    { k: 'fade', t: 'Fade', d: 'Transparence sur le beat', o: [['off', 'Off'], ['light', 'Light'], ['normal', 'Normal'], ['deep', 'Deep']], c: ['%', 5, 90] }
  ];
  var VAL = {
    velo: { smooth: { v: 1.7, p: 27 }, normal: { v: 2.4, p: 19 }, sharp: { v: 3.3, p: 14 } },
    zsize: { small: 6, normal: 11, big: 18 },
    zmotion: { smooth: { a: 50, b: 50, inS: .30, outS: .33 }, normal: { a: 80, b: 15, inS: .23, outS: .27 }, sharp: { a: 94, b: 5, inS: .18, outS: .22 } },
    blur: { soft: 2, normal: 4, heavy: 8 },
    fade: { light: 15, normal: 30, deep: 50 }
  };
  function val(k) { var v = S.style[k]; if (v === 'off') return 0; if (v === 'custom') return +S.custom[k]; return VAL[k][v]; }

  /* ---------------- pont AE ---------------- */
  function jsx(fn, arg) {
    var code = fn + '(' + (arg === undefined ? '' : '"' + encodeURIComponent(JSON.stringify(arg)) + '"') + ')';
    return new Promise(function (res) {
      if (!cep) return res(MOCK[fn] ? MOCK[fn](arg) : { ok: true });
      cep.evalScript(code, function (r) { try { res(JSON.parse(r)); } catch (e) { res({ ok: false, err: 'Réponse AE : ' + r }); } });
    });
  }
  function listFolder(path) {
    if (!cep) return Promise.resolve(MOCK.cp_pickFolder());
    return new Promise(function (res) { cep.evalScript('cp_listFolder("' + encodeURIComponent(path) + '")', function (r) { try { res(JSON.parse(r)); } catch (e) { res({ ok: false }); } }); });
  }
  var MOCK = {
    cp_scan: function () { return { ok: true, comp: { name: 'Comp 1', fps: 30, duration: 9, width: 1440, height: 1080 }, audio: { index: 4, name: 'Silly Watch.mp3', path: null, startTime: 0, stretch: 100, inPoint: 0, outPoint: 9 },
      clips: [{ index: 1, name: 'Pink bag dance', inPoint: 0, outPoint: 3.4 }, { index: 2, name: 'Hallway walk', inPoint: 3.4, outPoint: 6.1 }, { index: 3, name: 'Mirror', inPoint: 6.1, outPoint: 9 }], markers: [] }; },
    cp_pickFolder: function () { return { ok: true, folder: 'D:/Presets/Carlly', presets: ['beat fades', 'beat rays', 'beat shakes 1', 'carlly - twix 2', 'warp for zoom in', 'warp for zoom out'].map(function (n) { return { name: n, path: 'D:/Presets/Carlly/' + n + '.ffx' }; }) }; },
    cp_apply: function (a) { window.__lastPlan = a; return { ok: true, clips: 3, beats: 22, velo: 19, zooms: 22, presets: 9, merged: 1, missing: [] }; },
    cp_finish: function () { return { ok: true, done: ['motion blur', 'outro', 'fondu du son'] }; },
    cp_export: function () { return { ok: true }; }, cp_takeBack: function () { return { ok: true, count: 8 }; },
    cp_pickFile: function () { return { ok: true, path: 'D:/grade.ffx', name: 'grade pink' }; },
    cp_graphApply: function () { return { ok: true, segments: 2 }; }, cp_graphRead: function () { return { ok: true, x1: 0.85, y1: 0, x2: 0.15, y2: 1 }; }
  };

  /* ---------------- ui utils ---------------- */
  var tt;
  function status(t, k) { var p = $('status'); p.className = 'pill' + (k ? ' ' + k : ''); p.lastChild.textContent = t; }
  function toast(m, err) { var t = $('toast'); t.textContent = m; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'toast'; }, 3600); }
  function fail(r) { status('Erreur', 'err'); toast(r.err || 'Erreur', true); setTimeout(function () { status('Prêt'); }, 2500); }
  function stepEl(n) { return document.querySelector('.step[data-s="' + n + '"]'); }
  function openStep(n) {
    document.querySelectorAll('.step').forEach(function (s) { s.classList.remove('active'); });
    var s = stepEl(n); if (!s) return; s.classList.add('open', 'active');
    setTimeout(function () { try { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { } }, 60);
  }
  function okStep(n, txt) { var s = stepEl(n); s.classList.add('ok'); s.classList.remove('open', 'active'); s.querySelector('.sn').textContent = '✓'; if (txt) s.querySelector('.st p').textContent = txt; }
  document.querySelectorAll('.sh').forEach(function (h) { h.onclick = function () { h.parentNode.classList.toggle('open'); }; });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------- 1 · compo ---------------- */
  /* lit la compo ouverte : clips + audio. silent = sans message d'erreur (détection automatique) */
  function scanComp(silent) {
    return jsx('cp_scan').then(function (r) {
      if (!r.ok) { if (!silent) fail(r); return false; }
      var sameClips = S.clips.length === r.clips.length && S.clips.every(function (c, i) { return c.name === r.clips[i].name && Math.abs(c.inPoint - r.clips[i].inPoint) < 1e-3 && Math.abs(c.outPoint - r.clips[i].outPoint) < 1e-3; });
      S.comp = r.comp; S.audio = r.audio; S.clips = r.clips;
      if (r.markers.length && S.beatMode === 'me' && !S.beats.length) S.beats = r.markers;
      S.markers = r.markers;
      okStep(1, '« ' + r.comp.name + ' » · ' + r.clips.length + ' clip' + (r.clips.length > 1 ? 's' : '') + (r.audio ? ' · ♪ ' + r.audio.name : ''));
      if (!sameClips) { renderTL(); renderGrids(); renderZoom(); renderSolids(); renderCards(); }
      renderSlides();
      setTimeout(autoPreviews, 400);
      return true;
    });
  }
  $('btn-comp').onclick = function () {
    status('Lecture…', 'busy');
    scanComp(false).then(function (ok) { status('Prêt'); if (ok) openStep(S.tab === 'slides' ? 's3' : 2); });
  };
  /* dans l'onglet Slides : les clips de la compo ouverte sont captés tout seuls */
  setInterval(function () { if (S.tab === 'slides' && cep && !$('btn-main').disabled) scanComp(true); }, 2500);

  /* ---------------- 2 · beats ---------------- */
  document.querySelectorAll('.radio').forEach(function (r) {
    r.onclick = function () { S.beatMode = r.getAttribute('data-v'); store('beatMode', S.beatMode); syncBeatUI(); };
  });
  document.querySelectorAll('#sens button').forEach(function (b) {
    b.onclick = function () { S.sens = b.getAttribute('data-v'); store('sens', S.sens); syncBeatUI(); };
  });
  function syncBeatUI() {
    document.querySelectorAll('.radio').forEach(function (r) { r.classList.toggle('on', r.getAttribute('data-v') === S.beatMode); });
    document.querySelectorAll('#sens button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === S.sens); });
    $('sens-row').style.display = S.beatMode === 'auto' ? 'flex' : 'none';
    $('btn-beats').textContent = S.beatMode === 'auto' ? '✦ Trouver les beats' : 'Lire mes marqueurs';
  }
  function snap(t) { var f = (S.comp && S.comp.fps) || 30; return Math.round(t * f) / f; }
  function setBeats(times, msg) {
    var seen = {};
    S.beats = times.map(snap).filter(function (t) { var k = t.toFixed(4); if (seen[k]) return false; seen[k] = 1; return true; }).sort(function (a, b) { return a - b; });
    S.place = {}; makeSug(); keepSug(true);
    $('beats-ok').textContent = '✓ ' + msg; $('beats-ok').className = 'okmsg show';
    okStep(2, '✓ ' + S.beats.length + ' beats'); openStep(S.tab === 'slides' ? 's3' : 3);
    renderTL(); renderGrids(); renderZoom(); renderSolids(); status('Prêt');
  }
  $('btn-beats').onclick = function () {
    if (!S.comp) return toast('Commence par l\'étape 1 : utilise ta compo ouverte.', true);
    if (S.beatMode === 'me') {
      status('Lecture…', 'busy');
      return jsx('cp_scan').then(function (r) {
        if (!r.ok) return fail(r);
        if (!r.markers.length) { status('Prêt'); return toast('Aucun marqueur. Pose-les avec * sur ton audio pendant la lecture.', true); }
        setBeats(r.markers, r.markers.length + ' marqueurs lus. Les effets les suivent.');
      });
    }
    if (!cep) { var demo = []; for (var t = 0.35; t < 9; t += 0.41) demo.push(+t.toFixed(3)); return setBeats(demo, 'Carlly a trouvé ' + demo.length + ' beats et les a marqués.'); }
    if (!S.audio || !S.audio.path) return toast('Pas de calque audio (fichier) dans la compo.', true);
    status('Écoute…', 'busy');
    CPBeats.fromFile(S.audio.path, S.sens, function (err, ts) {
      if (err) return fail({ err: err });
      var k = S.audio.stretch / 100, out = [];
      ts.forEach(function (t) {
        var ct = S.audio.startTime + t * k;
        if (ct >= S.audio.inPoint && ct < Math.min(S.audio.outPoint, S.comp.duration)) { ct = snap(ct); if (out.indexOf(ct) < 0) out.push(ct); }
      });
      if (!out.length) return fail({ err: 'Aucun beat trouvé. Essaie « Tous ».' });
      jsx('cp_setMarkers', { audio: { index: S.audio.index, name: S.audio.name }, times: out, replace: true }).then(function (r) {
        if (!r.ok) return fail(r);
        setBeats(out, 'Carlly a trouvé ' + out.length + ' beats et les a marqués.');
      });
    });
  };
  function renderTL() {
    if (!S.comp) return;
    var tl = $('tl'), tr = $('tl-track'), D = S.comp.duration || 1;
    tl.className = 'tl show'; $('tl-comp').textContent = S.comp.name; $('tl-n').textContent = S.beats.length ? '✓ ' + S.beats.length + ' beats' : '';
    var h = '';
    S.clips.forEach(function (c) { h += '<div class="tl-clip" style="left:' + (100 * c.inPoint / D) + '%;width:' + (100 * (c.outPoint - c.inPoint) / D) + '%">' + esc(c.name) + '</div>'; });
    S.beats.forEach(function (b) { h += '<div class="tl-b" style="left:' + (100 * b / D) + '%"></div>'; });
    tr.innerHTML = h;
  }

  /* ---------------- 3 · style ---------------- */
  function renderStyle() {
    var h = '';
    STYLE.forEach(function (s) {
      var desc = s.d;
      if (s.k === 'zsize' && S.style.zsize !== 'off') desc = '+' + val('zsize') + ' % sur le beat';
      if (s.k === 'blur' && S.style.blur !== 'off') desc = 'Blur ' + val('blur') + ' sur le beat';
      if (s.k === 'fade' && S.style.fade !== 'off') desc = val('fade') + ' % de transparence sur le beat';
      h += '<div class="srow" data-k="' + s.k + '"><div class="srow-h"><b>' + s.t + '</b><span>' + desc + '</span></div><div class="seg">';
      s.o.forEach(function (o) { h += '<button data-v="' + o[0] + '" class="' + (o[0] === 'off' ? 'off ' : '') + (S.style[s.k] === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; });
      if (s.c) h += '<button data-v="custom" class="' + (S.style[s.k] === 'custom' ? 'on' : '') + '">✎</button>';
      h += '</div>';
      if (s.c) h += '<div class="custom ' + (S.style[s.k] === 'custom' ? 'show' : '') + '">★ Custom <input type="number" min="' + s.c[1] + '" max="' + s.c[2] + '" value="' + S.custom[s.k] + '"> ' + s.c[0] + '</div>';
      h += '</div>';
    });
    h += '<div class="reset"><a id="reset">↺ Tout remettre en Normal</a><span>★ = à toi, gardé pour la prochaine fois</span></div>';
    $('style').innerHTML = h;
    document.querySelectorAll('.srow').forEach(function (row) {
      var k = row.getAttribute('data-k');
      row.querySelectorAll('.seg button').forEach(function (b) { b.onclick = function () { S.style[k] = b.getAttribute('data-v'); store('style', S.style); renderStyle(); }; });
      var inp = row.querySelector('.custom input');
      if (inp) inp.onchange = function () { S.custom[k] = Math.max(+inp.min, Math.min(+inp.max, +inp.value || 0)); store('custom', S.custom); renderStyle(); };
    });
    $('reset').onclick = function () { S.style = { velo: 'normal', zsize: 'normal', zmotion: 'normal', center: 'mid', blur: 'normal', fade: 'normal' }; store('style', S.style); renderStyle(); };
  }

  /* ---------------- 4 · mes effets ---------------- */
  var HUES = [['#9DD4AA', '#3E7A52'], ['#FF8FC8', '#8C2A5E'], ['#B9E3C2', '#FF8FC8'], ['#FFB3D9', '#4E8F64'], ['#7FC495', '#1E3A2A'], ['#FF6FB7', '#2A1520']];
  var ZOOM = { name: 'Zoom velocity', path: '__zoom__', zoom: true };
  var ZINF = { douce: 70, normale: 85, seche: 95 };
  function cfg(p) { if (p.zoom) return { on: S.z.on, mode: 'zoom', stretch: false }; var c = S.pcfg[p.path] || (S.pcfg[p.path] = { on: true, mode: /twix/i.test(p.name) ? 'clip' : 'adjust', offset: 0 }); if (c.stretch === undefined) c.stretch = /twix/i.test(p.name); return c; }
  function enabled() { return S.presets.filter(function (p) { return cfg(p).on; }); }
  function initials(n) { return n.replace(/[^a-z0-9 ]/gi, ' ').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }

  /* ---------------- aperçus animés (comme Kaz) ---------------- */
  function hashStr(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function prevClip() { var best = null; S.clips.forEach(function (c) { if (!best || c.outPoint - c.inPoint > best.outPoint - best.inPoint) best = c; }); return best; }
  function prevKey(p, c) { var cl = prevClip(); return cl ? hashStr(p.path + '|' + cl.name + '|' + (c.mode === 'clip' ? 'c' : 'a') + (c.stretch ? 's' : '')) : null; }
  function prevOf(p, c) { var k = prevKey(p, c); return k && S.prev[k] ? { dir: S.prev[k].dir, n: S.prev[k].n, v: S.prev[k].v } : null; }
  function hasPrev(pv) { return pv && pv.n > 0; }
  function prevSrc(pv, i) { return 'file:///' + (pv.dir + '/f' + i + '.png').replace(/\\/g, '/').replace(/^\/+/, '') + '?v=' + (pv.v || 0); }
  var PF = 0;
  setInterval(function () {
    PF++;
    document.querySelectorAll('.card.on .pvimg').forEach(function (im) {
      var n = +im.getAttribute('data-n'); if (!n) return;
      im.src = 'file:///' + (im.getAttribute('data-dir') + '/f' + (PF % n) + '.png').replace(/\\/g, '/').replace(/^\/+/, '') + (im.src.indexOf('?') > 0 ? im.src.slice(im.src.indexOf('?')) : '');
    });
  }, 1000 / 15);
  /* automatique : dès qu'il y a une compo et des presets, les aperçus qui manquent se fabriquent tout seuls */
  var PV_BUSY = false, PV_AGAIN = false;
  function autoPreviews() {
    if (!cep || !S.clips.length || !S.presets.length) return;
    if (PV_BUSY) { PV_AGAIN = true; return; }
    var todo = S.presets.filter(function (p) { return !p.zoom && !prevOf(p, cfg(p)); });
    if (!todo.length) return;
    PV_BUSY = true;
    var cl = prevClip(), base = CPUpdate.sysPath('userData') + '/Carlly-Pris/previews', i = 0;
    function one() {
      if (i >= todo.length) return Promise.resolve();
      /* on laisse la main si tu lances l'application des effets */
      if ($('btn-main').disabled) return new Promise(function (r) { setTimeout(r, 1500); }).then(one);
      var p = todo[i++], c = cfg(p), key = prevKey(p, c), dir = (base + '/' + key).replace(/\\/g, '/');
      $('pv-line').textContent = '🎞 Aperçu de « ' + p.name + ' » (' + i + '/' + todo.length + ')…';
      return jsx('cp_prevMake', { clip: { index: cl.index, name: cl.name }, path: p.path, mode: c.mode, stretch: !!c.stretch, dur: 1.4, fps: 15 }).then(function (r) {
        if (!r.ok) { S.prev[key] = { dir: dir, n: 0, v: 0, err: r.err }; return; }
        var k = 0;
        function frame() {
          if (k >= r.frames) return Promise.resolve();
          var f = dir + '/f' + k + '.png'; try { window.cep.fs.deleteFile(f); } catch (e) { }
          return jsx('cp_prevFrame', { i: k, file: f }).then(function (r1) {
            if (!r1.ok) throw new Error(r1.err);
            return waitFor(function () { return !window.cep.fs.stat(f).err; }, 60000, 40);
          }).then(function () { k++; return frame(); });
        }
        return frame().then(function () { return new Promise(function (rr) { setTimeout(rr, 300); }); }).then(function () {
          return jsx('cp_prevEnd');
        }).then(function () { S.prev[key] = { dir: dir, n: r.frames, v: Date.now() }; store('prev', S.prev); renderCards(); });
      }).then(one, function () { return jsx('cp_prevEnd').then(one); });
    }
    one().then(function () {
      PV_BUSY = false; $('pv-line').textContent = '';
      if (PV_AGAIN) { PV_AGAIN = false; setTimeout(autoPreviews, 300); }
    });
  }

  function renderCards() {
    var box = $('cards');
    box.innerHTML = '';
    if (!S.presets.length) { var em = document.createElement('div'); em.className = 'empty'; em.textContent = 'Ajoute ton dossier de presets .ffx pour les voir ici ✦'; box.appendChild(em); renderCardsSum(); return; }
    S.presets.forEach(function (p, i) {
      var c = cfg(p), hu = HUES[i % HUES.length], d = document.createElement('div');
      d.className = 'card' + (c.on ? ' on' : '') + (c.mode === 'clip' ? ' clip' : '');
      var pv = prevOf(p, c);
      d.innerHTML = '<div class="thumb' + (hasPrev(pv) ? ' has' : '') + '" style="background:linear-gradient(135deg,' + hu[0] + ',' + hu[1] + ')">' +
        (hasPrev(pv) ? '<img class="pvimg" data-dir="' + esc(pv.dir) + '" data-n="' + pv.n + '" src="' + prevSrc(pv, Math.floor(pv.n / 2)) + '">' : initials(p.name)) +
        '<span class="badge">' + (c.on ? '✓ On' : 'Off') + '</span></div>' +
        '<div class="cbody"><div class="cname">' + esc(p.name) + '</div><div class="copt"><div class="mini"><button data-m="adjust" class="' + (c.mode === 'adjust' ? 'on' : '') + '" title="Un calque d\'effet par beat">Calque</button><button data-m="clip" class="p ' + (c.mode === 'clip' ? 'on' : '') + '" title="Directement sur le clip (clés fusionnées)">Clip</button></div>' +
        '<button class="stretch' + (c.stretch ? ' on' : '') + '" title="Étiré entre 2 beats : 1ère clé sur le beat, celle du milieu au centre, dernière sur le beat suivant">↔</button>' +
        '</div>' + (c.stretch ? '<div class="stx">↔ 1ère clé sur ce beat, dernière sur le suivant</div>' : anchorUI(p, c)) + '</div>';
      d.querySelector('.thumb').onclick = function () { c.on = !c.on; store('pcfg', S.pcfg); renderCards(); renderGrids(); };
      d.querySelectorAll('.mini button').forEach(function (b) { b.onclick = function () { c.mode = b.getAttribute('data-m'); store('pcfg', S.pcfg); renderCards(); renderGrids(); autoPreviews(); }; });
      d.querySelector('.stretch').onclick = function () { c.stretch = !c.stretch; store('pcfg', S.pcfg); renderCards(); autoPreviews(); };

      box.appendChild(d);
    });
    $('s4-sum').textContent = enabled().length + ' effet' + (enabled().length > 1 ? 's' : '') + ' actif' + (enabled().length > 1 ? 's' : '') + ' · ' + countPlaced() + ' placés';
  }
  /* lit le dossier directement (sans After Effects), sous-dossiers compris */
  function scanDir(dir, depth, out) {
    var r = window.cep.fs.readdir(dir); if (r.err) return out;
    r.data.forEach(function (n) {
      if (n.charAt(0) === '.') return;
      var p = dir + '/' + n;
      if (/\.ffx$/i.test(n)) out.push({ name: n.replace(/\.ffx$/i, ''), path: p });
      else if (depth < 3) { var st = window.cep.fs.stat(p); if (!st.err && st.data.isDirectory()) scanDir(p, depth + 1, out); }
    });
    return out;
  }
  function refreshPresets(silent) {
    if (!S.folder) return;
    var list;
    if (cep && window.cep && window.cep.fs) {
      if (window.cep.fs.stat(S.folder).err) { $('folder-line').textContent = '⚠ Dossier introuvable : ' + S.folder; return; }
      list = scanDir(S.folder.replace(/\\/g, '/'), 0, []);
    } else list = MOCK.cp_pickFolder().presets;
    list.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
    var known = {}; S.presets.forEach(function (p) { known[p.path] = p.keys; });
    list.forEach(function (p) {
      if (known[p.path]) p.keys = known[p.path];
      else if (cep && window.CPFfx) p.keys = CPFfx.infoFile(p.path);
      else p.keys = { 'beat fades': { n: 3, peak: 2 }, 'beat rays': { n: 4, peak: 2 }, 'beat shakes 1': { n: 5, peak: 3 }, 'carlly - twix 2': { n: 3, peak: 1 }, 'warp for zoom in': { n: 7, peak: 3 }, 'warp for zoom out': { n: 5, peak: 2 } }[p.name] || { n: 3, peak: 2 };
    });
    var before = {}, added = [];
    S.presets.forEach(function (p) { before[p.path] = 1; });
    list.forEach(function (p) { if (!before[p.path]) added.push(p.name); });
    var changed = list.length !== S.presets.length || added.length;
    if (!changed) return;
    var first = !S.presets.length;
    S.presets = list; makeSug(); renderCards(); renderGrids(); folderUI(); renderSlides();
    if (!silent && !first && added.length) toast('✦ ' + (added.length > 1 ? added.length + ' nouveaux presets : ' : 'Nouveau preset : ') + added.join(', '));
    setTimeout(autoPreviews, 400);
  }
  function folderUI() {
    var has = !!S.folder, short = has ? S.folder.replace(/\\/g, '/').split('/').filter(Boolean).pop() : '';
    $('btn-folder').textContent = has ? 'Changer de dossier' : '📁 Choisir mon dossier de presets';
    $('btn-folder').className = has ? 'chip ghost' : 'chip first';
    $('folder-line').innerHTML = has ? '📁 <b>' + esc(short) + '</b> · ' + S.presets.length + ' preset' + (S.presets.length > 1 ? 's' : '') + ' · <span class="live">● se met à jour tout seul</span>'
      : 'Choisis le dossier où tu ranges tes .ffx. <b>Une seule fois</b> : ensuite, ajoute tes presets dans ce dossier et ils apparaissent ici tout seuls.';
  }
  function renderZoom() {
    var zc = $('zcard'); zc.innerHTML = ''; zc.appendChild(zoomCard());
    var box = $('zgrids');
    if (!S.z.on) { box.innerHTML = '<div class="empty" style="margin-top:8px">Zoom désactivé (touche la vignette pour l\'activer).</div>'; $('s3-sum').textContent = 'Désactivé'; return; }
    if (!S.clips.length || !S.beats.length) { box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Étape 1 d\'abord : ta compo.' : 'Étape 2 d\'abord : les beats.') + '</div>'; return; }
    var h = '', tot = 0;
    S.clips.forEach(function (c, ci) {
      var B = clipBeats(c), k = key(ci, ZOOM), on = (S.place[k] || []).slice().sort(function (a, b) { return a - b; });
      h += '<div class="gclip"><h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
      if (!B.length) { h += '<p class="hint" style="margin:0 0 6px">Aucun beat dans ce clip.</p></div>'; return; }
      h += '<div class="cells">';
      B.forEach(function (_, bi) {
        var pos = on.indexOf(bi), cls = pos < 0 ? '' : (pos % 2 === 0 ? ' on z' : ' on zo');
        h += '<button class="cell' + cls + '" data-c="' + ci + '" data-b="' + bi + '" title="' + (pos < 0 ? 'Pas de zoom' : pos % 2 === 0 ? 'Zoom avant' : 'Zoom arrière') + '">' + (pos < 0 ? bi + 1 : (pos % 2 === 0 ? '↗' : '↘')) + '</button>';
      });
      h += '</div></div>'; tot += on.length;
    });
    box.innerHTML = h;
    $('s3-sum').textContent = tot + ' zoom' + (tot > 1 ? 's' : '') + ' · ' + S.z.size + ' % · ' + (S.z.center === 'auto' ? 'sur la personne' : 'au milieu');
    box.querySelectorAll('.cell').forEach(function (el) {
      el.onclick = function () {
        var k = key(+el.getAttribute('data-c'), ZOOM), b = +el.getAttribute('data-b'), a = S.place[k] || (S.place[k] = []), i = a.indexOf(b);
        if (i >= 0) a.splice(i, 1); else a.push(b);
        renderZoom();
      };
    });
  }
  $('btn-zall').onclick = function () { S.clips.forEach(function (c, ci) { var n = clipBeats(c).length; S.place[key(ci, ZOOM)] = Array.apply(null, Array(n)).map(function (_, i) { return i; }); }); renderZoom(); };
  $('btn-zwipe').onclick = function () { S.clips.forEach(function (c, ci) { S.place[key(ci, ZOOM)] = []; }); renderZoom(); };
  /* ---------------- SLIDES : bibliothèque fixe (dans l'extension), réglée clip par clip, comme Kaz ---------------- */
  var LIB = window.CP_SLIB || { r0: -512, r1: 20992, presets: [] };
  var PID = {}; LIB.presets.forEach(function (p) { PID[p.id] = p; });
  var FX = [['twix', '🌀'], ['fade', '◐'], ['blur', '💧'], ['flash', '⚡'], ['shake', '〰'], ['pan', '↔']];
  var ZO = [['z_in', 'In'], ['z_out', 'Out'], ['z_inout', 'In→Out'], ['z_outin', 'Out→In']];
  S.cl = load('slSides', {}); /* réglages par clip : {in:'g'|'d'|'', out:'g'|'d'|'', zoom:'', fx:{twix:true,...}} */
  function loadSlib() {}
  function clipSet(ci) {
    var c = S.clips[ci], k = c ? c.name + '#' + ci : ci;
    var c2 = S.clips[ci]; k = c2 ? c2.name + '@' + Math.round(c2.inPoint * 100) : ci;
    if (!S.cl[k]) S.cl[k] = { in: ci % 2 === 0 ? 'g' : 'd', out: ci % 2 === 0 ? 'g' : 'd', zoom: '', fx: {} };
    return S.cl[k];
  }
  function segBtns(kind, ci, cur, opts) { return '<div class="slseg">' + opts.map(function (o) { return '<button data-k="' + kind + '" data-c="' + ci + '" data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function dirPic(s) {
    var a = s.in === 'g' ? '<i class="da">→</i>' : '<i class="da">←</i>', b = s.out === 'd' ? '<i class="da">→</i>' : '<i class="da">←</i>';
    return a + '<i class="dc"></i>' + b;
  }
  function mmss(t) { var s = Math.floor(t + 1e-6); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function renderSlides() {
    if (!$('slib')) return;
    /* --- tableau « comme Kaz » : Entre par / Sort par, clip par clip --- */
    var t = $('sl-table'), h = '';
    if (!S.clips.length) h = '<div class="empty">Étape 1 d\'abord : ta compo.</div>';
    else {
      h += '<div class="kq"><button data-q="alt">⇆ Alterner</button><button data-q="lr">→ Tous G → D</button><button data-q="rl">← Tous D → G</button></div>';
      var FO = [[1, 'Ton preset'], [2, '×2'], [3, '×3'], [5, '×5'], [8, '×8']], fo = S.sl.force || 3;
      h += '<div class="srow" style="margin:0 0 9px"><div class="srow-h"><b>💨 Force du slide</b><span>Jusqu\'où le clip part sur le côté</span></div><div class="seg">' +
        FO.map(function (o) { return '<button data-fo="' + o[0] + '" class="' + (fo === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
      h += '<div class="kt"><div class="kh"><span></span><span>Entre par</span><span>Sort par</span></div>';
      S.clips.forEach(function (c, ci) {
        var s = clipSet(ci), dir = s.in === 'g' && s.out === 'd' ? 'g→d' : s.in === 'd' && s.out === 'g' ? 'd→g' : s.in === 'g' ? 'g↩g' : 'd↩d';
        h += '<div class="kr"><span class="kn"><b>Clip ' + (ci + 1) + '</b><i>' + mmss(c.inPoint) + '</i><em title="' + esc(c.name) + '">' + dirPic(s) + '</em></span>' +
          segBtns('in', ci, s.in, [['g', 'Gauche'], ['d', 'Droite']]) + segBtns('out', ci, s.out, [['g', 'Gauche'], ['d', 'Droite']]) + '</div>';
      });
      h += '</div>';
      $('s3s-sum').textContent = S.clips.length + ' clips · ' + S.clips.map(function (_, ci) { var s = clipSet(ci); return s.in === 'g' && s.out === 'd' ? '→' : s.in === 'd' && s.out === 'g' ? '←' : s.in === 'g' ? '↩' : '↪'; }).join(' ');
    }
    t.innerHTML = h;
    t.querySelectorAll('[data-fo]').forEach(function (b) { b.onclick = function () { S.sl.force = +b.getAttribute('data-fo'); store('slides2', S.sl); renderSlides(); }; });
    t.querySelectorAll('.kq button').forEach(function (b) {
      b.onclick = function () {
        var q = b.getAttribute('data-q');
        S.clips.forEach(function (_, ci) { var s = clipSet(ci);
          if (q === 'alt') { s.in = s.out = ci % 2 === 0 ? 'g' : 'd'; } else if (q === 'lr') { s.in = 'g'; s.out = 'd'; } else { s.in = 'd'; s.out = 'g'; } });
        store('slSides', S.cl); renderSlides();
      };
    });
    /* --- ce qui va dessus : interrupteurs pour tous les clips (comme Kaz) --- */
    var ON = S.sl.on, box = $('slib');
    if (!S.sl.alt) S.sl.alt = {}; if (!S.sl.pick) S.sl.pick = {};
    var TG = [['twix', '🏃', 'Velocity'], ['flash', '⚡', 'Flash'], ['blur', '⬜', 'Blur'], ['fade', '◐', 'Fade'], ['zoom', '🔍', 'Zooms'], ['shake', '〰', 'Shakes'],
      ['tile', '⬡', 'Motion Tile'], ['mute', '🔇', 'Clip sound off'], ['blend', '▦', 'Frame Blending'], ['pan', '↔', 'Panning']];
    h = '<div class="wgo"><div class="wgh">🍀 <b>What goes on</b> <span>Décoche ce que tu ne veux pas</span></div><div class="tgs">' +
      TG.map(function (t) { return '<button class="tg' + (ON[t[0]] ? ' on' : '') + '" data-t="' + t[0] + '"><span class="ti">' + t[1] + '</span><span class="tn">' + t[2] + '</span><i class="sw2"></i></button>'; }).join('') + '</div></div>';
    /* --- comme « Pick how it looks » : une ligne par effet, ton preset ou tes variantes --- */
    var LOOK = [['twix', '🏃', 'Velocity', 'Twixtor, calé sur tout le clip'], ['zoom', '🔍', 'Zooms', 'Le zoom pendant le clip'], ['shake', '〰', 'Shake', 'Pendant l\'entrée et la sortie'],
      ['flash', '⚡', 'Flash', 'Pendant l\'entrée et la sortie'], ['blur', '⬜', 'Blur', 'Pendant l\'entrée et la sortie'], ['fade', '◐', 'Fade', 'Pendant l\'entrée et la sortie'], ['pan', '↔', 'Panning', 'Sur tout le clip']];
    var rows = LOOK.filter(function (r) { return ON[r[0]]; });
    if (rows.length) {
      h += '<div class="looks"><div class="wgh">✨ <b>Pick how it looks</b> <span>Chaque partie a ses propres choix</span></div>';
      rows.forEach(function (r) {
        var k = r[0], cur = S.sl.pick[k] || '', alts = S.sl.alt[k] || [], opts;
        if (k === 'zoom') opts = ZO.map(function (o) { return [o[0], o[1]]; });
        else opts = [['', 'Normal']];
        alts.forEach(function (a, ai) { opts.push(['alt:' + ai, '★ ' + a.name]); });
        var sel = k === 'zoom' ? (cur || S.sl.zoom) : cur;
        h += '<div class="lk"><div class="lkh"><span>' + r[1] + '</span><b>' + r[2] + '</b><i>' + r[3] + '</i></div><div class="lko">' +
          opts.map(function (o) { return '<button class="lkb' + (sel === o[0] ? ' on' : '') + '" data-lk="' + k + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '<span class="ck"></span>' + (o[0].indexOf('alt:') === 0 ? '<i class="lkx" data-x="' + k + '" data-i="' + o[0].slice(4) + '" title="Retirer">×</i>' : '') + '</button>'; }).join('') +
          '</div><button class="lkadd" data-add="' + k + '">+ Ajouter mon preset (.ffx)…</button></div>';
      });
      h += '<div class="lkf"><button id="lk-reset">↺ Tout remettre en Normal</button><span>★ = les tiens, gardés pour la prochaine fois</span></div></div>';
    }
    box.innerHTML = h;
    var cnt = TG.filter(function (t) { return ON[t[0]]; }).length;
    $('s4s-sum').textContent = cnt + ' activé' + (cnt > 1 ? 's' : '') + ' · sur tous les clips';
    box.querySelectorAll('.tg').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-t'); ON[k] = !ON[k]; store('slides2', S.sl); renderSlides(); }; });
    box.querySelectorAll('.lkb').forEach(function (b) {
      b.onclick = function (e) {
        if (e.target.classList.contains('lkx')) return;
        var k = b.getAttribute('data-lk'), v = b.getAttribute('data-v');
        if (k === 'zoom' && v.indexOf('alt:') !== 0) { S.sl.zoom = v; S.sl.pick.zoom = ''; } else S.sl.pick[k] = v;
        store('slides2', S.sl); renderSlides();
      };
    });
    box.querySelectorAll('.lkx').forEach(function (x) {
      x.onclick = function () {
        var k = x.getAttribute('data-x'), i = +x.getAttribute('data-i'); (S.sl.alt[k] || []).splice(i, 1);
        if ((S.sl.pick[k] || '').indexOf('alt:') === 0) S.sl.pick[k] = ''; store('slides2', S.sl); renderSlides();
      };
    });
    box.querySelectorAll('.lkadd').forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-add');
        jsx('cp_pickFile').then(function (r) {
          if (!r || !r.ok) return;
          var a = S.sl.alt[k] || (S.sl.alt[k] = []); a.push({ name: r.name.replace(/\.ffx$/i, ''), path: r.path });
          S.sl.pick[k] = 'alt:' + (a.length - 1); store('slides2', S.sl); renderSlides(); toast('★ ' + r.name + ' ajouté');
        });
      };
    });
    if ($('lk-reset')) $('lk-reset').onclick = function () { S.sl.pick = {}; S.sl.zoom = 'z_inout'; store('slides2', S.sl); renderSlides(); };
    document.querySelectorAll('#sl-table .slseg button').forEach(function (b) {
      b.onclick = function () { var s = clipSet(+b.getAttribute('data-c')); s[b.getAttribute('data-k')] = b.getAttribute('data-v'); store('slSides', S.cl); renderSlides(); };
    });
    if (!$('sl-style')) return;
  }
  function libPath(p) { return (cep ? CPUpdate.extDir() : '.') + '/slides-lib/' + p.file; }
  function buildSlidesPlan() {
    var fps = (S.comp && S.comp.fps) || 30, ON = S.sl.on;
    var clips = S.clips.map(function (c, ci) {
      var s = clipSet(ci), t = Math.round(c.inPoint * fps) / fps, ids = [];
      ids.push(s.in === 'd' ? 'in_d' : 'in_g'); ids.push(s.out === 'd' ? 'out_d' : 'out_g');
      if (ON.zoom && S.sl.zoom) ids.push(S.sl.zoom);
      ['twix', 'fade', 'blur', 'flash', 'shake', 'pan'].forEach(function (k) { if (ON[k]) ids.push(k); });
      var pr = ids.map(function (id) {
        var p = PID[id], grp = /^z_/.test(id) ? 'zoom' : id, pk = (S.sl.pick || {})[grp] || '', alt = null;
        if (pk.indexOf('alt:') === 0) alt = ((S.sl.alt || {})[grp] || [])[+pk.slice(4)];
        if (alt) return { t: t, path: alt.path, name: alt.name, offset: 0, mode: p.mode, stretch: true, fit: 'clip', layerProps: p.layerProps, beatNo: ci + 1 };
        return { t: t, path: libPath(p), name: p.label, offset: 0, mode: p.mode, stretch: true, fit: 'ref', layerProps: p.layerProps, mul: p.cat === 'slides' ? (S.sl.force || 3) : 1,
          ref: { k0: p.k0, k1: p.k1, r0: LIB.r0, r1: LIB.r1, full: !!p.full }, beatNo: ci + 1 };
      });
      return { ref: { index: c.index, name: c.name }, beats: [t], presets: pr, skipVelo: true, zoom: null, solids: [], mute: !!ON.mute, tile: !!ON.tile, blend: !!ON.blend };
    });
    return { style: { velo: null, zoom: null, center: 'mid', blur: 0, fade: 0 }, clips: clips, fxFollow: false };
  }


  /* ---------------- 5 · solids ---------------- */
  var SOLIDS = [
    { path: '__sol_rl__', kind: 'rl', name: 'Droite → Gauche', desc: 'Moitié droite l\'image avant le beat, puis moitié gauche', pic: '<i class="sp r"></i><b>→</b><i class="sp l"></i>' },
    { path: '__sol_lr__', kind: 'lr', name: 'Gauche → Droite', desc: 'Moitié gauche l\'image avant le beat, puis moitié droite', pic: '<i class="sp l"></i><b>→</b><i class="sp r"></i>' },
    { path: '__sol_one__', kind: 'one', name: 'Flash blanc', desc: 'Plein écran, 1 image juste après le beat', pic: '<i class="sp f"></i>' }
  ];
  function renderSolids() {
    var sc = $('scards');
    sc.innerHTML = SOLIDS.map(function (p) {
      return '<div class="scard"><div class="spic">' + p.pic + '</div><div><b>' + p.name + '</b><small>' + p.desc + '</small></div></div>';
    }).join('');
    var box = $('sgrids');
    if (!S.clips.length || !S.beats.length) { box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Étape 1 d\'abord : ta compo.' : 'Étape 2 d\'abord : les beats.') + '</div>'; return; }
    var h = '', tot = 0;
    S.clips.forEach(function (c, ci) {
      var B = clipBeats(c);
      h += '<div class="gclip"><h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
      if (!B.length) { h += '<p class="hint" style="margin:0 0 6px">Aucun beat dans ce clip.</p></div>'; return; }
      SOLIDS.forEach(function (p) {
        var k = key(ci, p), on = S.place[k] || [];
        tot += on.length;
        h += '<div class="grow"><button class="gname" data-k="' + encodeURIComponent(k) + '" data-n="' + B.length + '">' + p.name + '</button><div class="cells">';
        B.forEach(function (_, bi) { h += '<button class="cell' + (on.indexOf(bi) >= 0 ? ' on w' : '') + '" data-k="' + encodeURIComponent(k) + '" data-b="' + bi + '">' + (bi + 1) + '</button>'; });
        h += '</div></div>';
      });
      h += '</div>';
    });
    box.innerHTML = h;
    $('s5-sum').textContent = tot ? tot + ' solid' + (tot > 1 ? 's' : '') + ' placé' + (tot > 1 ? 's' : '') : 'Solids blancs, pile sur tes beats';
    box.querySelectorAll('.gname').forEach(function (el) {
      el.onclick = function () { var k = decodeURIComponent(el.getAttribute('data-k')), n = +el.getAttribute('data-n'), a = S.place[k] || []; S.place[k] = a.length >= n ? [] : Array.apply(null, Array(n)).map(function (_, i) { return i; }); renderSolids(); };
    });
    box.querySelectorAll('.cell').forEach(function (el) {
      el.onclick = function () { var k = decodeURIComponent(el.getAttribute('data-k')), b = +el.getAttribute('data-b'), a = S.place[k] || (S.place[k] = []), i = a.indexOf(b); if (i >= 0) a.splice(i, 1); else a.push(b); renderSolids(); };
    });
  }
  $('btn-swipe').onclick = function () { Object.keys(S.place).forEach(function (k) { if (k.indexOf('|__sol_') > 0) delete S.place[k]; }); renderSolids(); };
  function zoomCard() {
    var z = S.z, d = document.createElement('div');
    d.className = 'card zcard' + (z.on ? ' on' : '');
    var seg = function (k, opts) { return '<div class="mini">' + opts.map(function (o) { return '<button data-k="' + k + '" data-v="' + o[0] + '" class="' + (z[k] === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    d.innerHTML = '<div class="thumb ztb"><span class="badge">' + (z.on ? 'On' : 'Off') + '</span>🔍</div>' +
      '<div class="cbody"><div class="cname">Zoom velocity <span class="ztag">comme le tuto</span></div>' +
      '<div class="zrow"><span class="al">Zoom</span><label class="off-in"><input type="number" min="105" max="250" value="' + z.size + '">%</label>' + seg('curve', [['douce', 'Doux'], ['normale', 'Normal'], ['seche', 'Sec']]) + '</div>' +
      '<div class="zrow"><span class="al">Centré</span>' + seg('center', [['auto', '✦ Sur la personne'], ['mid', 'Milieu']]) + '</div>' +
      (z.center === 'auto' ? '<div class="zrow"><span class="al">Vers le centre</span>' + seg('pull', [[0, 'Non'], [30, 'Un peu'], [60, 'Moyen'], [100, 'À fond']]) + '</div>' +
        '<div class="zrow"><span class="al">Tes effets</span>' + seg('fx', [['oui', '✦ Centrés sur le visage'], ['non', 'Au milieu']]) + '</div>' : '') +
      '<div class="stx zx">Zoom avant · arrière · avant… le pic de vitesse pile sur le beat</div></div>';
    d.querySelector('.thumb').onclick = function () { z.on = !z.on; store('zoom', z); renderZoom(); };
    d.querySelector('input').onchange = function (e) { z.size = Math.max(105, Math.min(250, +e.target.value || 125)); store('zoom', z); renderZoom(); };
    d.querySelectorAll('.mini button').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-k'), v = b.getAttribute('data-v'); z[k] = k === 'pull' ? +v : v; store('zoom', z); renderZoom(); }; });
    return d;
  }
  function anchorUI(p, c) {
    var k = p.keys || { n: 0, peak: 0 }, h = '<div class="anc"><span class="al">🎯 Clé la plus forte sur le beat (+ ou −)</span>';
    if (k.n > 1 && k.peak) {
      h += '<span class="kds">';
      for (var i = 1; i <= Math.min(k.n, 14); i++) h += '<span class="kd' + (i === k.peak ? ' on' : '') + '">◆</span>';
      h += '</span><span class="al">clé ' + k.peak + '/' + k.n + '</span>';
    }
    return h + '</div>';
  }
  function loadFolder(r) {
    if (!r.ok) { if (!r.cancel) toast(r.err || 'Dossier illisible', true); return; }
    S.folder = r.folder; store('folder', S.folder); S.presets = [];
    refreshPresets(true); folderUI();
    toast('✓ Dossier enregistré pour toi : ' + S.presets.length + ' presets');
  }
  $('btn-folder').onclick = function () { jsx('cp_pickFolder').then(loadFolder); };
  $('btn-allon').onclick = function () { S.presets.forEach(function (p) { cfg(p).on = true; }); store('pcfg', S.pcfg); renderCards(); renderGrids(); };
  $('btn-alloff').onclick = function () { S.presets.forEach(function (p) { cfg(p).on = false; }); store('pcfg', S.pcfg); renderCards(); renderGrids(); };

  /* beats d'un clip */
  function clipBeats(c) { return S.beats.filter(function (b) { return b >= c.inPoint - 0.001 && b < c.outPoint - 0.02; }); }
  function key(ci, p) { return ci + '|' + p.path; }
  function frac(x) { return x - Math.floor(x); }
  function makeSug() {
    S.sug = {};
    S.clips.forEach(function (c, ci) {
      var n = clipBeats(c).length, used = {}; if (!n) return;
      S.sug[key(ci, ZOOM)] = Array.apply(null, Array(n)).map(function (_, i) { return i; }); /* zoom : tous les beats */
      S.presets.forEach(function (p, r) {
        var i = Math.floor(n * frac(r * 0.618 + ci * 0.29 + S.seed * 0.377 + 0.13)), g = 0;
        while (used[i] && g < n) { i = (i + 1) % n; g++; }
        used[i] = 1; S.sug[key(ci, p)] = [i];
      });
    });
  }
  function keepSug(silent, keepZoom) {
    var old = S.place; S.place = {};
    Object.keys(S.sug).forEach(function (k) { S.place[k] = (keepZoom && k.indexOf('|__zoom__') > 0 && old[k]) ? old[k] : S.sug[k].slice(); });
    if (keepZoom) Object.keys(old).forEach(function (k) { if (k.indexOf('|__sol_') > 0) S.place[k] = old[k]; });
    if (!silent) { renderGrids(); toast('⭐ Suggestions gardées'); }
  }
  function countPlaced() {
    var n = 0; S.clips.forEach(function (c, ci) { enabled().forEach(function (p) { n += (S.place[key(ci, p)] || []).length; }); }); return n;
  }
  $('btn-keep').onclick = function () { keepSug(false, true); };
  $('btn-pick').onclick = function () { S.seed++; makeSug(); keepSug(true, true); renderGrids(); toast('🎲 Carlly a choisi'); };
  $('btn-wipe').onclick = function () { Object.keys(S.place).forEach(function (k) { if (k.indexOf('|__zoom__') < 0 && k.indexOf('|__sol_') < 0) delete S.place[k]; }); renderGrids(); };
  function renderGrids() {
    var box = $('grids'), E = enabled();
    if (!S.clips.length || !S.beats.length || !E.length) {
      box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Étape 1 d\'abord : ta compo.' : !S.beats.length ? 'Étape 2 d\'abord : les beats.' : 'Active au moins un effet.') + '</div>';
      renderCardsSum(); return;
    }
    box.innerHTML = '';
    S.clips.forEach(function (c, ci) {
      var B = clipBeats(c), g = document.createElement('div'); g.className = 'gclip';
      var h = '<h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
      if (!B.length) { g.innerHTML = h + '<p class="hint" style="margin:0 0 6px">Aucun beat dans ce clip.</p>'; box.appendChild(g); return; }
      E.forEach(function (p) {
        var k = key(ci, p), on = S.place[k] || [], sg = S.sug[k] || [], clip = cfg(p).mode === 'clip' ? ' p' : p.zoom ? ' z' : '';
        h += '<div class="grow"><button class="gname" data-k="' + encodeURIComponent(k) + '" data-n="' + B.length + '" title="Clique : ' + esc(p.name) + ' sur tous les beats de ce clip (re-clique pour enlever)">' + (p.zoom ? '🔍 ' : '') + esc(p.name) + '</button><div class="cells">';
        B.forEach(function (_, bi) {
          h += '<button class="cell' + (on.indexOf(bi) >= 0 ? ' on' + clip : '') + (sg.indexOf(bi) >= 0 ? ' sug' : '') + '" data-k="' + encodeURIComponent(k) + '" data-b="' + bi + '">' + (bi + 1) + '</button>';
        });
        h += '</div></div>';
      });
      g.innerHTML = h; box.appendChild(g);
    });
    box.querySelectorAll('.gname').forEach(function (el) {
      el.onclick = function () {
        var k = decodeURIComponent(el.getAttribute('data-k')), n = +el.getAttribute('data-n'), a = S.place[k] || [];
        S.place[k] = a.length >= n ? [] : Array.apply(null, Array(n)).map(function (_, i) { return i; });
        renderGrids();
      };
    });
    box.querySelectorAll('.cell').forEach(function (el) {
      el.onclick = function () {
        var k = decodeURIComponent(el.getAttribute('data-k')), b = +el.getAttribute('data-b'), a = S.place[k] || (S.place[k] = []), i = a.indexOf(b);
        if (i >= 0) a.splice(i, 1); else a.push(b);
        renderGrids();
      };
    });
    renderCardsSum();
  }
  function renderCardsSum() { if (S.presets.length) $('s4-sum').textContent = enabled().length + ' effets actifs · ' + countPlaced() + ' placés'; }

  /* ---------------- 5 · finitions ---------------- */
  function renderFinish() {
    var F = S.fin, rows = [
      ['mb', '💨', 'Motion blur', 'Sur les clips et tes effets', F.mb],
      ['grade', '🎨', 'Étalonnage', F.grade ? '★ ' + F.grade.name : 'Ton preset de couleur (.ffx) sur toute la vidéo', !!F.grade, true],
      ['outro', '🌑', 'Outro', 'Fondu au noir sur la fin', F.outro],
      ['audioFade', '🔉', 'Fondu du son', 'La musique s\'éteint doucement', F.audioFade]
    ], h = '';
    rows.forEach(function (r) { h += '<div class="frow"><span class="fi">' + r[1] + '</span><div class="ft"><b>' + r[2] + '</b><span>' + esc(r[3]) + '</span></div><span class="sw' + (r[4] ? ' on' : '') + (r[5] ? ' p' : '') + '" data-k="' + r[0] + '"></span></div>'; });
    $('finish').innerHTML = h;
    document.querySelectorAll('#finish .sw').forEach(function (s) {
      s.onclick = function () {
        var k = s.getAttribute('data-k');
        if (k === 'grade') {
          if (S.fin.grade) { S.fin.grade = null; store('fin', S.fin); return renderFinish(); }
          return jsx('cp_pickFile').then(function (r) { if (r.ok) { S.fin.grade = { path: r.path, name: r.name }; store('fin', S.fin); renderFinish(); } });
        }
        S.fin[k] = !S.fin[k]; store('fin', S.fin); renderFinish();
      };
    });
  }

  /* ---------------- dock : Effets › Finitions › Export ---------------- */
  function setStage(g) {
    S.stage = g;
    var order = ['fx', 'fin', 'exp'], gi = order.indexOf(g);
    document.querySelectorAll('.sg').forEach(function (s) { var i = order.indexOf(s.getAttribute('data-g')); s.className = 'sg' + (i < gi ? ' ok' : i === gi ? ' on' : ''); });
    var b = $('btn-main'); b.classList.remove('done');
    b.textContent = g === 'fx' ? (S.tab === 'slides' ? '⇆ Faire les slides' : '✦ Ajouter les effets') : g === 'fin' ? '✦ Ajouter les finitions' : '⇪ Exporter';
    $('foot').textContent = g === 'fx' ? 'Ctrl+Z annule tout d\'un coup.' : g === 'fin' ? 'Pose les finitions sur toute la vidéo (étape 6).' : 'Ajoute ta compo à la file de rendu.';
    if (g === 'fin') openStep(6);
  }
  document.querySelectorAll('.sg').forEach(function (s) { s.onclick = function () { setStage(s.getAttribute('data-g')); }; });

  /* fenêtres des zooms : clés à égale distance avant/après le beat (pic de vitesse pile sur le beat) */
  function zoomWindows(c, beats) {
    var fps = (S.comp && S.comp.fps) || 30, fd = 1 / fps, out = [], i;
    var sn = function (t) { return Math.round(t * fps) / fps; };
    beats = beats.map(sn).sort(function (a, b) { return a - b; });
    for (i = 0; i < beats.length; i++) {
      var b = beats[i], gp = i > 0 ? b - beats[i - 1] : b - c.inPoint, gn = i < beats.length - 1 ? beats[i + 1] - b : c.outPoint - fd - b;
      var d = Math.round(Math.min(0.6, Math.min(gp, gn) / 2) * fps) / fps;
      if (d < 2 * fd) continue;
      out.push({ t: b, t0: sn(b - d), t1: sn(b + d), zin: out.length % 2 === 0 });
    }
    return out;
  }
  /* moments où l'image est zoomée : du début d'un zoom avant à la fin du zoom arrière suivant */
  function zoomSpans(c, mv) {
    /* on suit le visage sur tout le clip : le zoom ET tes effets peuvent s'y caler à n'importe quel beat */
    return [[c.inPoint, c.outPoint - 1 / ((S.comp && S.comp.fps) || 30)]];
  }
  /* suit UNE seule personne : au départ le plus grand visage du plan, puis le visage le plus proche d'une image à l'autre ;
     tout point qui saute trop loin est ignoré (rempli ensuite par interpolation) */
  function chooseSubject(frames, W, H) {
    var big = [];
    frames.forEach(function (f) { if (f.cands.length) { var b = f.cands.slice().sort(function (a, c) { return c.size * c.score - a.size * a.score; })[0]; big.push(b); } });
    var out = frames.map(function (f) { return { t: f.t, x: 0, y: 0, ok: false }; });
    if (!big.length && !frames.some(function (f) { return f.head; })) return out;
    var med = function (arr, k) { var v = arr.map(function (q) { return q[k]; }).sort(function (a, b) { return a - b; }); return v[Math.floor(v.length / 2)]; };
    var ref = big.length ? { x: med(big, 'x'), y: med(big, 'y'), size: med(big, 'size') } : { x: W / 2, y: H / 3, size: W / 6 };
    var prev = { x: ref.x, y: ref.y }, maxJump = Math.max(ref.size * 1.2, W * 0.08);
    frames.forEach(function (f, i) {
      var best = null, bd = 1e9;
      f.cands.forEach(function (q) { var d = Math.hypot(q.x - prev.x, q.y - prev.y); if (d < bd) { bd = d; best = q; } });
      if (best && bd <= maxJump) { out[i] = { t: f.t, x: best.x, y: best.y, ok: true }; prev = best; return; }
      if (f.head) { var dh = Math.hypot(f.head.x - prev.x, f.head.y - prev.y); if (dh <= maxJump) { out[i] = { t: f.t, x: f.head.x, y: f.head.y, ok: true }; prev = f.head; } }
    });
    /* garde-fou final : rien en dehors de l'image */
    out.forEach(function (q) { q.x = Math.max(0, Math.min(W, q.x)); q.y = Math.max(0, Math.min(H, q.y)); });
    return out;
  }
  /* bouche les trous et lisse le suivi (pas de tremblement) */
  function smoothTrack(pts) {
    var n = pts.length, i, k, ok = pts.filter(function (p) { return p.ok; });
    if (!ok.length) return null;
    for (i = 0; i < n; i++) if (!pts[i].ok) {
      var a = null, b = null;
      for (k = i - 1; k >= 0; k--) if (pts[k].ok) { a = pts[k]; break; }
      for (k = i + 1; k < n; k++) if (pts[k].ok) { b = pts[k]; break; }
      if (a && b) { var u = (pts[i].t - a.t) / (b.t - a.t); pts[i].x = a.x + u * (b.x - a.x); pts[i].y = a.y + u * (b.y - a.y); }
      else { var r = a || b; pts[i].x = r.x; pts[i].y = r.y; }
    }
    var med = pts.map(function (p, j) {
      var w = pts.slice(Math.max(0, j - 1), Math.min(n, j + 2));
      var xs = w.map(function (q) { return q.x; }).sort(function (x, y) { return x - y; }), ys = w.map(function (q) { return q.y; }).sort(function (x, y) { return x - y; });
      return { t: p.t, x: xs[Math.floor(xs.length / 2)], y: ys[Math.floor(ys.length / 2)] };
    });
    var al = 0.55, f = med.map(function (p) { return { t: p.t, x: p.x, y: p.y }; });
    for (i = 1; i < n; i++) { f[i].x = f[i - 1].x + al * (f[i].x - f[i - 1].x); f[i].y = f[i - 1].y + al * (f[i].y - f[i - 1].y); }
    for (i = n - 2; i >= 0; i--) { f[i].x = f[i + 1].x + al * (f[i].x - f[i + 1].x); f[i].y = f[i + 1].y + al * (f[i].y - f[i + 1].y); }
    return f.map(function (p) { return [+p.t.toFixed(5), +p.x.toFixed(2), +p.y.toFixed(2)]; });
  }
  /* zoom centré sur la personne : capture une image à chaque beat de zoom avant, et y trouve la personne */
  function waitFor(fn, ms, every) {
    return new Promise(function (res, rej) { var t = Date.now(); (function loop() { var v = fn(); if (v) return res(v); if (Date.now() - t > ms) return rej(new Error('délai dépassé')); setTimeout(loop, every || 150); })(); });
  }
  function analyseZoom(plan, progress) {
    var jobs = [], fps = (S.comp && S.comp.fps) || 30, step = 2 / fps;
    plan.clips.forEach(function (c) {
      if (!c.zoom) return;
      var ts = [];
      c.zoom.spans.forEach(function (sp) { for (var t = sp[0]; t <= sp[1] + 1e-6; t += step) ts.push(+t.toFixed(5)); ts.push(+sp[1].toFixed(5)); });
      var seen = {}; ts = ts.filter(function (t) { var k = Math.round(t * fps); if (seen[k]) return false; seen[k] = 1; return true; }).sort(function (x, y) { return x - y; });
      jobs.push({ clip: c, times: ts });
    });
    if (!jobs.length) return Promise.resolve({ total: 0, found: 0 });
    return jsx('cp_zoomPrep').then(function (r) {
      if (!r.ok) throw new Error(r.err);
      if (S.z.center !== 'auto' || !cep || !r.canGrab) return { total: 0, found: 0 };
      var all = []; jobs.forEach(function (j) { j.times.forEach(function (t) { all.push(t); }); });
      var dir = CPUpdate.sysPath('userData') + '/Carlly-Pris/frames', stamp = Date.now();
      return jsx('cp_grabStart').then(function (g) {
        if (!g.ok) throw new Error(g.err);
        var res = [], found = 0, i = 0, models = CPUpdate.extDir() + '/models', t0 = Date.now();
        /* une image à la fois : on place la tête de lecture, on capture, on attend que l'image existe vraiment */
        function next() {
          if (i >= all.length) return Promise.resolve();
          var idx = i++, f = (dir + '/cp_' + stamp + '_' + idx + '.png').replace(/\\/g, '/');
          var left = idx ? Math.round((Date.now() - t0) / idx * (all.length - idx) / 1000) : 0;
          progress('◌ Suivi du visage ' + (idx + 1) + '/' + all.length + (left ? ' · ~' + left + ' s' : '') + '…');
          return jsx('cp_grabOne', { t: all[idx], file: f }).then(function (r1) {
            if (!r1.ok) throw new Error(r1.err);
            return waitFor(function () { return !window.cep.fs.stat(f).err; }, 90000, 60);
          }).then(function () {
            var tries = 0;
            return (function attempt() {
              return CPFocus.find(f, models).catch(function (e) { if (++tries > 30) throw e; return new Promise(function (r2) { setTimeout(r2, 150); }).then(attempt); });
            })();
          }).then(function (p) {
            var kx = g.w / p.w, ky = g.h / p.h;
            res[idx] = { t: all[idx], cands: (p.cands || []).map(function (q) { return { x: q.x * kx, y: q.y * ky, size: q.size * kx, score: q.score }; }),
              head: p.head ? { x: p.head.x * kx, y: p.head.y * ky } : null };
            try { window.cep.fs.deleteFile(f); } catch (e) { }
            return next();
          });
        }
        return next().then(function () { return jsx('cp_grabEnd'); }, function (e) { return jsx('cp_grabEnd').then(function () { throw e; }); }).then(function () {
          var o = 0;
          jobs.forEach(function (j) {
            var pts = chooseSubject(res.slice(o, o + j.times.length), g.w, g.h); o += j.times.length;
            pts.forEach(function (q) { if (q.ok) found++; });
            j.clip.zoom.track = smoothTrack(pts);
          });
          return { total: all.length, found: found };
        });
      });
    });
  }
  function buildPlan() {
    var E = enabled();
    var style = { velo: null, zoom: null, center: 'mid', blur: 0, fade: 0 };
    var clips = S.clips.map(function (c, ci) {
      var B = clipBeats(c), pr = [];
      var zb = S.z.on ? (S.place[key(ci, ZOOM)] || []).slice().sort(function (a, b) { return a - b; }) : [];
      var zoom = null;
      if (zb.length) {
        var mv = zoomWindows(c, zb.filter(function (bi) { return B[bi] !== undefined; }).map(function (bi) { return B[bi]; }));
        if (mv.length) zoom = { moves: mv, size: S.z.size, infl: ZINF[S.z.curve] || 85, pull: (S.z.pull == null ? 30 : S.z.pull) / 100, track: null, spans: zoomSpans(c, mv) };
      }
      E.forEach(function (p) {
        if (p.zoom) return;
        var k = cfg(p);
        (S.place[key(ci, p)] || []).forEach(function (bi) { if (B[bi] !== undefined) pr.push({ t: B[bi], path: p.path, name: p.name, offset: 0, mode: k.mode, stretch: !!k.stretch, beatNo: bi + 1 }); });
      });
      var sol = [];
      SOLIDS.forEach(function (p) { (S.place[key(ci, p)] || []).forEach(function (bi) { if (B[bi] !== undefined) sol.push({ t: B[bi], kind: p.kind }); }); });
      var skip = pr.some(function (x) { return x.stretch && x.mode === 'clip'; });
      return { ref: { index: c.index, name: c.name }, beats: B, presets: pr, skipVelo: skip, zoom: zoom, solids: sol };
    });
    return { style: style, clips: clips, fxFollow: S.z.on && S.z.center === 'auto' && S.z.fx !== 'non' };
  }
  function summary(plan) {
    var parts = [];
    var n = 0, z = 0; plan.clips.forEach(function (c) { n += c.presets.length; if (c.zoom) z += c.zoom.moves.length; });
    var so = 0; plan.clips.forEach(function (c) { so += (c.solids || []).length; });
    if (z) parts.push('🔍 ' + z + ' zooms'); if (n) parts.push('✦ ' + n + ' de tes effets'); if (so) parts.push('⬜ ' + so + ' solids');
    return plan.clips.length + ' clip' + (plan.clips.length > 1 ? 's' : '') + ' · ' + (parts.join(', ') || 'aucun effet placé');
  }

  $('btn-main').onclick = function () {
    var btn = $('btn-main');
    if (S.stage === 'fx') {
      if (S.tab === 'slides') {
        btn.disabled = true; btn.textContent = '◌ Je lis ta compo…';
        return scanComp(false).then(function (ok) {
          btn.disabled = false; setStage('fx');
          if (!ok) return;
          if (!S.clips.length) return toast('Aucun clip dans la compo ouverte.', true);
          runApply(buildSlidesPlan());
        });
      }
      if (!S.comp) { openStep(1); return toast('Étape 1 : utilise ta compo ouverte.', true); }
      if (!S.beats.length) { openStep(2); return toast('Étape 2 : il faut des beats.', true); }
      runApply(buildPlan());
    } else if (S.stage === 'fin') {
      runFinish();
    } else {
      runExport();
    }
  };
  function runApply(plan) {
      var btn = $('btn-main');
      btn.disabled = true; status('Ajout…', 'busy');
      var t0 = Date.now();
      analyseZoom(plan, function (msg) { btn.textContent = msg; }).then(function (info) {
      btn.textContent = S.tab === 'slides' ? '◌ Je fais les slides…' : '◌ Ajout des effets…';
      S.lastFocus = info;
      jsx('cp_apply', plan).then(function (r) {
        btn.disabled = false;
        if (!r.ok) { setStage('fx'); return fail(r); }
        status('Prêt');
        $('d-comp').textContent = S.comp.name;
        $('d-txt').textContent = (S.tab === 'slides' ? r.clips + ' clips · ' + r.presets + ' presets calés sur leurs clips · ' : r.clips + ' clips · ' + r.beats + ' beats · ') + ((Date.now() - t0) / 1000).toFixed(1) + 's.' + (S.tab === 'slides' ? '' : ' Tes effets sont posés pile sur tes beats.') + (r.merged ? ' ' + r.merged + ' effet(s) fusionné(s) dans le clip.' : '') + (r.stretched ? ' ' + r.stretched + ' preset(s) étiré(s) entre les beats.' : '') + (r.anchored ? ' ' + r.anchored + ' calé(s) sur leur clé la plus forte.' : '') + (r.tiles ? ' Motion Tile centré sur ' + r.tiles + ' effet(s).' : '') + (r.zooms ? ' 🔍 ' + r.zooms + ' zoom(s)' + (r.followed ? ' ' + r.followed + ' effet(s) centré(s) sur le visage.' : '') + (r.tracked ? ', visage suivi sur ' + r.tracked + ' clip(s)' + (S.lastFocus && S.lastFocus.total ? ' (trouvé sur ' + Math.round(100 * S.lastFocus.found / S.lastFocus.total) + ' % des images)' : '') : '') + '.' : '') + (r.zoomSkip ? ' (' + r.zoomSkip + ' clip(s) déjà rattaché(s) à un parent : pas de zoom)' : '') + (r.fitted ? ' ⇆ ' + r.fitted + ' effet(s) étiré(s) sur leur clip.' : '') + (r.slides ? ' ⇆ ' + r.slides + ' clip(s) qui glissent.' : '') + (r.solids ? ' ⬜ ' + r.solids + ' solid(s) blanc(s).' : '') + (r.twixFps ? ' Twixtor réglé sur ' + (Math.round(r.fps * 1000) / 1000) + ' fps.' : '') + (r.twix ? '' : '') + (r.missing.length ? ' Introuvable : ' + r.missing.join(', ') : '') + (r.errs && r.errs.length ? ' ⚠ ' + r.errs.length + ' souci(s) : ' + r.errs.slice(0, 3).join(' · ') : '');
        $('d-line').textContent = summary(plan);
        $('done').className = 'done show';
        setStage('fin'); btn.classList.add('done'); btn.textContent = '✓ Les effets sont posés'; setTimeout(function () { setStage('fin'); }, 1400);
      });
      }).catch(function (err) { btn.disabled = false; setStage('fx'); fail({ err: 'Analyse : ' + (err && err.message || err) }); });
  }
  function runFinish() {
      var btn = $('btn-main');
      btn.disabled = true; btn.textContent = '◌ Ajout des finitions…'; status('Ajout…', 'busy');
      jsx('cp_finish', { motionBlur: S.fin.mb, grade: S.fin.grade ? S.fin.grade.path : null, outro: S.fin.outro ? 0.6 : 0, audioFade: S.fin.audioFade ? 1.5 : 0, audio: S.audio ? { index: S.audio.index, name: S.audio.name } : null }).then(function (r) {
        btn.disabled = false;
        if (!r.ok) return fail(r);
        status('Prêt'); toast('✓ Finitions : ' + (r.done.join(', ') || 'rien'));
        okStep(6, '✓ ' + (r.done.join(', ') || 'aucune'));
        setStage('exp');
      });
  }
  function runExport() {
      jsx('cp_export').then(function (r) { if (!r.ok) return fail(r); toast('⇪ Ta compo est dans la file de rendu. Clique Rendu ✦'); $('btn-main').classList.add('done'); $('btn-main').textContent = '✓ Dans la file de rendu'; });
  }
  $('done-x').onclick = function () { $('done').className = 'done'; };
  $('btn-take').onclick = function () {
    jsx('cp_takeBack').then(function (r) { if (!r.ok) return fail(r); $('done').className = 'done'; setStage('fx'); toast('↺ Retiré (' + r.count + ' éléments).'); });
  };

  /* ---------------- mises à jour ---------------- */
  function loadHost() {
    if (!cep) return;
    var d = CPUpdate.extDir();
    if (d) cep.evalScript('$.evalFile(new File("' + d.replace(/\\/g, '/') + '/jsx/host.jsx"))', function () { });
  }
  function checkUpdate(manual) {
    var b = $('upd'), lv = CPUpdate.local().version;
    $('ver').textContent = 'v' + lv;
    if (!cep) return;
    CPUpdate.check().then(function (info) {
      if (!info.available) { if (manual) toast('✓ Tu as la dernière version (v' + lv + ')'); return; }
      b.textContent = '✦ Mise à jour v' + info.remote.version; b.className = 'upd show';
      b.title = info.remote.notes || '';
      b.onclick = function () {
        b.disabled = true; status('Mise à jour…', 'busy');
        CPUpdate.install(info, function (i, n) { b.textContent = '◌ ' + i + '/' + n; }).then(function () {
          toast('✓ Mis à jour en v' + info.remote.version + (info.remote.notes ? ' : ' + info.remote.notes : '') + '. Rechargement…');
          setTimeout(function () { location.reload(); }, 1600);
        }).catch(function (e) { b.disabled = false; b.textContent = '✦ Réessayer la mise à jour'; fail({ err: 'Mise à jour impossible : ' + e.message }); });
      };
      if (manual) toast('✦ Nouvelle version v' + info.remote.version + ' dispo');
    }).catch(function () { if (manual) toast('Pas de connexion pour vérifier les mises à jour.', true); });
  }
  $('ver').onclick = function () { checkUpdate(true); };
  loadHost(); checkUpdate(false);

  /* ---------------- onglets Velo / Graphs ---------------- */
  document.querySelectorAll('.mode[data-tab]').forEach(function (b) {
    b.onclick = function () {
      var t = b.getAttribute('data-tab');
      document.querySelectorAll('.mode[data-tab]').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.body.classList.toggle('tab-graphs', t === 'graphs');
      document.body.classList.toggle('meadow', t !== 'graphs');
      document.body.classList.toggle('tab-slides', t === 'slides');
      if (t === 'slides') scanComp(true).then(function (ok) { if (ok) openStep('s3'); });
      if (t !== 'graphs') { S.tab = t; setStage(S.stage); renderSlides(); var f6 = stepEl(6); if (f6 && !f6.classList.contains('ok')) f6.querySelector('.sn').textContent = '6'; }
      if (t === 'graphs' && window.CPGraphs) CPGraphs.show();
    };
  });
  window.CPApp = { jsx: jsx, toast: toast, status: status, fail: fail, load: load, store: store, esc: esc };

  /* ---------------- démarrage ---------------- */
  loadSlib(); syncBeatUI(); renderZoom(); renderSolids(); renderSlides(); renderCards(); renderGrids(); renderFinish(); setStage('fx'); openStep(1);
  folderUI(); refreshPresets(true);
  setInterval(function () { refreshPresets(false); }, 3000);
  window.addEventListener('focus', function () { refreshPresets(false); });
  if (!cep && location.hash === '#demo') {
    S.folder = 'D:/Presets/Carlly'; refreshPresets(true); folderUI();
    $('btn-comp').click(); setTimeout(function () { $('btn-beats').click(); }, 30);
  }
})();
