/*  Carlly - Pris v2  |  moteur After Effects (ExtendScript)  */

var CP_TAG = "carlly-pris";

function cp_s(v) {
    if (v === null || v === undefined) return 'null';
    var t = typeof v;
    if (t === 'number') return isFinite(v) ? String(v) : 'null';
    if (t === 'boolean') return v ? 'true' : 'false';
    if (t === 'string') return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r') + '"';
    var i, a = [];
    if (v instanceof Array) { for (i = 0; i < v.length; i++) a.push(cp_s(v[i])); return '[' + a.join(',') + ']'; }
    for (i in v) { if (v.hasOwnProperty(i)) a.push(cp_s(i) + ':' + cp_s(v[i])); }
    return '{' + a.join(',') + '}';
}
function cp_err(m) { return cp_s({ ok: false, err: m }); }
function cp_snap(t, fd) { return Math.round(t / fd) * fd; }
function cp_clearKeys(g, t0, t1) {
    var ps = cp_animProps(g, []), i, k;
    for (i = 0; i < ps.length; i++) for (k = ps[i].numKeys; k >= 1; k--) { var t = ps[i].keyTime(k); if (t >= t0 - 0.0005 && t <= t1 + 0.0005) ps[i].removeKey(k); }
}
function cp_comp() { var c = app.project.activeItem; return (c && c instanceof CompItem) ? c : null; }
function cp_dec(enc) { return eval('(' + decodeURIComponent(enc) + ')'); }
/* « base » et « copy » (précompos du Loop) restent des clips : on peut y mettre des effets sur les beats de la compo */
function cp_clipTag(l) { return l.comment === CP_TAG + "-clip" || l.comment === CP_TAG + "-pc" || l.comment === CP_TAG + "-pcdup"; }
function cp_ours(l) { return l.comment && l.comment.indexOf(CP_TAG) === 0 && !cp_clipTag(l); }
function cp_layer(c, ref) {
    if (!ref) return null;
    if (ref.index >= 1 && ref.index <= c.numLayers && c.layer(ref.index).name === ref.name) return c.layer(ref.index);
    for (var i = 1; i <= c.numLayers; i++) if (c.layer(i).name === ref.name) return c.layer(i);
    return null;
}
function cp_isClip(l) {
    if (!(l instanceof AVLayer) || !l.hasVideo || l.adjustmentLayer || l.nullLayer || l.guideLayer || !l.enabled) return false;
    if (cp_ours(l)) return false;
    try { if (l.source && l.source.mainSource instanceof SolidSource) return false; } catch (e) { }
    return true;
}
function cp_isAudio(l) { return (l instanceof AVLayer) && l.hasAudio && !l.hasVideo; }


/* ---------- Aperçus animés des presets (comme Kaz) ---------- */
var CP_PREV = null;
/* P = {clip:{index,name}, path, mode:'adjust'|'clip', stretch, dur, fps} : crée une compo cachée avec un bout du clip + le preset */
function cp_prevMake(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    if (typeof c.saveFrameToPng !== 'function') return cp_err("Your version of After Effects can't make previews.");
    var P = cp_dec(enc), L = cp_layer(c, P.clip);
    if (!L || !L.source) return cp_err("Clip not found.");
    var f = new File(P.path); if (!f.exists) return cp_err("Preset not found.");
    cp_prevEnd();
    var dur = P.dur || 1.4, fps = P.fps || 15, mid = (L.inPoint + L.outPoint) / 2, src;
    try { src = L.timeRemapEnabled ? L.property("ADBE Time Remapping").valueAtTime(mid, false) : (mid - L.startTime) * 100 / L.stretch; } catch (e) { src = 0; }
    var pc = app.project.items.addComp("✦ CP preview", c.width, c.height, c.pixelAspect, dur, fps);
    CP_PREV = { id: pc.id };
    try {
        var fl = pc.layers.add(L.source);
        fl.startTime = -(src - dur / 2);
        var sc = 100 * c.width / Math.max(1, fl.width), sc2 = 100 * c.height / Math.max(1, fl.height), k = Math.max(sc, sc2);
        var tr = fl.property("ADBE Transform Group");
        try { tr.property("ADBE Scale").setValue(L.property("ADBE Transform Group").property("ADBE Scale").value); } catch (e1) { tr.property("ADBE Scale").setValue([k, k]); }
        tr.property("ADBE Position").setValue([c.width / 2, c.height / 2]);
        fl.outPoint = dur;
        var dest = fl;
        if (P.mode !== 'clip') { dest = pc.layers.addSolid([1, 1, 1], "fx", c.width, c.height, c.pixelAspect, dur); dest.adjustmentLayer = true; }
        for (var i = 1; i <= pc.numLayers; i++) pc.layer(i).selected = false;
        dest.selected = true; pc.time = 0;
        var fx = dest.property("ADBE Effect Parade"), n0 = fx.numProperties;
        dest.applyPreset(f);
        var nl = []; for (i = n0 + 1; i <= fx.numProperties; i++) nl.push(fx.property(i));
        cp_fixTiles(nl, dest);
        var fd = 1 / fps;
        if (P.stretch) cp_stretch(nl, 0, dur, fd);
        else cp_peakOnBeat(nl, Math.round(dur / 2 * fps) / fps, fd);
        try { cp_twixFps(fl, cp_clipFps(L)); cp_twixFps(dest, cp_clipFps(L)); } catch (e2) { }
        try { var rf = Math.max(1, Math.round(c.width / 240)); pc.resolutionFactor = [rf, rf]; } catch (e3) { }
        return cp_s({ ok: true, frames: Math.round(dur * fps), fps: fps });
    } catch (e) { cp_prevEnd(); return cp_err("Preview: " + e.toString()); }
}
function cp_prevFrame(enc) {
    var P = cp_dec(enc); if (!CP_PREV) return cp_err("No preview in progress.");
    var pc = app.project.itemByID(CP_PREV.id); if (!pc) return cp_err("Preview lost.");
    var f = new File(P.file);
    try { if (!f.parent.exists) f.parent.create(); } catch (e0) { }
    if (f.exists) f.remove();
    pc.saveFrameToPng(P.i / pc.frameRate, f);
    return cp_s({ ok: true });
}

/* toutes les images de l'aperçu d'un coup (plus rapide qu'une par une) */
function cp_prevFrames(enc) {
    var P = cp_dec(enc); if (!CP_PREV) return cp_err("No preview in progress.");
    var pc = app.project.itemByID(CP_PREV.id); if (!pc) return cp_err("Preview lost.");
    var fo = new Folder(P.dir); if (!fo.exists) fo.create();
    for (var i = 0; i < P.n; i++) {
        var f = new File(P.dir + "/f" + i + ".png"); if (f.exists) f.remove();
        pc.saveFrameToPng(i / pc.frameRate, f);
    }
    return cp_s({ ok: true });
}
function cp_prevEnd() {
    if (CP_PREV) { try { var pc = app.project.itemByID(CP_PREV.id); if (pc) pc.remove(); } catch (e) { } CP_PREV = null; }
    return cp_s({ ok: true });
}

/* ---------- 1 · Compo ---------- */
function cp_scan() {
    try {
        var c = cp_comp(); if (!c) return cp_err("Open your comp (double-click it) then try again.");
        var i, l, sel = c.selectedLayers, clips = [], A = null;
        for (i = 0; i < sel.length; i++) { if (!A && cp_isAudio(sel[i])) A = sel[i]; if (cp_isClip(sel[i])) clips.push(sel[i]); }
        if (!A) for (i = 1; i <= c.numLayers; i++) if (cp_isAudio(c.layer(i))) { A = c.layer(i); break; }
        /* 1 seul clip sélectionné (souvent laissé par AE) = on prend TOUS les clips ; 2+ sélectionnés = seulement ceux-là */
        if (clips.length < 2) { clips = []; for (i = 1; i <= c.numLayers; i++) if (cp_isClip(c.layer(i))) clips.push(c.layer(i)); }
        /* pas encore de clip : ce n'est pas grave, la compo est quand même prise */
        clips.sort(function (a, b) { return a.inPoint - b.inPoint; });
        var out = [];
        for (i = 0; i < clips.length; i++) out.push({ index: clips[i].index, name: clips[i].name, inPoint: clips[i].inPoint, outPoint: clips[i].outPoint });
        var audio = null, markers = [], mk = null;
        if (A) {
            var path = null;
            try { if (A.source && A.source.file) path = A.source.file.fsName; } catch (e) { }
            audio = { index: A.index, name: A.name, path: path, startTime: A.startTime, stretch: A.stretch, inPoint: A.inPoint, outPoint: A.outPoint };
            mk = A.marker;
        }
        if ((!mk || mk.numKeys === 0) && c.markerProperty) mk = c.markerProperty;
        if (mk) for (i = 1; i <= mk.numKeys; i++) markers.push(mk.keyTime(i));
        return cp_s({ ok: true, comp: { name: c.name, fps: c.frameRate, duration: c.duration, width: c.width, height: c.height },
            audio: audio, clips: out, markers: markers, partial: out.length > 1 && clips.length < c.numLayers && sel.length > 1 });
    } catch (e) { return cp_err(e.toString()); }
}

/* ---------- 2 · Beats -> marqueurs ---------- */
function cp_setMarkers(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var p = cp_dec(enc), A = cp_layer(c, p.audio), mk, i;
    mk = A ? A.marker : c.markerProperty;
    if (!mk) return cp_err("No audio layer found.");
    app.beginUndoGroup("Carlly Auto: beats");
    if (p.replace) for (i = mk.numKeys; i >= 1; i--) mk.removeKey(i);
    for (i = 0; i < p.times.length; i++) mk.setValueAtTime(cp_snap(p.times[i], c.frameDuration), new MarkerValue(""));
    app.endUndoGroup();
    return cp_s({ ok: true, count: p.times.length });
}

/* ---------- Presets ---------- */
function cp_collect(folder, out, depth) {
    var f = folder.getFiles(), i;
    for (i = 0; i < f.length; i++) {
        if (f[i] instanceof Folder) { if (depth < 3) cp_collect(f[i], out, depth + 1); }
        else if (/\.ffx$/i.test(f[i].name)) out.push({ name: decodeURI(f[i].name).replace(/\.ffx$/i, ''), path: f[i].fsName });
    }
}
function cp_listFolder(enc) {
    try {
        var fo = new Folder(decodeURIComponent(enc));
        if (!fo.exists) return cp_err("Folder not found.");
        var out = []; cp_collect(fo, out, 0);
        out.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
        return cp_s({ ok: true, folder: fo.fsName, presets: out });
    } catch (e) { return cp_err(e.toString()); }
}
function cp_pickFolder() {
    var fo = Folder.selectDialog("Carlly Auto: your presets folder (.ffx)");
    if (!fo) return cp_s({ ok: false, cancel: true });
    return cp_listFolder(encodeURIComponent(fo.fsName));
}
function cp_pickFile(enc) {
    var P = {}; try { if (enc) P = cp_dec(enc); } catch (e) { }
    var f = null;
    if (P.dir && new Folder(P.dir).exists) { try { f = new File(P.dir + "/_").openDlg("Carlly Auto: choose a preset (.ffx)", "*.ffx"); } catch (e1) { f = null; } }
    else f = File.openDialog("Carlly Auto: choose a preset (.ffx)", "*.ffx");
    if (!f) return cp_s({ ok: false, cancel: true });
    return cp_s({ ok: true, path: f.fsName, name: decodeURI(f.name).replace(/\.ffx$/i, '') });
}

/* ---------- outils ---------- */
function cp_copyKeys(src, dst, tol) {
    var i, k;
    tol = tol || 0.0005;
    if (src.propertyType === PropertyType.PROPERTY) {
        if (src.numKeys < 1 || !dst.canVaryOverTime) return;
        for (k = 1; k <= src.numKeys; k++) {
            var t = src.keyTime(k), keep = null;
            /* une clé existe déjà à ce moment (ou à 1-2 images près : fin du beat précédent) :
               on fusionne sur la même clé, on garde son arrivée et on prend le départ du nouveau (pas de clés superposées) */
            if (dst.numKeys > 0) {
                var ex = dst.nearestKeyIndex(t);
                if (Math.abs(dst.keyTime(ex) - t) < tol) {
                    try { keep = { it: dst.keyInInterpolationType(ex), ie: dst.keyInTemporalEase(ex) }; } catch (e0) { }
                    if (Math.abs(dst.keyTime(ex) - t) > 0.0005) { var tt = dst.keyTime(ex); dst.removeKey(ex); t = tt; }
                }
            }
            var idx = dst.addKey(t);
            dst.setValueAtKey(idx, src.keyValue(k));
            try {
                var it = keep ? keep.it : src.keyInInterpolationType(k), ot = src.keyOutInterpolationType(k);
                dst.setInterpolationTypeAtKey(idx, it, ot);
                if (it === KeyframeInterpolationType.BEZIER || ot === KeyframeInterpolationType.BEZIER)
                    dst.setTemporalEaseAtKey(idx, keep ? keep.ie : src.keyInTemporalEase(k), src.keyOutTemporalEase(k));
            } catch (e) { }
        }
        return;
    }
    for (i = 1; i <= src.numProperties; i++) {
        var sp = src.property(i), dp = null;
        try { dp = dst.property(sp.matchName); } catch (e) { }
        if (!dp) try { dp = dst.property(i); } catch (e2) { }
        if (dp) cp_copyKeys(sp, dp, tol);
    }
}
function cp_prop(group, names, idx) {
    for (var i = 0; i < names.length; i++) { try { var p = group.property(names[i]); if (p) return p; } catch (e) { } }
    try { return group.property(idx); } catch (e2) { return null; }
}
function cp_ease(prop, k, inInf, outInf, inSpd, outSpd) {
    prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
    var n = prop.propertyValueType === PropertyValueType.TwoD ? 2 : (prop.propertyValueType === PropertyValueType.ThreeD ? 3 : 1);
    var ei = [], eo = [];
    for (var j = 0; j < n; j++) { ei.push(new KeyframeEase(inSpd || 0, Math.max(0.1, inInf))); eo.push(new KeyframeEase(outSpd || 0, Math.max(0.1, outInf))); }
    prop.setTemporalEaseAtKey(k, ei, eo);
}
/* pose une liste de clés {t,v,i,o} (fusionnées par frame) */
function cp_keys(prop, list, fd) {
    list.sort(function (a, b) { return a.t - b.t; });
    var m = [], i;
    for (i = 0; i < list.length; i++) {
        var last = m.length ? m[m.length - 1] : null;
        if (last && Math.abs(last.t - list[i].t) < fd * 0.5) { if (list[i].i !== undefined) last.i = list[i].i; if (list[i].o !== undefined) last.o = list[i].o; }
        else m.push(list[i]);
    }
    var ks = [];
    for (i = 0; i < m.length; i++) { var k = prop.addKey(m[i].t); prop.setValueAtKey(k, m[i].v); }
    for (i = 0; i < m.length; i++) {
        var kk = prop.nearestKeyIndex(m[i].t);
        cp_ease(prop, kk, m[i].i === undefined ? 33 : m[i].i, m[i].o === undefined ? 33 : m[i].o, m[i].si, m[i].so);
    }
}
function cp_adj(c, name, L, t0, t1, label, follow) {
    var big = !!follow, a = c.layers.addSolid([1, 1, 1], name, big ? c.width * 2 : c.width, big ? c.height * 2 : c.height, c.pixelAspect, c.duration);
    if (big) {
        var pp = a.property("ADBE Transform Group").property("ADBE Position");
        pp.expression = 'thisComp.layer("' + follow.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '").transform.position';
    }
    a.adjustmentLayer = true; a.label = label || 9; a.comment = CP_TAG;
    a.moveBefore(L); a.inPoint = t0; a.outPoint = t1;
    return a;
}

