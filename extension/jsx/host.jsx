/*  Carlly Auto | moteur After Effects (ExtendScript, ES3)  */
var CA_TAG = "carlly-auto", CA_CLIP = "[carlly-auto]", CA_PRE = "CA \u00b7 ";
var CA_MINE = null, CA_PREV = null, CA_LAST = null;

/* ---------- bases ---------- */
function ca_s(v) {
    if (v === null || v === undefined) return 'null';
    var t = typeof v, i, a = [];
    if (t === 'number') return isFinite(v) ? String(v) : 'null';
    if (t === 'boolean') return v ? 'true' : 'false';
    if (t === 'string') return '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/[\x00-\x1f]/g, ' ') + '"';
    if (v instanceof Array) { for (i = 0; i < v.length; i++) a.push(ca_s(v[i])); return '[' + a.join(',') + ']'; }
    for (i in v) if (v.hasOwnProperty(i)) a.push(ca_s(i) + ':' + ca_s(v[i]));
    return '{' + a.join(',') + '}';
}
function ca_err(m) { return ca_s({ ok: false, err: m }); }
function ca_dec(e) { return eval('(' + decodeURIComponent(e) + ')'); }
/* la compo ouverte ; si tu as cliqué ailleurs entre-temps, la dernière utilisée */
function ca_comp() {
    var c = app.project.activeItem;
    if (c && c instanceof CompItem && c.id !== CA_PREV) { CA_LAST = c.id; return c; }
    try { c = CA_LAST ? app.project.itemByID(CA_LAST) : null; } catch (e) { c = null; }
    return (c && c instanceof CompItem) ? c : null;
}
function ca_snap(t, fd) { return Math.round(t / fd) * fd; }
function ca_isClip(l) {
    if (!(l instanceof AVLayer) || !l.hasVideo || l.adjustmentLayer || l.nullLayer || l.guideLayer || !l.enabled) return false;
    if (l.comment === CA_TAG) return false;
    try { if (l.source && l.source.mainSource instanceof SolidSource) return false; } catch (e) { }
    return true;
}
function ca_audio(c) {
    var i, l, s = c.selectedLayers;
    for (i = 0; i < s.length; i++) if (s[i] instanceof AVLayer && s[i].hasAudio && !s[i].hasVideo) return s[i];
    for (i = 1; i <= c.numLayers; i++) { l = c.layer(i); if (l instanceof AVLayer && l.hasAudio && !l.hasVideo) return l; }
    return null;
}
function ca_deselect(c) { var s = c.selectedLayers, a = [], i; for (i = 0; i < s.length; i++) a.push(s[i]); for (i = 0; i < a.length; i++) a[i].selected = false; return a; }

/* ---------- lecture de la compo ouverte ---------- */
function ca_scan() {
    try {
        var c = ca_comp(); if (!c) return ca_s({ ok: true, comp: null });
        var i, sel = c.selectedLayers, cl = [], n = 0, all = [];
        for (i = 1; i <= c.numLayers; i++) if (ca_isClip(c.layer(i))) all.push(c.layer(i));
        for (i = 0; i < sel.length; i++) if (ca_isClip(sel[i])) cl.push(sel[i]);
        /* un seul clip sélectionné est souvent un oubli : il faut en choisir au moins 2 pour limiter */
        var partial = cl.length > 1 && cl.length < all.length;
        if (!partial) cl = all;
        cl.sort(function (a, b) { return a.inPoint - b.inPoint; });
        var out = [], A = ca_audio(c), au = null, mk = null, ms = [];
        for (i = 0; i < cl.length; i++) out.push({ index: cl[i].index, name: cl[i].name, a: cl[i].inPoint, b: cl[i].outPoint });
        if (A) {
            var path = null; try { if (A.source && A.source.file) path = A.source.file.fsName; } catch (e) { }
            au = { index: A.index, name: A.name, path: path, start: A.startTime, stretch: A.stretch, a: A.inPoint, b: A.outPoint };
            mk = A.marker;
        }
        if ((!mk || !mk.numKeys) && c.markerProperty) mk = c.markerProperty;
        if (mk) for (i = 1; i <= mk.numKeys; i++) ms.push(mk.keyTime(i));
        for (i = 1; i <= c.numLayers; i++) if (ca_touched(c.layer(i))) { n = 1; break; }
        return ca_s({ ok: true, comp: { id: c.id, name: c.name, fps: c.frameRate, dur: c.duration, w: c.width, h: c.height }, audio: au, clips: out, markers: ms, partial: partial, has: n > 0 });
    } catch (e2) { return ca_err(e2.toString()); }
}
function ca_pickFolder() {
    var f = Folder.selectDialog("Your presets folder (.ffx)");
    return f ? ca_s({ ok: true, folder: f.fsName }) : ca_s({ ok: false, cancel: true });
}
/* P.times : pose ces beats en marqueurs (tes marqueurs à toi sont gardés de côté) ; P.restore : les remet */
function ca_markers(enc) {
    var c = ca_comp(); if (!c) return ca_err("Open your comp first.");
    var P = ca_dec(enc), A = ca_audio(c), i, mk, keep = [];
    if (!A) return ca_err("Add your song to the comp first.");
    mk = A.marker;
    var key = c.id + "/" + A.name;
    if (P.restore) { if (!CA_MINE || CA_MINE.key !== key) return ca_s({ ok: true, kept: true }); }
    app.beginUndoGroup("Carlly Auto: beats");
    try {
        if (P.keep) { for (i = 1; i <= mk.numKeys; i++) keep.push({ t: mk.keyTime(i), v: mk.keyValue(i) }); CA_MINE = { key: key, list: keep }; }
        for (i = mk.numKeys; i >= 1; i--) mk.removeKey(i);
        if (P.restore) { for (i = 0; i < CA_MINE.list.length; i++) mk.setValueAtTime(CA_MINE.list[i].t, CA_MINE.list[i].v); CA_MINE = null; }
        else for (i = 0; i < P.times.length; i++) mk.setValueAtTime(ca_snap(P.times[i], c.frameDuration), new MarkerValue(""));
    } catch (e) { app.endUndoGroup(); return ca_err(e.toString()); }
    app.endUndoGroup();
    return ca_s({ ok: true });
}

