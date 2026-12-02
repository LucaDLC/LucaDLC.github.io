(function () {
  'use strict';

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
  window.addEventListener('ldc:lang', fitNav);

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
})();
