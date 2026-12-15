(function () {
  'use strict';

  // ── Reveal on scroll ────────────────────────────────────────────────
  function init() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.rv'));
    if (!items.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    items.forEach(function (el) { el.classList.add('pre'); });

    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
      batch.forEach(function (el, i) {
        io.unobserve(el);
        setTimeout(function () { el.classList.add('show'); }, i * 75);
      });
    }, { rootMargin: '0px' });
    items.forEach(function (el) { io.observe(el); });

    window.addEventListener('beforeprint', function () { items.forEach(function (el) { el.classList.add('show'); }); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // ── Current section ─────────────────────────────────────────────────
  var secs = Array.prototype.slice.call(document.querySelectorAll('.sec'));
  var divider = document.querySelector('.photo'), wide = window.matchMedia('(min-width: 901px)');
  var ticking = false;
  function markSection() {
    ticking = false;
    var y = wide.matches && divider ? divider.getBoundingClientRect().bottom : window.innerHeight / 2;
    secs.forEach(function (s) {
      var r = s.getBoundingClientRect();
      s.classList.toggle('on', r.top <= y && r.bottom > y);
    });
  }
  function queueMark() { if (!ticking) { ticking = true; requestAnimationFrame(markSection); } }
  if (secs.length) {
    window.addEventListener('scroll', queueMark, { passive: true });
    window.addEventListener('resize', queueMark);
    markSection();
  }

  // ── Nav fit ─────────────────────────────────────────────────────────
  var navBar = document.querySelector('.topbar');
  function fitNav() {
    if (!navBar || !navBar.querySelector('.subnav')) return;
    navBar.classList.remove('stack', 'two');
    navBar.classList.add('measure');
    var cs = getComputedStyle(navBar), edge = navBar.getBoundingClientRect().right - parseFloat(cs.paddingRight), over = false;
    Array.prototype.forEach.call(navBar.children, function (el) {
      var s = getComputedStyle(el);
      if (s.display !== 'none' && s.position !== 'absolute' && el.getBoundingClientRect().right > edge - 1) over = true;
    });
    navBar.classList.remove('measure');
    navBar.classList.toggle('stack', over);
    if (over && window.matchMedia('(max-width: 900px)').matches) {
      var tops = Array.prototype.map.call(navBar.querySelectorAll('.subnav a'), function (a) { return Math.round(a.getBoundingClientRect().top); });
      if (Math.max.apply(null, tops) > Math.min.apply(null, tops)) navBar.classList.add('two');
    }
  }
  fitNav();
  window.addEventListener('resize', fitNav);
  window.addEventListener('load', fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  window.addEventListener('ldc:lang', fitNav);

  // ── Theme ───────────────────────────────────────────────────────────
  var root = document.documentElement, themeMeta = document.querySelector('meta[name="theme-color"]');
  function setTheme(t, animate) {
    if (animate) {
      root.classList.add('theme-anim');
      setTimeout(function () { root.classList.remove('theme-anim'); }, 1300);
    }
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('ldc-theme', t); } catch (e) {}
    if (themeMeta) themeMeta.setAttribute('content', t === 'light' ? '#f2efe9' : '#131211');
    window.dispatchEvent(new Event('ldc:theme'));
  }
  if (themeMeta && root.getAttribute('data-theme') === 'light') themeMeta.setAttribute('content', '#f2efe9');
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () { window.dispatchEvent(new Event('ldc:themetoggle')); });
  window.addEventListener('ldc:themetoggle', function () {
    setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
  });

  // ── Mobile dock ─────────────────────────────────────────────────────
  var dock = document.getElementById('dock'), globe = document.getElementById('monoGraph');
  function setDock(open) {
    if (!dock) return;
    dock.classList.toggle('open', open);
    Array.prototype.forEach.call(dock.querySelectorAll('a'), function (a) { a.tabIndex = open ? 0 : -1; });
  }
  window.addEventListener('ldc:globetap', function () { if (dock) setDock(!dock.classList.contains('open')); });
  document.addEventListener('pointerdown', function (e) {
    if (dock && dock.classList.contains('open') && !dock.contains(e.target) && !(globe && globe.contains(e.target))) setDock(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setDock(false); });

  // ── Helpers ─────────────────────────────────────────────────────────
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function css(n) { return getComputedStyle(root).getPropertyValue(n).trim(); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ── LED charge ──────────────────────────────────────────────────────
  var led = document.createElement('canvas'), lctx = led.getContext('2d'), leds = [], ledRaf = 0;
  led.className = 'led-fx';
  led.setAttribute('aria-hidden', 'true');
  document.body.appendChild(led);
  function sizeLed() {
    var d = Math.min(2, window.devicePixelRatio || 1);
    led.width = Math.round(window.innerWidth * d); led.height = Math.round(window.innerHeight * d);
    lctx.setTransform(d, 0, 0, d, 0, 0);
  }
  sizeLed();
  window.addEventListener('resize', sizeLed);
  function inView(r) { return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth && r.width > 0; }
  function burst(el, n) {
    var r = el.getBoundingClientRect();
    if (!inView(r)) return;
    var now = performance.now(), ink = css('--ink'), acc = css('--accent');
    for (var k = 0; k < n; k++) {
      var side = Math.random(), x, y, pad = rnd(-10, 10);
      if (side < 0.5) { x = rnd(r.left - 8, r.right + 8); y = Math.random() < 0.5 ? r.top + pad : r.bottom + pad; }
      else { y = rnd(r.top - 8, r.bottom + 8); x = Math.random() < 0.5 ? r.left + pad : r.right + pad; }
      var s = [3, 4, 4, 6][(Math.random() * 4) | 0];
      leds.push({ x: Math.round(x / 4) * 4, y: Math.round(y / 4) * 4, s: s, t0: now + rnd(0, 60), life: rnd(60, 220), c: Math.random() < 0.35 ? acc : ink, ph: rnd(25, 55) });
    }
    if (!ledRaf) ledRaf = requestAnimationFrame(drawLeds);
  }
  function drawLeds(now) {
    lctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    leds = leds.filter(function (l) { return now < l.t0 + l.life; });
    leds.forEach(function (l) {
      if (now < l.t0 || ((now - l.t0) / l.ph | 0) % 2) return;
      lctx.globalAlpha = 0.85; lctx.fillStyle = l.c;
      lctx.fillRect(l.x, l.y, l.s, l.s);
    });
    lctx.globalAlpha = 1;
    ledRaf = leds.length ? requestAnimationFrame(drawLeds) : 0;
    if (!ledRaf) lctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  var charge = 0, chargeRaf = 0, GRAPHICS = '.cell, .sec-mark i, .photo, .dotfield, .lb-track i, .theme-btn, .name';
  function flickOnce(el, ms) {
    el.classList.add('flick');
    setTimeout(function () { el.classList.remove('flick'); }, ms);
  }
  function chargeLoop() {
    chargeRaf = 0;
    if (charge <= 0 || cycling) return;
    var pool = all(GRAPHICS).filter(function (el) { return inView(el.getBoundingClientRect()); });
    var tries = charge * charge * 3;
    while (pool.length && Math.random() < tries) {
      var el = pool[(Math.random() * pool.length) | 0];
      flickOnce(el, rnd(40, 70 + 120 * charge));
      if (charge > 0.45 && Math.random() < charge * 0.5) burst(el, 2 + ((charge * 5) | 0));
      tries -= 1;
    }
    chargeRaf = requestAnimationFrame(chargeLoop);
  }
  window.addEventListener('ldc:charge', function (e) {
    charge = e.detail || 0;
    if (charge > 0 && !chargeRaf) chargeRaf = requestAnimationFrame(chargeLoop);
  });

  var PARTS = '.topbar > :not(.mono-mark), .photo, .life-cap, .dotfield, .intro > *, .motto, .sec-mark, .sec h2, .entry, .skills > *, .details > *, .foot > *';
  var SHELLS = '.aside, .entries, .foot, .skills, .details';

  // ── Glitch ──────────────────────────────────────────────────────────
  function glitch(el, from, to, at, done) {
    var flips = 2 + ((Math.random() * 4) | 0), t = at - flips * 70;
    el.classList.toggle('pw-x', from);
    for (var k = 0; k < flips; k++) {
      (function (k) {
        setTimeout(function () {
          el.classList.toggle('pw-x', k % 2 === 0 ? to : from);
          burst(el, 3 + ((Math.random() * 6) | 0));
        }, Math.max(0, t + k * rnd(45, 90)));
      })(k);
    }
    setTimeout(function () {
      el.classList.toggle('pw-x', to);
      if (Math.random() < 0.7) burst(el, 4 + ((Math.random() * 6) | 0));
      if (done) done(el);
    }, Math.max(0, at));
  }

  var cycling = false;

  // ── Power cycle ─────────────────────────────────────────────────────
  window.addEventListener('ldc:powercycle', function () {
    if (cycling) return;
    cycling = true; charge = 0;
    setDock(false);
    root.classList.add('pw-busy');
    var parts = all(PARTS), shells = all(SHELLS);
    parts.forEach(function (el) { glitch(el, false, true, rnd(120, 900)); });
    shells.forEach(function (el) { glitch(el, false, true, rnd(950, 1150)); });
    if (globe) glitch(globe, false, true, rnd(1350, 1500));
    setTimeout(function () {
      window.dispatchEvent(new Event('ldc:poweroff'));
      var sb = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      root.style.scrollBehavior = sb;
    }, 1550);
    setTimeout(function () {
      try { sessionStorage.setItem('ldc-intro-boot', '1'); } catch (e) {}
      powerOffParts = parts; powerOffShells = shells;
      window.location.href = '/intro/';
    }, 2000);
  });
  var powerOffParts = null, powerOffShells = null;

  // ── Page restore ────────────────────────────────────────────────────
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted || !powerOffParts) return;
    var parts = powerOffParts, shells = powerOffShells;
    powerOffParts = powerOffShells = null;
    shells.forEach(function (el) { glitch(el, true, false, rnd(80, 260)); });
    setTimeout(function () { window.dispatchEvent(new Event('ldc:poweron')); }, 250);
    parts.forEach(function (el) { glitch(el, true, false, rnd(380, 1250)); });
    if (globe) glitch(globe, true, false, rnd(1300, 1450));
    setTimeout(function () {
      all('.pw-x, .flick').forEach(function (el) { el.classList.remove('pw-x', 'flick'); });
      root.classList.remove('pw-busy');
      cycling = false;
    }, 1650);
  });

  // ── Boot ────────────────────────────────────────────────────────────
  if (root.classList.contains('boot')) {
    cycling = true;
    var bootParts = all(PARTS), bootShells = all(SHELLS), bootGlobe = document.getElementById('monoGraph');
    bootParts.concat(bootShells).forEach(function (el) { el.classList.add('pw-x'); });
    if (bootGlobe) bootGlobe.classList.add('pw-x');
    root.classList.add('pw-busy');
    root.classList.remove('boot');
    bootShells.forEach(function (el) { glitch(el, true, false, rnd(60, 220)); });
    if (bootGlobe) glitch(bootGlobe, true, false, rnd(150, 420));
    setTimeout(function () { window.dispatchEvent(new Event('ldc:poweron')); }, 200);
    bootParts.forEach(function (el) {
      glitch(el, true, false, rnd(300, 1200), function (e) {
        if (!e.classList.contains('photo')) return;
        e.classList.add('crt');
        setTimeout(function () { e.classList.remove('crt'); }, 1500);
      });
    });
    setTimeout(function () {
      all('.pw-x, .flick').forEach(function (el) { el.classList.remove('pw-x', 'flick'); });
      root.classList.remove('pw-busy');
      cycling = false;
    }, 1700);
  }

  // ── Motto Morse ─────────────────────────────────────────────────────
  (function () {
    var cell = document.querySelector('.motto .cell');
    if (!cell || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var CODE = { E: '.', H: '....', Y: '-.--' }, U = 180, steps = [], word = 'HEY';
    word.split('').forEach(function (ch, i) {
      CODE[ch].split('').forEach(function (sym, j) {
        steps.push([true, sym === '.' ? U : 3 * U]);
        if (j < CODE[ch].length - 1) steps.push([false, U]);
      });
      steps.push([false, i < word.length - 1 ? 3 * U : 7 * U]);
    });
    var k = 0;
    (function tick() {
      var st = steps[k];
      cell.classList.toggle('on', st[0]);
      k = (k + 1) % steps.length;
      setTimeout(tick, st[1]);
    })();
  })();
})();