/* ---------- clés ---------- */
function ca_anim(g, out) {
    if (g.propertyType === PropertyType.PROPERTY) { if (g.numKeys > 0) out.push(g); return out; }
    for (var i = 1; i <= g.numProperties; i++) ca_anim(g.property(i), out);
    return out;
}
function ca_props(list) { var o = [], i; for (i = 0; i < list.length; i++) ca_anim(list[i], o); return o; }
function ca_take(p) {
    var o = [], k;
    for (k = 1; k <= p.numKeys; k++) {
        var q = { t: p.keyTime(k), v: p.keyValue(k) };
        try { q.ii = p.keyInInterpolationType(k); q.oi = p.keyOutInterpolationType(k); } catch (e) { }
        try { q.ie = p.keyInTemporalEase(k); q.oe = p.keyOutTemporalEase(k); } catch (e1) { }
        try { q.is = p.keyInSpatialTangent(k); q.os = p.keyOutSpatialTangent(k); } catch (e2) { }
        o.push(q);
    }
    return o;
}
function ca_wipe(p) { while (p.numKeys > 0) p.removeKey(p.numKeys); }
function ca_put(p, ks) {
    var i, k, B = KeyframeInterpolationType.BEZIER;
    for (i = 0; i < ks.length; i++) { k = p.addKey(ks[i].t); p.setValueAtKey(k, ks[i].v); }
    for (i = 0; i < ks.length; i++) {
        var q = ks[i]; k = p.nearestKeyIndex(q.t);
        try { if (q.is) p.setSpatialTangentsAtKey(k, q.is, q.os); } catch (e0) { }
        try { if (q.ie && (q.ii === B || q.oi === B)) p.setTemporalEaseAtKey(k, q.ie, q.oe); } catch (e1) { }
        try { if (q.ii !== undefined) p.setInterpolationTypeAtKey(k, q.ii, q.oi); } catch (e2) { }
    }
}
function ca_easeDiv(e, f) { var o = [], j; for (j = 0; j < e.length; j++) o.push(new KeyframeEase(e[j].speed / f, Math.max(0.1, Math.min(100, e[j].influence)))); return o; }
/* recale des clés : tout pivote autour de « from », qui tombe pile sur « to » ;
   avant le pivot le temps est multiplié par fb, après par fa (1 = durée d'origine) */
function ca_map(ks, from, to, fb, fa) {
    var o = [], i, e = 1e-5;
    for (i = 0; i < ks.length; i++) {
        var q = ks[i], n = {}, j; for (j in q) if (q.hasOwnProperty(j)) n[j] = q[j];
        n.t = to + (q.t - from) * (q.t < from ? fb : fa);
        if (q.ie) { n.ie = ca_easeDiv(q.ie, q.t <= from + e ? fb : fa); n.oe = ca_easeDiv(q.oe, q.t < from - e ? fb : fa); }
        o.push(n);
    }
    return o;
}
function ca_num(v) { if (v instanceof Array) { var q = 0, d; for (d = 0; d < v.length; d++) q += v[d] * v[d]; return Math.sqrt(q); } return typeof v === 'number' ? v : null; }
/* moment fort du preset : une bosse ou un creux = la clé la plus loin du début et de la fin ;
   une montée ou une descente simple = la clé la plus loin de zéro */
