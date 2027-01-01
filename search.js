// Search every verse and every note. The database does the search; if it
// cannot be reached the whole text is fetched from disk and searched here,
// by the same rule, so the two give the same answer.
(function () {
  "use strict";
  var out = document.getElementById("results");
  var box = document.getElementById("q");
  var S = null, db = window.__db;
  var BOOKS = window.__books;
  if (!out || !db) return;

  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  // What stands at either end of a word and is neither a letter nor a figure, in any alphabet:
  // his Greek is searched for as it is printed.
  var EDGE;
  try { EDGE = new RegExp("^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$", "gu"); }
  catch (err) { EDGE = /^[\s.,;:!?()\[\]"']+|[\s.,;:!?()\[\]"']+$/g; }
  // What a keyboard adds is not what is asked for. A phone curls its quotation marks and its
  // apostrophes; a stop, a comma or a bracket comes along with a word taken from a sentence.
  function terms(q) {
    var t = [], m, re = /"([^"]+)"|(\S+)/g;
    q = q.replace(/[\u201c\u201d\u201e\u00ab\u00bb]/g, '"').replace(/[\u2018\u2019\u02bc]/g, "'");
    while ((m = re.exec(q))) t.push((m[1] || m[2]).toLowerCase().replace(EDGE, "").replace(/\s+/g, " "));
    // every term of forty letters at most; the database is sent the first eight (see narrow)
    return t.filter(function (x) { return x.length > 1; }).slice(0, 40).map(function (x) { return x.slice(0, 40); });
  }
  // What is asked for begins a word. Before it stands neither a letter nor a figure: "hind" is not
  // found in "behind", nor "5:1" in "15:1". The database holds to the same rule.
  // The page's two ligatures are letters: "sar" is not found in "C\u00e6sar".
  var BEFORE = "(^|[^a-z0-9\u00e6\u0153])";
  // The scripture and his notes are set with curled apostrophes and a keyboard types a straight one:
  // either is the other.
  function rx(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['\u2019]"); }
  // The scripture here keeps its old spellings: Saviour, honour, judgment, shew. A word typed
  // the way it is spelled now is looked for both ways. The list (tools/spell.py) holds only pairs
  // the verses bear out, and a word is matched by how it begins, so "honored" finds "honoured".
  var SPELL = window.__spell || {}, SPELT = Object.keys(SPELL).sort(function (a, b) { return b.length - a.length; });
  function printed(t) {
    // a phrase is respelled word by word
    if (t.indexOf(" ") >= 0) { var p = t.split(" ").map(function (w) { return printed(w) || w; }).join(" "); return p === t ? "" : p; }
    for (var i = 0; i < SPELT.length; i++) if (t.indexOf(SPELT[i]) === 0) return SPELL[SPELT[i]] + t.slice(SPELT[i].length);
    return "";
  }
  function forms(t) { var p = printed(t); return p ? [t, p] : [t]; }
  function either(t) { return "(?:" + forms(t).map(rx).join("|") + ")"; }
  function matcher(ts) {
    var res = ts.map(function (t) {
      return new RegExp(BEFORE + either(t), "i");
    });
    return function (text) { for (var i = 0; i < res.length; i++) if (!res[i].test(text)) return false; return true; };
  }
  // the longest first, so that "god's" is lit whole where "god" was asked for too
  function any(ts) {
    var all = [];
    ts.forEach(function (t) { all = all.concat(forms(t)); });
    return all.sort(function (a, b) { return b.length - a.length; }).map(rx).join("|");
  }
  // What is lit is what was found: the letters where they begin a word, by the rule of the search.
  function mark(text, ts) {
    var re = new RegExp(BEFORE + "(" + any(ts) + ")", "ig");
    var html = "", last = 0, m, at;
    while ((m = re.exec(text))) {
      if (!m[2]) { re.lastIndex++; continue; }
      at = m.index + m[1].length;
      html += esc(text.slice(last, at)) + "<mark>" + esc(m[2]) + "</mark>";
      last = at + m[2].length;
    }
    return html + esc(text.slice(last));
  }
  // A long note is shown round the first thing found in it, begun and ended at a word.
  function clip(text, ts, n) {
    if (text.length <= n) return text;
    var m = new RegExp(BEFORE + "(?:" + any(ts) + ")", "i").exec(text);
    var at = m ? m.index + m[1].length : 0, from = Math.max(0, at - 70), to, sp;
    if (from) { from = text.indexOf(" ", from) + 1; if (!from || from > at) from = at; }
    to = from + n;
    if (to < text.length) { sp = text.lastIndexOf(" ", to); if (sp > at) to = sp; }
    return (from ? "\u2026" : "") + text.slice(from, to) + (to < text.length ? "\u2026" : "");
  }

  var asked = 0;
  function onDisk(ts) {
    var load = S ? Promise.resolve() : db.script("data/search.js").then(function () { S = window.__search; });
    return load.then(function () {
      var ok = matcher(ts), notes = [], verses = [], i, r;
      for (i = 0; i < S.n.length; i++) { r = S.n[i]; if (ok(r[4] + " " + r[5])) notes.push(r); }
      for (i = 0; i < S.v.length; i++) { r = S.v[i]; if (ok(r[3])) verses.push(r); }
      return { n_notes: notes.length, n_verses: verses.length, notes: notes.slice(0, 80), verses: verses.slice(0, 300) };
    });
  }
  // The database looks for the letters as they are sent. A word with an apostrophe is asked for
  // twice, curled as the scripture and his notes are set and straight as it was typed, and the two
  // answers are one.
  function asked1(ts) {
    if (!ts.some(function (t) { return t.indexOf("'") >= 0; })) return db.rpc("find", { terms: ts });
    var curled = ts.map(function (t) { return t.replace(/'/g, "\u2019"); });
    return Promise.all([db.rpc("find", { terms: curled }), db.rpc("find", { terms: ts })]).then(function (r) {
      return { n_verses: r[0].n_verses + r[1].n_verses, n_notes: r[0].n_notes + r[1].n_notes,
        verses: r[0].verses.concat(r[1].verses).slice(0, 300), notes: r[0].notes.concat(r[1].notes).slice(0, 80) };
    });
  }
  // A word the scripture spells otherwise is asked for as typed and as printed. What has both
  // spellings is in both answers: it is asked for by itself and taken off, so nothing is counted
  // twice, and a place is listed once, in the order of the canon.
  function ask(ts) {
    var as = ts.map(function (t) { return printed(t) || t; });
    if (as.join("\n") === ts.join("\n")) return asked1(ts);
    var both = ts.concat(as.filter(function (t, i) { return t !== ts[i]; }));
    return Promise.all([asked1(ts), asked1(as), both.length <= 8 ? asked1(both) : null]).then(function (r) {
      var one = function (rows, n, cap, key) {
        var seen = {}, all = [];
        r[0][rows].concat(r[1][rows]).forEach(function (x) { var k = key(x); if (!seen[k]) { seen[k] = 1; all.push(x); } });
        all.sort(function (a, z) { return a[0] - z[0] || a[1] - z[1] || a[2] - z[2]; });
        var whole = r[0][rows].length >= r[0][n] && r[1][rows].length >= r[1][n];
        return { rows: all.slice(0, cap), n: whole ? all.length : r[0][n] + r[1][n] - (r[2] ? r[2][n] : 0) };
      };
      var v = one("verses", "n_verses", 300, function (x) { return x[0] + " " + x[1] + " " + x[2]; });
      var n = one("notes", "n_notes", 80, function (x) { return x[0] + " " + x[1] + " " + x[3]; });
      return { n_verses: v.n, n_notes: n.n, verses: v.rows, notes: n.rows };
    });
  }
  // The database takes eight words, and a verse pasted whole has more. When the whole answer is
  // in hand the words past the eighth are tried here, so that what is counted has every word.
  function narrow(f, rest) {
    if (!rest.length || f.n_verses > f.verses.length || f.n_notes > f.notes.length) return f;
    var ok = matcher(rest);
    var v = f.verses.filter(function (r) { return ok(r[3]); }), n = f.notes.filter(function (r) { return ok(r[4] + " " + r[5]); });
    return { n_verses: v.length, n_notes: n.length, verses: v, notes: n };
  }
  // Back from a result. The list is drawn after the page has loaded, too late for the browser to
  // put the reader where they were: the place is kept on leaving and returned to once the list stands.
  var KEY = "scofield.search.at", current = "";
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  var back = null;
  try { if (nav && nav.type === "back_forward") back = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (err) { back = null; }
  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem(KEY, JSON.stringify({ q: current, y: Math.round(window.scrollY) })); } catch (err) { /* no storage: the top of the list */ }
  });
  function run(q) {
    var all = terms(q), ts = all.slice(0, 8), rest = all.slice(8), mine = ++asked;
    out.textContent = "";
    if (!ts.length) {
      if (q.trim()) out.textContent = "A word of two letters or more can be searched for, or a passage opened: Rom 3:24.";
      return;
    }
    out.textContent = "Searching\u2026";
    ask(ts).then(function (f) { db.say("db"); return f; },
      function () { return onDisk(ts).then(function (f) { db.say("disk"); return f; }); })
      .then(function (f) {
        if (mine !== asked) return;
        show(q, all, narrow(f, rest));
        if (back && back.q === q && back.y) window.scrollTo({ top: back.y, behavior: "instant" });
        back = null;
      });
  }
  function show(q, ts, f) {
    out.textContent = "";
    var notes = f.notes, verses = f.verses;
    var head = document.createElement("p");
    head.className = "count";
    var said = function (n, one, many, id) {
      var text = n + (n === 1 ? " " + one : " " + many), a;
      if (!n) return document.createTextNode(text);
      a = document.createElement("a"); a.href = "#" + id; a.textContent = text;
      return a;
    };
    head.appendChild(said(f.n_verses, "verse", "verses", "in-scripture"));
    head.appendChild(document.createTextNode(" and "));
    head.appendChild(said(f.n_notes, "note", "notes", "in-notes"));
    // a phrase asked for in its own quotation marks is not given a second pair
    // and a sentence pasted with its own stop is not closed with a second
    var quoted = q.trim().replace(/^["\u201c]([^"\u201c\u201d]*)["\u201d]$/, "$1");
    head.appendChild(document.createTextNode(" have every word of \u201c" + quoted + "\u201d" + (/[.!?]$/.test(quoted) ? "" : ".")));
    out.appendChild(head);
    // said to a screen reader in one line; the list itself is not read aloud as it arrives
    var told = document.getElementById("said");
    if (told) told.textContent = head.textContent;
    function section(id, title, rows, cap, render, total) {
      if (!rows.length) return;
      var h = document.createElement("h2");
      h.id = id;
      h.textContent = title + (total > cap ? " \u00b7 first " + cap + " of " + total : "");
      out.appendChild(h);
      var ol = document.createElement("ol");
      rows.slice(0, cap).forEach(function (r) { var li = document.createElement("li"); li.innerHTML = render(r); ol.appendChild(li); });
      out.appendChild(ol);
    }
    var inNotes = function () { section("in-notes", "In Scofield\u2019s notes", notes, 80, function (r) {
      var b = BOOKS[r[0]];
      return '<a href="' + (r[1] ? b[0] + "-" + r[1] + ".html#" + r[3] : b[0] + ".html") + '"><span class="at">' + esc(b[1]) + (r[1] ? " " + r[1] + ":" + r[2] : "") +
        "</span>" + (r[4] ? '<span class="hw">' + mark(r[4], ts) + "</span>" : "") + "</a><span class=\"t\">" +
        mark(clip(r[5], ts, 260), ts) + "</span>";
    }, f.n_notes); };
    var inScripture = function () { section("in-scripture", "In the scripture", verses, 300, function (r) {
      var b = BOOKS[r[0]];
      return '<a href="' + b[0] + "-" + r[1] + ".html#v" + r[1] + "-" + r[2] + '"><span class="at">' + esc(b[1]) + " " + r[1] + ":" + r[2] +
        "</span></a><span class=\"t\">" + mark(r[3], ts) + "</span>";
    }, f.n_verses); };
    // Several words are most often a line of scripture half remembered; one word, a subject he wrote on.
    if (ts.length > 1 || /\s/.test(ts[0])) { inScripture(); inNotes(); } else { inNotes(); inScripture(); }
  }

  var q = new URLSearchParams(location.search).get("q") || "";
  // an address that names a chapter or a verse is a passage asked for, not a search
  var named = q && window.__parseRef && window.__parseRef(q);
  if (named && (named.c || named.over)) { location.replace(named.href); return; }
  function seek(q) {
    current = q;
    box.value = q;
    document.body.dataset.trail = q ? "Search: " + q : "Search";
    run(q);
  }
  seek(q);
  box.form.addEventListener("submit", function (e) {
    e.preventDefault();
    var now = box.value.trim(), ref = window.__parseRef && window.__parseRef(now);
    // as when the page is opened: a chapter or a verse named is a passage. A word is searched for,
    // though a book's name begins with it: "son" is not the Song of Solomon here.
    if (ref && (ref.c || ref.over)) { location.href = ref.href; return; }
    // each search stands behind the next, and Back returns to it
    if (now !== current) history.pushState(null, "", "search.html" + (now ? "?q=" + encodeURIComponent(now) : ""));
    seek(now);
  });
  window.addEventListener("popstate", function () {
    var was = new URLSearchParams(location.search).get("q") || "";
    if (was !== current) seek(was);     // not a heading followed within the page
  });
})();
