/* Vastra Saheli – small interaction layer for the custom sections.
   Uses event delegation so it keeps working when sections are re-rendered
   in the Shopify theme editor. No dependencies. */
(function () {
  'use strict';

  var canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;

  function closest(el, sel) { return el && el.closest ? el.closest(sel) : null; }

  /* Horizontal rails: [data-vs-rail] > [data-vs-track] + [data-vs-rail-prev|next] */
  function slide(btn, dir) {
    var rail = closest(btn, '[data-vs-rail]');
    var track = rail && rail.querySelector('[data-vs-track]');
    if (track) track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: 'smooth' });
  }

  /* Generic tab set: [data-vs-tabs] contains buttons [data-vs-tab="n"] and panels [data-vs-panel="n"] */
  function selectTab(btn) {
    var root = closest(btn, '[data-vs-tabs]');
    if (!root) return;
    var key = btn.getAttribute('data-vs-tab');
    root.querySelectorAll('[data-vs-tab]').forEach(function (b) {
      var on = b.getAttribute('data-vs-tab') === key;
      b.setAttribute(b.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on ? 'true' : 'false');
      if (b.getAttribute('role') === 'tab') b.tabIndex = on ? 0 : -1;
    });
    root.querySelectorAll('[data-vs-panel]').forEach(function (p) {
      p.hidden = p.getAttribute('data-vs-panel') !== key;
    });
  }

  /* Instagram filter: [data-vs-ig] with buttons [data-vs-ig-filter] and items [data-kind] */
  function filterIg(btn) {
    var root = closest(btn, '[data-vs-ig]');
    if (!root) return;
    var f = btn.getAttribute('data-vs-ig-filter');
    root.querySelectorAll('[data-vs-ig-filter]').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
    root.querySelectorAll('[data-kind]').forEach(function (it) { it.hidden = !(f === 'all' || it.getAttribute('data-kind') === f); });
  }

  /* Hotspot tooltips */
  function toggleHotspot(btn) {
    var tip = document.getElementById(btn.getAttribute('aria-controls'));
    if (!tip) return;
    var open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', open ? 'false' : 'true');
    btn.textContent = open ? '+' : '×';
    tip.hidden = open;
  }

  /* Size chart unit toggle: cells carry data-in (inches) */
  function setUnits(btn) {
    var root = closest(btn, '[data-vs-size]');
    if (!root) return;
    var cm = btn.getAttribute('data-vs-units') === 'cm';
    root.querySelectorAll('[data-vs-units]').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
    root.querySelectorAll('[data-in]').forEach(function (td) {
      var v = parseFloat(td.getAttribute('data-in'));
      if (isNaN(v)) return;
      td.textContent = cm ? Math.round(v * 2.54) + ' cm' : v + '″';
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var b;
    if ((b = closest(t, '[data-vs-rail-prev]'))) return slide(b, -1);
    if ((b = closest(t, '[data-vs-rail-next]'))) return slide(b, 1);
    if ((b = closest(t, '[data-vs-tab]'))) return selectTab(b);
    if ((b = closest(t, '[data-vs-ig-filter]'))) return filterIg(b);
    if ((b = closest(t, '[data-vs-hotspot]'))) return toggleHotspot(b);
    if ((b = closest(t, '[data-vs-units]'))) return setUnits(b);
  });

  /* Track order: open the courier tracking page for the entered AWB */
  document.addEventListener('submit', function (e) {
    var form = closest(e.target, '[data-vs-track-form]');
    if (!form) return;
    e.preventDefault();
    var awb = (form.querySelector('input[name="awb"]').value || '').trim();
    if (!awb) return;
    var base = form.getAttribute('data-base');
    window.open(base + (base.slice(-1) === '/' ? '' : '/') + encodeURIComponent(awb), '_blank', 'noopener');
  });

  /* Hover-to-preview for spotlight lists and occasion cards on pointer devices */
  if (canHover) {
    document.addEventListener('mouseover', function (e) {
      var b = closest(e.target, '[data-vs-tab][data-vs-hover]');
      if (b && b.getAttribute('aria-selected') !== 'true' && b.getAttribute('aria-pressed') !== 'true') selectTab(b);
    });
  }

  /* Arrow-key navigation inside role="tablist" */
  document.addEventListener('keydown', function (e) {
    var tab = closest(e.target, '[role="tab"][data-vs-tab]');
    if (!tab || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    var list = Array.prototype.slice.call(closest(tab, '[role="tablist"]').querySelectorAll('[role="tab"]'));
    var i = list.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1);
    var next = list[(i + list.length) % list.length];
    next.focus();
    selectTab(next);
    e.preventDefault();
  });
})();