function ca_span(props) {
    var i, k, first = 1e12, last = -1e12, score = {}, time = {}, best = null, bs = -1;
    for (i = 0; i < props.length; i++) {
        var p = props[i], v = [], ok = true, mn = 1e12, mx = -1e12, ma = 0, bump = 0;
        for (k = 1; k <= p.numKeys; k++) {
            var t = p.keyTime(k), x = null; if (t < first) first = t; if (t > last) last = t;
            try { x = ca_num(p.keyValue(k)); } catch (e) { }
            if (x === null) ok = false; else { v.push(x); mn = Math.min(mn, x); mx = Math.max(mx, x); ma = Math.max(ma, Math.abs(x)); }
        }
        if (!ok || v.length < 2 || mx - mn < 1e-9) continue;
        var d = []; for (k = 0; k < v.length; k++) { d[k] = Math.min(Math.abs(v[k] - v[0]), Math.abs(v[k] - v[v.length - 1])) / (mx - mn); bump = Math.max(bump, d[k]); }
        for (k = 0; k < v.length; k++) {
            var kt = p.keyTime(k + 1), id = "k" + Math.round(kt * 10000);
            score[id] = (score[id] || 0) + (bump > 0.1 ? d[k] / bump : Math.abs(v[k]) / ma); time[id] = kt;
        }
    }
    for (i in score) if (score.hasOwnProperty(i) && (score[i] > bs + 1e-9 || (Math.abs(score[i] - bs) < 1e-9 && time[i] < time[best]))) { bs = score[i]; best = i; }
    if (first > last) return null;
    return { a: first, b: last, peak: best === null ? first : time[best] };
}

/* ---------- réglages des effets ---------- */
/* Motion Tile et centres : remis au milieu quelle que soit la taille de la compo d'origine */
function ca_scalePts(g, sx, sy) {
    var i, k, f = function (v) { var o = v.slice(0); o[0] = v[0] * sx; o[1] = v[1] * sy; return o; };
    if (g.propertyType === PropertyType.PROPERTY) {
        var vt = g.propertyValueType;
        if (vt !== PropertyValueType.TwoD_SPATIAL && vt !== PropertyValueType.ThreeD_SPATIAL) return;
        try { if (g.expressionEnabled) return; } catch (e) { }
        if (g.numKeys > 0) for (k = 1; k <= g.numKeys; k++) g.setValueAtKey(k, f(g.keyValue(k))); else g.setValue(f(g.value));
        return;
    }
    for (i = 1; i <= g.numProperties; i++) ca_scalePts(g.property(i), sx, sy);
}
function ca_tiles(list, L) {
    var W = L.width, H = L.height, ref = null, i, k;
    for (i = 0; i < list.length; i++) if (list[i].matchName === "ADBE Tile") {
        var p = list[i].property("ADBE Tile-0001"); if (!p) continue;
        var o = p.numKeys > 0 ? p.keyValue(1) : p.value, dx = W / 2 - o[0], dy = H / 2 - o[1];
        if (!ref && o[0] > 0 && o[1] > 0) ref = { w: o[0] * 2, h: o[1] * 2 };
        if (p.numKeys > 0) for (k = 1; k <= p.numKeys; k++) { var v = p.keyValue(k); p.setValueAtKey(k, [v[0] + dx, v[1] + dy]); } else p.setValue([W / 2, H / 2]);
    }
    if (ref && (Math.abs(ref.w - W) > 0.5 || Math.abs(ref.h - H) > 0.5)) for (i = 0; i < list.length; i++) if (list[i].matchName !== "ADBE Tile") ca_scalePts(list[i], W / ref.w, H / ref.h);
}
function ca_find(g, re) {
    for (var i = 1; i <= g.numProperties; i++) {
        var p = g.property(i); if (re.test(p.name)) return p;
        if (p.propertyType !== PropertyType.PROPERTY) { var r = ca_find(p, re); if (r) return r; }
    }
    return null;
}
function ca_twixtor(list, L) {
    var fps = 0, i, p; try { fps = L.source.frameRate; } catch (e) { } if (!(fps > 0)) fps = L.containingComp.frameRate;
    for (i = 0; i < list.length; i++) if (/twixtor/i.test(list[i].matchName + list[i].name)) {
        try { p = ca_find(list[i], /in\s*fps\s*is\s*out\s*fps/i); if (p) { ca_wipe(p); p.setValue(0); } } catch (e1) { }
        try { p = ca_find(list[i], /input\s*:?\s*frame\s*rate/i); if (p) { ca_wipe(p); p.setValue(fps); } } catch (e2) { }
    }
}
/* que contient le preset ? time = Twixtor / vitesse (de beat en beat, sur le clip) · layer = anime le calque lui-même · fx = effets */
function ca_kind(f) {
    var s = ""; f.encoding = "BINARY";
    if (f.open("r")) { s = f.read(); f.close(); }
    if (/twixtor/i.test(s) || s.indexOf("ADBE Time Remapping") >= 0) return "time";
    if (s.indexOf("ADBE Transform Group") >= 0) return "layer";
    return "fx";
}