/* ---------- Étirer un preset entre 2 beats ---------- */
function cp_animProps(g, out) {
    if (g.propertyType === PropertyType.PROPERTY) { if (g.numKeys > 0) out.push(g); return out; }
    for (var i = 1; i <= g.numProperties; i++) cp_animProps(g.property(i), out);
    return out;
}
/* recale toutes les clés des effets donnés : fn(t, k, n) -> nouveau temps (vitesses d'ease divisées par f) */
function cp_retime(fxList, fn, f, FD) {
    var props = [], i, j, k;
    for (i = 0; i < fxList.length; i++) cp_animProps(fxList[i], props);
    for (i = 0; i < props.length; i++) {
        var P = props[i], snap = [], n = P.numKeys;
        for (k = 1; k <= n; k++) {
            var o = { t: P.keyTime(k), v: null, ii: null, oi: null, ie: null, oe: null };
            try { o.v = P.keyValue(k); } catch (e) { }
            try { o.ii = P.keyInInterpolationType(k); o.oi = P.keyOutInterpolationType(k); } catch (e) { }
            try { o.ie = P.keyInTemporalEase(k); o.oe = P.keyOutTemporalEase(k); } catch (e) { }
            snap.push(o);
        }
        if (snap[0].v === null) continue;
        while (P.numKeys > 0) P.removeKey(1);
        for (k = 0; k < snap.length; k++) {
            var nt = fn(snap[k].t, k, n);
            if (FD) nt = Math.round(nt / FD) * FD;
            var idx = P.addKey(nt);
            P.setValueAtKey(idx, snap[k].v);
            try {
                if (snap[k].ii !== null) P.setInterpolationTypeAtKey(idx, snap[k].ii, snap[k].oi);
                if (snap[k].ie && (snap[k].ii === KeyframeInterpolationType.BEZIER || snap[k].oi === KeyframeInterpolationType.BEZIER)) {
                    var ea = [], eb = [];
                    for (j = 0; j < snap[k].ie.length; j++) ea.push(new KeyframeEase(snap[k].ie[j].speed / f, snap[k].ie[j].influence));
                    for (j = 0; j < snap[k].oe.length; j++) eb.push(new KeyframeEase(snap[k].oe[j].speed / f, snap[k].oe[j].influence));
                    P.setTemporalEaseAtKey(idx, ea, eb);
                }
            } catch (e) { }
        }
    }
}
/* tous les moments où il y a une clé (toutes propriétés confondues), triés */
function cp_keyTimes(fxList) {
    var props = [], i, k, seen = {}, out = [];
    for (i = 0; i < fxList.length; i++) cp_animProps(fxList[i], props);
    for (i = 0; i < props.length; i++) for (k = 1; k <= props[i].numKeys; k++) {
        var t = props[i].keyTime(k), key = Math.round(t * 10000);
        if (!seen[key]) { seen[key] = 1; out.push(t); }
    }
    out.sort(function (a, b) { return a - b; });
    return out;
}
/* Slides : le preset a été fait sur un clip de référence (temps r0..r1 en « ticks »), ses clés vont de k0 à k1.
   On replace chaque clé au même endroit relatif sur le clip T0..T1 (courbes gardées, juste allongées). */
function cp_faceCenter(fxList, layer, onClip, track, T0, T1) {
    var pts = [], i, n = 0;
    function walk(g) {
        if (g.propertyType === PropertyType.PROPERTY) {
            var vt = g.propertyValueType;
            if ((vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.TwoD) && /center|centre|anchor/i.test(g.name)) pts.push(g);
            return;
        }
        for (var k = 1; k <= g.numProperties; k++) walk(g.property(k));
    }
    for (i = 0; i < fxList.length; i++) walk(fxList[i]);
    if (!pts.length) return 0;
    /* positions de la tête pendant le zoom (+ un point juste avant et juste après) */
    var sel = [];
    for (i = 0; i < track.length; i++) if (track[i][0] >= T0 - 0.2 && track[i][0] <= T1 + 0.2) sel.push(track[i]);
    if (!sel.length) { var best = track[0], bd = 1e9; for (i = 0; i < track.length; i++) { var d = Math.abs(track[i][0] - T0); if (d < bd) { bd = d; best = track[i]; } } sel = [best]; }
    for (i = 0; i < pts.length; i++) {
        var P = pts[i];
        try { P.expression = ""; P.expressionEnabled = false; } catch (e0) { }
        while (P.numKeys > 0) P.removeKey(1);
        if (sel.length === 1) P.setValue([sel[0][1], sel[0][2]]);
        else for (var k = 0; k < sel.length; k++) { var idx = P.addKey(sel[k][0]); P.setValueAtKey(idx, [sel[k][1], sel[k][2]]); }
        /* sur le clip, les points d'effet sont dans l'espace du calque */
        if (onClip) try { P.expression = "fromComp(value)"; } catch (e1) { }
        n++;
    }
    return n;
}
function cp_fitRef(list, T0, T1, ref) {
    if (!ref || T1 - T0 < 1e-4) return 0;
    var ts = cp_keyTimes(list);
    if (!ts.length) return 0;
    if (ref.full || !(ref.r1 > ref.r0)) return ts.length > 1 ? cp_stretch(list, T0, T1, null, true) : 0;
    var tF = ts[0], tL = ts[ts.length - 1], span = ref.r1 - ref.r0, spt;
    if (ref.k1 > ref.k0 && tL - tF > 1e-6) spt = (tL - tF) / (ref.k1 - ref.k0);
    else spt = (T1 - T0) / span;
    var g = (T1 - T0) / span, f = g / spt;
    cp_retime(list, function (t) {
        var tick = ref.k0 + (t - tF) / spt;
        return T0 + (tick - ref.r0) * g;
    }, f, null);
    return 1;
}
/* 1ère clé -> T0 (le beat), dernière -> T1 (beat suivant), le reste en proportion ; avec 3 clés, le milieu pile au centre */
function cp_stretch(fxList, T0, T1, FD, exact) {
    var ts = cp_keyTimes(fxList);
    if (ts.length < 2 || T1 - T0 < 1e-4) return 0;
    var tmin = ts[0], tmax = ts[ts.length - 1], f = (T1 - T0) / (tmax - tmin);
    if (exact) {
        /* forme intacte : tout est allongé en proportion ; 1ère et dernière clé pile sur T0 et T1 */
        cp_retime(fxList, function (t) { return Math.abs(t - tmin) < 1e-6 ? T0 : (Math.abs(t - tmax) < 1e-6 ? T1 : T0 + (t - tmin) * f); }, f, null);
    } else cp_retime(fxList, function (t, k, n) { return (n === 3 && k === 1) ? (T0 + T1) / 2 : T0 + (t - tmin) * f; }, f, FD);
    return 1;
}
/* adapte les points des effets (Tile Center, centres…) à la taille du calque :
   un point fait pour une compo refW×refH est remis au même endroit relatif. */
function cp_scalePoints(g, sx, sy) {
    if (g.propertyType === PropertyType.PROPERTY) {
        var vt = g.propertyValueType;
        if (vt !== PropertyValueType.TwoD_SPATIAL && vt !== PropertyValueType.ThreeD_SPATIAL) return 0;
        try { if (g.expressionEnabled) return 0; } catch (e) { }
        var sc = function (v) { var o = v.slice(); o[0] = v[0] * sx; o[1] = v[1] * sy; return o; }, k;
        if (g.numKeys > 0) for (k = 1; k <= g.numKeys; k++) g.setValueAtKey(k, sc(g.keyValue(k)));
        else g.setValue(sc(g.value));
        return 1;
    }
    var n = 0; for (var i = 1; i <= g.numProperties; i++) n += cp_scalePoints(g.property(i), sx, sy);
    return n;
}
/* Motion Tile : le Tile Center va au milieu du calque, quelle que soit la taille de l'edit.
   Le centre d'origine du preset (ex. 540,540 = fait en 1080x1080) sert aussi à replacer
   les autres points du même preset (centres des autres effets) au même endroit relatif. */
function cp_slideMul(fxList, layer, mul) {
    var cx = layer.width / 2, cy = layer.height / 2, n = 0;
    for (var i = 0; i < fxList.length; i++) {
        var e = fxList[i]; if (e.matchName !== "ADBE Geometry2") continue;
        var p = null; try { p = e.property("ADBE Geometry2-0002"); } catch (x) { }
        if (!p) continue;
        if (p.numKeys) for (var k = 1; k <= p.numKeys; k++) { var v = p.keyValue(k); p.setValueAtKey(k, [cx + (v[0] - cx) * mul, cy + (v[1] - cy) * mul]); n++; }
    }
    return n;
}
function cp_fixTiles(fxList, layer) {
    var W = layer.width, H = layer.height, ref = null, n = 0, i, k;
    for (i = 0; i < fxList.length; i++) {
        var e = fxList[i]; if (e.matchName !== "ADBE Tile") continue;
        var p = null; try { p = e.property("ADBE Tile-0001"); } catch (x) { }
        if (!p) try { p = e.property(2); } catch (x2) { }
        if (!p) continue;
        var old = p.numKeys > 0 ? p.keyValue(1) : p.value, dx = W / 2 - old[0], dy = H / 2 - old[1];
        if (!ref && old[0] > 0 && old[1] > 0) ref = { w: old[0] * 2, h: old[1] * 2 };
        if (p.numKeys > 0) for (k = 1; k <= p.numKeys; k++) { var v = p.keyValue(k); p.setValueAtKey(k, [v[0] + dx, v[1] + dy]); }
        else p.setValue([W / 2, H / 2]);
        n++;
    }
    if (ref && (Math.abs(ref.w - W) > 0.5 || Math.abs(ref.h - H) > 0.5))
        for (i = 0; i < fxList.length; i++) if (fxList[i].matchName !== "ADBE Tile") cp_scalePoints(fxList[i], W / ref.w, H / ref.h);
    return n;
}
/* FPS du clip : ceux de sa source (vidéo ou pré-compo), sinon ceux de la compo */
function cp_clipFps(L) {
    try { if (L.source && L.source.frameRate > 0) return L.source.frameRate; } catch (e) { }
    return L.containingComp.frameRate;
}
/* cherche un paramètre par son nom affiché (dans les groupes aussi) */
function cp_findByName(g, re) {
    for (var i = 1; i <= g.numProperties; i++) {
        var p = g.property(i), nm = "";
        try { nm = p.name; } catch (e) { }
        if (re.test(nm)) return p;
        if (p.propertyType !== PropertyType.PROPERTY) { var r = cp_findByName(p, re); if (r) return r; }
    }
    return null;
}
function cp_setStatic(p, v) {
    if (!p) return false;
    try { while (p.numKeys > 0) p.removeKey(1); } catch (e) { }
    try { p.setValue(v); return true; } catch (e2) { return false; }
}
/* chaque Twixtor du calque : décoche « In FPS is Out FPS », puis « Input: Frame Rate » = FPS du clip */
function cp_twixFps(layer, fps) {
    var fx = layer.property("ADBE Effect Parade"), n = 0, i;
    for (i = 1; i <= fx.numProperties; i++) {
        var e = fx.property(i);
        if (!/twixtor/i.test(e.matchName) && !/twixtor/i.test(e.name)) continue;
        cp_setStatic(cp_findByName(e, /in\s*fps\s*is\s*out\s*fps/i), 0);
        var p = cp_findByName(e, /input\s*:?\s*frame\s*rate/i);
        if (!p) try { p = e.property(e.matchName + "-0009"); } catch (x) { }
        if (cp_setStatic(p, fps)) n++;
    }
    return n;
}
/* le moment du pic : la clé la plus éloignée de zéro (la plus haute, ou la plus négative).
   Si plusieurs paramètres sont animés, chacun est ramené de 0 à 1 (par sa plus grande valeur absolue) et on additionne. */
