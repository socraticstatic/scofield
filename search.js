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
  function terms(q) {
    var t = [], m, re = /"([^"]+)"|(\S+)/g;
    while ((m = re.exec(q))) t.push((m[1] || m[2]).toLowerCase());
    // at most eight terms of forty letters; the database holds to the same bounds
    return t.filter(function (x) { return x.length > 1; }).slice(0, 8).map(function (x) { return x.slice(0, 40); });
  }
  function matcher(ts) {
    var res = ts.map(function (t) {
      return new RegExp("(^|[^a-z])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    });
    return function (text) { for (var i = 0; i < res.length; i++) if (!res[i].test(text)) return false; return true; };
  }
  function mark(text, ts) {
    var re = new RegExp("(" + ts.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "ig");
    var html = "", last = 0, m;
    while ((m = re.exec(text))) {
      if (!m[0]) { re.lastIndex++; continue; }
      html += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
      last = m.index + m[0].length;
    }
    return html + esc(text.slice(last));
  }
  function clip(text, ts, n) {
    if (text.length <= n) return text;
    var at = text.toLowerCase().indexOf(ts[0]);
    var from = Math.max(0, at - 70);
    return (from ? "\u2026" : "") + text.slice(from, from + n) + "\u2026";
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
  function run(q) {
    var ts = terms(q), mine = ++asked;
    out.textContent = "";
    if (!ts.length) return;
    out.textContent = "Searching\u2026";
    db.rpc("find", { terms: ts }).then(function (f) { db.say("db"); return f; },
      function () { return onDisk(ts).then(function (f) { db.say("disk"); return f; }); })
      .then(function (f) { if (mine === asked) show(q, ts, f); });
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
    head.appendChild(document.createTextNode(" have every word of \u201c" + q + "\u201d."));
    out.appendChild(head);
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
        "</span>" + (r[4] ? '<span class="hw">' + esc(r[4]) + "</span>" : "") + "</a><span class=\"t\">" +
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
  if (named && named.c) { location.replace(named.href); return; }
  box.value = q;
  document.body.dataset.trail = q ? "Search: " + q : "Search";
  run(q);
  box.form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ref = window.__parseRef && window.__parseRef(box.value);
    if (ref) { location.href = ref.href; return; }
    history.replaceState(null, "", "search.html?q=" + encodeURIComponent(box.value.trim()));
    document.body.dataset.trail = "Search: " + box.value.trim();
    run(box.value.trim());
  });
})();
