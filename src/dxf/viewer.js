(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('dxstage'), cv = $('dxcanvas'), ctx = cv.getContext('2d'), status = $('dxstatus');
  var data = null, hidden = {}, groups = {}, view = { x: 0, y: 0, s: 1 }, W = 1, H = 1, dpr = 1, dark = false, measuring = false, mpts = [], cursor = null, raf = 0, fileName = '', sel = null, showBox = false;

  function fmt(n) { var a = Math.abs(n); return a >= 1000 ? n.toFixed(1) : a >= 10 ? n.toFixed(2) : n.toFixed(3); }
  function say(t) { status.textContent = t || ''; }
  function sx(x) { return (x - view.x) * view.s + W / 2; }
  function sy(y) { return H / 2 - (y - view.y) * view.s; }
  function wx(px) { return (px - W / 2) / view.s + view.x; }
  function wy(py) { return (H / 2 - py) / view.s + view.y; }
  function col(c) { return c === 'fg' ? (dark ? '#f0f0f0' : '#111111') : c; }
  function schedule() { if (!raf) raf = requestAnimationFrame(draw); }

  function resize() {
    var r = stage.getBoundingClientRect(); dpr = window.devicePixelRatio || 1;
    var nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    if (nw === W && nh === H && cv.width === Math.round(nw * dpr)) return;
    var hadData = !!data, ratio = view.s / Math.max(W, 1); W = nw; H = nh; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (hadData && ratio > 0 && isFinite(ratio)) view.s = ratio * W;
    schedule();
  }
  function fit() {
    if (!data) return; var b = data.bounds, bw = Math.max(b[2] - b[0], 1e-9), bh = Math.max(b[3] - b[1], 1e-9);
    view.x = (b[0] + b[2]) / 2; view.y = (b[1] + b[3]) / 2; view.s = Math.min(W / bw, H / bh) * 0.92; if (!isFinite(view.s) || view.s <= 0) view.s = 1; schedule();
  }

  function draw() {
    raf = 0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = dark ? '#111' : '#fff'; ctx.fillRect(0, 0, W, H);
    if (!data) return;
    var x0 = wx(0), x1 = wx(W), y1 = wy(0), y0 = wy(H), k, i, p, n, a, minPx = 0.4 / view.s;
    ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var c in groups) {
      var list = groups[c]; ctx.strokeStyle = col(c); ctx.beginPath();
      for (i = 0; i < list.length; i++) {
        p = list[i]; if (hidden[p.l]) continue; var bb = p.b;
        if (bb[2] < x0 || bb[0] > x1 || bb[3] < y0 || bb[1] > y1) continue;
        a = p.p;
        if (bb[2] - bb[0] < minPx && bb[3] - bb[1] < minPx) { var px = sx(a[0]), py = sy(a[1]); ctx.moveTo(px, py); ctx.lineTo(px + 0.5, py); continue; }
        ctx.moveTo(sx(a[0]), sy(a[1])); for (k = 2; k < a.length; k += 2) ctx.lineTo(sx(a[k]), sy(a[k + 1]));
      }
      ctx.stroke();
    }
    ctx.textBaseline = 'alphabetic';
    for (i = 0; i < data.texts.length; i++) {
      var t = data.texts[i]; if (hidden[t.l]) continue; var fs = t.h * view.s; if (fs < 5 || fs > 600) continue;
      var tx = sx(t.x), ty = sy(t.y); if (tx < -200 || ty < -200 || tx > W + 200 || ty > H + 200) continue;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(-t.r); ctx.fillStyle = col(t.c); ctx.font = fs + 'px system-ui,Arial,sans-serif';
      var ls = t.s.split('\n'); for (n = 0; n < ls.length; n++) ctx.fillText(ls[n], 0, n * fs * 1.25); ctx.restore();
    }
    if (sel && !hidden[sel.l]) { ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3; ctx.beginPath(); a = sel.p; ctx.moveTo(sx(a[0]), sy(a[1])); for (k = 2; k < a.length; k += 2) ctx.lineTo(sx(a[k]), sy(a[k + 1])); ctx.stroke(); ctx.lineWidth = 1; }
    if (showBox) { var B = data.bounds, X0 = sx(B[0]), X1 = sx(B[2]), Y0 = sy(B[1]), Y1 = sy(B[3]); ctx.strokeStyle = '#1b6ef3'; ctx.fillStyle = '#1b6ef3'; ctx.lineWidth = 1; ctx.setLineDash([5, 4]); ctx.strokeRect(X0, Y1, X1 - X0, Y0 - Y1); ctx.setLineDash([]);
      ctx.font = '13px system-ui,Arial,sans-serif'; var wl = fmt(B[2] - B[0]) + ' ' + data.units, hl = fmt(B[3] - B[1]) + ' ' + data.units, ww = ctx.measureText(wl).width;
      ctx.fillRect((X0 + X1) / 2 - ww / 2 - 5, Y0 + 4, ww + 10, 20); ctx.fillStyle = '#fff'; ctx.fillText(wl, (X0 + X1) / 2 - ww / 2, Y0 + 18);
      var hw = ctx.measureText(hl).width; ctx.save(); ctx.translate(X0 - 8, (Y0 + Y1) / 2); ctx.rotate(-Math.PI / 2); ctx.fillStyle = '#1b6ef3'; ctx.fillRect(-hw / 2 - 5, -18, hw + 10, 20); ctx.fillStyle = '#fff'; ctx.fillText(hl, -hw / 2, -4); ctx.restore(); }
    if (mpts.length) { // measurement overlay
      var pts = mpts.slice(); if (pts.length === 1 && cursor) pts.push(cursor);
      ctx.strokeStyle = '#e4572e'; ctx.fillStyle = '#e4572e'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.beginPath();
      ctx.moveTo(sx(pts[0][0]), sy(pts[0][1])); if (pts[1]) ctx.lineTo(sx(pts[1][0]), sy(pts[1][1])); ctx.stroke(); ctx.setLineDash([]);
      pts.forEach(function (q) { ctx.beginPath(); ctx.arc(sx(q[0]), sy(q[1]), 4, 0, 6.2832); ctx.fill(); });
      if (pts[1]) { var dx = pts[1][0] - pts[0][0], dy = pts[1][1] - pts[0][1], d = Math.hypot(dx, dy), u = data.units;
        var mx = (sx(pts[0][0]) + sx(pts[1][0])) / 2, my = (sy(pts[0][1]) + sy(pts[1][1])) / 2, label = fmt(d) + ' ' + u;
        ctx.font = '13px system-ui,Arial,sans-serif'; var tw = ctx.measureText(label).width; ctx.fillStyle = '#e4572e'; ctx.fillRect(mx - tw / 2 - 5, my - 22, tw + 10, 20); ctx.fillStyle = '#fff'; ctx.fillText(label, mx - tw / 2, my - 7);
        say('Distance ' + fmt(d) + ' ' + u + '   dx ' + fmt(dx) + '   dy ' + fmt(dy) + '   angle ' + (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2) + '°'); }
    }
  }

  function snap(px, py) {
    var best = null, bd = 12 * 12, r = 12 / view.s, qx = wx(px), qy = wy(py), i, k, p, a;
    for (i = 0; i < data.paths.length; i++) {
      p = data.paths[i]; if (hidden[p.l]) continue; var b = p.b; if (b[2] < qx - r || b[0] > qx + r || b[3] < qy - r || b[1] > qy + r) continue; a = p.p;
      for (k = 0; k < a.length; k += 2) { var dx = (a[k] - qx) * view.s, dy = (a[k + 1] - qy) * view.s, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [a[k], a[k + 1]]; } }
    }
    return best || [qx, qy];
  }

  function plen(a) { var L = 0, k; for (k = 2; k < a.length; k += 2) L += Math.hypot(a[k] - a[k - 2], a[k + 1] - a[k - 1]); return L; }
  function parea(a) { var s = 0, k; for (k = 0; k + 3 < a.length; k += 2) s += a[k] * a[k + 3] - a[k + 2] * a[k + 1]; return Math.abs(s) / 2; }
  function pick(px, py) {
    var best = null, bd = 8, qx = wx(px), qy = wy(py), r = 8 / view.s, i, k, p, a;
    for (i = 0; i < data.paths.length; i++) {
      p = data.paths[i]; if (hidden[p.l]) continue; var b = p.b; if (b[2] < qx - r || b[0] > qx + r || b[3] < qy - r || b[1] > qy + r) continue; a = p.p;
      for (k = 0; k + 3 < a.length; k += 2) {
        var x1 = a[k], y1 = a[k + 1], dx = a[k + 2] - x1, dy = a[k + 3] - y1, L2 = dx * dx + dy * dy, t = L2 ? ((qx - x1) * dx + (qy - y1) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        var d = Math.hypot(x1 + t * dx - qx, y1 + t * dy - qy) * view.s; if (d < bd) { bd = d; best = p; }
      }
    }
    return best;
  }
  function row(dl, k, v) { var a = document.createElement('dt'), c = document.createElement('dd'); a.textContent = k; c.textContent = v; dl.appendChild(a); dl.appendChild(c); }
  function showSel() {
    var dl = $('dxsel'), u = data ? data.units : ''; dl.textContent = '';
    if (!sel) { row(dl, 'Click any line, circle or shape to see its size.', ''); return; }
    var m = sel.m || {}, a = sel.p, b = sel.b, k = m.k;
    row(dl, 'Type', k === 'PATH' ? 'Shape' : k.charAt(0) + k.slice(1).toLowerCase()); row(dl, 'Layer', sel.l);
    if (k === 'CIRCLE') { row(dl, 'Diameter', fmt(m.r * 2) + ' ' + u); row(dl, 'Radius', fmt(m.r) + ' ' + u); row(dl, 'Centre', fmt(m.c[0]) + ', ' + fmt(m.c[1])); row(dl, 'Circumference', fmt(2 * Math.PI * m.r) + ' ' + u); row(dl, 'Area', fmt(Math.PI * m.r * m.r) + ' ' + u + '²'); }
    else if (k === 'ARC') { var ch = Math.hypot(a[a.length - 2] - a[0], a[a.length - 1] - a[1]); row(dl, 'Radius', fmt(m.r) + ' ' + u); row(dl, 'Diameter', fmt(m.r * 2) + ' ' + u); row(dl, 'Sweep', m.sw.toFixed(2) + '°'); row(dl, 'Arc length', fmt(m.r * m.sw * Math.PI / 180) + ' ' + u); row(dl, 'Chord', fmt(ch) + ' ' + u); row(dl, 'Centre', fmt(m.c[0]) + ', ' + fmt(m.c[1])); }
    else if (k === 'LINE') { var dx = a[2] - a[0], dy = a[3] - a[1]; row(dl, 'Length', fmt(Math.hypot(dx, dy)) + ' ' + u); row(dl, 'dx', fmt(dx) + ' ' + u); row(dl, 'dy', fmt(dy) + ' ' + u); row(dl, 'Angle', (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(2) + '°'); row(dl, 'Start', fmt(a[0]) + ', ' + fmt(a[1])); row(dl, 'End', fmt(a[2]) + ', ' + fmt(a[3])); }
    else { row(dl, 'Length', fmt(plen(a)) + ' ' + u); row(dl, 'Width', fmt(b[2] - b[0]) + ' ' + u); row(dl, 'Height', fmt(b[3] - b[1]) + ' ' + u); if (m.cl) row(dl, 'Area', fmt(parea(a)) + ' ' + u + '²'); }
    say('Selected: ' + (k === 'CIRCLE' ? 'circle diameter ' + fmt(m.r * 2) + ' ' + u : k === 'LINE' ? 'line length ' + fmt(Math.hypot(a[2] - a[0], a[3] - a[1])) + ' ' + u : k === 'ARC' ? 'arc radius ' + fmt(m.r) + ' ' + u : 'length ' + fmt(plen(a)) + ' ' + u));
  }
  function fail(msg) { var e = $('dxerr'); e.textContent = msg; e.hidden = false; say(''); }
  function load(text, name) {
    say('Reading ' + name + '…');
    setTimeout(function () {
      try {
        var d = DXFParser.parse(text); data = d; fileName = name; hidden = {}; mpts = []; sel = null; showSel(); $('dxerr').hidden = true;
        d.layers.forEach(function (l) { if (l.off) hidden[l.name] = true; });
        groups = {}; d.paths.forEach(function (p) { (groups[p.c] = groups[p.c] || []).push(p); });
        $('dxdrop').hidden = true; $('dxname').textContent = name; info(); layers(); resize(); fit();
        say(d.empty ? 'No drawable geometry found in this file.' : '');
        if (d.truncated) say('Very large drawing: some geometry was skipped.');
      } catch (e) { fail('Could not open ' + name + ': ' + (e && e.message ? e.message : e) + (/Binary|not look like|DWG/.test(String(e && e.message)) ? '' : ' (If this keeps happening, send me the file and I will fix it.)')); $('dxdrop').hidden = !!data; }
    }, 20);
  }
  function info() {
    var d = data, b = d.bounds, ec = 0, k, rows = [['File', fileName || '-'], ['Width', fmt(b[2] - b[0]) + ' ' + d.units], ['Height', fmt(b[3] - b[1]) + ' ' + d.units], ['Units', d.units], ['Version', d.version || '-']];
    for (k in d.stats) ec += d.stats[k]; var tl = 0; d.paths.forEach(function (p) { tl += plen(p.p); }); rows.push(['Total length', fmt(tl) + ' ' + d.units]); rows.push(['Entities', String(ec)]); rows.push(['Layers', String(d.layers.length)]);
    var un = Object.keys(d.unsupported); if (un.length) rows.push(['Not drawn', un.join(', ')]);
    var dl = $('dxinfo'); dl.textContent = ''; rows.forEach(function (r) { var a = document.createElement('dt'), c = document.createElement('dd'); a.textContent = r[0]; c.textContent = r[1]; dl.appendChild(a); dl.appendChild(c); });
  }
  function layers() {
    var box = $('dxlayers'); box.textContent = '';
    data.layers.forEach(function (l) {
      var row = document.createElement('label'); row.className = 'dxlay'; var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !hidden[l.name]; cb.dataset.l = l.name;
      var sw = document.createElement('i'); sw.style.background = l.color === 'fg' ? '#111' : l.color; var nm = document.createElement('span'); nm.textContent = l.name; nm.title = l.name; var ct = document.createElement('em'); ct.textContent = l.count;
      row.appendChild(cb); row.appendChild(sw); row.appendChild(nm); row.appendChild(ct); box.appendChild(row);
    });
  }
  $('dxlayers').addEventListener('change', function (e) { var n = e.target.dataset.l; if (n === undefined) return; if (e.target.checked) delete hidden[n]; else hidden[n] = true; schedule(); });
  function setAll(on) { if (!data) return; hidden = {}; if (!on) data.layers.forEach(function (l) { hidden[l.name] = true; }); layers(); schedule(); }
  $('dxall').onclick = function () { setAll(true); }; $('dxnone').onclick = function () { setAll(false); };

  function readFile(f) {
    if (!f) return; if (/\.dwg$/i.test(f.name)) { fail('DWG files are not supported. In your CAD program use Save As / Export and choose DXF (ASCII).'); return; }
    f.arrayBuffer().then(function (buf) {
      var t = new TextDecoder('utf-8').decode(buf); if ((t.match(/\uFFFD/g) || []).length > 3) { try { t = new TextDecoder('windows-1252').decode(buf); } catch (e) {} }
      load(t, f.name);
    }).catch(function (e) { fail('Could not read the file: ' + (e && e.message)); });
  }
  $('dxfile').addEventListener('change', function (e) { readFile(e.target.files[0]); e.target.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { stage.addEventListener(ev, function (e) { e.preventDefault(); stage.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { stage.addEventListener(ev, function (e) { e.preventDefault(); stage.classList.remove('over'); if (ev === 'drop' && e.dataTransfer.files.length) readFile(e.dataTransfer.files[0]); }); });
  $('dxfit').onclick = fit;
  $('dxbg').onclick = function () { dark = !dark; this.setAttribute('aria-pressed', dark); stage.classList.toggle('dark', dark); schedule(); };
  $('dxmeasure').onclick = function () { setMeasure(!measuring); };
  $('dxbox').onclick = function () { showBox = !showBox; this.setAttribute('aria-pressed', showBox); schedule(); };
  function setMeasure(on) { measuring = on; $('dxmeasure').setAttribute('aria-pressed', on); stage.classList.toggle('measuring', on); mpts = []; cursor = null; say(on ? 'Measure: click two points (snaps to nearby corners and ends). Esc to stop.' : ''); schedule(); }
  $('dxpng').onclick = function () { if (!data) return; draw(); cv.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (fileName || 'drawing').replace(/\.dxf$/i, '') + '.png'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }); };
  $('dxsample').onclick = function (e) { e.stopPropagation(); load(sample(), 'sample-plate.dxf'); };
  function sample() {
    var o = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
    function e(a) { o.push.apply(o, a); }
    e(['0', 'LWPOLYLINE', '8', 'CUT', '90', '8', '70', '1', '10', '0', '20', '0', '42', '0', '10', '120', '20', '0', '10', '120', '20', '70', '42', '0.4142', '10', '100', '20', '90', '10', '20', '20', '90', '42', '-0.4142', '10', '0', '20', '70', '10', '0', '20', '20']);
    [[30, 45, 8], [60, 45, 8], [90, 45, 8], [60, 45, 22]].forEach(function (c) { e(['0', 'CIRCLE', '8', 'CUT', '10', String(c[0]), '20', String(c[1]), '40', String(c[2])]); });
    e(['0', 'ARC', '8', 'ENGRAVE', '62', '5', '10', '60', '20', '45', '40', '34', '50', '200', '51', '340']);
    e(['0', 'LINE', '8', 'ENGRAVE', '62', '5', '10', '10', '20', '10', '11', '110', '21', '10']);
    e(['0', 'TEXT', '8', 'ENGRAVE', '62', '5', '10', '30', '20', '78', '40', '8', '1', 'SAMPLE PLATE 120 x 90']);
    e(['0', 'ENDSEC', '0', 'EOF']); return o.join('\n');
  }

  var ptrs = {}, last = null;
  stage.addEventListener('pointerdown', function (e) {
    if (!data) return; stage.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY }; last = null; stage.style.cursor = measuring ? '' : 'grabbing';
  });
  stage.addEventListener('pointermove', function (e) {
    if (!data) return; var n = Object.keys(ptrs).length, p = ptrs[e.pointerId];
    if (!p) { var c = [wx(e.offsetX), wy(e.offsetY)]; if (measuring) { cursor = mpts.length === 1 ? snap(e.offsetX, e.offsetY) : null; if (mpts.length === 1) schedule(); } else say('x ' + fmt(c[0]) + '   y ' + fmt(c[1]) + '   ' + data.units); return; }
    var nx = e.offsetX, ny = e.offsetY;
    if (n === 1) { view.x -= (nx - p.x) / view.s; view.y += (ny - p.y) / view.s; schedule(); }
    else if (n === 2) { var ids = Object.keys(ptrs), o = ptrs[ids[0] == e.pointerId ? ids[1] : ids[0]], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(nx - o.x, ny - o.y);
      if (d0 > 0 && d1 > 0) zoomAt((nx + o.x) / 2, (ny + o.y) / 2, d1 / d0); }
    p.x = nx; p.y = ny;
  });
  function up(e) {
    var p = ptrs[e.pointerId]; if (!p) return; delete ptrs[e.pointerId]; stage.style.cursor = '';
    if (measuring && data && Math.hypot(e.offsetX - p.x0, e.offsetY - p.y0) < 5 && Object.keys(ptrs).length === 0) {
      var s = snap(e.offsetX, e.offsetY); if (mpts.length >= 2) mpts = []; mpts.push(s); cursor = null; if (mpts.length === 1) say('Click the second point.'); schedule();
    } else if (!measuring && data && Math.hypot(e.offsetX - p.x0, e.offsetY - p.y0) < 5) { sel = pick(e.offsetX, e.offsetY); showSel(); if (!sel) say(''); schedule(); }
  }
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  function zoomAt(px, py, f) { var bx = wx(px), by = wy(py); view.s = Math.min(Math.max(view.s * f, 1e-6), 1e9); view.x = bx - (px - W / 2) / view.s; view.y = by + (py - H / 2) / view.s; schedule(); }
  stage.addEventListener('wheel', function (e) { if (!data) return; e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.pow(1.0016, -e.deltaY * (e.deltaMode === 1 ? 16 : 1))); }, { passive: false });
  stage.addEventListener('dblclick', function () { if (!measuring) fit(); });
  document.addEventListener('keydown', function (e) { if (!$('dxfapp') || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'Escape' && measuring) setMeasure(false); else if (e.key === 'f' || e.key === 'F') fit(); else if (e.key === 'm' || e.key === 'M') setMeasure(!measuring); });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
  resize();

  if (window.DXF_LOCAL) { fetch('/__file').then(function (r) { if (r.status !== 200) return; var n = r.headers.get('X-Filename') || 'drawing.dxf'; return r.arrayBuffer().then(function (b) { var t = new TextDecoder('utf-8').decode(b); if ((t.match(/\uFFFD/g) || []).length > 3) { try { t = new TextDecoder('windows-1252').decode(b); } catch (e) {} } load(t, decodeURIComponent(n)); }); }).catch(function () {}); }
  if (window.DXF_LOCAL) { var ping = function () { fetch('/__ping').catch(function () {}); }; ping(); setInterval(ping, 4000); }
  window.DXFViewer = { load: load };
})();