function cp_peakTime(fxList) {
    var props = [], i, k, score = {}, times = {};
    for (i = 0; i < fxList.length; i++) cp_animProps(fxList[i], props);
    for (i = 0; i < props.length; i++) {
        var P = props[i], vals = [], mx = 0, mn = 1e12, mxv = -1e12;
        if (P.numKeys < 2) continue;
        for (k = 1; k <= P.numKeys; k++) {
            var v = null; try { v = P.keyValue(k); } catch (e) { }
            if (v instanceof Array) { var q = 0; for (var d = 0; d < v.length; d++) q += v[d] * v[d]; v = Math.sqrt(q); }
            if (typeof v !== 'number') { vals = null; break; }
            vals.push(v); if (Math.abs(v) > mx) mx = Math.abs(v); if (v < mn) mn = v; if (v > mxv) mxv = v;
        }
        if (!vals || mx < 1e-9 || mxv - mn < 1e-9) continue;
        for (k = 1; k <= P.numKeys; k++) {
            var t = P.keyTime(k), key = Math.round(t * 10000);
            score[key] = (score[key] || 0) + Math.abs(vals[k - 1]) / mx; times[key] = t;
        }
    }
    var best = null, bs = -1;
    for (var kk in score) if (score.hasOwnProperty(kk)) { if (score[kk] > bs + 1e-9 || (Math.abs(score[kk] - bs) < 1e-9 && times[kk] < times[best])) { bs = score[kk]; best = kk; } }
    if (best !== null) return times[best];
    var ts = cp_keyTimes(fxList); return ts.length ? ts[0] : null;
}
/* la clé la plus haute tombe pile sur le beat ; tout le reste glisse avec elle */
function cp_peakOnBeat(fxList, beat, FD) {
    var ts = cp_keyTimes(fxList); if (!ts.length) return null;
    var pk = cp_peakTime(fxList), dt = beat - pk;
    if (Math.abs(dt) > 1e-5) cp_retime(fxList, function (t) { return t + dt; }, 1, FD);
    return { first: ts[0] + dt, last: ts[ts.length - 1] + dt, shifted: Math.abs(dt) > 1e-5 };
}

/* ---------- Velocity : remappage temporel ---------- */
function cp_velo(L, beats, v, p) {
    var c = L.containingComp, fd = c.frameDuration, pts = [L.inPoint], i;
    for (i = 0; i < beats.length; i++) {
        var b = beats[i];
        if (b > L.inPoint + 3 * fd && b < L.outPoint - 3 * fd && b - pts[pts.length - 1] > 3 * fd) pts.push(b);
    }
    pts.push(L.outPoint);
    var tr = L.property("ADBE Time Remapping"), had = L.timeRemapEnabled, vals = [];
    for (i = 0; i < pts.length; i++) {
        /* temps de la source à ce moment de la compo (sans Layer.sourceTime, absent de certaines versions) */
        if (had && tr.numKeys > 0) vals.push(tr.valueAtTime(pts[i], false));
        else vals.push((pts[i] - L.startTime) * 100 / L.stretch);
    }
    L.timeRemapEnabled = true;
    while (tr.numKeys > 0) tr.removeKey(1);
    for (i = 0; i < pts.length; i++) { var k = tr.addKey(pts[i]); tr.setValueAtKey(k, vals[i]); }
    for (i = 1; i <= tr.numKeys; i++) {
        var end = (i === 1 || i === tr.numKeys);
        cp_ease(tr, i, end ? 16 : p, end ? 16 : p, end ? 1 : v, end ? 1 : v);
    }
    return pts.length - 2;
}

/* ================= ZOOM VELOCITY (façon tuto) =================
   Un null « ✦ Zoom » par clip, le clip est rattaché dessus.
   Beats choisis : zoom avant, zoom arrière, zoom avant… ; le pic de vitesse tombe pile sur le beat.
   Le zoom est ancré sur la personne : son visage reste à sa place, tout grossit autour (jamais de bords noirs). */
var CP_ZOOM = CP_TAG + "-zoom";
function cp_isZoomNull(l) { return l.comment && l.comment.indexOf(CP_ZOOM) === 0; }
/* enlève proprement les anciens nulls de zoom / visage (remet le clip comme avant) */
function cp_zoomReset(c) {
    var n = 0, i, j, W = c.width, H = c.height;
    for (i = 1; i <= c.numLayers; i++) {
        var z = c.layer(i); if (!cp_isZoomNull(z)) continue;
        var tg = z.property("ADBE Transform Group"), sc = tg.property("ADBE Scale"), ps = tg.property("ADBE Position");
        try { ps.expression = ""; } catch (e) { }
        while (sc.numKeys > 0) sc.removeKey(1);
        while (ps.numKeys > 0) ps.removeKey(1);
        var one = sc.value; for (j = 0; j < one.length; j++) one[j] = 100; sc.setValue(one);
        var pv = ps.value; pv[0] = W / 2; pv[1] = H / 2; ps.setValue(pv);
        for (j = 1; j <= c.numLayers; j++) { var ch = c.layer(j); try { if (ch.parent && ch.parent.index === z.index) ch.parent = null; } catch (e2) { } }
    }
    for (i = c.numLayers; i >= 1; i--) if (cp_isZoomNull(c.layer(i))) { c.layer(i).remove(); n++; }
    return n;
}
function cp_zoomPrep() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    app.beginUndoGroup("Carlly Auto: zoom (prep)");
    var n = cp_zoomReset(c);
    app.endUndoGroup();
    return cp_s({ ok: true, removed: n, canGrab: typeof c.saveFrameToPng === 'function', w: c.width, h: c.height });
}
var CP_HIDDEN = [];
function cp_restoreLayers() {
    var c = cp_comp(); if (!c) return cp_s({ ok: true });
    for (var i = 1; i <= c.numLayers; i++) { var l = c.layer(i); for (var j = 0; j < CP_HIDDEN.length; j++) if (l.name === CP_HIDDEN[j]) { l.enabled = true; break; } }
    CP_HIDDEN = [];
    return cp_s({ ok: true });
}
/* capture image par image (fiable) : début / une image / fin */
var CP_GRAB = null;
function cp_grabStart() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    if (typeof c.saveFrameToPng !== 'function') return cp_err("Your version of After Effects can't capture frames.");
    CP_HIDDEN = [];
    for (var i = 1; i <= c.numLayers; i++) { var hl = c.layer(i); if (cp_ours(hl) && hl.adjustmentLayer && hl.enabled) { hl.enabled = false; CP_HIDDEN.push(hl.name); } }
    CP_GRAB = { res: c.resolutionFactor, time: c.time };
    try { c.resolutionFactor = [2, 2]; } catch (e) { }
    return cp_s({ ok: true, w: c.width, h: c.height });
}
function cp_grabOne(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), f = new File(P.file);
    try { if (!f.parent.exists) f.parent.create(); } catch (e0) { }
    if (f.exists) f.remove();
    c.time = P.t;
    c.saveFrameToPng(P.t, f);
    return cp_s({ ok: true, file: f.fsName });
}
function cp_grabEnd() {
    var c = cp_comp(); if (!c) return cp_s({ ok: true });
    if (CP_GRAB) { try { c.resolutionFactor = CP_GRAB.res; } catch (e) { } try { c.time = CP_GRAB.time; } catch (e2) { } CP_GRAB = null; }
    return cp_restoreLayers();
}
/* capture des images de la compo aux moments demandés (pour trouver la personne) */
function cp_grabFrames(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    if (typeof c.saveFrameToPng !== 'function') return cp_err("Your version of After Effects can't capture frames.");
    var P = cp_dec(enc), fo = new Folder(P.dir), files = [], i;
    if (!fo.exists) fo.create();
    /* on masque nos calques d'effets le temps de la capture : le visage est cherché sur l'image propre */
    CP_HIDDEN = [];
    for (i = 1; i <= c.numLayers; i++) { var hl = c.layer(i); if (cp_ours(hl) && hl.adjustmentLayer && hl.enabled) { hl.enabled = false; CP_HIDDEN.push(hl.name); } }
    for (i = 0; i < P.times.length; i++) {
        var f = new File(P.dir + "/cp_" + P.stamp + "_" + i + ".png");
        if (f.exists) f.remove();
        c.saveFrameToPng(P.times[i], f);
        files.push(f.fsName);
    }
    return cp_s({ ok: true, files: files, w: c.width, h: c.height });
}
/* Z = {moves:[{t0,t1,zin}], size, infl, track:[[t,x,y],...] | null} */
function cp_zoomClip(c, L, Z, R, ci) {
    var fd = c.frameDuration, mv = Z.moves, i;
    if (!mv || !mv.length) return null;
    if (L.parent) { R.zoomSkip++; return null; }
    var W = c.width, H = c.height;
    var nz = c.layers.addNull(c.duration);
    nz.name = "✦ Zoom · " + (ci + 1) + " · " + L.name; nz.comment = CP_ZOOM; nz.label = 9;
    nz.inPoint = L.inPoint; nz.outPoint = L.outPoint; nz.moveBefore(L);
    var tg = nz.property("ADBE Transform Group"), pz = tg.property("ADBE Position"), sz = tg.property("ADBE Scale");
    var pv = pz.value; pv[0] = W / 2; pv[1] = H / 2; pz.setValue(pv);
    var sv = sz.value, S3 = function (s) { var o = []; for (var k = 0; k < sv.length; k++) o.push(s); return o; };
    sz.setValue(S3(100));
    L.parent = nz;
    /* taille : clés avec ease, le pic de vitesse au milieu = sur le beat */
    var SL = [], inf = Z.infl;
    for (i = 0; i < mv.length; i++) {
        var m = mv[i];
        SL.push({ t: m.t0, v: S3(m.zin ? 100 : Z.size), i: inf, o: inf }, { t: m.t1, v: S3(m.zin ? Z.size : 100), i: inf, o: inf });
        R.zooms++;
    }
    cp_keys(sz, SL, fd);
    /* suivi du visage : un null qui suit le visage image par image */
    var faceName = null;
    if (Z.track && Z.track.length) {
        var fn = c.layers.addNull(c.duration);
        faceName = "✦ Face · " + (ci + 1) + " · " + L.name;
        fn.name = faceName; fn.comment = CP_ZOOM + "-face"; fn.label = 13;
        fn.inPoint = L.inPoint; fn.outPoint = L.outPoint; fn.moveBefore(nz);
        try { fn.guideLayer = true; } catch (e0) { }
        var fp = fn.property("ADBE Transform Group").property("ADBE Position"), fv = fp.value, times = [], vals = [];
        for (i = 0; i < Z.track.length; i++) {
            var q = fv.slice(); q[0] = Z.track[i][1]; q[1] = Z.track[i][2];
            times.push(Z.track[i][0]); vals.push(q);
        }
        fp.setValuesAtTimes(times, vals);
        for (i = 1; i <= fp.numKeys; i++) {
            try { fp.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR); fp.setSpatialAutoBezierAtKey(i, true); } catch (e1) { }
        }
        R.tracked++;
    }
    /* position du null de zoom : le visage glisse vers le centre à mesure que ça zoome, sans bords noirs */
    var ex = 'var Z=' + (Z.size / 100) + ',K=' + (Z.pull == null ? 0.3 : Z.pull) + ',W=thisComp.width,H=thisComp.height,C=[W/2,H/2];\n' +
        'var s=transform.scale[0]/100;\n' +
        (faceName ? 'var F=thisComp.layer("' + faceName.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '").transform.position;\n' : 'var F=C;\n') +
        'var p=Z>1.0001?clamp((s-1)/(Z-1),0,1)*K:0;\n' +
        'var A=[F[0]+p*(C[0]-F[0]),F[1]+p*(C[1]-F[1])];\n' +
        'A=[clamp(A[0],W-s*(W-F[0]),s*F[0]),clamp(A[1],H-s*(H-F[1]),s*F[1])];\n' +
        '[A[0]+s*(C[0]-F[0]),A[1]+s*(C[1]-F[1])]';
    pz.expression = ex;
    R.zoomClips++;
    return faceName;
}

/* ================= SOLIDS BLANCS =================
   rl : droite (image avant le beat) puis gauche (image du beat) · lr : l'inverse · one : plein écran 1 image après le beat */
function cp_solidItem(c, w, h, name) {
    for (var i = 1; i <= app.project.numItems; i++) {
        var it = app.project.item(i);
        try { if (it instanceof FootageItem && it.mainSource instanceof SolidSource && it.name === name && it.width === w && it.height === h) return it; } catch (e) { }
    }
    return null;
}
function cp_solidLayer(c, full, t0, t1, side, label) {
    var W = c.width, H = c.height, w = full ? W : Math.ceil(W / 2), name = full ? "✦ White solid" : "✦ White solid ½";
    var it = cp_solidItem(c, w, H, name), l;
    if (it) l = c.layers.add(it); else { l = c.layers.addSolid([1, 1, 1], name, w, H, c.pixelAspect, c.duration); }
    l.comment = CP_TAG; l.label = 15;
    l.startTime = 0; l.inPoint = t0; l.outPoint = t1;
    l.property("ADBE Transform Group").property("ADBE Position").setValue([full ? W / 2 : (side === 'r' ? W - w / 2 : w / 2), H / 2]);
    l.moveToBeginning();
    l.name = label;
    return l;
}
function cp_solids(c, L, list, R) {
    var fd = c.frameDuration, i;
    for (i = 0; i < list.length; i++) {
        var b = cp_snap(list[i].t, fd), k = list[i].kind;
        if (k === 'one') { cp_solidLayer(c, true, b, b + fd, null, "✦ Flash · " + L.name); R.solids++; continue; }
        var first = k === 'rl' ? 'r' : 'l', second = k === 'rl' ? 'l' : 'r';
        if (b - fd >= L.inPoint - 1e-6) cp_solidLayer(c, false, b - fd, b, first, "✦ Solid " + (first === 'r' ? "right" : "left") + " · " + L.name);
        cp_solidLayer(c, false, b, b + fd, second, "✦ Solid " + (second === 'r' ? "right" : "left") + " · " + L.name);
        R.solids++;
    }
}

/* ================= SLIDES =================
   chaque clip entre en glissant sur son beat et sort en glissant juste avant le beat suivant */
