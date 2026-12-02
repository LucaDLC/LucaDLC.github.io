(function () {
  'use strict';

  var revealItems = [], io = null;
  function arm() {
    revealItems.forEach(function (el) { el.classList.remove('show'); io.observe(el); });
  }
  function init() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.rv'));
    if (!items.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    revealItems = items;
    items.forEach(function (el) { el.classList.add('pre'); });

    io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
      batch.forEach(function (el, i) {
        io.unobserve(el);
        setTimeout(function () { el.classList.add('show'); }, i * 75);
      });
    }, { rootMargin: '0px' });
    arm();

    window.addEventListener('beforeprint', function () { items.forEach(function (el) { el.classList.add('show'); }); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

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
  window.addEventListener('ldc:themetoggle', function () {
    setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
  });
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () { window.dispatchEvent(new Event('ldc:themetoggle')); });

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

  var cycling = false;
  window.addEventListener('ldc:powercycle', function () {
    if (cycling) return;
    cycling = true;
    setDock(false);
    root.classList.remove('pw-on');
    root.classList.add('pw-off');
    setTimeout(function () {
      window.dispatchEvent(new Event('ldc:poweroff'));
      var sb = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      root.style.scrollBehavior = sb;
    }, 450);
    setTimeout(function () {
      root.classList.remove('pw-off');
      root.classList.add('pw-on');
      window.dispatchEvent(new Event('ldc:poweron'));
      if (io) arm();
    }, 1300);
    setTimeout(function () { root.classList.remove('pw-on'); cycling = false; }, 2900);
  });
})();
