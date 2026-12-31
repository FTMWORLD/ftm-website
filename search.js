/* Search the whole site from the top bar.
   Owner, 22 December 2026: a word typed here lists every place on FTM that carries it.
   The list of places is data/search-index.json, built from the pages themselves by
   .github/tools/searchindex.js, so it can never point at something that is no longer there.
   Nothing is fetched until a visitor opens the panel, so the first screen pays nothing for it.
   Test: .github/tests/site-search.js */
(function () {
  var W = window, D = document;
  var idx = null, dict = null, dictLang = null, loading = null, built = false, lastQ = '', rows = [], cur = -1;
  var CHIPS = ['FTM MACHINE', 'Portfolio', 'Gold', 'Drawdown', 'Withdraw', 'Affiliate', 'FTM Prop', 'FTM shares'];

  function lang() {
    var c = '';
    try { c = localStorage.getItem('ftm_lang') || ''; } catch (e) {}
    return (c || D.documentElement.getAttribute('lang') || 'en').toLowerCase();
  }
  function tr(s) {
    if (W.FTM_I18N && W.FTM_I18N.t) { var v = W.FTM_I18N.t(s); if (v) return v; }
    if (dict && dict[s]) return dict[s];
    return s;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fold(s) {
    s = String(s).toLowerCase();
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return s;
  }

  function load() {
    if (loading) return loading;
    var code = lang();
    var jobs = [fetch('/data/search-index.json', { cache: 'force-cache' }).then(function (r) { return r.json(); })];
    if (code && code !== 'en') {
      jobs.push(fetch('/i18n/' + code + '.json', { cache: 'force-cache' })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }));
    }
    loading = Promise.all(jobs).then(function (out) {
      idx = out[0] || [];
      dict = out[1] || null; dictLang = code;
      return idx;
    }).catch(function () { idx = idx || []; return idx; });
    return loading;
  }

  /* A word typed in French has to find an English page. Every dictionary value that carries the
     word hands back its English key, and those keys are searched as well. */
  function aliases(q) {
    if (!dict) return [];
    var out = [], n = 0;
    for (var k in dict) {
      if (!Object.prototype.hasOwnProperty.call(dict, k)) continue;
      var v = dict[k];
      if (typeof v !== 'string' || v.length > 300) continue;
      if (fold(v).indexOf(q) > -1) { out.push(fold(k)); if (++n > 400) break; }
    }
    return out;
  }

  /* A person typing "market" means the word, not the letters: a match counts only where the word
     starts. Without this, "all" found "small", "wallet" and "finally", and the real place was
     buried under them. */
  function wordAt(hay, w) {
    var at = hay.indexOf(w);
    while (at > -1) {
      if (at === 0 || !/[a-z0-9]/.test(hay.charAt(at - 1))) return at;
      at = hay.indexOf(w, at + 1);
    }
    return -1;
  }

  function search(q) {
    q = fold(q).replace(/\s+/g, ' ').trim();
    if (q.length < 2 || !idx) return [];
    var words = q.split(' ').filter(function (w) { return w.length > 1; });
    if (!words.length) words = [q];
    var alias = dict ? aliases(q) : [];
    var here = location.pathname === '/index.html' ? '/' : location.pathname;
    var all = idx.concat(appPlaces());
    var res = [];
    for (var i = 0; i < all.length; i++) {
      var r = all[i];
      var t = fold(r.t), x = fold(r.x || ''), both = t + ' ' + x;
      var score = 0, every = true;
      for (var w = 0; w < words.length; w++) {
        var ww = words[w];
        if (wordAt(t, ww) > -1) score += 30;
        else if (wordAt(x, ww) > -1) score += 8;
        else { every = false; }
      }
      if (!every && alias.length) {
        for (var a = 0; a < alias.length; a++) {
          if (alias[a] && wordAt(both, alias[a]) > -1) { every = true; score += 7; break; }
        }
      }
      if (!every) continue;
      if (t === q) score += 90;
      if (t.indexOf(q) === 0) score += 50;
      else if (wordAt(t, q) > -1) score += 30;
      if (wordAt(x, q) > -1) score += 12;
      if (r.v) score += 26;
      if (r.p === here) score += 6;
      if (t.length < 46) score += 4;
      res.push({ r: r, s: score });
    }
    res.sort(function (a, b) { return b.s - a.s; });
    /* The same heading can sit in the index twice; a visitor should read it once. */
    var seen = {}, perPage = {}, out = [];
    for (var k = 0; k < res.length && out.length < 24; k++) {
      var y = res[k].r, key = y.p + '|' + (y.a || '') + '|' + fold(y.t);
      if (seen[key]) continue;
      seen[key] = 1;
      perPage[y.n] = (perPage[y.n] || 0) + 1;
      if (perPage[y.n] > 6) continue;
      out.push(y);
    }
    return out;
  }

  /* Inside the client area the places a member wants are their own sections, and the menu already
     lists exactly the ones this member has. Reading it means a new section is searchable the day
     it is built, with no second list to keep in step. */
  function appPlaces() {
    var app = D.getElementById('appView');
    if (!app || app.hidden) return [];
    var out = [];
    var items = app.querySelectorAll('.app-nav-item[data-view]');
    for (var i = 0; i < items.length; i++) {
      var b = items[i], s = b.querySelector('span');
      var t = s ? s.textContent.trim() : '';
      if (!t || b.closest('[hidden]')) continue;
      out.push({ p: location.pathname, n: 'Your account', a: '', t: t, x: '', v: b.getAttribute('data-view') });
    }
    return out;
  }

  function mark(text, q) {
    var words = fold(q).split(/\s+/).filter(function (w) { return w.length > 1; });
    if (!words.length) return esc(text);
    var low = fold(text), hits = [];
    words.forEach(function (w) {
      var from = 0, at;
      while ((at = low.indexOf(w, from)) > -1 && hits.length < 60) { hits.push([at, at + w.length]); from = at + w.length; }
    });
    if (!hits.length) return esc(text);
    hits.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [hits[0]];
    for (var i = 1; i < hits.length; i++) {
      var last = merged[merged.length - 1];
      if (hits[i][0] <= last[1]) last[1] = Math.max(last[1], hits[i][1]); else merged.push(hits[i]);
    }
    var out = '', at = 0;
    merged.forEach(function (h) {
      out += esc(text.slice(at, h[0])) + '<mark>' + esc(text.slice(h[0], h[1])) + '</mark>';
      at = h[1];
    });
    return out + esc(text.slice(at));
  }

  function snippet(r, q) {
    /* An answer's text is a dictionary key of its own, so a visitor reading FTM in their language is
       shown the answer in that language, not the English one. */
    var x = r.k === 'faq' ? tr(r.x || '') : (r.x || '');
    if (!x) return '';
    var at = fold(x).indexOf(fold(q).split(' ')[0]);
    if (at < 0) at = 0;
    var from = Math.max(0, at - 50);
    var cut = x.slice(from, from + 150).trim();
    return (from > 0 ? '… ' : '') + cut + (from + 150 < x.length ? ' …' : '');
  }

  function build() {
    if (built) return;
    built = true;
    var wrap = D.createElement('div');
    wrap.className = 'srch';
    wrap.id = 'srchPanel';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="srch-box" role="dialog" aria-modal="true" aria-label="' + esc(tr('Search FTM')) + '">' +
        '<div class="srch-top">' +
          '<span class="srch-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></span>' +
          '<input id="srchInput" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="' + esc(tr('Search FTM')) + '" placeholder="' + esc(tr('Type a word, for example: machine')) + '">' +
          '<button type="button" class="srch-x" id="srchClose" aria-label="' + esc(tr('Close')) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '</div>' +
        '<div class="srch-chips" id="srchChips"></div>' +
        '<p class="srch-count" id="srchCount" aria-live="polite"></p>' +
        '<div class="srch-res" id="srchRes"></div>' +
      '</div>';
    D.body.appendChild(wrap);

    var chips = D.getElementById('srchChips');
    chips.innerHTML = CHIPS.map(function (c) {
      return '<button type="button" class="srch-chip" data-q="' + esc(c) + '">' + esc(tr(c)) + '</button>';
    }).join('');
    chips.addEventListener('click', function (e) {
      var b = e.target.closest('.srch-chip'); if (!b) return;
      var i = D.getElementById('srchInput');
      i.value = b.getAttribute('data-q'); i.focus(); run();
    });

    D.getElementById('srchClose').addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    D.getElementById('srchInput').addEventListener('input', run);
    D.getElementById('srchInput').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        move(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'Enter') {
        var a = D.querySelectorAll('#srchRes .srch-hit')[cur < 0 ? 0 : cur];
        if (a) { e.preventDefault(); a.click(); }
      }
    });
  }

  function move(d) {
    var hits = D.querySelectorAll('#srchRes .srch-hit');
    if (!hits.length) return;
    cur = (cur + d + hits.length + (cur < 0 && d < 0 ? 1 : 0)) % hits.length;
    for (var i = 0; i < hits.length; i++) hits[i].classList.toggle('on', i === cur);
    hits[cur].scrollIntoView({ block: 'nearest' });
  }

  function run() {
    var q = D.getElementById('srchInput').value.trim();
    var res = D.getElementById('srchRes'), count = D.getElementById('srchCount'), chips = D.getElementById('srchChips');
    cur = -1; lastQ = q;
    chips.hidden = !!q;
    if (!q) { res.innerHTML = ''; count.textContent = ''; return; }
    if (!idx) { count.textContent = tr('Looking…'); load().then(function () { if (lastQ === q) run(); }); return; }
    rows = search(q);
    if (!rows.length) {
      res.innerHTML = '';
      count.innerHTML = esc(tr('Nothing on FTM carries that word yet.'));
      return;
    }
    count.textContent = rows.length === 1 ? tr('1 place') : tr('{} places').replace('{}', rows.length);

    /* One heading per page, best page first: a visitor reads a list, not the same page name
       four times over. */
    var order = [], byPage = {};
    rows.forEach(function (r) {
      if (!byPage[r.n]) { byPage[r.n] = []; order.push(r.n); }
      byPage[r.n].push(r);
    });
    var html = '';
    order.forEach(function (name) {
      html += '<p class="srch-page">' + esc(tr(name)) + ' <i>' + byPage[name].length + '</i></p>';
      byPage[name].forEach(function (r) {
        var href = r.v ? '#' + r.v : r.p + (r.a ? '#' + r.a : '');
        html += '<a class="srch-hit' + (r.k === 'faq' ? ' srch-ans' : '') + '" href="' + esc(href) + '"' +
          (r.k === 'faq' ? ' data-faq="' + esc(r.a) + '"' : '') +
          (r.v ? ' data-view="' + esc(r.v) + '"' : '') +
          (!r.v && r.a ? ' data-at="' + esc(r.a) + '" data-page="' + esc(r.p) + '"' : '') + '>' +
          '<b>' + mark(tr(r.t), q) + '</b>' +
          '<span>' + mark(snippet(r, q), q) + '</span></a>';
      });
    });
    res.innerHTML = html;
    /* The first place is already chosen, so Enter goes straight there. */
    cur = 0;
    var first = res.querySelector('.srch-hit');
    if (first) first.classList.add('on');
  }

  /* Landing on the place itself, not near it: the panel closes, the page glides to the section and
     it carries a gold ring for a moment, so the eye finds what was searched for. */
  function goTo(id) {
    var el = id && D.getElementById(id);
    if (!el) return false;
    close();
    try { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
    try { history.replaceState(null, '', '#' + id); } catch (e) {}
    el.classList.add('srch-found');
    setTimeout(function () { el.classList.remove('srch-found'); }, 2600);
    return true;
  }

  function open() {
    build();
    var p = D.getElementById('srchPanel');
    if (!p.hidden) return;
    var mm = D.getElementById('mobileMenu'); if (mm) mm.classList.remove('open');
    var b = D.getElementById('burger'); if (b) b.setAttribute('aria-expanded', 'false');
    p.hidden = false;
    D.documentElement.classList.add('srch-on');
    load();
    setTimeout(function () { var i = D.getElementById('srchInput'); if (i) i.focus(); }, 40);
  }
  function close() {
    var p = D.getElementById('srchPanel'); if (!p || p.hidden) return;
    p.hidden = true;
    D.documentElement.classList.remove('srch-on');
    var o = D.querySelector('.js-search'); if (o && o.focus) o.focus();
  }

  /* An answer lives inside the FAQ dialog, so a plain #anchor would land on something hidden. The
     result opens the dialog, opens that question and scrolls to it, which is what the visitor asked
     for: the answer, not the page it is on. From another page it carries the question in the link. */
  function openAnswer(id) {
    var d = D.getElementById(id);
    if (!d) { location.href = '/#' + id; return false; }
    close();
    var o = D.querySelector('.js-faq');
    if (o) o.click();
    setTimeout(function () {
      d.open = true;
      try { d.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { d.scrollIntoView(); }
      d.classList.add('srch-found');
      setTimeout(function () { d.classList.remove('srch-found'); }, 2600);
    }, 90);
    return true;
  }

  D.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest('.js-search')) { e.preventDefault(); open(); return; }
    if (t.closest('.js-top')) { e.preventDefault(); toTop(); return; }
    var a = t.closest('.srch-ans');
    if (a && a.getAttribute('data-faq')) { e.preventDefault(); openAnswer(a.getAttribute('data-faq')); return; }
    var v = t.closest('[data-view]');
    if (v && v.classList.contains('srch-hit')) {
      e.preventDefault(); close();
      if (W.FTM && W.FTM.showView) { W.FTM.showView(v.getAttribute('data-view')); try { W.scrollTo({ top: 0, behavior: 'smooth' }); } catch (err) { W.scrollTo(0, 0); } }
      return;
    }
    var h = t.closest('.srch-hit[data-at]');
    if (h) {
      var page = h.getAttribute('data-page'), at = h.getAttribute('data-at');
      var here = location.pathname === '/index.html' ? '/' : location.pathname;
      if (page === here && goTo(at)) e.preventDefault();
    }
  });

  /* Owner, 22 December 2026: on a phone you scroll a long way down and then have to scroll all the
     way back. One tap instead, from a small arrow that only appears once there is something to go
     back up to. */
  function toTop() {
    try { W.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { W.scrollTo(0, 0); }
    var app = D.getElementById('appView');
    if (app && !app.hidden) { var b = app.querySelector('.app-body'); if (b && b.scrollTop) { try { b.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { b.scrollTop = 0; } } }
  }

  /* The two buttons that must be reachable from anywhere live in one place on every page: the
     corner that already holds support and sound. Built here, so all four pages carry the same one. */
  function corner() {
    if (D.getElementById('srchTop')) return;
    var css = D.createElement('style');
    css.textContent =
      '.srch-corner{position:fixed;inset-inline-start:16px;bottom:20px;z-index:88;display:flex;flex-direction:column;align-items:flex-start;gap:10px;transition:bottom .3s ease}' +
      /* The page reserves a lane on the right for the support circle (.m-cta keeps 88px clear of it)
         but nothing was reserved on the left, where this corner was added later. So the corner sat on
         the page's own sticky red button. A floating convenience never sits on a control the page is
         offering: when that button is up, the corner rides above it. */
      'body:has(.m-cta.on) .srch-corner{bottom:calc(112px + env(safe-area-inset-bottom,0px))}' +
      '.srch-corner.clear,.srch-corner.clear .js-search,.srch-corner.on.clear .js-search,.srch-corner.clear .js-top{opacity:0;pointer-events:none}' +
      '.fs-btn.clear,.snd-btn.clear{opacity:0!important;pointer-events:none!important}' +
      'body:has(.mobile-menu.open) .srch-corner,body:has(.pk-sheet:not([hidden])) .srch-corner{display:none}' +
      '.srch-corner button{border:1px solid rgba(255,255,255,.18);background:#152a7a;color:#fff;border-radius:50%;display:grid;place-items:center;cursor:pointer;box-shadow:0 10px 24px -10px rgba(5,10,35,.7);transition:transform .18s,opacity .25s,background .18s}' +
      '.srch-corner button:hover{background:#1e3a9e;transform:translateY(-2px)}' +
      '.srch-corner button svg{width:20px;height:20px}' +
      '.js-top{width:42px;height:42px;opacity:0;transform:translateY(10px);pointer-events:none}' +
      '.js-top.on{opacity:1;transform:none;pointer-events:auto}' +
      '.srch-corner .js-search{width:46px;height:46px;border-color:rgba(212,175,55,.5);background:#0B1440;color:#D4AF37}' +
      '.srch-corner .js-search:hover{background:#152a7a;color:#E3B62F}' +
      /* On a phone the first screen belongs to one thing: Create your account. This circle was sitting
         on its left end (a fifth of the button on a 360x640 phone), so a finger there opened search
         instead of the account. Nothing is lost by waiting: the top bar is fixed and carries its own
         search at every moment, and the menu carries Search FTM. The corner joins once the visitor is
         past the hero, on the same line the back-to-top arrow already uses. */
      '@media (max-width:820px){.srch-corner .js-search{opacity:0;transform:translateY(10px);pointer-events:none}'
        + '.srch-corner.on .js-search{opacity:1;transform:none;pointer-events:auto}}' +
      '.srch-found{animation:srchRing 2.4s ease-out}' +
      '@keyframes srchRing{0%,70%{box-shadow:0 0 0 3px rgba(212,175,55,.55)}100%{box-shadow:0 0 0 0 rgba(212,175,55,0)}}' +
      '@media (max-width:520px){.srch-corner{gap:8px}.srch-corner .js-search{width:42px;height:42px}.js-top{width:38px;height:38px}}' +
      '@media (prefers-reduced-motion:reduce){.srch-corner button{transition:none}.srch-found{animation:none;box-shadow:0 0 0 3px rgba(212,175,55,.55)}}';
    D.head.appendChild(css);
    var box = D.createElement('div');
    box.className = 'srch-corner';
    box.innerHTML =
      '<button type="button" class="js-top" id="srchTop" aria-label="' + esc(tr('Back to the top')) + '" title="' + esc(tr('Back to the top')) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V6M6 12l6-6 6 6"/></svg></button>' +
      '<button type="button" class="js-search" aria-label="' + esc(tr('Search FTM')) + '" title="' + esc(tr('Search FTM')) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></button>';
    D.body.appendChild(box);
    var up = D.getElementById('srchTop'), ticking = false;
    /* Riding above the sticky button is not enough on its own: higher up the page there are buttons
       too, and a long page has one almost everywhere. So the corner also looks at what is beneath it
       and steps aside, which is the whole rule in one place - a floating convenience never takes a tap
       meant for something the page is offering. It keeps its box while it is away (only the paint and
       the taps go), so what it reads next frame is the page, never its own state, and it cannot
       flicker between two answers. */
    var CTRL = 'a[href],button,input,select,textarea,[role=button],summary,label';
    function overAControl(el, skip) {
      var b = el.getBoundingClientRect();
      if (b.width < 4 || b.height < 4) return false;
      for (var i = 1; i <= 3; i++) {
        for (var j = 1; j <= 3; j++) {
          var x = b.left + b.width * i / 4, y2 = b.top + b.height * j / 4;
          var stack = D.elementsFromPoint(x, y2), k;
          for (k = 0; k < stack.length; k++) {
            var e = stack[k];
            if (skip.some(function (k) { return e === k || k.contains(e); })) continue;
            var c = e.closest && e.closest(CTRL);
            if (c && c.getBoundingClientRect().width > 8) return true;
            break;
          }
        }
      }
      return false;
    }
    function sitsOnAControl() { return overAControl(box, [box]); }
    /* The same rule for the circles on the right (support and sound): each steps aside while a control
       of the page is under it at rest. The support circle is left alone while its panel is open: the
       panel is what the visitor is using, and the page under it is not on offer. */
    function clearRight() {
      /* The circles never count each other: the sound button sits inside the support circle in the
         client area, and a convenience stepping aside for another convenience is nobody's tap. */
      var sup = D.getElementById('floatSupport'), btn = D.getElementById('fsToggle'), snd = D.querySelector('.snd-btn');
      /* Inside the client area the support circle is the member's line to FTM and stays put: a member
         who needs help must always find it in the same place, whatever the dashboard shows under it. */
      var open = (sup && sup.querySelector('.fs-panel') && !sup.querySelector('.fs-panel').hidden) || D.body.classList.contains('ftm-app');
      var own = [sup, snd, box].filter(Boolean);
      if (btn && sup) btn.classList.toggle('clear', !open && overAControl(btn, own));
      if (snd) snd.classList.toggle('clear', !open && overAControl(snd, own));
    }
    /* The nine hit tests above ask the browser where things are, which makes it lay the page out, so
       they must not run on every frame of a scroll: at sixty frames a second they were most of the
       work a phone did while a finger moved, and a visitor feels that as a page that drags.
       Whether a control sits under the circle only matters when a finger is about to land, and a
       finger lands when the page is still. So the cheap half (is the circle out yet) still runs every
       frame, and the hit test runs four times a second at most, plus once more as soon as the page
       settles - the state the visitor actually touches. Every resting position is decided exactly as
       before; only a fling, when nobody is tapping, may hold the previous answer for a moment.
       The test cannot be skipped while the circle is hidden: on a laptop it is never hidden, and
       this class is the only thing that keeps it off a control there. */
    var checkT = 0, checked = 0, sliding = false;
    function clearCheck() {
      checkT = 0; checked = Date.now();
      box.classList.toggle('clear', sliding || sitsOnAControl());
      clearRight();
    }
    function spy() {
      ticking = false;
      var app = D.getElementById('appView'), body = app && !app.hidden ? app.querySelector('.app-body') : null;
      var y = Math.max(W.pageYOffset || 0, body ? body.scrollTop : 0);
      var past = y > 600;
      up.classList.toggle('on', past);
      box.classList.toggle('on', past);
      var since = Date.now() - checked;
      if (since >= 250) clearCheck();
      else if (!checkT) checkT = W.setTimeout(clearCheck, 270 - since);
    }
    W.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    W.addEventListener('scrollend', function () { if (checkT) { W.clearTimeout(checkT); } clearCheck(); }, { passive: true });
    /* The page changes under the circles without a scroll too (the client area opens over the home page, a
       sheet closes, a view switches), so the answer is refreshed at rest every 1.5 s as well: a few hit
       tests, nothing a phone feels, and a circle never keeps a stale answer. */
    W.setInterval(function () { if (!D.hidden && !checkT) clearCheck(); }, 1500);
    W.addEventListener('resize', function () { if (checkT) { W.clearTimeout(checkT); } clearCheck(); });
    /* While the corner slides (its bottom moves when the sticky bar comes or goes) it passes over whatever
       is there, so it takes no tap until it has settled, and then it looks again. Only its own slide
       counts: the buttons' fades bubble up here too and must not start the question again. */
    box.addEventListener('transitionstart', function (e) { if (e.target === box && e.propertyName === 'bottom') { sliding = true; box.classList.add('clear'); } });
    box.addEventListener('transitionend', function (e) { if (e.target !== box || e.propertyName !== 'bottom') return; sliding = false; if (checkT) { W.clearTimeout(checkT); } clearCheck(); });
    box.addEventListener('transitioncancel', function (e) { if (e.target === box && e.propertyName === 'bottom') { sliding = false; clearCheck(); } });
    W.addEventListener('resize', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    D.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, true);
    spy();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', corner); else corner();

  /* The list is fetched the moment a finger is on the button, so the first letter already has it. */
  ['pointerenter', 'focusin', 'touchstart'].forEach(function (ev) {
    D.addEventListener(ev, function (e) {
      if (e.target && e.target.closest && e.target.closest('.js-search')) load();
    }, { passive: true, capture: true });
  });

  /* Arriving from another page with /#faq7 in the address: open that answer once the FAQ is there. */
  if (/^#faq\d+$/.test(location.hash)) {
    var want = location.hash.slice(1);
    W.addEventListener('load', function () { setTimeout(function () { openAnswer(want); }, 300); });
  }
  D.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { close(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); open(); }
  });
  W.FTM_openSearch = open;
})();
