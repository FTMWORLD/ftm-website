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

  function search(q) {
    q = fold(q).replace(/\s+/g, ' ').trim();
    if (!q || !idx) return [];
    var words = q.split(' ').filter(Boolean);
    var alias = dict ? aliases(q) : [];
    var res = [];
    for (var i = 0; i < idx.length; i++) {
      var r = idx[i];
      var t = fold(r.t), x = fold(r.x), both = t + ' ' + x;
      var score = 0, all = true;
      for (var w = 0; w < words.length; w++) {
        var ww = words[w];
        if (t.indexOf(ww) > -1) score += 24;
        else if (x.indexOf(ww) > -1) score += 7;
        else { all = false; }
      }
      if (!all && alias.length) {
        for (var a = 0; a < alias.length; a++) {
          if (alias[a] && both.indexOf(alias[a]) > -1) { all = true; score += 5; break; }
        }
      }
      if (!all) continue;
      if (t.indexOf(q) > -1) score += 40;
      if (fold(r.t) === q) score += 60;
      if (x.indexOf(q) > -1) score += 10;
      if (r.p === location.pathname || (r.p === '/' && location.pathname === '/index.html')) score += 3;
      res.push({ r: r, s: score });
    }
    res.sort(function (a, b) { return b.s - a.s; });
    return res.slice(0, 40).map(function (o) { return o.r; });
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
        var href = r.p + (r.a ? '#' + r.a : '');
        html += '<a class="srch-hit' + (r.k === 'faq' ? ' srch-ans' : '') + '" href="' + esc(href) + '"' +
          (r.k === 'faq' ? ' data-faq="' + esc(r.a) + '"' : '') + '>' +
          '<b>' + mark(tr(r.t), q) + '</b>' +
          '<span>' + mark(snippet(r, q), q) + '</span></a>';
      });
    });
    res.innerHTML = html;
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
    var a = t.closest('.srch-ans');
    if (a && a.getAttribute('data-faq')) { e.preventDefault(); openAnswer(a.getAttribute('data-faq')); }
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
