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
    prof: 'velo', folder: load('folder', ''), presets: [], pcfg: load('pcfg', {}),
    place: {}, sug: {}, seed: 0,
    style: load('style', { velo: 'normal', zsize: 'normal', zmotion: 'normal', center: 'mid', blur: 'normal', fade: 'normal' }),
    custom: load('custom', { zsize: 14, blur: 5, fade: 25 }),
    fin: load('fin2', { coloring: (load('fin', {}) || {}).grade || null, panning: null }),
    sides: {}, tab: 'velo',
    z: load('zoom', { on: true, size: 125, curve: 'normale', center: 'auto', pull: 30, fx: 'oui' }),
    sl: load('slides2', { on: { twix: true, flash: true, blur: true, fade: true, zoom: true, shake: true, pan: false, tile: true, mute: true, blend: true }, zoom: 'z_inout' }),
    stage: 'fx', prev: load('prev2', {})
  };

  var STYLE = [
    { k: 'velo', t: 'Velocity', d: 'The clip speeds up on the beat, slows down in between', o: [['off', 'Off'], ['smooth', 'Smooth'], ['normal', 'Normal'], ['sharp', 'Sharp']] },
    { k: 'zsize', t: 'Zoom size', d: 'As big as you want', o: [['off', 'Off'], ['small', 'Small'], ['normal', 'Normal'], ['big', 'Big']], c: ['%', 3, 60] },
    { k: 'zmotion', t: 'Zoom motion', d: 'The shape of the curve', o: [['smooth', 'Smooth'], ['normal', 'Normal'], ['sharp', 'Sharp']] },
    { k: 'center', t: 'Zoom center', d: 'On the person = a point you place', o: [['mid', 'Middle'], ['perso', 'On the person']] },
    { k: 'blur', t: 'Blur', d: 'Blur on the beat', o: [['off', 'Off'], ['soft', 'Soft'], ['normal', 'Normal'], ['heavy', 'Heavy']], c: ['px', 1, 40] },
    { k: 'fade', t: 'Fade', d: 'Transparency on the beat', o: [['off', 'Off'], ['light', 'Light'], ['normal', 'Normal'], ['deep', 'Deep']], c: ['%', 5, 90] }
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
      cep.evalScript(code, function (r) {
        try { return res(JSON.parse(r)); } catch (e) { }
        /* fonction inconnue (host.jsx pas rechargé après une mise à jour) : on recharge et on réessaie une fois */
        var d = CPUpdate.extDir();
        if (!d) return res({ ok: false, err: 'AE answer: ' + r });
        cep.evalScript('$.evalFile(new File("' + d.replace(/\\/g, '/') + '/jsx/host.jsx"))', function () {
          cep.evalScript(code, function (r2) { try { res(JSON.parse(r2)); } catch (e2) { res({ ok: false, err: 'AE answer: ' + r2 }); } });
        });
      });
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
    cp_finish: function () { return { ok: true, done: ['coloring'] }; },
    cp_finSet: function () { return { ok: true }; },
    cp_ovlSet: function () { return { ok: true }; },
    cp_trSet: function () { return { ok: true, n: 3 }; },
    cp_trClip: function () { return { ok: true }; },
    cp_toolAnchor: function () { return { ok: true, n: 2 }; },
    cp_toolPrecomp: function () { return { ok: true, n: 5 }; },
    cp_toolUnprecomp: function () { return { ok: true, n: 3, p: 3 }; },
    cp_toolEnter: function () { return { ok: true, name: 'Comp 1 · clips' }; },
    cp_toolAdd: function () { return { ok: true }; },
    cp_loopPrecomp: function () { return { ok: true, n: 7, skipped: 1, b0: 0.35 }; },
    cp_loopDup: function () { return { ok: true, at: 8.55 }; },
    cp_wmSet: function () { return { ok: true, installed: true }; },
    cp_wmAnim: function () { return { ok: true }; },
    cp_compBg: function () { return { ok: true, comp: 'Comp 1' }; },
    cp_newComp: function () { return { ok: true, name: 'Carlly Pris edit' }; },
    cp_export: function () { return { ok: true }; }, cp_takeBack: function () { return { ok: true, count: 8 }; },
    cp_pickFile: function () { return { ok: true, path: 'D:/grade.ffx', name: 'grade pink' }; },
    cp_graphApply: function () { return { ok: true, segments: 2 }; }, cp_graphRead: function () { return { ok: true, x1: 0.85, y1: 0, x2: 0.15, y2: 1 }; }
  };

  /* ---------------- ui utils ---------------- */
  var tt;
  function status(t, k) { var p = $('status'); p.className = 'pill' + (k ? ' ' + k : ''); p.lastChild.textContent = t; }
  function toast(m, err) { var t = $('toast'); t.textContent = m; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'toast'; }, 3600); }
  function fail(r) { status('Error', 'err'); toast(r.err || 'Error', true); setTimeout(function () { status('Ready'); }, 2500); }
  function stepEl(n) { return document.querySelector('.step[data-s="' + n + '"]'); }
  /* relance une animation CSS sur un élément */
  function anim(el, cls) { if (!el) return; cls = cls || 'enter'; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(el._at); el._at = setTimeout(function () { el.classList.remove(cls); }, 700); }
  window.CPAnim = anim;
  function openStep(n) {
    document.querySelectorAll('.step').forEach(function (s) { s.classList.remove('active'); });
    var s = stepEl(n); if (!s) return; var was = s.classList.contains('open'); s.classList.add('open', 'active'); if (!was) anim(s);
    setTimeout(function () { try { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { } }, 60);
  }
  function renumber() {
    var soft = S.prof === 'soft', map = soft ? { tw: 3, 3: 4, 4: 5, tr: 6, 5: 7, 6: 8 } : { 3: 3, 4: 4, tr: 5, 5: 6, 6: 7 };
    Object.keys(map).forEach(function (k) { var s = stepEl(k); if (s && !s.classList.contains('ok')) s.querySelector('.sn').textContent = map[k]; });
  }
  function okStep(n, txt) { var s = stepEl(n); s.classList.add('ok'); s.classList.remove('open', 'active'); s.querySelector('.sn').textContent = '✓'; if (txt) s.querySelector('.st p').textContent = txt; }
  document.querySelectorAll('.sh').forEach(function (h) { h.onclick = function () { var st = h.parentNode; anim(st, 'tap'); st.classList.toggle('open'); if (st.classList.contains('open')) anim(st); }; });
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
      okStep(1, '“' + r.comp.name + '” · ' + (r.clips.length ? r.clips.length + ' clip' + (r.clips.length > 1 ? 's' : '') : 'no clips yet') + (r.audio ? ' · ♪ ' + r.audio.name : ''));
      if (!sameClips) { renderTL(); renderGrids(); renderZoom(); renderSolids(); renderCards(); if (S.prof === 'soft') softGrids(); }
      renderSlides();
      setTimeout(autoPreviews, 400);
      return true;
    });
  }
  $('btn-comp').onclick = function () {
    status('Reading…', 'busy');
    scanComp(false).then(function (ok) { status('Ready'); if (ok) openStep(S.tab === 'slides' ? 's3' : 2); });
  };
  /* dans l'onglet Slides : les clips de la compo ouverte sont captés tout seuls */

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
    $('btn-beats').textContent = S.beatMode === 'auto' ? '✦ Find the beats' : 'Read my markers';
  }
  function snap(t) { var f = (S.comp && S.comp.fps) || 30; return Math.round(t * f) / f; }
  function setBeats(times, msg) {
    var seen = {};
    S.beats = times.map(snap).filter(function (t) { var k = t.toFixed(4); if (seen[k]) return false; seen[k] = 1; return true; }).sort(function (a, b) { return a - b; });
    S.place = {}; makeSug(); keepSug(true);
    $('beats-ok').textContent = '✓ ' + msg; $('beats-ok').className = 'okmsg show';
    okStep(2, '✓ ' + S.beats.length + ' beats'); openStep(S.tab === 'slides' ? 's3' : 3);
    renderTL(); renderGrids(); renderZoom(); renderSolids(); if (S.prof === 'soft') softGrids(); status('Ready');
  }
  $('btn-beats').onclick = function () {
    if (!S.comp) return toast('Start with step 1: use your open comp.', true);
    if (S.beatMode === 'me') {
      status('Reading…', 'busy');
      return jsx('cp_scan').then(function (r) {
        if (!r.ok) return fail(r);
        if (!r.markers.length) { status('Ready'); return toast('No markers. Add them with * on your audio while it plays.', true); }
        setBeats(r.markers, r.markers.length + ' markers read. The effects follow them.');
      });
    }
    if (!cep) { var demo = []; for (var t = 0.35; t < 9; t += 0.41) demo.push(+t.toFixed(3)); return setBeats(demo, 'Carlly found ' + demo.length + ' beats and marked them.'); }
    if (!S.audio || !S.audio.path) return toast('No audio (file) layer in the comp.', true);
    status('Listening…', 'busy');
    CPBeats.fromFile(S.audio.path, S.sens, function (err, ts) {
      if (err) return fail({ err: err });
      var k = S.audio.stretch / 100, out = [];
      ts.forEach(function (t) {
        var ct = S.audio.startTime + t * k;
        if (ct >= S.audio.inPoint && ct < Math.min(S.audio.outPoint, S.comp.duration)) { ct = snap(ct); if (out.indexOf(ct) < 0) out.push(ct); }
      });
      if (!out.length) return fail({ err: 'No beats found. Try “All”.' });
      jsx('cp_setMarkers', { audio: { index: S.audio.index, name: S.audio.name }, times: out, replace: true }).then(function (r) {
        if (!r.ok) return fail(r);
        setBeats(out, 'Carlly found ' + out.length + ' beats and marked them.');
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
      if (s.k === 'zsize' && S.style.zsize !== 'off') desc = '+' + val('zsize') + ' % on the beat';
      if (s.k === 'blur' && S.style.blur !== 'off') desc = 'Blur ' + val('blur') + ' on the beat';
      if (s.k === 'fade' && S.style.fade !== 'off') desc = val('fade') + ' % transparency on the beat';
      h += '<div class="srow" data-k="' + s.k + '"><div class="srow-h"><b>' + s.t + '</b><span>' + desc + '</span></div><div class="seg">';
      s.o.forEach(function (o) { h += '<button data-v="' + o[0] + '" class="' + (o[0] === 'off' ? 'off ' : '') + (S.style[s.k] === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; });
      if (s.c) h += '<button data-v="custom" class="' + (S.style[s.k] === 'custom' ? 'on' : '') + '">✎</button>';
      h += '</div>';
      if (s.c) h += '<div class="custom ' + (S.style[s.k] === 'custom' ? 'show' : '') + '">★ Custom <input type="number" min="' + s.c[1] + '" max="' + s.c[2] + '" value="' + S.custom[s.k] + '"> ' + s.c[0] + '</div>';
      h += '</div>';
    });
    h += '<div class="reset"><a id="reset">↺ Reset all to Normal</a><span>★ = yours, kept for next time</span></div>';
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
  var HUES = [['#D7FFC1', '#8CD86A'], ['#FFC4DE', '#C2668F'], ['#D7FFC1', '#FFC4DE'], ['#FFC4DE', '#8CD86A'], ['#B6E89B', '#1E3A2A'], ['#F7A8CB', '#2A1520']];
  var ZOOM = { name: 'Zoom velocity', path: '__zoom__', zoom: true };
  var ZINF = { douce: 70, normale: 85, seche: 95 };
  /* Twixtor = toujours sur le clip lui-même (jamais sur un calque d'effet) : par le nom, ou parce que le .ffx contient Twixtor */
  var TWX = {};
  function isTwix(p) {
    if (/twix/i.test(p.name)) return true;
    if (TWX[p.path] !== undefined) return TWX[p.path];
    var t = false;
    try { if (cep && window.cep && window.cep.fs) { var r = window.cep.fs.readFile(p.path, window.cep.encoding.Base64); if (!r.err) t = /twixtor/i.test(atob(r.data)); } } catch (e) { }
    return (TWX[p.path] = t);
  }

  /* ---------------- Soft : groupes de presets à toi (Twixtor, Zooms) : un dossier, des cartes, des beats ---------------- */
  function PresetGroup(o) {
    var G = { o: o, folder: load(o.fkey, ''), list: [] };
    G.enabled = function () { return G.list.filter(function (p) { return cfg(p).on; }); };
    G.refresh = function (force) {
      if (!G.folder) { G.list = []; return G.ui(); }
      var list;
      if (cep && window.cep && window.cep.fs) {
        if (window.cep.fs.stat(G.folder).err) { $(o.id + 'folder-line').textContent = '⚠ Folder not found: ' + G.folder; return; }
        list = scanDir(G.folder.replace(/\\/g, '/'), 0, []);
      } else list = o.demo.map(function (n) { return { name: n, path: G.folder + '/' + n + '.ffx' }; });
      list.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
      list.forEach(function (p) { p[o.flag] = true; p.keys = (cep && window.CPFfx) ? CPFfx.infoFile(p.path) : { n: 3, peak: 2 }; });
      var sig = list.map(function (p) { return p.path; }).join('|'), old = G.list.map(function (p) { return p.path; }).join('|');
      if (sig === old && !force) return;
      G.list = list; G.ui();
    };
    G.ui = function () {
      var has = !!G.folder, short = has ? G.folder.replace(/\\/g, '/').split('/').filter(Boolean).pop() : '';
      $(o.id + 'folder').textContent = has ? 'Change folder' : '📁 Choose my ' + o.word + ' presets folder';
      $(o.id + 'folder').className = has ? 'chip ghost' : 'chip first';
      $(o.id + 'folder-line').innerHTML = has ? '📁 <b>' + esc(short) + '</b> · ' + G.list.length + ' ' + o.word + ' preset' + (G.list.length > 1 ? 's' : '') + ' · <span class="live">● updates by itself</span>'
        : 'Choose the folder where you keep your ' + o.word + ' .ffx files. <b>Just once</b>: they show up here by themselves.';
      var box = $(o.id + 'cards'); box.innerHTML = '';
      if (!G.list.length) box.innerHTML = '<div class="empty">Add your ' + o.word + ' presets folder to see them here ✦</div>';
      G.list.forEach(function (p, i) {
        var c = cfg(p), hu = HUES[(i + o.hue) % HUES.length], d = document.createElement('div'), pv = prevOf(p, c);
        d.className = 'card' + (c.on ? ' on' : '') + (c.mode === 'clip' ? ' clip' : '');
        d.innerHTML = '<div class="thumb' + (hasPrev(pv) ? ' has' : '') + '" style="background:linear-gradient(135deg,' + hu[0] + ',' + hu[1] + ')">' +
          (hasPrev(pv) ? '<img class="pvimg" data-dir="' + esc(pv.dir) + '" data-n="' + pv.n + '" src="' + prevSrc(pv, Math.floor(pv.n / 2)) + '">' : '<span class="tname">' + esc(p.name) + '</span>') +
          '<span class="badge">' + (c.on ? '✓ On' : 'Off') + '</span>' + pvBtn(p, c) + '</div>' +
          '<div class="cbody"><div class="cname">' + o.icon + ' ' + esc(p.name) + '</div>' +
          (o.clipOnly ? '<div class="stx">On the clip itself · 1st key on the beat, middle in the middle, last on the next beat</div>'
            : '<div class="copt"><div class="mini"><button data-m="adjust" class="' + (c.mode === 'adjust' ? 'on' : '') + '" title="One adjustment layer per beat">Layer</button><button data-m="clip" class="p ' + (c.mode === 'clip' ? 'on' : '') + '" title="Right on the clip (keys merged)">Clip</button></div></div><div class="stx">↔ 1st key on the beat, the middle one in the center, the last on the next beat</div>') + '</div>';
        d.querySelector('.thumb').onclick = function () { c.on = !c.on; store(PK('pcfg'), S.pcfg); G.ui(); };
        d.querySelectorAll('.mini button').forEach(function (b) { b.onclick = function () { c.mode = b.getAttribute('data-m'); store(PK('pcfg'), S.pcfg); G.ui(); }; });
        box.appendChild(d);
      });
      G.grids();
    };
    G.grids = function () {
      var box = $(o.id + 'pgrids'), E = G.enabled(), tot = 0;
      if (!S.clips.length || !S.beats.length || !E.length) {
        box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Step 1 first: your comp.' : !S.beats.length ? 'Step 2 first: the beats.' : 'Turn on at least one ' + o.word + ' preset.') + '</div>';
      } else {
        var h = '';
        S.clips.forEach(function (c, ci) {
          var B = clipBeats(c);
          h += '<div class="gclip"><h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
          if (!B.length) { h += '<p class="hint" style="margin:0 0 6px">No beats in this clip.</p></div>'; return; }
          E.forEach(function (p) {
            var k = key(ci, p), on = S.place[k] || []; tot += on.length;
            h += '<div class="grow"><button class="gname" data-k="' + encodeURIComponent(k) + '" data-n="' + B.length + '">' + o.icon + ' ' + esc(p.name) + '</button><div class="cells">';
            B.forEach(function (_, bi) { h += '<button class="cell' + (on.indexOf(bi) >= 0 ? ' on ' + o.cell : '') + '" data-k="' + encodeURIComponent(k) + '" data-b="' + bi + '">' + (bi + 1) + '</button>'; });
            h += '</div></div>';
          });
          h += '</div>';
        });
        box.innerHTML = h;
        box.querySelectorAll('.gname').forEach(function (el) { el.onclick = function () { var k = decodeURIComponent(el.getAttribute('data-k')), n = +el.getAttribute('data-n'), a = S.place[k] || []; S.place[k] = a.length >= n ? [] : Array.apply(null, Array(n)).map(function (_, i) { return i; }); G.grids(); }; });
        box.querySelectorAll('.cell').forEach(function (el) { el.onclick = function () { var k = decodeURIComponent(el.getAttribute('data-k')), b = +el.getAttribute('data-b'), a = S.place[k] || (S.place[k] = []), i = a.indexOf(b); if (i >= 0) a.splice(i, 1); else a.push(b); G.grids(); }; });
      }
      if (S.prof === 'soft') $(o.sum).textContent = G.list.length ? E.length + ' ' + o.word + ' preset' + (E.length > 1 ? 's' : '') + ' on · ' + tot + ' placed' : 'Your ' + o.word + ' presets, beat by beat';
    };
    $(o.id + 'folder').onclick = function () {
      jsx('cp_pickFolder').then(function (r) { if (!r.ok) return; G.folder = r.folder; store(o.fkey, G.folder); G.list = []; G.refresh(true); toast('✓ ' + o.word + ' folder saved'); });
    };
    $(o.id + 'allon').onclick = function () { G.list.forEach(function (p) { cfg(p).on = true; }); store(PK('pcfg'), S.pcfg); G.ui(); };
    $(o.id + 'alloff').onclick = function () { G.list.forEach(function (p) { cfg(p).on = false; }); store(PK('pcfg'), S.pcfg); G.ui(); };
    $(o.id + 'wipe').onclick = function () { S.clips.forEach(function (c, ci) { G.list.forEach(function (p) { delete S.place[key(ci, p)]; }); }); G.grids(); };
    return G;
  }
  var GZ = PresetGroup({ id: 'z', fkey: 'soft.zfolder', word: 'zoom', icon: '🔍', flag: 'zp', cell: 'z', hue: 3, sum: 's3-sum', demo: ['zoom in soft', 'zoom out soft', 'zoom punch'] });
  var GT = PresetGroup({ id: 't', fkey: 'soft.twfolder', word: 'Twixtor', icon: '🌀', flag: 'tp', cell: 'p', hue: 1, sum: 'stw-sum', clipOnly: true, demo: ['soft twixtor', 'reverse twixtor'] });
  var GROUPS = [GT, GZ];
  function softAll() { return GT.list.concat(GZ.list); }
  function softEnabled() { return GT.enabled().concat(GZ.enabled()); }
  function softUI() { GROUPS.forEach(function (G) { G.ui(); }); }
  function softGrids() { GROUPS.forEach(function (G) { G.grids(); }); }
  setInterval(function () { if (S.prof === 'soft') GROUPS.forEach(function (G) { G.refresh(); }); }, 4000);
  /* ---- profils : l'onglet Soft est une copie de Velo avec ses propres réglages ---- */
  function PK(k) { return S.prof === 'soft' ? 'soft.' + k : k; }
  var PLACES = { velo: null, soft: null }, ZDEF = { on: true, size: 125, curve: 'normale', center: 'auto', pull: 30, fx: 'oui' };
  function setProfile(p) {
    if (p === S.prof) return;
    PLACES[S.prof] = S.place;
    S.prof = p;
    S.folder = load(PK('folder'), ''); S.pcfg = load(PK('pcfg'), {}); S.z = load(PK('zoom'), JSON.parse(JSON.stringify(ZDEF)));
    S.presets = [];
    if (PLACES[p]) S.place = PLACES[p]; else { S.place = {}; }
    folderUI(); refreshPresets(true); renderZoom(); renderSolids(); renderCards(); renderGrids();
    if (p === 'soft') { GROUPS.forEach(function (G) { G.list = []; G.refresh(true); }); } else renderZoom();
    renumber(); renderTrans();
    if (!PLACES[p] && S.beats.length) { makeSug(); keepSug(true); renderGrids(); renderZoom(); renderSolids(); }
  }
  function cfg(p) {
    if (p.zoom) return { on: S.z.on, mode: 'zoom', stretch: false };
    var tw = isTwix(p), c = S.pcfg[p.path] || (S.pcfg[p.path] = { on: true, mode: tw ? 'clip' : 'adjust', offset: 0 });
    /* Twixtor : toujours sur le clip ET toujours étiré d'un beat au suivant (1ère clé sur le beat, milieu au milieu, dernière sur le beat suivant) */
    if (tw) { c.mode = 'clip'; c.twix = true; c.stretch = true; }
    if (p.zp) { c.stretch = true; }
    if (p.tp) { c.mode = 'clip'; c.twix = true; c.stretch = true; }
    if (c.stretch === undefined) c.stretch = tw;
    return c;
  }
  function enabled() { return S.presets.filter(function (p) { return cfg(p).on; }); }
  function initials(n) { return n.replace(/[^a-z0-9 ]/gi, ' ').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }

  /* ---------------- aperçus animés (comme Kaz) ---------------- */
  function hashStr(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function prevClip() { var best = null; S.clips.forEach(function (c) { if (!best || c.outPoint - c.inPoint > best.outPoint - best.inPoint) best = c; }); return best; }
  function prevKey(p, c) { var cl = prevClip(); return cl ? hashStr(p.path + '|' + cl.name + '|' + (c.mode === 'clip' ? 'c' : 'a') + (c.stretch ? 's' : '')) : null; }
  function prevOf(p, c) { var k = prevKey(p, c), e = k && S.prev[k]; if (e && e.err && Date.now() - (e.at || 0) > 864e5) { delete S.prev[k]; e = null; } return e ? { dir: e.dir, n: e.n, v: e.v } : null; }
  function hasPrev(pv) { return pv && pv.n > 0; }
  function prevSrc(pv, i) { return 'file:///' + (pv.dir + '/f' + i + '.png').replace(/\\/g, '/').replace(/^\/+/, '') + '?v=' + (pv.v || 0); }
  var PF = 0;
  setInterval(function () {
    PF++;
    document.querySelectorAll('.card.on .pvimg, .fcard .pvimg').forEach(function (im) {
      var n = +im.getAttribute('data-n'); if (!n) return;
      im.src = 'file:///' + (im.getAttribute('data-dir') + '/f' + (PF % n) + '.png').replace(/\\/g, '/').replace(/^\/+/, '') + (im.src.indexOf('?') > 0 ? im.src.slice(im.src.indexOf('?')) : '');
    });
  }, 1000 / 15);
  /* automatique : dès qu'il y a une compo et des presets, les aperçus qui manquent se fabriquent tout seuls */
  var FINC = { mode: 'adjust', stretch: false };
  var TRC = { mode: 'clip', stretch: true };
  function pcfgOf(p) { return p.tr ? TRC : p.fin ? FINC : cfg(p); }
  var PV_BUSY = false, PV_AGAIN = false, PV_REQ = {};
  /* bouton 🎞 sur une carte : fabrique (ou refait) son aperçu, seulement quand on appuie */
  function pvBtn(p, c) { var pv = prevOf(p, c); return '<button class="pvbtn" data-pp="' + esc(p.path) + '" title="' + (hasPrev(pv) ? 'Redo the preview' : 'Make the preview') + '">' + (hasPrev(pv) ? '⟳' : '🎞') + '</button>'; }
  function pvAsk(path) {
    var p = S.presets.concat(finAll(), softAll()).filter(function (q) { return q.path === path; })[0]; if (!p) return;
    if (!S.clips.length) return toast('Step 1 first: a comp with a clip (the preview uses your clip).', true);
    var k = prevKey(p, pcfgOf(p)); delete S.prev[k]; store('prev2', S.prev); PV_REQ[k] = 1; renderCards(); renderFinish(); renderTrans(); autoPreviews();
    toast('🎞 Making the preview of “' + p.name + '”…');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.pvbtn'); if (!b) return; e.stopPropagation(); e.preventDefault(); pvAsk(b.getAttribute('data-pp')); }, true);
  function autoPreviews() {
    var allP = S.presets.concat(finAll(), softAll());
    if (!cep || !S.clips.length || !allP.length) return;
    if (PV_BUSY) { PV_AGAIN = true; return; }
    var todo = allP.filter(function (p) { var k = prevKey(p, pcfgOf(p)); return !p.zoom && k && PV_REQ[k] && !prevOf(p, pcfgOf(p)); });
    if (!todo.length) return;
    PV_BUSY = true;
    var cl = prevClip(), base = CPUpdate.sysPath('userData') + '/Carlly-Pris/previews', i = 0;
    function one() {
      if (i >= todo.length) return Promise.resolve();
      /* on laisse la main si tu lances l'application des effets */
      if ($('btn-main').disabled) return new Promise(function (r) { setTimeout(r, 1500); }).then(one);
      var p = todo[i++], c = pcfgOf(p), key = prevKey(p, c), dir = (base + '/' + key).replace(/\\/g, '/');
      $('pv-line').textContent = '🎞 Preview of “' + p.name + '” (' + i + '/' + todo.length + ')…';
      var t0 = Date.now();
      return jsx('cp_prevMake', { clip: { index: cl.index, name: cl.name }, path: p.path, mode: c.mode, stretch: !!c.stretch, dur: 1.2, fps: 10 }).then(function (r) {
        if (!r.ok) { S.prev[key] = { dir: dir, n: 0, v: 0, err: r.err, at: Date.now() }; store('prev2', S.prev); renderCards(); renderFinish(); renderTrans(); if (S.prof === 'soft') softUI(); return; }
        var n = r.frames;
        return jsx('cp_prevFrames', { dir: dir, n: n }).then(function (r1) {
          if (!r1.ok) throw new Error(r1.err);
          /* on attend toutes les images, 12 s max : sinon on garde le nom du preset */
          return waitFor(function () { for (var q = 0; q < n; q++) if (window.cep.fs.stat(dir + '/f' + q + '.png').err) return false; return true; }, 12000, 80);
        }).then(function () { return new Promise(function (rr) { setTimeout(rr, 150); }); }).then(function () {
          return jsx('cp_prevEnd');
        }).then(function () { S.prev[key] = { dir: dir, n: n, v: Date.now() }; delete PV_REQ[key]; store('prev2', S.prev); renderCards(); renderFinish(); renderTrans(); if (S.prof === 'soft') softUI(); },
          function (e) { S.prev[key] = { dir: dir, n: 0, v: 0, err: String(e && e.message || e), at: Date.now() }; store('prev2', S.prev); renderCards(); renderFinish(); renderTrans(); if (S.prof === 'soft') softUI(); return jsx('cp_prevEnd'); });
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
    if (!S.presets.length) { var em = document.createElement('div'); em.className = 'empty'; em.textContent = 'Add your .ffx presets folder to see them here ✦'; box.appendChild(em); renderCardsSum(); return; }
    S.presets.forEach(function (p, i) {
      var c = cfg(p), hu = HUES[i % HUES.length], d = document.createElement('div');
      d.className = 'card' + (c.on ? ' on' : '') + (c.mode === 'clip' ? ' clip' : '');
      var pv = prevOf(p, c);
      d.innerHTML = '<div class="thumb' + (hasPrev(pv) ? ' has' : '') + '" style="background:linear-gradient(135deg,' + hu[0] + ',' + hu[1] + ')">' +
        (hasPrev(pv) ? '<img class="pvimg" data-dir="' + esc(pv.dir) + '" data-n="' + pv.n + '" src="' + prevSrc(pv, Math.floor(pv.n / 2)) + '">' : '<span class="tname">' + esc(p.name) + '</span>') +
        '<span class="badge">' + (c.on ? '✓ On' : 'Off') + '</span>' + pvBtn(p, c) + '</div>' +
        '<div class="cbody"><div class="cname">' + esc(p.name) + '</div><div class="copt"><div class="mini"><button data-m="adjust" class="' + (c.mode === 'adjust' ? 'on' : '') + (c.twix ? ' dis' : '') + '" title="' + (c.twix ? 'Twixtor always goes on the clip itself' : 'One adjustment layer per beat') + '">Layer</button><button data-m="clip" class="p ' + (c.mode === 'clip' ? 'on' : '') + '" title="Right on the clip (keys merged)">Clip</button></div>' +
        '<button class="stretch' + (c.stretch ? ' on' : '') + '" title="Stretched between 2 beats: 1st key on the beat, the middle one in the center, the last on the next beat">↔</button>' +
        '</div>' + (c.stretch ? '<div class="stx">↔ 1st key on this beat, last on the next one</div>' : anchorUI(p, c)) + '</div>';
      d.querySelector('.thumb').onclick = function () { c.on = !c.on; store(PK('pcfg'), S.pcfg); renderCards(); renderGrids(); };
      d.querySelectorAll('.mini button').forEach(function (b) { b.onclick = function () { if (c.twix && b.getAttribute('data-m') === 'adjust') return toast('Twixtor always goes on the clip itself, not on an adjustment layer.'); c.mode = b.getAttribute('data-m'); store(PK('pcfg'), S.pcfg); renderCards(); renderGrids(); autoPreviews(); }; });
      d.querySelector('.stretch').onclick = function () { if (c.twix) return toast('Twixtor always goes from one beat to the next: 1st key on the beat, middle in the middle, last on the next beat.'); c.stretch = !c.stretch; store(PK('pcfg'), S.pcfg); renderCards(); autoPreviews(); };

      box.appendChild(d);
    });
    $('s4-sum').textContent = enabled().length + ' effect' + (enabled().length > 1 ? 's' : '') + ' on · ' + countPlaced() + ' placed';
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
      if (window.cep.fs.stat(S.folder).err) { $('folder-line').textContent = '⚠ Folder not found: ' + S.folder; return; }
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
    S.presets = list; makeSug(); renderCards(); renderGrids(); folderUI();
    if (!silent && !first && added.length) toast('✦ ' + (added.length > 1 ? added.length + ' nouveaux presets : ' : 'Nouveau preset : ') + added.join(', '));
    setTimeout(autoPreviews, 400);
  }
  function folderUI() {
    var has = !!S.folder, short = has ? S.folder.replace(/\\/g, '/').split('/').filter(Boolean).pop() : '';
    $('btn-folder').textContent = has ? 'Change folder' : '📁 Choose my presets folder';
    $('btn-folder').className = has ? 'chip ghost' : 'chip first';
    $('folder-line').innerHTML = has ? '📁 <b>' + esc(short) + '</b> · ' + S.presets.length + ' preset' + (S.presets.length > 1 ? 's' : '') + ' · <span class="live">● updates by itself</span>'
      : 'Choose the folder where you keep your .ffx files. <b>Just once</b>: then add presets to that folder and they show up here by themselves.';
  }
  function renderZoom() {
    var zc = $('zcard'); zc.innerHTML = ''; zc.appendChild(zoomCard());
    var box = $('zgrids');
    if (!S.z.on) { box.innerHTML = '<div class="empty" style="margin-top:8px">Zoom is off (tap the thumbnail to turn it on).</div>'; $('s3-sum').textContent = 'Off'; return; }
    if (!S.clips.length || !S.beats.length) { box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Step 1 first: your comp.' : 'Step 2 first: the beats.') + '</div>'; return; }
    var h = '', tot = 0;
    S.clips.forEach(function (c, ci) {
      var B = clipBeats(c), k = key(ci, ZOOM), on = (S.place[k] || []).slice().sort(function (a, b) { return a - b; });
      h += '<div class="gclip"><h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
      if (!B.length) { h += '<p class="hint" style="margin:0 0 6px">No beats in this clip.</p></div>'; return; }
      h += '<div class="cells">';
      B.forEach(function (_, bi) {
        var pos = on.indexOf(bi), cls = pos < 0 ? '' : (pos % 2 === 0 ? ' on z' : ' on zo');
        h += '<button class="cell' + cls + '" data-c="' + ci + '" data-b="' + bi + '" title="' + (pos < 0 ? 'No zoom' : pos % 2 === 0 ? 'Zoom in' : 'Zoom out') + '">' + (pos < 0 ? bi + 1 : (pos % 2 === 0 ? '↗' : '↘')) + '</button>';
      });
      h += '</div></div>'; tot += on.length;
    });
    box.innerHTML = h;
    $('s3-sum').textContent = tot + ' zoom' + (tot > 1 ? 's' : '') + ' · ' + S.z.size + ' % · ' + (S.z.center === 'auto' ? 'on the person' : 'in the middle');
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
    if (!S.clips.length) h = '<div class="empty">Step 1 first: your comp.</div>';
    else {
      h += '<div class="kq"><button data-q="alt">⇆ Alternate</button><button data-q="lr">→ All L → R</button><button data-q="rl">← All R → L</button></div>';
      var FO = [[1, 'Your preset'], [2, '×2'], [3, '×3'], [5, '×5'], [8, '×8']], fo = S.sl.force || 3;
      h += '<div class="srow" style="margin:0 0 9px"><div class="srow-h"><b>💨 Slide strength</b><span>How far the clip goes to the side</span></div><div class="seg">' +
        FO.map(function (o) { return '<button data-fo="' + o[0] + '" class="' + (fo === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
      h += '<div class="kt"><div class="kh"><span></span><span>Comes in from</span><span>Leaves to</span></div>';
      S.clips.forEach(function (c, ci) {
        var s = clipSet(ci), dir = s.in === 'g' && s.out === 'd' ? 'g→d' : s.in === 'd' && s.out === 'g' ? 'd→g' : s.in === 'g' ? 'g↩g' : 'd↩d';
        h += '<div class="kr"><span class="kn"><b>Clip ' + (ci + 1) + '</b><i>' + mmss(c.inPoint) + '</i><em title="' + esc(c.name) + '">' + dirPic(s) + '</em></span>' +
          segBtns('in', ci, s.in, [['g', 'Left'], ['d', 'Right']]) + segBtns('out', ci, s.out, [['g', 'Left'], ['d', 'Right']]) + '</div>';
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
    h = '<div class="wgo"><div class="wgh">🍀 <b>What goes on</b> <span>Untick what you don\'t want</span></div><div class="tgs">' +
      TG.map(function (t) { return '<button class="tg' + (ON[t[0]] ? ' on' : '') + '" data-t="' + t[0] + '"><span class="ti">' + t[1] + '</span><span class="tn">' + t[2] + '</span><i class="sw2"></i></button>'; }).join('') + '</div></div>';
    /* --- comme « Pick how it looks » : une ligne par effet, ton preset ou tes variantes --- */
    var LOOK = [['twix', '🏃', 'Velocity', 'Twixtor, fitted to the whole clip'], ['zoom', '🔍', 'Zooms', 'The zoom during the clip'], ['shake', '〰', 'Shake', 'During the in and the out'],
      ['flash', '⚡', 'Flash', 'During the in and the out'], ['blur', '⬜', 'Blur', 'During the in and the out'], ['fade', '◐', 'Fade', 'During the in and the out'], ['pan', '↔', 'Panning', 'Over the whole clip']];
    var rows = LOOK.filter(function (r) { return ON[r[0]]; });
    if (rows.length) {
      h += '<div class="looks"><div class="wgh">✨ <b>Pick how it looks</b> <span>Each part has its own choices</span></div>';
      rows.forEach(function (r) {
        var k = r[0], cur = S.sl.pick[k] || '', alts = S.sl.alt[k] || [], opts;
        if (k === 'zoom') opts = ZO.map(function (o) { return [o[0], o[1]]; });
        else opts = [['', 'Normal']];
        alts.forEach(function (a, ai) { opts.push(['alt:' + ai, '★ ' + a.name]); });
        var sel = k === 'zoom' ? (cur || S.sl.zoom) : cur;
        h += '<div class="lk"><div class="lkh"><span>' + r[1] + '</span><b>' + r[2] + '</b><i>' + r[3] + '</i></div><div class="lko">' +
          opts.map(function (o) { return '<button class="lkb' + (sel === o[0] ? ' on' : '') + '" data-lk="' + k + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '<span class="ck"></span>' + (o[0].indexOf('alt:') === 0 ? '<i class="lkx" data-x="' + k + '" data-i="' + o[0].slice(4) + '" title="Retirer">×</i>' : '') + '</button>'; }).join('') +
          '</div><button class="lkadd" data-add="' + k + '">+ Add my preset (.ffx)…</button></div>';
      });
      h += '<div class="lkf"><button id="lk-reset">↺ Reset all to Normal</button><span>★ = yours, kept for next time</span></div></div>';
    }
    box.innerHTML = h;
    var cnt = TG.filter(function (t) { return ON[t[0]]; }).length;
    $('s4s-sum').textContent = cnt + ' on · on all clips';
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
          S.sl.pick[k] = 'alt:' + (a.length - 1); store('slides2', S.sl); renderSlides(); toast('★ ' + r.name + ' added');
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
    { path: '__sol_rl__', kind: 'rl', name: 'Right → Left', desc: 'Right half one frame before the beat, then left half', pic: '<i class="sp r"></i><b>→</b><i class="sp l"></i>' },
    { path: '__sol_lr__', kind: 'lr', name: 'Left → Right', desc: 'Left half one frame before the beat, then right half', pic: '<i class="sp l"></i><b>→</b><i class="sp r"></i>' },
    { path: '__sol_one__', kind: 'one', name: 'White flash', desc: 'Full screen, 1 frame right after the beat', pic: '<i class="sp f"></i>' }
  ];
  function renderSolids() {
    var sc = $('scards');
    sc.innerHTML = SOLIDS.map(function (p) {
      return '<div class="scard"><div class="spic">' + p.pic + '</div><div><b>' + p.name + '</b><small>' + p.desc + '</small></div></div>';
    }).join('');
    var box = $('sgrids');
    if (!S.clips.length || !S.beats.length) { box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Step 1 first: your comp.' : 'Step 2 first: the beats.') + '</div>'; return; }
    var h = '', tot = 0;
    S.clips.forEach(function (c, ci) {
      var B = clipBeats(c);
      h += '<div class="gclip"><h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
      if (!B.length) { h += '<p class="hint" style="margin:0 0 6px">No beats in this clip.</p></div>'; return; }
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
    $('s5-sum').textContent = tot ? tot + ' solid' + (tot > 1 ? 's' : '') + ' placed' + (tot > 1 ? 's' : '') : 'White solids, right on your beats';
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
      '<div class="cbody"><div class="cname">Zoom velocity <span class="ztag">like the tutorial</span></div>' +
      '<div class="zrow"><span class="al">Zoom</span><label class="off-in"><input type="number" min="105" max="250" value="' + z.size + '">%</label>' + seg('curve', [['douce', 'Soft'], ['normale', 'Normal'], ['seche', 'Sharp']]) + '</div>' +
      '<div class="zrow"><span class="al">Centered</span>' + seg('center', [['auto', '✦ On the person'], ['mid', 'Middle']]) + '</div>' +
      (z.center === 'auto' ? '<div class="zrow"><span class="al">Toward center</span>' + seg('pull', [[0, 'None'], [30, 'A bit'], [60, 'Medium'], [100, 'Full']]) + '</div>' +
        '' : '') +
      '<div class="stx zx">Zoom in · out · in… with the speed peak right on the beat</div></div>';
    d.querySelector('.thumb').onclick = function () { z.on = !z.on; store(PK('zoom'), z); renderZoom(); };
    d.querySelector('input').onchange = function (e) { z.size = Math.max(105, Math.min(250, +e.target.value || 125)); store(PK('zoom'), z); renderZoom(); };
    d.querySelectorAll('.mini button').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-k'), v = b.getAttribute('data-v'); z[k] = k === 'pull' ? +v : v; store(PK('zoom'), z); renderZoom(); }; });
    return d;
  }
  function anchorUI(p, c) {
    var k = p.keys || { n: 0, peak: 0 }, h = '<div class="anc"><span class="al">🎯 Strongest key on the beat (+ or −)</span>';
    if (k.n > 1 && k.peak) {
      h += '<span class="kds">';
      for (var i = 1; i <= Math.min(k.n, 14); i++) h += '<span class="kd' + (i === k.peak ? ' on' : '') + '">◆</span>';
      h += '</span><span class="al">key ' + k.peak + '/' + k.n + '</span>';
    }
    return h + '</div>';
  }
  function loadFolder(r) {
    if (!r.ok) { if (!r.cancel) toast(r.err || 'Dossier illisible', true); return; }
    S.folder = r.folder; store(PK('folder'), S.folder); S.presets = [];
    refreshPresets(true); folderUI();
    toast('✓ Folder saved for you: ' + S.presets.length + ' presets');
  }
  $('btn-folder').onclick = function () { jsx('cp_pickFolder').then(loadFolder); };
  $('btn-allon').onclick = function () { S.presets.forEach(function (p) { cfg(p).on = true; }); store(PK('pcfg'), S.pcfg); renderCards(); renderGrids(); };
  $('btn-alloff').onclick = function () { S.presets.forEach(function (p) { cfg(p).on = false; }); store(PK('pcfg'), S.pcfg); renderCards(); renderGrids(); };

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
    if (!silent) { renderGrids(); toast('⭐ Suggestions kept'); }
  }
  function countPlaced() {
    var n = 0; S.clips.forEach(function (c, ci) { enabled().forEach(function (p) { n += (S.place[key(ci, p)] || []).length; }); }); return n;
  }
  $('btn-keep').onclick = function () { keepSug(false, true); };
  $('btn-pick').onclick = function () { S.seed++; makeSug(); keepSug(true, true); renderGrids(); toast('🎲 Carlly picked'); };
  $('btn-wipe').onclick = function () { Object.keys(S.place).forEach(function (k) { if (k.indexOf('|__zoom__') < 0 && k.indexOf('|__sol_') < 0) delete S.place[k]; }); renderGrids(); };
  function renderGrids() {
    var box = $('grids'), E = enabled();
    if (!S.clips.length || !S.beats.length || !E.length) {
      box.innerHTML = '<div class="empty" style="margin-top:8px">' + (!S.clips.length ? 'Step 1 first: your comp.' : !S.beats.length ? 'Step 2 first: the beats.' : 'Turn on at least one effect.') + '</div>';
      renderCardsSum(); return;
    }
    box.innerHTML = '';
    S.clips.forEach(function (c, ci) {
      var B = clipBeats(c), g = document.createElement('div'); g.className = 'gclip';
      var h = '<h4>Clip ' + (ci + 1) + ' <span>' + esc(c.name) + ' · ' + B.length + ' beat' + (B.length > 1 ? 's' : '') + '</span></h4>';
      if (!B.length) { g.innerHTML = h + '<p class="hint" style="margin:0 0 6px">No beats in this clip.</p>'; box.appendChild(g); return; }
      E.forEach(function (p) {
        var k = key(ci, p), on = S.place[k] || [], sg = S.sug[k] || [], clip = cfg(p).mode === 'clip' ? ' p' : p.zoom ? ' z' : '';
        h += '<div class="grow"><button class="gname" data-k="' + encodeURIComponent(k) + '" data-n="' + B.length + '" title="Clique : ' + esc(p.name) + ' on every beat of this clip (click again to remove)">' + (p.zoom ? '🔍 ' : '') + esc(p.name) + '</button><div class="cells">';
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
  function renderCardsSum() { $('s4-sum').textContent = S.presets.length ? enabled().length + ' effects on · ' + countPlaced() + ' placed' : 'Your .ffx presets, beat by beat'; }

  /* ---------------- 5 · finitions ---------------- */
  /* finitions : un dossier par catégorie, tous les presets en cartes avec aperçu, 1 clic = posé sur « ✦ Finitions » */
  var FINK = [['coloring', '🎨', 'Coloring', 'Your color presets folder'], ['panning', '↔', 'Panning', 'Your panning presets folder'], ['loop', '🔁', 'Loop', 'Your loop presets folder'], ['overlay', '✨', 'Overlays', 'Your overlay videos folder', true], ['wm', '', 'WM', 'Your fonts folder (.ttf, .otf)', 'font']];
  S.finDir = load('finDir', { coloring: '', panning: '', overlay: '' }); if (S.finDir.overlay === undefined) S.finDir.overlay = ''; S.finList = { coloring: [], panning: [], loop: [], overlay: [], wm: [] }; if (S.finDir.wm === undefined) S.finDir.wm = ''; if (S.finDir.loop === undefined) S.finDir.loop = '';
  var VIDX = /\.(mp4|mov|m4v|webm|avi|mkv)$/i;
  function scanVid(dir, depth, out) {
    var r = window.cep.fs.readdir(dir); if (r.err) return out;
    r.data.forEach(function (n) {
      if (n.charAt(0) === '.') return;
      var p = dir + '/' + n;
      if (VIDX.test(n)) out.push({ name: n.replace(VIDX, ''), path: p, vid: true });
      else if (depth < 2) { var st = window.cep.fs.stat(p); if (!st.err && st.data.isDirectory()) scanVid(p, depth + 1, out); }
    });
    return out;
  }
  var FONTX = /\.(ttf|otf)$/i;
  function scanFont(dir, depth, out) {
    var r = window.cep.fs.readdir(dir); if (r.err) return out;
    r.data.forEach(function (n) {
      if (n.charAt(0) === '.') return;
      var p = dir + '/' + n;
      if (FONTX.test(n)) out.push({ name: n.replace(FONTX, '').replace(/[_-]+/g, ' '), path: p, font: true });
      else if (depth < 2) { var st = window.cep.fs.stat(p); if (!st.err && st.data.isDirectory()) scanFont(p, depth + 1, out); }
    });
    return out;
  }
  /* chaque police est chargée dans le panneau pour l'aperçu */
  var FONTS_LOADED = {};
  function fontFam(p) {
    var id = 'wmf_' + hashStr(p.path);
    if (!FONTS_LOADED[id]) {
      FONTS_LOADED[id] = 1;
      var st = document.createElement('style');
      st.textContent = '@font-face{font-family:"' + id + '";src:url("' + vidSrc(p.path) + '")}';
      document.head.appendChild(st);
    }
    return id;
  }
  /* lit le nom PostScript / famille / style dans le fichier de police (table « name ») */
  function fontInfo(path) {
    try {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64); if (r.err) return null;
      var bin = atob(r.data), u = new Uint8Array(bin.length); for (var q = 0; q < bin.length; q++) u[q] = bin.charCodeAt(q);
      var dv = new DataView(u.buffer), nt = dv.getUint16(4), off = 0;
      for (var t = 0; t < nt; t++) { var o = 12 + t * 16; if (String.fromCharCode(u[o], u[o + 1], u[o + 2], u[o + 3]) === 'name') { off = dv.getUint32(o + 8); break; } }
      if (!off) return null;
      var cnt = dv.getUint16(off + 2), so = off + dv.getUint16(off + 4), best = {};
      for (var k = 0; k < cnt; k++) {
        var rec = off + 6 + k * 12, pid = dv.getUint16(rec), nid = dv.getUint16(rec + 6), len = dv.getUint16(rec + 8), sof = so + dv.getUint16(rec + 10), str = '';
        if ([1, 2, 4, 6, 16, 17].indexOf(nid) < 0) continue;
        if (pid === 3 || pid === 0) { for (var z = 0; z < len; z += 2) str += String.fromCharCode(dv.getUint16(sof + z)); }
        else if (pid === 1) { for (var y = 0; y < len; y++) str += String.fromCharCode(u[sof + y]); }
        else continue;
        if (!best[nid] || pid === 3) best[nid] = str;
      }
      return { ps: best[6] || '', family: best[16] || best[1] || '', style: best[17] || best[2] || 'Regular', full: best[4] || '' };
    } catch (e) { return null; }
  }
  function vidSrc(p) { return 'file:///' + p.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:'); }
  function finScan(k) {
    var d = S.finDir[k], list = [];
    var vk = k === 'overlay';
    if (d && cep && window.cep && window.cep.fs && !window.cep.fs.stat(d).err) list = vk ? scanVid(d.replace(/\\/g, '/'), 0, []) : k === 'wm' ? scanFont(d.replace(/\\/g, '/'), 0, []) : scanDir(d.replace(/\\/g, '/'), 0, []);
    else if (d && !cep && k === 'wm') list = ['Super Malibu', 'impact', 'soopafre', 'Metropia Bold', 'Andrey Sharonov Amoresa Regular', 'MADE TOMMY Bold PERSONAL USE', 'itc souvenir bold'].map(function (n) { return { name: n, path: d + '/' + n + '.ttf', font: true }; });
    else if (d && !cep) list = (vk ? ['Light leak', 'Dust', 'Sparkles'] : ['Soft pink', 'Mint film', 'Warm glow', 'Cold blue']).map(function (n) { return { name: n, path: d + '/' + n + (vk ? '.mp4' : '.ffx'), vid: vk }; });
    list.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
    list.forEach(function (p) { p.fin = k; });
    var sig = list.map(function (p) { return p.path; }).join('|'), old = S.finList[k].map(function (p) { return p.path; }).join('|');
    S.finList[k] = list; return sig !== old;
  }
  /* ---- Transition : les presets de Pris, livrés avec l'extension (in = au début du clip, out = finit à la fin du clip) ---- */
  var TRP = ['pris left in rotate', 'pris left out rotate', 'pris right in rotate', 'pris right out rotate', 'pris slide left in', 'pris slide left out', 'pris slide right in', 'pris slide right out', 'pris slide up in', 'pris slide up out', 'pris slide down in', 'pris slide down out'];
  var TRON = load('tron', {});
  var TRPL = load('trpl.' + S.prof, {});
  function trKey(c) { return c.name + '@' + (+c.inPoint).toFixed(3); }
  /* dossier de transitions : celui que tu choisis (un par onglet Velo / Soft), sinon les presets livrés */
  function trDir() { return load('trdir.' + S.prof, ''); }
  function trPath(n) { return (cep ? CPUpdate.extDir() : '.') + '/presets/transitions/' + n + '.ffx'; }
  var TRCACHE = { key: '', list: [] };
  function TRL() {
    var d = trDir();
    if (d) {
      var list = [];
      if (cep && window.cep && window.cep.fs && !window.cep.fs.stat(d).err) list = scanDir(d.replace(/\\/g, '/'), 0, []);
      else if (!cep) list = ['my zoom in', 'my zoom out', 'my spin in'].map(function (n) { return { name: n, path: d + '/' + n + '.ffx' }; });
      list.sort(function (x, y) { return x.name.toLowerCase() < y.name.toLowerCase() ? -1 : 1; });
      return list.map(function (p) { return { name: p.name, path: p.path, tr: true }; });
    }
    return TRP.map(function (n) { return { name: n, path: trPath(n), tr: true }; });
  }
  function trSig() { var L = TRL(); return S.prof + '|' + trDir() + '|' + L.map(function (p) { return p.path; }).join('|'); }
  function renderTrans() {
    TRPL = load('trpl.' + S.prof, {});
    var d = trDir(), L = TRL();
    TRCACHE.key = S.prof + '|' + d + '|' + L.map(function (p) { return p.path; }).join('|');
    var h = '<div class="fsh"><div class="ft"><b>' + (d ? 'My transitions' : 'Pris transitions') + '</b><span>' + (d ? esc(d.replace(/\\/g, '/').split('/').pop()) + ' · ' : '') + L.length + ' preset(s)</span></div>' +
      '<div class="trfd">' + (d ? '<button class="chip ghost" id="tr-def" title="Back to the built-in Pris transitions">↺ Built-in</button>' : '') +
      '<button class="chip' + (d ? ' ghost' : '') + '" id="tr-fd">📁 ' + (d ? 'Change folder' : 'Choose a folder') + '</button></div></div>';
    if (!L.length) h += '<div class="empty">No .ffx files in this folder.</div>';
    else {
      h += '<div class="cards fcards">';
      L.forEach(function (p, i) {
        var n = p.name, hu = HUES[i % HUES.length], on = !!TRON[p.path] || (!d && !!TRON[n]), dir = /\bout\b/i.test(n) ? 'out' : 'in', pv = prevOf(p, TRC);
        h += '<div class="card fcard trcard' + (on ? ' on' : '') + '" data-i="' + i + '"><div class="thumb' + (hasPrev(pv) ? ' has' : '') + '" style="background:linear-gradient(135deg,' + hu[0] + ',' + hu[1] + ')">' +
          (hasPrev(pv) ? '<img class="pvimg" data-dir="' + esc(pv.dir) + '" data-n="' + pv.n + '" src="' + prevSrc(pv, Math.floor(pv.n / 2)) + '">' : '<span class="tname">' + (dir === 'in' ? '⇥ In' : 'Out ⇥') + '</span>') +
          (on ? '<span class="badge">✓ Applied</span>' : '') + pvBtn(p, TRC) + '</div><div class="cbody"><div class="cname">' + esc(n) + '</div></div></div>';
      });
      h += '</div>';
    }
    h += '<p class="hint" style="margin:8px 0 0">Tap a transition: it goes on your selected clips (or all of them if none is selected). Its keyframes are stretched over the whole clip (same graph): first key at the start, last key at the end. Tap it again to remove it.</p>';
    /* grille comme pour les effets : chaque transition × chaque clip */
    h += '<div class="trgrid"><div class="trgh">Choose the clips</div>';
    if (!S.clips.length) h += '<div class="empty" style="margin-top:6px">Step 1 first: your comp.</div>';
    else L.forEach(function (p, i) {
      var on = TRPL[p.path] || [];
      h += '<div class="grow"><button class="gname trgn" data-i="' + i + '" title="All clips / none">' + (/\bout\b/i.test(p.name) ? 'Out ⇥ ' : '⇥ In ') + esc(p.name) + '</button><div class="cells">';
      S.clips.forEach(function (c, ci) { var k = trKey(c); h += '<button class="cell trc' + (on.indexOf(k) >= 0 ? ' on c2' : '') + '" data-i="' + i + '" data-c="' + ci + '" title="' + esc(c.name) + '">' + (ci + 1) + '</button>'; });
      h += '</div></div>';
    });
    h += '</div>';
    $('trans').innerHTML = h;
    document.querySelectorAll('#trans .trc').forEach(function (el) {
      el.onclick = function () {
        var p = L[+el.getAttribute('data-i')], c = S.clips[+el.getAttribute('data-c')], k = trKey(c), a = TRPL[p.path] || (TRPL[p.path] = []), on = a.indexOf(k) < 0;
        el.classList.add('busy');
        jsx('cp_trClip', { path: p.path, name: p.name, dir: /\bout\b/i.test(p.name) ? 'out' : 'in', idx: c.index, nm: c.name, inP: c.inPoint, on: on }).then(function (r) {
          el.classList.remove('busy'); if (!r.ok) return toast(r.err, true);
          if (on) a.push(k); else a.splice(a.indexOf(k), 1);
          store('trpl.' + S.prof, TRPL); renderTrans();
        });
      };
    });
    document.querySelectorAll('#trans .trgn').forEach(function (el) {
      el.onclick = function () {
        var p = L[+el.getAttribute('data-i')], a = TRPL[p.path] || [], all = a.length >= S.clips.length, todo = S.clips.slice(), n = 0;
        el.classList.add('busy');
        (function next() {
          if (!todo.length) { el.classList.remove('busy'); TRPL[p.path] = all ? [] : S.clips.map(trKey); store('trpl.' + S.prof, TRPL); renderTrans(); return toast(all ? p.name + ' removed from all clips' : '✦ ' + p.name + ' on ' + n + ' clip(s)'); }
          var c = todo.shift();
          jsx('cp_trClip', { path: p.path, name: p.name, dir: 'in', idx: c.index, nm: c.name, inP: c.inPoint, on: !all }).then(function (r) { if (r.ok) n++; next(); });
        })();
      };
    });
    var nOn = L.filter(function (p) { return TRON[p.path] || (!d && TRON[p.name]); }).length;
    $('str-sum').textContent = nOn ? nOn + ' transition(s) applied' : d ? 'Your transitions folder' : 'Rotations and slides, in and out';
    $('tr-fd').onclick = function (e) { e.stopPropagation(); jsx('cp_pickFolder').then(function (r) { if (!r || !r.ok) return; store('trdir.' + S.prof, r.folder); renderTrans(); toast('📁 Transitions folder changed'); }); };
    if ($('tr-def')) $('tr-def').onclick = function (e) { e.stopPropagation(); store('trdir.' + S.prof, ''); renderTrans(); toast('↺ Back to the Pris transitions'); };
    document.querySelectorAll('#trans .trcard').forEach(function (cd) {
      cd.onclick = function () {
        var p = L[+cd.getAttribute('data-i')], n = p.name, off = !!(TRON[p.path] || (!d && TRON[n])); cd.classList.add('busy');
        jsx('cp_trSet', { path: p.path, name: n, dir: /\bout\b/i.test(n) ? 'out' : 'in', off: off }).then(function (r) {
          cd.classList.remove('busy'); if (!r.ok) return toast(r.err, true);
          if (off) { delete TRON[p.path]; delete TRON[n]; TRPL[p.path] = []; } else { TRON[p.path] = 1; TRPL[p.path] = r.keys || []; } store('tron', TRON); store('trpl.' + S.prof, TRPL); renderTrans();
          toast(off ? n + ' removed' : '✦ ' + n + ' on ' + r.n + ' clip(s)');
        });
      };
    });
  }
  /* un nouveau .ffx ajouté au dossier apparaît tout seul */
  var TRCL = '';
  setInterval(function () { var cs = S.clips.map(trKey).join('|'); if ((trDir() && trSig() !== TRCACHE.key) || cs !== TRCL) { TRCL = cs; renderTrans(); } }, 1500);
  setTimeout(function () { renumber(); renderTrans(); }, 0);
  function finAll() { return S.finList.coloring.concat(S.finList.panning, S.finList.loop, TRL()); }  /* les overlays ont leur propre aperçu : la vidéo */
  setInterval(function () { var ch = false; FINK.forEach(function (f) { if (finScan(f[0])) ch = true; }); if (ch) { renderFinish(); autoPreviews(); } }, 4000);

  /* ---- WM : animations de texte, avec aperçu qui calcule la même chose que l'expression ---- */
  var WMA = window.CP_WMANIM || [];
  function wmFont() { var w = S.fin.wm; if (!w) return 'inherit'; var p = (S.finList.wm || []).filter(function (q) { return q.path === w.path; })[0]; return p ? "'" + fontFam(p) + "',sans-serif" : 'inherit'; }
  function wmAnimHTML() {
    if (!WMA.length) return '';
    var cur = S.fin.wmAnim || '', h = '<div class="wmah"><b>Text animation</b><span>' + (cur ? '✓ ' + esc((WMA.filter(function (a) { return a.id === cur; })[0] || {}).name || '') : 'None') + '</span></div><div class="cards fcards">';
    WMA.forEach(function (a) {
      var txt = 'carlly and pris', sp = '';
      for (var i = 0; i < txt.length; i++) sp += '<span class="wl" data-i="' + (i + 1) + '">' + (txt[i] === ' ' ? '&nbsp;' : esc(txt[i])) + '</span>';
      h += '<div class="card wmacard' + (cur === a.id ? ' on' : '') + '" data-wa="' + a.id + '"><div class="thumb has wmthumb"><span class="wmtxt wma" data-wa="' + a.id + '" style="font-family:' + wmFont() + '">' + sp + '</span>' +
        (cur === a.id ? '<span class="badge">✓ Applied</span>' : '') + '</div><div class="cbody"><div class="cname">' + esc(a.name) + '</div></div></div>';
    });
    return h + '</div>';
  }
  (function loop() {
    var now = performance.now() / 1000, fd = 1 / 30;
    document.querySelectorAll('.wma').forEach(function (el) {
      var a = WMA.filter(function (x) { return x.id === el.getAttribute('data-wa'); })[0]; if (!a) return;
      var per = a.period || 2.4, t = a.free ? now : now % per, ls = el.querySelectorAll('.wl'), tot = ls.length;
      ls.forEach(function (l) {
        var amt = a.amount(t, +l.getAttribute('data-i'), fd, tot, per - 0.3) / 100, v;
        if (a.prop === 'scale') { v = 1 + (a.val[0] / 100 - 1) * amt; l.style.transform = 'scale(' + v.toFixed(3) + ')'; }
        else if (a.prop === 'opacity') l.style.opacity = (1 + (a.val[0] / 100 - 1) * amt).toFixed(3);
        else if (a.prop === 'position') l.style.transform = 'translate(' + (a.val[0] * amt * 0.25).toFixed(1) + 'px,' + (a.val[1] * amt * 0.25).toFixed(1) + 'px)';
        else if (a.prop === 'rotation') l.style.transform = 'rotate(' + (a.val[0] * amt).toFixed(1) + 'deg)';
        else if (a.prop === 'fill') { var k2 = Math.max(0, Math.min(1, amt)); l.style.color = 'rgb(' + Math.round(255 + (a.val[0] * 255 - 255) * k2) + ',' + Math.round(255 + (a.val[1] * 255 - 255) * k2) + ',' + Math.round(255 + (a.val[2] * 255 - 255) * k2) + ')'; }
      });
    });
    requestAnimationFrame(loop);
  })();
  function wmAnimApply() {
    var a = WMA.filter(function (x) { return x.id === S.fin.wmAnim; })[0];
    return jsx('cp_wmAnim', a ? { expr: a.expr, prop: a.prop, val: a.val, name: a.name } : { expr: '' });
  }
  function renderFinish() {
    var F = S.fin, h = '';
    FINK.forEach(function (f) {
      var k = f[0], list = S.finList[k], cur = F[k] && F[k].path;
      h += '<div class="fsec fsec-' + k + '"><div class="fsh"><span class="fi">' + f[1] + '</span><div class="ft"><b>' + f[2] + '</b><span>' + (F[k] ? '✓ ' + esc(F[k].name) : 'None') + '</span></div>' +
        '<button class="chip' + (S.finDir[k] ? ' ghost' : ' first') + '" data-fd="' + k + '">' + (S.finDir[k] ? 'Change folder' : '📁 Choose my folder') + '</button></div>';
      if (!S.finDir[k]) h += '<div class="empty">' + f[3] + (f[4] === 'font' ? ': all your fonts will show up here, with “carlly and pris” written in them.' : f[4] ? ': all your videos will show up here and play as previews.' : ': all your .ffx files will show up here with their preview.') + '</div>';
      else if (!list.length) h += '<div class="empty">' + (f[4] === 'font' ? 'No fonts (.ttf, .otf) in this folder.' : f[4] ? 'No videos in this folder.' : 'No .ffx files in this folder.') + '</div>';
      else {
        h += '<div class="cards fcards">';
        list.forEach(function (p, i) {
          var pv = (p.vid || p.font) ? null : prevOf(p, FINC), on = cur === p.path, hu = HUES[i % HUES.length];
          if (p.font) {
            h += '<div class="card fcard wmcard' + (on ? ' on' : '') + '" data-fk="' + k + '" data-fp="' + esc(p.path) + '"><div class="thumb has wmthumb">' +
              '<span class="wmtxt" style="font-family:\'' + fontFam(p) + '\',sans-serif">carlly and pris</span>' + (on ? '<span class="badge">✓ Chosen</span>' : '') +
              '</div><div class="cbody"><div class="cname">' + esc(p.name) + '</div></div></div>';
            return;
          }
          h += '<div class="card fcard' + (on ? ' on' : '') + '" data-fk="' + k + '" data-fp="' + esc(p.path) + '"><div class="thumb' + (hasPrev(pv) || p.vid ? ' has' : '') + '" style="background:linear-gradient(135deg,' + hu[0] + ',' + hu[1] + ')">' +
            (p.vid ? '<span class="vinit"><span class="tname">' + esc(p.name) + '</span></span><video class="pvvid" src="' + vidSrc(p.path) + '" muted loop autoplay playsinline preload="metadata"></video>' :
              hasPrev(pv) ? '<img class="pvimg" data-dir="' + esc(pv.dir) + '" data-n="' + pv.n + '" src="' + prevSrc(pv, Math.floor(pv.n / 2)) + '">' : '<span class="tname">' + esc(p.name) + '</span>') +
            (on ? '<span class="badge">✓ Applied</span>' : '') + (p.vid ? '' : pvBtn(p, FINC)) + '</div><div class="cbody"><div class="cname">' + esc(p.name) + '</div></div></div>';
        });
        h += '</div>';
      }
      if (k === 'wm') h += wmAnimHTML();
      if (k === 'loop') h += '<div class="lpbtns"><button class="chip" id="lp-pc" title="Everything after the first beat, except the audio, goes into one precomp">▣ Precompose all</button><button class="chip" id="lp-dup" title="Duplicates the precomp and starts the copy on the last beat">⧉ Duplicate to last beat</button></div>';
      h += '</div>';
    });
    h += '<p class="hint" style="margin:8px 0 0">Tap a preset: it is applied right away on <b>a single adjustment layer</b> “✦ Finishing”, from the start to the end of your clips. Tap it again to remove it. An overlay goes on top of everything, for the whole length, with your Deep Glow + Drop Shadow preset.</p>';
    $('finish').innerHTML = h;
    document.querySelectorAll('#finish [data-fd]').forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-fd');
        jsx('cp_pickFolder').then(function (r) { if (!r.ok) return; S.finDir[k] = r.folder; store('finDir', S.finDir); finScan(k); renderFinish(); autoPreviews(); });
      };
    });
    if ($('lp-pc')) $('lp-pc').onclick = function () {
      var b = this; b.classList.add('busy');
      jsx('cp_loopPrecomp', { beats: S.beats }).then(function (r) {
        b.classList.remove('busy'); if (!r.ok) return toast(r.err, true);
        toast('▣ ' + r.n + ' layer(s) precomposed into “base”, from the first beat' + (r.skipped ? ' · ' + r.skipped + ' layer(s) before it left out' : ''));
      });
    };
    if ($('lp-dup')) $('lp-dup').onclick = function () {
      var b = this; b.classList.add('busy');
      jsx('cp_loopDup', { beats: S.beats }).then(function (r) {
        b.classList.remove('busy'); if (!r.ok) return toast(r.err, true);
        toast('⧉ “copy” starts on the last beat (' + (+r.at).toFixed(2) + ' s)');
      });
    };
    document.querySelectorAll('#finish .wmacard').forEach(function (cd) {
      cd.onclick = function () {
        var id = cd.getAttribute('data-wa'); S.fin.wmAnim = S.fin.wmAnim === id ? '' : id; store('fin2', S.fin);
        wmAnimApply().then(function (r) {
          renderFinish();
          if (!r.ok) return toast(r.err, true);
          toast(!S.fin.wmAnim ? 'Animation removed' : r.none ? 'Animation chosen: it will be applied as soon as you add a WM text' : '✦ Animation applied to the text');
        });
      };
    });
    document.querySelectorAll('#finish .fcard').forEach(function (cd) {
      cd.onclick = function () {
        var k = cd.getAttribute('data-fk'), path = cd.getAttribute('data-fp'), p = S.finList[k].filter(function (q) { return q.path === path; })[0];
        var off = S.fin[k] && S.fin[k].path === path;
        if (k === 'wm') {
          var fi = off ? null : (cep ? fontInfo(path) : { ps: 'Demo', family: 'Demo', style: 'Regular' });
          if (!off && (!fi || !fi.ps)) return toast('I can\'t read this font.', true);
          cd.classList.add('busy');
          return jsx('cp_wmSet', off ? { ps: '' } : { ps: fi.ps, family: fi.family, style: fi.style, text: 'carlly and pris', preset: (cep ? CPUpdate.extDir() : '.') + '/presets/wm_text.ffx' }).then(function (r) {
            cd.classList.remove('busy');
            if (!r.ok) return toast(r.err, true);
            S.fin.wm = off ? null : { path: path, name: (fi && fi.full) || (p ? p.name : ''), ps: fi && fi.ps }; store('fin2', S.fin); renderFinish();
            if (!off && S.fin.wmAnim) wmAnimApply();
            if (off) return toast('WM removed');
            toast(r.installed === false ? '⚠ Text added, but install the font on your PC (right-click › Install) then tap the card again.' : '✦ WM added in ' + ((fi && fi.full) || ''), r.installed === false);
          });
        }
        cd.classList.add('busy');
        (k === 'overlay' ? jsx('cp_ovlSet', { path: off ? null : path, preset: (cep ? CPUpdate.extDir() : '.') + '/presets/overlays.ffx' }) : jsx('cp_finSet', { kind: k, path: off ? null : path })).then(function (r) {
          if (!r.ok) { cd.classList.remove('busy'); return toast(r.err, true); }
          S.fin[k] = off ? null : { path: path, name: p ? p.name : '' }; store('fin2', S.fin); renderFinish();
          toast(off ? f2(k) + ' removed' : '✦ ' + (p ? p.name : '') + ' applied');
        });
      };
    });
  }
  function f2(k) { return k === 'coloring' ? 'Coloring' : k === 'overlay' ? 'Overlay' : k === 'wm' ? 'WM' : k === 'loop' ? 'Loop' : 'Panning'; }



  /* ---------------- dock : Effets › Finitions › Export ---------------- */
  function setStage(g) {
    var chg = S.stage !== g; S.stage = g;
    if (chg) { anim($('btn-main'), 'swap'); anim($('steps'), 'stg'); }
    var order = ['fx', 'fin', 'exp'], gi = order.indexOf(g);
    document.querySelectorAll('.sg').forEach(function (s) { var i = order.indexOf(s.getAttribute('data-g')); s.className = 'sg' + (i < gi ? ' ok' : i === gi ? ' on' : ''); });
    var b = $('btn-main'); b.classList.remove('done');
    b.textContent = g === 'fx' ? (S.tab === 'slides' ? '⇆ Make the slides' : '✦ Add the effects') : g === 'fin' ? '✦ Add the finishing' : '⇪ Export';
    $('foot').textContent = g === 'fx' ? 'Ctrl+Z undoes it all at once.' : g === 'fin' ? 'Applies the finishing to the whole video (step 6).' : 'Adds your comp to the render queue.';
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
    return new Promise(function (res, rej) { var t = Date.now(); (function loop() { var v = fn(); if (v) return res(v); if (Date.now() - t > ms) return rej(new Error('timed out')); setTimeout(loop, every || 150); })(); });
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
          progress('◌ Face tracking ' + (idx + 1) + '/' + all.length + (left ? ' · ~' + left + ' s' : '') + '…');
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

  /* Soft : trouve la tête de la personne pendant chaque zoom (même capture que le zoom velocity) */
  function analyseFaces(plan, progress) {
    var jobs = plan.clips.filter(function (c) { return c.faceTimes && c.faceTimes.length; });
    if (!jobs.length || !cep) return Promise.resolve({ total: 0, found: 0 });
    var all = []; jobs.forEach(function (j) { j.faceTimes.forEach(function (t) { all.push(t); }); });
    var dir = CPUpdate.sysPath('userData') + '/Carlly-Pris/frames', stamp = Date.now(), models = CPUpdate.extDir() + '/models';
    return jsx('cp_grabStart').then(function (g) {
      if (!g.ok) throw new Error(g.err);
      var res = [], i = 0, t0 = Date.now();
      function next() {
        if (i >= all.length) return Promise.resolve();
        var idx = i++, f = (dir + '/cpf_' + stamp + '_' + idx + '.png').replace(/\\/g, '/');
        var left = idx ? Math.round((Date.now() - t0) / idx * (all.length - idx) / 1000) : 0;
        progress('◌ Finding the face ' + (idx + 1) + '/' + all.length + (left ? ' · ~' + left + ' s' : '') + '…');
        return jsx('cp_grabOne', { t: all[idx], file: f }).then(function (r1) {
          if (!r1.ok) throw new Error(r1.err);
          return waitFor(function () { return !window.cep.fs.stat(f).err; }, 90000, 60);
        }).then(function () {
          var tries = 0;
          return (function attempt() { return CPFocus.find(f, models).catch(function (e) { if (++tries > 30) throw e; return new Promise(function (r2) { setTimeout(r2, 150); }).then(attempt); }); })();
        }).then(function (p) {
          var kx = g.w / p.w, ky = g.h / p.h;
          res[idx] = { t: all[idx], cands: (p.cands || []).map(function (q) { return { x: q.x * kx, y: q.y * ky, size: q.size * kx, score: q.score }; }), head: p.head ? { x: p.head.x * kx, y: p.head.y * ky } : null };
          try { window.cep.fs.deleteFile(f); } catch (e) { }
          return next();
        });
      }
      return next().then(function () { return jsx('cp_grabEnd'); }, function (e) { return jsx('cp_grabEnd').then(function () { throw e; }); }).then(function () {
        var o = 0, found = 0;
        jobs.forEach(function (j) {
          var pts = chooseSubject(res.slice(o, o + j.faceTimes.length), g.w, g.h); o += j.faceTimes.length;
          pts.forEach(function (q) { if (q.ok) found++; });
          j.faceTrack = smoothTrack(pts);
        });
        return { total: all.length, found: found };
      });
    });
  }
  function buildPlan() {
    var E = enabled();
    var style = { velo: null, zoom: null, center: 'mid', blur: 0, fade: 0 };
    var clips = S.clips.map(function (c, ci) {
      var B = clipBeats(c), pr = [];
      var zb = (S.z.on && S.prof !== 'soft') ? (S.place[key(ci, ZOOM)] || []).slice().sort(function (a, b) { return a - b; }) : [];
      var zoom = null;
      if (zb.length) {
        var mv = zoomWindows(c, zb.filter(function (bi) { return B[bi] !== undefined; }).map(function (bi) { return B[bi]; }));
        if (mv.length) zoom = { moves: mv, size: S.z.size, infl: ZINF[S.z.curve] || 85, pull: (S.z.pull == null ? 30 : S.z.pull) / 100, track: null, spans: zoomSpans(c, mv) };
      }
      (S.prof === 'soft' ? E.concat(softEnabled()) : E).forEach(function (p) {
        if (p.zoom) return;
        var k = cfg(p);
        (S.place[key(ci, p)] || []).forEach(function (bi) {
          if (B[bi] === undefined) return;
          var it = { t: B[bi], path: p.path, name: p.name, offset: 0, mode: k.mode, stretch: !!k.stretch, beatNo: bi + 1 };
          if (p.zp) { it.face = true; it.t1 = B[bi + 1] !== undefined ? B[bi + 1] : c.outPoint; }
          if (p.tp) { it.mode = 'clip'; it.stretch = true; }
          pr.push(it);
        });
      });
      var sol = [];
      SOLIDS.forEach(function (p) { (S.place[key(ci, p)] || []).forEach(function (bi) { if (B[bi] !== undefined) sol.push({ t: B[bi], kind: p.kind }); }); });
      /* moments où chercher le visage (pendant chaque zoom Soft) */
      var fps = (S.comp && S.comp.fps) || 30, ft = [], seen = {};
      pr.forEach(function (x) { if (!x.face) return; for (var t = x.t; t <= x.t1 + 1e-6; t += 3 / fps) ft.push(t); ft.push(x.t1); });
      ft = ft.map(function (t) { return +(Math.round(t * fps) / fps).toFixed(5); }).filter(function (t) { if (seen[t]) return false; seen[t] = 1; return t < c.outPoint; }).sort(function (a, b) { return a - b; });
      var skip = pr.some(function (x) { return x.stretch && x.mode === 'clip'; });
      return { ref: { index: c.index, name: c.name }, beats: B, presets: pr, skipVelo: skip, zoom: zoom, solids: sol, faceTimes: ft, faceTrack: null };
    });
    return { style: style, clips: clips, fxFollow: false };
  }
  function summary(plan) {
    var parts = [];
    var n = 0, z = 0; plan.clips.forEach(function (c) { n += c.presets.length; if (c.zoom) z += c.zoom.moves.length; });
    var so = 0; plan.clips.forEach(function (c) { so += (c.solids || []).length; });
    if (z) parts.push('🔍 ' + z + ' zooms'); if (n) parts.push('✦ ' + n + ' of your effects'); if (so) parts.push('⬜ ' + so + ' solids');
    return plan.clips.length + ' clip' + (plan.clips.length > 1 ? 's' : '') + ' · ' + (parts.join(', ') || 'no effects placed');
  }

  $('btn-main').onclick = function () {
    var btn = $('btn-main');
    if (S.stage === 'fx') {
      if (S.tab === 'slides') {
        btn.disabled = true; btn.textContent = '◌ Reading your comp…';
        return scanComp(false).then(function (ok) {
          btn.disabled = false; setStage('fx');
          if (!ok) return;
          if (!S.clips.length) return toast('No clips in the open comp.', true);
          runApply(buildSlidesPlan());
        });
      }
      if (!S.comp) { openStep(1); return toast('Step 1: use your open comp.', true); }
      if (!S.beats.length) { openStep(2); return toast('Step 2: you need beats.', true); }
      runApply(buildPlan());
    } else if (S.stage === 'fin') {
      runFinish();
    } else {
      runExport();
    }
  };
  function runApply(plan) {
      var btn = $('btn-main');
      btn.disabled = true; status('Adding…', 'busy');
      var t0 = Date.now();
      analyseZoom(plan, function (msg) { btn.textContent = msg; }).then(function (info) { return S.prof === 'soft' ? analyseFaces(plan, function (msg) { btn.textContent = msg; }).then(function (fi) { return fi.total ? fi : info; }) : info; }).then(function (info) {
      btn.textContent = S.tab === 'slides' ? '◌ Making the slides…' : '◌ Adding the effects…';
      S.lastFocus = info;
      jsx('cp_apply', plan).then(function (r) {
        btn.disabled = false;
        if (!r.ok) { setStage('fx'); return fail(r); }
        status('Ready');
        $('d-comp').textContent = S.comp.name;
        $('d-txt').textContent = (S.tab === 'slides' ? r.clips + ' clips · ' + r.presets + ' presets fitted to their clips · ' : r.clips + ' clips · ' + r.beats + ' beats · ') + ((Date.now() - t0) / 1000).toFixed(1) + 's.' + (S.tab === 'slides' ? '' : ' Your effects are right on your beats.') + (r.merged ? ' ' + r.merged + ' effect(s) merged into the clip.' : '') + (r.stretched ? ' ' + r.stretched + ' preset(s) stretched between beats.' : '') + (r.anchored ? ' ' + r.anchored + ' aligned on their strongest key.' : '') + (r.tiles ? ' Motion Tile centered on ' + r.tiles + ' effect(s).' : '') + (r.zooms ? ' 🔍 ' + r.zooms + ' zoom(s)' + (r.followed ? ' ' + r.followed + ' effect(s) centered on the face.' : '') + (r.tracked ? ', face tracked on ' + r.tracked + ' clip(s)' + (S.lastFocus && S.lastFocus.total ? ' (found on ' + Math.round(100 * S.lastFocus.found / S.lastFocus.total) + ' % of frames)' : '') : '') + '.' : '') + (r.zoomSkip ? ' (' + r.zoomSkip + ' clip(s) already parented: no zoom)' : '') + (r.fitted ? ' ⇆ ' + r.fitted + ' effect(s) stretched over their clip.' : '') + (r.slides ? ' ⇆ ' + r.slides + ' sliding clip(s).' : '') + (r.solids ? ' ⬜ ' + r.solids + ' white solid(s).' : '') + (r.faced ? ' 🎯 ' + r.faced + ' zoom center(s) on the face.' : '') + (r.twixFps ? ' Twixtor set to ' + (Math.round(r.fps * 1000) / 1000) + ' fps.' : '') + (r.twix ? '' : '') + (r.missing.length ? ' Not found: ' + r.missing.join(', ') : '') + (r.errs && r.errs.length ? ' ⚠ ' + r.errs.length + ' issue(s): ' + r.errs.slice(0, 3).join(' · ') : '');
        $('d-line').textContent = summary(plan);
        $('done').className = 'done show';
        setStage('fin'); btn.classList.add('done'); btn.textContent = '✓ Effects added'; setTimeout(function () { setStage('fin'); }, 1400);
      });
      }).catch(function (err) { btn.disabled = false; setStage('fx'); fail({ err: 'Analyse : ' + (err && err.message || err) }); });
  }
  function runFinish() {
      var btn = $('btn-main');
      btn.disabled = true; btn.textContent = '◌ Adding the finishing…'; status('Adding…', 'busy');
      jsx('cp_finSet', { kind: 'coloring', path: S.fin.coloring ? S.fin.coloring.path : null }).then(function () { return jsx('cp_finSet', { kind: 'panning', path: S.fin.panning ? S.fin.panning.path : null }); }).then(function () { return jsx('cp_finSet', { kind: 'loop', path: S.fin.loop ? S.fin.loop.path : null }); }).then(function () { return S.fin.overlay ? jsx('cp_ovlSet', { path: S.fin.overlay.path, preset: CPUpdate.extDir() + '/presets/overlays.ffx' }) : null; }).then(function () { return S.prof === 'soft' && S.fin.wm && S.fin.wm.ps ? jsx('cp_wmSet', { ps: S.fin.wm.ps, text: 'carlly and pris', preset: CPUpdate.extDir() + '/presets/wm_text.ffx' }).then(function () { return S.fin.wmAnim ? wmAnimApply() : null; }) : null; }).then(function () { return { ok: true, done: [S.fin.coloring ? 'coloring' : '', S.fin.panning ? 'panning' : '', S.fin.loop ? 'loop' : '', S.fin.overlay ? 'overlay' : '', S.prof === 'soft' && S.fin.wm ? 'WM' : ''].filter(Boolean) }; }).then(function (r) {
        btn.disabled = false;
        if (!r.ok) return fail(r);
        status('Ready'); toast('✓ Finishing: ' + (r.done.join(', ') || 'nothing'));
        okStep(6, '✓ ' + (r.done.join(', ') || 'aucune'));
        setStage('exp');
      });
  }
  function runExport() {
      jsx('cp_export').then(function (r) { if (!r.ok) return fail(r); toast('⇪ Your comp is in the render queue. Click Render ✦'); $('btn-main').classList.add('done'); $('btn-main').textContent = '✓ In the render queue'; });
  }
  $('done-x').onclick = function () { $('done').className = 'done'; };
  $('btn-take').onclick = function () {
    jsx('cp_takeBack').then(function (r) { if (!r.ok) return fail(r); $('done').className = 'done'; setStage('fx'); toast('↺ Removed (' + r.count + ' items).'); });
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
      if (!info.available) { if (manual) toast('✓ You have the latest version (v' + lv + ')'); return; }
      b.textContent = '✦ Update v' + info.remote.version; b.className = 'upd show';
      b.title = info.remote.notes || '';
      b.onclick = function () { doInstall(info); };
      /* automatique : dès qu'une version sort, elle s'installe toute seule et le panneau se recharge */
      if (!manual) whenIdle(function () { doInstall(info); });
      else toast('✦ New version v' + info.remote.version + ' available');
    }).catch(function () { if (manual) toast('No connection to check for updates.', true); });
  }
  var INSTALLING = false;
  function doInstall(info) {
    if (INSTALLING) return; INSTALLING = true;
    var b = $('upd'); b.disabled = true; status('Updating…', 'busy');
    var fromV = CPUpdate.local().version;
    CPUpdate.install(info, function (i, n) { b.textContent = '◌ ' + i + '/' + n; }).then(function () {
      store('justUpdated', fromV);
      toast('✓ Updated to v' + info.remote.version + (info.remote.notes ? ' : ' + info.remote.notes : '') + '. Reloading…');
      /* recharge le moteur After Effects puis le panneau, sans cache */
      loadHost();
      setTimeout(function () { location.replace(location.pathname + '?u=' + Date.now() + location.hash); }, 1400);
    }).catch(function (e) { INSTALLING = false; b.disabled = false; b.textContent = '✦ Retry the update'; fail({ err: 'Update failed: ' + e.message }); });
  }
  /* on attend que rien ne tourne (application des effets, aperçus) avant de recharger */
  function whenIdle(fn) {
    var busy = ($('btn-main') && $('btn-main').disabled) || (typeof PV_BUSY !== 'undefined' && PV_BUSY);
    if (busy) return setTimeout(function () { whenIdle(fn); }, 5000);
    fn();
  }
  document.querySelectorAll('.cbg [data-bg]').forEach(function (b) {
    b.onclick = function () {
      var hx = b.getAttribute('data-bg');
      jsx('cp_compBg', { hex: hx }).then(function (r) { if (!r.ok) return toast(r.err, true); toast('✦ Background of “' + (r.comp || 'the comp') + '” set to ' + (hx === 'FFC4DE' ? 'pink' : hx === 'D7FFC1' ? 'green' : 'black')); });
    };
  });
  /* ---- nouvelle compo (par défaut 1080×1080, 60 fps) ---- */
  var NC = load('newComp', { w: 1080, h: 1080, fps: 60, d: 30 });
  var NCP = [[1080, 1080, '1:1'], [1080, 1920, '9:16'], [1920, 1080, '16:9'], [1440, 1080, '4:3']];
  function ncUI() {
    $('nc-w').value = NC.w; $('nc-h').value = NC.h; $('nc-fps').value = String(NC.fps); $('nc-d').value = NC.d;
    $('nc-pre').innerHTML = NCP.map(function (p) { return '<button data-w="' + p[0] + '" data-h="' + p[1] + '" class="' + (NC.w === p[0] && NC.h === p[1] ? 'on' : '') + '">' + p[0] + '×' + p[1] + '<i>' + p[2] + '</i></button>'; }).join('');
    $('nc-sum').textContent = NC.w + '×' + NC.h + ' · ' + NC.fps + ' fps · ' + NC.d + ' s';
    document.querySelectorAll('#nc-pre button').forEach(function (b) { b.onclick = function () { NC.w = +b.getAttribute('data-w'); NC.h = +b.getAttribute('data-h'); store('newComp', NC); ncUI(); }; });
  }
  ['nc-w', 'nc-h', 'nc-d'].forEach(function (id) { $(id).onchange = function () { var v = Math.max(1, +$(id).value || 1); NC[id === 'nc-w' ? 'w' : id === 'nc-h' ? 'h' : 'd'] = v; store('newComp', NC); ncUI(); }; });
  $('nc-fps').onchange = function () { NC.fps = +$('nc-fps').value; store('newComp', NC); ncUI(); };
  $('btn-newcomp').onclick = function () {
    jsx('cp_newComp', NC).then(function (r) {
      if (!r.ok) return toast(r.err, true);
      toast('✦ “' + r.name + '” created and opened');
      setTimeout(function () { scanComp(true); }, 400);
    });
  };
  ncUI();
  $('ver').onclick = function () { checkUpdate(true); };
  /* ---- Nouveautés ---- */
  function readChangelog() {
    return new Promise(function (res) {
      try {
        if (cep && window.cep && window.cep.fs) { var r = window.cep.fs.readFile(CPUpdate.extDir() + '/changelog.json'); if (!r.err) return res(JSON.parse(r.data)); }
      } catch (e) { }
      try { var x = new XMLHttpRequest(); x.open('GET', 'changelog.json', true); x.onload = function () { try { res(JSON.parse(x.responseText)); } catch (e) { res([]); } }; x.onerror = function () { res([]); }; x.send(); } catch (e2) { res([]); }
    });
  }
  function vnum(v) { return String(v || '0').split('.').map(function (n) { return ('000' + n).slice(-3); }).join('.'); }
  function showNews(since) {
    readChangelog().then(function (cl) {
      var lv = CPUpdate.local().version, h = '';
      $('news-ver').textContent = 'v' + lv;
      if (!cl.length) h = '<div class="empty">No history yet.</div>';
      cl.slice(0, 25).forEach(function (x, i) {
        var fresh = since ? vnum(x.version) > vnum(since) : i === 0;
        h += '<div class="nitem' + (fresh ? ' fresh' : '') + '"><div class="nv"><b>v' + esc(x.version) + '</b>' + (fresh ? '<em>New</em>' : '') + '<span>' + esc(x.date || '') + '</span></div><div class="nn">' + esc(x.notes || '') + '</div></div>';
      });
      $('news-list').innerHTML = h; $('news').classList.add('show');
    });
  }
  $('autob').onclick = function () { showNews(); };
  $('news-x').onclick = function () { $('news').classList.remove('show'); };
  $('news').onclick = function (e) { if (e.target === $('news')) $('news').classList.remove('show'); };
  $('news-check').onclick = function () { checkUpdate(true); };
  /* juste après une mise à jour automatique : on montre ce qui a changé */
  (function () { var j = load('justUpdated', null); if (j) { store('justUpdated', null); setTimeout(function () { showNews(j); }, 600); } })();
  loadHost(); checkUpdate(false);
  /* vérifie les nouvelles versions toutes les 2 minutes, et quand tu reviens sur le panneau */
  var lastCheck = Date.now();
  setInterval(function () { if (!INSTALLING) { lastCheck = Date.now(); checkUpdate(false); } }, 120000);
  window.addEventListener('focus', function () { if (!INSTALLING && Date.now() - lastCheck > 45000) { lastCheck = Date.now(); checkUpdate(false); } });

  /* ---------------- onglets Velo / Graphs ---------------- */
  document.querySelectorAll('.mode[data-tab]').forEach(function (b) {
    b.onclick = function () {
      var t = b.getAttribute('data-tab');
      document.querySelectorAll('.mode[data-tab]').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.body.classList.toggle('tab-graphs', t === 'graphs');
      document.body.classList.toggle('tab-files', t === 'files');
      document.body.classList.toggle('tab-tools', t === 'tools');
      document.body.classList.toggle('tab-soft', t === 'soft');
      if (t === 'files' && window.CPFiles) CPFiles.show();
      if (t === 'velo' || t === 'soft') setProfile(t);
      if (t !== 'graphs' && t !== 'files' && t !== 'tools') { S.tab = t; setStage(S.stage); renderSlides(); renumber(); }
      if (t === 'graphs' && window.CPGraphs) CPGraphs.show();
      if (t === 'tools') eyePrep();
      anim($(t === 'graphs' ? 'graphs' : t === 'files' ? 'files' : t === 'tools' ? 'tools' : 'steps'), 'pin');
    };
  });
  /* ---------------- écran d'accueil : on choisit Velo / Soft / Graphs / Files, la flèche ramène ici ---------------- */
  document.querySelectorAll('.hbtn[data-go]').forEach(function (b) {
    b.onclick = function () { b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap'); setTimeout(function () { go(b); }, 220); };
  });
  function go(b) { b.classList.remove('tap'); var m = document.querySelector('.mode[data-tab="' + b.getAttribute('data-go') + '"]'); if (m) m.click(); $('sect').textContent = b.querySelector('b').textContent; $('sect').className = 'sect s-' + b.getAttribute('data-go'); document.body.classList.remove('at-home'); window.scrollTo(0, 0); ['steps', 'files', 'graphs', 'tools'].forEach(function (id) { anim($(id), 'pin'); }); anim(document.querySelector('.top'), 'pin'); anim(document.querySelector('.dock'), 'dockin'); }
  $('back').onclick = function () { document.body.classList.add('at-home'); window.scrollTo(0, 0); anim($('home'), 'pin'); };
  /* ---------------- Tools ---------------- */
  var TADD = { solid: 'Solid', adj: 'Adjustment layer', shape: 'Shape layer', null: 'Null', text: 'Text', camera: 'Camera', light: 'Light', split: 'Split' };
  document.querySelectorAll('#apad [data-ax]').forEach(function (b) {
    b.onclick = function () {
      jsx('cp_toolAnchor', { x: +b.getAttribute('data-ax'), y: +b.getAttribute('data-ay') }).then(function (r) {
        if (!r.ok) return toast(r.err, true);
        document.querySelectorAll('#apad [data-ax]').forEach(function (x) { x.classList.toggle('on', x === b); });
        toast('✦ Anchor point moved on ' + r.n + ' layer(s)' + (r.skip ? ' · ' + r.skip + ' skipped (keyframes)' : ''));
      });
    };
  });
  $('t-pcclips').onclick = function () { jsx('cp_toolPrecomp', { clips: true }).then(function (r) { if (!r.ok) return toast(r.err, true); toast('▣ ' + r.n + (r.sel ? ' selected' : '') + ' clip(s) precomposed, each in its own comp'); }); };
  $('t-unpc').onclick = function () { jsx('cp_toolUnprecomp').then(function (r) { if (!r.ok) return toast(r.err, true); toast('⇱ ' + r.p + ' precomp(s) undone, ' + r.n + ' layer(s) back in your comp'); }); };
  $('t-pcall').onclick = function () { jsx('cp_toolPrecomp', {}).then(function (r) { if (!r.ok) return toast(r.err, true); toast('▣ ' + r.n + ' layer(s) precomposed into one comp'); }); };
  $('t-enter').onclick = function () { jsx('cp_toolEnter').then(function (r) { if (!r.ok) return toast(r.err, true); toast('↳ Inside “' + r.name + '”'); }); };
  document.querySelectorAll('#tgrid [data-add]').forEach(function (b) {
    b.onclick = function () { var k = b.getAttribute('data-add'); if (k === 'solid') return spOpen(); jsx('cp_toolAdd', { kind: k }).then(function (r) { if (!r.ok) return toast(r.err, true); toast(k === 'split' ? '✂ Split at the playhead' : '＋ ' + TADD[k] + ' added'); }); };
  });
  /* ---- Solid : choix de la couleur ---- */
  document.body.appendChild($('spick'));
  var SPC = ['#000000', '#FFFFFF', '#FFC4DE', '#FF7EB6', '#D7FFC1', '#8CD86A', '#9CC9FF', '#C9A8FF', '#FFE08A', '#FF9A6B', '#808080', '#1E2A22'];
  var SP = load('solidPick', { c: '#000000', n: 'Solid' });
  function spSet(c, fromPick) {
    c = String(c || '').trim(); if (c[0] !== '#') c = '#' + c; if (!/^#[0-9a-fA-F]{6}$/.test(c)) return; c = c.toUpperCase();
    SP.c = c; $('sp-prev').style.background = c; $('sp-hexl').textContent = c;
    if (!fromPick) { var hv = hex2hsv(c); if (hv.s === 0 || hv.v === 0) hv.h = HSV.h; HSV = hv; }
    pickUI();
    if (document.activeElement !== $('sp-hex')) $('sp-hex').value = c;
    var lum = (parseInt(c.substr(1, 2), 16) * .299 + parseInt(c.substr(3, 2), 16) * .587 + parseInt(c.substr(5, 2), 16) * .114) / 255;
    $('sp-hexl').style.color = lum > .6 ? '#111' : '#fff';
    document.querySelectorAll('#sp-sw button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-c') === c); });
    if (!fromPick) anim($('sp-prev'), 'swap');
  }
  $('sp-sw').innerHTML = SPC.map(function (c) { return '<button data-c="' + c + '" style="background:' + c + '" title="' + c + '"></button>'; }).join('');
  document.querySelectorAll('#sp-sw button').forEach(function (b) { b.onclick = function () { spSet(b.getAttribute('data-c')); }; });
  /* sélecteur de couleur : carré saturation/luminosité + barre de teinte, à déplacer à la souris */
  var HSV = { h: 0, s: 0, v: 0 };
  function hsv2hex(h, s, v) {
    var f = function (n) { var k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [f(5), f(3), f(1)].map(function (x) { return ('0' + Math.round(x * 255).toString(16)).slice(-2); }).join('').toUpperCase();
  }
  function hex2hsv(c) {
    var r = parseInt(c.substr(1, 2), 16) / 255, g = parseInt(c.substr(3, 2), 16) / 255, b = parseInt(c.substr(5, 2), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: mx ? d / mx : 0, v: mx };
  }
  function pickUI() {
    $('sp-sv').style.background = 'linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(' + HSV.h + ',100%,50%))';
    $('sp-svk').style.left = (HSV.s * 100) + '%'; $('sp-svk').style.top = ((1 - HSV.v) * 100) + '%'; $('sp-svk').style.background = SP.c;
    $('sp-huek').style.left = (HSV.h / 360 * 100) + '%'; $('sp-huek').style.background = 'hsl(' + HSV.h + ',100%,50%)';
  }
  function drag(el, fn) {
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag');
      var mv = function (ev) { var r = el.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))); };
      mv(e);
      var up = function () { el.classList.remove('drag'); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }
  drag($('sp-sv'), function (x, y) { HSV.s = x; HSV.v = 1 - y; spSet(hsv2hex(HSV.h, HSV.s, HSV.v), true); });
  drag($('sp-hue'), function (x) { HSV.h = Math.min(359.9, x * 360); spSet(hsv2hex(HSV.h, HSV.s, HSV.v), true); });
  $('sp-drop').onclick = function () {
    if (!cep) return toast('💧 The eyedropper works inside After Effects.');
    $('spick').classList.add('picking');
    jsx('cp_eyedrop', { ps1: CPUpdate.extDir() + '/tools/eyedrop.ps1', cur: SP.c }).then(function (r) {
      $('spick').classList.remove('picking'); eyePrep();
      if (!r.ok) return toast(r.err, true);
      if (r.color) { spSet(r.color); toast('💧 ' + r.color + (r.fallback ? ' · (pipette blocked: ' + r.fallback + ')' : '')); }
    });
  };
  $('sp-hex').oninput = function () { spSet(this.value); };
  function eyePrep() { if (cep) jsx('cp_eyePrep', { ps1: CPUpdate.extDir() + '/tools/eyedrop.ps1' }); }
  function spOpen() { eyePrep(); $('sp-name').value = SP.n || 'Solid'; spSet(SP.c); $('spick').classList.add('show'); anim($('spick').firstElementChild, 'pin'); }
  function spClose() { $('spick').classList.remove('show'); }
  $('sp-x').onclick = spClose;
  $('spick').onclick = function (e) { if (e.target === this) spClose(); };
  $('sp-go').onclick = function () {
    SP.n = $('sp-name').value.trim() || 'Solid'; store('solidPick', SP);
    jsx('cp_toolAdd', { kind: 'solid', color: SP.c, name: SP.n }).then(function (r) { if (!r.ok) return toast(r.err, true); spClose(); toast('■ ' + SP.n + ' added (' + SP.c + ')'); });
  };
  window.CPApp = { newComp: function () { return NC; }, scan: function () { return scanComp(true); }, jsx: jsx, toast: toast, status: status, fail: fail, load: load, store: store, esc: esc, cep: cep, vidSrc: vidSrc, hashStr: hashStr };

  /* ---------------- démarrage ---------------- */
  setInterval(function () { if (S.tab === 'slides' && cep && !$('btn-main').disabled) scanComp(true); }, 2500);
  FINK.forEach(function (f) { finScan(f[0]); });
  syncBeatUI(); renderZoom(); renderSolids(); renderCards(); renderGrids(); renderFinish(); setStage('fx'); openStep(1);
  folderUI(); refreshPresets(true);
  setInterval(function () { refreshPresets(false); }, 3000);
  window.addEventListener('focus', function () { refreshPresets(false); });
  if (!cep && location.hash === '#demo') {
    S.folder = 'D:/Presets/Carlly'; refreshPresets(true); folderUI();
    $('btn-comp').click(); setTimeout(function () { $('btn-beats').click(); }, 30);
  }
})();
