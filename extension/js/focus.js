/* Carlly - Pris | trouve la personne dans une image (visage, sinon tête, sinon corps) — 100 % hors ligne */
window.CPFocus = (function () {
  var human = null, loading = null, MODELS = null;

  function b64ToBytes(b64) { var bin = atob(b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  /* lit un fichier local (CEP) -> Uint8Array ; en aperçu navigateur : requête HTTP */
  function readBytes(path) {
    if (window.cep && window.cep.fs) {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64);
      if (r.err) return Promise.reject(new Error('lecture impossible : ' + path));
      return Promise.resolve(b64ToBytes(r.data));
    }
    return fetch(path).then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); });
  }
  /* les modèles sont servis depuis le dossier de l'extension, sans internet */
  function patchFetch(dir) {
    if (window.__cpFetchPatched) return; window.__cpFetchPatched = true;
    var orig = window.fetch.bind(window);
    window.fetch = function (url, opts) {
      var u = typeof url === 'string' ? url : (url && url.url) || '';
      if (u.indexOf('cpmodel://') === 0) {
        var name = u.replace(/^cpmodel:\/\/m\//, '').split('?')[0];
        return readBytes(dir + '/' + name).then(function (b) {
          return new Response(b, { status: 200, headers: { 'Content-Type': /\.json$/.test(name) ? 'application/json' : 'application/octet-stream' } });
        });
      }
      return orig(url, opts);
    };
  }
  function config(backend) {
    return {
      modelBasePath: 'cpmodel://m/', backend: backend, async: true, warmup: 'none', debug: false, cacheModels: false,
      face: { enabled: true, detector: { modelPath: 'blazeface.json', rotation: false, maxDetected: 5, minConfidence: 0.3, return: false },
        mesh: { enabled: false }, iris: { enabled: false }, description: { enabled: false }, emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false } },
      body: { enabled: true, modelPath: 'movenet-lightning.json', maxDetected: 1, minConfidence: 0.2 },
      hand: { enabled: false }, object: { enabled: false }, gesture: { enabled: false }, segmentation: { enabled: false }, filter: { enabled: false }
    };
  }
  function load(modelDir) {
    if (human) return Promise.resolve(human);
    if (loading) return loading;
    MODELS = modelDir; patchFetch(modelDir);
    loading = (function attempt(list) {
      var h = new Human.Human(config(list[0]));
      return h.load().then(function () { return h.warmup ? h : h; }).then(function () { human = h; return h; })
        .catch(function (e) { if (list.length > 1) return attempt(list.slice(1)); throw e; });
    })(['webgl', 'cpu']);
    return loading;
  }

  /* -> {x, y, how} en pixels de l'image */
  function pick(r, w, h) {
    var body = r.body && r.body[0], kp = {};
    if (body && body.score > 0.25) body.keypoints.forEach(function (k) { if (k.score > 0.3) kp[k.part] = k.position; });
    var head = ['nose', 'leftEye', 'rightEye'].filter(function (n) { return kp[n]; }).map(function (n) { return kp[n]; });
    var hx = null, hy = null;
    if (head.length) { hx = head.reduce(function (s, p) { return s + p[0]; }, 0) / head.length; hy = head.reduce(function (s, p) { return s + p[1]; }, 0) / head.length; }
    var faces = (r.face || []).filter(function (f) { return f.score >= 0.45; });
    if (faces.length) {
      /* le visage le plus sûr ; s'il y a un corps, celui le plus proche de sa tête */
      faces.sort(function (a, b) {
        if (hx !== null) {
          var da = Math.hypot(a.box[0] + a.box[2] / 2 - hx, a.box[1] + a.box[3] / 2 - hy), db = Math.hypot(b.box[0] + b.box[2] / 2 - hx, b.box[1] + b.box[3] / 2 - hy);
          return da - db;
        }
        return b.score - a.score;
      });
      var f = faces[0];
      return { x: f.box[0] + f.box[2] / 2, y: f.box[1] + f.box[3] / 2, how: 'visage' };
    }
    if (hx !== null) return { x: hx, y: hy, how: 'tête' };
    var pts = Object.keys(kp).map(function (k) { return kp[k]; });
    if (pts.length >= 3) {
      var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      var top = Math.min.apply(null, ys), bot = Math.max.apply(null, ys);
      return { x: (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, y: top + (bot - top) * 0.2, how: 'corps' };
    }
    return { x: w / 2, y: h / 2, how: 'milieu' };
  }

  /* image (chemin) -> {x, y, how, w, h} */
  function find(path, modelDir) {
    return load(modelDir).then(function (hm) {
      return readBytes(path).then(function (bytes) {
        return new Promise(function (res, rej) {
          var blob = new Blob([bytes], { type: 'image/png' }), url = URL.createObjectURL(blob), img = new Image();
          img.onload = function () {
            var c = document.createElement('canvas'), s = Math.min(1, 720 / Math.max(img.width, img.height));
            c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
            hm.detect(c).then(function (r) {
              var p = pick(r, c.width, c.height), cands = [];
              (r.face || []).forEach(function (fc) { if (fc.score >= 0.45) cands.push({ x: (fc.box[0] + fc.box[2] / 2) / s, y: (fc.box[1] + fc.box[3] / 2) / s, size: Math.max(fc.box[2], fc.box[3]) / s, score: fc.score }); });
              var head = null, b = r.body && r.body[0];
              if (b && b.score > 0.25) { var hp = b.keypoints.filter(function (k) { return k.score > 0.3 && /nose|Eye/.test(k.part); });
                if (hp.length) head = { x: hp.reduce(function (a, k) { return a + k.position[0]; }, 0) / hp.length / s, y: hp.reduce(function (a, k) { return a + k.position[1]; }, 0) / hp.length / s }; }
              res({ x: p.x / s, y: p.y / s, how: p.how, w: img.width, h: img.height, cands: cands, head: head });
            }).catch(rej);
          };
          img.onerror = function () { rej(new Error('image illisible')); };
          img.src = url;
        });
      });
    });
  }
  return { find: find, load: load, pick: pick };
})();