/* ---------- poser un preset ---------- */
function ca_applyPreset(c, L, f, t) {
    var fx = L.property("ADBE Effect Parade"), n = fx.numProperties, i, out = [];
    ca_deselect(c); L.selected = true; c.time = Math.max(0, Math.min(t, c.duration - c.frameDuration));
    L.applyPreset(f);
    fx = L.property("ADBE Effect Parade");
    for (i = n + 1; i <= fx.numProperties; i++) out.push(fx.property(i));
    return out;
}
function ca_solid(c, S) {
    var a, i, it;
    /* un seul solide réutilisé dans tout le projet */
    if (!S.item) for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof FootageItem && it.name === "Carlly Auto" && it.mainSource instanceof SolidSource && it.width === c.width && it.height === c.height) { S.item = it; break; } }
    if (S.item) a = c.layers.add(S.item); else { a = c.layers.addSolid([1, 1, 1], "Carlly Auto", c.width, c.height, c.pixelAspect, c.duration); S.item = a.source; }
    a.adjustmentLayer = true; a.comment = CA_TAG; a.startTime = 0;
    return a;
}
/* deux beats proches : le preset est resserré juste ce qu'il faut pour ne jamais déborder sur le voisin */
function ca_room(s, b, prev, next, fd) {
    var len = s.b - s.a, fb = 1, fa = 1;
    if (len > 1e-6) { if (prev !== null) fb = Math.min(1, Math.max(fd, b - prev) / len); if (next !== null) fa = Math.min(1, Math.max(fd, next - b) / len); }
    return { fb: fb, fa: fa };
}
/* un calque d'effet par beat, au-dessus des clips */
function ca_onLayer(c, S, x, f, R) {
    var fd = c.frameDuration, i, j, prevL = null, top = S.top;
    for (i = 0; i < x.beats.length; i++) {
        var b = x.beats[i], pv = i ? x.beats[i - 1] : null, nx = i < x.beats.length - 1 ? x.beats[i + 1] : null;
        var a = ca_solid(c, S); a.name = x.name + " \u00b7 " + (i + 1); a.label = S.label;
        a.inPoint = 0; a.outPoint = c.duration;
        a.moveBefore(top);
        var nl = ca_applyPreset(c, a, f, 0);
        if (!nl.length) { a.remove(); R.bad.push(x.name); return; }
        ca_tiles(nl, a);
        var ps = ca_props(nl), s = ca_span(ps), t0 = b, t1 = ca_next(S, b);
        if (s) {
            var r = ca_room(s, b, pv, nx, fd);
            /* on glisse le calque entier : courbes, expressions et valeurs restent intactes */
            var dt = b - s.peak; a.startTime += dt;
            if (r.fb < 0.999 || r.fa < 0.999) for (j = 0; j < ps.length; j++) { try { var ks = ca_take(ps[j]); ca_wipe(ps[j]); ca_put(ps[j], ca_map(ks, b, b, r.fb, r.fa)); } catch (e) { } }
            t0 = b - (s.peak - s.a) * r.fb;
            /* preset qui finit sur son moment fort (sortie) : il s'arrête pile sur le beat */
            if (s.b - s.peak < 1e-4 && s.peak - s.a > 1e-4) t1 = b;
            else t1 = Math.max(t1, b + (s.b - s.peak) * r.fa + fd);
        }
        t0 = Math.max(0, Math.floor(t0 / fd + 1e-3) * fd); t1 = Math.min(c.duration, Math.max(ca_snap(t1, fd), t0 + fd));
        a.inPoint = t0; a.outPoint = t1;
        if (prevL && prevL.outPoint > t0 + 1e-6) prevL.outPoint = Math.max(prevL.inPoint + fd, t0);
        prevL = a; R.placed++;
    }
    S.label = S.label >= 14 ? 9 : S.label + 1;
}
function ca_next(S, b) {
    var i, e = S.end; for (i = 0; i < S.clips.length; i++) if (S.clips[i].a <= b + 1e-4 && S.clips[i].b > b + 1e-4) { e = S.clips[i].b; break; }
    for (i = 0; i < S.beats.length; i++) if (S.beats[i] > b + 1e-4) return Math.min(S.beats[i], Math.max(e, b));
    return e;
}
/* état d'origine d'une propriété du clip, gardé dans son commentaire pour pouvoir tout enlever proprement */
function ca_memo(L) { var k = L.comment.indexOf(CA_CLIP); if (k < 0) return null; try { return eval('(' + L.comment.substring(k + CA_CLIP.length) + ')'); } catch (e) { return {}; } }
function ca_memoSet(L, m) { var k = L.comment.indexOf(CA_CLIP), base = k < 0 ? L.comment : L.comment.substring(0, k); L.comment = m ? base + CA_CLIP + ca_s(m) : base; }
function ca_touched(l) { return l.comment === CA_TAG || l.comment.indexOf(CA_CLIP) >= 0; }
function ca_layerProps(L) {
    var g = L.property("ADBE Transform Group"), n = ["ADBE Anchor Point", "ADBE Position", "ADBE Position_0", "ADBE Position_1", "ADBE Scale", "ADBE Rotate Z", "ADBE Opacity"], o = [], i, p;
    for (i = 0; i < n.length; i++) { p = null; try { p = g.property(n[i]); } catch (e) { } if (p) o.push(p); }
    return o;
}
/* ajoute des clés à la suite de celles d'avant (sans rampe parasite entre deux beats) */
function ca_merge(old, add) {
    if (!add.length) return old;
    var o = [], i, H = KeyframeInterpolationType.HOLD, a = add[0].t, b = add[add.length - 1].t;
    for (i = 0; i < old.length; i++) if (old[i].t < a - 1e-4 || old[i].t > b + 1e-4) o.push(old[i]);
    for (i = o.length - 1; i >= 0; i--) if (o[i].t < a && o[i].mine) { o[i].oi = H; if (o[i].ii === undefined) o[i].ii = KeyframeInterpolationType.LINEAR; break; }
    for (i = 0; i < add.length; i++) { add[i].mine = true; o.push(add[i]); }
    o.sort(function (p, q) { return p.t - q.t; });
    return o;
}
/* directement sur le clip : Twixtor / vitesse (de beat en beat) et presets qui animent le calque */
function ca_onClip(c, S, x, f, kind, R) {
    var fd = c.frameDuration, ci, i, j, k, any = false;
    for (ci = 0; ci < S.clips.length; ci++) {
        var C = S.clips[ci], L = C.L, bs = [];
        for (i = 0; i < x.beats.length; i++) if (x.beats[i] > C.a - 2.5 * fd && x.beats[i] < C.b - 1.5 * fd) bs.push(Math.abs(x.beats[i] - C.a) < 2.5 * fd ? C.a : x.beats[i]);
        if (!bs.length) continue;
        var m = ca_memo(L) || {}; m.p = m.p || {};
        var tr = L.property("ADBE Time Remapping"), had = L.timeRemapEnabled, lp = ca_layerProps(L), acc = [], fxAcc = null, n0 = L.property("ADBE Effect Parade").numProperties;
        var trOld = had ? ca_take(tr) : null, trNew = [], src = function (t) { return had ? null : (t - L.startTime) * 100 / L.stretch; }, srcAt = [];
        for (i = 0; i <= bs.length; i++) { var tt = i < bs.length ? bs[i] : C.b; srcAt.push(had ? tr.valueAtTime(tt, false) : src(tt)); }
        for (j = 0; j < lp.length; j++) acc.push({ keys: ca_take(lp[j]), stat: lp[j].value, hit: false });
        for (i = 0; i < bs.length; i++) {
            var b = bs[i], nx = ca_next(S, b), T1 = Math.min(nx, C.b), pv = i ? bs[i - 1] : null;
            if (T1 - b < 2 * fd) continue;
            for (j = 0; j < lp.length; j++) ca_wipe(lp[j]);
            var rest = null; if (kind === 'time' && L.timeRemapEnabled) { if (had) { ca_wipe2(tr); rest = tr.keyTime(1); } else L.timeRemapEnabled = false; }
            var trWas = L.timeRemapEnabled ? tr.numKeys : 0;
            var nl = ca_applyPreset(c, L, f, b), ps, s, fps = ca_props(nl), lpk = [];
            for (j = 0; j < lp.length; j++) if (lp[j].numKeys > 0) lpk.push(lp[j]);
            ps = fps.concat(lpk);
            var trk = kind === 'time' && L.timeRemapEnabled && (tr.numKeys > 1) && (!trWas || tr.numKeys > trWas) ? ca_take(tr) : null;
            if (trk && rest !== null && Math.abs(rest - b) > 1e-4) { for (j = trk.length - 1; j >= 0; j--) if (Math.abs(trk[j].t - rest) < 1e-4) trk.splice(j, 1); if (trk.length < 2) trk = null; }
            if (!nl.length && !lpk.length && !trk) continue;
            any = true;
            ca_tiles(nl, L); ca_twixtor(nl, L);
            s = ca_span(ps); if (s) {
                var from = s.peak, to = b, fb = 1, fa = 1;
                if (kind === 'time') { from = s.a; if (s.b > s.a) fa = (T1 - fd - b) / (s.b - s.a); }
                else { var r = ca_room(s, b, pv, i < bs.length - 1 ? bs[i + 1] : null, fd); fb = r.fb; fa = r.fa; }
                for (j = 0; j < ps.length; j++) { var ks = null; try { ks = ca_take(ps[j]); } catch (e) { } if (ks) { ks = ca_map(ks, from, to, fb, fa); ca_wipe(ps[j]); ca_put(ps[j], ks); } }
            }
            for (j = 0; j < lp.length; j++) if (lp[j].numKeys > 0) { acc[j].keys = ca_merge(acc[j].keys, ca_take(lp[j])); acc[j].hit = true; }
            if (trk) {
                /* courbe de vitesse : même forme, mais sur les vraies images de TON clip */
                var v0 = trk[0].v, dv = trk[trk.length - 1].v - v0, a0 = trk[0].t, dt = trk[trk.length - 1].t - a0;
                var s1 = had || i === bs.length - 1 && T1 >= C.b - 1e-4 ? srcAt[i + 1] : src(T1), s0 = srcAt[i];
                if (had && T1 < C.b - 1e-4 && !(i < bs.length - 1 && Math.abs(bs[i + 1] - T1) < 1e-4)) s1 = s0 + (srcAt[i + 1] - s0) * (T1 - b) / ((i < bs.length - 1 ? bs[i + 1] : C.b) - b);
                if (Math.abs(dv) > 1e-6 && dt > 1e-6) for (j = 0; j < trk.length; j++) {
                    var q = trk[j], g = (s1 - s0) / dv, h = (T1 - b) / dt; q.t = b + (q.t - a0) * h; q.v = s0 + (q.v - v0) * g;
                    if (q.ie) { q.ie = ca_easeDiv(q.ie, h / g); q.oe = ca_easeDiv(q.oe, h / g); }
                    if (trNew.length && Math.abs(trNew[trNew.length - 1].t - q.t) < fd * 0.5) { var w = trNew[trNew.length - 1]; w.oi = q.oi; w.oe = q.oe; } else trNew.push(q);
                }
            }
            /* même effet déjà posé sur ce clip au beat d'avant : on réunit les clés dans un seul effet */
            var P = L.property("ADBE Effect Parade"), cnt = P.numProperties - n0;
            if (fxAcc === null && cnt > 0) { fxAcc = cnt; for (j = n0 + 1; j <= P.numProperties; j++) P.property(j).name = CA_PRE + P.property(j).name; }
            else if (fxAcc !== null) {
                for (j = 1; j <= fxAcc; j++) if (n0 + fxAcc + j <= P.numProperties) ca_join(P.property(n0 + fxAcc + j), P.property(n0 + j));
                for (j = P.numProperties; j > n0 + fxAcc; j--) L.property("ADBE Effect Parade").property(j).remove();
            }
            R.placed++;
        }
        for (j = 0; j < lp.length; j++) {
            ca_wipe(lp[j]);
            if (acc[j].hit && !m.p[lp[j].matchName]) { var orig = []; for (k = 0; k < acc[j].keys.length; k++) if (!acc[j].keys[k].mine) orig.push([acc[j].keys[k].t - L.startTime, acc[j].keys[k].v]); m.p[lp[j].matchName] = { v: acc[j].stat, k: orig }; }
            if (acc[j].keys.length) ca_put(lp[j], acc[j].keys); else try { lp[j].setValue(acc[j].stat); } catch (e4) { }
        }
        if (trNew.length > 1) {
            if (m.tr === undefined) { m.tr = 0; if (had) { m.tr = []; for (j = 0; j < trOld.length; j++) m.tr.push([trOld[j].t - L.startTime, trOld[j].v]); } }
            L.timeRemapEnabled = true; tr = L.property("ADBE Time Remapping");
            var ends = []; if (trNew[0].t > C.a + fd * 0.5) ends.push({ t: C.a, v: had ? ca_at(trOld, C.a, srcAt[0]) : src(C.a) });
            trNew = ends.concat(trNew);
            if (trNew[trNew.length - 1].t < C.b - fd * 0.5) trNew.push({ t: C.b, v: srcAt[srcAt.length - 1] });
            var stale = tr.numKeys; ca_put(tr, trNew);
            for (j = tr.numKeys; j >= 1 && stale > 0; j--) { var hit = false; for (k = 0; k < trNew.length; k++) if (Math.abs(trNew[k].t - tr.keyTime(j)) < 1e-4) hit = true; if (!hit) tr.removeKey(j); }
        } else if (!had && L.timeRemapEnabled) L.timeRemapEnabled = false;
        else if (had && kind === 'time' && trOld.length) { ca_put(tr, trOld); }
        L.inPoint = C.a; L.outPoint = C.b;
        ca_memoSet(L, m);
    }
    if (!any) R.bad.push(x.name);
}
/* vide un remappage en gardant 1 clé (After Effects en exige une) */
function ca_wipe2(p) { while (p.numKeys > 1) p.removeKey(p.numKeys); }
function ca_at(ks, t, d) { var i, v = d; for (i = 0; i < ks.length; i++) if (ks[i].t <= t + 1e-4) v = ks[i].v; return v; }
function ca_join(src, dst) {
    if (src.propertyType === PropertyType.PROPERTY) {
        if (src.numKeys < 1) return;
        try { var o = ca_take(dst), i; for (i = 0; i < o.length; i++) o[i].mine = true; o = ca_merge(o, ca_take(src)); ca_wipe(dst); ca_put(dst, o); } catch (e) { }
        return;
    }
    for (var k = 1; k <= src.numProperties; k++) { var d = null; try { d = dst.property(k); } catch (e2) { } if (d) ca_join(src.property(k), d); }
}

