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

// ── Projects page ───────────────────────────────────────────────────
(function () {
  'use strict';
  var L = Site.L, esc = Site.esc, $ = Site.$, $$ = Site.$$;

  // ── Data ────────────────────────────────────────────────────────────
  var CATS = [
    { id: 'ai', name: { it: 'AI & Data', en: 'AI & Data' } },
    { id: 'web', name: { it: 'Web & App', en: 'Web & App' } },
    { id: 'tools', name: { it: 'Tool & Automazione', en: 'Tools & Automation' } },
    { id: 'research', name: { it: 'Ricerca & Accademia', en: 'Research & Academia' } }
  ];

  var PROJECTS = [
    {
      id: 'thesis', cat: 'ai', from: '2024-10', to: '2025-07',
      name: { it: 'Anomalie nei processi aziendali', en: 'Business-process anomalies' },
      kind: { it: 'Tesi triennale · Università di Torino', en: 'BSc thesis · University of Turin' },
      sum: { it: 'Modello di apprendimento supervisionato che trova e spiega le anomalie nei processi aziendali.', en: 'A supervised learning model that finds and explains anomalies in business processes.' },
      body: { it: 'Addestramento di un modello di apprendimento supervisionato per identificare, analizzare e comprendere le anomalie nei processi aziendali, così da mitigarle e ottimizzare i processi esistenti aumentandone l’efficienza.', en: 'Training a supervised learning model to identify, analyse and understand anomalies in business processes, in order to mitigate them and optimise existing processes, increasing their efficiency.' },
      points: [
        { it: 'Process mining sui log degli eventi con Pm4py', en: 'Process mining on event logs with Pm4py' },
        { it: 'Analisi statistica dei dati per isolare i casi anomali', en: 'Statistical data analysis to isolate anomalous cases' },
        { it: 'Modello supervisionato custom con Scikit-Learn', en: 'Custom supervised model with Scikit-Learn' }
      ],
      stack: ['Python', 'Scikit-Learn', 'Pm4py', 'NumPy', 'Process Mining']
    },
    {
      id: 'mail', cat: 'research', from: '2025-01', to: '2025-02', url: 'https://github.com/LucaDLC/MailService',
      name: { it: 'MailService', en: 'MailService' },
      kind: { it: 'Progetto d’esame · Programmazione III, Università di Torino', en: 'Exam project · Programming III, University of Turin' },
      sum: { it: 'Servizio di posta client-server in Java: login, invio, rispondi, rispondi a tutti e inoltra.', en: 'A client-server mail service in Java: login, send, reply, reply-all and forward.' },
      body: { it: 'Sistema di posta elettronica client-server scritto in Java con interfacce JavaFX. Il client, dopo il login, permette di inviare email, rispondere, rispondere a tutti e inoltrare; il server gestisce gli utenti registrati, salva e rimuove le email e risponde alle richieste di più client in contemporanea.', en: 'A client-server email system written in Java with JavaFX interfaces. After login, the client can send, reply, reply-all and forward emails; the server manages registered users, stores and removes emails and serves requests from several clients at the same time.' },
      points: [
        { it: 'Architettura MVC con pattern Observer-Observable, lato client e server', en: 'MVC architecture with the Observer-Observable pattern, on client and server' },
        { it: 'Comunicazione client-server via socket', en: 'Client-server communication over sockets' },
        { it: 'Thread e thread pool per servire più client insieme', en: 'Threads and thread pools to serve several clients at once' },
        { it: 'Lock e strutture sincronizzate sull’archivio delle email', en: 'Locks and synchronised structures on the email store' }
      ],
      stack: ['Java', 'JavaFX', 'Sockets', 'Concurrency', 'MVC']
    },
    {
      id: 'paket', cat: 'web', from: '2025-02', to: null,
      name: { it: 'PaketCare', en: 'PaketCare' },
      kind: { it: 'Progetto di gruppo · Croce Rossa Italiana, Asti', en: 'Team project · Italian Red Cross, Asti' },
      sum: { it: 'Gestione dei pacchi alimentari: meno sprechi, dosi regolari, meno burocrazia.', en: 'Food-parcel management: less waste, regular portions, less paperwork.' },
      body: { it: 'Sistema di gestione dei pacchi alimentari nato con la Croce Rossa Italiana di Asti, per ridurre ogni tipo di spreco, regolarizzare le dosi distribuite e semplificare il lavoro degli operatori in distribuzione e degli amministratori nella gestione burocratica.', en: 'A food-parcel management system built with the Italian Red Cross in Asti, to reduce every kind of waste, standardise the distributed portions and simplify the work of operators during distribution and of administrators handling the paperwork.' },
      points: [
        { it: 'Backend REST in Java con Spring Boot e JPA', en: 'REST backend in Java with Spring Boot and JPA' },
        { it: 'Web app React per gli amministratori', en: 'React web app for administrators' },
        { it: 'App mobile React Native / Expo per gli operatori', en: 'React Native / Expo mobile app for operators' },
        { it: 'Ambiente completo con Docker Compose', en: 'Full environment with Docker Compose' }
      ],
      stack: ['Java', 'Spring Boot', 'React', 'React Native', 'Expo', 'Docker', 'SQL']
    },
    {
      id: 'tritaly', cat: 'web', from: '2026-02', to: null,
      name: { it: 'Tritaly', en: 'Tritaly' },
      kind: { it: 'Sito per una squadra di triathlon', en: 'Website for a triathlon team' },
      sum: { it: 'Sito veloce e aggressivo per il Tritaly Triathlon Team, con feed social dal backend.', en: 'A fast, bold website for the Tritaly Triathlon Team, with a social feed from the backend.' },
      body: { it: 'Sito del Tritaly Triathlon Team: frontend Next.js con Tailwind, backend FastAPI che integra il feed Facebook. Il frontend continua a funzionare anche con il backend offline grazie a una modalità demo.', en: 'Website for the Tritaly Triathlon Team: a Next.js frontend with Tailwind and a FastAPI backend that integrates the Facebook feed. The frontend keeps working even with the backend offline, thanks to a demo mode.' },
      points: [
        { it: 'Next.js 15 + Tailwind CSS v4', en: 'Next.js 15 + Tailwind CSS v4' },
        { it: 'API FastAPI per l’integrazione del feed', en: 'FastAPI service for feed integration' },
        { it: 'Architettura resiliente: modalità demo senza backend', en: 'Resilient architecture: demo mode without backend' }
      ],
      stack: ['Next.js', 'Tailwind', 'TypeScript', 'FastAPI', 'Python', 'Docker', 'SQL']
    },
    {
      id: 'kitdroid', cat: 'tools', from: '2026-10', to: '2026-10',
      name: { it: 'KitDroid', en: 'KitDroid' },
      kind: { it: 'Tool open source per Windows', en: 'Open-source Windows tool' },
      sum: { it: 'Doppio clic su un .apk e l’app è installata in Windows Subsystem for Android.', en: 'Double-click an .apk and the app is installed in Windows Subsystem for Android.' },
      body: { it: 'Installer a doppio clic per APK su Windows: una finestra di conferma con icona, nome, versione, dimensione e Android minimo, poi l’installazione via ADB in WSA. Un solo script prepara tutto, per utente, riproducibile su qualsiasi PC Windows 11.', en: 'A double-click APK installer for Windows: a confirmation dialog with icon, name, version, size and minimum Android, then install through ADB into WSA. One script sets everything up, per user, reproducible on any Windows 11 PC.' },
      points: [
        { it: 'Messaggi chiari per gli errori comuni (architettura, firma, downgrade, spazio)', en: 'Clear messages for common failures (architecture, signature, downgrade, space)' },
        { it: 'Icone reali delle app in Esplora file, in ogni vista', en: 'Real app icons in File Explorer, in every view' },
        { it: 'Setup e disinstallazione con un solo comando', en: 'One-command setup and uninstall' }
      ],
      stack: ['PowerShell', 'ADB', 'Android', 'Windows']
    },
    {
      id: 'ostwalker', cat: 'tools', from: '2026-08', to: '2026-10',
      name: { it: 'OstWalker', en: 'OstWalker' },
      kind: { it: 'Lettore musicale context-aware', en: 'Context-aware music player' },
      sum: { it: 'La colonna sonora cambia in base a dove sei e a quanto vai veloce.', en: 'The soundtrack changes with where you are and how fast you move.' },
      body: { it: 'Lettore musicale per Linux pensato per una scheda da portare addosso, con GPS e cuffie Bluetooth: sceglie la traccia in base al quartiere, alla via e alla velocità, e ha tracce dedicate ai luoghi speciali. Ogni traccia resta in loop finché la condizione che l’ha attivata resta vera.', en: 'A Linux music player for a wearable board with GPS and Bluetooth headphones: it picks the track from the neighbourhood, the street and your speed, with dedicated tracks for special places. Each track loops while the condition that triggered it holds.' },
      points: [
        { it: 'Mappa dei quartieri e delle vie da OpenStreetMap', en: 'Neighbourhood and street map from OpenStreetMap' },
        { it: 'Classificazione delle tracce per contesto', en: 'Context-based track classification' },
        { it: 'Pensato per single-board computer con GPS', en: 'Designed for single-board computers with GPS' }
      ],
      stack: ['Python', 'Linux', 'GPS', 'OpenStreetMap']
    },
    {
      id: 'atlas', cat: 'tools', from: '2026-10', to: null,
      name: { it: 'Atlas', en: 'Atlas' },
      kind: { it: 'Atlanti di studio · Laurea Magistrale ITU', en: 'Study atlases · MSc ITU' },
      sum: { it: 'Un sito statico per ogni corso: concetti, passo dopo passo, con colori che seguono i simboli.', en: 'A static site for every course: concepts step by step, with colours that follow each symbol.' },
      body: { it: 'Raccolta di atlanti di studio per i corsi della Laurea Magistrale all’IT University of Copenhagen (Advanced Programming, Algorithm Design, Machine Learning, Concurrent & Parallel Programming), con un motore comune e traduzioni.', en: 'A collection of study atlases for the MSc courses at the IT University of Copenhagen (Advanced Programming, Algorithm Design, Machine Learning, Concurrent & Parallel Programming), with a shared engine and translations.' },
      points: [
        { it: 'Un atlante per materia, stessa struttura', en: 'One atlas per course, same structure' },
        { it: 'Spiegazioni un passo alla volta', en: 'Step-by-step explanations' }
      ],
      stack: ['HTML', 'CSS', 'JavaScript']
    },
    {
      id: 'redscare', cat: 'research', from: '2026-11', to: null,
      name: { it: 'Red Scare', en: 'Red Scare' },
      kind: { it: 'Progetto di gruppo · Algorithm Design, ITU', en: 'Group project · Algorithm Design, ITU' },
      sum: { it: 'Problemi su grafi con vertici rossi: modellazione, algoritmi e analisi sulle istanze date.', en: 'Graph problems with red vertices: modelling, algorithms and analysis on the given instances.' },
      body: { it: 'Progetto di gruppo del corso di Algorithm Design all’ITU: risolvere le varianti del problema Red Scare su grafi con vertici rossi, eseguendo le soluzioni su tutte le istanze e analizzandone i risultati.', en: 'Group project for the Algorithm Design course at ITU: solving the Red Scare problem variants on graphs with red vertices, running the solutions on every instance and analysing the results.' },
      points: [
        { it: 'Una soluzione per ogni variante del problema', en: 'One solution per problem variant' },
        { it: 'Esecuzione automatica su tutte le istanze', en: 'Automatic runs on every instance' }
      ],
      stack: ['Python', 'Graph Algorithms']
    },
    {
      id: 'skills', cat: 'ai', from: '2026-11', to: null,
      name: { it: 'Repertorio Skill', en: 'Skill Repertoire' },
      kind: { it: 'Skill per agenti AI', en: 'Skills for AI agents' },
      sum: { it: 'Pacchetti di skill per agenti AI: design, legale, sicurezza, pianificazione e altro.', en: 'Skill packs for AI agents: design, legal, security, planning and more.' },
      body: { it: 'Un repertorio di skill installabili per agenti di coding AI, divise per dominio: design, legale, orchestrazione, pianificazione, reverse engineering e sicurezza.', en: 'A repertoire of installable skills for AI coding agents, split by domain: design, legal, orchestration, planning, reverse engineering and security.' },
      points: [
        { it: 'Sei domini, installazione con un comando', en: 'Six domains, one-command install' }
      ],
      stack: ['AI Agents', 'Batch']
    },
    {
      id: 'site', cat: 'web', from: '2026-01', to: null,
      name: { it: 'Questo sito', en: 'This website' },
      kind: { it: 'Sito personale', en: 'Personal website' },
      sum: { it: 'Il Gioco della Vita di Conway, una sfera-grafo e un tema che cambia tenendo premuto.', en: 'Conway’s Game of Life, a graph sphere and a theme you switch by holding.' },
      body: { it: 'Sito personale scritto a mano, senza framework: Gioco della Vita di Conway interattivo su canvas, una sfera di nodi che diventa interruttore del tema, bilingue IT/EN e tema chiaro/scuro animato.', en: 'A hand-written personal site, no framework: an interactive Conway’s Game of Life on canvas, a node sphere that doubles as the theme switch, bilingual IT/EN and an animated light/dark theme.' },
      points: [
        { it: 'Canvas 2D, zero dipendenze', en: '2D canvas, zero dependencies' },
        { it: 'Animazioni rispettose di prefers-reduced-motion', en: 'Animations that respect prefers-reduced-motion' }
      ],
      stack: ['HTML', 'CSS', 'JavaScript', 'Canvas']
    },
    {
      id: 'design', cat: 'web', from: '2026-06', to: '2026-07',
      name: { it: 'Design Repertoire', en: 'Design Repertoire' },
      kind: { it: 'Ricerca di design', en: 'Design research' },
      sum: { it: 'Studio di siti curati per ricavare direzioni di design riutilizzabili.', en: 'A study of curated sites to extract reusable design directions.' },
      body: { it: 'Analisi di siti e portfolio curati, con una sintesi trasversale delle scelte di composizione, tipografia e palette, da usare come base per progetti web.', en: 'An analysis of curated sites and portfolios, with a cross-site synthesis of composition, typography and palette choices, used as a base for web projects.' },
      points: [
        { it: 'Sintesi trasversale tra i siti studiati', en: 'Cross-site synthesis of the studied sites' }
      ],
      stack: ['Figma', 'HTML', 'CSS']
    },
    {
      id: 'pan', cat: 'research', from: '2019-09', to: '2020-06',
      name: { it: 'Indossabili e Personal Area Network', en: 'Wearables & Personal Area Networks' },
      kind: { it: 'Ricerca finale · I.T.I.S. A. Artom', en: 'Final research · I.T.I.S. A. Artom' },
      sum: { it: 'Dispositivi indossabili in rete personale per la salute: ECG e monitoraggio.', en: 'Wearable devices on a personal network for health: ECG and monitoring.' },
      body: { it: 'Progetto di ricerca finale del diploma: dispositivi indossabili e portatili per migliorare la qualità della vita tramite Personal Area Network, con focus sulle applicazioni sanitarie (ECG, monitoraggio della salute).', en: 'Final diploma research project: wearable and portable devices to improve quality of life through Personal Area Networks, focused on healthcare applications (ECG, health monitoring).' },
      points: [
        { it: 'Reti personali tra dispositivi indossabili', en: 'Personal networks between wearables' },
        { it: 'Casi d’uso sanitari: ECG e parametri vitali', en: 'Healthcare use cases: ECG and vital signs' }
      ],
      stack: ['PAN', 'Wearables', 'Healthcare', 'Networking']
    }
  ];

  // ── State and helpers ───────────────────────────────────────────────
  var state = { cat: 'all', tech: null };

  function catName(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return L(CATS[i].name); return ''; }
  function span(p) { return Site.fmtYM(p.from) + (p.to === p.from ? '' : ' — ' + Site.fmtYM(p.to)); }
  function visible(p) {
    return (state.cat === 'all' || p.cat === state.cat) && (!state.tech || p.stack.indexOf(state.tech) >= 0);
  }

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function cssv(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  // ── Glyphs ──────────────────────────────────────────────────────────
  var glyphs = [];
  function Glyph(cv, id) {
    var g = { cv: cv, id: id, heat: [], cols: 0, rows: 0, raf: 0, hot: false };
    g.size = function () {
      var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
      if (!w) return;
      cv.width = w * dpr; cv.height = h * dpr;
      g.dpr = dpr; g.cell = 6; g.gap = 3;
      g.cols = Math.floor((w + g.gap) / (g.cell + g.gap));
      g.rows = Math.floor((h + g.gap) / (g.cell + g.gap));
      var r = rng(hash(id)), base = [];
      for (var i = 0; i < g.cols * g.rows; i++) {
        var x = i % g.cols, y = Math.floor(i / g.cols);
        var wave = Math.sin(x * 0.35 + (hash(id) % 7)) * 0.5 + 0.5;
        var v = r() < 0.18 + wave * 0.35 * (y / g.rows) ? 1 : 0;
        base.push(v && r() < 0.12 ? 2 : v);
      }
      g.base = base; g.heat = base.map(function () { return 0; });
      g.draw();
    };
    g.draw = function () {
      var c = cv.getContext('2d'), ink = cssv('--ink'), acc = cssv('--accent'), tone = cssv('--tone-2');
      c.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      var busy = false;
      for (var i = 0; i < g.base.length; i++) {
        var x = (i % g.cols) * (g.cell + g.gap), y = Math.floor(i / g.cols) * (g.cell + g.gap);
        var b = g.base[i], h = g.heat[i];
        c.globalAlpha = 1;
        c.fillStyle = tone; c.fillRect(x, y, g.cell, g.cell);
        if (b) { c.globalAlpha = b === 2 ? 1 : .55; c.fillStyle = b === 2 ? acc : ink; c.fillRect(x, y, g.cell, g.cell); }
        if (h > 0.02) { busy = true; c.globalAlpha = h; c.fillStyle = acc; c.fillRect(x, y, g.cell, g.cell); g.heat[i] *= 0.9; }
        else g.heat[i] = 0;
      }
      c.globalAlpha = 1;
      return busy;
    };
    g.tick = function () {
      if (g.hot) for (var k = 0; k < 4; k++) g.heat[Math.floor(Math.random() * g.heat.length)] = 1;
      var busy = g.draw();
      g.raf = (g.hot || busy) ? requestAnimationFrame(g.tick) : 0;
    };
    g.heatOn = function (on) {
      if (Site.reduce) return;
      g.hot = on;
      if (on && !g.raf) g.raf = requestAnimationFrame(g.tick);
    };
    glyphs.push(g);
    return g;
  }

  // ── KPIs ────────────────────────────────────────────────────────────
  function renderKpis() {
    var techs = {}, first = Infinity;
    PROJECTS.forEach(function (p) { p.stack.forEach(function (t) { techs[t] = 1; }); first = Math.min(first, Site.ym(p.from)); });
    var vals = [PROJECTS.length, Object.keys(techs).length, CATS.length, Math.floor(Site.NOW / 12) - Math.floor(first / 12) + 1];
    $$('.kpi b').forEach(function (b, i) {
      b.textContent = '0';
      Site.whenVisible(b, function () { Site.countUp(b, vals[i]); });
    });
  }

  // ── Timeline ────────────────────────────────────────────────────────
  var timeline = $('#ptl');
  function renderTimeline(animate) {
    var lo = 2019 * 12, hi = Site.NOW + 3, W = hi - lo;
    var html = '<div class="ptl-axis" aria-hidden="true">';
    for (var y = 2019; y * 12 <= Site.NOW; y++) {
      html += '<span style="left:' + ((y * 12 - lo) / W * 100) + '%">' + y + '</span>';
    }
    html += '</div>';
    CATS.forEach(function (c) {
      html += '<div class="ptl-row"><div class="k">' + esc(L(c.name)) + '</div><div class="ptl-lane" data-cat="' + c.id + '"></div></div>';
    });
    html += '<div class="ptl-now" data-l="' + (Site.lang() === 'en' ? 'now' : 'oggi') + '" style="left:calc(11rem + (100% - 11rem) * ' + ((Site.NOW - lo + 1) / W) + ')"></div>';
    timeline.innerHTML = html;
    var BAR = 14, GAP = 10, PAD = 14, MIN = 64, d = 0;
    $$('.ptl-lane', timeline).forEach(function (lane) {
      var lw = lane.clientWidth, nowX = (Site.NOW + 1 - lo) / W * lw - 4;
      var items = PROJECTS.filter(function (p) { return p.cat === lane.getAttribute('data-cat'); }).map(function (p) {
        var x0 = (Site.ym(p.from) - lo) / W * lw, x1 = (Site.ym(p.to) + 1 - lo) / W * lw - 2;
        x1 = Math.min(x1, nowX);
        if (x1 - x0 < BAR) { x1 = Math.min(x0 + BAR, nowX); x0 = x1 - BAR; }
        return { p: p, x0: x0, x1: x1 };
      }).sort(function (a, b) { return a.x0 - b.x0; });
      var ends = [];
      items.forEach(function (it) {
        var r = 0;
        while (r < ends.length && it.x0 < ends[r] + 2) r++;
        ends[r] = it.x1;
        it.row = r;
      });
      var n = Math.max(1, ends.length), content = n * BAR + (n - 1) * GAP, h = Math.max(MIN, content + 2 * PAD), off = (h - content) / 2;
      lane.style.height = h + 'px';
      lane.innerHTML = items.map(function (it) {
        var p = it.p;
        return '<button type="button" class="ptl-item' + (p.to ? '' : ' live') + (visible(p) ? '' : ' dim') + '" data-id="' + p.id + '" style="--d:' + (d++) +
          ';left:' + it.x0.toFixed(1) + 'px;width:' + (it.x1 - it.x0).toFixed(1) + 'px;top:' + (off + it.row * (BAR + GAP)) + 'px" aria-label="' + esc(L(p.name)) + ', ' + esc(span(p)) + '"></button>';
      }).join('');
    });
    var nowEl = $('.ptl-now', timeline);
    var labW = getComputedStyle($('.ptl-row', timeline)).gridTemplateColumns.split(' ')[0];
    nowEl.style.left = 'calc(' + labW + ' + (100% - ' + labW + ') * ' + ((Site.NOW - lo + 1) / W) + ')';
    $('.ptl-axis', timeline).style.left = labW;
    timeline.classList.remove('anim');
    if (animate) { void timeline.offsetWidth; timeline.classList.add('anim'); }
  }
  timeline.addEventListener('mousemove', function (e) {
    var b = e.target.closest('.ptl-item');
    if (!b) return Site.hideTip();
    var p = byId(b.getAttribute('data-id'));
    Site.tip('<b>' + esc(L(p.name)) + '</b>' + esc(span(p)) + ' · ' + esc(Site.dur(Site.months(p.from, p.to))), e.clientX, e.clientY);
  });
  timeline.addEventListener('mouseleave', Site.hideTip);
  timeline.addEventListener('click', function (e) {
    var b = e.target.closest('.ptl-item');
    if (b) openDetail(b.getAttribute('data-id'));
  });
  Site.whenVisible(timeline, function () { renderTimeline(true); });

  function byId(id) { for (var i = 0; i < PROJECTS.length; i++) if (PROJECTS[i].id === id) return PROJECTS[i]; }

  // ── Filters ─────────────────────────────────────────────────────────
  var chipsEl = $('#cats');
  function renderChips() {
    var all = [{ id: 'all', name: { it: 'Tutti', en: 'All' } }].concat(CATS);
    chipsEl.innerHTML = all.map(function (c) {
      var n = PROJECTS.filter(function (p) { return c.id === 'all' || p.cat === c.id; }).length;
      return '<button type="button" class="chip" data-cat="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' + esc(L(c.name)) + ' <span class="n">' + n + '</span></button>';
    }).join('');
  }
  chipsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    state.cat = b.getAttribute('data-cat');
    update();
  });

  var pill = $('#stackPill');
  pill.addEventListener('click', function () { state.tech = null; update(); });

  // ── Cards ───────────────────────────────────────────────────────────
  var grid = $('#pgrid');
  function renderCards() {
    glyphs.forEach(function (g) { if (g.raf) cancelAnimationFrame(g.raf); });
    glyphs = [];
    var list = PROJECTS.slice().sort(function (a, b) { return Site.ym(b.from) - Site.ym(a.from); });
    grid.innerHTML = list.map(function (p) {
      return '<button type="button" class="pcard rv" data-id="' + p.id + '">' +
        '<canvas aria-hidden="true"></canvas>' +
        '<div class="top"><span class="cat">' + esc(catName(p.cat)) + '</span><span>' + esc(span(p)) + '</span></div>' +
        '<h3>' + esc(L(p.name)) + '</h3><p>' + esc(L(p.sum)) + '</p>' +
        '<div class="tags">' + p.stack.slice(0, 4).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') +
        (p.stack.length > 4 ? '<span class="tag">+' + (p.stack.length - 4) + '</span>' : '') + '</div>' +
        '<span class="more" aria-hidden="true">↗</span></button>';
    }).join('');
    $$('.pcard', grid).forEach(function (card) {
      var g = Glyph($('canvas', card), card.getAttribute('data-id'));
      card.addEventListener('mouseenter', function () { g.heatOn(true); });
      card.addEventListener('mouseleave', function () { g.heatOn(false); });
      card.addEventListener('focus', function () { g.heatOn(true); });
      card.addEventListener('blur', function () { g.heatOn(false); });
      card.addEventListener('click', function () { openDetail(card.getAttribute('data-id')); });
    });
    requestAnimationFrame(function () { glyphs.forEach(function (g) { g.size(); }); });
    Site.reveal(grid);
    applyFilter();
  }
  function applyFilter() {
    var n = 0;
    $$('.pcard', grid).forEach(function (c) {
      var ok = visible(byId(c.getAttribute('data-id')));
      c.classList.toggle('out', !ok);
      if (ok) { n++; c.classList.add('show'); }
    });
    $('#empty').classList.toggle('on', n === 0);
    $$('.ptl-item', timeline).forEach(function (b) { b.classList.toggle('dim', !visible(byId(b.getAttribute('data-id')))); });
    pill.classList.toggle('on', !!state.tech);
    pill.innerHTML = state.tech ? 'Stack: ' + esc(state.tech) + ' <span aria-hidden="true">×</span>' : '';
    pill.setAttribute('aria-label', state.tech ? (Site.lang() === 'en' ? 'Remove stack filter ' : 'Rimuovi filtro stack ') + state.tech : '');
  }

  // ── Stack bars ──────────────────────────────────────────────────────
  var barsEl = $('#stackBars'), barsShown = false;
  function renderBars() {
    var counts = {};
    PROJECTS.forEach(function (p) {
      if (state.cat !== 'all' && p.cat !== state.cat) return;
      p.stack.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    var rows = Object.keys(counts).map(function (k) { return [k, counts[k]]; })
      .sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); }).slice(0, 12);
    var max = rows.length ? rows[0][1] : 1;
    barsEl.innerHTML = rows.map(function (r) {
      return '<button type="button" class="bar' + (state.tech === r[0] ? ' hi' : '') + '" data-t="' + esc(r[0]) + '" style="border:0;background:none;padding:0;cursor:pointer;text-align:left">' +
        '<span class="k">' + esc(r[0]) + '</span><span class="track"><span class="fill" data-w="' + (r[1] / max * 100) + '"></span></span><span class="v">' + r[1] + '</span></button>';
    }).join('');
    if (barsShown) growBars();
  }
  function growBars() {
    requestAnimationFrame(function () { $$('.fill', barsEl).forEach(function (f, i) { setTimeout(function () { f.style.width = f.getAttribute('data-w') + '%'; }, i * 40); }); });
  }
  Site.whenVisible(barsEl, function () { barsShown = true; growBars(); });
  barsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.bar');
    if (!b) return;
    var t = b.getAttribute('data-t');
    state.tech = state.tech === t ? null : t;
    update();
    if (state.tech) $('#all').scrollIntoView({ behavior: Site.reduce ? 'auto' : 'smooth', block: 'start' });
  });

  // ── Detail dialog ───────────────────────────────────────────────────
  var dlg = $('#pd'), dlgBody = $('#pdBody'), dlgGlyph = null;
  function openDetail(id) {
    var p = byId(id);
    dlgBody.innerHTML = '<canvas aria-hidden="true"></canvas>' +
      '<p class="lab">' + esc(catName(p.cat)) + ' · ' + esc(span(p)) + ' · ' + esc(Site.dur(Site.months(p.from, p.to))) + '</p>' +
      '<h3 class="dot" id="pdTitle">' + esc(L(p.name)) + '</h3><p class="meta">' + esc(L(p.kind)) + (p.url ? ' · <a class="tl" href="' + esc(p.url) + '" target="_blank" rel="noopener">GitHub ↗</a>' : '') + '</p>' +
      '<p>' + esc(L(p.body)) + '</p><ul>' + p.points.map(function (x) { return '<li><span class="cell on"></span>' + esc(L(x)) + '</li>'; }).join('') + '</ul>' +
      '<div class="tags">' + p.stack.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</div>';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    dlgGlyph = Glyph($('canvas', dlgBody), id + '-x');
    dlgGlyph.size();
    dlgGlyph.heatOn(true);
    setTimeout(function () { if (dlgGlyph) dlgGlyph.heatOn(false); }, 900);
  }
  function closeDetail() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  $('#pdX').addEventListener('click', closeDetail);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeDetail(); });
  dlg.addEventListener('close', function () { if (dlgGlyph) { dlgGlyph.heatOn(false); glyphs.splice(glyphs.indexOf(dlgGlyph), 1); dlgGlyph = null; } });

  function update() { renderChips(); applyFilter(); renderBars(); }

  // ── Start ───────────────────────────────────────────────────────────
  renderKpis();
  renderChips();
  renderCards();
  renderBars();
  renderTimeline(false);
  Site.reveal();

  Site.onLang(function () { renderChips(); renderCards(); renderBars(); renderTimeline(false); if (dlg.open) closeDetail(); });
  window.addEventListener('page:theme', function () { setTimeout(function () { glyphs.forEach(function (g) { g.draw(); }); }, 1250); });
  var rz = 0, lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rz); rz = setTimeout(function () { glyphs.forEach(function (g) { g.size(); }); renderTimeline(false); }, 150);
  });
})();
