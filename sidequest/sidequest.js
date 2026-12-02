var Site = (function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = 'it';
  try { if (localStorage.getItem('ldc-lang') === 'en') lang = 'en'; } catch (e) {}
  var hooks = [];

  function L(v) {
    if (v && typeof v === 'object' && 'it' in v) return v[lang] != null ? v[lang] : v.it;
    return v;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var statics = $$('[data-en]').map(function (n) { return { n: n, it: n.innerHTML, en: n.getAttribute('data-en') }; });
  var langBtns = $$('[data-set-lang]');
  var langBit = $('#langBit');
  function paintLang() {
    if (langBit) {
      langBit.setAttribute('data-lang', lang);
      $('.lb-cur', langBit).textContent = lang.toUpperCase();
      langBit.setAttribute('aria-label', lang === 'en' ? 'Language: English. Switch to Italian' : 'Lingua: italiano. Passa all’inglese');
    }
    statics.forEach(function (o) { o.n.innerHTML = lang === 'en' ? o.en : o.it; });
    langBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set-lang') === lang ? 'true' : 'false'); });
    root.setAttribute('lang', lang);
  }
  function setLang(l) {
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem('ldc-lang', l); } catch (e) {}
    paintLang();
    hooks.forEach(function (fn) { fn(l); });
  }
  var navBar = document.querySelector('.topbar');
  function fitNav() {
    if (!navBar || !navBar.querySelector('.subnav')) return;
    navBar.classList.remove('stack');
    navBar.classList.add('measure');
    var cs = getComputedStyle(navBar), edge = navBar.getBoundingClientRect().right - parseFloat(cs.paddingRight), over = false;
    Array.prototype.forEach.call(navBar.children, function (el) {
      var s = getComputedStyle(el);
      if (s.display !== 'none' && s.position !== 'absolute' && el.getBoundingClientRect().right > edge - 1) over = true;
    });
    navBar.classList.remove('measure');
    navBar.classList.toggle('stack', over);
  }
  fitNav();
  window.addEventListener('resize', fitNav);
  window.addEventListener('load', fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  hooks.push(fitNav);
  langBtns.forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-set-lang')); }); });
  if (langBit) langBit.addEventListener('click', function () { setLang(lang === 'en' ? 'it' : 'en'); });
  paintLang();

  var themeMeta = $('meta[name="theme-color"]');
  function paintThemeMeta() {
    if (themeMeta) themeMeta.setAttribute('content', root.getAttribute('data-theme') === 'light' ? '#f2efe9' : '#131211');
  }
  paintThemeMeta();
  var themeBtn = $('#themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var t = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.classList.add('theme-anim');
    setTimeout(function () { root.classList.remove('theme-anim'); }, 1300);
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('ldc-theme', t); } catch (e) {}
    paintThemeMeta();
    window.dispatchEvent(new Event('page:theme'));
  });

  var io = null;
  function reveal(scope) {
    var items = $$('.rv', scope).filter(function (el) { return !el.classList.contains('pre'); });
    if (reduce || !('IntersectionObserver' in window)) return;
    if (!io) io = new IntersectionObserver(function (entries) {
      entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
        io.unobserve(e.target);
        setTimeout(function () { e.target.classList.add('show'); e.target.dispatchEvent(new Event('shown')); }, i * 70);
      });
    });
    items.forEach(function (el) { el.classList.add('pre'); io.observe(el); });
  }
  function whenVisible(el, fn) {
    if (!('IntersectionObserver' in window)) return fn();
    var o = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { o.disconnect(); fn(); }
    }, { threshold: 0.2 });
    o.observe(el);
  }

  var secs = $$('.sec'), ticking = false;
  function markSecs() {
    ticking = false;
    var y = window.innerHeight * 0.45;
    secs.forEach(function (s) {
      var r = s.getBoundingClientRect();
      s.classList.toggle('on', r.top <= y && r.bottom > y);
    });
  }
  if (secs.length) {
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(markSecs); } }, { passive: true });
    window.addEventListener('resize', markSecs);
    markSecs();
  }

  var tipEl = document.createElement('div');
  tipEl.className = 'tip';
  tipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tipEl);
  function tip(html, x, y) {
    tipEl.innerHTML = html;
    tipEl.classList.add('show');
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14));
    var top = y - h - 12 < 8 ? y + 18 : y - h - 12;
    tipEl.style.left = left + 'px';
    tipEl.style.top = top + 'px';
  }
  function hideTip() { tipEl.classList.remove('show'); }
  window.addEventListener('scroll', hideTip, { passive: true });

  function countUp(el, to, opt) {
    opt = opt || {};
    var dec = opt.dec || 0, dur = opt.dur || 1200, suf = opt.suffix || '';
    function fmt(v) { return v.toFixed(dec) + suf; }
    if (reduce) { el.textContent = fmt(to); return; }
    var t0 = 0;
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var now = new Date();
  var NOW = now.getFullYear() * 12 + now.getMonth();
  function ym(s) {
    if (!s) return NOW;
    var p = s.split('-');
    return +p[0] * 12 + (+p[1] - 1);
  }
  function fmtYM(s) {
    if (!s) return lang === 'en' ? 'now' : 'oggi';
    var p = s.split('-');
    return p[1] + '/' + p[0].slice(2);
  }
  function months(a, b) { return ym(b) - ym(a) + 1; }
  function dur(m) {
    var y = Math.floor(m / 12), r = m % 12, out = [];
    if (y) out.push(y + (lang === 'en' ? (y > 1 ? ' yrs' : ' yr') : (y > 1 ? ' anni' : ' anno')));
    if (r) out.push(r + (lang === 'en' ? ' mo' : ' mesi'));
    return out.join(' ') || (lang === 'en' ? '< 1 mo' : '< 1 mese');
  }

  return {
    L: L, esc: esc, $: $, $$: $$, reduce: reduce,
    lang: function () { return lang; },
    onLang: function (fn) { hooks.push(fn); },
    reveal: reveal, whenVisible: whenVisible, tip: tip, hideTip: hideTip, countUp: countUp,
    NOW: NOW, ym: ym, fmtYM: fmtYM, months: months, dur: dur
  };
})();

