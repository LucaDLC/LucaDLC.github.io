// ── Site (shared) ───────────────────────────────────────────────────
var Site = (function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = 'it';
  try { if (localStorage.getItem('ldc-lang') === 'en') lang = 'en'; } catch (e) {}
  var hooks = [];

  // ── Helpers ─────────────────────────────────────────────────────────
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

  // ── Language ────────────────────────────────────────────────────────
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
  hooks.push(fitNav);
  langBtns.forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-set-lang')); }); });
  if (langBit) langBit.addEventListener('click', function () { setLang(lang === 'en' ? 'it' : 'en'); });
  paintLang();

  // ── Theme ───────────────────────────────────────────────────────────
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

  // ── Reveal on scroll ────────────────────────────────────────────────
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

  // ── Current section ─────────────────────────────────────────────────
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

  // ── Tooltip ─────────────────────────────────────────────────────────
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

  // ── Count-up ────────────────────────────────────────────────────────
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

  // ── Dates ───────────────────────────────────────────────────────────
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

// ── Dashboard page ──────────────────────────────────────────────────
(function () {
  'use strict';
  var L = Site.L, esc = Site.esc, $ = Site.$, $$ = Site.$$;
  function cssv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  // ── Data ────────────────────────────────────────────────────────────
  var ROLES = [
    { from: '2026-03', to: '2026-07', org: 'VLC2', role: { it: 'Consulente DevOps', en: 'DevOps Consultant' }, mix: { infra: 1 } },
    { from: '2024-10', to: '2025-08', org: { it: 'Università di Torino', en: 'University of Turin' }, role: { it: 'Data Analyst & Sviluppatore AI', en: 'Data Analyst & AI Developer' }, mix: { data: 1 } },
    { from: '2022-12', to: '2023-08', org: 'OpiCons S.R.L.', role: { it: 'Consulente IT Specializzato', en: 'Specialized IT Consultant' }, mix: { sec: 0.6, infra: 0.4 } },
    { from: '2022-01', to: '2023-08', org: 'CaredioGroup S.R.L.', role: { it: 'Specialista IT Esterno', en: 'External IT Specialist' }, mix: { infra: 0.5, sec: 0.5 } },
    { from: '2021-06', to: '2022-12', org: 'Dedalus Piemonte', role: { it: 'Tecnico IT', en: 'IT Technician' }, mix: { infra: 0.6, sec: 0.4 } },
    { from: '2020-04', to: '2021-05', org: 'Perrone Informatica', role: { it: 'Social Media Manager', en: 'Social Media Manager' }, mix: { media: 1 } }
  ];
  var EDU = [
    { from: '2015-09', to: '2020-07', name: { it: 'Diploma · I.T.I.S. A. Artom', en: 'Diploma · I.T.I.S. A. Artom' } },
    { from: '2020-09', to: '2025-07', name: { it: 'Laurea Triennale · UniTo', en: 'BSc · University of Turin' } },
    { from: '2026-08', to: null, name: { it: 'Laurea Magistrale · IT University of Copenhagen', en: 'MSc · IT University of Copenhagen' } }
  ];
  var PROJECTS = [
    { from: '2019-09', to: '2020-06', name: { it: 'Indossabili e PAN', en: 'Wearables & PAN' } },
    { from: '2024-10', to: '2025-07', name: { it: 'Tesi: anomalie nei processi', en: 'Thesis: process anomalies' } },
    { from: '2025-01', to: '2025-02', name: 'MailService' },
    { from: '2025-02', to: null, name: 'PaketCare' },
    { from: '2026-01', to: null, name: { it: 'Questo sito', en: 'This website' } },
    { from: '2026-02', to: null, name: 'Tritaly' },
    { from: '2026-06', to: '2026-07', name: 'Design Repertoire' },
    { from: '2026-08', to: '2026-10', name: 'OstWalker' },
    { from: '2026-10', to: '2026-10', name: 'KitDroid' },
    { from: '2026-10', to: null, name: 'Atlas' },
    { from: '2026-11', to: null, name: 'Red Scare' },
    { from: '2026-11', to: null, name: { it: 'Repertorio Skill', en: 'Skill Repertoire' } }
  ];
  var SIDEQUESTS = 4;
  var SKILLS = [
    { k: 'DevOps', v: ['AWS', 'Terraform', 'Docker', 'Kubernetes', 'CI/CD', 'Git', 'GitHub', 'Bash'] },
    { k: { it: 'Sviluppo', en: 'Development' }, v: ['C++', 'Java', 'C', 'React', 'TypeScript', 'JavaScript', 'Lua'] },
    { k: 'AI & Data', v: ['Python', 'R', 'SQL', 'Scikit-Learn', 'NumPy', 'Pm4py'] },
    { k: { it: 'Reti', en: 'Networking' }, v: ['ISO/OSI', { it: 'Protocolli', en: 'Protocols' }, { it: 'Apparati', en: 'Devices' }, 'Packet Tracer', 'Fortinet'] },
    { k: { it: 'Sistemi', en: 'Systems' }, v: ['Windows', 'Linux', 'macOS', 'iOS', 'Android'] },
    { k: 'Design', v: ['Photoshop', 'Sony Vegas', 'Spark AR', 'Figma'] },
    { k: 'Office', v: ['LaTeX', 'Microsoft Office'] }
  ];
  var DOMAINS = [
    { id: 'infra', name: { it: 'Infra & Cloud', en: 'Infra & Cloud' }, c: 'var(--d-infra)' },
    { id: 'sec', name: { it: 'Cybersecurity', en: 'Cybersecurity' }, c: 'var(--d-sec)' },
    { id: 'data', name: { it: 'AI & Data', en: 'AI & Data' }, c: 'var(--d-data)' },
    { id: 'media', name: { it: 'Web & Media', en: 'Web & Media' }, c: 'var(--d-media)' }
  ];
  var CITIES = [
    { n: 'Asti', lat: 44.900, lon: 8.207 },
    { n: { it: 'Copenaghen', en: 'Copenhagen' }, lat: 55.676, lon: 12.568 }
  ];
  var SECONDARY = [
    { n: { it: 'Torino', en: 'Turin' }, lat: 45.070, lon: 7.686, lab: [-9, 4, 'right'], major: true },
    { n: { it: 'Milano', en: 'Milan' }, lat: 45.464, lon: 9.190, lab: [9, 4, 'left'], major: true },
    { n: 'Cuneo', lat: 44.384, lon: 7.543, lab: [-8, 4, 'right'] },
    { n: 'Limone Piemonte', short: 'Limone P.', lat: 44.201, lon: 7.576, lab: [8, 12, 'left'] },
    { n: 'Sondrio', lat: 46.170, lon: 9.871, lab: [8, 11, 'left'] },
    { n: 'Chiesa in Valmalenco', short: 'Chiesa in V.', lat: 46.266, lon: 9.850, lab: [8, -4, 'left'] }
  ];

  // ── Helpers ─────────────────────────────────────────────────────────
  function rm(r) { return Site.months(r.from, r.to); }
  function unionMonths() {
    var s = {};
    ROLES.forEach(function (r) { for (var m = Site.ym(r.from); m <= Site.ym(r.to); m++) s[m] = 1; });
    return Object.keys(s).length;
  }

  // ── Clock ───────────────────────────────────────────────────────────
  var clockEl = $('#clock');
  function tickClock() {
    try {
      clockEl.textContent = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Copenhagen', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());
    } catch (e) { clockEl.textContent = new Date().toTimeString().slice(0, 8); }
  }
  tickClock();
  setInterval(tickClock, 1000);

  // ── KPIs ────────────────────────────────────────────────────────────
  function renderKpis() {
    var vals = [unionMonths() / 12, ROLES.length, PROJECTS.length, SIDEQUESTS];
    var maxs = [10, 10, 15, 5];
    $$('.kpi').forEach(function (k, i) {
      var b = $('b', k), sp = $('.spark', k);
      sp.innerHTML = new Array(11).join('<i></i>');
      Site.whenVisible(k, function () {
        Site.countUp(b, vals[i], { dec: i === 0 ? 1 : 0 });
        var n = Math.round(Math.min(1, vals[i] / maxs[i]) * 10);
        $$('i', sp).forEach(function (c, j) { if (j < n) setTimeout(function () { c.classList.add('on'); }, Site.reduce ? 0 : 200 + j * 60); });
      });
    });
  }

  // ── Life timeline ───────────────────────────────────────────────────
  var life = $('#life'), LO = 2015 * 12 + 6, HI = Site.NOW + 4, W = HI - LO;
  function pct(m) { return (m - LO) / W * 100; }
  function renderLife(anim) {
    var en = Site.lang() === 'en', d = 0;
    function lane(k, inner) { return '<div class="lrow"><div class="k">' + k + '</div><div class="llane">' + inner + '</div></div>'; }
    var edu = EDU.map(function (e, i) {
      var a = Site.ym(e.from), b = Site.ym(e.to) + 1;
      return '<span class="lb edu" data-t="e' + i + '" style="--d:' + (d++) + ';left:' + pct(a) + '%;width:' + (pct(b) - pct(a)) + '%"></span>';
    }).join('');
    var rowStart = {};
    var work = ROLES.map(function (r, i) {
      var a = Site.ym(r.from), b = Site.ym(r.to) + 1, top = 4 + (i % 2) * 16;
      if (rowStart[top] != null) b = Math.min(b, rowStart[top]);
      rowStart[top] = a;
      return '<span class="lb work" data-t="w' + i + '" style="--d:' + (d++) + ';top:' + top + 'px;height:10px;left:' + pct(a) + '%;width:calc(' + (pct(b) - pct(a)) + '% - 2px)"></span>';
    }).join('');
    life.innerHTML = '<div class="life-axis" aria-hidden="true"></div>' +
      lane(en ? 'Study' : 'Studio', edu) + lane(en ? 'Work' : 'Lavoro', work) +
      '<div class="lnow"></div>';
    layoutLife();
    if (anim && !Site.reduce) { life.classList.remove('anim'); void life.offsetWidth; life.classList.add('anim'); }
  }
  function layoutLife() {
    var lane = $('.llane', life);
    if (!lane) return;
    var off = lane.getBoundingClientRect().left - life.getBoundingClientRect().left, lw = lane.clientWidth;
    var axis = $('.life-axis', life), html = '';
    axis.style.left = off + 'px';
    for (var y = 2016; y * 12 <= HI; y++) html += '<span style="left:' + pct(y * 12) + '%">' + (y % 100 < 10 ? '’0' : '’') + (y % 100) + '</span>';
    axis.innerHTML = html;
    $('.lnow', life).style.left = (off + lw * pct(Site.NOW + 1) / 100) + 'px';
  }
  life.addEventListener('mousemove', function (e) {
    var b = e.target.closest('.lb');
    if (!b) return Site.hideTip();
    var t = b.getAttribute('data-t'), i = +t.slice(1), h;
    if (t[0] === 'e') { var x = EDU[i]; h = '<b>' + esc(L(x.name)) + '</b>' + Site.fmtYM(x.from) + ' — ' + Site.fmtYM(x.to); }
    else if (t[0] === 'w') { var r = ROLES[i]; h = '<b>' + esc(L(r.role)) + '</b>' + esc(L(r.org)) + ' · ' + Site.fmtYM(r.from) + ' — ' + Site.fmtYM(r.to); }
    else { var p = PROJECTS[i]; h = '<b>' + esc(L(p.name)) + '</b>' + Site.fmtYM(p.from) + (p.to === p.from ? '' : ' — ' + Site.fmtYM(p.to)); }
    Site.tip(h, e.clientX, e.clientY);
  });
  life.addEventListener('mouseleave', Site.hideTip);

  // ── Skills ──────────────────────────────────────────────────────────
  var skillsEl = $('#skills'), skShown = false;
  function renderSkills() {
    var max = Math.max.apply(null, SKILLS.map(function (s) { return s.v.length; }));
    skillsEl.innerHTML = SKILLS.map(function (s, i) {
      return '<div class="bar' + (i === 0 ? ' hi' : '') + '" data-i="' + i + '"><span class="k">' + esc(L(s.k)) + '</span><span class="track"><span class="fill" data-w="' + (s.v.length / max * 100) +
        '"></span></span><span class="v">' + s.v.length + '</span></div>';
    }).join('');
    if (skShown) grow();
  }
  function grow() { requestAnimationFrame(function () { $$('.fill', skillsEl).forEach(function (f, i) { setTimeout(function () { f.style.width = f.getAttribute('data-w') + '%'; }, i * 50); }); }); }
  Site.whenVisible(skillsEl, function () { skShown = true; grow(); });
  skillsEl.addEventListener('mousemove', function (e) {
    var b = e.target.closest('.bar');
    if (!b) return Site.hideTip();
    var s = SKILLS[+b.getAttribute('data-i')];
    Site.tip('<b>' + esc(L(s.k)) + '</b>' + s.v.map(function (x) { return esc(L(x)); }).join(', '), e.clientX, e.clientY);
  });
  skillsEl.addEventListener('mouseleave', Site.hideTip);

  // ── Projects per year ───────────────────────────────────────────────
  var colsEl = $('#cols');
  function renderCols() {
    var y0 = 2019, y1 = Math.floor(Site.NOW / 12), html = '';
    for (var y = y0; y <= y1; y++) {
      var list = PROJECTS.filter(function (p) { return Math.floor(Site.ym(p.from) / 12) === y; });
      html += '<div class="col" data-y="' + y + '"><b>' + (list.length || '') + '</b><div class="st">' + list.map(function () { return '<i></i>'; }).join('') + '</div><span>’' + String(y).slice(2) + '</span></div>';
    }
    colsEl.innerHTML = html;
    Site.whenVisible(colsEl, function () {
      $$('.st i', colsEl).forEach(function (c, i) { setTimeout(function () { c.classList.add('on'); }, Site.reduce ? 0 : i * 60); });
    });
  }
  colsEl.addEventListener('mousemove', function (e) {
    var c = e.target.closest('.col');
    if (!c) return Site.hideTip();
    var y = +c.getAttribute('data-y');
    var names = PROJECTS.filter(function (p) { return Math.floor(Site.ym(p.from) / 12) === y; }).map(function (p) { return esc(L(p.name)); });
    Site.tip('<b>' + y + '</b>' + (names.join('<br>') || '—'), e.clientX, e.clientY);
  });
  colsEl.addEventListener('mouseleave', Site.hideTip);

  // ── Waffle ──────────────────────────────────────────────────────────
  var waf = $('#waf'), wleg = $('#wleg'), focus = null;
  function renderWaffle() {
    var dm = {};
    DOMAINS.forEach(function (d) { dm[d.id] = 0; });
    ROLES.forEach(function (r) { Object.keys(r.mix).forEach(function (k) { dm[k] += r.mix[k] * rm(r); }); });
    var cells = [];
    DOMAINS.forEach(function (d) { for (var i = 0; i < Math.round(dm[d.id]); i++) cells.push(d); });
    var total = Math.ceil(cells.length / 12) * 12, html = '';
    for (var i = 0; i < total; i++) html += '<i data-d="' + (cells[i] ? cells[i].id : '') + '"></i>';
    waf.innerHTML = html;
    Site.whenVisible(waf, function () {
      $$('i', waf).forEach(function (c, i) {
        var d = cells[i];
        if (!d) return;
        setTimeout(function () { c.style.background = d.c; }, Site.reduce ? 0 : i * 10);
      });
    });
    wleg.innerHTML = DOMAINS.map(function (d) {
      return '<button type="button" data-d="' + d.id + '" style="--dc:' + d.c + '" aria-pressed="false"><i></i>' + esc(L(d.name)) + ' · ' + Math.round(dm[d.id]) + (Site.lang() === 'en' ? 'mo' : 'm') + '</button>';
    }).join('');
    paintWaffle();
  }
  function paintWaffle() {
    waf.classList.toggle('focus', !!focus);
    $$('i', waf).forEach(function (c) { c.classList.toggle('f', c.getAttribute('data-d') === focus); });
    $$('button', wleg).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-d') === focus ? 'true' : 'false'); });
  }
  wleg.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    focus = focus === b.getAttribute('data-d') ? null : b.getAttribute('data-d');
    paintWaffle();
  });

  // ── Languages ───────────────────────────────────────────────────────
  function renderLangs() {
    $$('.lvl').forEach(function (el) {
      var v = +el.getAttribute('data-v');
      el.innerHTML = [0, 1, 2, 3, 4, 5].map(function (i) {
        var f = Math.max(0, Math.min(1, v - i));
        return '<i style="--i:' + i + ';--f:' + f + '"></i>';
      }).join('');
      Site.whenVisible(el, function () { $$('i', el).forEach(function (c) { if (parseFloat(c.style.getPropertyValue('--f')) > 0) c.classList.add('on'); }); });
    });
  }

  // ── Bases map ───────────────────────────────────────────────────────
  var map = $('#map'), mapRaf = 0;
  function haversine(a, b) {
    var R = 6371, r = Math.PI / 180;
    var dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  var mapZ = { cur: 0, from: 0, to: 0, t0: 0 };
  $$('#mapSw [data-z]').forEach(function (b) {
    b.addEventListener('click', function () {
      var to = +b.getAttribute('data-z');
      if (to === mapZ.to) return;
      mapZ.from = mapZ.cur; mapZ.to = to; mapZ.t0 = performance.now();
      $$('#mapSw [data-z]').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      mapKm();
      if (Site.reduce) drawMap();
    });
  });
  function mapKm() {
    var en = Site.lang() === 'en', loc = en ? 'en-GB' : 'it-IT';
    if (mapZ.to) {
      var far = Math.round(Math.max.apply(null, SECONDARY.map(function (s) { return haversine(CITIES[0], s); })));
      $('#kmL').textContent = en ? 'Asti + ' + SECONDARY.length + ' secondary bases' : 'Asti + ' + SECONDARY.length + ' basi secondarie';
      $('#km').textContent = (en ? 'Up to ' : 'Fino a ') + far.toLocaleString(loc) + ' km';
    } else {
      $('#kmL').textContent = 'Asti → ' + L(CITIES[1].n);
      $('#km').textContent = Math.round(haversine(CITIES[0], CITIES[1])).toLocaleString(loc) + ' km';
    }
  }

  function drawMap() {
    cancelAnimationFrame(mapRaf);
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = map.clientWidth, h = map.clientHeight;
    if (!w) return;
    map.width = w * dpr; map.height = h * dpr;
    var c = map.getContext('2d'), cs = 7, narrow = w < 420, GAP = 3;
    var EU = { lat0: 42.5, lat1: 58, lon0: 3, lon1: 18 }, IT = { lat0: 43.72, lat1: 46.82, lon0: 6.9, lon1: 10.75 };
    var ink = cssv('--ink'), acc = cssv('--accent'), tone = cssv('--tone-2'), ink2 = cssv('--ink-2');
    var en = Site.lang() === 'en', km = Math.round(haversine(CITIES[0], CITIES[1])).toLocaleString(en ? 'en-GB' : 'it-IT') + ' km';
    map.setAttribute('aria-label', 'Asti — ' + L(CITIES[1].n) + '; ' + (en ? 'secondary bases' : 'basi secondarie') + ': ' + SECONDARY.map(function (s) { return L(s.n); }).join(', '));
    $('#mapSw').setAttribute('aria-label', en ? 'Map scale' : 'Scala della mappa');
    mapKm();
    function lerp(a, b, t) { return a + (b - a) * t; }
    function base(p, ts, k, size, label, al) {
      al = al == null ? 1 : al;
      var pulse = Site.reduce ? 0 : (Math.sin(ts / 300 + k * 2) + 1) / 2, s2 = size / 2;
      c.globalAlpha = al; c.fillStyle = acc;
      c.fillRect(p.x - s2, p.y - s2, size, size);
      c.strokeStyle = acc; c.globalAlpha = (0.5 - pulse * 0.4) * al;
      c.strokeRect(p.x - s2 - 4 - pulse * 4, p.y - s2 - 4 - pulse * 4, size + 8 + pulse * 8, size + 8 + pulse * 8);
      c.globalAlpha = al;
      c.fillStyle = ink;
      c.font = '600 12px "Schibsted Grotesk", sans-serif';
      c.fillText(label, p.x + s2 + 9, p.y + 4);
      c.globalAlpha = 1;
    }
    var t0 = 0;
    function frame(ts) {
      if (!t0) t0 = ts;
      if (mapZ.cur !== mapZ.to) {
        var u = Site.reduce ? 1 : Math.min(1, (ts - mapZ.t0) / 700);
        u = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        mapZ.cur = u >= 1 ? mapZ.to : lerp(mapZ.from, mapZ.to, u);
      }
      var z = mapZ.cur, ph = Site.reduce ? 1 : ((ts - t0) / 2600) % 1;
      var bb = { lat0: lerp(EU.lat0, IT.lat0, z), lat1: lerp(EU.lat1, IT.lat1, z), lon0: lerp(EU.lon0, IT.lon0, z), lon1: lerp(EU.lon1, IT.lon1, z) };
      function P(p) { return { x: (p.lon - bb.lon0) / (bb.lon1 - bb.lon0) * w, y: (1 - (p.lat - bb.lat0) / (bb.lat1 - bb.lat0)) * h }; }
      var A = P(CITIES[0]), B = P(CITIES[1]);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      c.fillStyle = tone;
      for (var y = 0; y < h; y += cs) for (var x = 0; x < w; x += cs) c.fillRect(x, y, 2, 2);
      var ra = Math.max(0, 1 - z * 1.6);
      if (ra > 0) {
        var mx = (A.x + B.x) / 2 + 40, my = (A.y + B.y) / 2;
        for (var i = 0; i <= 40; i++) {
          var t = i / 40, on = Math.abs(t - ph) < 0.08;
          var px = (1 - t) * (1 - t) * A.x + 2 * (1 - t) * t * mx + t * t * B.x, py = (1 - t) * (1 - t) * A.y + 2 * (1 - t) * t * my + t * t * B.y;
          c.fillStyle = on ? acc : ink;
          c.globalAlpha = (on ? 1 : 0.35) * ra;
          c.fillRect(Math.round(px / cs) * cs - 1, Math.round(py / cs) * cs - 1, 4, 4);
        }
        c.globalAlpha = 1;
      }
      var sa = Math.max(0, Math.min(1, (z - 0.35) / 0.3));
      if (sa > 0) {
        var sec = SECONDARY.map(function (s) { var q = P(s); q.s = s.major ? 8 : 6; return q; });
        for (var pass = 0; pass < 4; pass++) {
          for (var b2 = 1; b2 < sec.length; b2++) for (var a2 = 0; a2 < b2; a2++) {
            var qa = sec[a2], qb = sec[b2], need = (qa.s + qb.s) / 2 + GAP, dx = qb.x - qa.x, dy = qb.y - qa.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) >= need) continue;
            if (Math.abs(dy) >= Math.abs(dx)) qb.y = qa.y + (dy < 0 ? -need : need);
            else qb.x = qa.x + (dx < 0 ? -need : need);
          }
        }
        sec.forEach(function (q, k) {
          var n = Math.max(3, Math.round(Math.hypot(q.x - A.x, q.y - A.y) / 6));
          for (var j = 1; j < n; j++) {
            var v = j / n, on = !Site.reduce && Math.abs(((ph + k * 0.17) % 1) - v) < 0.12;
            c.fillStyle = on ? acc : ink; c.globalAlpha = (on ? 0.9 : 0.3) * sa;
            c.fillRect(A.x + (q.x - A.x) * v - 1, A.y + (q.y - A.y) * v - 1, 2, 2);
          }
        });
        var la = Math.max(0, (z - 0.6) / 0.4);
        c.font = '500 11px "Schibsted Grotesk", sans-serif';
        sec.forEach(function (q, k) {
          var s = SECONDARY[k];
          c.globalAlpha = 0.85 * sa; c.strokeStyle = ink; c.lineWidth = 1.2;
          c.strokeRect(Math.round(q.x - q.s / 2) + 0.5, Math.round(q.y - q.s / 2) + 0.5, q.s - 1, q.s - 1);
          c.lineWidth = 1;
          if (la > 0) {
            c.globalAlpha = la; c.fillStyle = ink2; c.textAlign = s.lab[2];
            c.fillText(narrow && s.short ? L(s.short) : L(s.n), q.x + s.lab[0], q.y + s.lab[1]);
          }
        });
        c.textAlign = 'left'; c.globalAlpha = 1;
      }
      base(A, ts, 0, 10, 'Asti');
      if (z < 0.4) base(B, ts, 1, 10, L(CITIES[1].n), 1 - z / 0.4);
      if (z > 0.6) {
        c.globalAlpha = (z - 0.6) / 0.4; c.fillStyle = acc;
        c.beginPath(); c.moveTo(10, 6); c.lineTo(4, 14); c.lineTo(16, 14); c.closePath(); c.fill();
        c.fillStyle = ink; c.font = '600 11px "Schibsted Grotesk", sans-serif';
        c.fillText(L(CITIES[1].n) + ' · ' + km, 22, 15);
        c.globalAlpha = 1;
      }
      if (!Site.reduce || mapZ.cur !== mapZ.to) mapRaf = requestAnimationFrame(frame);
    }
    mapRaf = requestAnimationFrame(frame);
  }

  // ── Morse ───────────────────────────────────────────────────────────
  function morse(el, word) {
    var CODE = { A: '.-', C: '-.-.', D: '-..', H: '....' }, U = 180, steps = [];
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
  var qtCell = $('.qt .cell');
  if (qtCell && !Site.reduce) morse(qtCell, 'CHAD');

  // ── Start ───────────────────────────────────────────────────────────
  renderKpis();
  renderLife(false);
  Site.whenVisible(life, function () { renderLife(true); });
  renderSkills();
  renderCols();
  renderWaffle();
  renderLangs();
  Site.whenVisible(map, drawMap);
  Site.reveal();

  Site.onLang(function () { renderLife(false); renderSkills(); renderCols(); renderWaffle(); drawMap(); });
  window.addEventListener('page:theme', function () { setTimeout(drawMap, 1250); });
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { layoutLife(); drawMap(); }, 150); });
})();