function cp_findP(e, mns, re) {
    for (var i = 0; i < mns.length; i++) { try { var p = e.property(mns[i]); if (p) return p; } catch (x) { } }
    return re ? cp_findByName(e, re) : null;
}
/* applique une courbe cubic-bezier [x1,y1,x2,y2] au segment entre les clés ka et kb */
function cp_segEase(p, ka, kb, g) {
    var T = p.keyTime(kb) - p.keyTime(ka); if (T <= 0) return;
    var dim = cp_gDims(p), D = cp_gDelta(p, ka, kb, dim), na = [], nb = [], x1 = Math.max(0.001, g[0]), x2 = Math.min(0.999, g[2]);
    for (var d = 0; d < D.length; d++) {
        var s1 = (g[1] / x1) * D[d] / T, s2 = ((1 - g[3]) / (1 - x2)) * D[d] / T;
        if (dim === 0) { s1 = Math.abs(s1); s2 = Math.abs(s2); }
        na.push(new KeyframeEase(s1, Math.max(0.1, x1 * 100))); nb.push(new KeyframeEase(s2, Math.max(0.1, (1 - x2) * 100)));
    }
    p.setInterpolationTypeAtKey(ka, p.keyInInterpolationType(ka), KeyframeInterpolationType.BEZIER);
    p.setInterpolationTypeAtKey(kb, KeyframeInterpolationType.BEZIER, p.keyOutInterpolationType(kb));
    p.setTemporalEaseAtKey(ka, p.keyInTemporalEase(ka), na);
    p.setTemporalEaseAtKey(kb, nb, p.keyOutTemporalEase(kb));
}
function cp_slideKeys(p, list, gIn, gOut) {
    /* list : [[t, v], ...] dans l'ordre : départ entrée, fin entrée, départ sortie, fin sortie */
    var ks = [], i;
    for (i = 0; i < list.length; i++) ks.push(p.addKey(list[i][0]));
    for (i = 0; i < list.length; i++) p.setValueAtKey(p.nearestKeyIndex(list[i][0]), list[i][1]);
    var k = function (t) { return p.nearestKeyIndex(t); };
    if (list.length >= 2) cp_segEase(p, k(list[0][0]), k(list[1][0]), gIn);
    if (list.length >= 4) cp_segEase(p, k(list[2][0]), k(list[3][0]), gOut);
    if (list.length >= 3) { var h1 = k(list[1][0]), h2 = k(list[2][0]); if (h2 === h1 + 1) { p.setInterpolationTypeAtKey(h1, p.keyInInterpolationType(h1), KeyframeInterpolationType.LINEAR); p.setInterpolationTypeAtKey(h2, KeyframeInterpolationType.LINEAR, p.keyOutInterpolationType(h2)); } }
}
function cp_slideClip(c, L, sl, R) {
    var fd = c.frameDuration, a = cp_snap(L.inPoint, fd), b = cp_snap(L.outPoint, fd), dur = b - a;
    if (dur < 4 * fd) return;
    var dIn = Math.max(2 * fd, Math.min(sl.dIn * fd, Math.floor(dur * 0.42 / fd) * fd)), dOut = Math.max(2 * fd, Math.min(sl.dOut * fd, Math.floor(dur * 0.42 / fd) * fd));
    var fx = L.property("ADBE Effect Parade"), Wl = L.width, Hl = L.height, C = [Wl / 2, Hl / 2], off = Wl * 1.05;
    var inX = sl.inSide === 'r' ? C[0] + off : C[0] - off, outX = sl.outSide === 'r' ? C[0] + off : C[0] - off;
    var gIn = sl.gIn || [0.12, 0.9, 0.22, 1], gOut = sl.gOut || [0.78, 0, 0.88, 0.1];
    if (sl.mirror) {
        var mt = fx.addProperty("ADBE Tile"); mt.name = "CP · Slide edges";
        try { cp_findP(mt, ["ADBE Tile-0004"], /output width|largeur de sortie/i).setValue(300); } catch (e1) { }
        try { cp_findP(mt, ["ADBE Tile-0006"], /mirror edges|bords en miroir/i).setValue(1); } catch (e2) { }
    }
    if (sl.flash > 0) {
        var bc = fx.addProperty("ADBE Brightness & Contrast 2"); bc.name = "CP · Slide flash";
        var br = cp_findP(bc, ["ADBE Brightness & Contrast 2-0001"], /^brightness$|^luminosit/i);
        if (br) cp_slideKeys(br, [[a, sl.flash], [a + dIn, 0], [b - dOut, 0], [b, sl.flash]], gIn, gOut);
    }
    var tf = fx.addProperty("ADBE Geometry2"); tf.name = "CP · Slide";
    var pos = cp_findP(tf, ["ADBE Geometry2-0002"], /^position$/i);
    cp_slideKeys(pos, [[a, [inX, C[1]]], [a + dIn, C], [b - dOut, C], [b, [outX, C[1]]]], gIn, gOut);
    if (sl.fade > 0) {
        var op = cp_findP(tf, ["ADBE Geometry2-0008"], /^opacity$|^opacit/i);
        if (op) cp_slideKeys(op, [[a, 100 - sl.fade], [a + dIn, 100], [b - dOut, 100], [b, 100 - sl.fade]], gIn, gOut);
    }
    var usc = cp_findP(tf, ["ADBE Geometry2-0009"], /composition.*shutter|obturat.*composition/i), sh = cp_findP(tf, ["ADBE Geometry2-0010"], /^shutter angle$|angle d.obturation/i);
    try { if (usc) usc.setValue(0); if (sh) sh.setValue(sl.blur || 0); } catch (e3) { }
    if (sl.mute) { try { if (L.hasAudio) L.audioEnabled = false; } catch (e4) { } }
    R.slides++;
}

/* ---------- 3+4 · Tout appliquer ---------- */
function cp_apply(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P; try { P = cp_dec(enc); } catch (e) { return cp_err("Unreadable plan."); }
    var st = P.style, fd = c.frameDuration, prevT = c.time;
    var R = { fitted: 0, slides: 0, solids: 0, zoomClips: 0, zoomSkip: 0, tracked: 0, followed: 0, clips: 0, beats: 0, twix: 0, stretched: 0, anchored: 0, points: 0, tiles: 0, twixFps: 0, fps: 0, velo: 0, zooms: 0, presets: 0, merged: 0, missing: [] };
    app.beginUndoGroup("Carlly Auto: effects");
    var LZ = [], used = {};
    for (var cz = 0; cz < P.clips.length; cz++) {
        var rf = P.clips[cz].ref, Lz = null;
        if (rf.index >= 1 && rf.index <= c.numLayers && c.layer(rf.index).name === rf.name && !used[rf.index]) Lz = c.layer(rf.index);
        else for (var iz = 1; iz <= c.numLayers; iz++) if (!used[iz] && c.layer(iz).name === rf.name && cp_isClip(c.layer(iz))) { Lz = c.layer(iz); break; }
        if (Lz) used[Lz.index] = 1;
        LZ.push(Lz);
    }
    R.errs = []; R.faced = 0;
    try {
        for (var ci = 0; ci < P.clips.length; ci++) {
            var cl = P.clips[ci], L = LZ[ci];
            if (!L) { R.missing.push(cl.ref.name); continue; }
            var B = cl.beats, cleared = {}; for (var q0 = 0; q0 < B.length; q0++) B[q0] = cp_snap(B[q0], fd);
            B.sort(function (a, b) { return a - b; });
            var i, b;
            R.clips++; R.beats += B.length;
            if (!L.comment) L.comment = CP_TAG + "-clip";

            /* velocity */
            if (st.velo && B.length && !cl.skipVelo) R.velo += cp_velo(L, B, st.velo.v, st.velo.p);
            if (cl.skipVelo) R.twix++;

            /* fade sur le clip */
            if (st.fade && B.length) {
                var op = L.property("ADBE Transform Group").property("ADBE Opacity"), fl = [];
                for (i = 0; i < B.length; i++) {
                    b = B[i];
                    fl.push({ t: Math.max(L.inPoint, b - fd), v: 100 }, { t: b, v: 100 - st.fade, i: 10, o: 10 }, { t: Math.min(L.outPoint - fd, b + 4 * fd), v: 100 });
                }
                cp_keys(op, fl, fd);
            }

            /* zoom + blur : un calque d'effet au-dessus du clip */
            var top = L;
            if ((st.zoom || st.blur) && B.length) {
                var adj = cp_adj(c, "✦ Carlly · " + L.name, L, L.inPoint, L.outPoint, 9);
                adj.motionBlur = true;
                top = adj;
                var fx = adj.property("ADBE Effect Parade");
                if (st.zoom) {
                    var tf = fx.addProperty("ADBE Geometry2"); tf.name = "CP · Zoom";
                    var sc = cp_prop(tf, ["ADBE Geometry2-0003"], 4), zl = [], z = st.zoom;
                    for (i = 0; i < B.length; i++) {
                        b = B[i];
                        var pv = i > 0 ? (B[i - 1] + b) / 2 : L.inPoint, nx = i < B.length - 1 ? (B[i + 1] + b) / 2 : L.outPoint - fd;
                        var t0 = Math.max(b - z.inS, pv), t2 = Math.min(b + z.outS, nx);
                        if (b - t0 < fd || t2 - b < fd) continue;
                        zl.push({ t: t0, v: 100, o: z.a }, { t: b, v: 100 + z.size, i: z.b, o: z.b }, { t: t2, v: 100, i: z.a });
                        R.zooms++;
                    }
                    cp_keys(sc, zl, fd);
                    if (st.center === 'perso') {
                        var nl = c.layers.addNull(c.duration);
                        nl.name = "✦ Center · " + L.name; nl.comment = CP_TAG; nl.label = 11;
                        nl.inPoint = L.inPoint; nl.outPoint = L.outPoint; nl.moveBefore(adj);
                        nl.property("ADBE Transform Group").property("ADBE Position").setValue([c.width / 2, c.height / 2]);
                        var ex = 'var n=thisComp.layer("' + nl.name.replace(/"/g, '\\"') + '");n.toComp(n.anchorPoint);';
                        cp_prop(tf, ["ADBE Geometry2-0001"], 1).expression = ex;
                        cp_prop(tf, ["ADBE Geometry2-0002"], 2).expression = ex;
                    }
                }
                if (st.blur) {
                    var gb = fx.addProperty("ADBE Gaussian Blur 2"); gb.name = "CP · Blur";
                    try { cp_prop(gb, ["ADBE Gaussian Blur 2-0003"], 3).setValue(1); } catch (e) { }
                    var bl = [];
                    for (i = 0; i < B.length; i++) {
                        b = B[i];
                        bl.push({ t: Math.max(L.inPoint, b - 2 * fd), v: 0 }, { t: b, v: st.blur, i: 20, o: 20 }, { t: Math.min(L.outPoint - fd, b + 4 * fd), v: 0 });
                    }
                    cp_keys(cp_prop(gb, ["ADBE Gaussian Blur 2-0001"], 1), bl, fd);
                }
            }

            /* zoom velocity */
            var faceName = cl.zoom ? cp_zoomClip(c, L, cl.zoom, R, ci) : null;
            if (cl.slide) cp_slideClip(c, L, cl.slide, R);
            if (cl.mute) { try { if (L.hasAudio) L.audioEnabled = false; } catch (em) { } }
            if (cl.blend) { try { L.frameBlendingType = FrameBlendingType.FRAME_MIX; c.frameBlending = true; } catch (eb) { } }
            if (cl.tile) {
                var fxL = L.property("ADBE Effect Parade"), hasT = false;
                for (var qt = 1; qt <= fxL.numProperties; qt++) if (fxL.property(qt).name === "CP \u00b7 Motion Tile") hasT = true;
                if (!hasT) { var mt2 = fxL.addProperty("ADBE Tile"); mt2.name = "CP \u00b7 Motion Tile";
                    try { cp_findP(mt2, ["ADBE Tile-0004"], /output width|largeur de sortie/i).setValue(300); cp_findP(mt2, ["ADBE Tile-0005"], /output height|hauteur de sortie/i).setValue(300); cp_findP(mt2, ["ADBE Tile-0006"], /mirror edges|bords en miroir/i).setValue(1); } catch (et) { } }
            }

            /* mes presets, beat par beat */
            var it = cl.presets; it.sort(function (a, b) { return a.t - b.t; });
            for (i = 0; i < it.length; i++) { try {
                var x = it[i], f = new File(x.path); x.t = cp_snap(x.t, fd);
                if (!f.exists) { R.missing.push(x.name); continue; }
                var dest = L, j, T1 = L.outPoint;
                for (j = 0; j < B.length; j++) if (B[j] > x.t + fd * 0.5) { T1 = B[j]; break; }
                if (x.fit === 'clip' || x.fit === 'ref') { x.t = cp_snap(L.inPoint, fd); T1 = cp_snap(L.outPoint, fd); x.stretch = true; }
                if (x.t1e) T1 = cp_snap(x.t1e, fd);
                /* preset qui anime le calque lui-même (ex. opacité du fade) : on vide d'abord ces clés sur la durée du clip */
                var lprops = [];
                if (x.layerProps) for (j = 0; j < x.layerProps.length; j++) { var lp = L.property("ADBE Transform Group").property(x.layerProps[j]); if (lp) { cp_clearKeys(lp, L.inPoint - fd, L.outPoint + fd); lprops.push(lp); } }
                var start = x.t;
                if (/twix/i.test(x.name || '') && !x.fit) { x.mode = 'clip'; x.stretch = true; }
                if (x.mode === 'adjust') {
                    var endT = Math.max(start + 2 * fd, T1);
                    dest = cp_adj(c, x.name, L, start, Math.min(endT, L.outPoint), 13, (P.fxFollow && faceName) ? faceName : null);
                    if (P.fxFollow && faceName) R.followed++;
                    dest.moveBefore(top);
                }
                var fxp = dest.property("ADBE Effect Parade"), before = [];
                for (j = 1; j <= fxp.numProperties; j++) before.push(fxp.property(j).matchName);
                var s = c.selectedLayers, ss = []; for (j = 0; j < s.length; j++) ss.push(s[j]);
                for (j = 0; j < ss.length; j++) ss[j].selected = false;
                dest.selected = true; c.time = start;
                dest.applyPreset(f); R.presets++;
                var fxn = dest.property("ADBE Effect Parade"), nl2 = [];
                for (j = before.length + 1; j <= fxn.numProperties; j++) nl2.push(fxn.property(j));
                R.tiles += cp_fixTiles(nl2, dest);
                if (x.mul && x.mul !== 1) cp_slideMul(nl2, dest, x.mul);
                if (x.amt && Math.abs(x.amt - 1) > 1e-3) cp_amt(nl2, x.amt);
                if (x.fit === 'ref') R.fitted += cp_fitRef(lprops.length ? lprops : nl2, x.t, T1, x.ref);
                else if (x.fit === 'clip') R.fitted += cp_stretch(nl2, x.t, T1, null, true);
                else if (x.stretch) R.stretched += cp_stretch(nl2, x.t, Math.min(T1, L.outPoint), fd);
                /* Soft : le centre de l'effet de zoom (ex. S_BlurMoCurves) suit la tête de la personne */
                if (x.face && cl.faceTrack && cl.faceTrack.length) R.faced += cp_faceCenter(nl2, dest, dest !== L ? false : true, cl.faceTrack, x.t, Math.min(T1, L.outPoint));
                else if (x.noPeak) { }
                else {
                    var span = cp_peakOnBeat(nl2, x.t, fd);
                    /* le calque d'effet doit couvrir les clés d'avant le beat */
                    if (span && x.mode === 'adjust') {
                        if (span.first < dest.inPoint) dest.inPoint = Math.max(0, span.first);
                        if (span.last + fd > dest.outPoint) dest.outPoint = Math.min(c.duration, span.last + fd);
                    }
                    if (span && span.first < x.t - fd * 0.5) R.anchored++;
                }
                if (x.mode !== 'adjust') {
                    fxp = dest.property("ADBE Effect Parade");
                    for (j = fxp.numProperties; j > before.length; j--) {
                        var ne = fxp.property(j), old = null, q;
                        if (x.fit !== 'clip' && x.fit !== 'ref') for (q = 1; q <= before.length; q++) if (fxp.property(q).matchName === ne.matchName) { old = fxp.property(q); break; }
                        if (old) {
                            if (!cleared[old.matchName]) { cp_clearKeys(old, L.inPoint, L.outPoint); cleared[old.matchName] = 1; }
                            cp_copyKeys(ne, old, fd * 2.5); ne.remove(); R.merged++;
                        }
                        else { ne.name = "CP \u00b7 " + ne.name; cleared[ne.matchName] = 1; }
                    }
                }
            } catch (ep) { R.errs.push(it[i].name + " (clip " + (ci + 1) + ") : " + ep.toString()); } }
            /* solids blancs (au-dessus de tout) */
            if (cl.solids && cl.solids.length) cp_solids(c, L, cl.solids, R);

            /* Twixtor : Input Frame Rate = FPS du clip */
            var fps = cp_clipFps(L);
            R.twixFps += cp_twixFps(L, fps);
            for (var aj = 1; aj <= c.numLayers; aj++) { var al = c.layer(aj); if (cp_ours(al) && al.inPoint < L.outPoint && al.outPoint > L.inPoint) R.twixFps += cp_twixFps(al, fps); }
            if (R.twixFps) R.fps = fps;
        }
    } catch (e) {
        c.time = prevT; try { var ds = c.selectedLayers, dl = []; for (var dq = 0; dq < ds.length; dq++) dl.push(ds[dq]); for (dq = 0; dq < dl.length; dq++) dl[dq].selected = false; } catch (eds) { }
    app.endUndoGroup();
        return cp_err("Error: " + e.toString() + (e.line ? " (line " + e.line + ")" : ""));
    }
    c.time = prevT; try { var ds2 = c.selectedLayers, dl2 = []; for (var dq2 = 0; dq2 < ds2.length; dq2++) dl2.push(ds2[dq2]); for (dq2 = 0; dq2 < dl2.length; dq2++) dl2[dq2].selected = false; } catch (eds2) { }
    app.endUndoGroup();
    R.ok = true;
    return cp_s(R);
}

/* ---------- 5 · Finitions ---------- */
function cp_finish(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i, l, done = [];
    app.beginUndoGroup("Carlly Auto: finishing");
    try {
        /* un seul calque d'effet sur toute la durée des clips : coloring + panning dessus */
        var list = [];
        if (P.coloring) list.push(["coloring", P.coloring]);
        if (P.panning) list.push(["panning", P.panning]);
        if (list.length) {
            for (i = c.numLayers; i >= 1; i--) { l = c.layer(i); if (l.comment === CP_TAG + "-fin") l.remove(); }
            var t0 = c.duration, t1 = 0;
            for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (cp_isClip(l)) { t0 = Math.min(t0, l.inPoint); t1 = Math.max(t1, l.outPoint); } }
            if (t1 <= t0) { t0 = 0; t1 = c.duration; }
            var g = cp_adj(c, "\u2726 Finishing", c.layer(1), t0, t1, 11);
            g.comment = CP_TAG + "-fin"; g.moveToBeginning();
            var s = c.selectedLayers, ss = []; for (i = 0; i < s.length; i++) ss.push(s[i]);
            for (i = 0; i < ss.length; i++) ss[i].selected = false;
            var pt = c.time;
            for (var k = 0; k < list.length; k++) {
                var f = new File(list[k][1]); if (!f.exists) continue;
                g.selected = true; c.time = t0; g.applyPreset(f); done.push(list[k][0]);
            }
            c.time = pt; g.selected = false;
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, done: done });
}


