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

// ── Career page ─────────────────────────────────────────────────────
(function () {
  'use strict';
  var L = Site.L, esc = Site.esc, $ = Site.$, $$ = Site.$$;

  // ── Data ────────────────────────────────────────────────────────────
  var DOMAINS = [
    { id: 'infra', name: { it: 'Infrastruttura & Cloud', en: 'Infrastructure & Cloud' }, c: 'var(--d-infra)' },
    { id: 'sec', name: { it: 'Cybersecurity', en: 'Cybersecurity' }, c: 'var(--d-sec)' },
    { id: 'data', name: { it: 'AI & Data', en: 'AI & Data' }, c: 'var(--d-data)' },
    { id: 'media', name: { it: 'Web & Media', en: 'Web & Media' }, c: 'var(--d-media)' }
  ];

  var ROLES = [
    {
      id: 'vlc2', from: '2026-03', to: '2026-07', org: 'VLC2', url: 'https://www.vlc2.com',
      role: { it: 'Consulente DevOps', en: 'DevOps Consultant' },
      mix: { infra: 1 },
      desc: { it: 'Gestione dell’infrastruttura cloud AWS di clienti importanti, codificata con Terraform per ambienti riproducibili e coerenti; containerizzazione e orchestrazione dei workload con Docker e Kubernetes, amministrazione di server e client Linux con migrazione a release più recenti e piena responsabilità della manutenzione del repository di un progetto.', en: 'Managed AWS cloud infrastructure for major clients and codified it with Terraform for reproducible, consistent environments, containerising and orchestrating workloads with Docker and Kubernetes while administering Linux servers and clients, migrating both to newer releases and taking full ownership of a project repository’s maintenance.' },
      tools: ['AWS', 'Terraform', 'Docker', 'Kubernetes', 'Linux', 'Git']
    },
    {
      id: 'unito', from: '2024-10', to: '2025-08', org: { it: 'Università di Torino', en: 'University of Turin' }, url: 'https://www.unito.it',
      role: { it: 'Data Analyst & Sviluppatore AI', en: 'Data Analyst & AI Developer' },
      mix: { data: 1 },
      desc: { it: 'Progettazione e sviluppo di un modello di machine learning supervisionato custom, applicando l’analisi statistica dei dati per rilevare e mitigare le anomalie nei processi aziendali e ottimizzare i flussi di lavoro sottostanti.', en: 'Designed and developed a custom supervised machine-learning model, applying statistical data analysis to detect and mitigate anomalies in business processes and to optimise the workflows behind them.' },
      tools: ['Python', 'Scikit-Learn', 'NumPy', 'Pm4py', 'Git']
    },
    {
      id: 'opicons', from: '2022-12', to: '2023-08', org: 'OpiCons S.R.L.', url: 'https://opicons.it/consulenza-informatica-asti/',
      role: { it: 'Consulente IT Specializzato', en: 'Specialized IT Consultant' },
      mix: { sec: 0.6, infra: 0.4 },
      desc: { it: 'Cura dell’infrastruttura hardware, software e di rete dei clienti, con hardening tramite Fortinet e relazioni strette con ogni cliente per garantire il buon andamento di ogni incarico dall’inizio alla fine.', en: 'Looked after clients’ hardware, software and network infrastructure and hardened it with Fortinet, maintaining close client relationships to keep each engagement running smoothly end to end.' },
      tools: ['Fortinet', 'Networking', 'Hardware', 'Windows']
    },
    {
      id: 'caredio', from: '2022-01', to: '2023-08', org: 'CaredioGroup S.R.L.', url: 'https://www.carediogroup.com/',
      role: { it: 'Specialista IT Esterno', en: 'External IT Specialist' },
      mix: { infra: 0.5, sec: 0.5 },
      desc: { it: 'Gestione di hardware e software in ambienti di magazzino e ufficio; progettazione, realizzazione e manutenzione della rete che li collega, con forte attenzione alla cybersecurity e alla sicurezza hardware per proteggere l’operatività quotidiana.', en: 'Managed hardware and software across warehouse and office environments and designed, built and maintained the network connecting them, with a strong focus on cybersecurity and hardware security to protect day-to-day operations.' },
      tools: ['Networking', 'Hardware', 'Windows', 'Linux']
    },
    {
      id: 'dedalus', from: '2021-06', to: '2022-12', org: 'Dedalus Piemonte', url: 'https://www.dedalus.com/italy/it/',
      role: { it: 'Tecnico IT', en: 'IT Technician' },
      mix: { infra: 0.6, sec: 0.4 },
      desc: { it: 'Mantenimento in esercizio dell’infrastruttura critica hardware, software e di rete dei sistemi sanitari in tempo reale dei due ospedali astigiani (Asti e Nizza Monferrato), dell’ASL di Asti e delle case della salute e presidi sanitari distrettuali della provincia, rafforzando la cybersecurity della sanità pubblica e mitigando bug critici e violazioni di sicurezza a tutela dei servizi essenziali.', en: 'Kept critical hardware, software and network infrastructure running for real-time healthcare systems across Asti’s two hospitals (Asti and Nizza Monferrato), the local health authority (ASL di Asti) and the community health houses and district health posts throughout the province, hardening public healthcare cybersecurity and mitigating critical bugs and security breaches to safeguard essential services.' },
      tools: ['Networking', 'Hardware', 'Windows', 'Linux']
    },
    {
      id: 'perrone', from: '2020-04', to: '2021-05', org: 'Perrone Informatica', url: 'https://perroneinformatica.com/',
      role: { it: 'Social Media Manager', en: 'Social Media Manager' },
      mix: { media: 1 },
      desc: { it: 'Progettazione e realizzazione del sito web aziendale e gestione della presenza social, con editing di contenuti video e foto e definizione della brand identity per rafforzare la reputazione online dell’azienda.', en: 'Designed and built the company website and ran its social presence, editing video and photo content and shaping brand identity to strengthen the company’s online reputation.' },
      tools: ['Web', 'Photoshop', 'Sony Vegas', 'Social Media']
    }
  ];

  var EDU = [
    { from: '2015-09', to: '2020-07', name: { it: 'Diploma · I.T.I.S. A. Artom', en: 'Diploma · I.T.I.S. A. Artom' } },
    { from: '2020-09', to: '2025-07', name: { it: 'Laurea Triennale · Università di Torino', en: 'BSc · University of Turin' } },
    { from: '2026-08', to: null, name: { it: 'Laurea Magistrale · IT University of Copenhagen', en: 'MSc · IT University of Copenhagen' } }
  ];

  // ── State and helpers ───────────────────────────────────────────────
  var state = { sel: 'vlc2', dom: null, tool: null };
  var LO = 2019 * 12 + 6, HI = Site.NOW + 4, W = HI - LO;

  function domById(id) { for (var i = 0; i < DOMAINS.length; i++) if (DOMAINS[i].id === id) return DOMAINS[i]; }
  function roleById(id) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i].id === id) return ROLES[i]; }
  function mainDom(r) { var best = null; Object.keys(r.mix).forEach(function (k) { if (!best || r.mix[k] > r.mix[best]) best = k; }); return best; }
  function rmonths(r) { return Site.months(r.from, r.to); }
  function span(r) { return Site.fmtYM(r.from) + ' — ' + Site.fmtYM(r.to); }
  function lit(r) { return (!state.dom || (state.dom !== 'edu' && r.mix[state.dom])) && (!state.tool || r.tools.indexOf(state.tool) >= 0); }

  function unionMonths() {
    var set = {};
    ROLES.forEach(function (r) { for (var m = Site.ym(r.from); m <= Site.ym(r.to); m++) set[m] = 1; });
    return Object.keys(set).length;
  }
  function allTools() {
    var t = {};
    ROLES.forEach(function (r) { r.tools.forEach(function (x) { t[x] = (t[x] || 0) + rmonths(r); }); });
    return t;
  }

  // ── KPIs ────────────────────────────────────────────────────────────
  function renderKpis() {
    var vals = [unionMonths() / 12, ROLES.length, ROLES.length, Object.keys(allTools()).length];
    $$('.kpi b').forEach(function (b, i) {
      Site.whenVisible(b, function () { Site.countUp(b, vals[i], { dec: i === 0 ? 1 : 0 }); });
    });
  }

  // ── Domain chips ────────────────────────────────────────────────────
  var dchips = $('#dchips');
  function renderChips() {
    dchips.innerHTML = '<button type="button" class="chip" data-d="" aria-pressed="' + (!state.dom) + '">' + (Site.lang() === 'en' ? 'All' : 'Tutti') + '</button>' +
      DOMAINS.map(function (d) {
        return '<button type="button" class="chip" data-d="' + d.id + '" style="--dc:' + d.c + '" aria-pressed="' + (state.dom === d.id) + '"><i></i>' + esc(L(d.name)) + '</button>';
      }).join('');
  }
  dchips.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    setDom(b.getAttribute('data-d') || null);
  });
  function setDom(d) {
    state.dom = d;
    renderChips(); paintGantt(); paintWaffle(); renderLegend();
    if (d && !lit(roleById(state.sel))) {
      var first = ROLES.filter(lit)[0];
      if (first) select(first.id);
    }
  }

  // ── Timeline ────────────────────────────────────────────────────────
  var gantt = $('#gantt');
  function pct(m) { return (m - LO) / W * 100; }
  function renderGantt(animate) {
    var html = '<div class="g-axis" aria-hidden="true"></div>';
    html += '<div class="g-row edu"><div class="k"><b>' + (Site.lang() === 'en' ? 'Education' : 'Formazione') + '</b></div><div class="g-lane">';
    EDU.forEach(function (e) {
      var a = Math.max(LO, Site.ym(e.from)), b = Site.ym(e.to) + 1;
      html += '<span class="g-bar edu" data-edu="' + EDU.indexOf(e) + '" style="--d:0;left:' + pct(a) + '%;width:' + (pct(b) - pct(a)) + '%"></span>';
    });
    html += '</div></div>';
    ROLES.slice().reverse().forEach(function (r, i) {
      var a = Site.ym(r.from), b = Site.ym(r.to) + 1;
      var org = L(r.org);
      html += '<div class="g-row"><div class="k"><b>' + esc(org) + '</b>' + esc(L(r.role)) + '</div><div class="g-lane">' +
        '<button type="button" class="g-bar" data-id="' + r.id + '" style="--d:' + (i + 1) + ';--c:' + domById(mainDom(r)).c + ';left:' + pct(a) + '%;width:' + (pct(b) - pct(a)) + '%" aria-label="' +
        esc(L(r.role) + ', ' + org + ', ' + span(r)) + '"></button></div></div>';
    });
    html += '<div class="g-now" data-l="' + (Site.lang() === 'en' ? 'now' : 'oggi') + '"></div>';
    gantt.innerHTML = html;
    layoutGantt();
    paintGantt();
    if (animate) { gantt.classList.remove('anim'); void gantt.offsetWidth; gantt.classList.add('anim'); }
  }
  function layoutGantt() {
    var lane = $('.g-lane', gantt);
    if (!lane) return;
    var lw = lane.clientWidth, off = lane.getBoundingClientRect().left - gantt.getBoundingClientRect().left;
    gantt.style.setProperty('--mw', Math.max(3, lw / W) + 'px');
    var axis = $('.g-axis', gantt);
    axis.style.left = off + 'px';
    var html = '';
    for (var y = 2020; y * 12 <= HI; y++) html += '<span style="left:' + pct(y * 12) + '%">' + y + '</span>';
    axis.innerHTML = html;
    $('.g-now', gantt).style.left = (off + lw * pct(Site.NOW + 1) / 100) + 'px';
  }
  function paintGantt() {
    $$('.g-bar[data-id]', gantt).forEach(function (b) {
      var r = roleById(b.getAttribute('data-id'));
      b.classList.toggle('dim', !lit(r));
      b.classList.toggle('sel', r.id === state.sel);
    });
  }
  gantt.addEventListener('click', function (e) {
    var b = e.target.closest('.g-bar[data-id]');
    if (b) select(b.getAttribute('data-id'));
  });
  gantt.addEventListener('mousemove', function (e) {
    var b = e.target.closest('.g-bar');
    if (!b) return Site.hideTip();
    if (b.hasAttribute('data-edu')) {
      var ed = EDU[+b.getAttribute('data-edu')];
      return Site.tip('<b>' + esc(L(ed.name)) + '</b>' + esc(Site.fmtYM(ed.from) + ' — ' + Site.fmtYM(ed.to)), e.clientX, e.clientY);
    }
    var r = roleById(b.getAttribute('data-id'));
    Site.tip('<b>' + esc(L(r.role)) + '</b>' + esc(L(r.org)) + ' · ' + esc(Site.dur(rmonths(r))), e.clientX, e.clientY);
  });
  gantt.addEventListener('mouseleave', Site.hideTip);
  gantt.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? 1 : -1, true);
  });

  // ── Role detail ─────────────────────────────────────────────────────
  var detail = $('#detail');
  function select(id) {
    state.sel = id;
    paintGantt();
    renderDetail(true);
  }
  function step(dir, focus) {
    var i = ROLES.map(function (r) { return r.id; }).indexOf(state.sel);
    var n = (i + dir + ROLES.length) % ROLES.length;
    select(ROLES[n].id);
    if (focus) { var b = $('.g-bar[data-id="' + ROLES[n].id + '"]', gantt); if (b) b.focus(); }
  }
  function renderDetail(anim) {
    var r = roleById(state.sel), en = Site.lang() === 'en';
    detail.innerHTML =
      '<div class="when"><span>' + esc(span(r)) + '</span><span>' + esc(Site.dur(rmonths(r))) + '</span></div>' +
      '<h3>' + esc(L(r.role)) + '</h3>' +
      '<p class="org"><a class="tl" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(L(r.org)) + ' ↗</a></p>' +
      '<div class="mix" aria-hidden="true">' + DOMAINS.filter(function (d) { return r.mix[d.id]; }).map(function (d) {
        return '<span style="--dc:' + d.c + ';flex-grow:' + r.mix[d.id] + '"></span>';
      }).join('') + '</div>' +
      '<p class="desc" style="margin-top:8px;font-size:13px;color:var(--muted)">' + DOMAINS.filter(function (d) { return r.mix[d.id]; }).map(function (d) {
        return esc(L(d.name)) + ' ' + Math.round(r.mix[d.id] * 100) + '%';
      }).join(' · ') + '</p>' +
      '<p class="desc">' + esc(L(r.desc)) + '</p>' +
      '<div class="tags">' + r.tools.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
      '<div class="nav"><button type="button" data-step="1" aria-label="' + (en ? 'Previous role' : 'Ruolo precedente') + '">←</button>' +
      '<button type="button" data-step="-1" aria-label="' + (en ? 'Next role' : 'Ruolo successivo') + '">→</button></div>';
    if (anim && !Site.reduce) { detail.classList.remove('swap'); void detail.offsetWidth; detail.classList.add('swap'); }
  }
  detail.addEventListener('click', function (e) {
    var b = e.target.closest('[data-step]');
    if (b) step(+b.getAttribute('data-step'), false);
  });

  // ── Months waffle ───────────────────────────────────────────────────
  var waffle = $('#waffle'), legend = $('#legend'), cells = [];
  var GROUPS = [{ id: 'edu', name: { it: 'Formazione', en: 'Education' }, c: 'var(--ink)' }].concat(DOMAINS);
  function groupById(id) { for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].id === id) return GROUPS[i]; }
  function domMonths() {
    var out = {};
    GROUPS.forEach(function (d) { out[d.id] = 0; });
    EDU.forEach(function (e) { out.edu += Site.months(e.from, e.to); });
    ROLES.forEach(function (r) { Object.keys(r.mix).forEach(function (k) { out[k] += r.mix[k] * rmonths(r); }); });
    Object.keys(out).forEach(function (k) { out[k] = Math.round(out[k]); });
    return out;
  }
  function renderWaffle() {
    var dm = domMonths(), html = '';
    cells = [];
    GROUPS.forEach(function (d) { for (var i = 0; i < dm[d.id]; i++) cells.push(d.id); });
    var total = Math.ceil(cells.length / 24) * 24;
    for (var i = 0; i < total; i++) html += '<i data-d="' + (cells[i] || '') + '"' + (cells[i] ? ' style="--dc:' + groupById(cells[i]).c + '"' : '') + '></i>';
    waffle.innerHTML = html;
    Site.whenVisible(waffle, function () {
      $$('i', waffle).forEach(function (c, i) {
        if (!c.getAttribute('data-d')) return;
        if (Site.reduce) c.classList.add('on'); else setTimeout(function () { c.classList.add('on'); }, i * 4);
      });
    });
    paintWaffle();
  }
  function paintWaffle() {
    waffle.classList.toggle('focus', !!state.dom);
    $$('i', waffle).forEach(function (c) { c.classList.toggle('f', !!state.dom && c.getAttribute('data-d') === state.dom); });
  }
  function renderLegend() {
    var dm = domMonths();
    legend.innerHTML = GROUPS.map(function (d) {
      return '<li><button type="button" data-d="' + d.id + '" style="--dc:' + d.c + '" aria-pressed="' + (state.dom === d.id) + '"><i></i><span>' + esc(L(d.name)) + '</span><span class="v">' + esc(Site.dur(dm[d.id])) + '</span></button></li>';
    }).join('');
  }
  legend.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) setDom(state.dom === b.getAttribute('data-d') ? null : b.getAttribute('data-d'));
  });
  waffle.addEventListener('mousemove', function (e) {
    var c = e.target.closest('i');
    if (!c || !c.getAttribute('data-d')) return Site.hideTip();
    var d = groupById(c.getAttribute('data-d'));
    Site.tip('<b>' + esc(L(d.name)) + '</b>' + (Site.lang() === 'en' ? '1 square = 1 month' : '1 quadrato = 1 mese'), e.clientX, e.clientY);
  });
  waffle.addEventListener('mouseleave', Site.hideTip);

  // ── Tools ───────────────────────────────────────────────────────────
  var toolsEl = $('#tools'), toolsShown = false;
  function renderTools() {
    var t = allTools();
    var rows = Object.keys(t).map(function (k) { return [k, t[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); });
    var max = rows[0][1];
    toolsEl.innerHTML = rows.map(function (r) {
      return '<button type="button" class="bar" data-t="' + esc(r[0]) + '"><span class="k">' + esc(r[0]) + '</span><span class="track"><span class="fill" data-w="' +
        (r[1] / max * 100) + '"></span></span><span class="v">' + r[1] + (Site.lang() === 'en' ? 'mo' : 'm') + '</span></button>';
    }).join('');
    if (toolsShown) growTools();
  }
  function growTools() {
    requestAnimationFrame(function () { $$('.fill', toolsEl).forEach(function (f, i) { setTimeout(function () { f.style.width = f.getAttribute('data-w') + '%'; }, i * 35); }); });
  }
  Site.whenVisible(toolsEl, function () { toolsShown = true; growTools(); });
  function toolHover(t) {
    state.tool = t;
    paintGantt();
    $$('.bar', toolsEl).forEach(function (b) { b.classList.toggle('hi', b.getAttribute('data-t') === t); });
    var names = t ? ROLES.filter(function (r) { return r.tools.indexOf(t) >= 0; }).map(function (r) { return L(r.org); }) : [];
    $('#toolNote').textContent = t ? t + ' → ' + names.join(', ') : $('#toolNote').getAttribute('data-def-' + Site.lang());
  }
  toolsEl.addEventListener('mouseover', function (e) { var b = e.target.closest('.bar'); if (b) toolHover(b.getAttribute('data-t')); });
  toolsEl.addEventListener('focusin', function (e) { var b = e.target.closest('.bar'); if (b) toolHover(b.getAttribute('data-t')); });
  toolsEl.addEventListener('mouseleave', function () { toolHover(null); });
  toolsEl.addEventListener('focusout', function () { toolHover(null); });

  // ── Start ───────────────────────────────────────────────────────────
  renderKpis();
  renderChips();
  renderGantt(false);
  Site.whenVisible(gantt, function () { renderGantt(true); });
  renderDetail(false);
  renderWaffle();
  renderLegend();
  renderTools();
  toolHover(null);
  Site.reveal();

  Site.onLang(function () { renderChips(); renderGantt(false); renderDetail(false); renderLegend(); renderTools(); toolHover(null); });
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(layoutGantt, 120); });
})();
