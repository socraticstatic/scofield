// The threads, all at once. Each line is one of Scofield's summary notes:
// a red mark where the note stands, a stroke for each place that points to
// it, the canon running left to right. The lines are in the order the notes
// stand in, so the red marks step down the page from Genesis to Revelation.
(function () {
  "use strict";
  var canvas = document.getElementById("loom");
  var db = window.__db;
  if (!canvas || !db) return;
  // The figure's height is known before its lines are: so many notes, so much window. It takes
  // that room at once, and the line under it the height of what it says at rest, so that nothing
  // below is moved when the data come.
  var REST = "Move down the lines to name each note; click one to follow it.", TOP = 34, FOOT = 24;
  function rowsOf(n) {
    var room = window.innerHeight - (canvas.getBoundingClientRect().top + window.scrollY) - 78;
    return Math.max(3, Math.min(7, (room - TOP - FOOT) / n));
  }
  (function () {
    var n = +canvas.getAttribute("data-n"), line = document.getElementById("readout");
    if (n) { canvas.style.width = canvas.parentNode.clientWidth + "px"; canvas.style.height = Math.round(TOP + n * rowsOf(n) + FOOT) + "px"; }
    if (line && !line.textContent) { line.textContent = REST; line.style.minHeight = line.offsetHeight + "px"; line.textContent = ""; }
  })();
  db.rpc("threads_overview").then(function (D) { db.say("db"); start(D); }, function () {
    return db.script("data/threads.js").then(function () { db.say("disk"); start(window.__threads); });
  });

  function start(D) {
    var ctx = canvas.getContext("2d");
    var readout = document.getElementById("readout");
    var found = document.getElementById("found");
    var one = document.getElementById("one");
    var css = getComputedStyle(document.documentElement);
    var INK = css.getPropertyValue("--ink").trim(), RUBRIC = css.getPropertyValue("--rubric").trim();
    var RULE = css.getPropertyValue("--rule").trim(), MUTED = css.getPropertyValue("--muted").trim();
    var PAPER = css.getPropertyValue("--paper").trim(), SERIF = css.getPropertyValue("--serif");
    var T = D.threads, B = D.books, V = D.verses, n = T.length;
    var W, H, rowH, x0, x1, top, GUT, hover = -1, sel = -1, notes = [];
    var NT = B[39][2];                       // Matthew's first verse

    function name(t) { return t[1]; }
    function many(k, one, more) { return k + " " + (k === 1 ? one : more); }
    function x(v) { return x0 + (v - 0.5) / V * (x1 - x0); }
    function y(i) { return top + i * rowH + rowH / 2; }
    function bookAt(v) { for (var i = B.length - 1; i >= 0; i--) if (v >= B[i][2]) return i; return 0; }

    // What the figure shows, said in words: counted from the data, not written by hand.
    (function () {
      var before = 0, after = 0, among = 0, nt = 0, per = {};
      T.forEach(function (t) {
        var s = t[4][0], b = 0, a = 0;
        t[6].forEach(function (p) { if (p[0] < s) b++; else if (p[0] > s) a++; });
        if (!b) before++; else if (!a) after++; else among++;
        if (s >= NT) nt++;
        var k = bookAt(s); per[k] = (per[k] || 0) + 1;
      });
      var most = Object.keys(per).sort(function (p, q) { return per[q] - per[p]; })[0];
      var places = T.reduce(function (sum, t) { return sum + t[3]; }, 0);
      if (found) found.textContent = n + " notes hold " + places.toLocaleString("en-US") + " places. " +
        before + " stand ahead of every place that points to them, " + after + " behind them all, " + among +
        " in their midst. " + per[most] + " of the notes stand in " + B[most][1] + ".";
    })();

    // The largest threads are named on the figure itself.
    var named = T.map(function (t, i) { return [i, t[3]]; }).sort(function (a, b) { return b[1] - a[1]; });

    function size() {
      var dpr = window.devicePixelRatio || 1;
      W = canvas.parentNode.clientWidth;
      GUT = W >= 1100 ? 250 : W >= 860 ? 210 : 0;          // room at the right for the names
      x0 = 8; x1 = W - GUT - 6; top = TOP;
      rowH = rowsOf(n);
      H = Math.round(top + n * rowH + FOOT);
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      // which names, and where: as many of the largest as fit without touching
      notes = [];
      if (GUT) {
        var want = named.slice(0, Math.max(6, Math.min(14, Math.floor(n * rowH / 44))))
          .map(function (a) { return { i: a[0], y: y(a[0]) }; }).sort(function (a, b) { return a.y - b.y; });
        var gap = 31, k;
        for (k = 1; k < want.length; k++) if (want[k].y < want[k - 1].y + gap) want[k].y = want[k - 1].y + gap;
        var over = want.length ? want[want.length - 1].y - (H - FOOT - 12) : 0;
        if (over > 0) {
          want[want.length - 1].y -= over;
          for (k = want.length - 2; k >= 0; k--) if (want[k].y > want[k + 1].y - gap) want[k].y = want[k + 1].y - gap;
        }
        notes = want;
      }
      draw();
    }

    function row(i, alpha, strong) {
      var t = T[i], yy = y(i), p = t[6], s = t[4][0];
      var lo = Math.min(p[0][0], s), hi = Math.max(p[p.length - 1][0], s);
      ctx.globalAlpha = alpha * (strong ? 0.55 : 0.26); ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x(lo), yy); ctx.lineTo(x(hi), yy); ctx.stroke();
      ctx.fillStyle = INK; ctx.globalAlpha = alpha * (strong ? 1 : 0.9);
      var h = Math.max(2.4, rowH - 1.1), w = strong ? 1.8 : 1.3;
      for (var k = 0; k < p.length; k++) ctx.fillRect(x(p[k][0]) - w / 2, yy - h / 2, w, h);
      ctx.fillStyle = RUBRIC; ctx.globalAlpha = alpha;
      var r = Math.max(2.1, Math.min(3.4, rowH / 2 + 0.5)) + (strong ? 1.2 : 0);
      ctx.beginPath(); ctx.arc(x(s), yy, r, 0, Math.PI * 2); ctx.fill();
    }

    function draw() {
      var dpr = window.devicePixelRatio || 1, i, focus = hover >= 0 ? hover : sel;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // the canon across the head: a band for each book, named where there is room
      ctx.textBaseline = "alphabetic";
      B.forEach(function (b, k) {
        var a = x(b[2] - 0.5 + 0.5), w = b[3] / V * (x1 - x0);
        ctx.fillStyle = k % 2 ? RULE : MUTED; ctx.globalAlpha = k % 2 ? 0.95 : 0.5;
        ctx.fillRect(a, top - 9, Math.max(0.5, w - 0.6), 4);
        ctx.font = "600 9.5px " + SERIF; ctx.textAlign = "center";
        var label = b[1].toUpperCase();
        if (ctx.measureText(label).width + 10 < w) {
          ctx.globalAlpha = 0.8; ctx.fillStyle = INK; ctx.fillText(label, a + w / 2, top - 15);
        }
      });
      // the two testaments
      var nx = Math.round(x(NT - 0.5)) + 0.5;
      ctx.globalAlpha = 0.55; ctx.strokeStyle = MUTED; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(nx, top - 4); ctx.lineTo(nx, H - FOOT + 4); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.9; ctx.fillStyle = MUTED; ctx.font = "600 9.5px " + SERIF; ctx.textAlign = "center";
      try { ctx.letterSpacing = "1.4px"; } catch (e) {}
      ctx.fillText("OLD TESTAMENT", (x0 + nx) / 2, H - 5); ctx.fillText("NEW TESTAMENT", (nx + x1) / 2, H - 5);
      try { ctx.letterSpacing = "0px"; } catch (e) {}
      // where the notes stand: one line through the red marks
      ctx.globalAlpha = focus >= 0 ? 0.14 : 0.3; ctx.strokeStyle = RUBRIC; ctx.lineWidth = 1;
      ctx.beginPath();
      for (i = 0; i < n; i++) { if (i) ctx.lineTo(x(T[i][4][0]), y(i)); else ctx.moveTo(x(T[i][4][0]), y(i)); }
      ctx.stroke();
      for (i = 0; i < n; i++) if (i !== focus) row(i, focus >= 0 ? 0.3 : 1, false);
      if (focus >= 0) {
        ctx.globalAlpha = 1; ctx.fillStyle = css.getPropertyValue("--wash").trim() || RULE;
        ctx.fillRect(x0, y(focus) - Math.max(rowH, 9) / 2, x1 - x0, Math.max(rowH, 9));
        row(focus, 1, true);
      }
      ctx.globalAlpha = 1;
      if (GUT) notes.forEach(function (a) { call(a, focus); });
      ctx.textBaseline = "alphabetic";
      if (focus >= 0 && !(GUT && notes.some(function (a) { return a.i === focus; }))) tag(focus);
    }

    // A name in the right-hand margin, tied to its line.
    function call(a, focus) {
      var t = T[a.i], yy = y(a.i), p = t[6], end = x(Math.max(p[p.length - 1][0], t[4][0])), lx = x1 + 16;
      var quiet = focus >= 0 && focus !== a.i;
      ctx.globalAlpha = quiet ? 0.12 : 0.42; ctx.strokeStyle = INK; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(end + 5, yy); ctx.lineTo(x1 + 4, yy); ctx.lineTo(lx + 4, a.y); ctx.lineTo(lx + 12, a.y); ctx.stroke();
      ctx.globalAlpha = quiet ? 0.3 : 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = INK; ctx.font = "italic 14px " + SERIF;
      ctx.fillText(fit(name(t), GUT - 34), lx + 16, a.y + 1);
      ctx.fillStyle = MUTED; ctx.font = "10.5px " + SERIF;
      ctx.fillText(many(t[3], "place", "places") + " \u00b7 " + t[4][1], lx + 16, a.y + 14);
      ctx.globalAlpha = 1;
    }
    function fit(s, w) {
      if (ctx.measureText(s).width <= w) return s;
      while (s.length > 4 && ctx.measureText(s + "\u2026").width > w) s = s.slice(0, -1);
      return s.replace(/[\s,;:]+$/, "") + "\u2026";
    }
    // The name of the line under the pointer, set beside its red mark.
    function tag(i) {
      var t = T[i], sx = x(t[4][0]), yy = y(i), text = name(t), sub = many(t[3], "place", "places") + " \u00b7 " + t[4][1];
      ctx.font = "italic 14px " + SERIF;
      var w = Math.max(ctx.measureText(text).width, 150), right = sx + 14 + w > x1;
      var up = yy > H - 40, ty = up ? yy - 24 : yy + 20, tx = right ? sx - 12 : sx + 12;
      ctx.textAlign = right ? "right" : "left"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
      ctx.lineWidth = 6; ctx.strokeStyle = PAPER; ctx.strokeText(text, tx, ty);
      ctx.fillStyle = INK; ctx.fillText(text, tx, ty);
      ctx.font = "10.5px " + SERIF; ctx.strokeText(sub, tx, ty + 13);
      ctx.fillStyle = MUTED; ctx.fillText(sub, tx, ty + 13);
    }

    function tell(i) {
      if (i < 0) {
        readout.textContent = REST;
        return;
      }
      var t = T[i], s = t[4][0], b = 0, a = 0;
      t[6].forEach(function (p) { if (p[0] < s) b++; else if (p[0] > s) a++; });
      readout.textContent = name(t) + " \u00b7 the note stands at " + t[4][1] + " \u00b7 " + many(b, "place", "places") + " before it, " + a + " after";
    }
    function at(ev) {
      var r = canvas.getBoundingClientRect(), py = ev.clientY - r.top, px = ev.clientX - r.left;
      if (GUT && px > x1 + 10) {                      // a name in the margin answers for its line
        for (var k = 0; k < notes.length; k++) if (Math.abs(py - notes[k].y - 4) < 15) return notes[k].i;
        return -1;
      }
      var i = Math.floor((py - top) / rowH);
      return i >= 0 && i < n ? i : -1;
    }
    canvas.addEventListener("pointermove", function (ev) {
      var i = at(ev);
      canvas.style.cursor = i >= 0 ? "pointer" : "default";
      if (i === hover) return;
      hover = i; draw(); tell(hover >= 0 ? hover : sel);
    });
    canvas.addEventListener("pointerleave", function () { hover = -1; draw(); tell(sel); });
    canvas.addEventListener("click", function (ev) {
      var i = at(ev);
      sel = i === sel ? -1 : i;
      hover = -1; draw(); tell(sel); open(sel);
      document.body.dataset.trail = sel >= 0 ? "Thread: " + T[sel][1] : "Threads";
    });

    // One thread, opened: its places fanned to the note, then listed.
    function el(tag, cls, text) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    }
    function open(i, quiet) {
      one.textContent = "";
      one.hidden = i < 0;
      if (i < 0) return;
      var t = T[i], s = t[4][0], before = 0, after = 0;
      t[6].forEach(function (p) { if (p[0] < s) before++; else if (p[0] > s) after++; });
      one.appendChild(el("p", "eyebrow", "A thread through the notes"));
      one.appendChild(el("h2", "", name(t)));
      var p = el("p", "lede");
      p.appendChild(document.createTextNode(many(t[3], "place sends", "places send") + " the reader to his note at "));
      var a = el("a", "", t[4][1]); a.href = t[4][2]; p.appendChild(a);
      p.appendChild(document.createTextNode(". " + many(before, "comes", "come") + " before it in the canon and " +
        (before === 1 ? "reaches" : "reach") + " forward, above the line; " + many(after, "comes", "come") + " after and " +
        (after === 1 ? "reaches" : "reach") + " back, below it."));
      one.appendChild(p);
      var fan = el("canvas", "fan"); fan.setAttribute("role", "img");
      fan.setAttribute("aria-label", "The places of this thread, each joined to the note they point to");
      one.appendChild(fan);
      var tools = el("p", "tools");
      [["Read this thread, place by place", t[5]], ["Go to the note", t[4][2]],
       ["See it among all his links", "map.html?thread=" + encodeURIComponent(t[0])]].forEach(function (l) {
        var k = el("a", "", l[0]); k.href = l[1]; tools.appendChild(k);
      });
      one.appendChild(tools);
      var ol = el("ol", "places");
      t[6].forEach(function (pl) {
        var li = el("li"), k = el("a", "", pl[1]); k.href = pl[2]; li.appendChild(k); ol.appendChild(li);
      });
      one.appendChild(ol);
      one.fan = function () { drawFan(fan, t); };
      one.fan();
      if (!quiet) one.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
    function drawFan(c, t) {
      var dpr = window.devicePixelRatio || 1, w = c.parentNode.clientWidth, g = c.getContext("2d");
      var s = t[4][0], fx = function (v) { return 2 + (v - 0.5) / V * (w - 4); };
      var K = w < 700 ? 0.5 : 0.34, up = 0, down = 0;
      t[6].forEach(function (p) {
        var ry = Math.max(6, Math.abs(fx(s) - fx(p[0])) / 2 * K);
        if (p[0] < s) up = Math.max(up, ry); else if (p[0] > s) down = Math.max(down, ry);
      });
      var mid = Math.round(up + 16), h = Math.round(mid + 30 + down + 8);
      c.width = w * dpr; c.height = h * dpr; c.style.width = w + "px"; c.style.height = h + "px";
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      B.forEach(function (b, k) {
        g.fillStyle = k % 2 ? RULE : MUTED; g.globalAlpha = k % 2 ? 0.95 : 0.5;
        g.fillRect(fx(b[2]), mid - 2, Math.max(0.5, b[3] / V * (w - 4) - 0.6), 4);
        g.font = "600 9.5px " + SERIF; g.textAlign = "center"; g.textBaseline = "alphabetic";
        var label = b[1].toUpperCase(), bw = b[3] / V * (w - 4);
        if (g.measureText(label).width + 10 < bw) { g.globalAlpha = 0.75; g.fillStyle = INK; g.fillText(label, fx(b[2]) + bw / 2, mid + 17); }
      });
      t[6].forEach(function (p) {
        if (p[0] === s) return;
        var a = fx(p[0]), z = fx(s), rx = Math.abs(z - a) / 2, ry = Math.max(6, rx * K);
        g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 0.9; g.beginPath();
        if (p[0] < s) g.ellipse((a + z) / 2, mid - 4, rx, ry, 0, Math.PI, 0);
        else g.ellipse((a + z) / 2, mid + 22, rx, ry, 0, 0, Math.PI);
        g.stroke();
      });
      g.globalAlpha = 0.85; g.fillStyle = INK;
      t[6].forEach(function (p) { g.fillRect(fx(p[0]) - 0.6, mid - 8, 1.2, 12); });
      g.globalAlpha = 1; g.fillStyle = RUBRIC; g.beginPath(); g.arc(fx(s), mid, 5, 0, Math.PI * 2); g.fill();
    }

    var timer;
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { size(); if (!one.hidden && one.fan) one.fan(); }, 80);
    });
    canvas.dataset.rows = n;
    canvas.dataset.order = T.map(function (t) { return t[0]; }).join(" ");
    window.__loomRow = function (id) {            // where a thread's line is, for a test or a link
      var i = T.findIndex(function (t) { return t[0] === id; });
      return i < 0 ? null : { x: x(T[i][4][0]), y: y(i) };
    };
    size(); tell(-1);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);

    // A place followed from an opened thread, and then Back: the thread is open still, where it was
    // left. (A browser that kept the page whole needs none of this; one that loads it again does.)
    var KEY = "scofield.loom";
    window.addEventListener("pagehide", function () {
      try { sessionStorage.setItem(KEY, JSON.stringify({ id: sel >= 0 ? T[sel][0] : "", y: window.scrollY })); } catch (e) {}
    });
    (function () {
      var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0], was = null;
      if (!nav || nav.type !== "back_forward") return;
      try { was = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) {}
      var i = was && was.id ? T.findIndex(function (t) { return t[0] === was.id; }) : -1;
      if (i < 0) return;
      sel = i; draw(); tell(sel); open(sel, true);
      document.body.dataset.trail = "Thread: " + T[sel][1];
      window.scrollTo({ top: was.y, behavior: "instant" });
    })();
  }
})();
