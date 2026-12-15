(function () {
  'use strict';

  // ── Setup ───────────────────────────────────────────────────────────
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var en = root.getAttribute('lang') === 'en';
  var PHRASE = en ? 'GET IN TOUCH' : 'RIMANIAMO IN CONTATTO';
  var orb = document.getElementById('orb'), wipe = document.getElementById('wipe');
  document.getElementById('title').textContent = en ? 'Get in touch' : 'Rimaniamo in contatto';

  // ── Version switch ──────────────────────────────────────────────────
  var mode = document.getElementById('mode'), knob = mode.querySelector('.knob');
  var opts = Array.prototype.slice.call(mode.querySelectorAll('[data-v]'));
  var choice = 'min', lastType = 'mouse', drag = null;
  mode.setAttribute('aria-label', en ? 'Site version' : 'Versione del sito');
  opts[1].textContent = en ? 'Full' : 'Completa';
  function pick(v) {
    choice = v;
    mode.setAttribute('data-v', v);
    opts.forEach(function (o) { o.setAttribute('aria-checked', o.getAttribute('data-v') === v ? 'true' : 'false'); });
    orb.setAttribute('aria-label', v === 'min'
      ? (en ? 'Hold to power on the site in power-saving mode' : 'Tieni premuto per accendere il sito a risparmio energetico')
      : (en ? 'Hold to power on the full site' : 'Tieni premuto per accendere il sito completo'));
  }
  pick('min');
  mode.addEventListener('pointerdown', function (e) {
    lastType = e.pointerType || 'mouse';
    if (lastType === 'mouse' || mode.classList.contains('gone')) return;
    e.preventDefault();
    mode.setPointerCapture(e.pointerId);
    drag = { x0: e.clientX, base: choice === 'min' ? 0 : knob.offsetWidth, moved: 0 };
    mode.classList.add('drag');
  });
  mode.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x0, x = Math.max(0, Math.min(knob.offsetWidth, drag.base + dx));
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    knob.style.transform = 'translateX(' + x + 'px)';
    var near = x > knob.offsetWidth / 2 ? 'full' : 'min';
    opts.forEach(function (o) { o.setAttribute('aria-checked', o.getAttribute('data-v') === near ? 'true' : 'false'); });
  });
  function endDrag(e) {
    if (!drag) return;
    var d = drag; drag = null;
    mode.classList.remove('drag');
    if (d.moved < 6) {
      knob.style.transform = 'translateX(' + (d.base ? d.base - 10 : 10) + 'px)';
      setTimeout(function () { knob.style.transform = ''; }, 170);
      return;
    }
    var x = Math.max(0, Math.min(knob.offsetWidth, d.base + (e.clientX - d.x0)));
    knob.style.transform = '';
    pick(e.type === 'pointerup' ? (x > knob.offsetWidth / 2 ? 'full' : 'min') : choice);
  }
  mode.addEventListener('pointerup', endDrag);
  mode.addEventListener('pointercancel', endDrag);
  mode.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  opts.forEach(function (o) {
    o.addEventListener('click', function (e) {
      if (e.detail !== 0 && lastType !== 'mouse') return;
      pick(o.getAttribute('data-v'));
    });
  });
  mode.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      pick(e.key === 'ArrowLeft' ? 'min' : 'full');
      opts[choice === 'min' ? 0 : 1].focus();
    }
  });

  // ── Colours ─────────────────────────────────────────────────────────
  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function rgb(str) {
    str = (str || '').trim();
    if (str.charAt(0) === '#') {
      var h = str.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    var m = str.match(/(\d+(?:\.\d+)?)/g) || [0, 0, 0];
    return [+m[0], +m[1], +m[2]];
  }
  function mix(a, b, t) {
    return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  var INK = rgb(css('--ink')), ACC = rgb(css('--accent')), HOT = rgb(css('--hot'));
  var FONT = css('--font-dot') || 'monospace';

  // ── Background grid ─────────────────────────────────────────────────
  var bg = document.getElementById('bg'), bx = bg.getContext('2d');
  var fx = document.getElementById('fx'), c = fx.getContext('2d');
  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, S = 0, R = 0, ringR = 0, textR = 0, fs = 12, k = 1;

  var CELL = 8, GAP = 2, STEP = CELL + GAP, cols = 0, rows = 0, gx = 0, gy = 0, cells = [];
  function cellPos(i) { return { x: gx + (i % cols) * STEP, y: gy + Math.floor(i / cols) * STEP }; }
  function roll(i) {
    var p = cellPos(i);
    var d = Math.hypot(p.x + CELL / 2 - cx, p.y + CELL / 2 - cy);
    var q = Math.max(0, Math.min(1, (d - textR * 1.05) / (textR * 1.05)));
    q = q * q * (3 - 2 * q);
    if (!q || Math.random() > 0.45 * q) return { k: 0, a: 0 };
    return Math.random() < 0.16 ? { k: 2, a: (0.5 + Math.random() * 0.4) * q } : { k: 1, a: (0.05 + Math.random() * 0.17) * q };
  }
  function paintCell(i) {
    var p = cellPos(i), v = cells[i];
    bx.clearRect(p.x - 1, p.y - 1, CELL + 2, CELL + 2);
    if (!v.k) return;
    bx.fillStyle = rgba(v.k === 2 ? HOT : INK, v.a);
    bx.fillRect(p.x, p.y, CELL, CELL);
  }
  function buildBg() {
    cols = Math.ceil(W / STEP) + 1; rows = Math.ceil(H / STEP) + 1;
    gx = Math.round((W - (cols * STEP - GAP)) / 2); gy = Math.round((H - (rows * STEP - GAP)) / 2);
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bx.clearRect(0, 0, W, H);
    cells = [];
    dist = new Float32Array(cols * rows);
    order = [];
    for (var i = 0; i < cols * rows; i++) {
      cells.push(roll(i));
      var q = cellPos(i);
      dist[i] = Math.hypot(q.x + CELL / 2 - cx, q.y + CELL / 2 - cy);
      if (cells[i].k) order.push([i, dist[i]]);
      if (!booting) paintCell(i);
    }
    order.sort(function (a, b) { return a[1] - b[1]; });
    revealIdx = 0; flashes = []; waves = [];
  }

  var N = 24, EDGES = 28, GROW = 450, FADE = 550, MIN_ARC = 0.35, MAX_ARC = 1.7;

  // ── Sphere graph ────────────────────────────────────────────────────
  var nodes = [], edges = [], nextSpawn = 0, ang = 0, tilt = 0.42;
  (function () {
    var off = 2 / N, inc = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) {
      var y = i * off - 1 + off / 2, rr = Math.sqrt(Math.max(0, 1 - y * y)), phi = i * inc;
      var acc = Math.random() < 0.45, l0 = acc && Math.random() < 0.5 ? 1 : 0;
      nodes.push({ x: Math.cos(phi) * rr, y: y, z: Math.sin(phi) * rr, acc: acc, lit: l0, target: l0, nextFlip: 0 });
    }
  })();
  function linked(a, b) {
    return edges.some(function (e) { return (e.a === a && e.b === b) || (e.a === b && e.b === a); });
  }
  function spawnEdge(t, mature) {
    for (var tries = 0; tries < 12; tries++) {
      var a = (Math.random() * N) | 0, b = (Math.random() * N) | 0;
      if (a === b || linked(a, b)) continue;
      var A = nodes[a], B = nodes[b];
      var th = Math.acos(Math.max(-1, Math.min(1, A.x * B.x + A.y * B.y + A.z * B.z)));
      if (th < MIN_ARC || th > MAX_ARC) continue;
      var lf = 2500 + Math.random() * 4500;
      edges.push({ a: a, b: b, th: th, life: lf, t0: mature ? t - GROW - Math.random() * lf * 0.9 : t });
      return;
    }
  }
  function slerp(A, B, th, u) {
    var sn = Math.sin(th), wa = Math.sin((1 - u) * th) / sn, wb = Math.sin(u * th) / sn;
    return [A.x * wa + B.x * wb, A.y * wa + B.y * wb, A.z * wa + B.z * wb];
  }
  function ease(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3); }
  var t0 = performance.now();
  for (var e0 = 0; e0 < EDGES; e0++) spawnEdge(t0, true);

  var booting = false, bootT = 0, BOOT_END = 2300, order = [], revealIdx = 0, flashes = [];
  var dist = null, waves = [], nextWave = 0, ptr = null;
  var sCur = null, sAge = null, sLast = 0;

  // ── Boot ────────────────────────────────────────────────────────────
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function back(x) { var s1 = 1.9; x -= 1; return 1 + (s1 + 1) * x * x * x + s1 * x * x; }
  function waveR(e) { return e < 480 ? 0 : ease((e - 480) / 1100) * (Math.hypot(W, H) / 2 + 30); }
  function startBoot() {
    root.classList.remove('boot');
    if (reduce) return;
    booting = true; bootT = performance.now(); state = 'boot';
    edges.forEach(function (ed) { ed.t0 = bootT + 1150 + Math.random() * 800; });
    nextSpawn = bootT + 1900;
  }
  function flashCell(i, t, w) {
    var q = cellPos(i), v = cells[i];
    w = w == null ? 1 : w;
    bx.clearRect(q.x - 1, q.y - 1, CELL + 2, CELL + 2);
    bx.fillStyle = rgba(v.k === 2 ? ACC : HOT, Math.min(1, (v.a * 2.5 + 0.35) * w));
    bx.fillRect(q.x, q.y, CELL, CELL);
    flashes.push({ i: i, t: t, d: w > 1 ? 260 : 170 });
  }
  function bootStep(t) {
    var e = t - bootT, wr = waveR(e);
    while (revealIdx < order.length && order[revealIdx][1] <= wr) flashCell(order[revealIdx++][0], t);
    if (e < BOOT_END) return;
    while (revealIdx < order.length) paintCell(order[revealIdx++][0]);
    flashes.forEach(function (f) { paintCell(f.i); });
    flashes = []; booting = false;
    if (state === 'boot') state = 'idle';
  }

  // ── Size ────────────────────────────────────────────────────────────
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    [bg, fx].forEach(function (cv) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); });
    cx = W / 2; cy = H / 2;
    S = Math.min(620, Math.min(W, H) * 0.8);
    R = S * 0.32; ringR = S * 0.4; textR = S * 0.455;
    fs = Math.max(11, Math.min(20, S * 0.034));
    k = Math.max(1, Math.sqrt(S / 70));
    var hit = (textR + fs) * 2;
    orb.style.width = orb.style.height = hit + 'px';
    orb.style.left = (cx - hit / 2) + 'px'; orb.style.top = (cy - hit / 2) + 'px';
    buildBg();
  }

  var HOLD = 1600, REWIND = 700, BURST = 1350;
  var state = 'idle', p = 0, burstT = 0, parts = [], spawnAcc = 0, twinkleAt = 0, last = 0;

  function grabPixel() {
    for (var tries = 0; tries < 30; tries++) {
      var a = Math.random() * Math.PI * 2, d = textR * (1.4 + Math.random() * 1.3);
      var x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      var col = Math.floor((x - gx) / STEP), row = Math.floor((y - gy) / STEP);
      if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
      var i = row * cols + col;
      if (!cells[i].k) continue;
      var pos = cellPos(i), from = cells[i].k === 2 ? HOT : INK, a0 = Math.max(0.35, cells[i].a);
      cells[i] = { k: 0, a: 0 }; paintCell(i);
      return { x: pos.x + CELL / 2, y: pos.y + CELL / 2, v: 0, s: CELL, from: from, a: a0, age: 0 };
    }
    var aa = Math.random() * Math.PI * 2, dd = textR * (1.1 + Math.random() * 0.6);
    return { x: cx + Math.cos(aa) * dd, y: cy + Math.sin(aa) * dd, v: 0, s: CELL * 0.6, from: INK, a: 0.4, age: 0 };
  }

  // ── Hold and burst ──────────────────────────────────────────────────
  function step(t, dt) {
    if (booting) bootStep(t);
    if (state === 'holding') {
      p = Math.min(1, p + dt / HOLD);
      if (p >= 1) burst(t);
    } else if (state === 'rewinding') {
      p = Math.max(0, p - dt / REWIND);
      if (p <= 0) state = 'idle';
    }
    var spin = reduce ? 0 : 0.0006 * (1 + 4 * p * p);
    ang += dt * spin;
    nodes.forEach(function (nd) {
      if (!nd.acc) return;
      if (t >= nd.nextFlip) { nd.target = nd.nextFlip === 0 ? nd.target : 1 - nd.target; nd.nextFlip = t + 700 + Math.random() * 1600; }
      nd.lit += (nd.target - nd.lit) * Math.min(1, dt / 300);
    });
    edges = edges.filter(function (ed) { return t - ed.t0 < GROW + ed.life + FADE; });
    var quiet = state === 'burst' || state === 'wipe';
    if (!quiet && edges.length < EDGES && t >= nextSpawn) { spawnEdge(t, false); nextSpawn = t + 60 + Math.random() * 200; }

    if (state === 'holding' && !reduce) {
      spawnAcc += dt * (0.015 + 0.14 * p);
      while (spawnAcc >= 1) { spawnAcc -= 1; parts.push(grabPixel()); }
    }
    parts = parts.filter(function (q) {
      var dx = cx - q.x, dy = cy - q.y, d = Math.hypot(dx, dy);
      q.age += dt;
      q.v += dt * 0.0009 * (1 + 2 * p);
      var mv = Math.min(d, q.v * dt);
      q.x += dx / d * mv; q.y += dy / d * mv;
      return d > R * 0.1;
    });

    if (state === 'burst' || state === 'wipe') { surgeStep(t); return; }
    flashes = flashes.filter(function (f) { if (t - f.t > f.d) { paintCell(f.i); return false; } return true; });
    if (reduce || booting || !cells.length) return;
    if (t >= twinkleAt) {
      twinkleAt = t + 60;
      for (var n = 0; n < 30; n++) { var i = (Math.random() * cells.length) | 0; cells[i] = roll(i); paintCell(i); }
    }
    if (!nextWave) nextWave = t + 900;
    if (t >= nextWave) {
      var w0 = 0;
      while (w0 < order.length && order[w0][1] < textR) w0++;
      waves.push({ r: textR, idx: w0 });
      nextWave = t + 1700 + Math.random() * 1700;
    }
    waves = waves.filter(function (wv) {
      wv.r += dt * 0.42;
      while (wv.idx < order.length && order[wv.idx][1] <= wv.r) {
        if (Math.random() < 0.75) flashCell(order[wv.idx][0], t, 0.75);
        wv.idx++;
      }
      return wv.idx < order.length;
    });
    if (ptr && t - ptr.t < 700) {
      for (var m = 0; m < 4; m++) {
        var pa = Math.random() * Math.PI * 2, pr = Math.sqrt(Math.random()) * 72;
        var col = Math.floor((ptr.x + Math.cos(pa) * pr - gx) / STEP), row = Math.floor((ptr.y + Math.sin(pa) * pr - gy) / STEP);
        if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
        var pi = row * cols + col;
        if (dist[pi] > textR * 1.08) flashCell(pi, t, 1.4);
      }
    }
  }

  function surgeStep(t) {
    if (!sCur || t - sLast < 33) return;
    sLast = t;
    var u = Math.min(1, (t - burstT) / BURST), e = u * u;
    var reach = textR * 0.9 + e * (Math.hypot(W, H) / 2), density = 0.03 + 0.25 * e;
    var nxt = new Uint8Array(sCur.length);
    for (var r = 0; r < rows; r++) for (var cc = 0; cc < cols; cc++) {
      var nb = 0;
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var yy = r + dr, xx = cc + dc;
        if (yy >= 0 && yy < rows && xx >= 0 && xx < cols) nb += sCur[yy * cols + xx];
      }
      var i = r * cols + cc, on = sCur[i] ? (nb === 2 || nb === 3) : nb === 3;
      if (!on && dist[i] < reach && Math.random() < density) on = true;
      nxt[i] = on ? 1 : 0;
      sAge[i] = on ? (sCur[i] ? Math.min(sAge[i] + 1, 9) : 0) : 0;
    }
    sCur = nxt;
    bx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bx.clearRect(0, 0, W, H);
    for (var k2 = 0; k2 < sCur.length; k2++) {
      if (!sCur[k2]) continue;
      var q = cellPos(k2);
      bx.fillStyle = sAge[k2] === 0 ? rgba(ACC, 0.95) : rgba(INK, 0.5 + 0.3 * e);
      bx.fillRect(q.x, q.y, CELL, CELL);
    }
  }

  function burst(t) {
    state = 'burst'; burstT = t; p = 1;
    try { sessionStorage.setItem(choice === 'min' ? 'ldc-min-boot' : 'ldc-boot', '1'); } catch (e) {}
    mode.classList.add('gone');
    if (reduce) return leave();
    sCur = new Uint8Array(cols * rows); sAge = new Uint8Array(cols * rows); sLast = 0;
    for (var i = 0; i < cells.length; i++) sCur[i] = cells[i].k ? 1 : 0;
    parts = []; flashes = []; waves = [];
  }
  function leave() {
    if (state === 'wipe') return;
    state = 'wipe';
    wipe.style.opacity = '1';
    setTimeout(function () { window.location.href = choice === 'min' ? '/minimal/' : '/'; }, reduce ? 0 : 60);
  }

  // ── Render ──────────────────────────────────────────────────────────
  function project(x0, y0, z0) {
    var ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt);
    var x = x0 * ca + z0 * sa, z = -x0 * sa + z0 * ca;
    return { sx: cx + x * R, sy: cy + (y0 * ct - z * st) * R, depth: y0 * st + z * ct };
  }

  function draw(t) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    var u = state === 'burst' || state === 'wipe' ? Math.min(1, (t - burstT) / BURST) : 0;
    var charge = state === 'burst' || state === 'wipe' ? Math.max(0, 1 - u * 4) : p;

    if (charge > 0 && !reduce) {
      var pulse = 0.5 + 0.5 * Math.sin(t * (0.006 + 0.03 * charge));
      var gr = R * (0.25 + 0.95 * charge) * (0.9 + 0.1 * pulse);
      var g = c.createRadialGradient(cx, cy, 0, cx, cy, gr);
      g.addColorStop(0, rgba(ACC, Math.min(1, 0.25 + 0.6 * charge)));
      g.addColorStop(0.45, rgba(ACC, 0.18 * charge + 0.12 * charge * pulse));
      g.addColorStop(1, rgba(ACC, 0));
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, gr, 0, Math.PI * 2); c.fill();
    }

    var be = booting ? t - bootT : Infinity;
    if (be < 900) {
      if (be < 480) {
        var on = be < 130 || (be >= 240 && be < 360) || be >= 420;
        if (on) { c.fillStyle = rgba(ACC, 1); c.fillRect(cx - CELL / 2, cy - CELL / 2, CELL, CELL); }
      } else {
        var su = cl((be - 480) / 420), sr = R * (0.15 + 0.9 * ease(su));
        var sg = c.createRadialGradient(cx, cy, 0, cx, cy, sr);
        sg.addColorStop(0, rgba(HOT, 0.9 * (1 - su)));
        sg.addColorStop(0.35, rgba(ACC, 0.55 * (1 - su)));
        sg.addColorStop(1, rgba(ACC, 0));
        c.fillStyle = sg; c.beginPath(); c.arc(cx, cy, sr, 0, Math.PI * 2); c.fill();
      }
    }
    if (be >= 480 && be < 1700) {
      var wp = cl((be - 480) / 1100);
      c.save();
      c.strokeStyle = rgba(ACC, 0.75 * (1 - wp)); c.lineWidth = 2 * k;
      c.beginPath(); c.arc(cx, cy, waveR(be), 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    var edgeCol = rgba(mix(INK, ACC, charge * 0.8), 1);
    c.strokeStyle = edgeCol; c.lineWidth = 0.8 * k; c.lineCap = 'butt';
    edges.forEach(function (ed) {
      var age = t - ed.t0, u1 = ease(age / GROW), u0 = ease((age - GROW - ed.life) / FADE);
      if (u1 <= u0) return;
      var A = nodes[ed.a], B = nodes[ed.b], steps = Math.max(4, Math.ceil(ed.th / 0.1 * (u1 - u0))), prev = null;
      for (var j = 0; j <= steps; j++) {
        var v = slerp(A, B, ed.th, u0 + (u1 - u0) * j / steps), q = project(v[0], v[1], v[2]);
        if (prev) {
          c.globalAlpha = 0.22 + 0.48 * ((prev.depth + q.depth) / 2 + 1) / 2;
          c.beginPath(); c.moveTo(prev.sx, prev.sy); c.lineTo(q.sx, q.sy); c.stroke();
        }
        prev = q;
      }
    });
    nodes.map(function (n, i) { var q = project(n.x, n.y, n.z); q.n = n; q.i = i; return q; })
      .sort(function (a, b) { return a.depth - b.depth; })
      .forEach(function (q) {
        var sc = 1, fresh = 0;
        if (be !== Infinity) {
          var nu = cl((be - 560 - q.i * 24) / 300);
          if (nu <= 0) return;
          sc = back(nu); fresh = 1 - nu;
        }
        var f = (q.depth + 1) / 2, lit = Math.max(q.n.acc ? q.n.lit : 0, charge, fresh);
        c.fillStyle = rgba(mix(INK, ACC, lit), 1);
        c.globalAlpha = (0.55 + 0.45 * f) * Math.min(1, sc * 1.4);
        c.beginPath(); c.arc(q.sx, q.sy, Math.max(0, (1 + 2 * f + lit * 0.8 + charge * 0.8) * k * sc), 0, 7); c.fill();
      });
    c.globalAlpha = 1;

    parts.forEach(function (q) {
      var d = Math.hypot(cx - q.x, cy - q.y), s = q.s * Math.max(0.25, Math.min(1, d / (textR * 1.3)));
      var col = mix(q.from, ACC, Math.min(1, q.age / 220));
      c.fillStyle = rgba(col, Math.min(1, q.a + q.age / 300));
      c.fillRect(q.x - s / 2, q.y - s / 2, s, s);
    });

    c.save();
    c.lineWidth = 1.5; c.setLineDash([4, 4]); c.lineDashOffset = reduce ? 0 : -t * 0.02;
    c.strokeStyle = rgba(INK, 0.6);
    var rp = be === Infinity ? 1 : ease(cl((be - 520) / 700));
    if (rp > 0) { c.beginPath(); c.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + rp * Math.PI * 2); c.stroke(); }
    if (charge > 0) {
      c.setLineDash([]); c.lineWidth = 2.5; c.strokeStyle = rgba(ACC, 1);
      c.beginPath(); c.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + (state === 'burst' || state === 'wipe' ? 1 : p) * Math.PI * 2); c.globalAlpha = state === 'burst' || state === 'wipe' ? charge : 1; c.stroke();
    }
    c.restore();

    drawText(t, charge, be);
    if (u > 0) {
      fx.style.opacity = String(Math.max(0, 1 - u * 2.6));
      if (u > 0.82) wipe.style.opacity = String(Math.min(1, (u - 0.82) / 0.18));
      if (u >= 1 && state === 'burst') leave();
    }
  }

  function drawText(t, charge, be) {
    var unit = PHRASE + '  ·  ';
    c.save();
    c.font = '800 ' + fs + 'px ' + FONT;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    var widths = unit.split('').map(function (ch) { return c.measureText(ch).width; });
    var uw = widths.reduce(function (a, b) { return a + b; }, 0);
    var C = 2 * Math.PI * textR, n = Math.max(1, Math.round(C / uw)), scale = C / (n * uw);
    var a = reduce ? -Math.PI / 2 : -Math.PI / 2 - t * 0.00009;
    var base = rgba(mix(INK, ACC, charge), 0.9), total = n * unit.length, idx = 0;
    var vis = be === Infinity ? total : Math.floor(cl((be - 1050) / 1050) * total);
    for (var r = 0; r < n; r++) {
      for (var i = 0; i < unit.length; i++) {
        var adv = widths[i] * scale / textR;
        a += adv / 2;
        if (idx < vis) {
          c.fillStyle = vis < total && idx >= vis - 2 ? rgba(ACC, 1) : base;
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
          c.translate(cx + Math.cos(a) * textR, cy + Math.sin(a) * textR);
          c.rotate(a + Math.PI / 2);
          c.fillText(unit[i], 0, 0);
        }
        a += adv / 2; idx++;
      }
    }
    c.restore();
  }


  // ── Loop ────────────────────────────────────────────────────────────
  function frame(t) {
    var dt = last ? Math.min(50, t - last) : 0;
    last = t;
    step(t, dt);
    draw(t);
    requestAnimationFrame(frame);
  }

  // ── Input ───────────────────────────────────────────────────────────
  function press() {
    if (state !== 'idle' && state !== 'rewinding') return false;
    state = 'holding';
    return true;
  }
  function release() { if (state === 'holding') state = 'rewinding'; }

  orb.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || !press()) return;
    e.preventDefault();
    orb.setPointerCapture(e.pointerId);
  });
  orb.addEventListener('pointerup', release);
  orb.addEventListener('pointercancel', release);
  orb.addEventListener('lostpointercapture', release);
  orb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  orb.addEventListener('keydown', function (e) {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); }
  });
  orb.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') release(); });

  window.addEventListener('pointermove', function (e) { ptr = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
  document.addEventListener('pointerleave', function () { ptr = null; });

  // ── Page restore ────────────────────────────────────────────────────
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    wipe.style.opacity = '0'; fx.style.opacity = ''; mode.classList.remove('gone');
    state = 'idle'; p = 0; parts = []; sCur = null;
    buildBg();
  });
  window.addEventListener('resize', resize);
  if (document.fonts && document.fonts.load) document.fonts.load('800 16px Doto').catch(function () {});

  if (root.classList.contains('boot')) startBoot();
  resize();
  requestAnimationFrame(frame);
})();
