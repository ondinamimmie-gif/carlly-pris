/* Carlly Auto | le panneau */
(function () {
  var cep = window.__adobe_cep__, fs = window.cep && window.cep.fs, $ = function (i) { return document.getElementById(i); };
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem('ca.' + k)); return v === null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('ca.' + k, JSON.stringify(v)); } catch (e) { } }
  var S = { dir: load('dir', ''), on: load('on', {}), sens: load('sens', 'beat'), mode: load('mode', 'all'), pick: load('pick', { sig: '', m: {} }), auto: load('auto', {}), tab: '', scan: null, fx: [], beats: [], busy: false, src: '' };
  var DEMO = window.CA_DEMO || {}, info = {}, note = null, noteT = 0;

  /* ---- After Effects ---- */
  function host(cb) { cep.evalScript('$.evalFile(new File("' + CAUpdate.sys('extension') + '/jsx/host.jsx"))', cb || function () { }); }
  function ae(fn, a) {
    if (!cep) return Promise.resolve(DEMO[fn] ? DEMO[fn](a) : { ok: true });
    var code = fn + '(' + (a === undefined ? '' : '"' + encodeURIComponent(JSON.stringify(a)).replace(/'/g, '%27') + '"') + ')';
    return new Promise(function (ok) {
      cep.evalScript(code, function (r) {
        try { return ok(JSON.parse(r)); } catch (e) { }
        host(function () { cep.evalScript(code, function (q) { try { ok(JSON.parse(q)); } catch (e) { ok({ ok: false, err: 'After Effects did not answer. Close any open window in it, then try again.' }); } }); });
      });
    });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function url(p) { return 'file:///' + p.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:'); }
  function pl(n, w) { return n + ' ' + w + (n > 1 ? 's' : ''); }
  function say(t, bad, ms) { note = { t: t, bad: bad }; clearTimeout(noteT); noteT = setTimeout(function () { note = null; dock(); }, ms || (bad ? 12000 : 6000)); dock(); }

  /* ---- la compo ouverte ---- */
  var scanning = false, sigScan = '';
  function scan() {
    if (S.busy || scanning) return Promise.resolve(); scanning = true;
    return ae('ca_scan').then(function (r) {
      scanning = false; if (!r.ok) return say(r.err, true);
      var g = JSON.stringify(r); if (g === sigScan) return; sigScan = g;
      S.scan = r.comp ? r : null; S.beats = []; S.src = '';
      if (S.scan) {
        var fd = 1 / r.comp.fps, seen = -1;
        r.markers.forEach(function (t) { t = Math.round(t / fd) * fd; if (t - seen > fd / 2 && t < r.comp.dur - fd / 2 && r.clips.some(function (c) { return t > c.a - 2.5 * fd && t < c.b - fd; })) { S.beats.push(t); seen = t; } });
        if (r.markers.length) { var a = S.auto[akey()] || [], h = r.markers.filter(function (t) { return a.some(function (u) { return Math.abs(u - t) < fd; }); }).length; S.src = h * 2 > r.markers.length ? 'auto' : 'mine'; }
      }
      draw();
    });
  }
  function akey() { var r = S.scan; return r.comp.id + '/' + r.comp.name + '/' + (r.audio ? r.audio.name : ''); }

  /* ---- beats ---- */
  var song = null;
  function find(sens) {
    var A = S.scan && S.scan.audio; if (!A || S.busy) return;
    if (!A.path && cep) return say("Can't find your song file.", true);
    S.sens = sens || S.sens; save('sens', S.sens); busy('Finding the beats');
    var keep = S.src === 'mine';
    setTimeout(function () {
      (cep ? CABeats.load(A.path) : Promise.resolve(DEMO.song)).then(function (s) {
        song = s;
        var k = (A.stretch || 100) / 100, t = (s.m ? CABeats.detect(s.m, s.sr, S.sens) : s.beats).map(function (x) { return A.start + x * k; }).filter(function (x) { return x >= A.a - 1e-3 && x < Math.min(A.b, S.scan.comp.dur); });
        if (!t.length) throw new Error('No clear beat in this song. Add your own markers on it.');
        S.auto = {}; S.auto[akey()] = t.map(function (x) { return +x.toFixed(4); }); save('auto', S.auto);
        return ae('ca_markers', { times: t, keep: keep }).then(function (r) { if (!r.ok) throw new Error(r.err); });
      }).then(function () { free(); return scan(); }).then(function () { say(pl(S.beats.length, 'beat') + ' marked on your song.'); }, function (e) { free(); say(e.message || String(e), true); });
    }, 60);
  }
  $('src').onclick = function (e) {
    var v = e.target.getAttribute('data-v'); if (!v || S.busy || v === S.src) return;
    if (v === 'auto') return find();
    if (S.src !== 'auto') return say('Add markers on your song in After Effects: press * on the beat.', false, 9000);
    busy('Getting your markers');
    ae('ca_markers', { restore: true }).then(function (r) { free(); if (!r.ok) return say(r.err, true); if (r.kept) { S.auto = {}; save('auto', {}); sigScan = ''; } return scan().then(function () { say(r.kept ? 'These markers are yours now. Move or delete them in After Effects.' : 'Your markers are back.'); }); });
  };
  $('sens').onclick = function (e) { var v = e.target.getAttribute('data-v'); if (v && v !== S.sens) find(v); };

  /* ---- dossier d'effets : relu tout seul ---- */
  function read(dir, sub, out, deep) {
    var r = fs.readdir(dir); if (r.err) return out;
    r.data.forEach(function (n) {
      if (n.charAt(0) === '.') return; var p = dir + '/' + n;
      if (/\.ffx$/i.test(n)) { var st = fs.stat(p); out.push({ path: p, name: n.replace(/\.ffx$/i, ''), sub: sub, at: st.err ? 0 : +new Date(st.data.mtime) || 0 }); }
      else if (deep < 4 && n.indexOf('.') < 0) { var d = fs.stat(p); if (!d.err && d.data.isDirectory()) read(p, sub || n, out, deep + 1); }
    });
    return out;
  }
  var sigFx = null;
  function folder() {
    var L = !S.dir ? [] : cep ? read(S.dir, '', [], 0) : DEMO.fx || [];
    var g = S.dir + L.map(function (p) { return p.path + p.at; }).join('|'); if (g === sigFx) return false; sigFx = g;
    L.sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }); });
    L.forEach(function (p) { var k = p.path + p.at; p.i = info[k] = info[k] || p.i || CAFfx.file(p.path); });
    S.fx = L; if (S.tab && !L.some(function (p) { return p.sub === S.tab; })) S.tab = ''; draw(); return true;
  }
  function choose() { if (S.busy) return; ae('ca_pickFolder').then(function (r) { if (!r.ok) return r.cancel || say(r.err, true); S.dir = r.folder.replace(/\\/g, '/').replace(/\/$/, ''); save('dir', S.dir); S.tab = ''; folder(); }); }
  $('folder').onclick = choose;

  /* ---- quel effet sur quel beat ---- */
  function on() { return S.fx.filter(function (p) { return S.on[p.path]; }); }
  function sig() { return S.beats.map(function (t) { return t.toFixed(2); }).join(); }
  function place(p) {
    if (S.pick.sig === sig() && S.pick.m[p.path]) return S.pick.m[p.path];
    /* Twixtor et vitesse : toujours tout le long ; les autres peuvent se relayer */
    var T = on().filter(function (q) { return q.i.kind !== 'time'; }), n = T.length, k = T.indexOf(p);
    return S.beats.map(function (_, i) { return i; }).filter(function (i) { return S.mode === 'all' || k < 0 || i % n === k; });
  }
  function setPlace(p, v) { if (S.pick.sig !== sig()) S.pick = { sig: sig(), m: {} }; S.pick.m[p.path] = v; save('pick', S.pick); }
  $('mode').onclick = function (e) { var v = e.target.getAttribute('data-v'); if (!v) return; S.mode = v; S.pick = { sig: '', m: {} }; save('mode', v); save('pick', S.pick); draw(); };

  /* ---- affichage ---- */
  function seg(id, v) { var b = $(id).children; for (var i = 0; i < b.length; i++) b[i].className = b[i].getAttribute('data-v') === v ? 'on' : ''; }
  function draw() {
    var r = S.scan;
    $('c-name').textContent = r ? r.comp.name : 'Open your comp';
    $('c-sub').textContent = !r ? 'It shows up here by itself.' : (r.clips.length ? pl(r.clips.length, r.partial ? 'selected clip' : 'clip') : 'No clips yet') + ' · ' + (r.audio ? r.audio.name : 'no song yet');
    $('beats').hidden = !(r && r.audio); $('strip').hidden = !(r && r.audio); seg('src', S.src); $('sens').hidden = S.src !== 'auto'; seg('sens', S.sens); strip();
    $('folder').textContent = S.dir ? S.dir.split('/').pop() + ' · change' : ''; $('folder').title = S.dir;
    var subs = []; S.fx.forEach(function (p) { if (p.sub && subs.indexOf(p.sub) < 0) subs.push(p.sub); }); subs.sort();
    $('tabs').hidden = !subs.length; $('tabs').innerHTML = [''].concat(subs).map(function (s) { return '<button data-s="' + esc(s) + '"' + (s === S.tab ? ' class="on"' : '') + '>' + esc(s || 'All') + '</button>'; }).join('');
    cards(); rows(); dock();
  }
  $('tabs').onclick = function (e) { var s = e.target.getAttribute('data-s'); if (s === null) return; S.tab = s; draw(); };
  function strip() {
    var c = $('strip'), r = S.scan; if (c.hidden) return;
    var w = c.clientWidth || 320, d = window.devicePixelRatio || 1, g = c.getContext('2d'), H = 44, D = r.comp.dur; c.width = w * d; c.height = H * d; g.scale(d, d);
    var ok = song && song.wave && (song.path === r.audio.path || !cep), n = Math.floor(w / 3), k = (r.audio.stretch || 100) / 100;
    for (var i = 0; i < n; i++) { var t = (i / n * D - r.audio.start) / k, v = ok ? song.wave[Math.floor(t / song.dur * song.wave.length)] || 0 : 0, h = Math.max(2, v * (H - 12)); g.fillStyle = '#3a413a'; g.fillRect(i * 3, (H - h) / 2, 2, h); }
    g.fillStyle = '#bdeaa3'; S.beats.forEach(function (t) { var x = Math.round(t / D * w); g.fillRect(x, 4, 1.5, H - 8); g.beginPath(); g.arc(x + .75, 4, 3, 0, 7); g.fill(); });
  }
  window.addEventListener('resize', strip);
  var sigCards = null;
  function cards() {
    var L = S.fx.filter(function (p) { return !S.tab || p.sub === S.tab; }), box = $('cards'), g = S.dir + L.map(function (p) { return p.path + p.at + (prevOf(p) ? 1 : 0); }).join('|');
    if (g !== sigCards) {
      sigCards = g;
      box.innerHTML = !S.dir ? '<div class="empty">Choose the folder with your .ffx presets.<br><button id="pick">Choose my folder</button></div>' : !L.length ? '<div class="empty">No .ffx preset in this folder.<br><button id="pick">Choose another folder</button></div>' :
        L.map(function (p, i) { var v = prevOf(p); return '<button class="card" style="animation-delay:' + Math.min(i, 12) * 25 + 'ms" title="' + esc(p.name) + '" data-p="' + esc(p.path) + '"><span class="pic">' + (v ? '<img data-d="' + esc(v) + '" src="' + url(v + '/f' + NP / 2 + '.png') + '">' : CAFfx.svg(p.i)) + '</span><span class="nm">' + esc(p.name) + '</span></button>'; }).join('');
      if ($('pick')) $('pick').onclick = choose;
    }
    Array.prototype.forEach.call(box.querySelectorAll('.card'), function (c) { var o = !!S.on[c.getAttribute('data-p')]; c.classList.toggle('on', o); c.setAttribute('aria-pressed', o); });
    var miss = S.fx.some(function (p) { return !prevOf(p); }); $('prev').hidden = !(miss && S.fx.length && S.scan && S.scan.clips.length); if (!S.prev) $('prev').textContent = 'See them on my clip';
  }
  $('cards').onclick = function (e) { var c = e.target.closest('.card'); if (!c || S.busy) return; var p = c.getAttribute('data-p'); if (S.on[p]) delete S.on[p]; else S.on[p] = 1; save('on', S.on); note = null; draw(); };
  function rows() {
    var L = on(), box = $('rows'), old = $('where').hidden; $('where').hidden = !L.length || !S.beats.length; if ($('where').hidden) return;
    $('mode').hidden = L.filter(function (p) { return p.i.kind !== 'time'; }).length < 2; seg('mode', S.pick.sig === sig() && Object.keys(S.pick.m).length ? '' : S.mode);
    box.innerHTML = L.map(function (p, k) { var v = place(p); return '<div class="fxr" data-k="' + k + '"' + (old ? '' : ' style="animation:none"') + '><button class="hd" title="All or none"><b>' + esc(p.name) + '</b><span>' + v.length + ' of ' + S.beats.length + '</span></button><div class="cells">' + S.beats.map(function (t, i) { return '<button data-i="' + i + '" title="' + t.toFixed(2) + ' s"' + (v.indexOf(i) >= 0 ? ' class="on"' : '') + '>' + (i + 1) + '</button>'; }).join('') + '</div></div>'; }).join('');
  }
  $('rows').onclick = function (e) {
    var r = e.target.closest('.fxr'); if (!r || S.busy) return; var L = on(), p = L[+r.getAttribute('data-k')], v = place(p).slice(), i = e.target.getAttribute('data-i');
    /* on fige les autres lignes pour ne changer que celle-ci */
    var all = L.map(place); L.forEach(function (q, k) { setPlace(q, all[k]); });
    if (i !== null) { i = +i; var x = v.indexOf(i); if (x < 0) v.push(i); else v.splice(x, 1); v.sort(function (a, b) { return a - b; }); }
    else if (e.target.closest('.hd')) v = v.length === S.beats.length ? [] : S.beats.map(function (_, i) { return i; }); else return;
    setPlace(p, v); rows(); dock();
  };

  /* ---- le bouton ---- */
  function busy(t) { S.busy = true; $('go').className = 'busy'; $('go').textContent = t; $('go').disabled = false; $('undo').hidden = true; $('msg').textContent = ''; }
  function free() { S.busy = false; sigScan = ''; dock(); }
  var done = 0;
  function dock() {
    if (S.busy) return;
    var r = S.scan, L = on(), n = L.reduce(function (a, p) { return a + place(p).length; }, 0), w = !r ? 'Open your comp in After Effects.' : !r.clips.length ? 'Put your clips in the comp.' : !S.beats.length ? (r.audio ? 'Mark the beats first.' : 'Add your song to the comp.') : !S.fx.length ? 'Choose your presets folder.' : !L.length ? 'Pick at least one effect.' : !n ? 'Pick at least one beat.' : '';
    var b = $('go'), ok = Date.now() - done < 2500; b.disabled = !!w; b.className = ok ? 'ok' : ''; b.textContent = ok ? 'Your effects are on' : r && r.has ? 'Update the effects' : 'Add the effects';
    $('msg').textContent = note ? note.t : w; $('msg').className = note && note.bad ? 'bad' : ''; $('undo').hidden = !(r && r.has);
  }
  $('go').onclick = function () {
    if (S.busy) return;
    /* la timeline est relue juste avant : rien n'est posé sur d'anciennes positions */
    scan().then(function () {
      if ($('go').disabled || S.busy || !S.scan) return;
      var items = on().map(function (p) { return { path: p.path, name: p.name, beats: place(p).map(function (i) { return S.beats[i]; }) }; }).filter(function (x) { return x.beats.length; });
      if (!items.length) return;
      var plan = { clips: S.scan.clips.map(function (c) { return { index: c.index, name: c.name }; }), beats: S.beats, items: items };
      busy('Adding your effects');
      ae('ca_apply', plan).then(function (r) {
        S.busy = false; sigScan = '';
        if (!r.ok) { dock(); say(r.err, true); return scan(); }
        if (r.placed) { done = Date.now(); setTimeout(dock, 2600); }
        return scan().then(function () {
          var bad = r.bad.concat(r.missing);
          if (bad.length) say('Skipped: ' + bad.join(', ') + '. ' + (r.bad.length ? 'The plugin it uses may not be installed.' : 'The file is gone.'), true);
          else say(pl(r.placed, 'effect') + ' placed. Ctrl+Z undoes it all.', false, 9000);
        });
      });
    });
  };
  $('undo').onclick = function () { if (S.busy) return; busy('Removing them'); ae('ca_remove').then(function (r) { free(); done = 0; if (!r.ok) say(r.err, true); scan().then(function () { if (r.ok) say('Removed. Your clips are as before.'); }); }); };

  /* ---- aperçus sur ton clip ---- */
  var NP = 12, pc = {};
  function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); }
  function pdir(p) { return CAUpdate.sys('userData') + '/CarllyAuto/previews/' + hash(p.path + p.at); }
  function prevOf(p) { if (!cep) return p.pv || null; var d = pdir(p); if (pc[d] === undefined) pc[d] = !fs.stat(d + '/ok').err; return pc[d] ? d : null; }
  $('prev').onclick = function () {
    if (S.busy || S.prev || !S.scan) return; if (!cep) return;
    var c = S.scan.clips.slice().sort(function (a, b) { return (b.b - b.a) - (a.b - a.a); })[0], T = S.fx.filter(function (p) { return !prevOf(p); }), i = 0, bad = 0; S.prev = true; busy('Making the previews');
    (function next() {
      if (i >= T.length) { S.prev = false; free(); sigCards = null; scan().then(draw); if (bad) say(pl(bad, 'preview') + ' could not be made.', true); return; }
      var p = T[i++], d = pdir(p); $('go').textContent = 'Previews ' + i + ' of ' + T.length;
      ae('ca_prevMake', { clip: { index: c.index }, path: p.path, dir: d, n: NP }).then(function (r) {
        if (!r.ok) return false;
        return new Promise(function (ok) { var t = Date.now(); (function w() { for (var k = 0; k < NP; k++) if (fs.stat(d + '/f' + k + '.png').err) return Date.now() - t > 25000 ? ok(false) : setTimeout(w, 120); setTimeout(ok, 200, true); })(); });
      }).then(function (ok) { if (ok) { fs.writeFile(d + '/ok', '1'); pc[d] = true; } else bad++; return ae('ca_prevEnd'); }).then(function () { sigCards = null; cards(); next(); });
    })();
  };
  var fr = 0; setInterval(function () { fr = (fr + 1) % NP; Array.prototype.forEach.call(document.querySelectorAll('.card.on img,.card:hover img'), function (m) { m.src = url(m.getAttribute('data-d') + '/f' + fr + '.png'); }); }, 100);

  /* ---- mises à jour ---- */
  var up = null, ver = CAUpdate.local().version, U = $('upd'); U.textContent = 'v' + ver;
  function look(tell) {
    if (!cep || S.upd) return; if (tell) U.textContent = 'Checking';
    CAUpdate.check().then(function (u) { up = u.available ? u : null; U.className = up ? 'upd new' : 'upd'; U.textContent = up ? 'Update' : tell ? 'Up to date' : 'v' + ver; U.title = up ? 'v' + u.remote.version + ': ' + u.remote.notes : 'Check for updates'; if (tell && !up) setTimeout(function () { if (!up) U.textContent = 'v' + ver; }, 2000); },
      function () { if (tell) { U.textContent = 'v' + ver; say('No internet: could not check for updates.', true); } });
  }
  U.onclick = function () {
    if (!up) return look(true); if (S.busy || S.upd) return; S.upd = true; U.textContent = 'Updating';
    CAUpdate.install(up).then(function () { save('news', { v: up.remote.version, n: up.remote.notes }); host(function () { location.reload(); }); }, function () { S.upd = false; U.textContent = 'Update'; say('The update did not go through. Try again.', true); });
  };

  /* ---- départ ---- */
  draw(); folder(); scan().then(function () { var n = load('news', null); if (n) { save('news', null); say('Updated to v' + n.v + '. ' + n.n, false, 10000); } });
  document.documentElement.addEventListener('mouseenter', function () { scan(); }); window.addEventListener('focus', function () { scan(); });
  setInterval(function () { if (!S.busy) folder(); }, 2500);
  look(); setInterval(look, 300000);
})();