/* ---------- enlever ---------- */
function ca_clean(c) {
    var i, j, k, n = 0;
    for (i = c.numLayers; i >= 1; i--) if (c.layer(i).comment === CA_TAG) { c.layer(i).remove(); n++; }
    for (i = 1; i <= c.numLayers; i++) {
        var L = c.layer(i); if (L.comment.indexOf(CA_CLIP) < 0) continue;
        var m = ca_memo(L) || {}, a = L.inPoint, b = L.outPoint, lp = ca_layerProps(L), fx = L.property("ADBE Effect Parade");
        for (j = fx.numProperties; j >= 1; j--) if (fx.property(j).name.indexOf(CA_PRE) === 0) L.property("ADBE Effect Parade").property(j).remove();
        for (j = 0; j < lp.length; j++) {
            var o = m.p ? m.p[lp[j].matchName] : null; if (!o) continue;
            if (!o.k.length) { ca_wipe(lp[j]); lp[j].setValue(o.v); } else ca_back(lp[j], o.k, L.startTime);
        }
        if (m.tr === 0) L.timeRemapEnabled = false; else if (m.tr) ca_back(L.property("ADBE Time Remapping"), m.tr, L.startTime);
        L.inPoint = a; L.outPoint = b; ca_memoSet(L, null); n++;
    }
    return n;
}
/* remet les clés d'origine (les courbes encore présentes sont gardées), puis retire les nôtres */
function ca_back(p, ks, off) {
    var k, j;
    for (k = 0; k < ks.length; k++) p.setValueAtTime(ks[k][0] + off, ks[k][1]);
    for (j = p.numKeys; j >= 1; j--) { var keep = false; for (k = 0; k < ks.length; k++) if (Math.abs(ks[k][0] + off - p.keyTime(j)) < 1e-4) keep = true; if (!keep) p.removeKey(j); }
}
function ca_remove() {
    var c = ca_comp(); if (!c) return ca_err("Open your comp first.");
    app.beginUndoGroup("Carlly Auto: remove");
    var n = 0; try { n = ca_clean(c); } catch (e) { app.endUndoGroup(); return ca_err(e.toString()); }
    app.endUndoGroup();
    return ca_s({ ok: true, n: n });
}

