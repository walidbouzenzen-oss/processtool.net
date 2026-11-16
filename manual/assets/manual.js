// processtool.net/manual - the Flowmax manuals online : the contents at the left (a button on a phone), the section being read
// lit in it, a search that marks every match in the page and steps through them, pictures opened large. Plain JavaScript.
(function () {
  'use strict';
  var doc = document.getElementById('content');
  var side = document.querySelector('.m-side');
  var toc = document.getElementById('m-toc');
  if (!doc || !side || !toc) return;
  var tocBtn = side.querySelector('.m-tocbtn');

  // ---------------------------------------------------------------- the contents : a button on a phone, chapters that fold
  function setPanel(open) {
    side.classList.toggle('open', open);
    if (tocBtn) tocBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (tocBtn) tocBtn.addEventListener('click', function (e) { e.stopPropagation(); setPanel(!side.classList.contains('open')); });
  document.addEventListener('click', function (e) { if (side.classList.contains('open') && !side.contains(e.target)) setPanel(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && side.classList.contains('open')) setPanel(false); });

  function openLi(li, open) {
    li.classList.toggle('open', open);
    var b = li.querySelector(':scope > .tg');
    if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  toc.addEventListener('click', function (e) {
    var tg = e.target.closest('.tg');
    if (tg) {
      var li = tg.parentNode, open = !li.classList.contains('open');
      openLi(li, open);
      li.setAttribute('data-user', open ? '1' : '0');
      return;
    }
    if (e.target.closest('a')) setPanel(false);
  });

  // ---------------------------------------------------------------- the section being read, lit in the contents
  var links = {};
  Array.prototype.forEach.call(toc.querySelectorAll('a[href^="#"]'), function (a) { links[decodeURIComponent(a.getAttribute('href').slice(1))] = a; });
  var heads = Array.prototype.filter.call(doc.querySelectorAll('h2[id], h3[id], h4[id]'), function (h) { return links[h.id]; });
  var current = null;

  function setActive(a) {
    if (a === current) return;
    if (current) current.classList.remove('on');
    current = a;
    Array.prototype.forEach.call(toc.querySelectorAll('li.open'), function (li) {
      if (li.getAttribute('data-user') !== '1' && (!a || !li.contains(a))) openLi(li, false);
    });
    if (!a) return;
    a.classList.add('on');
    for (var li = a.closest('li'); li && toc.contains(li); li = li.parentNode.closest('li')) {
      if (li.querySelector(':scope > ul') && li.getAttribute('data-user') !== '0') openLi(li, true);
    }
    // keep it in sight in the sticky column (not on a phone, where the list is a closed panel)
    if (side.scrollHeight > side.clientHeight + 4 && getComputedStyle(side).overflowY !== 'visible') {
      var r = a.getBoundingClientRect(), s = side.getBoundingClientRect();
      if (r.top < s.top + 90 || r.bottom > s.bottom - 30) side.scrollTop += r.top - s.top - s.height / 3;
    }
  }
  function spy() {
    var cur = null;
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].getBoundingClientRect().top <= 110) cur = heads[i]; else break;
    }
    setActive(cur ? links[cur.id] : null);
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; spy(); });
  }, { passive: true });
  window.addEventListener('resize', spy);
  spy();

  // ---------------------------------------------------------------- search : every match marked, Enter / the arrows step through them
  var q = document.getElementById('m-q');
  var count = side.querySelector('.m-count');
  var prevB = side.querySelector('.m-prev'), nextB = side.querySelector('.m-next');
  var marks = [], idx = -1, term = '', timer = null;
  var MAX = 5000;

  function norm(s) { return s.toLowerCase().replace(/ /g, ' '); }

  function clear() {
    var parents = [];
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i], p = m.parentNode;
      if (!p) continue;
      p.replaceChild(document.createTextNode(m.textContent), m);
      if (parents.indexOf(p) < 0) parents.push(p);
    }
    parents.forEach(function (p) { p.normalize(); });
    marks = [];
    idx = -1;
  }

  function find(value) {
    var t = norm(value.trim().replace(/\s+/g, ' '));
    if (t === term) return false;
    term = t;
    clear();
    if (t.length >= 2) {
      var walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT, null), n, nodes = [];
      while ((n = walker.nextNode())) {
        if (n.parentNode.closest('.hl, script, style')) continue;
        if (norm(n.nodeValue).indexOf(t) >= 0) nodes.push(n);
      }
      for (var k = 0; k < nodes.length && marks.length < MAX; k++) {
        var node = nodes[k], v = node.nodeValue, s = norm(v), pos = 0, i, frag = document.createDocumentFragment();
        while ((i = s.indexOf(t, pos)) >= 0 && marks.length < MAX) {
          if (i > pos) frag.appendChild(document.createTextNode(v.slice(pos, i)));
          var m = document.createElement('mark');
          m.className = 'hit';
          m.textContent = v.slice(i, i + t.length);
          frag.appendChild(m);
          marks.push(m);
          pos = i + t.length;
        }
        if (pos < v.length) frag.appendChild(document.createTextNode(v.slice(pos)));
        node.parentNode.replaceChild(frag, node);
      }
    }
    filterToc();
    if (marks.length) {
      // the first match below the top of the window
      var first = 0;
      for (var j = 0; j < marks.length; j++) { if (marks[j].getBoundingClientRect().top >= 80) { first = j; break; } }
      go(first);
    } else update();
    return true;
  }

  function go(i) {
    if (!marks.length) return;
    if (idx >= 0 && marks[idx]) marks[idx].classList.remove('cur');
    idx = (i + marks.length) % marks.length;
    var m = marks[idx];
    m.classList.add('cur');
    m.scrollIntoView({ block: 'center' });
    update();
  }

  function update() {
    var has = marks.length > 0;
    count.textContent = has ? (idx + 1) + ' / ' + marks.length + (marks.length >= MAX ? '+' : '') : (term.length >= 2 ? 'No match' : '');
    prevB.disabled = nextB.disabled = !has;
  }

  // the contents keep only the sections with a match, with their count
  function filterToc() {
    Array.prototype.forEach.call(toc.querySelectorAll('.cnt'), function (c) { c.parentNode.removeChild(c); });
    Array.prototype.forEach.call(toc.querySelectorAll('li.nohit'), function (li) { li.classList.remove('nohit'); });
    var old = toc.querySelector('.none');
    if (old) old.parentNode.removeChild(old);
    if (term.length < 2) { toc.classList.remove('filtering'); return; }
    toc.classList.add('filtering');
    var per = {}, h = 0;
    for (var i = 0; i < marks.length; i++) {
      while (h < heads.length && (heads[h].compareDocumentPosition(marks[i]) & 4 /* FOLLOWING */)) h++;
      if (h > 0) per[heads[h - 1].id] = (per[heads[h - 1].id] || 0) + 1;
    }
    var any = false;
    Array.prototype.forEach.call(toc.querySelectorAll('li'), function (li) {
      var total = 0;
      Array.prototype.forEach.call(li.querySelectorAll('a'), function (a) { total += per[decodeURIComponent(a.getAttribute('href').slice(1))] || 0; });
      var own = li.querySelector(':scope > a'), n = per[decodeURIComponent(own.getAttribute('href').slice(1))] || 0;
      if (!total) li.classList.add('nohit'); else any = true;
      if (n) {
        var c = document.createElement('span');
        c.className = 'cnt';
        c.textContent = n;
        own.appendChild(c);
      }
    });
    if (!any) {
      var p = document.createElement('p');
      p.className = 'none';
      p.textContent = marks.length ? 'Matches before the first section only.' : 'No section matches.';
      toc.appendChild(p);
    }
  }

  if (q) {
    q.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { find(q.value); }, 220);
    });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(timer);
        if (!find(q.value)) go(idx + (e.shiftKey ? -1 : 1));
      } else if (e.key === 'Escape') {
        q.value = '';
        clearTimeout(timer);
        find('');
      }
    });
    prevB.addEventListener('click', function () { go(idx - 1); });
    nextB.addEventListener('click', function () { go(idx + 1); });
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (e.key === '/' && tag !== 'input' && tag !== 'textarea' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); q.focus(); q.select(); }
    });
  }

  // ---------------------------------------------------------------- pictures opened large (the site's lightbox when site.js is there)
  var box = document.querySelector('.lightbox');
  if (!box) {
    box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = '<img alt=""><p></p>';
    document.body.appendChild(box);
    box.addEventListener('click', function () { box.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') box.classList.remove('open'); });
  }
  doc.addEventListener('click', function (e) {
    var img = e.target.closest('figure.fig img');
    if (!img) return;
    box.querySelector('img').src = img.currentSrc || img.src;
    var cap = img.closest('figure').querySelector('figcaption');
    box.querySelector('p').textContent = cap ? cap.textContent : (img.alt || '');
    box.classList.add('open');
  });

  // ---------------------------------------------------------------- a link to a section (from the program) : once the fonts are in,
  // the text above may be longer than it was at the first jump ; go to the section again unless the reader has moved
  if (location.hash.length > 1) {
    var moved = false;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { moved = true; }, { passive: true, once: true }); });
    var again = function () {
      if (moved) return;
      var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t) t.scrollIntoView();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    window.addEventListener('load', again);
  }

  // ---------------------------------------------------------------- printing : load the pictures not yet loaded
  window.addEventListener('beforeprint', function () {
    Array.prototype.forEach.call(doc.querySelectorAll('img[loading="lazy"]'), function (img) { img.loading = 'eager'; });
  });
})();
