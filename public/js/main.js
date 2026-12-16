// Progressive enhancement only: every page works without this file.
(function () {
  'use strict';
  document.documentElement.classList.remove('no-js');

  // Mobile menu toggle
  var burger = document.querySelector('.navbar-burger');
  var menu = document.getElementById('site-menu');
  if (burger && menu) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      burger.classList.toggle('is-active', !open);
      menu.classList.toggle('is-active', !open);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
        burger.click();
        burger.focus();
      }
    });
  }

  // Tiles / list toggle on the work page, remembered between visits
  var toggle = document.querySelector('.view-toggle');
  if (toggle) {
    var grids = document.querySelectorAll('[data-layout]');
    var apply = function (view) {
      grids.forEach(function (g) { g.classList.toggle('is-list', view === 'list'); });
      toggle.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.view === view));
      });
    };
    var saved;
    try { saved = localStorage.getItem('cc-work-view'); } catch (e) { /* private mode */ }
    apply(saved === 'list' ? 'list' : 'grid');
    toggle.hidden = false;
    toggle.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-view]');
      if (!btn) return;
      apply(btn.dataset.view);
      try { localStorage.setItem('cc-work-view', btn.dataset.view); } catch (err) { /* ignore */ }
    });
  }

  // Move focus to the error summary after a failed form submit
  var alertBox = document.querySelector('[data-autofocus]');
  if (alertBox) alertBox.focus();
})();
