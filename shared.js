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
    "1ti": "1TI", "2ti": "2TI", "1pe": "1PE", "2pe": "2PE", "1co": "1CO", "2co": "2CO"
  };
  function findBook(raw) {
    var k = raw.toLowerCase().replace(/[\s.]+/g, "");
    if (ALIAS[k]) k = ALIAS[k].toLowerCase();
    var i;
    for (i = 0; i < BOOKS.length; i++) if (BOOKS[i][0].toLowerCase() === k) return BOOKS[i];
    for (i = 0; i < BOOKS.length; i++) {
      if (BOOKS[i][1].toLowerCase().replace(/\s+/g, "").indexOf(k) === 0) return BOOKS[i];
    }
    return null;
  }
  // "rom 3 24", "1 cor 13:4", "John 3.16", "psalm 23"
  function parseRef(q) {
    var m = /^\s*((?:[1-3]\s*)?[a-z]+(?:\s+of\s+[a-z]+)?)\.?\s*(\d+)?(?:\s*[:.,\s]\s*(\d+))?\s*$/i.exec(q);
    if (!m) return null;
    var b = findBook(m[1]);
    if (!b) return null;
    var c = m[2] ? +m[2] : 0, v = m[3] ? +m[3] : 0;
    if (c > b[2]) return null;
    return { id: b[0], name: b[1], c: c, v: v,
      href: b[0] + ".html" + (c ? (v ? "#v" + c + "-" + v : "#c" + c) : "") };
  }
  window.__parseRef = parseRef;

  var box = document.getElementById("go");
  if (box) {
    var hint = document.getElementById("go-hint");
    var show = function () {
      var q = box.value.trim();
      var r = q && parseRef(q);
      hint.textContent = !q ? "" : r
        ? "Go to " + r.name + (r.c ? " " + r.c + (r.v ? ":" + r.v : "") : "")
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
      if (r && here === r.id + ".html") { box.value = ""; box.blur(); }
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
      hash = "#" + pick.value;
      label += " " + pick.value.slice(1);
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
    var to = a.getAttribute("href");
    if (to.charAt(0) === "#") return;
    // a move inside the same chapter is not a departure
    var same = to.split("#")[0] === (location.pathname.split("/").pop() || "index.html");
    if (same && !a.closest(".note, .pop, dialog")) return;
    leave(a);
  }, true);

  var trail = read();
  var file = location.pathname.split("/").pop() || "index.html";
  if (trail.length) {
    var wrap = document.createElement("nav");
    wrap.className = "trail";
    wrap.setAttribute("aria-label", "Where you have been");
    var last = trail[trail.length - 1];
    var back = document.createElement("a");
    back.className = "back";
    back.href = last.href;
    back.textContent = "\u2190 " + last.label;
    back.addEventListener("click", function () { write(trail.slice(0, -1)); });
    wrap.appendChild(back);
    if (trail.length > 1) {
      var more = document.createElement("button");
      more.type = "button";
      more.textContent = "Trail \u00b7 " + trail.length;
      var list = document.createElement("ol");
      list.hidden = true;
      trail.slice().reverse().forEach(function (t, i) {
        var li = document.createElement("li"), a = document.createElement("a");
        a.href = t.href; a.textContent = t.label;
        a.addEventListener("click", function () { write(trail.slice(0, trail.length - 1 - i)); });
        li.appendChild(a); list.appendChild(li);
      });
      var clear = document.createElement("button");
      clear.type = "button"; clear.className = "clear"; clear.textContent = "Clear";
      clear.addEventListener("click", function () { write([]); wrap.remove(); });
      more.addEventListener("click", function () { list.hidden = !list.hidden; clear.hidden = list.hidden; });
      clear.hidden = true;
      wrap.appendChild(more); wrap.appendChild(list); wrap.appendChild(clear);
    }
    // not shown while the reader is still on the place they left
    if (last.href !== file + location.search + location.hash) document.body.appendChild(wrap);
  }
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
      ctl.addEventListener("click", function (e) { if (e.target.closest("a, #leaf")) open(false); });
      document.addEventListener("click", function (e) { if (bar.classList.contains("open") && !bar.contains(e.target)) open(false); });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && bar.classList.contains("open")) { open(false); menu.focus(); }
      });
    }
  }
})();
