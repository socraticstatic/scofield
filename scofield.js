(function () {
  "use strict";
  var page = document.getElementById("page");
  var book = document.body.dataset.book;
  var flow = page && page.querySelector(".flow");
  if (!page || !book || !flow) return;

  var wide = window.matchMedia("(min-width: 1180px)");
  var notes = Array.prototype.slice.call(page.querySelectorAll(".note"));
  var cache = {};

  function anchorOf(note) {
    return page.querySelector('mark.lem[data-n="' + note.id + '"]') ||
      document.getElementById(note.dataset.v);
  }

  // ------------------------------------------------ notes level with text
  // A folded note shows its first lines. The references below the fold are in the sheet the note
  // opens to. Folded away they take no keyboard: the fold would scroll inside itself to show
  // them, and stay scrolled, its first lines gone.
  function stops() {
    notes.forEach(function (n) {
      var nb = n.querySelector(".nb");
      if (!nb) return;
      if (nb.scrollTop) nb.scrollTop = 0;
      var cut = nb.scrollHeight > nb.clientHeight + 1, floor = nb.getBoundingClientRect().bottom;
      Array.prototype.forEach.call(nb.querySelectorAll("a"), function (a) {
        var r = a.getClientRects()[0];
        if (cut && r && r.top >= floor - 1) a.tabIndex = -1; else a.removeAttribute("tabindex");
      });
    });
  }
  function layout() { seatNotes(); stops(); }
  function seatNotes() {
    var read = document.body.classList.contains("read");
    if (!wide.matches || read) {
      notes.forEach(function (n) { n.style.top = ""; });
      flow.style.minHeight = "";
      return;
    }
    var base = flow.getBoundingClientRect().top;
    // the note the address names is the one the reader came for: it is never folded
    var aim = named();
    var wants = notes.map(function (n) {
      n.classList.remove("tight", "slim", "line");
      n.style.removeProperty("--lines");
      n.removeAttribute("tabindex");
      n.removeAttribute("aria-haspopup");
      var a = anchorOf(n);
      return a ? a.getBoundingClientRect().top - base + 1 : null;
    });
    var floor = 0;
    notes.forEach(function (n, i) {
      var top = Math.max(wants[i] === null ? floor : wants[i], floor);
      n.style.top = top + "px";
      // A long note folds by degrees to the room it has before the next note's
      // words: fewer lines, then its headword and its thread, then the headword
      // alone. It opens on hover. A short note folds only once it has already
      // slipped below its words.
      var long = n.classList.contains("long");
      var late = wants[i] !== null && top - wants[i] > 90;
      var next = i + 1 < notes.length && wants[i + 1] !== null ? wants[i + 1] : Infinity;
      var room = next - top - GAP;
      if (n.id !== aim && n.offsetHeight > room && (long || late)) {
        n.tabIndex = 0;          // a folded note opens from the keyboard too
        n.setAttribute("aria-haspopup", "dialog");
        n.classList.add("tight");
        var k = long ? 3 : 2;
        n.style.setProperty("--lines", k);
        while (n.offsetHeight > room && k > 1) n.style.setProperty("--lines", --k);
        if (long && n.offsetHeight > room) {
          n.style.removeProperty("--lines");
          n.classList.remove("tight"); n.classList.add("slim");
          if (n.offsetHeight > room) { n.classList.remove("slim"); n.classList.add("line"); }
        }
      }
      // where the next note will be pushed down anyway, stand closer
      floor = top + n.offsetHeight + (next < top + n.offsetHeight + GAP ? 10 : GAP);
    });
    flow.style.minHeight = floor + "px";
  }
  var GAP = 18;

  // --------------------------------------------- note and words light up
  function pair(note, on) {
    var a = anchorOf(note);
    note.classList.toggle("on", on);
    if (a) a.classList.toggle("on", on);
  }
  notes.forEach(function (n) {
    n.addEventListener("mouseenter", function () { pair(n, true); });
    n.addEventListener("mouseleave", function () { pair(n, false); });
  });
  page.addEventListener("mouseover", function (e) {
    var m = e.target.closest("mark.lem");
    if (m) pair(document.getElementById(m.dataset.n), true);
  });
  page.addEventListener("mouseout", function (e) {
    var m = e.target.closest("mark.lem");
    if (m) pair(document.getElementById(m.dataset.n), false);
  });

  // What the address names. An address that cannot be decoded names nothing; it is not an error.
  function named() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch (err) { return ""; }
  }

  // -------------------------------------------------------------- data
  // Each book's verses and citations arrive as a script, so the edition
  // works from a server or straight from disk.
  var waiting = {};
  window.__scofield = function (id, data) { if (waiting[id]) waiting[id](data); };
  function load(id) {
    if (!cache[id]) {
      cache[id] = new Promise(function (resolve, reject) {
        waiting[id] = resolve;
        var s = document.createElement("script");
        s.src = "data/" + id + ".js";
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return cache[id];
  }

  // ------------------------------------------------------------ popover
  var pop = document.createElement("div");
  pop.className = "pop";
  pop.hidden = true;
  var popOwner = null;
  var hideTimer = 0;

  function place(target, host) {
    // set down again only where it is not already: taken out and put back, it lost the keyboard
    // a reader had in its list whenever the page moved
    if (pop.parentNode !== host) host.appendChild(pop);
    pop.hidden = false;
    pop.style.maxHeight = "";
    var r = target.getBoundingClientRect();
    var w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.min(Math.max(12, r.left), window.innerWidth - w - 12);
    // Below its words if it fits there, else above; where it fits on neither side it takes the
    // larger and scrolls inside it. It never lies over the words it speaks of.
    var below = window.innerHeight - 12 - (r.bottom + 8), above = r.top - 8 - 12;
    var top = r.bottom + 8;
    if (h > below) {
      if (h <= above) top = r.top - 8 - h;
      else if (above > below) { pop.style.maxHeight = Math.max(above, 60) + "px"; top = r.top - 8 - pop.offsetHeight; }
      else pop.style.maxHeight = Math.max(below, 60) + "px";
    }
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  }
  function hide() { pop.hidden = true; popOwner = null; }

  function showVerses(link) {
    var parts = link.dataset.r.split(";");
    popOwner = link;
    Promise.all(parts.map(function (p) {
      var m = /^(\w+) (\d+):(\d+)-(\d+)$/.exec(p);
      return load(m[1]).then(function (d) {
        var out = [];
        for (var v = +m[3]; v <= Math.min(+m[4], +m[3] + 5); v++) {
          var t = d.v[m[2] + ":" + v];
          if (t) out.push({ n: v, t: t });
        }
        // ends: this part runs to the last verse of its chapter
        return { more: +m[4] > +m[3] + 5, verses: out, book: m[1], c: +m[2], from: +m[3], ends: !d.v[m[2] + ":" + (+m[4] + 1)] };
      });
    })).then(function (groups) {
      if (popOwner !== link) return;
      // A range over chapters ("Jeremiah 1:1-36:23") comes as one part a chapter. Show where it
      // begins and say there is more; thirty-six chapters are not a preview.
      groups = groups.filter(function (g, i) {
        var a = groups[i - 1];
        if (!a || !a.ends || a.book !== g.book || g.c !== a.c + 1 || g.from !== 1) return true;
        var head = a; while (head.run) head = head.run;
        head.more = true; g.run = head; return false;
      });
      pop.textContent = "";
      var h = document.createElement("h4");
      h.textContent = link.textContent.trim().replace(/[,;.]+$/, "");
      pop.appendChild(h);
      groups.forEach(function (g) {
        var p = document.createElement("p");
        g.verses.forEach(function (x) {
          var s = document.createElement("sup");
          s.textContent = x.n;
          p.appendChild(s);
          p.appendChild(document.createTextNode(x.t + " "));
        });
        if (g.more) p.appendChild(document.createTextNode("\u2026"));
        if (g.verses.length) pop.appendChild(p);
      });
      place(link, link.closest("dialog") || document.body);
    });
  }

  document.addEventListener("mouseover", function (e) {
    var link = e.target.closest && e.target.closest("a.ref");
    if (link) { clearTimeout(hideTimer); showVerses(link); }
  });
  document.addEventListener("mouseout", function (e) {
    var link = e.target.closest && e.target.closest("a.ref");
    if (link && popOwner === link) hideTimer = setTimeout(hide, 120);
  });
  // A preview belongs to the link the keyboard is on, and a list of citing notes to its number:
  // when the keyboard moves to anything else they go, and do not lie over what it has moved to.
  document.addEventListener("focusin", function (e) {
    var link = e.target.closest && e.target.closest("a.ref");
    if (link) showVerses(link);
    else if (popOwner && e.target !== popOwner && !pop.contains(e.target)) hide();
  });
  // A preview of verses goes when the page moves. A list of citing notes is read and chosen from:
  // it goes with its verse number, and is put away when the number has left the screen.
  window.addEventListener("scroll", function () {
    if (!popOwner || pop.hidden || !popOwner.classList) return;
    if (popOwner.classList.contains("ref")) { hide(); return; }
    var r = popOwner.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) hide(); else place(popOwner, pop.parentNode);
  }, { passive: true });

  // ------------------------------------------------------ the long notes
  var sheet = document.createElement("dialog");
  sheet.className = "sheet";
  document.body.appendChild(sheet);
  sheet.addEventListener("click", function (e) {
    if (e.target === sheet || (e.target.closest && e.target.closest(".tail a"))) sheet.close();
  });
  sheet.addEventListener("close", hide);

  function openNote(note, arriving) {
    var verse = document.getElementById(note.dataset.v);
    var name = document.querySelector(".bt").textContent;
    var head = note.querySelector(".hw");
    sheet.textContent = "";
    var close = document.createElement("button");
    close.className = "close"; close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", function () { sheet.close(); });
    var where = document.createElement("p");
    where.className = "where"; where.id = "sheet-at";
    where.textContent = name + " " + note.querySelector(".at").textContent;
    var h = document.createElement("h2");
    h.id = "sheet-head";
    h.textContent = head ? head.textContent : "Note";
    sheet.setAttribute("aria-labelledby", "sheet-head sheet-at");     // a dialog is announced by its name
    var v = document.createElement("p");
    v.className = "verse";
    v.textContent = verse ? verse.textContent.replace(/^\d+/, "").trim() : "";
    var body = document.createElement("div");
    body.className = "body";
    body.innerHTML = note.querySelector(".nb").innerHTML;
    body.tabIndex = -1;
    // what the note leads to goes with it: its thread, and the notes it points to
    var tail = document.createElement("div");
    tail.className = "tail";
    Array.prototype.forEach.call(note.children, function (el) {
      if (el.classList.contains("thr") || el.classList.contains("to")) tail.appendChild(el.cloneNode(true));
    });
    [close, where, h, v, body].concat(tail.firstChild ? [tail] : []).forEach(function (el) { sheet.appendChild(el); });
    sheet.showModal();
    // The note's text takes the focus, for a keyboard and a reader of the screen, without the sheet
    // being moved to it: the iPhone's engine brought a long note's middle to the top, and its
    // headword and verse were above the screen.
    // (As a page finishes loading that engine shows whatever has the focus once more, so a note
    // opened on arrival gives the focus to its Close, which is at the top.)
    (arriving ? close : body).focus({ preventScroll: true });
    sheet.scrollTop = 0;
    requestAnimationFrame(function () { sheet.scrollTop = 0; });
  }
  page.addEventListener("keydown", function (e) {
    var n = e.target;
    if ((e.key === "Enter" || e.key === " ") && n.classList && n.classList.contains("note") && n.hasAttribute("tabindex")) {
      e.preventDefault();
      openNote(n);
    }
  });
  // A range asked for in the bar (ROM-3.html?to=26#v3-21): every verse of it is marked.
  // The range belongs to the verse it was asked from: a move to another verse of the chapter marks nothing.
  var rangeAt = location.hash;
  function markRange() {
    var from = /^#v(\d+)-(\d+)$/.exec(location.hash), asked = new URLSearchParams(location.search).get("to"), to = asked === "end" ? 999 : +(asked || 0), k, v;
    Array.prototype.forEach.call(page.querySelectorAll(".v.sel"), function (x) { x.classList.remove("sel"); });
    if (!from || location.hash !== rangeAt || !(to > +from[2])) return;
    for (k = +from[2]; k <= to; k++) { v = document.getElementById("v" + from[1] + "-" + k); if (v) v.classList.add("sel"); }
  }
  markRange();
  // Reading without the notes, his notes and headings are put away. An address that names one is
  // still answered: the note opens over its verse, and a heading leads to the verse under it.
  function arrive(t, first) {
    var away = document.body.classList.contains("read");
    if (away && t.classList.contains("note")) {
      var v = document.getElementById(t.dataset.v);
      if (v) v.scrollIntoView({ block: "center", behavior: "instant" });
      openNote(t, first);
    } else if (away && t.classList.contains("sub")) {
      var p = t.nextElementSibling, bar = document.querySelector(".bar");
      while (p && !p.querySelector(".v")) p = p.nextElementSibling;
      if (!p) return;
      p.scrollIntoView({ block: "start", behavior: "instant" });
      window.scrollBy({ top: -(Math.max(0, bar ? bar.getBoundingClientRect().bottom : 0) + 18), behavior: "instant" });
    } else if (first || t.classList.contains("note")) {
      // arrive, do not travel; a chapter opens at its head, a verse or note mid-screen
      // (a note taller than the room under the bar is shown from its head, not its middle)
      var bar = document.querySelector(".bar"), room = window.innerHeight - (bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0) - 24;
      var head = t.classList.contains("chead") || t.classList.contains("sub") || t.offsetHeight > room;
      t.scrollIntoView({ block: head ? "start" : "center", behavior: "instant" });
    }
  }
  // A verse the address names and the chapter does not have. The page opened at its head with
  // no word; the reader is told how far the chapter runs.
  function past() {
    var m = /^v(\d+)-(\d+)$/.exec(named()), last = 0, title = document.querySelector(".bt");
    if (!m || document.getElementById(m[0]) || !window.__desk || !window.__desk.tell) return;
    Array.prototype.forEach.call(page.querySelectorAll(".v[id^='v" + m[1] + "-']"), function (v) { last = Math.max(last, +v.id.split("-")[1]); });
    if (last && +m[2] > last) window.__desk.tell((title ? title.textContent.trim() + " " : "Chapter ") + m[1] + " has " + last + (last === 1 ? " verse." : " verses."));
  }
  window.addEventListener("hashchange", function () {
    markRange();
    layout();
    var t = document.getElementById(named());
    if (t) arrive(t, false); else past();
  });
  page.addEventListener("click", function (e) {
    var more = e.target.closest(".more");
    if (more) { openNote(more.closest(".note")); return; }
    var folded = e.target.closest(".note.tight, .note.slim, .note.line");
    if (folded && !e.target.closest("a")) { openNote(folded); return; }
    var m = e.target.closest("mark.lem");
    if (m && !document.body.classList.contains("read")) {
      var n = document.getElementById(m.dataset.n);
      // in one column a note stands after its paragraph, which can be screens away:
      // the word opens it where the reader is
      if (n.classList.contains("long") || !wide.matches) openNote(n);
      else n.scrollIntoView({ block: "center" });
    }
  });
  // A link inside the sheet that stays in this book closes the sheet first.
  sheet.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (a) sheet.close();
  });

  // ---------------------------------------------------------- citations
  function showCited(mark, items) {
    popOwner = mark;
    pop.textContent = "";
    var h = document.createElement("h4");
    h.textContent = "Cited in " + items.length + (items.length === 1 ? " note" : " notes");
    var ul = document.createElement("ul");
    items.forEach(function (it) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = it[1]; a.textContent = it[0];
      li.appendChild(a); ul.appendChild(li);
    });
    pop.appendChild(h); pop.appendChild(ul);
    place(mark, document.body);
  }
  // ------------------------------------------------- the page as printed
  var leafButton = document.getElementById("leaf");
  var leaves = [];
  function topVerse() {
    var vs = page.querySelectorAll(".v");
    var lo = 0, hi = vs.length - 1;
    while (lo < hi) {             // first verse whose foot is below the bar
      var mid = (lo + hi) >> 1;
      if (vs[mid].getBoundingClientRect().bottom < 70) lo = mid + 1; else hi = mid;
    }
    var m = /^v(\d+)-(\d+)$/.exec(vs[lo].id);
    return [+m[1], +m[2]];
  }
  function leafFor(c, v) {
    var best = leaves[0];
    for (var i = 0; i < leaves.length; i++) {
      if (leaves[i][1] < c || (leaves[i][1] === c && leaves[i][2] <= v)) best = leaves[i]; else break;
    }
    return leaves.indexOf(best);
  }
  window.__leafAt = function (c, v) { return leaves.length ? leaves[leafFor(c, v)][0] : null; };
  var pageSheet = document.createElement("dialog");
  pageSheet.className = "sheet leaf";
  document.body.appendChild(pageSheet);
  pageSheet.addEventListener("click", function (e) { if (e.target === pageSheet) pageSheet.close(); });
  // turned: 0 for Page before, 1 for Page after, when the reader has just turned the page
  function showLeaf(i, turned) {
    var l = leaves[i];
    pageSheet.textContent = "";
    var close = document.createElement("button");
    close.className = "close"; close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", function () { pageSheet.close(); });
    var where = document.createElement("p");
    where.className = "where"; where.id = "leaf-at";
    pageSheet.setAttribute("aria-labelledby", "leaf-at");
    where.textContent = "The 1917 page \u00b7 from " + document.querySelector(".bt").textContent + " " + l[1] + ":" + l[2];
    var nav = document.createElement("p");
    nav.className = "turn";
    [["\u2190 Page before", i - 1], ["Page after \u2192", i + 1]].forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = t[0]; b.disabled = t[1] < 0 || t[1] >= leaves.length;
      b.addEventListener("click", function () { showLeaf(t[1], t[1] > i ? 1 : 0); });
      nav.appendChild(b);
    });
    var img = document.createElement("img");
    img.alt = "Scan of the page of the 1917 Scofield Reference Bible that begins at " + l[1] + ":" + l[2];
    // the room a page takes is held while its scan comes; the scan's own shape is drawn when it has
    img.width = 1240; img.height = 1930;
    img.src = "pages/" + ("000" + l[0]).slice(-4) + ".jpg";
    var credit = document.createElement("p");
    credit.className = "credit";
    credit.textContent = "Scan: Graduate Theological Union copy, Internet Archive (scofieldreferenc0000revc).";
    var keep = document.createElement("button");
    keep.type = "button"; keep.className = "keeper";
    if (window.__desk) window.__desk.bind(keep, { id: book + ".leaf" + l[0], kind: "page", leaf: l[0], text: "",
      ref: "The 1917 page from " + document.querySelector(".bt").textContent + " " + l[1] + ":" + l[2],
      href: book + "-" + l[1] + ".html#v" + l[1] + "-" + l[2] }, "Keep this page");
    else keep.hidden = true;
    var keepLine = document.createElement("p");
    keepLine.className = "keepline";
    keepLine.appendChild(keep);
    [close, where, nav, keepLine, img, credit].forEach(function (el) { pageSheet.appendChild(el); });
    if (!pageSheet.open) pageSheet.showModal();
    pageSheet.scrollTop = 0;
    // the keyboard stays on the button that turned the page, or on its fellow at a book's first or last page
    if (turned != null) {
      var turns = nav.querySelectorAll("button"), to = turns[turned].disabled ? turns[1 - turned] : turns[turned];
      (to.disabled ? close : to).focus();
    }
  }
  function openLeaf() {
    if (!leaves.length) return;
    var t = topVerse();
    showLeaf(leafFor(t[0], t[1]));
  }
  if (leafButton) leafButton.addEventListener("click", openLeaf);
  // The page of 1917 in the rail follows the passage under the reader's eye.
  var plate = document.getElementById("plate"), plateSaid = document.getElementById("plate-n"), plateLeaf = 0;
  if (plate) plate.addEventListener("click", openLeaf);
  function followPlate() {
    if (!plate || !leaves.length || !wide.matches) return;
    var t = topVerse(), l = leaves[leafFor(t[0], t[1])][0];
    if (l === plateLeaf) return;
    var first = !plateLeaf;
    plateLeaf = l;
    if (first && plate.firstChild.src.slice(-8) === ("000" + l).slice(-4) + ".jpg") return;
    plate.firstChild.removeAttribute("height");
    plate.firstChild.src = "pages/t/" + ("000" + l).slice(-4) + ".jpg";
    if (plateSaid) plateSaid.textContent = "Page " + (l - 10) + ", 1917";
  }

  load(book).then(function (d) {
    leaves = d.leaf || [];
    if (leafButton && leaves.length) leafButton.hidden = false;
    followPlate();
    Object.keys(d.cited).forEach(function (key) {
      var v = document.getElementById("v" + key.replace(":", "-"));
      var num = v && v.querySelector(".vn, .cn");
      if (!num) return;
      num.classList.add("cited");
      num.title = d.cited[key].length + " citing";
      num.addEventListener("click", function (e) {
        if (!document.body.classList.contains("cite")) return;
        e.stopPropagation();
        if (popOwner === num) hide(); else showCited(num, d.cited[key]);
      });
      // by keyboard: Enter or the space bar opens the list and goes into it
      num.addEventListener("keydown", function (e) {
        if ((e.key !== "Enter" && e.key !== " ") || !document.body.classList.contains("cite")) return;
        e.preventDefault(); e.stopPropagation();
        if (popOwner === num) { hide(); return; }
        showCited(num, d.cited[key]);
        var first = pop.querySelector("a");
        if (first) first.focus({ preventScroll: true });
      });
    });
    reach();
  });
  // In Citations a cited verse number is a control, and the keyboard stops on it; out of
  // Citations it is a number again.
  function reach() {
    var on = document.body.classList.contains("cite");
    Array.prototype.forEach.call(page.querySelectorAll(".cited"), function (n) {
      // read aloud, "3, button" says nothing: the number says what it is and what it opens
      var k = parseInt(n.title, 10) || 0;
      if (on) { n.tabIndex = 0; n.setAttribute("role", "button"); n.setAttribute("aria-label", "Verse " + n.textContent.trim() + ", cited in " + k + (k === 1 ? " note" : " notes")); }
      else { n.removeAttribute("tabindex"); n.removeAttribute("role"); n.removeAttribute("aria-label"); }
    });
  }
  document.addEventListener("click", function (e) {
    if (!pop.hidden && !pop.contains(e.target) && popOwner && !popOwner.contains(e.target)) hide();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    // from inside a list of citing notes, the keyboard goes back to the number it came from
    var back = !pop.hidden && popOwner && pop.contains(document.activeElement) ? popOwner : null;
    hide();
    if (back && back.focus) back.focus({ preventScroll: true });
  });

  // ------------------------------------------------------------ controls
  var modeButtons = Array.prototype.slice.call(document.querySelectorAll("[data-mode]"));
  var citeButton = document.getElementById("cite");
  function apply(mode, cite) {
    document.body.classList.toggle("read", mode === "read");
    document.body.classList.toggle("cite", cite && mode !== "read");
    modeButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    });
    citeButton.setAttribute("aria-pressed", String(cite && mode !== "read"));
    var nt = document.getElementById("read-tog");
    if (nt) nt.setAttribute("aria-pressed", String(mode === "read"));
    citeButton.disabled = mode === "read";
    try {
      localStorage.setItem("scofield.mode", mode);
      localStorage.setItem("scofield.cite", cite ? "1" : "");
    } catch (err) { /* private windows refuse storage; the view still changes */ }
    hide();
    reach();
    layout();
  }
  var mode = "study", cite = false;
  try {
    mode = localStorage.getItem("scofield.mode") || "study";
    cite = !!localStorage.getItem("scofield.cite");
  } catch (err) { /* defaults stand */ }
  // The notes come and go between the paragraphs: the verse being read stays where it is.
  function keepPlace(change) {
    var bar = document.querySelector(".bar"), floor = bar ? bar.getBoundingClientRect().bottom : 0;
    var vs = page.querySelectorAll(".v"), at = null, i, y;
    for (i = 0; i < vs.length; i++) if (vs[i].getBoundingClientRect().bottom > floor) { at = vs[i]; break; }
    y = at && at.getBoundingClientRect().top;
    change();
    if (at && window.scrollY > 0) window.scrollBy({ top: at.getBoundingClientRect().top - y, behavior: "instant" });
  }
  modeButtons.forEach(function (b) {
    b.addEventListener("click", function () { keepPlace(function () { mode = b.dataset.mode; apply(mode, cite); }); });
  });
  var notesButton = document.getElementById("read-tog");
  if (notesButton) notesButton.addEventListener("click", function () {
    keepPlace(function () { mode = mode === "read" ? "study" : "read"; apply(mode, cite); });
  });
  citeButton.addEventListener("click", function () { cite = !cite; apply(mode, cite); });

  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; followPlate(); });
  }, { passive: true });

  // On a phone the view buttons live in the bar's Menu; on a wider screen, in the rail.
  var views = document.getElementById("views"), rail = page.querySelector(".rail"), ctl = document.getElementById("ctl");
  var phone = window.matchMedia("(max-width: 700px)");
  function seat() {
    if (!views || !rail || !ctl) return;
    if (phone.matches) ctl.insertBefore(views, ctl.firstChild); else rail.insertBefore(views, rail.firstChild);
  }
  seat();
  phone.addEventListener("change", function () { seat(); layout(); });

  // ---------------------------------------------------------------- start
  apply(mode, cite);
  wide.addEventListener("change", layout);
  window.addEventListener("resize", layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  window.addEventListener("load", function () {
    layout();
    if (location.hash) {
      var t = document.getElementById(named());
      if (t) arrive(t, true); else past();
    }
  });
})();
