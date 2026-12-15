(function () {
  'use strict';

  // ── Setup ───────────────────────────────────────────────────────────
  var host = document.querySelector('.dotfield');
  if (!host) return;

  var canvas = document.createElement('canvas');
  host.appendChild(canvas);
  var ctx = canvas.getContext('2d');

  var CELL = 14, GAP = 3;
  var cols = 0, rows = 0, W = 0, H = 0, ox = 0, oy = 0;
  var cur = null, prev = null, age = null;
  var sinceStamp = 0, stepEvery = 160;
  var playing = true, visible = true, drawing = null;
  var raf = 0, last = 0, acc = 0;
  var hover = -1, col = null;

  var photoEl = document.querySelector('.photo');
  var RING_W = 6;
  var RING_LIFE = 2400;
  var FLASH_LIFE = 7500;
  var FLASH_FIRST = [15000, 30000], FLASH_GAP = [20000, 45000];
  var WAVE_DELAY = 500, WAVE_MS = 1700, WAVE_REACH = 90, WAVE_P = 0.45;
  var AIM_EVERY = 45;
  var geo = null, zone = null, dist = null;
  var hits = [], hitAcc = new Float32Array(12), hitX = new Float32Array(12), hitY = new Float32Array(12);
  var lastHit = 0, sinceAim = 0, wave = null, flash = null, specialTimer = 0;

  // ── Patterns ────────────────────────────────────────────────────────
  var GLIDERS = [
    [ 1,  1, ["010","001","111"]], [-1,  1, ["010","100","111"]],
    [ 1, -1, ["111","001","010"]], [-1, -1, ["111","100","010"]]
  ];

  var GLYPHS = [
    ["00100000100","00010001000","00111111100","01101110110","11111111111","10111111101","10100000101","00011011000"],
    ["01100110","11111111","11111111","11111111","01111110","00111100","00011000"],
    ["010","001","111"],
    ["10010","00001","10001","01111"],
    ["0010","1001","1001","0100"],
    ["01110","10001","10001","01110"]
  ];

  // ── Helpers ─────────────────────────────────────────────────────────
  function reduced() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function I(c, r) { return ((r % rows) + rows) % rows * cols + (((c % cols) + cols) % cols); }

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    col = { ink: cs.getPropertyValue('--ink').trim() || '#151412',
            accent: cs.getPropertyValue('--accent').trim() || '#e0461b',
            panel: cs.getPropertyValue('--panel').trim() || '#1b1a18',
            hot: cs.getPropertyValue('--hot').trim() || '#ffffff' };
  }
  readColors();

  // ── Size ────────────────────────────────────────────────────────────
  function resize() {
    var r = host.getBoundingClientRect();
    W = Math.floor(r.width); H = Math.floor(r.height);
    if (W < 8 || H < 8) return false;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var nc = Math.ceil((W + GAP) / CELL) + 1, nr = Math.ceil((H + GAP) / CELL) + 1;
    ox = Math.floor((W - (nc * CELL - GAP)) / 2);
    oy = Math.floor((H - (nr * CELL - GAP)) / 2);
    if (nc !== cols || nr !== rows || !cur) { cols = nc; rows = nr; geometry(); seed(); }
    else geometry();
    return true;
  }

  function geometry() {
    geo = null; zone = null; dist = null;
    if (!photoEl || !window.matchMedia('(max-width: 900px)').matches) return;
    var pr = photoEl.getBoundingClientRect(), hr = host.getBoundingClientRect();
    if (pr.width < 8) return;
    geo = { x: pr.left + pr.width / 2 - hr.left, y: pr.top + pr.height / 2 - hr.top, r: pr.width / 2 };
    dist = new Float32Array(cols * rows); zone = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var x = ox + c * CELL + (CELL - GAP) / 2 - geo.x, y = oy + r * CELL + (CELL - GAP) / 2 - geo.y;
      var d = Math.sqrt(x * x + y * y);
      dist[r * cols + c] = d;
      if (d <= geo.r + RING_W + CELL * 0.4) zone.push(r * cols + c);
    }
  }

  function hexRGB(c) {
    c = c.trim();
    if (c.charAt(0) === '#') {
      if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      var n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    var m = c.match(/\d+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]];
  }
  function mix(a, b, t) {
    var A = hexRGB(a), B = hexRGB(b);
    return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
  }

  // ── Board ───────────────────────────────────────────────────────────
  function clear() {
    cur = new Uint8Array(cols * rows);
    prev = new Uint8Array(cols * rows);
    age = new Uint16Array(cols * rows);
  }

  function put(pat, c0, r0, scale) {
    scale = scale || 1;
    for (var rr = 0; rr < pat.length; rr++)
      for (var cc = 0; cc < pat[rr].length; cc++)
        if (pat[rr][cc] === '1')
          for (var a = 0; a < scale; a++)
            for (var b = 0; b < scale; b++) cur[I(c0 + cc * scale + b, r0 + rr * scale + a)] = 1;
  }

  function seed() {
    clear();
    soup(0.12); stamp(); stamp();
    sinceStamp = 0;
    clearZone(cur, false);
  }

  function clearZone(a, report) {
    if (!zone) return;
    for (var k = 0; k < zone.length; k++) {
      var i = zone[k];
      if (!a[i]) continue;
      a[i] = 0;
      if (report) {
        var c = i % cols, r = (i / cols) | 0;
        var ang = Math.atan2(oy + r * CELL + (CELL - GAP) / 2 - geo.y, ox + c * CELL + (CELL - GAP) / 2 - geo.x);
        var w = (Math.round((ang + Math.PI) / (Math.PI * 2) * 12) % 12 + 12) % 12;
        hitAcc[w] += 1; hitX[w] += Math.cos(ang); hitY[w] += Math.sin(ang);
      }
    }
  }

  // ── Impacts and waves ───────────────────────────────────────────────
  function detectImpacts(now) {
    hits = hits.filter(function (h) { return now - h.t0 < RING_LIFE; });
    for (var w = 0; w < 12; w++) {
      if (hitAcc[w] >= 2.6 && now - lastHit > 700 && hits.length < 5) {
        var a = Math.atan2(hitY[w], hitX[w]), near = false;
        for (var k = 0; k < hits.length; k++) {
          var d = Math.abs(Math.atan2(Math.sin(a - hits[k].a), Math.cos(a - hits[k].a)));
          if (d < 0.9 && now - hits[k].t0 < 2500) near = true;
        }
        if (!near) { hits.push({ a: a, t0: now }); lastHit = now; hitAcc[w] = hitX[w] = hitY[w] = 0; }
      }
      hitAcc[w] *= 0.82; hitX[w] *= 0.82; hitY[w] *= 0.82;
    }
  }
  function aimedGlider() {
    if (!geo) return;
    var g = GLIDERS[(Math.random() * 4) | 0];
    var k = Math.ceil((geo.r + RING_W + 46) / (CELL * Math.SQRT2));
    var c0 = Math.round((geo.x - ox) / CELL) - g[0] * k - 1, r0 = Math.round((geo.y - oy) / CELL) - g[1] * k - 1;
    put(g[2], c0, r0, 1);
  }

  function applyWave(nxt, now) {
    if (!wave || !geo || now < wave.t0) return;
    var rMax = geo.r + RING_W + WAVE_REACH;
    var rNow = geo.r + RING_W + Math.min(1, (now - wave.t0) / WAVE_MS) * WAVE_REACH;
    for (var i = 0; i < dist.length; i++) {
      var d = dist[i];
      if (d > wave.r - 2 && d <= rNow && Math.random() < WAVE_P) nxt[i] = 1;
    }
    wave.r = rNow;
    if (rNow >= rMax) wave = null;
  }

  function soup(d) {
    var n = Math.floor(cols * rows * d);
    for (var k = 0; k < n; k++) cur[(Math.random() * cols * rows) | 0] = 1;
  }
  function stamp() {
    var pat = GLYPHS[(Math.random() * GLYPHS.length) | 0];
    if (pat[0].length >= cols || pat.length >= rows) return;
    put(pat, (Math.random() * (cols - pat[0].length)) | 0, (Math.random() * (rows - pat.length)) | 0);
  }

  // ── Life step ───────────────────────────────────────────────────────
  function step() {
    var nxt = new Uint8Array(cols * rows);
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var n = 0;
        for (var dr = -1; dr <= 1; dr++)
          for (var dc = -1; dc <= 1; dc++)
            if (dc || dr) n += cur[I(c + dc, r + dr)];
        var i = r * cols + c;
        nxt[i] = (cur[i] ? (n === 2 || n === 3) : n === 3) ? 1 : 0;
      }
    }
    var now = performance.now();
    applyWave(nxt, now);
    if (geo) {
      var flashOn = flash && now - flash.t0 < FLASH_LIFE;
      clearZone(nxt, !flashOn);
      if (!flashOn) detectImpacts(now);
    }
    for (var k = 0; k < nxt.length; k++) age[k] = nxt[k] ? (cur[k] ? Math.min(age[k] + 1, 999) : 0) : 0;
    prev = cur; cur = nxt;

    if (population() < cols * rows * 0.04) { soup(0.06); stamp(); sinceStamp = 0; clearZone(cur, false); }
    else if (++sinceStamp >= 20) { stamp(); sinceStamp = 0; clearZone(cur, false); }
    if (geo && ++sinceAim >= AIM_EVERY) { aimedGlider(); sinceAim = 0; }
  }

  function population() { var p = 0; for (var i = 0; i < cur.length; i++) p += cur[i]; return p; }

  var powered = true, bootT = 0, BOOT = 1400, reveal = null, charge = 0;

  // ── Power events ────────────────────────────────────────────────────
  window.addEventListener('ldc:charge', function (e) { charge = e.detail || 0; });
  window.addEventListener('ldc:poweroff', function () {
    if (cap && interactive) setInteractive(false);
    powered = false; ctx.clearRect(0, 0, W, H);
  });
  window.addEventListener('ldc:poweron', function () {
    seed();
    powered = true; bootT = performance.now();
    reveal = new Float32Array(cols * rows);
    var band = [], r = 0;
    while (r < rows) {
      var h = 1 + ((Math.random() * 4) | 0), b = Math.random() * 0.55;
      for (var k = 0; k < h && r < rows; k++, r++) band[r] = b;
    }
    for (var i = 0; i < cols * rows; i++) reveal[i] = band[(i / cols) | 0] + Math.random() * 0.4;
    if (!running()) { reveal = null; render(1); }
  });

  // ── Render ──────────────────────────────────────────────────────────
  function render(t) {
    var s = CELL - GAP, ease = 1 - Math.pow(1 - t, 3);
    ctx.clearRect(0, 0, W, H);
    if (!powered) return;
    var bk = 1;
    if (reveal) { bk = (performance.now() - bootT) / BOOT; if (bk >= 1) { reveal = null; bk = 1; } }
    for (var r = 0; r < rows; r++) {
      var shift = reveal && Math.random() < 0.12 * (1 - bk) ? (Math.random() < 0.5 ? -1 : 1) * CELL * (1 + ((Math.random() * 3) | 0)) : 0;
      for (var c = 0; c < cols; c++) {
        var i = r * cols + c, x = ox + c * CELL + shift, y = oy + r * CELL;
        if (reveal && reveal[i] > bk) continue;
        if (reveal && bk - reveal[i] < 0.07) {
          ctx.globalAlpha = cur[i] ? 0.95 : 0.35; ctx.fillStyle = Math.random() < 0.5 ? col.accent : col.ink; ctx.fillRect(x, y, s, s);
          continue;
        }
        ctx.globalAlpha = 0.07; ctx.fillStyle = col.ink; ctx.fillRect(x, y, s, s);
        if (cur[i]) {
          if (age[i] === 0 && !prev[i]) {
            ctx.globalAlpha = 0.25 + 0.7 * ease; ctx.fillStyle = col.accent;
          } else if (age[i] === 1) {
            ctx.globalAlpha = 0.9; ctx.fillStyle = col.ink; ctx.fillRect(x, y, s, s);
            ctx.globalAlpha = 0.95 * (1 - ease); ctx.fillStyle = col.accent;
          } else { ctx.globalAlpha = 0.9; ctx.fillStyle = col.ink; }
          ctx.fillRect(x, y, s, s);
        } else if (prev[i]) {
          ctx.globalAlpha = 0.55 * (1 - ease); ctx.fillStyle = col.ink; ctx.fillRect(x, y, s, s);
        }
      }
    }
    if (hover >= 0 && hover < cur.length) {
      ctx.globalAlpha = 0.45; ctx.fillStyle = col.accent;
      ctx.fillRect(ox + (hover % cols) * CELL, oy + ((hover / cols) | 0) * CELL, s, s);
    }
    if (charge > 0) {
      for (var n = 0, m = (charge * charge * 40) | 0; n < m; n++) {
        var j = (Math.random() * cols * rows) | 0;
        ctx.globalAlpha = 0.4 + Math.random() * 0.5; ctx.fillStyle = Math.random() < 0.5 ? col.accent : col.ink;
        ctx.fillRect(ox + (j % cols) * CELL, oy + ((j / cols) | 0) * CELL, s, s);
      }
    }
    ctx.globalAlpha = 1;
    drawRing(performance.now());
  }

  // ── Ring ────────────────────────────────────────────────────────────
  function ringColour(a) {
    if (a < 0.4) return mix(col.panel, col.accent, a / 0.4);
    if (a < 0.9) return mix(col.accent, col.hot, (a - 0.4) / 0.5);
    var t = Math.min(1, (a - 0.9) / (RING_LIFE / 1000 - 0.9)); t = t * t * (3 - 2 * t);
    return mix(col.hot, col.panel, t);
  }
  function flashColour(a) {
    if (a < 0.5) return mix(col.panel, col.accent, a / 0.5);
    if (a < 1.0) return col.accent;
    if (a < 1.5) return mix(col.accent, col.hot, (a - 1.0) / 0.5);
    var t = Math.min(1, (a - 1.5) / (FLASH_LIFE / 1000 - 1.5));
    return mix(col.hot, col.panel, 1 - (1 - t) * (1 - t));
  }
  function drawRing(now) {
    if (!geo) return;
    var rm = geo.r + RING_W / 2, HALF = 0.45, N = 32;
    ctx.save();
    ctx.lineWidth = RING_W; ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    ctx.strokeStyle = col.panel;
    ctx.beginPath(); ctx.arc(geo.x, geo.y, rm, 0, Math.PI * 2); ctx.stroke();
    var arcsOn = 1;
    if (flash) {
      var fa = (now - flash.t0) / 1000;
      if (fa >= FLASH_LIFE / 1000) flash = null;
      else {
        ctx.strokeStyle = flashColour(fa); ctx.beginPath(); ctx.arc(geo.x, geo.y, rm, 0, Math.PI * 2); ctx.stroke();
        arcsOn = Math.max(0, 1 - fa / 0.5);
      }
    }
    hits = hits.filter(function (h) { return now - h.t0 < RING_LIFE; });
    ctx.globalAlpha = arcsOn;
    for (var k = 0; k < (arcsOn > 0 ? hits.length : 0); k++) {
      var h = hits[k], c = ringColour((now - h.t0) / 1000);
      for (var s = 0; s < N; s++) {
        var u0 = -HALF + 2 * HALF * s / N, u1 = -HALF + 2 * HALF * (s + 1) / N;
        ctx.strokeStyle = mix(col.panel, c, Math.cos((u0 + u1) / 2 / HALF * Math.PI / 2));
        ctx.beginPath(); ctx.arc(geo.x, geo.y, rm, h.a + u0, h.a + u1 + 0.004); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ── Special events ──────────────────────────────────────────────────
  function special() {
    if (!geo || !running()) return false;
    var now = performance.now();
    flash = { t0: now };
    wave = { t0: now + WAVE_DELAY, r: geo.r + RING_W };
    return true;
  }
  function scheduleSpecial(range) {
    clearTimeout(specialTimer);
    specialTimer = setTimeout(function () {
      if (special()) scheduleSpecial(FLASH_GAP);
      else scheduleSpecial([3000, 6000]);
    }, range[0] + Math.random() * (range[1] - range[0]));
  }
  window.addEventListener('ldc:ringspecial', special);

  // ── Loop ────────────────────────────────────────────────────────────
  function tick(now) {
    raf = 0;
    if (!running()) { last = 0; return; }
    if (!last) last = now;
    var dt = now - last; last = now;
    if (!drawing) {
      acc += dt;
      if (acc >= stepEvery) { acc = acc % stepEvery; step(); }
    }
    if (now < themeUntil) readColors();
    render(drawing ? 1 : acc / stepEvery);
    raf = requestAnimationFrame(tick);
  }

  function running() { return playing && visible && !document.hidden; }

  var themeUntil = 0;
  window.addEventListener('ldc:theme', function () {
    themeUntil = performance.now() + 1400;
    setTimeout(function () { readColors(); render(1); }, 1450);
  });
  function wake() { if (running() && !raf) { last = 0; raf = requestAnimationFrame(tick); } }

  // ── Drawing ─────────────────────────────────────────────────────────
  function cellAt(e) {
    var r = canvas.getBoundingClientRect();
    var c = Math.floor((e.clientX - r.left - ox) / CELL), rr = Math.floor((e.clientY - r.top - oy) / CELL);
    if (c < 0 || rr < 0 || c >= cols || rr >= rows) return -1;
    return rr * cols + c;
  }
  function paint(i, on) {
    if (i < 0) return;
    cur[i] = on ? 1 : 0; age[i] = 0; prev[i] = on ? 0 : 1;
  }
  function endDraw() { if (drawing) { drawing = null; acc = 0; } }

  // ── Edit mode ───────────────────────────────────────────────────────
  var cap = document.querySelector('.life-cap'), interactive = false;
  function setInteractive(on) {
    interactive = on;
    cap.setAttribute('aria-pressed', on ? 'true' : 'false');
    host.style.cursor = on ? 'crosshair' : '';
    if (!on) { endDraw(); hover = -1; render(1); }
  }

  var eggMQ = window.matchMedia('(pointer: fine) and (min-width: 901px)');
  function syncEgg() {
    cap.disabled = !eggMQ.matches;
    if (!eggMQ.matches && interactive) setInteractive(false);
  }

  if (cap) {
    syncEgg();
    eggMQ.addEventListener('change', syncEgg);
    window.addEventListener('resize', syncEgg);
    cap.addEventListener('click', function () { syncEgg(); if (eggMQ.matches) setInteractive(!interactive); });
    canvas.addEventListener('pointerdown', function (e) {
      if (interactive) syncEgg();
      if (!interactive || e.pointerType === 'touch') return;
      var i = cellAt(e); if (i < 0) return;
      drawing = { on: !cur[i] };
      canvas.setPointerCapture(e.pointerId);
      paint(i, drawing.on); render(1);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!interactive || e.pointerType === 'touch') return;
      var i = cellAt(e);
      if (drawing && i >= 0 && cur[i] !== (drawing.on ? 1 : 0)) paint(i, drawing.on);
      if (i !== hover) { hover = i; if (!running()) render(1); }
    });
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);
    canvas.addEventListener('pointerleave', function () { hover = -1; if (!running()) render(1); });
  }

  // ── Start ───────────────────────────────────────────────────────────
  function start() {
    readColors();
    if (!resize()) return;
    if (reduced()) playing = false;
    render(1); wake();
    scheduleSpecial(FLASH_FIRST);
  }

  var roW = 0, roH = 0;
  new ResizeObserver(function () {
    var r = host.getBoundingClientRect(), w = Math.floor(r.width), h = Math.floor(r.height);
    if (w === roW && h === roH) return;
    roW = w; roH = h;
    if (resize()) { render(1); wake(); }
  }).observe(host);

  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting; wake();
  }).observe(host);
  document.addEventListener('visibilitychange', wake);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { readColors(); render(1); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