/* ---------- le bouton ---------- */
/* P = {clips:[{index,name}], beats:[…tous], items:[{path,name,beats:[…]}]} */
function ca_apply(enc) {
    var c = ca_comp(); if (!c) return ca_err("Open your comp first.");
    var P = ca_dec(enc), fd = c.frameDuration, t = c.time, i, j, R = { ok: true, placed: 0, bad: [], missing: [] }, S = { clips: [], beats: [], end: 0, item: null, top: null, label: 9 };
    var sel = c.selectedLayers, keep = []; for (i = 0; i < sel.length; i++) keep.push(sel[i]);
    for (i = 0; i < P.clips.length; i++) { var L = P.clips[i].index <= c.numLayers ? c.layer(P.clips[i].index) : null; if (!L || L.name !== P.clips[i].name) return ca_s({ ok: false, err: "Your timeline just changed. Press again.", rescan: true }); S.clips.push({ L: L }); }
    if (!S.clips.length) return ca_err("No clips in this comp.");
    app.beginUndoGroup("Carlly Auto: effects");
    try {
        ca_clean(c);
        for (i = 0; i < S.clips.length; i++) { var l = S.clips[i].L; S.clips[i].a = l.inPoint; S.clips[i].b = l.outPoint; S.end = Math.max(S.end, l.outPoint); if (!S.top || l.index < S.top.index) S.top = l; }
        S.end = Math.min(S.end, c.duration);
        for (i = 0; i < P.beats.length; i++) S.beats.push(ca_snap(P.beats[i], fd));
        for (i = 0; i < P.items.length; i++) {
            var x = P.items[i], f = new File(x.path); if (!f.exists) { R.missing.push(x.name); continue; }
            for (j = 0; j < x.beats.length; j++) x.beats[j] = ca_snap(x.beats[j], fd);
            var kind = ca_kind(f);
            if (kind === 'fx') ca_onLayer(c, S, x, f, R); else ca_onClip(c, S, x, f, kind, R);
        }
    } catch (e) { R.ok = false; R.err = e.toString() + (e.line ? " (line " + e.line + ")" : ""); }
    try { ca_deselect(c); for (i = 0; i < keep.length; i++) try { keep[i].selected = true; } catch (e1) { } c.time = t; } catch (e2) { }
    app.endUndoGroup();
    return ca_s(R);
}

