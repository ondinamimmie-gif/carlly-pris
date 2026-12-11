/* Carlly - Pris | onglet Graphs : courbes de vitesse en 1 clic (façon Flow) + mes graphs */
window.CPGraphs = (function () {
  var A = window.CPApp, $ = function (id) { return document.getElementById(id); };
  var BASE = [
    ['linear', [0, 0, 1, 1]], ['ease', [0.25, 0.1, 0.25, 1]], ['easeIn', [0.42, 0, 1, 1]], ['easeOut', [0, 0, 0.58, 1]], ['easeInOut', [0.42, 0, 0.58, 1]],
    ['sineIn', [0.12, 0, 0.39, 0]], ['sineOut', [0.61, 1, 0.88, 1]], ['sine', [0.37, 0, 0.63, 1]],
    ['quadIn', [0.11, 0, 0.5, 0]], ['quadOut', [0.5, 1, 0.89, 1]], ['quad', [0.45, 0, 0.55, 1]],
    ['cubicIn', [0.32, 0, 0.67, 0]], ['cubicOut', [0.33, 1, 0.68, 1]], ['cubic', [0.65, 0, 0.35, 1]],
    ['quartIn', [0.5, 0, 0.75, 0]], ['quartOut', [0.25, 1, 0.5, 1]], ['quart', [0.76, 0, 0.24, 1]],
    ['quintIn', [0.64, 0, 0.78, 0]], ['quintOut', [0.22, 1, 0.36, 1]], ['quint', [0.83, 0, 0.17, 1]],
    ['expoIn', [0.7, 0, 0.84, 0]], ['expoOut', [0.16, 1, 0.3, 1]], ['expo', [0.87, 0, 0.13, 1]],
    ['circIn', [0.55, 0, 1, 0.45]], ['circOut', [0, 0.55, 0.45, 1]], ['circ', [0.85, 0, 0.15, 1]],
    ['backIn', [0.36, 0, 0.66, -0.56]], ['backOut', [0.34, 1.56, 0.64, 1]], ['back', [0.68, -0.6, 0.32, 1.6]]
  ];
  var cur = A.load('gcur', [0.06, 0.58, 0.32, 0.83]), mine = A.load('graphs', []), active = null;

  /* ---------- éditeur ---------- */
  var X0 = 34, XW = 232, Y1 = 62, U = 100; /* x: 0..1 -> 34..266 ; y: v=1 à 62, v=0 à 162 */
  var px = function (x) { return X0 + x * XW; }, py = function (v) { return Y1 + (1 - v) * U; };
  var ix = function (sx) { return (sx - X0) / XW; }, iy = function (sy) { return 1 - (sy - Y1) / U; };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  function path(g, w, h, pad) {
    var lo = Math.min(0, g[1], g[3]), hi = Math.max(1, g[1], g[3]), sy = function (v) { return pad + (hi - v) / (hi - lo) * (h - 2 * pad); }, sx = function (x) { return pad + x * (w - 2 * pad); };
    return 'M' + sx(0) + ',' + sy(0) + ' C' + sx(g[0]) + ',' + sy(g[1]) + ' ' + sx(g[2]) + ',' + sy(g[3]) + ' ' + sx(1) + ',' + sy(1);
  }
  /* le fond est dessiné une fois ; pendant le glisser, on ne bouge que la courbe et les poignées (fluide) */
  var el = null, drag = -1, raf = 0;
  function build() {
    var s = '';
    for (var i = 0; i <= 4; i++) s += '<line class="grid" x1="' + px(i / 4) + '" y1="8" x2="' + px(i / 4) + '" y2="222"/>';
    for (var j = -2; j <= 6; j++) { var v = j / 4; if (py(v) > 6 && py(v) < 224) s += '<line class="grid" x1="' + X0 + '" y1="' + py(v) + '" x2="' + (X0 + XW) + '" y2="' + py(v) + '"/>'; }
    s += '<rect class="box" x="' + X0 + '" y="' + Y1 + '" width="' + XW + '" height="' + U + '"/>';
    s += '<line id="ga0" class="arm" stroke="#9DD4AA"/><line id="ga1" class="arm" stroke="#FF8FC8"/><path id="gc" class="curve"/>';
    s += '<circle id="gz0" class="hz" r="18" fill="transparent"/><circle id="gz1" class="hz" r="18" fill="transparent"/>';
    s += '<circle id="gh0" class="h" fill="#9DD4AA" r="8"/><circle id="gh1" class="h" fill="#FF8FC8" r="8"/>';
    $('gsvg').innerHTML = s;
    el = { a0: $('ga0'), a1: $('ga1'), c: $('gc'), h0: $('gh0'), h1: $('gh1'), z0: $('gz0'), z1: $('gz1') };
  }
  function set(n, o) { for (var k in o) n.setAttribute(k, o[k]); }
  function draw() {
    if (!el) build();
    var g = cur, ax = px(g[0]), ay = py(g[1]), bx = px(g[2]), by = py(g[3]);
    set(el.a0, { x1: px(0), y1: py(0), x2: ax, y2: ay }); set(el.a1, { x1: px(1), y1: py(1), x2: bx, y2: by });
    set(el.c, { d: 'M' + px(0) + ',' + py(0) + ' C' + ax + ',' + ay + ' ' + bx + ',' + by + ' ' + px(1) + ',' + py(1) });
    set(el.h0, { cx: ax, cy: ay }); set(el.h1, { cx: bx, cy: by }); set(el.z0, { cx: ax, cy: ay }); set(el.z1, { cx: bx, cy: by });
    $('g-in').value = g.map(r2).join(', ');
  }
  function setCur(g, name) { cur = g.slice(); A.store('gcur', cur); active = name || null; draw(); lib(); }
  function toSvg(ev) { var svg = $('gsvg'), pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }
  (function bind() {
    var svg = $('gsvg');
    svg.addEventListener('pointerdown', function (e) {
      var p = toSvg(e), d0 = Math.hypot(p.x - px(cur[0]), p.y - py(cur[1])), d1 = Math.hypot(p.x - px(cur[2]), p.y - py(cur[3]));
      drag = d0 <= d1 ? 0 : 1;
      if (Math.min(d0, d1) > 40) { drag = -1; return; }
      svg.setPointerCapture(e.pointerId); svg.classList.add('dragging'); e.preventDefault(); move(e);
    });
    function move(e) {
      if (drag < 0) return;
      var p = toSvg(e);
      cur[drag * 2] = Math.max(0, Math.min(1, ix(p.x))); cur[drag * 2 + 1] = Math.max(-0.6, Math.min(1.6, iy(p.y)));
      active = null;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); });
    }
    svg.addEventListener('pointermove', move);
    function end() { if (drag < 0) return; drag = -1; svg.classList.remove('dragging'); A.store('gcur', cur); lib(); }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end); svg.addEventListener('lostpointercapture', end);
  })();
  $('g-in').onchange = function () {
    var v = $('g-in').value.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (v.length === 4 && v.every(function (n) { return isFinite(n); })) { v[0] = Math.max(0, Math.min(1, v[0])); v[2] = Math.max(0, Math.min(1, v[2])); setCur(v); }
    else { A.toast('Écris 4 nombres, ex. 0.25, 0.1, 0.25, 1', true); draw(); }
  };

  /* ---------- After Effects ---------- */
  function apply(g, name) {
    A.status('Graph…', 'busy');
    return A.jsx('cp_graphApply', { x1: g[0], y1: g[1], x2: g[2], y2: g[3] }).then(function (r) {
      if (!r.ok) { A.status('Prêt'); return A.toast(r.err, true); }
      A.status('Prêt'); A.toast('✓ ' + (name ? name + ' ' : 'Graph ') + 'appliqué sur ' + r.segments + ' segment' + (r.segments > 1 ? 's' : '') + ' ✦');
    });
  }
  $('g-apply').onclick = function () { apply(cur, active); };
  $('g-read').onclick = function () {
    A.jsx('cp_graphRead').then(function (r) {
      if (!r.ok) return A.toast(r.err, true);
      setCur([r.x1, r.y1, r.x2, r.y2].map(r2)); A.toast('⇥ Courbe lue depuis tes clés');
    });
  };

  /* ---------- mes graphs ---------- */
  $('g-save').onclick = function () { var row = $('g-saverow'); row.classList.toggle('show'); if (row.classList.contains('show')) { $('g-name').value = ''; $('g-name').focus(); } };
  function save() {
    var n = $('g-name').value.trim() || ('Graph ' + (mine.length + 1));
    mine = mine.filter(function (m) { return m.name !== n; });
    mine.unshift({ name: n, g: cur.map(function (v) { return Math.round(v * 1000) / 1000; }) });
    A.store('graphs', mine); $('g-saverow').classList.remove('show'); active = n; lib(); A.toast('★ « ' + n + ' » enregistré dans Mes graphs');
  }
  $('g-saveok').onclick = save;
  $('g-name').onkeydown = function (e) { if (e.key === 'Enter') save(); };

  function tile(name, g, isMine, i) {
    var d = document.createElement('div');
    d.className = 'gt' + (isMine ? ' mine' : '') + (active === name ? ' on' : '');
    d.title = name + ' : ' + g.join(', ') + '\nClic : appliquer aux clés sélectionnées';
    d.innerHTML = '<svg viewBox="0 0 60 40"><path d="' + path(g, 60, 40, 5) + '"/></svg><span>' + A.esc(name) + '</span>' + (isMine ? '<button class="del" title="Supprimer">✕</button>' : '');
    d.onclick = function (e) {
      if (e.target.classList.contains('del')) { mine.splice(i, 1); A.store('graphs', mine); lib(); return; }
      setCur(g, name); apply(g, name);
    };
    return d;
  }
  function lib() {
    var m = $('g-mine'), b = $('g-base'); m.innerHTML = ''; b.innerHTML = '';
    if (!mine.length) m.innerHTML = '<div class="gempty">Règle une courbe, puis « ☆ Garder » pour la retrouver ici.</div>';
    mine.forEach(function (x, i) { m.appendChild(tile(x.name, x.g, true, i)); });
    BASE.forEach(function (x) { b.appendChild(tile(x[0], x[1], false)); });
    $('g-mycount').textContent = mine.length ? mine.length + ' enregistré' + (mine.length > 1 ? 's' : '') : '';
  }
  function show() { draw(); lib(); }
  return { show: show };
})();