/* ---------- Finitions en 1 clic : un seul calque « ✦ Finitions » sur toute la durée des clips ---------- */
/* P = {kind:'coloring'|'panning', path|null, name} : remplace les effets de ce type par le nouveau preset */
function cp_finSet(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i, l, g = null, tag = "CP " + P.kind + " · ";
    app.beginUndoGroup("Carlly Auto: " + P.kind);
    try {
        for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (l.comment === CP_TAG + "-fin") { g = l; break; } }
        var t0 = c.duration, t1 = 0;
        for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (cp_isClip(l)) { t0 = Math.min(t0, l.inPoint); t1 = Math.max(t1, l.outPoint); } }
        if (t1 <= t0) { t0 = 0; t1 = c.duration; }
        if (!g) { if (!P.path) { app.endUndoGroup(); return cp_s({ ok: true }); } g = cp_adj(c, "✦ Finishing", c.layer(1), t0, t1, 11); g.comment = CP_TAG + "-fin"; g.moveToBeginning(); }
        else { g.inPoint = t0; g.outPoint = t1; }
        var fx = g.property("ADBE Effect Parade");
        for (i = fx.numProperties; i >= 1; i--) if (fx.property(i).name.indexOf(tag) === 0) fx.property(i).remove();
        if (P.path) {
            var f = new File(P.path); if (!f.exists) { app.endUndoGroup(); return cp_err("Preset not found."); }
            var n0 = fx.numProperties, s = c.selectedLayers, ss = []; for (i = 0; i < s.length; i++) ss.push(s[i]);
            for (i = 0; i < ss.length; i++) ss[i].selected = false;
            var pt = c.time; g.selected = true; c.time = t0; g.applyPreset(f); c.time = pt; g.selected = false;
            fx = g.property("ADBE Effect Parade");
            var nl = []; for (i = n0 + 1; i <= fx.numProperties; i++) { nl.push(fx.property(i)); }
            try { cp_fixTiles(nl, g); } catch (e1) { }
            for (i = 0; i < nl.length; i++) nl[i].name = tag + nl[i].name;
        }
        if (fx.numProperties === 0) g.remove();
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true });
}


/* ---------- Overlays : une vidéo par-dessus tout, sur toute la durée des clips, + ton preset ---------- */
function cp_ovlSet(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i, l;
    app.beginUndoGroup("Carlly Auto: overlay");
    try {
        for (i = c.numLayers; i >= 1; i--) { l = c.layer(i); if (l.comment === CP_TAG + "-ovl") l.remove(); }
        if (!P.path) { app.endUndoGroup(); return cp_s({ ok: true }); }
        var f = new File(P.path); if (!f.exists) { app.endUndoGroup(); return cp_err("Video not found."); }
        var item = null;
        for (i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); try { if (it instanceof FootageItem && it.file && it.file.fsName === f.fsName) { item = it; break; } } catch (e0) { } }
        if (!item) item = app.project.importFile(new ImportOptions(f));
        var t0 = c.duration, t1 = 0;
        for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (cp_isClip(l)) { t0 = Math.min(t0, l.inPoint); t1 = Math.max(t1, l.outPoint); } }
        if (t1 <= t0) { t0 = 0; t1 = c.duration; }
        var L = c.layers.add(item);
        L.name = "✦ Overlay · " + item.name; L.comment = CP_TAG + "-ovl"; L.label = 13;
        L.startTime = t0;
        /* plus courte que l'edit : elle tourne en boucle */
        if (item.duration > 0 && item.duration < t1 - t0 - c.frameDuration) {
            try { L.timeRemapEnabled = true; L.property("ADBE Time Remapping").expression = 'loopOut("cycle")'; } catch (e1) { }
        }
        L.inPoint = t0; L.outPoint = t1;
        /* remplir l'image */
        try { var k = Math.max(c.width / L.width, c.height / L.height) * 100; L.property("ADBE Transform Group").property("ADBE Scale").setValue([k, k]);
            L.property("ADBE Transform Group").property("ADBE Position").setValue([c.width / 2, c.height / 2]); } catch (e2) { }
        L.moveToBeginning();
        if (P.preset && new File(P.preset).exists) {
            var s = c.selectedLayers, ss = []; for (i = 0; i < s.length; i++) ss.push(s[i]);
            for (i = 0; i < ss.length; i++) ss[i].selected = false;
            var pt = c.time; L.selected = true; c.time = t0; L.applyPreset(new File(P.preset)); c.time = pt; L.selected = false;
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true });
}


/* ---------- WM : un calque texte « carlly and pris » avec la police choisie ---------- */
function cp_wmSet(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i, l, R = { ok: true };
    app.beginUndoGroup("Carlly Auto: WM");
    try {
        for (i = c.numLayers; i >= 1; i--) { l = c.layer(i); if (l.comment === CP_TAG + "-wm") l.remove(); }
        if (!P.ps) { app.endUndoGroup(); return cp_s(R); }
        var t0 = c.duration, t1 = 0;
        for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (cp_isClip(l)) { t0 = Math.min(t0, l.inPoint); t1 = Math.max(t1, l.outPoint); } }
        if (t1 <= t0) { t0 = 0; t1 = c.duration; }
        var T = c.layers.addText(P.text || "carlly and pris");
        T.name = "✦ WM"; T.comment = CP_TAG + "-wm"; T.label = 9;
        var sp = T.property("ADBE Text Properties").property("ADBE Text Document"), td = sp.value;
        td.resetCharStyle(); td.resetParagraphStyle();
        td.fontSize = Math.round(c.height * 0.045);
        td.applyFill = true; td.fillColor = [1, 1, 1]; td.applyStroke = false;
        td.justification = ParagraphJustification.CENTER_JUSTIFY;
        td.font = P.ps;
        sp.setValue(td);
        var got = sp.value.font;
        if (got !== P.ps && P.family) {
            /* pas trouvée par son nom PostScript : on essaie le nom de famille (AE 2024+) */
            try { var fl = app.fonts.getFontsByFamilyNameAndStyleName(P.family, P.style || "Regular"); if (fl && fl.length) { td = sp.value; td.fontObject = fl[0]; sp.setValue(td); got = sp.value.font; } } catch (e1) { }
        }
        R.font = got; R.installed = (got === P.ps) || (P.family && sp.value.fontFamily === P.family);
        T.startTime = 0; T.inPoint = t0; T.outPoint = t1;
        /* centré au milieu de la compo */
        var r = T.sourceRectAtTime(t0, false), ap = T.property("ADBE Transform Group").property("ADBE Anchor Point");
        ap.setValue([r.left + r.width / 2, r.top + r.height / 2]);
        T.property("ADBE Transform Group").property("ADBE Position").setValue([c.width / 2, c.height / 2]);
        T.moveToBeginning();
        /* ton preset de texte, posé dès qu'un texte est mis */
        if (P.preset && new File(P.preset).exists) {
            var sl = c.selectedLayers, sv = []; for (i = 0; i < sl.length; i++) sv.push(sl[i]);
            for (i = 0; i < sv.length; i++) sv[i].selected = false;
            var pt = c.time; T.selected = true; c.time = t0; T.applyPreset(new File(P.preset)); c.time = pt; T.selected = false;
            R.preset = true;
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s(R);
}


/* ---------- Files : importer un audio / sfx / scenepack dans la compo, à la tête de lecture ---------- */
function cp_importFile(enc) {
    var P = cp_dec(enc), c = cp_comp(), f = new File(P.path), i, item = null, made = false;
    if (!c && P.kind !== 'audio') return cp_err("Open your comp.");
    if (!f.exists) return cp_err("File not found.");
    app.beginUndoGroup("Carlly Auto: import");
    try {
        for (i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); try { if (it instanceof FootageItem && it.file && it.file.fsName === f.fsName) { item = it; break; } } catch (e0) { } }
        if (!item) item = app.project.importFile(new ImportOptions(f));
        var ad = Math.max(1 / 60, item.duration || 1);
        if (P.kind === 'audio') {
            /* pas de compo ouverte : on en crée une à la bonne taille, de la durée de l'audio */
            if (!c) {
                var N = P.nc || { w: 1080, h: 1080, fps: 60 }, nm = item.name.replace(/\.[^.]+$/, "");
                c = app.project.items.addComp(nm, Math.round(N.w), Math.round(N.h), 1, ad, N.fps); made = true;
            } else c.duration = ad;
            c.workAreaStart = 0; try { c.workAreaDuration = ad; } catch (ew) { }
        }
        var L = c.layers.add(item);
        L.startTime = P.kind === 'audio' ? 0 : c.time;
        if (P.kind === 'scp' && L.hasVideo && L.width && L.height) {
            var k = Math.max(c.width / L.width, c.height / L.height) * 100;
            L.property("ADBE Transform Group").property("ADBE Scale").setValue([k, k]);
            L.property("ADBE Transform Group").property("ADBE Position").setValue([c.width / 2, c.height / 2]);
        }
        L.label = P.kind === 'audio' ? 8 : P.kind === 'sfx' ? 11 : 13;
        for (i = 1; i <= c.numLayers; i++) c.layer(i).selected = false;
        L.selected = true;
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    if (made) try { c.openInViewer(); } catch (eo) { }
    return cp_s({ ok: true, name: item.name, at: c.time, made: made ? c.name : "", dur: P.kind === 'audio' ? c.duration : 0 });
}


/* ---------- Files : aperçu d'un scenepack (images rendues par After Effects) ---------- */
var CP_SCP = null;
function cp_scpPrev(enc) {
    var P = cp_dec(enc), f = new File(P.path), i, item = null, fresh = false;
    if (!f.exists) return cp_err("File not found.");
    cp_scpEnd();
    try {
        for (i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); try { if (it instanceof FootageItem && it.file && it.file.fsName === f.fsName) { item = it; break; } } catch (e0) { } }
        if (!item) { item = app.project.importFile(new ImportOptions(f)); fresh = true; }
        var w = item.width || 1080, h = item.height || 1920, k = Math.min(1, 240 / w), cw = Math.max(16, Math.round(w * k)), ch = Math.max(16, Math.round(h * k));
        var dur = Math.max(0.1, item.duration || 1);
        var pc = app.project.items.addComp("✦ CP preview scp", cw, ch, 1, dur, item.frameRate || 30);
        CP_SCP = { comp: pc.id, item: fresh ? item.id : 0 };
        var L = pc.layers.add(item);
        L.property("ADBE Transform Group").property("ADBE Scale").setValue([k * 100, k * 100]);
        L.property("ADBE Transform Group").property("ADBE Position").setValue([cw / 2, ch / 2]);
        var fo = new Folder(P.dir); if (!fo.exists) fo.create();
        var n = P.n || 12;
        for (i = 0; i < n; i++) {
            var t = Math.min(dur - pc.frameDuration, dur * (i + 0.5) / n), ff = new File(P.dir + "/f" + i + ".png");
            if (ff.exists) ff.remove();
            pc.saveFrameToPng(Math.max(0, t), ff);
        }
        return cp_s({ ok: true, n: n });
    } catch (e) { cp_scpEnd(); return cp_err("Preview: " + e.toString()); }
}
function cp_scpEnd() {
    if (CP_SCP) {
        try { var pc = app.project.itemByID(CP_SCP.comp); if (pc) pc.remove(); } catch (e) { }
        try { if (CP_SCP.item) { var it = app.project.itemByID(CP_SCP.item); if (it && it.usedIn.length === 0) it.remove(); } } catch (e2) { }
        CP_SCP = null;
    }
    return cp_s({ ok: true });
}