/* Hero slider */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function setup(root) {
    if (root.dataset.vsReady) return;
    root.dataset.vsReady = '1';
    var slides = root.querySelectorAll('[data-vs-slide]');
    var dots = root.querySelectorAll('[data-vs-slide-to]');
    var pauseBtn = root.querySelector('[data-vs-slide-pause]');
    var i = 0, timer = null, paused = reduce;
    var secs = parseInt(root.getAttribute('data-autoplay'), 10) || 0;
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) {
        var on = k === i;
        s.classList.toggle('is-active', on);
        if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        var a = s.querySelector('.vs-slide__link');
        if (a) a.tabIndex = on ? 0 : -1;
        var img = s.querySelector('img[loading="lazy"]');
        if (on && img) img.loading = 'eager';
      });
      dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    }
    function play() { stop(); if (!paused && secs > 0 && slides.length > 1) timer = setInterval(function () { go(i + 1); }, secs * 1000); }
    function stop() { if (timer) clearInterval(timer); timer = null; }
    root.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-vs-slide-prev')) go(i - 1);
      else if (t.hasAttribute('data-vs-slide-next')) go(i + 1);
      else if (t.hasAttribute('data-vs-slide-to')) go(parseInt(t.getAttribute('data-vs-slide-to'), 10));
      else if (t.hasAttribute('data-vs-slide-pause')) {
        paused = !paused;
        t.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
        t.textContent = paused ? '▶' : '❚❚';
      }
      play();
    });
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', play);
    root.addEventListener('focusin', stop);
    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); play(); }
      x0 = null;
    });
    if (reduce && pauseBtn) { pauseBtn.textContent = '▶'; pauseBtn.setAttribute('aria-label', 'Play slideshow'); }
    play();
  }
  function init() { document.querySelectorAll('[data-vs-slider]').forEach(setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('shopify:section:load', init);
})();


/* Require a size choice before Add to cart / Buy it now on the product page.
   Horizon preselects the first variant internally; we show no size as chosen
   until the shopper clicks one. State lives on <html> so it survives
   Horizon re-rendering the product section after a variant change. */
(function () {
  'use strict';
  var html = document.documentElement;
  var SIZE_RE = /size/i;
  function isSizeFieldset(fs) {
    if (!fs || fs.tagName !== 'FIELDSET') return false;
    var legend = fs.querySelector('legend');
    return !!legend && SIZE_RE.test(legend.textContent) && fs.querySelectorAll('input[type="radio"]').length > 1;
  }
  function sizeFieldset(root) {
    var all = root.querySelectorAll('fieldset.variant-option');
    for (var k = 0; k < all.length; k++) if (isSizeFieldset(all[k])) return all[k];
    return null;
  }
  function message(root, show) {
    var fs = sizeFieldset(root);
    if (!fs) return;
    var msg = fs.querySelector('.vs-size-msg');
    if (!msg && show) {
      msg = document.createElement('p');
      msg.className = 'vs-size-msg';
      msg.setAttribute('role', 'alert');
      msg.textContent = 'Please select a size';
      fs.appendChild(msg);
    }
    if (msg) msg.hidden = !show;
    fs.classList.toggle('vs-size-error', show);
    if (show) {
      var r = fs.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight) fs.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
  function init() {
    if (/[?&]variant=/.test(location.search)) html.classList.add('vs-size-picked');
    document.querySelectorAll('variant-picker').forEach(function (picker) {
      if (!sizeFieldset(picker)) return;
      var section = picker.closest('.shopify-section') || picker.parentElement;
      if (section) section.classList.add('vs-size-guard');
    });
  }
  function pick(e) {
    var fs = e.target.closest && e.target.closest('fieldset');
    if (!isSizeFieldset(fs) || !fs.closest('.vs-size-guard')) return;
    if (!e.target.closest('label, input')) return;
    html.classList.add('vs-size-picked');
    message(fs.closest('.vs-size-guard'), false);
  }
  document.addEventListener('click', pick, true);
  document.addEventListener('change', pick, true);
  function block(e) {
    if (html.classList.contains('vs-size-picked')) return;
    var root = e.target.closest && e.target.closest('.vs-size-guard');
    if (!root) return;
    var t = e.target;
    var isBuy = t.closest('[name="add"]') || t.closest('.add-to-cart-button') || t.closest('shopify-accelerated-checkout') ||
      t.closest('.shopify-payment-button') || t.closest('[data-vs-buy-guard]') ||
      (e.type === 'submit' && t.matches && t.matches('form[data-type="add-to-cart-form"]'));
    if (!isBuy) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    message(root, true);
  }
  document.addEventListener('click', block, true);
  document.addEventListener('submit', block, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('shopify:section:load', init);
  new MutationObserver(function () { if (!document.querySelector('.vs-size-guard')) init(); }).observe(document.body || html, { childList: true, subtree: true });
})();
