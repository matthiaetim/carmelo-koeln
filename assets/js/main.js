/* Haarstudio Carmelo: Scroll- und Cursor-Effekte, Reiter, Öffnungsstatus.
   Ohne Abhängigkeiten. Ohne JavaScript bleibt die Seite vollständig lesbar. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ------------------------------------------------ Text in Worte teilen -- */

  function splitWords(el, cls, each) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach(function (word, i) {
      var span = document.createElement('span');
      span.className = cls;
      span.textContent = word;
      each(span, i, words.length);
      el.appendChild(span);
      // Vor einem Gedankenstrich steht ein geschütztes Leerzeichen, damit er nicht an den Zeilenanfang rutscht.
      if (i < words.length - 1) el.appendChild(document.createTextNode(words[i + 1] === '–' ? ' ' : ' '));
    });
  }

  if (!reduce) {
    $$('[data-scrub]').forEach(function (el) {
      el.setAttribute('aria-label', el.textContent.trim());
      splitWords(el, 'w', function (span, i, n) {
        span.setAttribute('aria-hidden', 'true');
        span.style.setProperty('--i', ((i / n) * 0.9).toFixed(3));
      });
    });
  }

  $$('[data-words]').forEach(function (el) {
    var text = '„' + el.textContent.trim() + '“';
    el.setAttribute('aria-label', text);
    el.textContent = text;
    splitWords(el, 'cw', function (span, i) {
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--n', i);
      if (/schöner/.test(span.textContent)) span.classList.add('cw--gold');
    });
  });

  $$('[data-lines]').forEach(function (el) {
    $$('p > span', el).forEach(function (line, i) { line.style.setProperty('--n', i); });
  });

  /* ------------------------- Rasiermesser als A in den Namen an der Wand -- */

  var tpl = $('#razor-tpl');
  if (tpl) {
    $$('[data-name]').forEach(function (el) {
      var name = el.textContent.trim();
      var at = name.toLowerCase().indexOf('a');
      if (at < 0) return;
      el.setAttribute('aria-label', name);
      el.textContent = '';
      var before = document.createElement('span');
      before.setAttribute('aria-hidden', 'true');
      before.textContent = name.slice(0, at);
      var after = document.createElement('span');
      after.setAttribute('aria-hidden', 'true');
      after.textContent = name.slice(at + 1);
      if (before.textContent) el.appendChild(before);
      el.appendChild(tpl.content.firstElementChild.cloneNode(true));
      if (after.textContent) el.appendChild(after);
    });
  }

  /* ------------------------------------------------ Einblenden beim Scrollen -- */

  var revealTargets = $$('.reveal, .words__stage, [data-lines], [data-words], [data-foot-mark]');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------------------- Scroll-Fortschritt -- */

  var tracked = $$('[data-p]');
  var hero = $('[data-hero]');
  var heroMark = $('.hero__mark');
  var heroRazor = $('[data-hero-razor]');
  var bar = $('[data-bar]');
  var navLinks = $$('.bar__nav a');
  var sections = navLinks.map(function (a) { return $(a.getAttribute('href')); });

  var pointerX = 0.5;
  var bladeNow = 27;
  var bladeLive = false;
  var ticking = false;

  function measure() {
    var vh = window.innerHeight;

    if (!reduce) {
      tracked.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        var mode = el.getAttribute('data-p');
        var p;
        if (mode === 'pin') p = -r.top / Math.max(1, r.height - vh);
        else if (mode === 'read') p = (vh * 0.92 - r.top) / (vh * 0.52 + r.height);
        else p = (vh - r.top) / (vh + r.height);
        el.style.setProperty('--p', clamp(p, 0, 1).toFixed(4));
      });
    }

    var y = window.scrollY;
    var heroH = hero ? hero.offsetHeight : vh;
    var heroP = clamp(y / (heroH * 0.85), 0, 1);
    if (hero && !reduce) hero.style.setProperty('--hero-p', heroP.toFixed(4));
    if (bar) bar.classList.toggle('is-scrolled', y > heroH * 0.55);

    var current = -1;
    sections.forEach(function (s, i) {
      if (s && s.getBoundingClientRect().top <= vh * 0.45) current = i;
    });
    navLinks.forEach(function (a, i) {
      if (i === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });

    ticking = false;
    return heroP;
  }

  function requestMeasure() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(measure);
  }
  window.addEventListener('scroll', requestMeasure, { passive: true });
  window.addEventListener('resize', requestMeasure);
  measure();

  /* ----------------------- Start: das Rasiermesser klappt auf und folgt dann -- */

  function startHero() {
    if (!hero) return;
    hero.classList.add('is-ready');
    if (reduce || !heroRazor) return;
    setTimeout(function () {
      heroMark.classList.add('is-live');
      bladeLive = true;
      requestAnimationFrame(bladeLoop);
    }, 2300);
  }

  function bladeLoop() {
    if (!bladeLive) return;
    var heroH = hero.offsetHeight;
    var heroP = clamp(window.scrollY / (heroH * 0.85), 0, 1);
    if (heroP < 1) {
      // Beim Wegscrollen klappt das Messer zu, die Maus bewegt die Klinge leicht.
      var target = 27 - 38 * heroP + (fine ? (pointerX - 0.5) * 9 : 0);
      bladeNow += (target - bladeNow) * 0.09;
      heroRazor.style.setProperty('--blade', bladeNow.toFixed(2) + 'deg');
    }
    requestAnimationFrame(bladeLoop);
  }

  if (document.fonts && document.fonts.ready) {
    var started = false;
    var go = function () { if (!started) { started = true; startHero(); } };
    document.fonts.ready.then(go);
    setTimeout(go, 1200);
  } else {
    startHero();
  }

  /* ------------------------------------------------------------- Cursor -- */

  if (fine && !reduce) {
    var cursor = $('[data-cursor]');
    var cx = 0, cy = 0, tx = 0, ty = 0, seen = false;

    window.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      pointerX = e.clientX / window.innerWidth;
      if (!seen) { seen = true; cx = tx; cy = ty; cursor.classList.add('is-on'); }
      var t = e.target;
      var overPhoto = t.closest && t.closest('.frame:not(.frame--map)');
      var overLink = t.closest && t.closest('a, button, [data-name]');
      cursor.classList.toggle('is-photo', !!overPhoto);
      cursor.classList.toggle('is-link', !overPhoto && !!overLink);
    }, { passive: true });
    document.addEventListener('pointerdown', function () { cursor.classList.add('is-down'); });
    document.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); });
    document.documentElement.addEventListener('pointerleave', function () { cursor.classList.remove('is-on'); seen = false; });
    $$('iframe').forEach(function (f) {
      f.addEventListener('pointerenter', function () { cursor.classList.remove('is-on'); seen = false; });
    });

    (function follow() {
      cx += (tx - cx) * 0.2;
      cy += (ty - cy) * 0.2;
      cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      requestAnimationFrame(follow);
    })();

    /* Magnetische Buttons */
    $$('[data-magnet]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.28;
        var dy = (e.clientY - (r.top + r.height / 2)) * 0.36;
        el.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
        el.style.transition = 'color .4s, translate .15s';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transition = 'color .4s, translate .7s cubic-bezier(.22,1,.36,1)';
        el.style.translate = '0px 0px';
      });
    });

    /* Gerahmte Fotos neigen sich zur Maus */
    $$('[data-tilt]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--ry', (px * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (py * -6).toFixed(2) + 'deg');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* -------------------------------------------------------- Preis-Reiter -- */

  $$('[data-tabs]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        panel.hidden = !on;
        panel.classList.toggle('is-active', on);
      });
      if (focus) tab.focus();
      if (tab.scrollIntoView && list.scrollWidth > list.clientWidth) {
        tab.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
      }
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });

  /* ------------------------------------------------------ Öffnungsstatus -- */

  var HOURS = { 0: null, 1: null, 2: [10, 14], 3: [10, 19], 4: [10, 19], 5: [10, 19], 6: [9, 14] };
  var DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  function berlinNow() {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      var day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(map.weekday);
      return { day: day, time: (parseInt(map.hour, 10) % 24) + parseInt(map.minute, 10) / 60 };
    } catch (err) {
      var d = new Date();
      return { day: d.getDay(), time: d.getHours() + d.getMinutes() / 60 };
    }
  }

  function updateStatus() {
    var now = berlinNow();
    var box = $('[data-status]');
    var text = $('[data-status-text]');
    var today = HOURS[now.day];

    $$('[data-hours] tr').forEach(function (tr) {
      tr.classList.toggle('is-today', parseInt(tr.getAttribute('data-day'), 10) === now.day);
    });
    if (!box || !text) return;

    var open = !!today && now.time >= today[0] && now.time < today[1];
    box.classList.toggle('is-open', open);

    if (open) {
      text.textContent = 'Jetzt geöffnet, heute bis ' + today[1] + ' Uhr';
    } else if (today && now.time < today[0]) {
      text.textContent = 'Heute ab ' + today[0] + ' Uhr geöffnet';
    } else {
      for (var i = 1; i <= 7; i++) {
        var d = (now.day + i) % 7;
        if (HOURS[d]) {
          text.textContent = 'Gerade geschlossen. ' + (i === 1 ? 'Morgen' : DAYS[d]) + ' wieder ab ' + HOURS[d][0] + ' Uhr';
          break;
        }
      }
    }
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  /* --------------------------------------------------------- Mobiles Menü -- */

  var toggle = $('[data-menu-toggle]');
  var menu = $('[data-menu]');
  if (toggle && menu) {
    var closeTimer;
    var setMenu = function (open) {
      clearTimeout(closeTimer);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      $('.bar__toggle-label', toggle).textContent = open ? 'Schließen' : 'Menü';
      if (open) {
        menu.hidden = false;
        // Ein Frame Abstand, damit der Übergang startet.
        requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('menu-open'); }); });
      } else {
        root.classList.remove('menu-open');
        closeTimer = setTimeout(function () { menu.hidden = true; }, reduce ? 0 : 650);
      }
    };
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
    });
    matchMedia('(min-width: 62.01rem)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });
  }
})();
