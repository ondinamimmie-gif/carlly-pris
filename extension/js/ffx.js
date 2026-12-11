/* Carlly - Pris | lit un .ffx pour compter ses moments de clés (toutes propriétés confondues) */
window.CPFfx = (function () {
  function count(bytes) {
    var seen = {}, n = 0, i, L = bytes.length;
    function u32(o) { return ((bytes[o] << 24) >>> 0) + (bytes[o + 1] << 16) + (bytes[o + 2] << 8) + bytes[o + 3]; }
    function u16(o) { return (bytes[o] << 8) + bytes[o + 1]; }
    for (i = 0; i < L - 60; i++) {
      if (bytes[i] !== 0x6C || bytes[i + 1] !== 0x68 || bytes[i + 2] !== 0x64 || bytes[i + 3] !== 0x33) continue; /* 'lhd3' */
      var h = i + 8, keys = u16(h + 10), rs = u16(h + 18);
      var hs = u32(i + 4), j = h + hs + (hs & 1);
      if (keys < 1 || rs < 4) continue;
      /* le bloc 'ldat' suit : une fiche par clé, le temps au début de chaque fiche */
      if (!(bytes[j] === 0x6C && bytes[j + 1] === 0x64 && bytes[j + 2] === 0x61 && bytes[j + 3] === 0x74)) continue;
      var d = j + 8;
      for (var k = 0; k < keys; k++) { var t = u32(d + k * rs); if (!seen[t]) { seen[t] = 1; n++; } }
    }
    return n;
  }
  function fromFile(path) {
    try {
      var r = window.cep.fs.readFile(path, window.cep.encoding.Base64); if (r.err) return 0;
      var bin = atob(r.data), b = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return count(b);
    } catch (e) { return 0; }
  }
  return { count: count, fromFile: fromFile };
})();
