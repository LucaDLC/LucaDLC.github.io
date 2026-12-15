(function () {
  'use strict';

  // ── Helpers ─────────────────────────────────────────────────────────
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  // ── Theme ───────────────────────────────────────────────────────────
  var meta = document.querySelector('meta[name="theme-color"]');
  function paintMeta() { if (meta) meta.setAttribute('content', css('--paper')); }
  paintMeta();
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var t = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('ldc-theme', t); } catch (e) {}
    paintMeta();
    strip.paint();
    field.paint();
  });

  // ── Side field ──────────────────────────────────────────────────────
  var field = (function () {
    var wrap = document.querySelector('.wrap');
    var cv = document.createElement('canvas');
    cv.className = 'field';
    cv.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(cv, document.body.firstChild);
    var ctx = cv.getContext('2d'), STEP = 10, SIZE = 8, cells = [], dpr = 1, W = 0, H = 0, timer = 0, rz = 0;
    function build() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      var r = wrap.getBoundingClientRect(), cs = getComputedStyle(wrap);
      var inL = r.left + parseFloat(cs.paddingLeft), inR = r.right - parseFloat(cs.paddingRight);
      var L = Math.max(r.left + 16, Math.min(inL, 28)), R = Math.min(r.right - 16, Math.max(inR, W - 28));
      var band = Math.max(24, Math.min(160, L * 0.7));
      var cols = Math.ceil(W / STEP) + 1, rows = Math.ceil(H / STEP) + 1, ox = Math.round((W - (cols * STEP - (STEP - SIZE))) / 2);
      cells = [];
      for (var y = 0; y < rows; y++) for (var c = 0; c < cols; c++) {
        var x = ox + c * STEP, mid = x + SIZE / 2;
        var d = mid < L ? L - mid : mid > R ? mid - R : -1;
        if (d < 0) continue;
        var f = Math.max(0, Math.min(1, (d - 4) / band));
        if (!f || Math.random() > 0.12 + 0.6 * f) continue;
        cells.push({ x: x, y: y * STEP, a: (0.35 + Math.random() * 0.65) * f, lit: 0 });
      }
      paint();
    }
    function draw(cell, ink, acc) {
      ctx.clearRect(cell.x - 1, cell.y - 1, SIZE + 2, SIZE + 2);
      ctx.globalAlpha = cell.lit ? 0.85 : cell.a * 0.2;
      ctx.fillStyle = cell.lit ? acc : ink;
      ctx.fillRect(cell.x, cell.y, SIZE, SIZE);
    }
    function paint() {
      var ink = css('--ink'), acc = css('--accent');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      cells.forEach(function (cell) { draw(cell, ink, acc); });
      ctx.globalAlpha = 1;
    }
    function tick() {
      timer = 0;
      if (document.hidden || !cells.length) return;
      var ink = css('--ink'), acc = css('--accent');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cells.forEach(function (cell) { if (cell.lit && --cell.lit === 0) draw(cell, ink, acc); });
      if (Math.random() < 0.35) {
        for (var n = 1 + (Math.random() < 0.3 ? 1 : 0); n > 0; n--) {
          var cell = cells[(Math.random() * cells.length) | 0];
          if (cell.a < 0.35) continue;
          cell.lit = 1 + ((Math.random() * 3) | 0);
          draw(cell, ink, acc);
        }
      }
      ctx.globalAlpha = 1;
      timer = setTimeout(tick, 250);
    }
    function wake() { if (!timer && !reduce) timer = setTimeout(tick, 250); }
    window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(build, 150); });
    document.addEventListener('visibilitychange', wake);
    build(); wake();
    return { paint: paint };
  })();

  // ── Reveal on scroll ────────────────────────────────────────────────
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.classList.add('on');
      });
    });
    all('.rv').forEach(function (el) { el.classList.add('pre'); io.observe(el); });
  }

  // ── Low-power boot ──────────────────────────────────────────────────
  if (root.classList.contains('boot')) {
    var bootList = all('.status').concat(all('.id > *, .sheet > section, .pair > section, .foot > *'), all('.field'));
    bootList.forEach(function (el) { el.classList.add('off'); });
    root.classList.remove('boot');
    if (reduce) bootList.forEach(function (el) { el.classList.remove('off'); });
    else bootList.forEach(function (el, i) {
      var at = i === 0 ? 220 : 700 + (i - 1) * 85 + rnd(0, 60), flips = 2 + ((Math.random() * 2) | 0), gap = rnd(70, 110);
      for (var k = 0; k < flips; k++) {
        (function (k) { setTimeout(function () { el.classList.toggle('off', k % 2 === 1); }, at + k * gap); })(k);
      }
      setTimeout(function () { el.classList.remove('off'); }, at + flips * gap);
    });
  }

  // ── Life strip ──────────────────────────────────────────────────────
  var strip = (function () {
    var cv = document.getElementById('strip');
    if (!cv) return { paint: function () {}, cells: function () { return null; } };
    var ctx = cv.getContext('2d'), STEP = 9, SIZE = 7, ROWS = 8, cols = 0, cur = null, age = null, dpr = 1, timer = 0, visible = true;
    var hist = [], gen = 0;
    function seed() {
      cur = new Uint8Array(cols * ROWS); age = new Uint8Array(cols * ROWS);
      for (var i = 0; i < cur.length; i++) cur[i] = Math.random() < 0.22 ? 1 : 0;
      hist = []; gen = 0;
    }
    function at(r, c) { return ((r + ROWS) % ROWS) * cols + ((c + cols) % cols); }
    function soup() {
      var r0 = (Math.random() * ROWS) | 0, c0 = (Math.random() * cols) | 0, h = Math.min(6, ROWS), w = 6;
      for (var r = 0; r < h; r++) for (var c = 0; c < w; c++) { var i = at(r0 + r, c0 + c); cur[i] = Math.random() < 0.45 ? 1 : 0; age[i] = 0; }
    }
    function glider() {
      var g = [[0, 1, 0], [0, 0, 1], [1, 1, 1]], fx = Math.random() < 0.5, fy = Math.random() < 0.5;
      var r0 = (Math.random() * ROWS) | 0, c0 = (Math.random() * cols) | 0;
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
        var i = at(r0 + r, c0 + c);
        cur[i] = g[fy ? 2 - r : r][fx ? 2 - c : c]; age[i] = 0;
      }
    }
    function sig() { var h = 0; for (var i = 0; i < cur.length; i++) if (cur[i]) h = (h * 31 + i) | 0; return h; }
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = cv.clientWidth, c = Math.max(8, Math.floor((w + STEP - SIZE) / STEP));
      var r = Math.max(3, Math.floor((cv.clientHeight + STEP - SIZE) / STEP));
      cv.width = Math.round(w * dpr); cv.height = Math.round(cv.clientHeight * dpr);
      if (c !== cols || r !== ROWS) { cols = c; ROWS = r; seed(); }
      paint();
    }
    function step() {
      var nxt = new Uint8Array(cur.length), pop = 0;
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < cols; c++) {
        var n = 0;
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          if (dr || dc) n += cur[((r + dr + ROWS) % ROWS) * cols + ((c + dc + cols) % cols)];
        }
        var i = r * cols + c, on = cur[i] ? (n === 2 || n === 3) : n === 3;
        nxt[i] = on ? 1 : 0;
        age[i] = on ? (cur[i] ? Math.min(age[i] + 1, 9) : 0) : 0;
        pop += nxt[i];
      }
      cur = nxt;
      if (pop < cols * ROWS * 0.04) for (var k = 0; k < cur.length; k++) if (Math.random() < 0.12) cur[k] = 1;
      gen++;
      var h = sig();
      if (hist.indexOf(h) >= 0) soup();
      hist.push(h);
      if (hist.length > 6) hist.shift();
      if (gen % 28 === 0) glider();
    }
    function paint() {
      var ink = css('--ink'), acc = css('--accent'), dim = css('--cell');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (var i = 0; i < cur.length; i++) {
        var x = (i % cols) * STEP, y = ((i / cols) | 0) * STEP;
        if (!cur[i]) { ctx.globalAlpha = 1; ctx.fillStyle = dim; }
        else if (age[i] === 0) { ctx.globalAlpha = 0.9; ctx.fillStyle = acc; }
        else { ctx.globalAlpha = 0.55; ctx.fillStyle = ink; }
        ctx.fillRect(x, y, SIZE, SIZE);
      }
      ctx.globalAlpha = 1;
    }
    function tick() {
      timer = 0;
      if (!visible || document.hidden) return;
      step(); paint();
      timer = setTimeout(tick, 250);
    }
    function wake() { if (!timer && !reduce) timer = setTimeout(tick, 250); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) wake(); }).observe(cv);
    }
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('resize', size);
    cols = 0; size(); wake();
    return {
      paint: paint,
      cells: function () { return { cur: cur, cols: cols, rows: ROWS, rect: cv.getBoundingClientRect(), step: STEP, size: SIZE }; },
      stop: function () { clearTimeout(timer); timer = 0; visible = false; }
    };
  })();

  var busy = false;

  // ── Power up ────────────────────────────────────────────────────────
  function powerUp(e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    try { sessionStorage.setItem('ldc-boot', '1'); } catch (err) {}
    if (reduce) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    var href = this.getAttribute('href') || '/';

    var segs = all('.batt i');
    segs.forEach(function (s, i) { setTimeout(function () { s.classList.add('full'); }, 90 + i * 140); });
    this.classList.add('charging');
    var label = document.getElementById('psLabel');
    if (label) label.textContent = root.getAttribute('lang') === 'en' ? 'Charging…' : 'In carica…';

    all('.id > *, .sheet > section, .pair > section, .foot > *').forEach(function (el) {
      var at = rnd(350, 1050), flips = 2 + ((Math.random() * 3) | 0);
      for (var k = 0; k < flips; k++) {
        (function (k) { setTimeout(function () { el.classList.toggle('off', k % 2 === 0); }, at - (flips - k) * rnd(50, 80)); })(k);
      }
      setTimeout(function () { el.classList.add('off'); }, at);
    });

    surge(function () { window.location.href = href; });
  }
  all('#powerUp, .to-full').forEach(function (a) { a.addEventListener('click', powerUp); });

  // ── One open row per list ───────────────────────────────────────────
  all('details[name]').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (!d.open) return;
      all('details[name="' + d.getAttribute('name') + '"]').forEach(function (o) { if (o !== d && o.open) o.open = false; });
    });
  });

  // ── Surge ───────────────────────────────────────────────────────────
  function surge(done) {
    var info = strip.cells();
    strip.stop();
    var cv = document.createElement('canvas'), veil = document.createElement('div');
    cv.className = 'surge'; veil.className = 'veil';
    document.body.appendChild(cv); document.body.appendChild(veil);
    var W = window.innerWidth, H = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var ctx = cv.getContext('2d'), STEP = 9, SIZE = 7;
    var cols = Math.ceil(W / STEP) + 1, rows = Math.ceil(H / STEP) + 1;
    var cur = new Uint8Array(cols * rows), age = new Uint8Array(cols * rows);
    var sr = info ? info.rect : { left: 0, top: H / 2 - 36, right: W, bottom: H / 2 + 36 };
    var r0 = Math.max(0, Math.floor(sr.top / STEP)), c0 = Math.max(0, Math.floor(sr.left / STEP));
    if (info) {
      for (var r = 0; r < info.rows; r++) for (var c = 0; c < info.cols; c++) {
        var rr = r0 + r, cc = c0 + c;
        if (rr < rows && cc < cols) cur[rr * cols + cc] = info.cur[r * info.cols + c];
      }
    }
    var ink = css('--ink'), acc = css('--surge');
    var cy = (sr.top + sr.bottom) / 2, t0 = performance.now(), DUR = 1350, last = 0;
    function step(reach, density) {
      var nxt = new Uint8Array(cur.length);
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var n = 0;
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          var y = r + dr, x = c + dc;
          if (y >= 0 && y < rows && x >= 0 && x < cols) n += cur[y * cols + x];
        }
        var i = r * cols + c, on = cur[i] ? (n === 2 || n === 3) : n === 3;
        if (!on && Math.abs(r * STEP - cy) < reach && Math.random() < density) on = true;
        nxt[i] = on ? 1 : 0;
        age[i] = on ? (cur[i] ? Math.min(age[i] + 1, 9) : 0) : 0;
      }
      cur = nxt;
    }
    function frame(now) {
      var u = Math.min(1, (now - t0) / DUR), e = u * u;
      if (now - last > 33) {
        last = now;
        step(36 + e * H, 0.03 + 0.25 * e);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < cur.length; i++) {
        if (!cur[i]) continue;
        ctx.globalAlpha = age[i] === 0 ? 0.95 : 0.5 + 0.3 * e;
        ctx.fillStyle = age[i] === 0 ? acc : ink;
        ctx.fillRect((i % cols) * STEP, (i / cols | 0) * STEP, SIZE, SIZE);
      }
      ctx.globalAlpha = 1;
      if (u > 0.82) veil.style.opacity = String(Math.min(1, (u - 0.82) / 0.18));
      if (u < 1) requestAnimationFrame(frame);
      else setTimeout(done, 60);
    }
    requestAnimationFrame(frame);
  }

  // ── Page restore ────────────────────────────────────────────────────
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    busy = false;
    all('.off').forEach(function (el) { el.classList.remove('off'); });
    all('.batt i.full').forEach(function (el) { el.classList.remove('full'); });
    all('.psbtn.charging').forEach(function (el) { el.classList.remove('charging'); });
    var lb = document.getElementById('psLabel');
    if (lb) lb.textContent = root.getAttribute('lang') === 'en' ? 'Power saving' : 'Risparmio energetico';
    all('.surge, .veil').forEach(function (el) { el.remove(); });
  });
})();