/* ---------- aperçus animés, sur ton clip ---------- */
function ca_prevMake(enc) {
    var c = ca_comp(); if (!c) return ca_err("Open your comp first.");
    if (typeof c.saveFrameToPng !== 'function') return ca_err("Previews need a newer After Effects.");
    var P = ca_dec(enc), L = c.layer(P.clip.index), f = new File(P.path); if (!L || !L.source || !f.exists) return ca_err("Clip not found.");
    ca_prevEnd();
    var dur = P.n / 10, mid = (L.inPoint + L.outPoint) / 2, s0 = 0;
    try { s0 = L.timeRemapEnabled ? L.property("ADBE Time Remapping").valueAtTime(mid, false) : (mid - L.startTime) * 100 / L.stretch; } catch (e) { }
    var pc = app.project.items.addComp("Carlly Auto preview", c.width, c.height, c.pixelAspect, dur, 10); CA_PREV = pc.id;
    try {
        var fl = pc.layers.add(L.source), g = fl.property("ADBE Transform Group"), k = 100 * Math.max(c.width / fl.width, c.height / fl.height), kind = ca_kind(f), d = fl;
        fl.startTime = -(s0 - dur / 2); g.property("ADBE Scale").setValue([k, k]); g.property("ADBE Position").setValue([c.width / 2, c.height / 2]);
        fl.inPoint = 0; fl.outPoint = dur;
        if (kind === 'fx') { d = pc.layers.addSolid([1, 1, 1], "Carlly Auto", c.width, c.height, c.pixelAspect, dur); d.adjustmentLayer = true; }
        /* les images sont prises dans cette compo cachée : pas besoin de l'ouvrir */
        var nl = ca_applyPreset(pc, d, f, 0); ca_tiles(nl, d); ca_twixtor(nl, fl);
        var ps = ca_props(nl), s = ca_span(ps), j;
        if (s) for (j = 0; j < ps.length; j++) try { var ks = ca_take(ps[j]), z = kind === 'time' && s.b > s.a ? dur / (s.b - s.a) : 1; ca_wipe(ps[j]); ca_put(ps[j], ca_map(ks, kind === 'time' ? s.a : s.peak, kind === 'time' ? 0 : ca_snap(dur / 2, 0.1), z, z)); } catch (e3) { }
        var rf = Math.max(1, Math.round(c.width / 260)); pc.resolutionFactor = [rf, rf];
        var fo = new Folder(P.dir); if (!fo.exists) fo.create();
        for (j = 0; j < P.n; j++) { var o = new File(P.dir + "/f" + j + ".png"); if (o.exists) o.remove(); pc.saveFrameToPng(j / 10, o); }
        return ca_s({ ok: true });
    } catch (e2) { ca_prevEnd(); return ca_err(e2.toString()); }
}
function ca_prevEnd() {
    if (CA_PREV) { try { var pc = app.project.itemByID(CA_PREV); if (pc) { var a = null, i; for (i = 1; i <= pc.numLayers; i++) if (pc.layer(i).adjustmentLayer) a = pc.layer(i).source; pc.remove(); if (a && a.usedIn.length === 0) a.remove(); } } catch (e) { } CA_PREV = null; }
    return ca_s({ ok: true });
}
