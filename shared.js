// On every page: the go-to box and the trail back.
(function () {
  "use strict";
  var BOOKS = window.__books || [];

  // ---------------------------------------------------------- references
  var ALIAS = {
    jn: "JHN", jhn: "JHN", mk: "MRK", mrk: "MRK", mt: "MAT", lk: "LUK", ps: "PSA",
    psalm: "PSA", psa: "PSA", song: "SNG", sos: "SNG", canticles: "SNG", phil: "PHP",
    php: "PHP", phm: "PHM", philem: "PHM", jas: "JAS", jud: "JDG", jdg: "JDG",
    ex: "EXO", dt: "DEU", deut: "DEU", ec: "ECC", eccl: "ECC", ez: "EZK", ezek: "EZK",
    ro: "ROM", rev: "REV", apocalypse: "REV", gal: "GAL", eph: "EPH", col: "COL",
    heb: "HEB", "1jn": "1JN", "2jn": "2JN", "3jn": "3JN", "1sa": "1SA", "2sa": "2SA",
    "1ki": "1KI", "2ki": "2KI", "1ch": "1CH", "2ch": "2CH", "1th": "1TH", "2th": "2TH",
    "1ti": "1TI", "2ti": "2TI", "1pe": "1PE", "2pe": "2PE", "1co": "1CO", "2co": "2CO",
    revelations: "REV", rv: "REV", songofsongs: "SNG", "1kgs": "1KI", "2kgs": "2KI", phlm: "PHM",
    gn: "GEN", rm: "ROM", pss: "PSA", mr: "MRK", "1pt": "1PE", "2pt": "2PE"
  };
  function findBook(raw) {
    var k = raw.toLowerCase().replace(/[\s.]+/g, "");
    if (ALIAS[k]) k = ALIAS[k].toLowerCase();
    var i;
    for (i = 0; i < BOOKS.length; i++) if (BOOKS[i][0].toLowerCase() === k) return BOOKS[i];
    if (k.length < 2) return null;    // one letter is not a book: "a", "i"
    for (i = 0; i < BOOKS.length; i++) {
      if (BOOKS[i][1].toLowerCase().replace(/\s+/g, "").indexOf(k) === 0) return BOOKS[i];
    }
    return null;
  }
  // The same passage as people write it: "II Tim 3:16", "First John 4", "John chapter 3 verse 16",
  // "Romans 3:21 to 26", "Rom 3:21-26 KJV". Each word counts only where it stands between the
  // book and a number, so "first love", "i am" and "chapter and verse" are still searches.
  var NTH = { first: 1, second: 2, third: 3, "1st": 1, "2nd": 2, "3rd": 3, i: 1, ii: 2, iii: 3 };
  function plainRef(q) {
    return q.trim()
      .replace(/^(first|second|third|1st|2nd|3rd|iii|ii|i)\.?\s+(?=[a-z])/i, function (m, w) { return NTH[w.toLowerCase()] + " "; })
      .replace(/([a-z])\.?,?\s+(?:chapter|chap\.?|ch\.?)\s*(?=\d)/i, "$1 ")      // "1 Ch 3" is 1 Chronicles: a letter must come before
      .replace(/(\d)\s*,?\s*(?:verses?|vss?\.?|vv?\.?)\s*(?=\d)/i, "$1:")
      .replace(/(\d[a-c]?)\s+(?:to|through|thru)\s+(?=\d)/i, "$1-")
      .replace(/(\d[a-c]?[.;,]?)\s+\(?(?:kjv|av|a\.v\.)\)?$/i, "$1");
  }
  // "rom 3 24", "1 cor 13:4", "John 3.16", "psalm 23", "Rom 3:21-26", "Philemon 6".
  // What a preacher adds is let pass: "3:21ff", "3:25b", "3:23,24", a stop left on the end,
  // and more places after the first ("3:21-26; 4:1-5"): the first is opened.
  function parseRef(q) {
    // a letter counts only where it follows a number: "mark a" is a search, "3:25a" a verse
    var m = /^\s*((?:[1-3]\s*)?[a-z]+(?:\s+of\s+[a-z]+)?)[.,]?\s*(?:(\d+)(?:\s*[:.,\s]\s*(\d+))?(\s*ff?\b\.?|[a-c]\b)?(?:\s*[-\u2010-\u2015\u2212]\s*(?:(\d+)\s*[:.]\s*)?(\d+)[a-c]?)?(?:\s*[,;]\s*\d+(?:\s*[:.]\s*\d+)?[a-c]?(?:\s*[-\u2010-\u2015\u2212]\s*\d+(?:\s*[:.]\s*\d+)?[a-c]?)?)*)?[\s;.,]*$/i.exec(plainRef(q));
    if (!m) return null;
    var b = findBook(m[1]);
    if (!b) return null;
    // "3:21-3:26" names its chapter twice; "3:21-4:5" runs into the next, and its first place is opened
    var c = m[2] ? +m[2] : 0, v = m[3] ? +m[3] : 0, to = m[6] && (!m[5] || +m[5] === c) ? +m[6] : 0;
    var suf = (m[4] || "").replace(/[\s.]/g, "").toLowerCase(), rest = false;
    // a book of one chapter is cited by the verse alone: Philemon 6, Jude 3-4
    if (b[2] === 1 && c > 1 && !v) { v = c; c = 1; }
    else if (!v) to = 0;              // "Ps 1-2" names chapters: the first is opened
    // a chapter past the book's end: the book is opened, and the box says how many it has
    if (c > b[2]) return { id: b[0], name: b[1], c: 0, v: 0, to: 0, rest: false, over: b[2], href: b[0] + ".html" };
    if (to <= v) to = 0;
    // "3:21f" is the verse and the next; "3:21ff" the verse and the rest of the chapter
    if (v && !to) { if (suf === "ff") rest = true; else if (suf === "f") to = v + 1; }
    // past: the passage runs on into a later chapter ("3:21-4:5"), which no one page or card holds
    return { id: b[0], name: b[1], c: c, v: v, to: to, rest: rest, past: !!(v && m[5] && +m[5] > c),
      href: c ? b[0] + "-" + c + ".html" + (rest ? "?to=end" : to ? "?to=" + to : "") + (v ? "#v" + c + "-" + v : "") : b[0] + ".html" };
  }
  window.__parseRef = parseRef;
  // An address written before each chapter had its own page (ROM.html#v3-21),
  // from the database or a card kept on the desk, as the address it has now.
  function chaptered(href) {
    var m = /^([1-3A-Z][A-Z0-9]{2})\.html#(?:([vn])(\d+)-(\d+[a-z]?)|c(\d+))$/.exec(href || "");
    if (!m) return href;
    var c = +(m[5] || m[3]), i, n = 0;
    for (i = 0; i < BOOKS.length; i++) if (BOOKS[i][0] === m[1]) n = BOOKS[i][2];
    if (c < 1 || c > n) return m[1] + ".html";
    return m[1] + "-" + c + ".html" + (m[5] ? "" : "#" + m[2] + m[3] + "-" + m[4]);
  }
  window.__chaptered = chaptered;
  ["pointerdown", "focusin", "click"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      var was = a.getAttribute("href"), now = chaptered(was);
      if (now !== was) a.setAttribute("href", now);
    }, true);
  });

  // What has the keyboard is on the screen and clear of the bar. The bar stays at the head of the
  // window and a browser bringing a control into view knows nothing of it: going up the page by
  // Shift and Tab, the control came to rest beneath it. And the iPhone's engine, sent to a link
  // in text set in columns, moved the page to where the link would stand in one column, and left
  // it above the screen.
  document.addEventListener("focusin", function (e) {
    var t = e.target, bar = document.querySelector("header.bar");
    if (!bar || !t.closest || !t.matches || t.closest("header.bar, dialog, .trail, .pop, .skip")) return;
    requestAnimationFrame(function () {
      if (document.activeElement !== t || !t.matches(":focus-visible")) return;
      var floor = bar.getBoundingClientRect().bottom, r = t.getClientRects()[0] || t.getBoundingClientRect();
      if ((!r.width && !r.height) || r.height > window.innerHeight - floor - 24) return;
      if (r.top < floor + 4) window.scrollBy({ top: r.top - floor - 14, behavior: "instant" });
      else if (r.bottom > window.innerHeight - 2) window.scrollBy({ top: r.bottom - window.innerHeight + 14, behavior: "instant" });
    });
  });

  // ------------------------------------------------- book and chapter lists
  var cur = document.body.dataset.book, bookPick = document.getElementById("book"), chPick = document.getElementById("chapter");
  function option(sel, value, text, on) {
    var o = document.createElement("option");
    o.value = value; o.textContent = text; o.selected = !!on;
    sel.appendChild(o);
  }
  // A list answers the pointer at once. Under the keyboard a closed list changes with every
  // arrow and every letter typed ("r" for Romans is Ruth first), so there it waits for Enter,
  // and a list left without Enter says again where the reader is.
  function jump(sel, here, go) {
    var keyed = 0, waiting = false;
    sel.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") { keyed = Date.now(); return; }
      if (waiting) { waiting = false; go.call(sel); }
    });
    sel.addEventListener("change", function () {
      if (Date.now() - keyed < 150) { waiting = true; return; }
      waiting = false; go.call(sel);
    });
    sel.addEventListener("blur", function () { if (waiting) { waiting = false; sel.value = here; } });
  }
  if (cur && bookPick && BOOKS.length) {
    bookPick.textContent = "";
    BOOKS.forEach(function (b) { option(bookPick, b[0], b[1], b[0] === cur); });
    jump(bookPick, cur, function () { location.href = this.value + ".html"; });
  }
  if (cur && chPick && BOOKS.length) {
    var at = chPick.value, count = 0, k;
    BOOKS.forEach(function (b) { if (b[0] === cur) count = b[2]; });
    chPick.textContent = "";
    if (!at) option(chPick, "", "Chapter", true);
    for (k = 1; k <= count; k++) option(chPick, "c" + k, String(k), "c" + k === at);
    jump(chPick, at, function () {
      if (this.value) location.href = cur + "-" + this.value.slice(1) + ".html";
    });
    // back from another chapter, the list says where the reader is again
    window.addEventListener("pageshow", function () { chPick.value = at; if (bookPick) bookPick.value = cur; });
  }

  var box = document.getElementById("go");
  if (box) {
    var hint = document.getElementById("go-hint");
    var show = function () {
      var q = box.value.trim();
      var r = q && parseRef(q);
      hint.textContent = !q ? "" : r
        ? (r.over ? r.name + " has " + r.over + (r.over === 1 ? " chapter" : " chapters")      // and Enter opens the book
          : "Go to " + r.name + (r.c ? " " + r.c + (r.v ? ":" + r.v + (r.rest ? " and following" : r.to ? "-" + r.to : "") : "") : ""))
        : "Search for \u201c" + q + "\u201d";
      hint.hidden = !q;
    };
    box.addEventListener("input", show);
    box.addEventListener("blur", function () { hint.hidden = true; });
    box.addEventListener("focus", show);
    box.form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = box.value.trim();
      if (!q) return;
      var r = parseRef(q);
      leave();
      var here = location.pathname.split("/").pop();
      location.href = r ? r.href : "search.html?q=" + encodeURIComponent(q);
      if (r && here === r.href.split("#")[0]) { box.value = ""; box.blur(); }
    });
    document.addEventListener("keydown", function (e) {
      var t = e.target.tagName;
      if (e.key === "/" && t !== "INPUT" && t !== "TEXTAREA" && !document.querySelector("dialog[open]")) {
        e.preventDefault(); box.focus(); box.select();
      }
    });
  }

  // --------------------------------------------------------------- trail
  // Following a reference never loses the place: each departure is kept,
  // and one click returns.
  function read() {
    try { return JSON.parse(sessionStorage.getItem("scofield.trail") || "[]"); }
    catch (err) { return []; }
  }
  function write(t) {
    try { sessionStorage.setItem("scofield.trail", JSON.stringify(t.slice(-12))); }
    catch (err) { /* no storage: no trail, nothing else breaks */ }
  }
  function here(from) {
    var file = location.pathname.split("/").pop() || "index.html";
    var title = document.querySelector(".bt, .home-page h1, .index-page h1, .thread-page h1");
    var label = title ? title.textContent.trim() : document.title;
    var hash = "";
    var note = from && from.closest && from.closest(".note");
    var pick = document.getElementById("chapter");
    if (note) {
      hash = "#" + note.id;
      label += " " + note.querySelector(".at").textContent;
    } else if (pick && document.body.dataset.book) {
      if (pick.value) { hash = "#" + pick.value; label += " " + pick.value.slice(1); }
    } else if (document.body.dataset.trail) {
      label = document.body.dataset.trail;
      hash = location.search + location.hash;
    }
    return { href: file + hash, label: label };
  }
  function leave(from) {
    var t = read(), h = here(from);
    if (!t.length || t[t.length - 1].href !== h.href) t.push(h);
    write(t);
  }
  window.__leave = leave;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.closest(".trail") || a.closest(".bar") || a.target === "_blank") return;
    // opened in a new tab or window, or saved: the reader has not left this page
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    var to = a.getAttribute("href");
    if (to.charAt(0) === "#") return;
    // a move inside the same chapter is not a departure
    var same = to.split("#")[0] === (location.pathname.split("/").pop() || "index.html");
    if (same && !a.closest(".note, .pop, dialog")) return;
    leave(a);
  }, true);

  var trail = read(), wrap = null;
  var file = location.pathname.split("/").pop() || "index.html";
  // Each place in the browser's own history keeps the trail as it stood on arriving there. Back
  // and Forward then bring the reader to a place with the way back it had: Back undoes a
  // departure, and Forward after it gives the way back again.
  function kept() {
    try { var st = history.state; return st && Array.isArray(st.trail) ? st.trail : null; } catch (err) { return null; }
  }
  function snap() {
    try {
      var st = history.state, next = {}, k;
      if (st && typeof st === "object") for (k in st) next[k] = st[k];
      next.trail = trail;
      history.replaceState(next, "");
    } catch (err) { /* a browser that will not keep it: the trail is as it was before */ }
  }
  // A place with nothing kept on it (reached before this was written): the browser's Back to
  // the place left means it is no longer a way back.
  function undone(t) {
    var was = t.length ? t[t.length - 1].href.split("#")[0] : "";
    return was === file || (was && was === file + location.search);
  }
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  if (nav && nav.type === "back_forward") {
    if (kept()) { trail = kept(); write(trail); }
    else if (undone(trail)) { trail = trail.slice(0, -1); write(trail); }
  }
  snap();
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;         // kept whole by the browser and shown again as it was left
    var t = kept();
    if (t) write(t); else { t = read(); if (undone(t)) write(t.slice(0, -1)); }
  });
  var narrow = window.matchMedia("(max-width: 1179px)");
  // Not shown while the reader is still on the place they left. Where the text
  // fills the screen from edge to edge it sits in the bar, never on the words.
  function place() {
    if (!wrap) return;
    var b = document.querySelector(".bar");
    // In the wide frame it is fixed at the foot of the window, and comes in the document
    // straight after the bar: at the end of the page the keyboard reached the way back
    // only after every link in the chapter.
    if (narrow.matches && b) b.appendChild(wrap);
    else if (b && b.parentNode) b.parentNode.insertBefore(wrap, b.nextSibling);
    else document.body.appendChild(wrap);
    document.body.classList.add("trailed");
    if (trail.length > 1) document.body.classList.add("trail-more");
  }
  function draw() {
    if (wrap) { wrap.remove(); wrap = null; }
    document.body.classList.remove("trailed", "trail-more");
    // in a book on a phone the way back is in the Menu: its button says so while one waits there
    var menuBtn = document.querySelector(".bar.has-book .menu-btn");
    if (menuBtn) menuBtn.removeAttribute("aria-label");
    if (!trail.length) return;
    var last = trail[trail.length - 1];
    if (last.href === file + location.search + location.hash) return;
    if (menuBtn) menuBtn.setAttribute("aria-label", "Menu, and the way back");
    wrap = document.createElement("nav");
    wrap.className = "trail";
    wrap.setAttribute("aria-label", "Where you have been");
    var now = trail;
    var back = document.createElement("a");
    back.className = "back";
    back.href = last.href;
    back.textContent = "\u2190 " + last.label;
    back.title = last.label;
    back.addEventListener("click", function () { write(now.slice(0, -1)); });
    wrap.appendChild(back);
    if (now.length > 1) {
      var more = document.createElement("button");
      more.type = "button";
      more.textContent = "Trail \u00b7 " + now.length;
      var list = document.createElement("ol");
      list.hidden = true;
      now.slice().reverse().forEach(function (t, i) {
        var li = document.createElement("li"), a = document.createElement("a");
        a.href = t.href; a.textContent = t.label;
        a.addEventListener("click", function () { write(now.slice(0, now.length - 1 - i)); });
        li.appendChild(a); list.appendChild(li);
      });
      var clear = document.createElement("button");
      clear.type = "button"; clear.className = "clear"; clear.textContent = "Clear";
      clear.addEventListener("click", function () { trail = []; write(trail); snap(); draw(); });
      more.setAttribute("aria-expanded", "false");
      more.addEventListener("click", function () { list.hidden = !list.hidden; clear.hidden = list.hidden; more.setAttribute("aria-expanded", String(!list.hidden)); });
      clear.hidden = true;
      wrap.appendChild(more); wrap.appendChild(list); wrap.appendChild(clear);
    }
    place();
  }
  draw();
  if (narrow.addEventListener) narrow.addEventListener("change", place);
  // A move inside the page (a verse of this chapter out of a note, a passage typed in the box)
  // loads nothing, so the way back is drawn here: at once, not at the next page.
  window.addEventListener("hashchange", function () {
    var t = kept();
    if (t) trail = t; else { trail = read(); snap(); }
    write(trail); draw();
  });
  // -------------------------------------------------- the bar on a phone
  // The first row scrolls away and the second stays. In a book, Menu opens the rest.
  var bar = document.querySelector(".bar");
  if (bar) {
    var mid = bar.querySelector(".mid"), ctl = bar.querySelector(".ctl"), menu = document.getElementById("menu");
    var lift = function () {
      var second = mid && mid.children.length ? mid : ctl;
      if (window.innerWidth <= 700 && second) bar.style.setProperty("--bar-lift", -Math.max(0, second.offsetTop - 7) + "px");
      else { bar.style.removeProperty("--bar-lift"); open(false); }
    };
    var open = function (on) {
      bar.classList.toggle("open", on);
      if (menu) menu.setAttribute("aria-expanded", on ? "true" : "false");
    };
    lift();
    window.addEventListener("resize", lift);
    window.addEventListener("load", lift);
    if (menu) {
      menu.addEventListener("click", function () { open(!bar.classList.contains("open")); });
      ctl.addEventListener("click", function (e) { if (e.target.closest("a, #leaf, [data-mode]")) open(false); });
      document.addEventListener("click", function (e) { if (bar.classList.contains("open") && !bar.contains(e.target)) open(false); });
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape" || !bar.classList.contains("open")) return;
        // the keyboard goes back to the Menu only from inside it: from a list open in the text,
        // Escape took the keyboard off the page it was reading and up to the bar
        var inside = bar.contains(document.activeElement);
        open(false);
        if (inside) menu.focus();
      });
    }
  }
})();
