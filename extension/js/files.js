/* Carlly - Pris | onglet Files : audios, scenepacks (scp), sfx — un dossier chacun, aperçus, 1 clic = importé */
(function () {
  var A = window.CPApp, $ = function (id) { return document.getElementById(id); };
  var KINDS = [
    ['audio', 'Audios', /\.(mp3|wav|m4a|aac|aif|aiff|ogg|flac)$/i, 'Your songs'],
    ['scp', 'SCP', /\.(mp4|mov|m4v|webm|avi|mkv)$/i, 'Your scenepacks'],
    ['sfx', 'SFX', /\.(mp3|wav|m4a|aac|aif|aiff|ogg|flac)$/i, 'Your sounds']
  ];
  var SREQ = {}, WREQ = {};
  var dirs = A.load('filesDir', { audio: '', scp: '', sfx: '' }), lists = { audio: [], scp: [], sfx: [] };
  var waves = A.load('waves', {}), open = A.load('filesOpen', { audio: true, scp: true, sfx: true });
  var fs = window.cep && window.cep.fs;

  function scan(dir, rx, depth, out, base) {
    var r = fs.readdir(dir); if (r.err) return out;
    r.data.forEach(function (n) {
      if (n.charAt(0) === '.') return;
      var p = dir + '/' + n;
      if (rx.test(n)) out.push({ name: n.replace(rx, ''), path: p, sub: base || '' });
      else if (depth < 3) { var st = fs.stat(p); if (!st.err && st.data.isDirectory()) scan(p, rx, depth + 1, out, base ? base + ' / ' + n : n); }
    });
    return out;
  }
  function refresh(k) {
    var d = dirs[k], K = KINDS.filter(function (x) { return x[0] === k; })[0], list = [];
    if (d && A.cep && fs && !fs.stat(d).err) list = scan(d.replace(/\\/g, '/'), K[2], 0, []);
    else if (d && !A.cep) list = (k === 'scp' ? ['Scene 01', 'Scene 02', 'Scene 03', 'Scene 04'] : k === 'audio' ? ['up all night', 'silly watch', 'crazy'] : ['whoosh', 'impact', 'riser', 'click']).map(function (n) { return { name: n, path: d + '/' + n + (k === 'scp' ? '.mp4' : '.mp3'), sub: '' }; });
    list.sort(function (a, b) { return (a.sub + a.name).toLowerCase() < (b.sub + b.name).toLowerCase() ? -1 : 1; });
    var sig = list.map(function (p) { return p.path; }).join('|'), old = lists[k].map(function (p) { return p.path; }).join('|');
    lists[k] = list; return sig !== old;
  }

  /* ---- vague audio (vert → rose) ---- */
  var NB = 56;
  function fakePeaks(path) { var h = A.hashStr(path), x = parseInt(h, 36) || 7, o = []; for (var i = 0; i < NB; i++) { x = (x * 9301 + 49297) % 233280; var env = Math.pow(Math.sin(Math.PI * (i + .5) / NB), .6); o.push(+(0.12 + env * (x / 233280) * 0.88).toFixed(3)); } return o; }
  function waveSVG(pk) {
    var W = 220, H = 64, bw = W / NB, s = '';
    for (var i = 0; i < NB; i++) {
      var v = pk ? pk[i] : 0.06, h = Math.max(2.4, v * (H - 8)), x = i * bw + bw * 0.28;
      s += '<rect x="' + x.toFixed(2) + '" y="' + (H / 2 - h / 2).toFixed(2) + '" width="' + (bw * 0.44).toFixed(2) + '" height="' + h.toFixed(2) + '" rx="' + (bw * 0.22).toFixed(2) + '"/>';
    }
    return '<svg class="wv' + (pk ? '' : ' wait') + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><g fill="url(#wgrad)" filter="url(#wglow)">' + s + '</g></svg>';
  }
  var AC = null, busy = false, queue = [];
  function decode(p) {
    return new Promise(function (res) {
      try {
        var r = fs.readFile(p.path, window.cep.encoding.Base64); if (r.err) return res(null);
        var bin = atob(r.data), buf = new ArrayBuffer(bin.length), u = new Uint8Array(buf);
        for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        AC = AC || new (window.AudioContext || window.webkitAudioContext)();
        AC.decodeAudioData(buf, function (ab) {
          var ch = ab.getChannelData(0), seg = Math.floor(ch.length / NB), pk = [], mx = 0;
          for (var b = 0; b < NB; b++) { var sum = 0, n = 0; for (var j = b * seg; j < (b + 1) * seg; j += 64) { sum += ch[j] * ch[j]; n++; } var v = Math.sqrt(sum / Math.max(1, n)); pk.push(v); if (v > mx) mx = v; }
          res(pk.map(function (v) { return +(mx ? Math.pow(v / mx, .8) : 0).toFixed(3); }));
        }, function () { res(null); });
      } catch (e) { res(null); }
    });
  }
  function pump() {
    if (busy || !queue.length) return;
    var p = queue.shift(); if (waves[p.path]) return pump();
    busy = true;
    (A.cep ? decode(p) : Promise.resolve(fakePeaks(p.path))).then(function (pk) {
      busy = false; waves[p.path] = pk || 'x'; delete WREQ[p.path]; A.store('waves', waves);
      var el = document.querySelector('.fl[data-p="' + cssq(p.path) + '"] .wbox'); if (el) el.innerHTML = waveSVG(pk || fakePeaks(p.path));
      var wb = document.querySelector('.fl[data-p="' + cssq(p.path) + '"] .wvbtn'); if (wb) { wb.textContent = '⟳'; wb.title = 'Redo the wave'; }
      setTimeout(pump, 30);
    });
  }
  function cssq(s) { return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"'); }

  /* ---- écoute ---- */
  var player = null, playing = '';
  function play(path, btn) {
    if (player) { player.pause(); player = null; }
    document.querySelectorAll('.fplay.on').forEach(function (b) { b.classList.remove('on'); b.textContent = '▶'; });
    if (playing === path) { playing = ''; return; }
    playing = path; player = new Audio(A.vidSrc(path)); player.play().catch(function () { });
    btn.classList.add('on'); btn.textContent = '❚❚';
    player.onended = function () { btn.classList.remove('on'); btn.textContent = '▶'; playing = ''; };
  }


  /* ---- aperçus des scenepacks : images rendues par After Effects, en boucle ---- */
  var scpPrev = A.load('scpPrev', {}), scpQueue = [], scpBusy = false, SF = 0;
  function frameSrc(sp, i) { return A.vidSrc(sp.dir + '/f' + i + '.png') + '?v=' + (sp.v || 0); }
  setInterval(function () {
    if (!document.body.classList.contains('tab-files')) return;
    SF++;
    document.querySelectorAll('#files-body .spimg').forEach(function (im) {
      var n = +im.getAttribute('data-n'); if (!n) return;
      im.src = A.vidSrc(im.getAttribute('data-dir') + '/f' + (SF % n) + '.png') + '?v=' + im.getAttribute('data-v');
    });
  }, 1000 / 6);
  function waitAll(dir, n, ms) {
    return new Promise(function (res, rej) {
      var t = Date.now();
      (function loop() {
        for (var q = 0; q < n; q++) if (fs.stat(dir + '/f' + q + '.png').err) { if (Date.now() - t > ms) return rej(new Error('timed out')); return setTimeout(loop, 100); }
        res();
      })();
    });
  }
  function scpPump() {
    if (scpBusy || !scpQueue.length || !A.cep) return;
    var p = scpQueue.shift(); if (scpPrev[p.path] || thumbOf(p.path)) return scpPump();
    scpBusy = true;
    var dir = (CPUpdate.sysPath('userData') + '/Carlly-Pris/scp/' + A.hashStr(p.path)).replace(/\\/g, '/'), n = 12;
    A.jsx('cp_scpPrev', { path: p.path, dir: dir, n: n }).then(function (r) {
      if (!r.ok) throw new Error(r.err);
      return waitAll(dir, n, 20000);
    }).then(function () { return new Promise(function (r) { setTimeout(r, 200); }); }).then(function () {
      scpPrev[p.path] = { dir: dir, n: n, v: Date.now() }; delete SREQ[p.path];
    }, function (e) { scpPrev[p.path] = { dir: dir, n: 0, v: 0, err: String(e && e.message || e).slice(0, 120), at: Date.now() }; }).then(function () {
      A.store('scpPrev', scpPrev); return A.jsx('cp_scpEnd');
    }).then(function () {
      scpBusy = false;
      var card = document.querySelector('.scard[data-p="' + cssq(p.path) + '"]'), el = card && card.querySelector('.thumb'), sp = scpPrev[p.path];
      if (el && sp.n) { var im = document.createElement('img'); im.className = 'spimg'; im.setAttribute('data-dir', sp.dir); im.setAttribute('data-n', sp.n); im.setAttribute('data-v', sp.v); im.src = frameSrc(sp, 0); el.appendChild(im); }
      else if (el) {
        /* secours : le panneau lit la vidéo lui-même */
        var v = document.createElement('video'); v.className = 'pvvid'; v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.src = A.vidSrc(p.path);
        v.onerror = function () { var b = card.querySelector('.cbody'); if (b && sp.err) b.insertAdjacentHTML('beforeend', '<div class="csub perr">⚠ ' + A.esc(sp.err) + '</div>'); v.remove(); };
        el.appendChild(v);
      }
      scpPump();
    });
  }

  /* ---- miniatures du système : comme dans tes dossiers ---- */
  var thumbQueue = [], thumbBusy = false, thumbTried = {};
  function thumbDir() { return (CPUpdate.sysPath('userData') + '/Carlly-Pris/thumbs').replace(/\\/g, '/'); }
  function thumbPath(src) { return thumbDir() + '/' + A.hashStr(src) + '.png'; }
  function thumbOf(src) { if (!A.cep || !fs) return null; var t = thumbPath(src); return fs.stat(t).err ? null : A.vidSrc(t) + '?v=1'; }
  function makeThumbs() {
    var todo = thumbQueue.filter(function (p) { return !thumbTried[p.path]; }); thumbQueue = [];
    /* les images rendues par After Effects marchent : plus besoin de passer par Windows (fenêtre noire) */
    if (true || !A.cep || !fs || !todo.length || thumbBusy) { scpPump(); return; }
    thumbBusy = true; todo.forEach(function (p) { thumbTried[p.path] = 1; });
    var dir = thumbDir(); fs.makedir(dir);
    var win = navigator.platform.indexOf('Win') === 0, ps1 = CPUpdate.extDir() + '/tools/thumbs.ps1', list = dir + '/todo.txt';
    var items = todo.map(function (p) { return [p.path.replace(/\//g, win ? '\\' : '/'), thumbPath(p.path).replace(/\//g, win ? '\\' : '/')]; });
    if (win) fs.writeFile(list, '﻿' + items.map(function (x) { return x[0] + '|' + x[1]; }).join('\r\n'));
    A.jsx('cp_thumbs', { ps1: ps1, list: list, items: items }).then(function () {
      thumbBusy = false;
      todo.forEach(function (p) {
        var th = thumbOf(p.path), card = document.querySelector('.scard[data-p="' + cssq(p.path) + '"] .thumb');
        if (th && card) { card.querySelectorAll('.spimg,.pvvid').forEach(function (x) { x.remove(); }); var im = document.createElement('img'); im.className = 'spimg th'; im.src = th; card.appendChild(im); }
        else if (!th && !scpPrev[p.path] && SREQ[p.path]) scpQueue.push(p);
      });
      scpPump();
    });
  }
  function render() {
    var h = '<div class="fhint">Tap a file: it lands in your comp, <b>at the playhead</b>. A song starts at 0 and sets the comp length (no comp open? one is created).</div>';
    KINDS.forEach(function (K) {
      var k = K[0], list = lists[k], op = open[k] !== false;
      h += '<div class="fbox' + (op ? ' open' : '') + '" data-k="' + k + '"><div class="fbh"><b>' + K[1] + '</b><span>' + (dirs[k] ? list.length + ' file' + (list.length > 1 ? 's' : '') : K[3]) + '</span>' +
        '<button class="chip' + (dirs[k] ? ' ghost' : ' first') + '" data-dir="' + k + '">' + (dirs[k] ? 'Change folder' : '📁 Choose my folder') + '</button><i class="fchev">⌄</i></div><div class="fbb">';
      if (!dirs[k]) h += '<div class="empty">' + K[3] + ': choose your folder, everything in it will show up here.</div>';
      else if (!list.length) h += '<div class="empty">Nothing in this folder.</div>';
      else if (k === 'scp') {
        h += '<div class="cards fcards">';
        list.forEach(function (p) {
          var sp = scpPrev[p.path], ok = sp && sp.n > 0, th = thumbOf(p.path);
          h += '<div class="card fl scard" data-k="' + k + '" data-p="' + A.esc(p.path) + '"><div class="thumb has"><span class="vinit"><span class="tname">' + A.esc(p.name) + '</span></span>' +
            (th ? '<img class="spimg th" src="' + th + '">' : ok ? '<img class="spimg" data-dir="' + A.esc(sp.dir) + '" data-n="' + sp.n + '" data-v="' + sp.v + '" src="' + frameSrc(sp, 0) + '">' : '') +
            '<button class="pvbtn" data-sp="' + A.esc(p.path) + '" title="' + (ok ? 'Redo the preview' : 'Make the preview') + '">' + (ok ? '⟳' : '🎞') + '</button>' +
            '</div><div class="cbody"><div class="cname">' + A.esc(p.name) + '</div>' + (p.sub ? '<div class="csub">' + A.esc(p.sub) + '</div>' : '') +
            (sp && sp.err ? '<div class="csub perr">⚠ ' + A.esc(sp.err) + '</div>' : '') + '</div></div>';
          if (SREQ[p.path] && !sp) scpQueue.push(p);
        });
        h += '</div>';
      } else {
        list.forEach(function (p) {
          var pk = waves[p.path]; if (pk === 'x') pk = fakePeaks(p.path);
          h += '<div class="fl arow" data-k="' + k + '" data-p="' + A.esc(p.path) + '"><button class="fplay" data-play="' + A.esc(p.path) + '">' + (playing === p.path ? '❚❚' : '▶') + '</button>' +
            '<div class="ainfo"><div class="aname">' + A.esc(p.name) + '<button class="wvbtn" data-wv="' + A.esc(p.path) + '" title="' + (pk ? 'Redo the wave' : 'Make the wave') + '">' + (pk ? '⟳' : '〰') + '</button></div>' + (p.sub ? '<div class="csub">' + A.esc(p.sub) + '</div>' : '') + '<div class="wbox">' + waveSVG(pk || null) + '</div></div><span class="aadd">＋</span></div>';
          if (!pk && WREQ[p.path]) queue.push(p);
        });
      }
      h += '</div></div>';
    });
    $('files-body').innerHTML = h;
    document.querySelectorAll('#files-body [data-dir]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); var k = b.getAttribute('data-dir');
        A.jsx('cp_pickFolder').then(function (r) { if (!r || !r.ok) return; dirs[k] = r.folder; A.store('filesDir', dirs); refresh(k); render(); }); };
    });
    document.querySelectorAll('#files-body .fbh').forEach(function (hd) {
      hd.onclick = function () { var k = hd.parentNode.getAttribute('data-k'); open[k] = !(open[k] !== false); A.store('filesOpen', open); hd.parentNode.classList.toggle('open', open[k]); if (open[k] && window.CPAnim) CPAnim(hd.parentNode); };
    });
    document.querySelectorAll('#files-body [data-sp]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); var pth = b.getAttribute('data-sp'); delete scpPrev[pth]; A.store('scpPrev', scpPrev); SREQ[pth] = 1; render(); A.toast('🎞 Making the preview…'); };
    });
    document.querySelectorAll('#files-body [data-wv]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); var pth = b.getAttribute('data-wv'); delete waves[pth]; A.store('waves', waves); WREQ[pth] = 1; render(); };
    });
    document.querySelectorAll('#files-body .fplay').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); play(b.getAttribute('data-play'), b); }; });
    document.querySelectorAll('#files-body .fl').forEach(function (el) {
      el.onclick = function () {
        var k = el.getAttribute('data-k'), path = el.getAttribute('data-p');
        el.classList.add('busy');
        A.jsx('cp_importFile', { path: path, kind: k, nc: A.newComp ? A.newComp() : null }).then(function (r) {
          el.classList.remove('busy');
          if (!r.ok) return A.toast(r.err, true);
          if (k === 'audio') { if (A.scan) setTimeout(A.scan, 300); return A.toast(r.made ? '✦ New comp “' + r.made + '” with your song (' + Math.round(r.dur) + ' s)' : '✦ Song added · comp set to ' + Math.round(r.dur) + ' s'); }
          el.classList.add('done'); setTimeout(function () { el.classList.remove('done'); }, 900);
          A.toast('✦ ' + (r.name || '') + ' added to your comp');
        });
      };
    });
    makeThumbs();
    pump();
  }
  KINDS.forEach(function (K) { refresh(K[0]); });
  /* surveille les dossiers : un nouveau fichier = son aperçu se fait tout seul, même si l'onglet n'est pas ouvert */
  function queueMissing() {
    lists.scp.forEach(function (p) { if (SREQ[p.path] && !scpPrev[p.path] && scpQueue.indexOf(p) < 0) scpQueue.push(p); });
    lists.audio.concat(lists.sfx).forEach(function (p) { if (WREQ[p.path] && !waves[p.path] && queue.indexOf(p) < 0) queue.push(p); });
    scpPump(); pump();
  }
  setInterval(function () {
    var ch = false; KINDS.forEach(function (K) { if (refresh(K[0])) ch = true; });
    var failed = false; for (var k in scpPrev) if (scpPrev[k] && !scpPrev[k].n && Date.now() - (scpPrev[k].at || 0) > 30000) failed = true;
    if (failed) retryFailed();
    if (!ch && !failed) return;
    if (document.body.classList.contains('tab-files')) render(); else queueMissing();
  }, 3000);
  function retryFailed() { var ch = false; for (var k in scpPrev) if (scpPrev[k] && !scpPrev[k].n && Date.now() - (scpPrev[k].at || 0) > 30000) { delete scpPrev[k]; ch = true; } if (ch) A.store('scpPrev', scpPrev); }
  window.CPFiles = { show: function () { retryFailed(); KINDS.forEach(function (K) { refresh(K[0]); }); render(); } };
})();
