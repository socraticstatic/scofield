// The whole canon on one line. Each chapter is a bar; each link Scofield
// wrote from a note to another place is an arc. Arcs above the line reach
// forward in the canon, arcs below reach back.
(function () {
  "use strict";
  var canvas = document.getElementById("canon");
  var db = window.__db;
  if (!canvas || !db) return;
  // The whole figure in one screen: what is left of the window below it. Its height does not
  // wait on its data, nor does the height of the line under it, so nothing below is moved.
  function high(W) {
    var top = canvas.getBoundingClientRect().top + window.scrollY;
    return W < 700 ? Math.round(Math.max(300, Math.min(420, W * 0.95)))
      : Math.round(Math.min(700, Math.max(400, window.innerHeight - top - 46)));
  }
  (function () {
    var W = canvas.parentNode.clientWidth, line = document.getElementById("readout"), lead = canvas.getAttribute("data-lead");
    canvas.style.width = W + "px"; canvas.style.height = high(W) + "px";
    if (line && lead && !line.textContent) { line.textContent = lead; line.style.minHeight = line.offsetHeight + "px"; line.textContent = ""; }
  })();
  // The database first; the copy on disk if it cannot be reached.
  db.rpc("map_overview").then(function (M) {
    db.say("db");
    start(M, function (r) { return db.rpc("chapter_links", { lo: r.from, hi: r.to }); });
  }, function () {
    return db.script("data/map.js").then(function () {
      var M = window.__map;
      db.say("disk");
      start(M, function (r) {
        return Promise.resolve(M.links.filter(function (l) {
          return (l[0] >= r.from && l[0] <= r.to) || (l[1] >= r.from && l[1] <= r.to);
        }));
      });
    });
  });
  function start(M, linksFor) {
  var ctx = canvas.getContext("2d");
  var readout = document.getElementById("readout");
  var panel = document.getElementById("links");
  var pickThread = document.getElementById("thread");
  var css = getComputedStyle(document.documentElement);
  var INK = css.getPropertyValue("--ink").trim(), RUBRIC = css.getPropertyValue("--rubric").trim();
  var RULE = css.getPropertyValue("--rule").trim(), MUTED = css.getPropertyValue("--muted").trim();
  var N = M.ch.length, BAND = 56, STRIP = 26, PAD = 28;
  var W, H, mid, cw, base = document.createElement("canvas");
  var bookOf = new Array(N);
  M.books.forEach(function (b, i) { for (var k = 0; k < b[3]; k++) bookOf[b[2] - 1 + k] = i; });
  var out = [], inn = [];
  for (var i = 0; i < N; i++) { out.push([]); inn.push([]); }
  M.e.forEach(function (e) { out[e[0] - 1].push(e); inn[e[1] - 1].push(e); });
  var sel = null;      // {from, to} chapter range, pinned by a click
  var hover = null;
  var thread = null;

  function x(ch) { return PAD + (ch - 0.5) * cw; }
  function label(a, b) {
    var ba = M.books[bookOf[a - 1]], bb = M.books[bookOf[b - 1]];
    if (a === b) return ba[1] + " " + (a - ba[2] + 1);
    return ba === bb && a === ba[2] && b === ba[2] + ba[3] - 1 ? ba[1] : ba[1] + " to " + bb[1];
  }
  function arc(c, e, alpha, colour, width) {
    var a = x(e[0]), b = x(e[1]), rx = Math.abs(b - a) / 2;
    var ry = rx * ((mid - BAND / 2 - 14) / ((W - 2 * PAD) / 2));
    c.strokeStyle = colour; c.globalAlpha = alpha; c.lineWidth = width;
    c.beginPath();
    if (e[1] > e[0]) c.ellipse((a + b) / 2, mid - BAND / 2, rx, ry, 0, Math.PI, 0);
    else c.ellipse((a + b) / 2, mid + BAND / 2 + STRIP, rx, ry, 0, 0, Math.PI);
    c.stroke();
  }
  function size() {
    var dpr = window.devicePixelRatio || 1;
    W = canvas.parentNode.clientWidth; PAD = W < 700 ? 8 : 28;
    H = high(W);
    mid = H / 2 - STRIP / 2;
    cw = (W - 2 * PAD) / N;
    [canvas, base].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    var c = base.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    M.e.forEach(function (e) { arc(c, e, Math.min(0.5, 0.07 + 0.035 * e[2]), INK, 0.7); });
    c.globalAlpha = 1;
    // book strip, then the chapter bars
    M.books.forEach(function (b, i) {
      var x0 = PAD + (b[2] - 1) * cw, w = b[3] * cw;
      c.fillStyle = i % 2 ? RULE : MUTED; c.globalAlpha = i % 2 ? 0.9 : 0.55;
      c.fillRect(x0, mid + BAND / 2 + 3, w - 0.6, 5);
      c.globalAlpha = 1;
      c.font = "600 9.5px " + css.getPropertyValue("--serif");
      var name = b[1].toUpperCase();
      if (c.measureText(name).width + 8 < w) {
        c.fillStyle = INK; c.globalAlpha = 0.72; c.textAlign = "center";
        c.fillText(name, x0 + w / 2, mid + BAND / 2 + 20);
        c.globalAlpha = 1;
      }
    });
    for (var i = 0; i < N; i++) {
      var h = Math.max(2, M.ch[i] / 176 * BAND);
      c.fillStyle = INK; c.globalAlpha = 0.72;
      c.fillRect(PAD + i * cw + 0.15, mid - h / 2, Math.max(0.6, cw - 0.3), h);
    }
    c.globalAlpha = 1;
    // the two testaments
    var nt = PAD + (M.books[39][2] - 1) * cw;
    c.strokeStyle = RUBRIC; c.lineWidth = 1; c.beginPath();
    c.moveTo(nt - 0.5, mid - BAND / 2 - 8); c.lineTo(nt - 0.5, mid + BAND / 2 + STRIP); c.stroke();
    draw();
  }
  // The chapters most links arrive at, named on the figure itself.
  var hubs = [];
  (function () {
    var inn = {};
    M.e.forEach(function (e) { inn[e[1]] = (inn[e[1]] || 0) + e[2]; });
    hubs = Object.keys(inn).map(function (k) { return [+k, inn[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
  })();
  function annotate(ctx) {
    var paper = css.getPropertyValue("--paper").trim(), rows = hubs.slice().sort(function (a, b) { return a[0] - b[0]; });
    ctx.font = "italic 12.5px " + css.getPropertyValue("--serif"); ctx.textBaseline = "middle";
    rows.forEach(function (h, k) {
      var px = x(h[0]), right = px > W * 0.55, ty = mid - BAND / 2 - 30 - 21 * (right ? rows.length - 1 - k : k);
      var text = label(h[0], h[0]) + " \u00b7 " + h[1] + " links arrive";
      ctx.strokeStyle = INK; ctx.globalAlpha = 0.7; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(px + 0.5, mid - BAND / 2 - 2); ctx.lineTo(px + 0.5, ty); ctx.lineTo(px + (right ? -10 : 10), ty); ctx.stroke();
      ctx.globalAlpha = 1; ctx.textAlign = right ? "right" : "left";
      ctx.lineWidth = 5; ctx.strokeStyle = paper; ctx.lineJoin = "round";
      ctx.strokeText(text, px + (right ? -14 : 14), ty);
      ctx.fillStyle = INK; ctx.fillText(text, px + (right ? -14 : 14), ty);
    });
  }
  function draw() {
    var dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var focus = hover || sel;
    ctx.globalAlpha = focus || thread ? 0.28 : 0.62;   // quiet enough for the words laid over it
    ctx.drawImage(base, 0, 0);
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (thread) {
      thread[3].forEach(function (ch, i) {
        // a thread fans into its summary; a chain steps from each place to the next
        if (thread[4]) { if (ch !== thread[4]) arc(ctx, [ch, thread[4], 1], 0.5, RUBRIC, 0.9); }
        else if (i) arc(ctx, [thread[3][i - 1], ch, 1], 0.7, RUBRIC, 1);
      });
      ctx.globalAlpha = 1; ctx.fillStyle = RUBRIC;
      thread[3].forEach(function (ch) { ctx.fillRect(x(ch) - 0.8, mid - BAND / 2 - 5, 1.6, BAND + 10); });
      if (thread[4]) { ctx.beginPath(); ctx.arc(x(thread[4]), mid, 5, 0, Math.PI * 2); ctx.fill(); }
    }
    if (focus) {
      var a, k;
      for (a = focus.from; a <= focus.to; a++) {
        for (k = 0; k < inn[a - 1].length; k++) arc(ctx, inn[a - 1][k], 0.5, INK, 0.9);
      }
      for (a = focus.from; a <= focus.to; a++) {
        for (k = 0; k < out[a - 1].length; k++) arc(ctx, out[a - 1][k], 0.8, RUBRIC, 1.1);
      }
      ctx.globalAlpha = 1; ctx.fillStyle = RUBRIC;
      ctx.fillRect(PAD + (focus.from - 1) * cw, mid - BAND / 2 - 3, (focus.to - focus.from + 1) * cw, BAND + 6);
    }
    ctx.globalAlpha = 1;
    if (!focus && !thread && W >= 760) annotate(ctx);   // the figure says something before it is touched
  }
  // What leaves the chapter or the book, and what comes to it from outside. For a book the links
  // between its own chapters are neither: counted, they gave Genesis 543 arriving "from elsewhere"
  // over a list of 295.
  function count(r) {
    var o = 0, n = 0;
    for (var a = r.from; a <= r.to; a++) {
      out[a - 1].forEach(function (e) { if (e[1] < r.from || e[1] > r.to) o += e[2]; });
      inn[a - 1].forEach(function (e) { if (e[0] < r.from || e[0] > r.to) n += e[2]; });
    }
    return [o, n];
  }
  function lead() {
    return "Most links arrive at " + hubs.slice(0, 3).map(function (h) { return label(h[0], h[0]) + " (" + h[1] + ")"; }).join(", ") +
      ". Move across the line; click a chapter, or a book in the strip beneath it.";
  }
  // The line under the figure is long before the figure is touched and short after. Left to
  // itself it gave up a line of height at the first move of the pointer, the page moved under
  // the pointer, and the click fell on another chapter. It keeps the height of its longest state.
  function hold() {
    var was = readout.textContent;
    readout.style.minHeight = ""; readout.textContent = lead();
    readout.style.minHeight = readout.offsetHeight + "px"; readout.textContent = was;
  }
  function tell(r) {
    if (!r) {
      readout.textContent = thread
        ? (thread[4]
          ? thread[1] + ": " + thread[2] + " places send the reader to " + label(thread[4], thread[4]) + "."
          : thread[1] + ": " + thread[2] + " places, each naming the next, read from the 1917 pages.")
        : lead();
      return;
    }
    var c = count(r);
    readout.textContent = label(r.from, r.to) + " \u00b7 its notes send " + c[0] +
      (c[0] === 1 ? " link" : " links") + " out \u00b7 " + c[1] + " arrive from elsewhere";
  }
  function at(ev) {
    var r = canvas.getBoundingClientRect();
    var px = ev.clientX - r.left, py = ev.clientY - r.top;
    var ch = Math.floor((px - PAD) / cw) + 1;
    if (ch < 1 || ch > N) return null;
    if (py > mid + BAND / 2 && py < mid + BAND / 2 + STRIP) {
      var b = M.books[bookOf[ch - 1]];
      return { from: b[2], to: b[2] + b[3] - 1 };
    }
    return { from: ch, to: ch };
  }
  function list(r) {
    panel.textContent = "";
    var mine = ++asked;
    if (!r) return;
    panel.textContent = "Reading the links\u2026";
    linksFor(r).then(function (rows) { if (mine === asked) show(r, rows); })
      .catch(function () { if (mine === asked) panel.textContent = "The links could not be read just now."; });
  }
  var asked = 0;
  function show(r, rows) {
    panel.textContent = "";
    var h = document.createElement("h2");
    h.textContent = label(r.from, r.to);
    panel.appendChild(h);
    [["Its notes send the reader to", function (l) { return l[0] >= r.from && l[0] <= r.to; }, 3, 2],
     ["Notes elsewhere send the reader here", function (l) { return !(l[0] >= r.from && l[0] <= r.to); }, 2, 3]
    ].forEach(function (g) {
      var mine = rows.filter(g[1]);
      var sec = document.createElement("section");
      var t = document.createElement("h3");
      t.textContent = g[0] + " \u00b7 " + mine.length;
      sec.appendChild(t);
      var ol = document.createElement("ol");
      mine.forEach(function (l) {
        var li = document.createElement("li");
        var a = document.createElement("a"); a.href = l[4]; a.textContent = l[2];
        var arrow = document.createElement("span"); arrow.textContent = " \u2192 ";
        var b = document.createElement("a"); b.href = l[5]; b.textContent = l[3];
        li.appendChild(a); li.appendChild(arrow); li.appendChild(b);
        ol.appendChild(li);
      });
      sec.appendChild(ol);
      panel.appendChild(sec);
    });
    // the list is written below the figure, often below the screen: its name is brought to the
    // foot of the window, with a few of its rows, and the figure stays where it was
    h.scrollIntoView({ block: "nearest" });
  }
  canvas.addEventListener("mousemove", function (ev) {
    var r = at(ev);
    if ((r && hover && r.from === hover.from && r.to === hover.to) || (!r && !hover)) return;
    hover = r; draw(); tell(hover || sel);
  });
  canvas.addEventListener("mouseleave", function () { hover = null; draw(); tell(sel); });
  function pick(r) {
    sel = r && sel && r.from === sel.from && r.to === sel.to ? null : r;
    draw(); tell(sel); list(sel);
    document.body.dataset.trail = sel ? "Map: " + label(sel.from, sel.to) : "The map";
  }
  canvas.addEventListener("click", function (ev) { pick(at(ev)); });
  // The figure under the keyboard, which until now could not touch it: the arrows go along the
  // line a chapter at a time, down to the strip of books and along it a book at a time, and
  // Enter or the space bar chooses as a click does.
  canvas.tabIndex = 0;
  var onBooks = false;
  function bookAt(ch) { var b = M.books[bookOf[ch - 1]]; return { from: b[2], to: b[2] + b[3] - 1 }; }
  canvas.addEventListener("keydown", function (ev) {
    var k = ev.key, r = hover || sel || { from: 1, to: 1 }, ch = r.from, step;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (k === "Enter" || k === " ") { ev.preventDefault(); pick(hover || sel); return; }
    if (r.to !== r.from) onBooks = true;
    if (k === "ArrowDown") onBooks = true;
    else if (k === "ArrowUp") onBooks = false;
    else if (k === "ArrowRight" || k === "ArrowLeft") {
      step = k === "ArrowRight" ? 1 : -1;
      ch = onBooks ? M.books[Math.max(0, Math.min(M.books.length - 1, bookOf[ch - 1] + step))][2]
        : Math.max(1, Math.min(N, ch + step));
    } else if (k === "Home") ch = 1;
    else if (k === "End") ch = N;
    else return;
    ev.preventDefault();
    hover = onBooks ? bookAt(ch) : { from: ch, to: ch };
    draw(); tell(hover);
  });
  canvas.addEventListener("focus", function () {
    if (!canvas.matches(":focus-visible")) return;
    hover = sel || { from: 1, to: 1 }; draw(); tell(hover);
  });
  canvas.addEventListener("blur", function () { if (hover) { hover = null; draw(); tell(sel); } });
  // One order whether the list came from the database or from disk: the threads before the
  // chains, the longest first, then by name.
  var chain = function (t) { return /\(chain\)$/.test(t[1]) ? 1 : 0; };
  M.threads.map(function (t, i) { return i; }).sort(function (a, b) {
    var x = M.threads[a], y = M.threads[b];
    return chain(x) - chain(y) || y[2] - x[2] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
  }).forEach(function (i) {
    var t = M.threads[i], o = document.createElement("option");
    o.value = i; o.textContent = t[1] + " \u00b7 " + t[2];
    pickThread.appendChild(o);
  });
  pickThread.addEventListener("change", function () {
    thread = this.value === "" ? null : M.threads[+this.value];
    var open = document.getElementById("open-thread");
    open.hidden = !thread;
    if (thread) { open.href = thread[5]; sel = null; list(null); }   // the thread has the floor
    draw(); tell(thread ? null : (hover || sel));
  });
  var want = new URLSearchParams(location.search).get("thread");
  if (want) {
    M.threads.forEach(function (t, i) { if (t[0] === want) { pickThread.value = i; pickThread.dispatchEvent(new Event("change")); } });
  }
  document.body.dataset.trail = "The map";
  window.addEventListener("resize", function () { size(); hold(); });
  size(); tell(null); hold();
  }
})();