(function () {
  'use strict';
  var L = Site.L, esc = Site.esc, $ = Site.$, $$ = Site.$$;

  var QUESTS = [
    {
      id: 'model', from: '2024-08', to: null, live: true,
      events: [
        { ym: '2024-08', label: 'Leone Apparel' },
        { ym: '2025-01', label: 'Leone Apparel' },
        { ym: '2026-06', label: 'QC Terme' }
      ],
      name: { it: 'Moda', en: 'Fashion' },
      type: { it: '3 shooting', en: '3 shoots' },
      desc: { it: 'La sidequest più lontana dal codice: lavoro da modello, in parallelo allo studio e alla carriera tech. Un altro modo di stare davanti a un obiettivo, con disciplina, cura di sé e lavoro di squadra sul set.', en: 'The sidequest furthest from code: working as a model, alongside my studies and tech career. Another way of standing in front of a lens, with discipline, self-care and teamwork on set.' },
      goals: [],
      seed: 7
    },
    {
      id: 'gym', from: '2019-09', to: null, live: true,
      periods: [{ from: '2019-09', to: '2020-02' }, { from: '2021-09', to: null }],
      name: { it: 'Bodybuilding', en: 'Bodybuilding' },
      type: { it: 'dal 2019', en: 'since 2019' },
      desc: { it: 'Allenamento con i pesi iniziato a settembre 2019. Fermo da marzo 2020 per il Covid, ripreso a settembre 2021 e da allora portato avanti ogni mese, senza interruzioni.', en: 'Weight training started in September 2019. Stopped from March 2020 because of Covid, picked up again in September 2021 and carried on every month since, without a break.' },
      goals: [],
      seed: 63
    },
    {
      id: 'book', from: '2025-05', to: null, live: true,
      items: [
        { from: '2025-05', to: null, label: { it: 'Un libro · titolo provvisorio', en: 'A book · working title' } }
      ],
      name: { it: 'Scrittura', en: 'Writing' },
      type: { it: '1 libro', en: '1 book' },
      desc: { it: 'Un libro, con un titolo ancora da scegliere. Prima i temi da esplorare, poi il mondo e i personaggi, infine il manoscritto.', en: 'A book, with a title still to be chosen. First the themes to explore, then the world and its characters, and finally the manuscript.' },
      goals: [],
      seed: 21
    },
    {
      id: 'game', from: '2024-10', to: null, live: true,
      items: [
        { from: '2024-10', to: null, label: 'Shattered Symbols' },
        { from: '2024-10', to: '2024-10', label: 'The Stars Align' }
      ],
      name: { it: 'Modding', en: 'Modding' },
      type: { it: '2 mod', en: '2 mods' },
      desc: { it: 'Mod per The Binding of Isaac scritte in Lua. Shattered Symbols aggiunge oggetti, trinket e consumabili, con le loro texture; The Stars Align avvisa quando compare il Planetarium.', en: 'Mods for The Binding of Isaac, written in Lua. Shattered Symbols adds items, trinkets and consumables, with their textures; The Stars Align tells you when the Planetarium shows up.' },
      goals: [],
      seed: 42
    }
  ];

  var PHOTOS = [
    { src: '', alt: { it: 'Foto 1', en: 'Photo 1' } },
    { src: '', alt: { it: 'Foto 2', en: 'Photo 2' } },
    { src: '', alt: { it: 'Foto 3', en: 'Photo 3' } },
    { src: '', alt: { it: 'Foto 4', en: 'Photo 4' } },
    { src: '', alt: { it: 'Foto 5', en: 'Photo 5' } },
    { src: '', alt: { it: 'Foto 6', en: 'Photo 6' } },
    { src: '', alt: { it: 'Foto 7', en: 'Photo 7' } },
    { src: '', alt: { it: 'Foto 8', en: 'Photo 8' } },
    { src: '', alt: { it: 'Foto 9', en: 'Photo 9' } },
    { src: '', alt: { it: 'Foto 10', en: 'Photo 10' } },
    { src: '', alt: { it: 'Foto 11', en: 'Photo 11' } },
    { src: '', alt: { it: 'Foto 12', en: 'Photo 12' } }
  ];
  var QUAD = 8;

  var sel = 'model';
  function cssv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function qById(id) { for (var i = 0; i < QUESTS.length; i++) if (QUESTS[i].id === id) return QUESTS[i]; }
  function qMonths(q) {
    if (q.periods) return q.periods.reduce(function (s, p) { return s + Site.months(p.from, p.to); }, 0);
    return q.from ? Site.months(q.from, q.to) : 0;
  }

  function renderPlayer() {
    var xp = QUESTS.reduce(function (s, q) { return s + qMonths(q); }, 0);
    var lv = Math.floor(xp / 12) + 1, into = xp % 12;
    var en = Site.lang() === 'en';
    $('#lvNum').textContent = lv;
    $('#xpText').innerHTML = '<b>' + xp + ' XP</b>';
    $('#xpNext').textContent = (12 - into) + ' XP ' + (en ? 'to level ' : 'al livello ') + (lv + 1);
    $('#stQ').textContent = QUESTS.length;
    $('#stA').textContent = QUESTS.filter(function (q) { return q.live; }).length;
    var bar = $('#xpbar'), fill = Math.round(into / 12 * 20);
    bar.innerHTML = new Array(21).join('<i></i>');
    Site.whenVisible(bar, function () {
      $$('i', bar).forEach(function (c, i) {
        if (i >= fill) return;
        if (Site.reduce) { c.classList.add('on'); return; }
        setTimeout(function () {
          c.classList.add('head');
          setTimeout(function () { c.classList.remove('head'); c.classList.add('on'); }, 70);
        }, 300 + i * 70);
      });
    });
  }

  var list = $('#qlist');
  function renderList() {
    list.innerHTML = QUESTS.map(function (q) {
      return '<li role="presentation"><button type="button" class="q" role="tab" id="tab-' + q.id + '" data-id="' + q.id + '" aria-selected="' + (q.id === sel) + '" aria-controls="qd" tabindex="' + (q.id === sel ? 0 : -1) + '">' +
        '<span class="mk" aria-hidden="true"></span><b>' + esc(L(q.name)) + '</b><span class="t">' + esc(L(q.type)) + '</span></button></li>';
    }).join('');
  }
  list.addEventListener('click', function (e) {
    var b = e.target.closest('.q');
    if (b) choose(b.getAttribute('data-id'));
  });
  list.addEventListener('keydown', function (e) {
    var keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    var i = QUESTS.map(function (q) { return q.id; }).indexOf(sel);
    var n = QUESTS[(i + keys[e.key] + QUESTS.length) % QUESTS.length];
    choose(n.id);
    $('#tab-' + n.id).focus();
  });
  function choose(id) {
    if (id === sel) return;
    sel = id;
    renderList();
    renderDetail(true);
  }

  function shiftYM(s, d) { var m = Site.ym(s) + d; var mm = m % 12 + 1; return Math.floor(m / 12) + '-' + (mm < 10 ? '0' : '') + mm; }
  function nextYM(s) { return shiftYM(s, 1); }
  function prevYM(s) { return shiftYM(s, -1); }

  function box(title, date, on) {
    var cell = '<span class="cell' + (on ? ' on' : '') + '" aria-hidden="true"></span>';
    if (!title || !date) return '<li class="solo' + (on ? '' : ' off') + '">' + cell + '<span class="bv num">' + esc(title || date) + '</span></li>';
    return '<li' + (on ? '' : ' class="off"') + '>' + cell + '<span class="bt">' + esc(title) + '</span><span class="bd num">' + esc(date) + '</span></li>';
  }

  var qd = $('#qd'), life = null;
  function renderDetail(anim) {
    var q = qById(sel), en = Site.lang() === 'en';
    var m = qMonths(q);
    qd.setAttribute('aria-labelledby', 'tab-' + q.id);
    qd.innerHTML =
      '<div class="head"><span class="badge' + (q.live ? ' live' : '') + '">' + (q.live ? (en ? 'Active' : 'Attiva') : (en ? 'Completed' : 'Completata')) + '</span>' +
      '</div>' +
      '<h3 class="dot">' + esc(L(q.name)) + '</h3>' +
      '<p class="desc">' + esc(L(q.desc)) + '</p>' +
      '<div class="facts">' +
        (q.from ? '<div>' + (en ? 'Started' : 'Iniziata') + '<b>' + esc(Site.fmtYM(q.from)) + '</b></div>' +
          (q.periods
            ? '<div>' + (en ? 'Non-stop since' : 'Senza pause da') + '<b>' + esc(Site.fmtYM(q.periods[q.periods.length - 1].from)) + '</b></div>' +
              '<div>' + (en ? 'Active months' : 'Mesi attivi') + '<b>' + esc(Site.dur(m)) + '</b></div>'
            : '<div>' + (en ? 'On it for' : 'In corso da') + '<b>' + esc(Site.dur(m)) + '</b></div>') +
          '<div>XP<b>+' + m + '</b></div>' : '') +
        (q.goals.length ? '<div>' + (en ? 'Parts' : 'Parti') + '<b>' + q.goals.length + '</b></div>' : '') +
        (q.events ? '<div>' + (en ? 'Shoots' : 'Shooting') + '<b>' + q.events.length + '</b></div>' : '') +
      '</div>' +
      (q.goals.length ? '<ul class="obj">' + q.goals.map(function (g) { return box(L(g), '', true); }).join('') + '</ul>' : '') +
      (q.periods ? '<ul class="obj">' + q.periods.map(function (pd, i) {
        var gap = i > 0 ? box(en ? 'Covid break' : 'Pausa Covid', Site.fmtYM(nextYM(q.periods[i - 1].to)) + ' — ' + Site.fmtYM(prevYM(pd.from)), false) : '';
        return gap + box('', Site.fmtYM(pd.from) + ' — ' + Site.fmtYM(pd.to), true);
      }).join('') + '</ul>' : '') +
      (q.items ? '<ul class="obj">' + q.items.map(function (it) {
        return box(L(it.label), Site.fmtYM(it.from) + (it.to === it.from ? '' : ' — ' + Site.fmtYM(it.to)), true);
      }).join('') + '</ul>' : '') +
      (q.events ? '<ul class="obj">' + q.events.map(function (ev) { return box(ev.label, Site.fmtYM(ev.ym), true); }).join('') + '</ul>' : '') +
      '<canvas aria-hidden="true"></canvas>';
    qd.classList.remove('swap');
    if (anim && !Site.reduce) { void qd.offsetWidth; qd.classList.add('swap'); }
    startLife($('canvas', qd), q.seed);
  }

  function startLife(cv, seed) {
    if (life) cancelAnimationFrame(life.raf);
    var N = 22, dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = cv.clientWidth || 220;
    cv.width = w * dpr; cv.height = w * dpr;
    var c = cv.getContext('2d'), s = seed >>> 0;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    var g = [], age = [];
    for (var i = 0; i < N * N; i++) { g.push(rnd() < 0.32 ? 1 : 0); age.push(0); }
    var st = { raf: 0, last: 0, gen: 0 };
    life = st;
    function stepLife() {
      var n = g.slice();
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var k = 0;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if (dx || dy) k += g[((y + dy + N) % N) * N + ((x + dx + N) % N)];
        }
        var i2 = y * N + x;
        n[i2] = (g[i2] && (k === 2 || k === 3)) || (!g[i2] && k === 3) ? 1 : 0;
        age[i2] = n[i2] ? age[i2] + 1 : 0;
      }
      g = n;
      st.gen++;
      if (st.gen % 60 === 0 || g.indexOf(1) < 0) for (var j = 0; j < N * N; j++) if (rnd() < 0.08) g[j] = 1;
    }
    function draw() {
      var ink = cssv('--ink'), acc = cssv('--accent'), cs = w / N;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, w);
      for (var i = 0; i < N * N; i++) {
        if (!g[i]) continue;
        var x = i % N, y = Math.floor(i / N);
        var fade = (x + y) / (2 * N);
        c.globalAlpha = 0.08 + fade * 0.5;
        c.fillStyle = age[i] < 2 ? acc : ink;
        c.fillRect(x * cs + 1, y * cs + 1, cs - 2, cs - 2);
      }
      c.globalAlpha = 1;
    }
    function loop(t) {
      if (t - st.last > 160) { st.last = t; stepLife(); draw(); }
      st.raf = requestAnimationFrame(loop);
    }
    draw();
    if (!Site.reduce) st.raf = requestAnimationFrame(loop);
  }

  var gal = $('#gallery'), flash = $('#flash');
  function dither(cv, k) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr;
    var c = cv.getContext('2d'), cs = k === 0 ? 8 : k >= QUAD ? 4 : 6;
    var ink = cssv('--ink'), acc = cssv('--accent');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    var B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    var cx = w * (0.4 + Math.random() * 0.2), cy = h * (0.3 + Math.random() * 0.1), r = Math.min(w, h) * (0.22 + Math.random() * 0.06);
    for (var y = 0; y < h; y += cs) for (var x = 0; x < w; x += cs) {
      var head = Math.hypot(x - cx, (y - cy) * 0.85) / r;
      var body = y > cy + r * 0.9 ? Math.abs(x - cx) / (r * (1.3 + (y - cy) / h)) : 9;
      var v = Math.max(0, 1 - Math.min(head, body));
      var light = v * 0.9 + (1 - y / h) * 0.12;
      var th = (B[(y / cs) & 3][(x / cs) & 3] + 0.5) / 16;
      if (light > th) {
        c.globalAlpha = 0.25 + light * 0.6;
        c.fillStyle = light > 0.75 && Math.random() < 0.15 ? acc : ink;
        c.fillRect(x, y, cs - 2, cs - 2);
      }
    }
    c.globalAlpha = 1;
  }
  function renderGallery() {
    var frames = PHOTOS.map(function (p, i) {
      var n = (i + 1 < 10 ? '0' : '') + (i + 1);
      return '<button type="button" class="frame rv" data-i="' + i + '" aria-label="' + esc(L(p.alt)) + '">' +
        (p.src ? '<img src="' + esc(p.src) + '" alt="' + esc(L(p.alt)) + '" loading="lazy" />' : '<canvas aria-hidden="true"></canvas><span class="n" aria-hidden="true">' + n + '</span>') +
        '</button>';
    });
    gal.innerHTML = frames.slice(0, QUAD).join('') + '<div class="quad">' + frames.slice(QUAD).join('') + '</div>';
    requestAnimationFrame(function () { $$('.frame canvas', gal).forEach(function (cv, i) { dither(cv, i); }); });
    Site.reveal(gal);
  }
  gal.addEventListener('click', function (e) {
    var f = e.target.closest('.frame');
    if (!f) return;
    if (!Site.reduce) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
    var cv = $('canvas', f);
    if (cv) dither(cv, +f.getAttribute('data-i'));
  });

  var phone = window.matchMedia('(max-width: 900px)'), shots = [], shotTick = false;
  function shotGap() { return 140 + Math.random() * 360; }
  function armShots() {
    shots = $$('.frame', gal).map(function (f) { return { f: f, at: window.scrollY, gap: shotGap() }; });
  }
  function shuffleOnScroll() {
    shotTick = false;
    if (!phone.matches) return;
    var y = window.scrollY, vh = window.innerHeight;
    shots.forEach(function (s) {
      if (Math.abs(y - s.at) < s.gap) return;
      s.at = y; s.gap = shotGap();
      var r = s.f.getBoundingClientRect(), cv = $('canvas', s.f);
      if (cv && r.bottom > 0 && r.top < vh) dither(cv, +s.f.getAttribute('data-i'));
    });
  }
  if (!Site.reduce) window.addEventListener('scroll', function () {
    if (!shotTick) { shotTick = true; requestAnimationFrame(shuffleOnScroll); }
  }, { passive: true });

  var heat = $('#heat');
  function renderHeat() {
    var en = Site.lang() === 'en';
    var mn = en ? 'JFMAMJJASOND' : 'GFMAMGLASOND';
    var y0 = 2019, y1 = Math.floor(Site.NOW / 12);
    var html = '<span></span>' + mn.split('').map(function (c) { return '<span class="m">' + c + '</span>'; }).join('');
    for (var y = y1; y >= y0; y--) {
      html += '<span class="yr">' + y + '</span>';
      for (var m = 0; m < 12; m++) {
        var idx = y * 12 + m;
        if (idx > Site.NOW) { html += '<i class="future"></i>'; continue; }
        var act = QUESTS.filter(function (q) {
          if (q.events) return q.events.some(function (ev) { return Site.ym(ev.ym) === idx; });
          if (q.periods) return q.periods.some(function (pd) { return Site.ym(pd.from) <= idx && Site.ym(pd.to) >= idx; });
          return q.from && Site.ym(q.from) <= idx && Site.ym(q.to) >= idx;
        });
        html += '<i data-v="' + act.length + '" data-q="' + act.map(function (q) { return q.id; }).join(',') + '" data-ym="' + idx + '"></i>';
      }
    }
    heat.innerHTML = html;
  }
  heat.addEventListener('mousemove', function (e) {
    var c = e.target.closest('i[data-ym]');
    if (!c) return Site.hideTip();
    var idx = +c.getAttribute('data-ym'), en = Site.lang() === 'en';
    var y = Math.floor(idx / 12), m = idx % 12 + 1;
    var names = c.getAttribute('data-q') ? c.getAttribute('data-q').split(',').map(function (id) {
      var q = qById(id), ev = q.events ? q.events.filter(function (e) { return Site.ym(e.ym) === idx; })[0] : null;
      return esc(L(q.name)) + (ev ? ' · ' + esc(ev.label) : '');
    }) : [];
    Site.tip('<b>' + (m < 10 ? '0' : '') + m + '/' + y + '</b>' + (names.length ? names.join('<br>') : (en ? 'No sidequest' : 'Nessuna sidequest')), e.clientX, e.clientY);
  });
  heat.addEventListener('mouseleave', Site.hideTip);
  if (!Site.reduce) {
    heat.classList.add('pre-anim');
    Site.whenVisible(heat, function () { setTimeout(function () { heat.classList.remove('pre-anim'); }, 200); });
  }

  function morse(el, word) {
    var CODE = { A: '.-', G: '--.', O: '---', T: '-' }, U = 180, steps = [];
    word.split('').forEach(function (ch, i) {
      CODE[ch].split('').forEach(function (s, j) {
        steps.push([true, s === '.' ? U : 3 * U]);
        if (j < CODE[ch].length - 1) steps.push([false, U]);
      });
      steps.push([false, i < word.length - 1 ? 3 * U : 7 * U]);
    });
    var k = 0;
    function tick() {
      var s = steps[k];
      el.classList.toggle('on', s[0]);
      k = (k + 1) % steps.length;
      setTimeout(tick, s[1]);
    }
    tick();
  }
  var mottoCell = $('.motto .cell');
  if (mottoCell && !Site.reduce) morse(mottoCell, 'GOAT');

  renderPlayer();
  renderList();
  renderDetail(false);
  renderGallery();
  armShots();
  renderHeat();
  Site.reveal();

  Site.onLang(function () { renderPlayer(); renderList(); renderDetail(false); renderHeat(); });
  window.addEventListener('page:theme', function () { setTimeout(function () { $$('.frame canvas', gal).forEach(function (cv, i) { dither(cv, i); }); }, 1250); });
  var rz = 0, lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rz); rz = setTimeout(function () { $$('.frame canvas', gal).forEach(function (cv, i) { dither(cv, i); }); renderDetail(false); }, 150);
  });
})();