/* ---------- miniatures du système (les mêmes que dans l'Explorateur / le Finder) ---------- */
/* P = {list: fichier texte "source|destination" par ligne, ps1: script Windows, items:[[src,dst]] (Mac)} */
function cp_thumbs(enc) {
    var P = cp_dec(enc), out = "";
    try {
        if ($.os.indexOf("Windows") >= 0) {
            out = system.callSystem('powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + new File(P.ps1).fsName + '" -list "' + new File(P.list).fsName + '"');
        } else {
            for (var i = 0; i < P.items.length; i++) {
                var src = new File(P.items[i][0]), dst = new File(P.items[i][1]), tmp = dst.parent;
                system.callSystem('qlmanage -t -s 320 -o "' + tmp.fsName + '" "' + src.fsName + '"');
                var made = new File(tmp.fsName + "/" + src.name + ".png");
                if (made.exists) { if (dst.exists) dst.remove(); made.rename(dst.name); }
            }
        }
    } catch (e) { return cp_err("Thumbnails: " + e.toString()); }
    return cp_s({ ok: true });
}


/* ---------- WM : animation de texte (animateur + sélecteur d'expression) ---------- */
function cp_wmAnim(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), T = null, i;
    for (i = 1; i <= c.numLayers; i++) if (c.layer(i).comment === CP_TAG + "-wm") { T = c.layer(i); break; }
    if (!T) return cp_s({ ok: true, none: true });
    app.beginUndoGroup("Carlly Auto: WM animation");
    try {
        var an = T.property("ADBE Text Properties").property("ADBE Text Animators");
        for (i = an.numProperties; i >= 1; i--) if (an.property(i).name.indexOf("CP Anim") === 0) an.property(i).remove();
        if (P.expr) {
            /* lettres qui grossissent depuis leur centre */
            if (P.prop === 'scale' || P.prop === 'rotation') try { T.property("ADBE Text Properties").property("ADBE Text More Options").property("ADBE Text Anchor Point Align").setValue([0, -50]); } catch (e0) { }
            var a = an.addProperty("ADBE Text Animator"); a.name = "CP Anim · " + (P.name || "");
            var props = a.property("ADBE Text Animator Properties");
            if (P.prop === 'scale') props.addProperty("ADBE Text Scale 3D").setValue(P.val);
            else if (P.prop === 'opacity') props.addProperty("ADBE Text Opacity").setValue(P.val[0]);
            else if (P.prop === 'position') props.addProperty("ADBE Text Position 3D").setValue(P.val);
            else if (P.prop === 'rotation') props.addProperty("ADBE Text Rotation").setValue(P.val[0]);
            else if (P.prop === 'fill') props.addProperty("ADBE Text Fill Color").setValue(P.val);
            var sel = a.property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
            sel.property("ADBE Text Expressible Amount").expression = P.expr;
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true });
}

/* ---------- couleur de fond de la compo ouverte ---------- */
function cp_compBg(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), h = P.hex;
    app.beginUndoGroup("Carlly Auto: comp background");
    c.bgColor = [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
    app.endUndoGroup();
    return cp_s({ ok: true, comp: c.name });
}

/* ---------- nouvelle compo ---------- */
function cp_newComp(enc) {
    var P = cp_dec(enc);
    try {
        app.beginUndoGroup("Carlly Auto: new comp");
        var n = 1, name = "Carlly Pris edit";
        var names = {}; for (var i = 1; i <= app.project.numItems; i++) names[app.project.item(i).name] = 1;
        while (names[name + (n > 1 ? " " + n : "")]) n++;
        var c = app.project.items.addComp(name + (n > 1 ? " " + n : ""), Math.round(P.w), Math.round(P.h), 1, P.d, P.fps);
        app.endUndoGroup();
        try { c.openInViewer(); } catch (e1) { }
        return cp_s({ ok: true, name: c.name });
    } catch (e) { try { app.endUndoGroup(); } catch (e2) { } return cp_err("Error: " + e.toString()); }
}

/* ---------- Export ---------- */
function cp_export() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    try { app.project.renderQueue.items.add(c); }
    catch (e) { return cp_err(e.toString()); }
    try { app.project.renderQueue.showWindow(true); } catch (e2) { }
    return cp_s({ ok: true, comp: c.name });
}

/* ---------- Retirer ---------- */
function cp_takeBack() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var i, j, n = 0;
    app.beginUndoGroup("Carlly Auto: remove");
    n += cp_zoomReset(c);
    for (i = c.numLayers; i >= 1; i--) { var l = c.layer(i); if (cp_ours(l)) { l.remove(); n++; } }
    for (i = 1; i <= c.numLayers; i++) {
        var L = c.layer(i);
        if (!cp_clipTag(L)) continue;
        try { if (L.timeRemapEnabled) L.timeRemapEnabled = false; } catch (e) { }
        var op = L.property("ADBE Transform Group").property("ADBE Opacity");
        while (op.numKeys > 0) op.removeKey(1); op.setValue(100);
        var fx = L.property("ADBE Effect Parade");
        for (j = fx.numProperties; j >= 1; j--) if (fx.property(j).name.indexOf("CP · ") === 0 || fx.property(j).name.indexOf("CP tr · ") === 0) fx.property(j).remove();
        try { if (L.hasAudio && !L.audioEnabled) L.audioEnabled = true; } catch (e5) { }
        try { L.frameBlendingType = FrameBlendingType.NO_FRAME_BLEND; } catch (e6) { }
        if (L.comment === CP_TAG + "-clip") L.comment = ""; n++;
    }
    app.endUndoGroup();
    return cp_s({ ok: true, count: n });
}


/* ================= GRAPHS (courbes de vitesse, façon Flow) =================
   courbe cubic-bezier (x1,y1,x2,y2) entre deux clés A -> B :
   départ de A : influence = x1, vitesse = (y1/x1)·Δ/T ; arrivée sur B : influence = 1-x2, vitesse = ((1-y2)/(1-x2))·Δ/T */
function cp_gSelected() {
    var c = cp_comp(); if (!c) return null;
    var out = [], sp = c.selectedProperties, i;
    for (i = 0; i < sp.length; i++) {
        var p = sp[i];
        if (p.propertyType !== PropertyType.PROPERTY || !p.canVaryOverTime || p.numKeys < 2) continue;
        var ks = p.selectedKeys; if (!ks || !ks.length) continue;
        var segs = [], j, sorted = ks.slice().sort(function (a, b) { return a - b; });
        if (sorted.length === 1) { if (sorted[0] < p.numKeys) segs.push(sorted[0]); else segs.push(sorted[0] - 1); }
        else for (j = 0; j < sorted.length - 1; j++) if (sorted[j + 1] === sorted[j] + 1) segs.push(sorted[j]);
        if (segs.length) out.push({ p: p, segs: segs });
    }
    return out;
}
function cp_gDims(p) {
    var t = p.propertyValueType;
    if (t === PropertyValueType.TwoD_SPATIAL || t === PropertyValueType.ThreeD_SPATIAL) return 0; /* spatial : 1 seul ease */
    if (t === PropertyValueType.TwoD) return 2;
    if (t === PropertyValueType.ThreeD) return 3;
    return 1;
}
function cp_gDelta(p, a, b, dim) {
    var va = p.keyValue(a), vb = p.keyValue(b);
    if (dim === 0) { var q = 0; for (var i = 0; i < va.length; i++) q += (vb[i] - va[i]) * (vb[i] - va[i]); return [Math.sqrt(q)]; }
    if (dim === 1) return [(typeof vb === 'number' ? vb - va : 0)];
    var o = []; for (var k = 0; k < dim; k++) o.push(vb[k] - va[k]); return o;
}
function cp_graphApply(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var G = cp_dec(enc), list = cp_gSelected();
    if (!list || !list.length) return cp_err("Select at least 2 consecutive keyframes (in the timeline).");
    var x1 = Math.max(0.001, Math.min(1, G.x1)), x2 = Math.max(0, Math.min(0.999, G.x2)), y1 = G.y1, y2 = G.y2, n = 0, i, j, d;
    app.beginUndoGroup("Carlly Auto: graph");
    try {
        for (i = 0; i < list.length; i++) {
            var p = list[i].p, dim = cp_gDims(p), spatial = dim === 0;
            for (j = 0; j < list[i].segs.length; j++) {
                var a = list[i].segs[j], b = a + 1, T = p.keyTime(b) - p.keyTime(a);
                if (T <= 0) continue;
                var D = cp_gDelta(p, a, b, dim);
                var outA = p.keyOutTemporalEase(a), inB = p.keyInTemporalEase(b), na = [], nb = [];
                for (d = 0; d < D.length; d++) {
                    var s1 = (x1 > 0.0005 ? y1 / x1 : 0) * D[d] / T, s2 = ((1 - x2) > 0.0005 ? (1 - y2) / (1 - x2) : 0) * D[d] / T;
                    if (spatial) { s1 = Math.max(0, s1); s2 = Math.max(0, s2); }
                    na.push(new KeyframeEase(s1, Math.max(0.1, Math.min(100, x1 * 100))));
                    nb.push(new KeyframeEase(s2, Math.max(0.1, Math.min(100, (1 - x2) * 100))));
                }
                p.setInterpolationTypeAtKey(a, p.keyInInterpolationType(a), KeyframeInterpolationType.BEZIER);
                p.setInterpolationTypeAtKey(b, KeyframeInterpolationType.BEZIER, p.keyOutInterpolationType(b));
                p.setTemporalEaseAtKey(a, p.keyInTemporalEase(a), na);
                p.setTemporalEaseAtKey(b, nb, p.keyOutTemporalEase(b));
                n++;
            }
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, segments: n });
}
/* lit la courbe du premier segment sélectionné */
function cp_graphRead() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var list = cp_gSelected();
    if (!list || !list.length) return cp_err("Select 2 consecutive keyframes to read their curve.");
    var p = list[0].p, a = list[0].segs[0], b = a + 1, T = p.keyTime(b) - p.keyTime(a), dim = cp_gDims(p), D = cp_gDelta(p, a, b, dim), d = 0;
    for (var k = 0; k < D.length; k++) if (Math.abs(D[k]) > Math.abs(D[d])) d = k;
    if (Math.abs(D[d]) < 1e-9 || T <= 0) return cp_err("These 2 keyframes have the same value: no curve to read.");
    if (p.keyOutInterpolationType(a) !== KeyframeInterpolationType.BEZIER && p.keyInInterpolationType(b) !== KeyframeInterpolationType.BEZIER) return cp_s({ ok: true, x1: 0, y1: 0, x2: 1, y2: 1 });
    var oa = p.keyOutTemporalEase(a)[spatialIdx(d, dim)], ib = p.keyInTemporalEase(b)[spatialIdx(d, dim)];
    var x1 = oa.influence / 100, x2 = 1 - ib.influence / 100;
    var y1 = oa.speed * x1 * T / D[d], y2 = 1 - ib.speed * (1 - x2) * T / D[d];
    return cp_s({ ok: true, x1: x1, y1: y1, x2: x2, y2: y2 });
}
function spatialIdx(d, dim) { return dim === 0 ? 0 : d; }


