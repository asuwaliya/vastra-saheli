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

/* Require a size choice before Add to cart / Buy it now on the product page.
   Horizon preselects the first variant; we keep that internally but show no
   size as chosen until the shopper clicks one. */
(function () {
  'use strict';
  var SIZE_RE = /size/i;

  function sizeFieldsets(root) {
    return Array.prototype.filter.call(root.querySelectorAll('fieldset.variant-option'), function (fs) {
      var legend = fs.querySelector('legend');
      return legend && SIZE_RE.test(legend.textContent) && fs.querySelectorAll('input[type="radio"]').length > 1;
    });
  }

  function guardRoot(el) {
    return el && el.closest ? el.closest('.vs-size-guard') : null;
  }

  function message(root, show) {
    var fs = sizeFieldsets(root)[0];
    if (!fs) return;
    var msg = fs.querySelector('.vs-size-msg');
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'vs-size-msg';
      msg.setAttribute('role', 'alert');
      msg.textContent = 'Please select a size';
      fs.appendChild(msg);
    }
    msg.hidden = !show;
    fs.classList.toggle('vs-size-error', show);
    if (show) fs.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function init() {
    if (/[?&]variant=/.test(location.search)) return;
    var pickers = document.querySelectorAll('variant-picker');
    pickers.forEach(function (picker) {
      if (!sizeFieldsets(picker).length) return;
      var section = picker.closest('.shopify-section') || picker.parentElement;
      if (!section || section.dataset.vsSizePicked === 'true') return;
      section.classList.add('vs-size-guard', 'vs-size-unpicked');
    });
  }

  document.addEventListener('change', function (e) {
    var root = guardRoot(e.target);
    if (!root || e.target.type !== 'radio') return;
    var fs = e.target.closest('fieldset');
    if (fs && sizeFieldsets(root).indexOf(fs) !== -1) {
      root.classList.remove('vs-size-unpicked');
      root.dataset.vsSizePicked = 'true';
      message(root, false);
    }
  }, true);

  function block(e) {
    var root = guardRoot(e.target);
    if (!root || !root.classList.contains('vs-size-unpicked')) return;
    var t = e.target;
    var isBuy = t.closest && (t.closest('[name="add"]') || t.closest('.add-to-cart-button') ||
      t.closest('shopify-accelerated-checkout') || t.closest('.shopify-payment-button') ||
      t.closest('[data-vs-buy-guard]') || (e.type === 'submit' && t.matches && t.matches('form[data-type="add-to-cart-form"]')));
    if (!isBuy) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    message(root, true);
  }
  document.addEventListener('click', block, true);
  document.addEventListener('submit', block, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  document.addEventListener('shopify:section:load', init);
})();

