/* Carlly Auto | interface */
(function () {
  var cep = window.__adobe_cep__, LS = window.localStorage, DEMO = !cep;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------------- réglages (AppData\Roaming\Carlly-Auto\settings.json) ---------------- */
  var SET = {}, SETF = null, UDIR = null;
  (function () {
    try {
      if (cep && window.cep && window.cep.fs) {
        UDIR = CPUpdate.sysPath('userData') + '/Carlly-Auto';
        window.cep.fs.makedir(UDIR); SETF = UDIR + '/settings.json';
        var r = window.cep.fs.readFile(SETF); if (!r.err && r.data) SET = JSON.parse(r.data);
      }
    } catch (e) { SET = {}; }
    if (!SETF) { try { SET = JSON.parse(LS.getItem('ca.settings') || '{}'); } catch (e) { SET = {}; } }
  })();
  function load(k, d) { return SET[k] == null ? d : SET[k]; }
  function store(k, v) { SET[k] = v; var t = JSON.stringify(SET, null, 1); try { if (SETF) window.cep.fs.writeFile(SETF, t); else LS.setItem('ca.settings', t); } catch (e) { } }

  /* ---------------- pont After Effects ---------------- */
  var MOCK = {
    cp_scan: function () { return { ok: true, comp: { name: 'My edit', fps: 60, duration: 12, width: 1080, height: 1920 }, audio: { index: 1, name: 'song.wav', path: null, startTime: 0, stretch: 100, inPoint: 0, outPoint: 12 },
      clips: [0, 1.4, 2.6, 3.3, 4.9, 6.1, 7.4, 8.2, 9.6, 10.7].map(function (t, i, a) { return { index: i + 2, name: 'clip ' + (i + 1) + '.mp4', inPoint: t, outPoint: a[i + 1] || 12 }; }),
      markers: [0.7, 1.4, 2.0, 2.6, 3.3, 4.1, 4.9, 5.5, 6.1, 6.8, 7.4, 8.2, 8.9, 9.6, 10.2, 10.7, 11.4] }; },
    cp_pickFolder: function () { return { ok: true, folder: 'C:/presets/carlly' }; },
    cp_apply: function (a) { window.__plan = a; return { ok: true, clips: a.clips.length, beats: 17, presets: 24, velo: 12, missing: [] }; },
    cp_takeBack: function () { return { ok: true, count: 30 }; },
    cp_export: function () { return { ok: true, comp: 'My edit' }; }
  };
  function jsx(fn, arg) {
    var code = fn + '(' + (arg === undefined ? '' : '"' + encodeURIComponent(JSON.stringify(arg)) + '"') + ')';
    return new Promise(function (res) {
      if (!cep) return res(MOCK[fn] ? MOCK[fn](arg) : { ok: true });
      cep.evalScript(code, function (r) {
        try { return res(JSON.parse(r)); } catch (e) { }
        var d = CPUpdate.extDir();
        if (!d) return res({ ok: false, err: 'AE answer: ' + r });
        cep.evalScript('$.evalFile(new File("' + d.replace(/\\/g, '/') + '/jsx/host.jsx"))', function () {
          cep.evalScript(code, function (r2) { try { res(JSON.parse(r2)); } catch (e2) { res({ ok: false, err: 'After Effects is busy: close any open box in AE, then try again.' }); } });
        });
      });
    });
  }
  var tt = null;
  function toast(m, err) { var t = $('toast'); t.textContent = m; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'toast'; }, err ? 5200 : 3200); }
  function status(t, busy) { $('st').querySelector('b').textContent = t; $('st').className = 'pill st' + (busy ? ' busy' : ''); }

  /* ---------------- état ---------------- */
  var S = {
    comp: null, audio: null, clips: [], markers: [], beats: [],
    beatMode: load('beatMode', 'me'), sens: load('sens', 'normal'),
    folder: load('folder', ''), tabs: [], fins: { coloring: [], panning: [], loop: [] },
    tab: load('tab', 'speed'), tcfg: load('tcfg', {}),
    speed: load('speed', { on: true, lvl: 'normal', custom: 200 }),
    moves: load('moves', {}), defMove: load('defMove', 'velo'), sel: {},
    fin: load('fin', { coloring: '', panning: '', loop: '', mblur: false, outro: false, name: '', song: false }),
    page: 'fx', thumbs: {}
  };
  var SPEED = { gentle: 140, normal: 180, extreme: 250 };
  var AMT = { gentle: 0.6, normal: 1, extreme: 1.6 };
  function speedPct() { return S.speed.lvl === 'custom' ? +S.speed.custom : SPEED[S.speed.lvl]; }
  function ckey(c) { return c.name + '@' + (+c.inPoint).toFixed(3); }
  function moveOf(c) { return S.moves[ckey(c)] || S.defMove; }

  /* ---------------- dossier de presets : sous-dossiers = onglets ---------------- */
  var FIN_RX = { coloring: /colou?r|grade|grading|\bcc\b|look|etalon/i, panning: /pan/i, loop: /loop/i };
  function listDir(dir) {
    if (!cep) return null;
    var r = window.cep.fs.readdir(dir); if (r.err) return null;
    var dirs = [], files = [];
    r.data.forEach(function (n) {
      if (n.charAt(0) === '.') return;
      var p = dir + '/' + n, st = window.cep.fs.stat(p);
      if (st.err) return;
      if (st.data.isDirectory()) dirs.push({ name: n, path: p });
      else if (/\.ffx$/i.test(n)) files.push({ name: n.replace(/\.ffx$/i, ''), path: p });
    });
    return { dirs: dirs, files: files };
  }
  function ffxIn(dir, depth, out) {
    var L = listDir(dir); if (!L) return out;
    L.files.forEach(function (f) { out.push(f); });
    if (depth < 3) L.dirs.forEach(function (d) { ffxIn(d.path, depth + 1, out); });
    return out;
  }
  function byName(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; }
  function scanFolder() {
    var tabs = [], fins = { coloring: [], panning: [], loop: [] };
    if (DEMO && S.folder) {
      tabs = [['Shake', ['soft shake', 'hard shake', 'y shake']], ['Flash', ['white flash', 'pink flash']], ['Blur', ['beat blur', 'zoom blur']], ['Zoom', ['zoom in', 'zoom out', 'punch']], ['Feel', ['glow', 'rgb split']]]
        .map(function (t) { return { id: t[0].toLowerCase(), name: t[0], presets: t[1].map(function (n) { return { name: n, path: S.folder + '/' + t[0] + '/' + n + '.ffx' }; }) }; });
      fins = { coloring: [{ name: 'warm pink', path: 'x' }, { name: 'cold green', path: 'y' }], panning: [{ name: 'pan left', path: 'z' }], loop: [] };
    } else if (S.folder) {
      var L = listDir(S.folder.replace(/\\/g, '/'));
      if (!L) { $('fx-folder').textContent = '⚠ Folder not found: ' + S.folder; S.tabs = []; return; }
      L.dirs.sort(byName).forEach(function (d) {
        var ps = ffxIn(d.path, 0, []).sort(byName), k;
        for (k in FIN_RX) if (FIN_RX[k].test(d.name)) { fins[k] = fins[k].concat(ps); return; }
        if (ps.length) tabs.push({ id: d.name.toLowerCase(), name: d.name, presets: ps });
      });
      if (L.files.length) tabs.push({ id: '_mine', name: 'Mine', presets: L.files.sort(byName) });
    }
    var sig = JSON.stringify([tabs, fins]);
    if (sig === S._sig) return;
    S._sig = sig; S.tabs = tabs; S.fins = fins;
    renderFx(); renderFin();
  }

  /* ---------------- icônes des onglets ---------------- */
  var ICO = {
    speed: 'M2 4c3 12 6 12 8 6s4-6 6 0 5 6 8-6', shake: 'M2 10l4-7 4 14 4-14 4 14 4-14 4 7', flash: 'M2 14h6l3-11 3 11h6', blur: 'M2 10c4-5 8 5 12 0s8 5 12 0',
    fade: 'M2 15c6 0 10-11 15-11s5 3 7 3', zoom: 'M2 15c5 0 7-11 11-11s5 11 11 11', feel: 'M2 15l5-11 3 8 4-8 4 11 4-5', mine: 'M4 10a2 2 0 1 0 0 .1M14 10a2 2 0 1 0 0 .1M24 10a2 2 0 1 0 0 .1'
  };
  function icoFor(id) {
    var k; for (k in ICO) if (id.indexOf(k) >= 0) return ICO[k];
    if (/glitch|rgb|chrom/.test(id)) return ICO.feel; if (/light|glow/.test(id)) return ICO.flash; if (/twix|velo|speed/.test(id)) return ICO.speed;
    return 'M2 12c3-8 6-8 8 0s5 8 8 0 4-8 6 0';
  }
  function svgIco(d) { return '<svg viewBox="0 0 28 20"><path d="' + d + '"/></svg>'; }

  /* ---------------- 1 · clips ---------------- */
  function compSpan() { if (!S.clips.length) return [0, (S.comp && S.comp.duration) || 1]; return [S.clips[0].inPoint, S.clips[S.clips.length - 1].outPoint]; }
  function renderClips() {
    if (!S.comp) return;
    $('comp-sum').textContent = '“' + S.comp.name + '” · ' + S.clips.length + ' clip' + (S.clips.length > 1 ? 's' : '') + (S.audio ? ' · ♪ ' + S.audio.name : ' · no song found');
    $('use-comp').textContent = '⟳ Read the comp again';
    $('use-comp').className = 'btn';
    $('strip').hidden = !S.clips.length;
    var sp = compSpan(), D = Math.max(0.01, sp[1] - sp[0]), h = '';
    S.clips.forEach(function (c, i) {
      var mv = moveOf(c), th = S.thumbs[ckey(c)];
      h += '<div class="tile' + (S.sel[i] ? ' sel' : '') + '" data-i="' + i + '" style="flex-grow:' + Math.max(0.4, (c.outPoint - c.inPoint) / D * 10).toFixed(3) + ';animation-delay:' + (i * 0.03).toFixed(2) + 's" title="' + esc(c.name) + '">' +
        (th ? '<img src="' + th + '">' : '') + '<b>' + (i + 1) + '</b><i>' + (mv === 'velo' ? '⚡' : mv === 'slides' ? '⇆' : '🌸') + '</i></div>';
    });
    $('tiles').innerHTML = h;
    document.querySelectorAll('#tiles .tile').forEach(function (t) { t.onclick = function () { var i = +t.getAttribute('data-i'); if (S.sel[i]) delete S.sel[i]; else S.sel[i] = 1; renderClips(); }; });
    var nsel = Object.keys(S.sel).length;
    $('strip-hint').textContent = nsel ? nsel + ' clip(s) selected: choose how they move' : 'Tap a clip to choose how it moves, or pick a move for all of them';
    var cur = nsel ? moveOf(S.clips[+Object.keys(S.sel)[0]]) : S.defMove;
    document.querySelectorAll('#moves button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mv') === cur); });
    drawWave();
  }
  function drawWave() {
    var svg = $('wave'), W = svg.clientWidth || 340, H = 26, sp = compSpan(), D = Math.max(0.01, sp[1] - sp[0]);
    var B = S.beats.filter(function (t) { return t >= sp[0] - 1e-3 && t <= sp[1] + 1e-3; });
    var xs = [sp[0]].concat(B).concat([sp[1]]).map(function (t) { return (t - sp[0]) / D * W; });
    var d = 'M' + xs[0].toFixed(1) + ' 4';
    for (var i = 1; i < xs.length; i++) { var a = xs[i - 1], b = xs[i]; d += ' Q' + ((a + b) / 2).toFixed(1) + ' ' + (H + 12) + ' ' + b.toFixed(1) + ' 4'; }
    var ticks = B.map(function (t) { var x = ((t - sp[0]) / D * W).toFixed(1); return '<line x1="' + x + '" y1="0" x2="' + x + '" y2="7" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>'; }).join('');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = '<defs><linearGradient id="wg" x1="0" x2="1"><stop offset="0" stop-color="#D7FFC1"/><stop offset="1" stop-color="#FFC4DE"/></linearGradient></defs>' +
      '<path d="' + d + '" fill="none" stroke="url(#wg)" stroke-width="2.4" stroke-linecap="round"/>' + ticks;
  }
  document.querySelectorAll('#moves button').forEach(function (b) {
    b.onclick = function () {
      var mv = b.getAttribute('data-mv'), keys = Object.keys(S.sel);
      if (keys.length) { keys.forEach(function (i) { S.moves[ckey(S.clips[+i])] = mv; }); S.sel = {}; toast((mv === 'velo' ? '⚡ Velo' : mv === 'slides' ? '⇆ Slides' : '🌸 Soft') + ' on ' + keys.length + ' clip(s)'); }
      else { S.defMove = mv; S.moves = {}; store('defMove', mv); toast('All clips: ' + (mv === 'velo' ? '⚡ Velo' : mv === 'slides' ? '⇆ Slides' : '🌸 Soft')); }
      store('moves', S.moves); renderClips();
    };
  });
  function scan(silent) {
    status('Reading…', true);
    return jsx('cp_scan').then(function (r) {
      status('Ready');
      if (!r.ok) { if (!silent) toast(r.err, true); return false; }
      var changed = !S.comp || JSON.stringify(r.clips) !== JSON.stringify(S.clips);
      S.comp = r.comp; S.audio = r.audio; S.clips = r.clips; S.markers = r.markers || [];
      if (changed) S.sel = {};
      renderClips();
      return readBeats().then(function () { if (changed) thumbs(); return true; });
    });
  }
  $('use-comp').onclick = function () { scan(false); };
  /* petites images des clips (une image au milieu de chaque clip) */
  var THB = false;
  function waitFile(f, n) { return new Promise(function (res) { (function chk(k) { var st = window.cep.fs.stat(f); if (!st.err) return setTimeout(function () { res(true); }, 60); if (k <= 0) return res(false); setTimeout(function () { chk(k - 1); }, 120); })(n); }); }
  function thumbs() {
    if (!cep || THB || !S.clips.length) return;
    THB = true;
    var todo = S.clips.filter(function (c) { return !S.thumbs[ckey(c)]; });
    jsx('cp_grabStart').then(function (g) {
      if (!g.ok) { THB = false; return; }
      (function next() {
        if (!todo.length) { THB = false; return jsx('cp_grabEnd'); }
        var c = todo.shift(), f = UDIR + '/thumbs/' + Math.abs(hash(ckey(c) + S.comp.name)) + '.png';
        jsx('cp_clipThumb', { file: f, t: (c.inPoint + c.outPoint) / 2 }).then(function (r) {
          if (!r.ok) return next();
          waitFile(f, 40).then(function (ok) { if (ok) { S.thumbs[ckey(c)] = 'file:///' + f.replace(/^\//, '') + '?t=' + Date.now(); renderClips(); } next(); });
        });
      })();
    });
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  /* ---------------- 2 · beats ---------------- */
  function renderBeats() {
    document.querySelectorAll('#beat-mode button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-b') === S.beatMode); });
    document.querySelectorAll('#sens button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === S.sens); });
    $('sens').hidden = S.beatMode !== 'auto';
    var ln = $('beat-line');
    if (!S.comp) { $('beat-sum').textContent = 'Needs your comp first'; ln.textContent = ''; return; }
    if (!S.beats.length) {
      ln.className = 'okline warn';
      ln.textContent = S.beatMode === 'me' ? 'No markers found: add markers on your song (press * on the numpad while it plays), then read the comp again.' : (S.audio ? 'No beats found in your song.' : 'No song in the comp.');
    } else { ln.className = 'okline'; ln.textContent = '✓ ' + S.beats.length + ' beats ' + (S.beatMode === 'me' ? 'marked' : 'found') + ' in “' + S.comp.name + '”. Moved some? It reads them again when you come back.'; }
    $('beat-sum').textContent = S.beats.length ? S.beats.length + ' beats' : 'No beats yet';
    drawWave();
  }
  function readBeats() {
    if (S.beatMode === 'me') { S.beats = S.markers.slice().sort(function (a, b) { return a - b; }); renderBeats(); renderClips(); return Promise.resolve(); }
    if (DEMO) { S.beats = S.markers.slice(); renderBeats(); renderClips(); return Promise.resolve(); }
    if (!S.audio || !S.audio.path) { S.beats = []; renderBeats(); return Promise.resolve(); }
    var bk = S.audio.path + '|' + S.sens + '|' + S.audio.startTime + '|' + S.audio.stretch + '|' + S.audio.inPoint + '|' + S.audio.outPoint;
    if (S._bk === bk && S._ab) { S.beats = S._ab.slice(); renderBeats(); renderClips(); return Promise.resolve(); }
    status('Listening…', true);
    return new Promise(function (res) {
      CPBeats.fromFile(S.audio.path, S.sens, function (err, ts) {
        status('Ready');
        if (err) { toast(err, true); S.beats = []; renderBeats(); return res(); }
        var k = (S.audio.stretch || 100) / 100;
        S.beats = ts.map(function (t) { return S.audio.startTime + t * k; }).filter(function (t) { return t >= S.audio.inPoint && t < S.audio.outPoint; });
        S._bk = bk; S._ab = S.beats.slice();
        renderBeats(); renderClips();
        jsx('cp_setMarkers', { audio: { index: S.audio.index, name: S.audio.name }, times: S.beats, replace: true });
        res();
      });
    });
  }
  document.querySelectorAll('#beat-mode button').forEach(function (b) { b.onclick = function () { S.beatMode = b.getAttribute('data-b'); store('beatMode', S.beatMode); renderBeats(); if (S.comp) scan(true); }; });
  document.querySelectorAll('#sens button').forEach(function (b) { b.onclick = function () { S.sens = b.getAttribute('data-s'); store('sens', S.sens); renderBeats(); if (S.comp) readBeats(); }; });
  function clipBeats(c) { var fd = 1 / ((S.comp && S.comp.fps) || 30); return S.beats.filter(function (t) { return t >= c.inPoint - fd * 0.5 && t < c.outPoint - fd; }); }

  /* ---------------- 3 · effets ---------------- */
  function tcfg(id) { return S.tcfg[id] || (S.tcfg[id] = { on: false, preset: '', lvl: 'normal', custom: 100 }); }
  function saveT() { store('tcfg', S.tcfg); }
  function renderFx() {
    $('fx-folder').textContent = S.folder ? '📁 ' + S.folder.replace(/\\/g, '/').split('/').filter(Boolean).pop() + ' · ' + S.tabs.length + ' tab(s) · updates by itself' : 'Choose your presets folder: its sub-folders become the tabs';
    $('pick-folder').textContent = S.folder ? 'Change' : '📁 Folder';
    var list = [{ id: 'speed', name: 'Speed' }].concat(S.tabs);
    if (!list.some(function (t) { return t.id === S.tab; })) S.tab = 'speed';
    var h = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="gr" x1="0" x2="1"><stop offset="0" stop-color="#D7FFC1"/><stop offset="1" stop-color="#FF8FC0"/></linearGradient></defs></svg>';
    list.forEach(function (t, i) {
      var act = t.id === 'speed' ? S.speed.on : (tcfg(t.id).on && tcfg(t.id).preset);
      h += '<button class="tab' + (t.id === S.tab ? ' on' : '') + (act ? ' act' : '') + '" data-t="' + esc(t.id) + '" style="animation-delay:' + (i * 0.03).toFixed(2) + 's">' + svgIco(icoFor(t.id)) + esc(t.name) + '</button>';
    });
    $('fx-tabs').innerHTML = h;
    document.querySelectorAll('#fx-tabs .tab').forEach(function (b) { b.onclick = function () { S.tab = b.getAttribute('data-t'); store('tab', S.tab); renderFx(); }; });
    var tb = $('fx-body');
    tb.style.animation = 'none'; void tb.offsetWidth; tb.style.animation = '';
    if (S.tab === 'speed') return renderSpeed(tb);
    var T = list.filter(function (t) { return t.id === S.tab; })[0], k = tcfg(T.id);
    if (k.preset && !T.presets.some(function (p) { return p.path === k.preset; })) k.preset = '';
    var cur = T.presets.filter(function (p) { return p.path === k.preset; })[0];
    var amt = k.lvl === 'custom' ? +k.custom : Math.round(AMT[k.lvl] * 100);
    h = '<div class="tbh"><div><div class="big">' + amt + '%<small>' + esc(cur ? cur.name : 'pick an effect') + '</small></div></div><div class="sp"></div><button class="tog' + (k.on ? ' on' : '') + '" id="t-on" title="On / off"></button></div>';
    h += '<p class="hint" style="margin-top:2px">On every beat of your clips: the effect starts on the beat and ends on the next one.</p>';
    h += '<div class="pcards">' + T.presets.map(function (p, i) { return '<button class="pc' + (p.path === k.preset ? ' on' : '') + '" data-i="' + i + '" style="animation-delay:' + (i * 0.025).toFixed(3) + 's"><span class="pi">✦</span>' + esc(p.name) + '</button>'; }).join('') + '</div>';
    h += lvlHTML(k.lvl) + (k.lvl === 'custom' ? '<div class="cust"><span>Strength</span><input type="range" min="20" max="300" step="5" id="t-cus" value="' + k.custom + '"><b id="t-cv">' + k.custom + '%</b></div>' : '');
    tb.innerHTML = h;
    $('t-on').onclick = function () { k.on = !k.on; if (k.on && !k.preset && T.presets[0]) k.preset = T.presets[0].path; saveT(); renderFx(); };
    tb.querySelectorAll('.pc').forEach(function (b) { b.onclick = function () { var p = T.presets[+b.getAttribute('data-i')]; if (k.preset === p.path && k.on) { k.on = false; } else { k.preset = p.path; k.on = true; } saveT(); renderFx(); }; });
    lvlBind(tb, function (l) { k.lvl = l; saveT(); renderFx(); });
    if ($('t-cus')) $('t-cus').oninput = function () { k.custom = +this.value; $('t-cv').textContent = k.custom + '%'; saveT(); tb.querySelector('.big').firstChild.nodeValue = k.custom + '%'; };
  }
  function lvlHTML(l) { return '<div class="lvls">' + ['gentle', 'normal', 'extreme', 'custom'].map(function (x) { return '<button data-l="' + x + '" class="' + (x === l ? 'on' : '') + '">' + (x === 'custom' ? '✎ Custom' : x.charAt(0).toUpperCase() + x.slice(1)) + '</button>'; }).join('') + '</div>'; }
  function lvlBind(tb, fn) { tb.querySelectorAll('.lvls button').forEach(function (b) { b.onclick = function () { fn(b.getAttribute('data-l')); }; }); }
  function renderSpeed(tb) {
    var v = speedPct();
    var h = '<div class="tbh"><div class="big">' + v + '%<small>on the beat</small></div><div class="sp"></div><button class="tog' + (S.speed.on ? ' on' : '') + '" id="s-on" title="On / off"></button></div>';
    h += '<svg class="graph" id="s-graph" viewBox="0 0 320 120" preserveAspectRatio="none"></svg>';
    h += '<p class="hint" style="margin-top:0">Fast on each beat, slow in between (only on ⚡ Velo clips). Your clip keeps its length.</p>';
    h += lvlHTML(S.speed.lvl) + (S.speed.lvl === 'custom' ? '<div class="cust"><span>Speed on the beat</span><input type="range" min="110" max="400" step="5" id="s-cus" value="' + S.speed.custom + '"><b id="s-cv">' + S.speed.custom + '%</b></div>' : '');
    tb.innerHTML = h; drawSpeed();
    $('s-on').onclick = function () { S.speed.on = !S.speed.on; store('speed', S.speed); renderFx(); };
    lvlBind(tb, function (l) { S.speed.lvl = l; store('speed', S.speed); renderFx(); });
    if ($('s-cus')) $('s-cus').oninput = function () { S.speed.custom = +this.value; $('s-cv').textContent = this.value + '%'; tb.querySelector('.big').firstChild.nodeValue = this.value + '%'; store('speed', S.speed); drawSpeed(); };
  }
  function drawSpeed() {
    var g = $('s-graph'); if (!g) return;
    var v = speedPct() / 100, W = 320, H = 120, y = function (s) { return H - 12 - Math.min(3.2, s) / 3.2 * (H - 24); };
    /* vitesse au beat = v, au milieu plus lente : la moyenne reste à 100 % */
    var low = Math.max(0.12, 1 - (v - 1) * 0.55), pts = [];
    for (var i = 0; i <= 40; i++) { var u = i / 40, w = Math.pow(Math.cos(Math.PI * u), 2); pts.push([12 + u * (W - 24), y(low + (v - low) * Math.pow(w, 1.6))]); }
    var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
    var grid = [0, 1, 2, 3].map(function (s) { return '<line x1="12" x2="' + (W - 12) + '" y1="' + y(s) + '" y2="' + y(s) + '" stroke="rgba(255,255,255,' + (s === 1 ? '.35" stroke-dasharray="4 4' : '.08') + '"/><text x="0" y="' + (y(s) + 3) + '" font-size="8" fill="rgba(255,255,255,.45)">' + (s * 100) + '%</text>'; }).join('');
    g.innerHTML = '<defs><linearGradient id="sg" x1="0" x2="1"><stop offset="0" stop-color="#D7FFC1"/><stop offset="1" stop-color="#FF8FC0"/></linearGradient></defs>' + grid +
      '<path d="' + d + '" fill="none" stroke="url(#sg)" stroke-width="3" stroke-linecap="round"/>' +
      [pts[0], pts[20], pts[40]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#fff" stroke="#FF8FC0" stroke-width="2.5"/>'; }).join('') +
      '<text x="12" y="118" font-size="9" fill="rgba(255,255,255,.55)">beat</text><text x="' + (W / 2 - 18) + '" y="118" font-size="9" fill="rgba(255,255,255,.55)">between</text><text x="' + (W - 58) + '" y="118" font-size="9" fill="rgba(255,255,255,.55)">next beat</text>';
  }
  $('pick-folder').onclick = function () {
    jsx('cp_pickFolder').then(function (r) { if (!r || !r.ok || !r.folder) return; S.folder = r.folder; store('folder', S.folder); S._sig = null; scanFolder(); renderFx(); toast('📁 Presets folder: ' + S.folder.replace(/\\/g, '/').split('/').pop()); });
  };

  /* ---------------- finitions ---------------- */
  function renderFin() {
    var F = S.fin, h = '';
    function pick(kind, icon, title, sub) {
      var L = S.fins[kind] || [];
      h += '<div class="fin"><span class="fi">' + icon + '</span><div class="ft"><b>' + title + '</b><p>' + (L.length ? sub : 'Add a sub-folder named “' + (kind === 'coloring' ? 'Colour' : kind === 'panning' ? 'Panning' : 'Loop') + '” in your presets folder') + '</p></div><button class="tog' + (F[kind] ? ' on' : '') + '" data-k="' + kind + '"></button></div>';
      if (L.length) h += '<div class="finx"><div class="pcards" style="margin-top:0">' + L.map(function (p, i) { return '<button class="pc' + (F[kind] === p.path ? ' on' : '') + '" data-k="' + kind + '" data-i="' + i + '">' + esc(p.name) + '</button>'; }).join('') + '</div></div>';
    }
    pick('coloring', '🎨', 'Colour', 'One look on the whole edit');
    pick('panning', '↔', 'Panning', 'On the whole edit');
    pick('loop', '🔁', 'Loop effect', 'So the end flows into the start');
    h += '<div class="fin"><span class="fi">💨</span><div class="ft"><b>Motion blur</b><p>On every clip and effect</p></div><button class="tog' + (F.mblur ? ' on' : '') + '" data-x="mblur"></button></div>';
    h += '<div class="fin"><span class="fi">✍</span><div class="ft"><b>Outro with your name</b><p>Your name fades in and out at the end</p></div><button class="tog' + (F.outro ? ' on' : '') + '" data-x="outro"></button></div>';
    if (F.outro) h += '<div class="finx"><input type="text" id="f-name" maxlength="40" placeholder="Your name" value="' + esc(F.name || '') + '"></div>';
    h += '<div class="fin"><span class="fi">♪</span><div class="ft"><b>Song outro</b><p>The music fades out at the end</p></div><button class="tog' + (F.song ? ' on' : '') + '" data-x="song"></button></div>';
    $('fin-list').innerHTML = h;
    var sv = function () { store('fin', F); };
    $('fin-list').querySelectorAll('.tog[data-k]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-k'), L = S.fins[k] || []; F[k] = F[k] ? '' : (L[0] ? L[0].path : ''); sv(); renderFin(); }; });
    $('fin-list').querySelectorAll('.pc[data-k]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-k'), p = S.fins[k][+b.getAttribute('data-i')]; F[k] = F[k] === p.path ? '' : p.path; sv(); renderFin(); }; });
    $('fin-list').querySelectorAll('.tog[data-x]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-x'); F[k] = !F[k]; sv(); renderFin(); }; });
    if ($('f-name')) $('f-name').oninput = function () { F.name = this.value; sv(); };
  }

  /* ---------------- pages + gros bouton ---------------- */
  var GO = { fx: '✦ Add the effects', fin: '🎨 Add the final touches', exp: '⇪ Send to the render queue' };
  function setPage(p) {
    S.page = p;
    document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-p') === p); });
    document.querySelectorAll('.page').forEach(function (s) { s.classList.toggle('on', s.id === 'pg-' + p); });
    $('go').textContent = GO[p]; window.scrollTo(0, 0);
  }
  document.querySelectorAll('#nav button').forEach(function (b) { b.onclick = function () { setPage(b.getAttribute('data-p')); }; });

  function buildPlan() {
    var fps = (S.comp && S.comp.fps) || 30, sp = speedPct() / 100;
    var tabs = S.tabs.filter(function (t) { var k = tcfg(t.id); return k.on && k.preset; });
    var sel = Object.keys(S.sel).map(Number), dirs = ['left', 'right', 'up', 'down'];
    var clips = S.clips.map(function (c, ci) {
      if (sel.length && !S.sel[ci]) return null;
      var B = clipBeats(c), mv = moveOf(c), pr = [];
      tabs.forEach(function (t) {
        var k = tcfg(t.id), p = t.presets.filter(function (x) { return x.path === k.preset; })[0], amt = k.lvl === 'custom' ? k.custom / 100 : AMT[k.lvl];
        if (mv === 'soft') amt *= 0.75;
        B.forEach(function (b, bi) { pr.push({ t: b, path: p.path, name: p.name, offset: 0, mode: 'adjust', stretch: true, amt: amt, beatNo: bi + 1 }); });
      });
      if (mv === 'slides') {
        var d = Math.min(0.4, (c.outPoint - c.inPoint) / 2), dir = dirs[ci % 2], base = (window.CPUpdate && cep ? CPUpdate.extDir() : '.') + '/presets/transitions/pris slide ';
        pr.push({ t: c.inPoint, t1e: c.inPoint + d, path: base + dir + ' in.ffx', name: 'slide ' + dir + ' in', mode: 'clip', stretch: true, noPeak: true });
        pr.push({ t: c.outPoint - d, t1e: c.outPoint, path: base + (ci % 2 ? 'left' : 'right') + ' out.ffx', name: 'slide out', mode: 'clip', stretch: true, noPeak: true });
      }
      return { ref: { index: c.index, name: c.name }, beats: B, presets: pr, skipVelo: !(S.speed.on && mv === 'velo'), zoom: null, solids: [], faceTimes: [], faceTrack: null };
    }).filter(Boolean);
    var v = Math.max(1.05, sp);
    return { style: { velo: S.speed.on ? { v: v, p: Math.max(10, Math.min(40, 40 - (v - 1) * 15)) } : null, zoom: null, center: 'mid', blur: 0, fade: 0 }, clips: clips, fxFollow: false };
  }
  function busy(on, txt) { var b = $('go'); b.disabled = on; b.classList.toggle('busy', on); if (txt) b.textContent = txt; status(on ? 'Working…' : 'Ready', on); }
  $('go').onclick = function () {
    if (S.page === 'fx') {
      busy(true, '◌ Reading your comp…');
      scan(false).then(function (ok) {
        if (!ok) return busy(false, GO.fx);
        if (!S.clips.length) { busy(false, GO.fx); return toast('No clips in the open comp.', true); }
        if (!S.beats.length) { busy(false, GO.fx); return toast('No beats yet: mark them or let Carlly find them.', true); }
        var plan = buildPlan();
        if (!plan.clips.length) { busy(false, GO.fx); return toast('Nothing to do.', true); }
        busy(true, '◌ Adding the effects…');
        var t0 = Date.now();
        jsx('cp_apply', plan).then(function (r) {
          busy(false, GO.fx);
          if (!r.ok) return toast(r.err || 'Something went wrong.', true);
          var n = 0; plan.clips.forEach(function (c) { n += c.presets.length; });
          $('d-title').textContent = '✓ Effects added';
          $('d-txt').textContent = r.clips + ' clip(s) · ' + S.beats.length + ' beats · ' + n + ' effect(s) on the beats' + (r.velo ? ' · ⚡ speed on ' + r.velo + ' beat(s)' : '') + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + 's.' + (r.missing && r.missing.length ? ' Not found: ' + r.missing.join(', ') : '') + (r.errs && r.errs.length ? ' ⚠ ' + r.errs.slice(0, 3).join(' · ') : '');
          $('done').className = 'done show';
          S.sel = {}; renderClips();
        });
      });
    } else if (S.page === 'fin') {
      var F = S.fin; busy(true, '◌ Adding the final touches…');
      var done = [];
      jsx('cp_finSet', { kind: 'coloring', path: F.coloring || null }).then(function () { if (F.coloring) done.push('colour'); return jsx('cp_finSet', { kind: 'panning', path: F.panning || null }); })
        .then(function () { if (F.panning) done.push('panning'); return jsx('cp_finSet', { kind: 'loop', path: F.loop || null }); })
        .then(function () { if (F.loop) done.push('loop'); return jsx('cp_mblur', { on: !!F.mblur }); })
        .then(function () { if (F.mblur) done.push('motion blur'); return jsx('cp_outro', { on: !!F.outro, text: F.name || '', dur: 1.6 }); })
        .then(function () { if (F.outro && F.name) done.push('outro'); return jsx('cp_songFade', { on: !!F.song, dur: 1.5 }); })
        .then(function () { if (F.song) done.push('song outro'); busy(false, GO.fin); toast('✓ Final touches: ' + (done.join(', ') || 'nothing turned on')); setPage('exp'); });
    } else {
      jsx('cp_export').then(function (r) { if (!r.ok) return toast(r.err, true); toast('⇪ “' + r.comp + '” is in the render queue: pick the file, then Render ✦'); });
    }
  };
  $('d-ok').onclick = function () { $('done').className = 'done'; setPage('fin'); };
  $('d-take').onclick = function () { jsx('cp_takeBack').then(function (r) { $('done').className = 'done'; if (!r.ok) return toast(r.err, true); toast('↺ Taken back (' + r.count + ' items)'); }); };

  /* ---------------- mises à jour (un clic, sans rouvrir) ---------------- */
  var INSTALLING = false;
  function loadHost() { var d = CPUpdate.extDir(); if (d) cep.evalScript('$.evalFile(new File("' + d.replace(/\\/g, '/') + '/jsx/host.jsx"))', function () { }); }
  function doInstall(info) {
    if (INSTALLING) return; INSTALLING = true; status('Updating…', true);
    CPUpdate.install(info, function (i, n) { $('ver').textContent = i + '/' + n; }).then(function () {
      toast('✓ Updated to v' + info.remote.version + '. Reloading…'); loadHost();
      setTimeout(function () { location.replace(location.pathname + '?u=' + Date.now()); }, 1200);
    }).catch(function (e) { INSTALLING = false; status('Ready'); toast('Update failed: ' + e.message, true); });
  }
  var UPD = null;
  function checkUpdate(manual) {
    $('ver').textContent = UPD ? 'Update to v' + UPD.remote.version : 'v' + CPUpdate.local().version;
    if (!cep) { if (manual) toast('✓ You have the latest version'); return; }
    if (manual) { status('Checking…', true); $('ver').textContent = 'Checking…'; }
    CPUpdate.check().then(function (info) {
      if (manual) status('Ready');
      if (!info.available) { UPD = null; $('upd').className = 'pill'; $('ver').textContent = 'v' + info.local.version; if (manual) toast('✓ You have the latest version (v' + info.local.version + ')'); return; }
      UPD = info; $('upd').className = 'pill new'; $('ver').textContent = '✦ Update to v' + info.remote.version;
      $('upd').title = (info.remote.notes || '') + ' · click to install now';
      /* clic sur le bouton = la mise à jour s'installe tout de suite, le panneau se recharge tout seul */
      if (manual) doInstall(info);
    }).catch(function () { if (manual) { status('Ready'); $('ver').textContent = 'v' + CPUpdate.local().version; toast('Can’t reach the update server.', true); } });
  }
  $('upd').onclick = function () { if (UPD) return doInstall(UPD); checkUpdate(true); };

  /* ---------------- départ ---------------- */
  renderBeats(); scanFolder(); renderFx(); renderFin(); setPage('fx');
  if (cep) { scan(true); setTimeout(function () { checkUpdate(false); }, 1500); setInterval(function () { checkUpdate(false); }, 120000); }
  else { S.folder = S.folder || ''; }
  setInterval(scanFolder, 4000);
  window.addEventListener('focus', function () { if (S.comp) scan(true); });
  window.addEventListener('resize', drawWave);
  window.CAApp = { S: S, jsx: jsx, scan: scan };
})();