/* ---------- Loop : précompose tout sauf l'audio (et sauf l'intro vide), puis duplique la précompo au dernier beat ---------- */
function cp_hasStuff(c, L) {
    var fd = c.frameDuration, i, l, j, tr;
    try { if (L.property("ADBE Effect Parade").numProperties > 0) return true; } catch (e) { }
    try { tr = L.property("ADBE Transform Group"); for (j = 1; j <= tr.numProperties; j++) if (tr.property(j).numKeys > 0 || tr.property(j).expressionEnabled) return true; } catch (e2) { }
    try { if (L.parent) return true; } catch (e3) { }
    for (i = 1; i <= c.numLayers; i++) {
        l = c.layer(i); if (l === L || cp_isAudio(l) || cp_isClip(l)) continue;
        if (l.comment === CP_TAG + "-fin" || l.comment === CP_TAG + "-ovl" || l.comment === CP_TAG + "-wm") continue; /* les finitions couvrent tout : ça ne compte pas */
        if (Math.min(l.outPoint, L.outPoint) - Math.max(l.inPoint, L.inPoint) > fd) return true;
    }
    return false;
}
function cp_loopPrecomp(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var i, l, P = cp_dec(enc) || {};
    /* le premier beat : beats du panneau + marqueurs de l'audio / de la compo */
    var beats = (P.beats || []).slice(), mk = null, k, fd = c.frameDuration;
    for (i = 1; i <= c.numLayers; i++) if (cp_isAudio(c.layer(i))) { mk = c.layer(i).marker; break; }
    if (mk) for (i = 1; i <= mk.numKeys; i++) beats.push(mk.keyTime(i));
    try { mk = c.markerProperty; for (i = 1; i <= mk.numKeys; i++) beats.push(mk.keyTime(i)); } catch (e0) { }
    if (!beats.length) return cp_err("No beats: mark them first (step 2).");
    var b0 = beats[0]; for (k = 1; k < beats.length; k++) b0 = Math.min(b0, beats[k]);
    var idx = [], t0 = c.duration, t1 = 0, skipped = 0;
    for (i = 1; i <= c.numLayers; i++) {
        l = c.layer(i);
        if (cp_isAudio(l)) continue;
        if (l.outPoint <= b0 + fd) { skipped++; continue; } /* tout ce qui est avant le premier beat reste dehors */
        idx.push(i); t0 = Math.min(t0, l.inPoint); t1 = Math.max(t1, l.outPoint);
    }
    if (!idx.length) return cp_err("Nothing after the first beat.");
    t0 = Math.max(t0, b0);
    app.beginUndoGroup("Carlly Auto: precompose");
    try {
        var nm = P.name || (c.name + " · base");
        var L = cp_pcAdjust(c, idx, nm), fdp = c.frameDuration;
        if (L) { L.name = "base"; L.comment = CP_TAG + "-pc"; var a0 = Math.max(t0, L.inPoint), a1 = Math.min(t1, L.outPoint); L.inPoint = a0; L.outPoint = a1; L.label = 11; }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, n: idx.length, skipped: skipped, t0: t0, t1: t1, b0: b0 });
}
function cp_loopDup(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc) || {}, i, l, B = null, fd = c.frameDuration;
    for (i = 1; i <= c.numLayers; i++) if (c.layer(i).comment === CP_TAG + "-pc") { B = c.layer(i); break; }
    if (!B) return cp_err("Precompose first (button on the left).");
    /* uniquement les beats lus par l'extension à l'étape 2 (pas ceux de la précompo) */
    var beats = P.beats || [], last = -1;
    if (!beats.length) return cp_err("No beats: do step 2 first.");
    for (i = 0; i < beats.length; i++) if (beats[i] < c.duration - fd && beats[i] > last) last = beats[i];
    if (last < 0) return cp_err("No beat inside the comp.");
    app.beginUndoGroup("Carlly Auto: duplicate");
    try {
        for (i = c.numLayers; i >= 1; i--) if (c.layer(i).comment === CP_TAG + "-pcdup") c.layer(i).remove();
        var len = B.outPoint - B.inPoint, D = B.duplicate();
        D.startTime = B.startTime + (last - B.inPoint);
        D.inPoint = last; D.outPoint = Math.min(c.duration, last + len);
        D.name = "copy"; D.comment = CP_TAG + "-pcdup"; D.label = 1;
        D.moveBefore(B);
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, at: last });
}


/* ---------- Transitions : presets « in » (clés au début du clip) et « out » (dernière clé à la fin du clip) ---------- */
/* P = {path, name, dir:'in'|'out', off:bool} — sur les clips sélectionnés, sinon sur tous les clips */
function cp_trSet(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i, j, l, fd = c.frameDuration, tag = "CP tr · " + P.name, R = { ok: true, n: 0 };
    var sel = c.selectedLayers, L = [];
    for (i = 0; i < sel.length; i++) if (cp_isClip(sel[i])) L.push(sel[i]);
    if (!L.length) for (i = 1; i <= c.numLayers; i++) if (cp_isClip(c.layer(i))) L.push(c.layer(i));
    if (!L.length) return cp_err("No clips in this comp.");
    app.beginUndoGroup("Carlly Auto: transition");
    try {
        for (i = 1; i <= c.numLayers; i++) {
            l = c.layer(i); if (!cp_isClip(l)) continue;
            var fx0 = l.property("ADBE Effect Parade");
            for (j = fx0.numProperties; j >= 1; j--) if (fx0.property(j).name === tag) fx0.property(j).remove();
        }
        if (P.off) { app.endUndoGroup(); return cp_s(R); }
        var f = new File(P.path); if (!f.exists) { app.endUndoGroup(); return cp_err("Preset not found."); }
        var ss = []; for (i = 0; i < sel.length; i++) ss.push(sel[i]);
        for (i = 0; i < ss.length; i++) ss[i].selected = false;
        var pt = c.time;
        for (i = 0; i < L.length; i++) {
            var A = L[i], fx = A.property("ADBE Effect Parade"), n0 = fx.numProperties;
            c.time = A.inPoint; A.selected = true; A.applyPreset(f); A.selected = false;
            fx = A.property("ADBE Effect Parade");
            var nl = []; for (j = n0 + 1; j <= fx.numProperties; j++) nl.push(fx.property(j));
            if (!nl.length) continue;
            /* étirées sur tout le clip, forme du graph gardée : 1ère clé au début, dernière à la fin */
            if (!cp_stretch(nl, A.inPoint, A.outPoint - fd, fd, true)) {
                var kt = cp_keyTimes(nl);
                if (kt.length) { var d = P.dir === 'out' ? (A.outPoint - fd) - kt[0] : A.inPoint - kt[0]; cp_retime(nl, function (t) { return t + d; }, 1, fd); }
            }
            for (j = 0; j < nl.length; j++) nl[j].name = tag;
            R.n++; (R.keys = R.keys || []).push(A.name + "@" + A.inPoint.toFixed(3));
        }
        c.time = pt;
        for (i = 0; i < ss.length; i++) try { ss[i].selected = true; } catch (e1) { }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s(R);
}


/* ======================= TOOLS ======================= */
/* précompose les calques idx comme « Move all attributes » + « Adjust composition duration to the time span of the selected layers » */
function cp_pcAdjust(c, idx, nm) {
    /* comme Hyper Speed : chaque précompo = le clip seul, à la cadence du clip, de la longueur exacte du clip, le clip commence à 0 */
    idx = idx.slice().sort(function (x, y) { return x - y; });
    var T0 = 1e9, T1 = -1e9, i, j, q, lk, orig = [], fps = 0;
    for (i = 0; i < idx.length; i++) {
        q = c.layer(idx[i]);
        orig.push({ st: q.startTime, inp: q.inPoint, out: q.outPoint });
        T0 = Math.min(T0, q.inPoint); T1 = Math.max(T1, q.outPoint);
        try { if (!fps && q.source && q.source.frameRate) fps = q.source.frameRate; } catch (e) { }
    }
    var pc = c.layers.precompose(idx, nm, true), L = null;
    for (i = 1; i <= c.numLayers; i++) { var cl = c.layer(i); try { if (cl.source && cl.source.id === pc.id) { L = cl; break; } } catch (ea) { } }
    if (!L) { try { L = c.layer(idx[0]); } catch (eb) { } }
    /* timecode de départ à 0 AVANT tout (sinon les temps sont décalés et la précompo est noire) */
    try { pc.displayStartTime = 0; } catch (ec) { }
    if (idx.length === 1 && fps > 0) { try { pc.frameRate = fps; } catch (ed) { } }
    var span = T1 - T0, pfd = pc.frameDuration;
    if (pc.duration < span) pc.duration = Math.ceil(span / pfd - 1e-6) * pfd;
    for (j = 1; j <= pc.numLayers && j <= orig.length; j++) {
        q = pc.layer(j); var o = orig[j - 1]; lk = q.locked; if (lk) q.locked = false;
        q.startTime = o.st - T0;
        try { q.outPoint = o.out - T0; q.inPoint = o.inp - T0; } catch (ee) { }
        if (lk) q.locked = true;
    }
    pc.duration = Math.max(pfd, Math.ceil(span / pfd - 1e-6) * pfd);
    try { pc.workAreaStart = 0; pc.workAreaDuration = pc.duration; } catch (ef) { }
    if (L) { L.startTime = T0; try { L.inPoint = T0; L.outPoint = T1; } catch (eg) { } }
    return L;
}
function cp_toolPrecomp(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc) || {}, idx = [], i, l;
    /* Precomp all clips : si des calques sont sélectionnés, seulement eux (chacun dans sa précompo) ; sinon tous les clips */
    var sel = c.selectedLayers, picked = false;
    if (P.clips && sel.length) { for (i = 0; i < sel.length; i++) if (!cp_isAudio(sel[i])) idx.push(sel[i].index); picked = idx.length > 0; }
    if (!picked) for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (P.clips ? cp_isClip(l) || cp_clipTag(l) : true) idx.push(i); }
    if (!idx.length) return cp_err(P.clips ? "No clips in this comp." : "This comp is empty.");
    idx.sort(function (x, y) { return x - y; });
    app.beginUndoGroup("Carlly Auto: precompose");
    var L;
    try {
        if (P.clips) {
            /* chaque clip dans sa propre précompo (l'index du calque ne change pas quand on le précompose seul) */
            for (i = 0; i < idx.length; i++) { var nm = c.layer(idx[i]).name; L = cp_pcAdjust(c, [idx[i]], nm + " · comp"); if (L) L.name = nm; }
        } else { L = cp_pcAdjust(c, idx, c.name + " · all"); if (L) L.selected = true; }
    }
    catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, n: idx.length, sel: picked, name: L ? L.source.name : "" });
}
function cp_toolEnter() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var sel = c.selectedLayers, i, L = null;
    for (i = 0; i < sel.length; i++) if (sel[i].source && sel[i].source instanceof CompItem) { L = sel[i]; break; }
    if (!L) return cp_err("Select a precomp layer first.");
    try { L.source.openInViewer(); } catch (e) { return cp_err("Error: " + e.toString()); }
    return cp_s({ ok: true, name: L.source.name });
}
/* point d'ancrage sur un coin / bord / centre, sans bouger le calque */
function cp_toolAnchor(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), sel = c.selectedLayers, i, n = 0, skip = 0;
    if (!sel.length) return cp_err("Select your layers first.");
    app.beginUndoGroup("Carlly Auto: anchor point");
    try {
        for (i = 0; i < sel.length; i++) {
            var L = sel[i], tr, ap, pos, sc, rot, r;
            try { tr = L.property("ADBE Transform Group"); ap = tr.property("ADBE Anchor Point"); pos = tr.property("ADBE Position"); } catch (e1) { skip++; continue; }
            if (!ap || !pos || ap.numKeys > 0 || (pos.dimensionsSeparated ? false : pos.numKeys > 0)) { skip++; continue; }
            try { r = L.sourceRectAtTime(c.time, false); } catch (e2) { skip++; continue; }
            var a0 = ap.value, nx = r.left + r.width * P.x, ny = r.top + r.height * P.y;
            var dx = nx - a0[0], dy = ny - a0[1];
            sc = tr.property("ADBE Scale").value; rot = 0;
            try { rot = tr.property(L.threeDLayer ? "ADBE Rotate Z" : "ADBE Rotate Z").value * Math.PI / 180; } catch (e3) { }
            var sx = dx * sc[0] / 100, sy = dy * sc[1] / 100;
            var px = sx * Math.cos(rot) - sy * Math.sin(rot), py = sx * Math.sin(rot) + sy * Math.cos(rot);
            ap.setValue(a0.length > 2 ? [nx, ny, a0[2]] : [nx, ny]);
            if (pos.dimensionsSeparated) {
                var X = tr.property("ADBE Position_0"), Y = tr.property("ADBE Position_1");
                if (X.numKeys || Y.numKeys) { ap.setValue(a0); skip++; continue; }
                X.setValue(X.value + px); Y.setValue(Y.value + py);
            } else { var p0 = pos.value; pos.setValue(p0.length > 2 ? [p0[0] + px, p0[1] + py, p0[2]] : [p0[0] + px, p0[1] + py]); }
            n++;
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, n: n, skip: skip });
}
/* ajoute un calque (au-dessus de la sélection) ou coupe à la tête de lecture */
function cp_toolAdd(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), k = P.kind, sel = c.selectedLayers, top = null, i, L = null, ctr = [c.width / 2, c.height / 2];
    for (i = 0; i < sel.length; i++) if (!top || sel[i].index < top.index) top = sel[i];
    app.beginUndoGroup("Carlly Auto: " + k);
    try {
        if (k === 'split') {
            if (!sel.length) { app.endUndoGroup(); return cp_err("Select the layers to split."); }
            app.executeCommand(app.findMenuCommandId("Split Layer"));
            app.endUndoGroup(); return cp_s({ ok: true });
        }
        if (k === 'solid') {
            var hx = String(P.color || "000000").replace("#", ""), col = [parseInt(hx.substr(0, 2), 16) / 255, parseInt(hx.substr(2, 2), 16) / 255, parseInt(hx.substr(4, 2), 16) / 255];
            L = c.layers.addSolid(col, P.name || "Solid", c.width, c.height, c.pixelAspect, c.duration);
        }
        else if (k === 'adj') { L = c.layers.addSolid([1, 1, 1], "Adjustment Layer", c.width, c.height, c.pixelAspect, c.duration); L.adjustmentLayer = true; }
        else if (k === 'shape') { L = c.layers.addShape(); L.name = "Shape Layer"; }
        else if (k === 'null') { L = c.layers.addNull(c.duration); L.name = "Null"; }
        else if (k === 'text') { L = c.layers.addText("Text"); L.property("ADBE Transform Group").property("ADBE Position").setValue(ctr); }
        else if (k === 'camera') L = c.layers.addCamera("Camera", ctr);
        else if (k === 'light') { L = c.layers.addLight("Light", ctr); }
        else { app.endUndoGroup(); return cp_err("Unknown tool."); }
        if (L && top) L.moveBefore(top);
        if (L) { for (i = 1; i <= c.numLayers; i++) c.layer(i).selected = false; L.selected = true; }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, name: L ? L.name : "" });
}

