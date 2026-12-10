/* DXF parser (ASCII). Produces flat polylines + text for fast canvas drawing. No dependencies. */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180;
  var UNITS = { 0: 'units', 1: 'in', 2: 'ft', 3: 'mi', 4: 'mm', 5: 'cm', 6: 'm', 7: 'km', 8: 'µin', 9: 'mil', 10: 'yd', 14: 'dm' };

  function aci(n) {
    n = Math.abs(n | 0);
    var base = { 1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#0000ff', 6: '#ff00ff', 7: 'fg', 8: '#808080', 9: '#c0c0c0' };
    if (base[n]) return base[n];
    if (n >= 250 && n <= 255) return ['#333333', '#5b5b5b', '#848484', '#adadad', '#d6d6d6', '#ffffff'][n - 250];
    if (n >= 10 && n <= 249) {
      var hue = Math.floor((n - 10) / 10) * 15, i = (n - 10) % 10;
      var s = i % 2 ? 0.5 : 1, v = [1, 1, 0.65, 0.65, 0.5, 0.5, 0.3, 0.3, 0.15, 0.15][i];
      return hsv(hue, s, v);
    }
    return 'fg';
  }
  function hsv(h, s, v) {
    var c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    function t(q) { return ('0' + Math.round((q + m) * 255).toString(16)).slice(-2); }
    return '#' + t(r) + t(g) + t(b);
  }

  function records(text) {
    var lines = text.split(/\r\n|\n|\r/), recs = [], cur = null;
    for (var i = 0; i + 1 < lines.length; i += 2) {
      var code = parseInt(lines[i], 10);
      if (isNaN(code)) { i--; continue; }
      var val = lines[i + 1];
      if (code === 0) { cur = { t: val.trim(), g: [] }; recs.push(cur); }
      else if (cur) cur.g.push([code, val]);
    }
    return recs;
  }
  function first(g, c, d) { for (var i = 0; i < g.length; i++) if (g[i][0] === c) return g[i][1]; return d; }
  function num(g, c, d) { var v = first(g, c); if (v === undefined) return d; var n = parseFloat(v); return isNaN(n) ? d : n; }
  function all(g, c) { var o = []; for (var i = 0; i < g.length; i++) if (g[i][0] === c) o.push(g[i][1]); return o; }

  // 2D affine [a,b,c,d,e,f]: x' = a*x + c*y + e ; y' = b*x + d*y + f
  var I = [1, 0, 0, 1, 0, 0];
  function mul(p, q) { // apply q first, then p
    return [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
      p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
  }
  function insertMat(x, y, sx, sy, rot, bx, by) {
    var c = Math.cos(rot * D2R), s = Math.sin(rot * D2R);
    return mul([1, 0, 0, 1, x, y], mul([c, s, -s, c, 0, 0], mul([sx, 0, 0, sy, 0, 0], [1, 0, 0, 1, -bx, -by])));
  }

  function arcPts(cx, cy, r, a0, a1, out, step) {
    var sweep = a1 - a0, n = Math.max(2, Math.ceil(Math.abs(sweep) / (step || 3 * D2R)));
    for (var i = 0; i <= n; i++) { var a = a0 + sweep * i / n; out.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  }
  function bulgeSeg(x1, y1, x2, y2, b, out) { // appends points after (x1,y1) up to and including (x2,y2)
    var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy);
    if (!b || d === 0) { out.push(x2, y2); return; }
    var theta = 4 * Math.atan(b), off = (d / 2) * (1 - b * b) / (2 * b);
    var cx = (x1 + x2) / 2 + (-dy / d) * off, cy = (y1 + y2) / 2 + (dx / d) * off;
    var r = Math.hypot(x1 - cx, y1 - cy), a1 = Math.atan2(y1 - cy, x1 - cx);
    var n = Math.max(2, Math.ceil(Math.abs(theta) / (3 * D2R)));
    for (var i = 1; i <= n; i++) { var a = a1 + theta * i / n; out.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
    out[out.length - 2] = x2; out[out.length - 1] = y2;
  }
  function bsplinePts(deg, knots, cps, w, closedFlag) {
    var n = cps.length / 2, p = deg, out = [];
    if (n < 2) return cps.slice();
    if (!knots || knots.length !== n + p + 1) { // fall back to clamped uniform
      knots = []; for (var k = 0; k < n + p + 1; k++) knots.push(k < p + 1 ? 0 : (k > n - 1 ? n - p : k - p));
    }
    var t0 = knots[p], t1 = knots[n], samples = Math.max(24, n * 12);
    for (var s = 0; s <= samples; s++) {
      var t = t0 + (t1 - t0) * s / samples; if (s === samples) t = t1 - 1e-9;
      var span = p; while (span < n - 1 && t >= knots[span + 1]) span++;
      var dx = [], dy = [], dw = [];
      for (var j = 0; j <= p; j++) { var idx = span - p + j, wt = w && w[idx] ? w[idx] : 1; dx.push(cps[idx * 2] * wt); dy.push(cps[idx * 2 + 1] * wt); dw.push(wt); }
      for (var r = 1; r <= p; r++) for (var j2 = p; j2 >= r; j2--) {
        var i2 = span - p + j2, den = knots[i2 + p - r + 1] - knots[i2], al = den === 0 ? 0 : (t - knots[i2]) / den;
        dx[j2] = (1 - al) * dx[j2 - 1] + al * dx[j2]; dy[j2] = (1 - al) * dy[j2 - 1] + al * dy[j2]; dw[j2] = (1 - al) * dw[j2 - 1] + al * dw[j2];
      }
      out.push(dx[p] / dw[p], dy[p] / dw[p]);
    }
    return out;
  }
  function catmull(fp) { // smooth curve through fit points
    var n = fp.length / 2, out = [], i, k, a, b, c, d, t, t2, t3;
    if (n < 3) return fp.slice();
    for (i = 0; i < n - 1; i++) {
      a = Math.max(i - 1, 0); b = i; c = i + 1; d = Math.min(i + 2, n - 1);
      for (k = 0; k < 16; k++) { t = k / 16; t2 = t * t; t3 = t2 * t;
        out.push(0.5 * ((2 * fp[b * 2]) + (-fp[a * 2] + fp[c * 2]) * t + (2 * fp[a * 2] - 5 * fp[b * 2] + 4 * fp[c * 2] - fp[d * 2]) * t2 + (-fp[a * 2] + 3 * fp[b * 2] - 3 * fp[c * 2] + fp[d * 2]) * t3),
                 0.5 * ((2 * fp[b * 2 + 1]) + (-fp[a * 2 + 1] + fp[c * 2 + 1]) * t + (2 * fp[a * 2 + 1] - 5 * fp[b * 2 + 1] + 4 * fp[c * 2 + 1] - fp[d * 2 + 1]) * t2 + (-fp[a * 2 + 1] + 3 * fp[b * 2 + 1] - 3 * fp[c * 2 + 1] + fp[d * 2 + 1]) * t3)); }
    }
    out.push(fp[(n - 1) * 2], fp[(n - 1) * 2 + 1]); return out;
  }
  var OCS_TYPES = { CIRCLE: 1, ARC: 1, LWPOLYLINE: 1, POLYLINE: 1, TEXT: 1, ATTRIB: 1, INSERT: 1 };
  // DXF "arbitrary axis" rule: entities stored with an extrusion direction other than +Z (common in CAD flat patterns, often -Z = mirrored in X)
  function ocsMat(g) {
    var nx = num(g, 210, 0), ny = num(g, 220, 0), nz = num(g, 230, 1); var L = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (!L || !isFinite(L)) return null; nx /= L; ny /= L; nz /= L; if (Math.abs(nx) < 1e-9 && Math.abs(ny) < 1e-9 && nz > 0) return null;
    var ax, ay, az, bx, by, bz;
    if (Math.abs(nx) < 1 / 64 && Math.abs(ny) < 1 / 64) { ax = nz; ay = 0; az = -nx; } else { ax = -ny; ay = nx; az = 0; } // Wy x N or Wz x N
    var al = Math.sqrt(ax * ax + ay * ay + az * az); ax /= al; ay /= al; az /= al;
    bx = ny * az - nz * ay; by = nz * ax - nx * az; bz = nx * ay - ny * ax; // N x Ax
    return [ax, ay, bx, by, 0, 0];
  }
  function cleanMText(s) {
    return s.replace(/\\P/g, '\n').replace(/\\[fFcCHhWwQqTtAaLlOoKk][^;]*;/g, '').replace(/\\[Ss]([^;^]*)[\^\/#]([^;]*);/g, '$1/$2')
      .replace(/\\~/g, ' ').replace(/\\\\/g, '\\').replace(/[{}]/g, '').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±');
  }

  function parse(text) {
    if (/^AutoCAD Binary DXF/.test(text.slice(0, 40))) throw new Error('Binary DXF is not supported. Save the drawing as ASCII DXF (or R12/2000 DXF) and try again.');
    var recs = records(text);
    if (!recs.length) throw new Error('This does not look like a DXF file.');
    var layers = {}, blocks = {}, entities = [], header = {}, section = '', curBlock = null, i, r;
    for (i = 0; i < recs.length; i++) {
      r = recs[i];
      if (r.t === 'SECTION') { section = (first(r.g, 2, '') || '').trim(); if (section === 'HEADER') {
        for (var h = 0; h < r.g.length - 1; h++) if (r.g[h][0] === 9) header[r.g[h][1].trim()] = r.g[h + 1][1].trim(); } continue; }
      if (r.t === 'ENDSEC') { section = ''; curBlock = null; continue; }
      if (section === 'TABLES') {
        if (r.t === 'LAYER') { var nm = (first(r.g, 2, '0') || '0').trim(), cn = num(r.g, 62, 7), fl = num(r.g, 70, 0), tc = num(r.g, 420);
          layers[nm] = { name: nm, color: tc !== undefined && !isNaN(tc) ? '#' + ('000000' + (tc & 0xffffff).toString(16)).slice(-6) : aci(cn), off: cn < 0 || (fl & 1) === 1 }; }
        continue;
      }
      var target = null;
      if (section === 'BLOCKS') {
        if (r.t === 'BLOCK') { curBlock = { name: (first(r.g, 2, '') || '').trim(), bx: num(r.g, 10, 0), by: num(r.g, 20, 0), ents: [] }; blocks[curBlock.name] = curBlock; continue; }
        if (r.t === 'ENDBLK') { curBlock = null; continue; }
        target = curBlock && curBlock.ents;
      } else if (section === 'ENTITIES') target = entities;
      if (!target) continue;
      if (r.t === 'POLYLINE') {
        r.verts = [];
        while (i + 1 < recs.length && (recs[i + 1].t === 'VERTEX' || recs[i + 1].t === 'SEQEND')) { i++; if (recs[i].t === 'SEQEND') break; r.verts.push(recs[i]); }
      }
      if (r.t !== 'VERTEX' && r.t !== 'SEQEND') target.push(r);
    }

    var paths = [], texts = [], stats = {}, unsupported = {}, bb = [Infinity, Infinity, -Infinity, -Infinity], budget = 4000000;
    function layerOf(name) { return layers[name] || (layers[name] = { name: name, color: 'fg', off: false }); }

    function emitPath(pts, closed, layer, color, m, meta) {
      if (pts.length < 4 || budget < 0) return;
      var o = new Float64Array(pts.length + (closed ? 2 : 0)), x, y, k, mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
      for (k = 0; k < pts.length; k += 2) {
        x = m[0] * pts[k] + m[2] * pts[k + 1] + m[4]; y = m[1] * pts[k] + m[3] * pts[k + 1] + m[5];
        o[k] = x; o[k + 1] = y; if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y;
      }
      if (closed) { o[pts.length] = o[0]; o[pts.length + 1] = o[1]; }
      if (!isFinite(mnx + mny + mxx + mxy)) return;
      budget -= o.length;
      if (mnx < bb[0]) bb[0] = mnx; if (mny < bb[1]) bb[1] = mny; if (mxx > bb[2]) bb[2] = mxx; if (mxy > bb[3]) bb[3] = mxy;
      var mt = meta || { k: 'PATH' }; mt.cl = closed || (o.length > 5 && o[0] === o[o.length - 2] && o[1] === o[o.length - 1]);
      if (mt.c) { var cx0 = mt.c[0], cy0 = mt.c[1]; mt.c = [m[0] * cx0 + m[2] * cy0 + m[4], m[1] * cx0 + m[3] * cy0 + m[5]]; mt.r *= Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1; }
      paths.push({ l: layer, c: color, p: o, b: [mnx, mny, mxx, mxy], m: mt });
    }

    function run(list, m, ctx, depth) {
      for (var e = 0; e < list.length; e++) {
        var r = list[e], g = r.g, t = r.t, pts = [], closed = false, lname = (first(g, 8, '0') || '0').trim();
        if (lname === '0' && ctx.layer) lname = ctx.layer;
        var lay = layerOf(lname), c62 = num(g, 62, 256), tc = num(g, 420), color;
        if (tc !== undefined && !isNaN(tc)) color = '#' + ('000000' + (tc & 0xffffff).toString(16)).slice(-6);
        else if (c62 === 256) color = ctx.layer && (first(g, 8, '0') || '0').trim() === '0' ? ctx.layerColor : lay.color;
        else if (c62 === 0) color = ctx.color || lay.color; else color = aci(c62);
        stats[t] = (stats[t] || 0) + 1;
        var oc = OCS_TYPES[t] ? ocsMat(g) : null, M = oc ? mul(m, oc) : m;
        var x, y, k;
        switch (t) {
          case 'LINE': emitPath([num(g, 10, 0), num(g, 20, 0), num(g, 11, 0), num(g, 21, 0)], false, lname, color, m, { k: 'LINE' }); break;
          case 'CIRCLE': arcPts(num(g, 10, 0), num(g, 20, 0), num(g, 40, 0), 0, 2 * Math.PI, pts, 360 / 96 * D2R); emitPath(pts, false, lname, color, M, { k: 'CIRCLE', c: [num(g, 10, 0), num(g, 20, 0)], r: num(g, 40, 0) }); break;
          case 'ARC': { var a0 = num(g, 50, 0) * D2R, a1 = num(g, 51, 360) * D2R; if (a1 <= a0) a1 += 2 * Math.PI; arcPts(num(g, 10, 0), num(g, 20, 0), num(g, 40, 0), a0, a1, pts); emitPath(pts, false, lname, color, M, { k: 'ARC', c: [num(g, 10, 0), num(g, 20, 0)], r: num(g, 40, 0), sw: (a1 - a0) / D2R }); break; }
          case 'LWPOLYLINE': {
            var vs = []; for (k = 0; k < g.length; k++) { var cd = g[k][0]; if (cd === 10) vs.push({ x: parseFloat(g[k][1]), y: 0, b: 0 }); else if (cd === 20 && vs.length) vs[vs.length - 1].y = parseFloat(g[k][1]); else if (cd === 42 && vs.length) vs[vs.length - 1].b = parseFloat(g[k][1]); }
            closed = (num(g, 70, 0) & 1) === 1; if (vs.length) { pts.push(vs[0].x, vs[0].y); for (k = 1; k < vs.length; k++) bulgeSeg(vs[k - 1].x, vs[k - 1].y, vs[k].x, vs[k].y, vs[k - 1].b, pts);
              if (closed) bulgeSeg(vs[vs.length - 1].x, vs[vs.length - 1].y, vs[0].x, vs[0].y, vs[vs.length - 1].b, pts); }
            emitPath(pts, false, lname, color, M, { k: 'POLYLINE' }); break; }
          case 'POLYLINE': {
            var fl = num(g, 70, 0); if (fl & 16 || fl & 64) { unsupported['POLYLINE (3D mesh)'] = 1; break; }
            var pv = r.verts.filter(function (v) { return !(num(v.g, 70, 0) & 16); }).map(function (v) { return { x: num(v.g, 10, 0), y: num(v.g, 20, 0), b: num(v.g, 42, 0) }; });
            closed = (fl & 1) === 1; if (pv.length) { pts.push(pv[0].x, pv[0].y); for (k = 1; k < pv.length; k++) bulgeSeg(pv[k - 1].x, pv[k - 1].y, pv[k].x, pv[k].y, pv[k - 1].b, pts);
              if (closed) bulgeSeg(pv[pv.length - 1].x, pv[pv.length - 1].y, pv[0].x, pv[0].y, pv[pv.length - 1].b, pts); }
            emitPath(pts, false, lname, color, M, { k: 'POLYLINE' }); break; }
          case 'ELLIPSE': {
            var cx = num(g, 10, 0), cy = num(g, 20, 0), mx = num(g, 11, 1), my = num(g, 21, 0), ratio = num(g, 40, 1), p0 = num(g, 41, 0), p1 = num(g, 42, 2 * Math.PI);
            if (p1 <= p0) p1 += 2 * Math.PI; var n = Math.max(16, Math.ceil((p1 - p0) / (3 * D2R)));
            for (k = 0; k <= n; k++) { var tt = p0 + (p1 - p0) * k / n, ct = Math.cos(tt), st = Math.sin(tt); pts.push(cx + mx * ct - my * ratio * st, cy + my * ct + mx * ratio * st); }
            emitPath(pts, false, lname, color, m, { k: 'ELLIPSE' }); break; }
          case 'SPLINE': {
            var cp = [], fp = [], w = [], kn = all(g, 40).map(parseFloat);
            for (k = 0; k < g.length; k++) { var q = g[k]; if (q[0] === 10) cp.push(parseFloat(q[1])); else if (q[0] === 20) cp.push(parseFloat(q[1])); else if (q[0] === 11 || q[0] === 21) fp.push(parseFloat(q[1])); else if (q[0] === 41) w.push(parseFloat(q[1])); }
            var deg = num(g, 71, 3); if (cp.length >= 4 && kn.length) pts = bsplinePts(deg, kn, cp, w.length * 2 === cp.length ? w : null); else pts = fp.length >= 4 ? catmull(fp) : cp;
            emitPath(pts, false, lname, color, m, { k: 'SPLINE' }); break; }
          case 'SOLID': case 'TRACE': case '3DFACE': {
            var P = [10, 11, 13, 12].map(function (cc) { return [num(g, cc, 0), num(g, cc + 10, 0)]; });
            P.forEach(function (pp) { pts.push(pp[0], pp[1]); }); emitPath(pts, true, lname, color, m); break; }
          case 'TEXT': case 'MTEXT': case 'ATTRIB': {
            var s = t === 'MTEXT' ? cleanMText(all(g, 3).join('') + (first(g, 1, '') || '')) : (first(g, 1, '') || '').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±');
            if (!s.trim()) break; x = num(g, 10, 0); y = num(g, 20, 0);
            var rot = t === 'MTEXT' && first(g, 11) !== undefined ? Math.atan2(num(g, 21, 0), num(g, 11, 1)) : num(g, 50, 0) * D2R;
            var hh = num(g, 40, 1), sc = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1, ang = Math.atan2(M[1], M[0]);
            texts.push({ s: s, x: M[0] * x + M[2] * y + M[4], y: M[1] * x + M[3] * y + M[5], h: hh * sc, r: rot + ang, l: lname, c: color });
            break; }
          case 'INSERT': case 'DIMENSION': {
            var bn = (first(g, 2, '') || '').trim(), blk = blocks[bn]; if (!blk) { if (t === 'INSERT') unsupported['INSERT (missing block)'] = 1; break; }
            if (depth > 8) break;
            var ix = t === 'INSERT' ? num(g, 10, 0) : 0, iy = t === 'INSERT' ? num(g, 20, 0) : 0, sx = t === 'INSERT' ? num(g, 41, 1) : 1, sy = t === 'INSERT' ? num(g, 42, sx) : 1, ro = t === 'INSERT' ? num(g, 50, 0) : 0;
            var cols = t === 'INSERT' ? Math.min(num(g, 70, 1), 500) : 1, rows = t === 'INSERT' ? Math.min(num(g, 71, 1), 500) : 1, cs = num(g, 44, 0), rs = num(g, 45, 0);
            var sub = { layer: lname, layerColor: lay.color, color: color === 'fg' ? undefined : color };
            for (var rr = 0; rr < Math.max(1, rows); rr++) for (var cc2 = 0; cc2 < Math.max(1, cols); cc2++) {
              var ox = cc2 * cs, oy = rr * rs, cr = Math.cos(ro * D2R), sr = Math.sin(ro * D2R);
              var mm = t === 'INSERT' ? insertMat(ix + ox * cr - oy * sr, iy + ox * sr + oy * cr, sx, sy, ro, blk.bx, blk.by) : I;
              run(blk.ents, mul(M, mm), sub, depth + 1);
            }
            break; }
          case 'POINT': break;
          case 'HATCH': case 'LEADER': case 'MLEADER': case 'IMAGE': case 'WIPEOUT': case 'VIEWPORT': case 'ATTDEF': case 'XLINE': case 'RAY': case 'REGION': case '3DSOLID': case 'BODY': case 'MLINE': case 'TOLERANCE': case 'OLE2FRAME':
            unsupported[t] = (unsupported[t] || 0) + 1; break;
          default: unsupported[t] = (unsupported[t] || 0) + 1;
        }
      }
    }
    run(entities, I, {}, 0);
    for (var ti = 0; ti < texts.length; ti++) { var tx = texts[ti]; if (tx.x < bb[0]) bb[0] = Math.min(bb[0], tx.x); if (tx.y < bb[1]) bb[1] = Math.min(bb[1], tx.y); if (tx.x > bb[2]) bb[2] = Math.max(bb[2], tx.x); if (tx.y > bb[3]) bb[3] = Math.max(bb[3], tx.y); }
    var used = {}; paths.forEach(function (p) { used[p.l] = (used[p.l] || 0) + 1; }); texts.forEach(function (p) { used[p.l] = (used[p.l] || 0) + 1; });
    var layerList = Object.keys(used).map(function (k) { var L = layerOf(k); return { name: k, color: L.color, off: L.off, count: used[k] }; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    return { paths: paths, texts: texts, layers: layerList, bounds: isFinite(bb[0]) ? bb : [0, 0, 1, 1], empty: !paths.length && !texts.length,
      units: UNITS[parseInt(header['$INSUNITS'], 10)] || 'units', version: header['$ACADVER'] || '', stats: stats, unsupported: unsupported, truncated: budget < 0 };
  }

  root.DXFParser = { parse: parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.DXFParser;
})(typeof globalThis !== 'undefined' ? globalThis : this);