/* pipette : fige l'écran, curseur pipette + loupe, clic = couleur */
function cp_eyeFiles() { var t = Folder.temp.fsName; return { out: new File(t + "/cp_eye_out.txt"), go: new File(t + "/cp_eye_go.txt"), ready: new File(t + "/cp_eye_ready.txt") }; }
function cp_eyeWarm(F) { if (!F.ready.exists) return false; if (new Date().getTime() - F.ready.modified.getTime() < 6000) return true; try { F.ready.remove(); } catch (e) { } return false; }
function cp_eyeLaunch(P, wait) {
    /* lancement sans callSystem (qui bloquait After Effects tant que la pipette tournait) */
    var F = cp_eyeFiles(), ps1 = new File(P.ps1).fsName, q = function (x) { return '""' + x + '""'; };
    var v = new File(Folder.temp.fsName + "/cp_eye_launch.vbs");
    v.encoding = "CP1252"; v.lineFeed = "Windows"; v.open("w");
    v.writeln('CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File ' + q(ps1) + ' -out ' + q(F.out.fsName) + ' -go ' + q(F.go.fsName) + ' -ready ' + q(F.ready.fsName) + '", 0, False');
    v.close();
    return v.execute();
}
/* préchauffe la pipette en arrière-plan (aucune fenêtre) : le clic sur l'icône devient instantané */
function cp_eyePrep(enc) {
    if ($.os.indexOf("Windows") < 0) return cp_s({ ok: true });
    var P = cp_dec(enc), F = cp_eyeFiles();
    if (cp_eyeWarm(F)) return cp_s({ ok: true, warm: true });
    try { F.go.remove(); } catch (e) { }
    try { cp_eyeLaunch(P, false); } catch (e2) { return cp_err(e2.toString()); }
    return cp_s({ ok: true });
}
function cp_eyedrop(enc) {
    var P = cp_dec(enc), f = new File(P.ps1);
    if (!f.exists) return cp_err("Eyedropper script missing: " + f.fsName);
    if ($.os.indexOf("Windows") < 0) return cp_err("The eyedropper works on Windows only.");
    var F = cp_eyeFiles(), txt = "", i;
    try { F.out.remove(); } catch (e0) { }
    /* le processus préchauffé attend le fichier « go » ; sinon on le lance (il le trouvera tout de suite) */
    var warm = cp_eyeWarm(F);
    F.go.open("w"); F.go.write("go"); F.go.close();
    if (!warm) { try { cp_eyeLaunch(P, false); } catch (e1) { } }
    for (i = 0; i < 6000 && !F.out.exists; i++) $.sleep(30);  /* jusqu'à 3 min pour cliquer */
    $.sleep(20);
    if (F.out.exists) { F.out.open("r"); txt = F.out.read(); F.out.close(); try { F.out.remove(); } catch (e2) { } }
    try { F.go.remove(); } catch (e3) { }
    var m = txt.match(/CP:(#[0-9A-Fa-f]{6})/);
    if (m) return cp_s({ ok: true, color: m[1].toUpperCase() });
    if (txt.indexOf("CP:CANCEL") >= 0) return cp_s({ ok: true, color: "" });
    var c = -1; try { c = $.colorPicker(P.cur ? parseInt(String(P.cur).replace("#", ""), 16) : -1); } catch (e4) { }
    var er = txt.match(/CPERR:(.*)/), why = er ? er[1] : "no answer";
    if (c >= 0) return cp_s({ ok: true, color: "#" + ("000000" + c.toString(16)).slice(-6).toUpperCase(), fallback: why });
    return cp_err("Eyedropper failed: " + why);
}

/* Unprecomp : remet le contenu des précompos sélectionnées dans la compo, au même endroit, puis enlève la précompo */
function cp_toolUnprecomp() {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var sel = c.selectedLayers, Ls = [], i, j, n = 0, all = [];
    for (i = 0; i < sel.length; i++) if (sel[i].source && sel[i].source instanceof CompItem) Ls.push(sel[i]);
    if (!Ls.length) return cp_err("Select the precomps to unprecomp.");
    app.beginUndoGroup("Carlly Auto: unprecomp");
    try {
        for (i = 0; i < Ls.length; i++) {
            var L = Ls[i], pc = L.source, off = L.startTime, a = L.inPoint, b = L.outPoint, made = [];
            for (j = 1; j <= pc.numLayers; j++) {
                var q = pc.layer(j), k, ids = {}, nl = null;
                /* rien de sélectionné pendant la copie (sinon After Effects la colle à côté de la sélection) + on retrouve la copie par son id */
                for (k = 1; k <= c.numLayers; k++) { c.layer(k).selected = false; try { ids[c.layer(k).id] = 1; } catch (e0) { } }
                q.copyToComp(c);
                for (k = 1; k <= c.numLayers; k++) { var ck = c.layer(k), kid = null; try { kid = ck.id; } catch (e3) { } if (kid !== null && kid !== undefined && !ids[kid]) { nl = ck; break; } }
                if (!nl) nl = c.layer(1);
                nl.moveBefore(L);
                nl.startTime = q.startTime + off;
                var ni = Math.max(q.inPoint + off, a), no = Math.min(q.outPoint + off, b);
                if (no - ni <= 1e-6) { nl.remove(); continue; }
                try { nl.outPoint = no; nl.inPoint = ni; nl.outPoint = no; } catch (e1) { }
                made.push(nl); n++;
            }
            L.remove();
            try { if (!pc.usedIn.length) pc.remove(); } catch (e2) { }
            for (j = 0; j < made.length; j++) all.push(made[j]);
        }
        for (j = 0; j < all.length; j++) try { all[j].selected = true; } catch (e4) { }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, n: n, p: Ls.length });
}


/* Transition sur UN clip (grille) : P = {path, name, dir, idx, nm, inP, on} */
function cp_trClip(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), fd = c.frameDuration, tag = "CP tr · " + P.name, A = null, i, j;
    try { var l0 = c.layer(P.idx); if (l0 && l0.name === P.nm) A = l0; } catch (e0) { }
    if (!A) for (i = 1; i <= c.numLayers; i++) { var l = c.layer(i); if (l.name === P.nm && Math.abs(l.inPoint - P.inP) < 0.01) { A = l; break; } }
    if (!A) return cp_err("Clip not found: run step 1 again.");
    app.beginUndoGroup("Carlly Auto: transition");
    try {
        var fx0 = A.property("ADBE Effect Parade");
        for (j = fx0.numProperties; j >= 1; j--) if (fx0.property(j).name === tag) fx0.property(j).remove();
        if (P.on) {
            var f = new File(P.path); if (!f.exists) { app.endUndoGroup(); return cp_err("Preset not found."); }
            var sel = c.selectedLayers, ss = [], pt = c.time;
            for (i = 0; i < sel.length; i++) { ss.push(sel[i]); sel[i].selected = false; }
            var fx = A.property("ADBE Effect Parade"), n0 = fx.numProperties;
            c.time = A.inPoint; A.selected = true; A.applyPreset(f); A.selected = false;
            fx = A.property("ADBE Effect Parade");
            var nl = []; for (j = n0 + 1; j <= fx.numProperties; j++) nl.push(fx.property(j));
            if (nl.length && !cp_stretch(nl, A.inPoint, A.outPoint - fd, fd, true)) {
                var kt = cp_keyTimes(nl);
                if (kt.length) { var d = A.inPoint - kt[0]; cp_retime(nl, function (t) { return t + d; }, 1, fd); }
            }
            for (j = 0; j < nl.length; j++) nl[j].name = tag;
            c.time = pt;
            for (i = 0; i < ss.length; i++) try { ss[i].selected = true; } catch (e1) { }
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true });
}


/* ======================= CARLLY AUTO ======================= */
/* intensité Gentle / Normal / Extreme : on agrandit ou réduit l'écart de chaque clé par rapport à la 1re clé */
function cp_amtProp(p, k) {
    var n = 0, i;
    if (p.propertyType === PropertyType.PROPERTY) {
        var t = p.propertyValueType;
        if (!p.numKeys || p.numKeys < 2) return 0;
        if (t !== PropertyValueType.OneD && t !== PropertyValueType.TwoD && t !== PropertyValueType.ThreeD && t !== PropertyValueType.TwoD_SPATIAL && t !== PropertyValueType.ThreeD_SPATIAL) return 0;
        var base = p.keyValue(1);
        for (i = 2; i <= p.numKeys; i++) {
            var v = p.keyValue(i), nv;
            if (base instanceof Array) { nv = []; for (var d = 0; d < v.length; d++) nv.push(base[d] + (v[d] - base[d]) * k); }
            else nv = base + (v - base) * k;
            try { p.setValueAtKey(i, nv); n++; } catch (e) { }
        }
        return n;
    }
    for (i = 1; i <= p.numProperties; i++) n += cp_amtProp(p.property(i), k);
    return n;
}
function cp_amt(fxList, k) { var n = 0; for (var i = 0; i < fxList.length; i++) { try { n += cp_amtProp(fxList[i], k); } catch (e) { } } return n; }

/* outro : ton nom en texte au centre, qui apparaît puis disparaît à la fin */
function cp_outro(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i;
    app.beginUndoGroup("Carlly Auto: outro");
    try {
        for (i = c.numLayers; i >= 1; i--) if (c.layer(i).comment === CP_TAG + "-outro") c.layer(i).remove();
        if (P.on && P.text) {
            var L = c.layers.addText(P.text), d = Math.min(P.dur || 1.5, c.duration);
            L.comment = CP_TAG + "-outro"; L.name = "✦ Outro";
            var td = L.property("ADBE Text Properties").property("ADBE Text Document"), doc = td.value;
            doc.fontSize = Math.round(c.height / 14); doc.fillColor = [1, 1, 1]; doc.applyFill = true; doc.justification = ParagraphJustification.CENTER_JUSTIFY;
            try { if (P.font) doc.font = P.font; } catch (e1) { }
            td.setValue(doc);
            var r = L.sourceRectAtTime(0, false), tg = L.property("ADBE Transform Group");
            tg.property("ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]);
            tg.property("ADBE Position").setValue([c.width / 2, c.height / 2]);
            L.inPoint = c.duration - d; L.outPoint = c.duration;
            var op = tg.property("ADBE Opacity"), t0 = c.duration - d;
            op.setValueAtTime(t0, 0); op.setValueAtTime(t0 + d * 0.3, 100); op.setValueAtTime(c.duration - d * 0.2, 100); op.setValueAtTime(c.duration - c.frameDuration, 0);
        }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true });
}
/* fin de la musique : le son baisse doucement sur les dernières secondes */
function cp_songFade(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), A = null, i;
    for (i = 1; i <= c.numLayers; i++) if (cp_isAudio(c.layer(i))) { A = c.layer(i); break; }
    if (!A) return cp_s({ ok: true, none: true });
    app.beginUndoGroup("Carlly Auto: song outro");
    try {
        var lv = A.property("ADBE Audio Group").property("ADBE Audio Levels"), end = Math.min(A.outPoint, c.duration), d = P.dur || 1.5;
        for (i = lv.numKeys; i >= 1; i--) if (lv.keyTime(i) >= end - d - 0.01) lv.removeKey(i);
        if (P.on) { lv.setValueAtTime(end - d, [0, 0]); lv.setValueAtTime(end, [-48, -48]); }
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true });
}
/* motion blur : sur tous les clips et calques d'effets + la compo */
function cp_mblur(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    var P = cp_dec(enc), i, n = 0;
    app.beginUndoGroup("Carlly Auto: motion blur");
    try {
        for (i = 1; i <= c.numLayers; i++) { var l = c.layer(i); if (cp_isAudio(l)) continue; try { l.motionBlur = !!P.on; n++; } catch (e1) { } }
        c.motionBlur = !!P.on;
    } catch (e) { app.endUndoGroup(); return cp_err("Error: " + e.toString()); }
    app.endUndoGroup();
    return cp_s({ ok: true, n: n });
}
/* image d'un clip pour la bande des clips */
function cp_clipThumb(enc) {
    var c = cp_comp(); if (!c) return cp_err("Open your comp.");
    if (typeof c.saveFrameToPng !== 'function') return cp_err("no capture");
    var P = cp_dec(enc), f = new File(P.file);
    try { if (!f.parent.exists) f.parent.create(); } catch (e0) { }
    if (f.exists) f.remove();
    c.saveFrameToPng(P.t, f);
    return cp_s({ ok: true });
}
/* annule la dernière action (bouton « Take it back ») */
function cp_undoLast() { try { app.executeCommand(16); } catch (e) { return cp_err(e.toString()); } return cp_s({ ok: true }); }
