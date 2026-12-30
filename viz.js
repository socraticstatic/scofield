// Two more views of the same data as the map: the matrix and his dates.
// Both fit the window, answer the pointer with words, and list the detail
// only when asked (overview first, then filter, then detail on demand).
(function () {
  "use strict";
  var M = null, db = window.__db, css = getComputedStyle(document.documentElement);
  var INK = css.getPropertyValue("--ink").trim(), RUBRIC = css.getPropertyValue("--rubric").trim();
  var RULE = css.getPropertyValue("--rule").trim(), MUTED = css.getPropertyValue("--muted").trim();
  var PAPER = css.getPropertyValue("--paper").trim(), SERIF = css.getPropertyValue("--serif");
  var readout = document.getElementById("readout"), panel = document.getElementById("links");
  function fit(canvas, w, h) {
    var dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    return c;
  }
  function room(canvas, least) {
    return Math.max(least, window.innerHeight - (canvas.getBoundingClientRect().top + window.scrollY) - 28);
  }
  function bookOf(ch) {
    for (var i = M.books.length - 1; i >= 0; i--) if (ch >= M.books[i][2]) return i;
    return 0;
  }
  function listLinks(rows, title) {
    panel.textContent = "";
    if (!rows.length) return;
    var h = document.createElement("h2"); h.textContent = title; panel.appendChild(h);
    rows.forEach(function (l) {
      var p = document.createElement("p"), a = document.createElement("a"), b = document.createElement("a");
      a.href = l[4]; a.textContent = l[2]; b.href = l[5]; b.textContent = l[3];
      p.appendChild(a); p.appendChild(document.createTextNode(" \u2192 ")); p.appendChild(b);
      panel.appendChild(p);
    });
    // the list may be written above the pair that was clicked or below the square: it is
    // brought into the window, by the least movement (it scrolls in a box of its own)
    panel.scrollTop = 0; panel.scrollIntoView({ block: "nearest" });
  }
  // A line of words that is long before the figure is touched and short after keeps the height
  // of its long state, so the page does not move under the pointer.
  function hold(text) {
    var was = readout.textContent;
    readout.style.minHeight = ""; readout.textContent = text;
    readout.style.minHeight = readout.offsetHeight + "px"; readout.textContent = was;
  }

  // ------------------------------------------------------------ the matrix
  var grid = document.getElementById("matrix");
  // Every row and column is named, so a cell is never smaller than a legible name: ten pixels
  // at least, and the square may run past the window. Sixty-six books: the size of the square
  // does not wait on its data, so nothing beside or below it is moved when they come.
  var GL = 104, GT = 96, GBARS = 46, GLEAD = "Point at a square to count its links; click it, or a pair below, to read them.";
  function cellOf(N) {
    var avail = Math.min(room(grid, 0), 960);
    return Math.max(10, Math.min(13, Math.floor((avail - GT - GBARS - 8) / N * 10) / 10));
  }
  if (grid) (function () {
    var N = (window.__books || []).length || 66, side = cellOf(N) * N;
    grid.style.width = GL + side + GBARS + 8 + "px"; grid.style.height = GT + side + GBARS + 8 + "px";
    hold(GLEAD);
  })();
  if (grid) db.rpc("matrix_overview").then(function (d) {
    M = { books: d.books }; db.say("db");
    matrix(d.cells, function (a, z) { return db.rpc("book_links", { a: a, z: z }); });
  }, function () {
    return db.script("data/map.js").then(function () {
      M = window.__map; db.say("disk");
      var n = {}, cells = [];
      M.links.forEach(function (l) { var k = bookOf(l[0]) + "," + bookOf(l[1]); n[k] = (n[k] || 0) + 1; });
      Object.keys(n).forEach(function (k) { var p = k.split(","); cells.push([+p[0], +p[1], n[k]]); });
      matrix(cells, function (a, z) {
        return Promise.resolve(M.links.filter(function (l) { return bookOf(l[0]) === a && bookOf(l[1]) === z; }));
      });
    });
  });
  function matrix(cells, linksFor) {
    var N = M.books.length, m = [], rowSum = [], colSum = [], max = 0, i, j;
    for (i = 0; i < N; i++) { m.push(new Array(N).fill(0)); rowSum.push(0); colSum.push(0); }
    cells.forEach(function (c) { m[c[0]][c[1]] = c[2]; rowSum[c[0]] += c[2]; colSum[c[1]] += c[2]; });
    for (i = 0; i < N; i++) for (j = 0; j < N; j++) if (i !== j && m[i][j] > max) max = m[i][j];
    var sumMax = Math.max.apply(null, rowSum.concat(colSum));
    var hover = null, sel = null, cell, L, T, BARS = GBARS;
    function draw() {
      var names = true;
      L = GL; T = GT;
      cell = cellOf(N);
      var side = cell * N, c = fit(grid, L + side + BARS + 8, T + side + BARS + 8);
      grid.dataset.cell = cell; grid.dataset.left = L; grid.dataset.top = T;
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
        var n = m[i][j];
        if (!n) continue;
        // one hue, light to dark; the square root keeps the faint cells in sight
        c.globalAlpha = 0.1 + 0.9 * Math.sqrt(Math.min(n, max) / max);
        c.fillStyle = INK;
        c.fillRect(L + j * cell + 0.5, T + i * cell + 0.5, cell - 1, cell - 1);
      }
      c.globalAlpha = 1;
      c.strokeStyle = RULE; c.lineWidth = 1; c.strokeRect(L - 0.5, T - 0.5, side + 1, side + 1);
      c.strokeStyle = RUBRIC; c.beginPath();
      c.moveTo(L + 39 * cell, T - 6); c.lineTo(L + 39 * cell, T + side + 4);
      c.moveTo(L - 6, T + 39 * cell); c.lineTo(L + side + 4, T + 39 * cell); c.stroke();
      // what each book sends (right) and receives (below)
      c.fillStyle = MUTED;
      for (i = 0; i < N; i++) {
        c.fillRect(L + side + 6, T + i * cell + 1, Math.max(1, (BARS - 8) * rowSum[i] / sumMax), Math.max(1, cell - 2));
        c.fillRect(L + i * cell + 1, T + side + 6, Math.max(1, cell - 2), Math.max(1, (BARS - 8) * colSum[i] / sumMax));
      }
      var f = hover || sel;
      if (names) {
        c.font = Math.min(11.5, cell + 0.5) + "px " + SERIF; c.textBaseline = "middle";
        for (i = 0; i < N; i++) {
          var on = f && (f[0] === i), onc = f && (f[1] === i);
          c.fillStyle = on ? RUBRIC : INK; c.globalAlpha = on ? 1 : 0.86; c.textAlign = "right";
          c.fillText(M.books[i][1], L - 6, T + i * cell + cell / 2);
          c.save(); c.translate(L + i * cell + cell / 2, T - 6); c.rotate(-Math.PI / 2);
          c.fillStyle = onc ? RUBRIC : INK; c.globalAlpha = onc ? 1 : 0.86; c.textAlign = "left";
          c.fillText(M.books[i][1], 0, 0); c.restore();
        }
        c.globalAlpha = 1;
      }
      if (f) {
        c.fillStyle = RUBRIC; c.globalAlpha = 0.1;
        c.fillRect(L, T + f[0] * cell, side, cell); c.fillRect(L + f[1] * cell, T, cell, side);
        c.globalAlpha = 1; c.strokeStyle = RUBRIC; c.lineWidth = 1.5;
        c.strokeRect(L + f[1] * cell, T + f[0] * cell, cell, cell);
      }
    }
    function at(e) {
      var r = grid.getBoundingClientRect(), x = e.clientX - r.left - L, y = e.clientY - r.top - T;
      var col = Math.floor(x / cell), row = Math.floor(y / cell);
      return row >= 0 && row < N && col >= 0 && col < N ? [row, col] : null;
    }
    function tell(f) {
      if (!f) { readout.textContent = lead; return; }
      var n = m[f[0]][f[1]], a = M.books[f[0]][1], z = M.books[f[1]][1];
      readout.textContent = !n ? "No note in " + a + " sends the reader to " + (f[0] === f[1] ? "another place in " + a : z) + "." : f[0] === f[1]
        ? "Notes in " + a + " send " + n + (n === 1 ? " link" : " links") + " to other places in " + a + "."
        : "Notes in " + a + " send " + n + (n === 1 ? " link" : " links") + " to " + z + ".";
    }
    var best = [0, 0];
    for (i = 0; i < N; i++) for (j = 0; j < N; j++) if (i !== j && m[i][j] > m[best[0]][best[1]] || (best[0] === best[1] && i !== j)) best = [i, j];
    var lead = GLEAD;
    grid.addEventListener("mousemove", function (e) { hover = at(e); grid.style.cursor = hover && m[hover[0]][hover[1]] ? "pointer" : "default"; draw(); tell(hover || sel); });
    grid.addEventListener("mouseleave", function () { hover = null; draw(); tell(sel); });
    grid.addEventListener("click", function (e) { choose(at(e)); });
    // The figure under the keyboard, which until now reached only the twelve pairs named beside
    // it: the arrows go from square to square, and Enter or the space bar reads its links.
    grid.tabIndex = 0;
    function show(f) {
      var sc = grid.parentNode, px = L + f[1] * cell, r, py, bar = document.querySelector("header.bar"), floor = bar ? bar.getBoundingClientRect().bottom : 0;
      if (px - 40 < sc.scrollLeft) sc.scrollLeft = Math.max(0, px - 40);
      else if (px + cell + 8 > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = px + cell + 8 - sc.clientWidth;
      r = grid.getBoundingClientRect(); py = r.top + T + f[0] * cell;
      if (py < floor + 8) window.scrollBy({ top: py - floor - 40, behavior: "instant" });
      else if (py + cell > window.innerHeight - 8) window.scrollBy({ top: py + cell - window.innerHeight + 40, behavior: "instant" });
    }
    grid.addEventListener("keydown", function (e) {
      var f = hover || sel || best, k = e.key, row = f[0], col = f[1];
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (k === "Enter" || k === " ") { e.preventDefault(); choose([row, col]); return; }
      if (k === "ArrowRight") col = Math.min(N - 1, col + 1);
      else if (k === "ArrowLeft") col = Math.max(0, col - 1);
      else if (k === "ArrowDown") row = Math.min(N - 1, row + 1);
      else if (k === "ArrowUp") row = Math.max(0, row - 1);
      else return;
      e.preventDefault(); hover = [row, col]; draw(); tell(hover); show(hover);
    });
    grid.addEventListener("focus", function () {
      if (!grid.matches(":focus-visible")) return;
      hover = sel || best; draw(); tell(hover); show(hover);
    });
    grid.addEventListener("blur", function () { if (hover) { hover = null; draw(); tell(sel); } });
    // The strongest pairs, named beside the figure: what to look at first.
    var pairsBox = document.getElementById("pairs");
    if (pairsBox) {
      var top = [];
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) if (i !== j && m[i][j]) top.push([i, j, m[i][j]]);
      top.sort(function (p, q) { return q[2] - p[2]; });
      var h3 = document.createElement("h2"); h3.textContent = "Where the links run thickest"; pairsBox.appendChild(h3);
      var ol = document.createElement("ol");
      top.slice(0, 12).forEach(function (p) {
        var li = document.createElement("li"), b = document.createElement("button"), k = document.createElement("span"), bar = document.createElement("i");
        b.type = "button"; b.textContent = M.books[p[0]][1] + " \u2192 " + M.books[p[1]][1];
        b.addEventListener("click", function () { choose([p[0], p[1]]); });
        bar.style.width = Math.round(100 * p[2] / top[0][2]) + "%"; k.textContent = p[2];
        li.appendChild(b); li.appendChild(bar); li.appendChild(k); ol.appendChild(li);
      });
      pairsBox.appendChild(ol);
    }
    function choose(f) {
      sel = f; draw(); tell(sel);
      var mine = ++asked;
      panel.textContent = "";
      if (!sel || !m[sel[0]][sel[1]]) return;
      var title = M.books[sel[0]][1] + " to " + M.books[sel[1]][1];
      panel.textContent = "Reading the links\u2026";
      linksFor(sel[0], sel[1]).then(function (rows) { if (mine === asked) listLinks(rows, title); })
        .catch(function () { if (mine === asked) panel.textContent = "The links could not be read just now."; });
    }
    var asked = 0;
    window.addEventListener("resize", function () { draw(); hold(lead); });
    draw(); tell(null); hold(lead);
  }

  // -------------------------------------------------------------- his dates
  var line = document.getElementById("dates");
  // the line's height is the window's, not the data's: it has it from the start
  function lineHigh(W) { return Math.min(620, room(line, W < 700 ? 340 : 380)); }
  if (line) (function () {
    var W = line.parentNode.clientWidth;
    line.style.width = W + "px"; line.style.height = lineHigh(W) + "px";
    if (line.getAttribute("data-lead")) hold(line.getAttribute("data-lead"));
  })();
  if (line) db.rpc("dates_overview").then(function (d) {
    M = { books: d.books }; db.say("db"); dates(d.dates, d.chapters);
  }, function () {
    return Promise.all([db.script("data/map.js"), db.script("data/dates.js")]).then(function () {
      M = window.__map; db.say("disk"); dates(window.__dates, M.ch.length);
    });
  });
  function dates(D, N) {
    var PADL = 64, PADR = 18, TOP = 14, STRIP = 30, W, H, hover = null, inset = null;
    var lo = -4100, hi = 150;
    // A reading is set aside, not drawn on the line, when it is earlier than
    // the date on his own first page, or stands a thousand years from both
    // neighbours while they agree with each other. It stays on the figure,
    // ringed in red, for the page to settle.
    D.forEach(function (d, i) {
      var a = D[i - 1], b = D[i + 1];
      d[6] = d[1] < D[0][1] || (a && b && Math.abs(a[1] - b[1]) < 150 && Math.abs(d[1] - a[1]) > 1000) ? 1 : 0;
      if (d[1] < lo) d[1] = lo + 20;
    });
    var good = D.filter(function (d) { return !d[6]; });
    var NT = M.books[39][2];
    // What the figure has to say, found in the readings and not written by hand:
    // where his dates start over, a book held at one date out of its place, and
    // a stretch of the canon with no date at the head of its pages.
    var stories = [];
    (function () {
      var drop = null, i;
      for (i = 1; i < good.length; i++) {
        var fall = good[i][1] - good[i - 1][1];
        if (fall < -1500 && (!drop || fall < drop.fall)) drop = { d: good[i], fall: fall };
      }
      if (drop) stories.push({ kind: "drop", d: drop.d, text: drop.d[2] + " again, at " + drop.d[3] + ": his dates start over" });
      M.books.forEach(function (b, k) {
        var mine = good.filter(function (d) { return bookOf(d[0]) === k; });
        if (mine.length < 12 || mine.some(function (d) { return d[1] !== mine[0][1]; })) return;
        var before = good.filter(function (d) { return d[0] < b[2]; }).pop();
        if (before && Math.abs(before[1] - mine[0][1]) > 300)
          stories.push({ kind: "flat", a: mine[0], z: mine[mine.length - 1], text: b[1] + ": " + mine[0][2] + " on every dated page" });
      });
      for (i = 1; i < good.length; i++) {
        if (good[i][0] - good[i - 1][0] <= 40) continue;
        var from = bookOf(good[i - 1][0] + 1), to = bookOf(good[i][0] - 1);
        if (M.books[from][2] <= good[i - 1][0]) from++;                      // only books wholly without a date
        if (M.books[to][2] + M.books[to][3] - 1 >= good[i][0]) to--;
        if (to < from) continue;
        stories.push({ kind: "gap", a: good[i - 1], z: good[i], from: M.books[from][2], to: M.books[to][2] + M.books[to][3] - 1,
          text: (from === to ? M.books[from][1] : M.books[from][1] + " to " + M.books[to][1]) + ": no date read at the head of these pages" });
      }
    })();
    function say(c, text, px, py, align) {
      c.font = "italic 12.5px " + SERIF; c.textAlign = align; c.textBaseline = "middle"; c.lineJoin = "round";
      c.lineWidth = 5; c.strokeStyle = PAPER; c.strokeText(text, px, py);
      c.fillStyle = INK; c.fillText(text, px, py);
    }
    function x(ch) { return PADL + (ch - 0.5) * (W - PADL - PADR) / N; }
    function y(yr) { return TOP + (hi - yr) * (H - TOP - STRIP - 8) / (hi - lo); }
    function draw() {
      W = line.parentNode.clientWidth; PADL = W < 700 ? 46 : 64; PADR = W < 700 ? 6 : 18;
      H = lineHigh(W);
      var c = fit(line, W, H), base = H - STRIP;
      c.font = "11px " + SERIF; c.textBaseline = "middle";
      [-4000, -3000, -2000, -1000, 1].forEach(function (t) {
        c.strokeStyle = RULE; c.lineWidth = 1; c.beginPath(); c.moveTo(PADL, y(t) + 0.5); c.lineTo(W - PADR, y(t) + 0.5); c.stroke();
        c.fillStyle = MUTED; c.textAlign = "right";
        c.fillText(t < 0 ? "B.C. " + (-t) : "A.D. 1", PADL - 8, y(t));
      });
      // the canon along the foot, as on the map
      M.books.forEach(function (b, i) {
        var x0 = x(b[2]) - 0.5 * (W - PADL - PADR) / N, w = b[3] * (W - PADL - PADR) / N;
        c.fillStyle = i % 2 ? RULE : MUTED; c.globalAlpha = i % 2 ? 0.9 : 0.55;
        c.fillRect(x0, base + 4, w - 0.6, 5); c.globalAlpha = 0.75; c.fillStyle = INK;
        c.font = "600 9.5px " + SERIF; c.textAlign = "center";
        var name = b[1].toUpperCase();
        if (c.measureText(name).width + 8 < w) c.fillText(name, x0 + w / 2, base + 20);
        c.globalAlpha = 1;
      });
      c.strokeStyle = RUBRIC; c.lineWidth = 1; c.beginPath();
      c.moveTo(x(M.books[39][2]) - 2, TOP); c.lineTo(x(M.books[39][2]) - 2, base + 10); c.stroke();
      // the reading order as a thin line; each page that carries a date as a dot
      c.strokeStyle = INK; c.globalAlpha = 0.35; c.lineWidth = 1; c.beginPath();
      var last = null;
      good.forEach(function (d) {
        // no line across a stretch with no dates: a gap is a gap
        if (last && d[0] - last[0] <= 12) c.lineTo(x(d[0]), y(d[1])); else c.moveTo(x(d[0]), y(d[1]));
        last = d;
      });
      c.stroke(); c.globalAlpha = 1;
      D.forEach(function (d) {
        c.beginPath(); c.arc(x(d[0]), y(d[1]), d[6] ? 2.6 : 2.2, 0, Math.PI * 2);
        if (d[6]) { c.strokeStyle = RUBRIC; c.lineWidth = 1; c.stroke(); }
        else if (d[5]) { c.fillStyle = INK; c.fill(); }
        else { c.strokeStyle = INK; c.lineWidth = 1; c.fillStyle = PAPER; c.fill(); c.stroke(); }
      });
      // The New Testament again, enlarged: a century is a hair's breadth on a
      // scale of four thousand years, so the same pages are set out below it.
      inset = null;
      if (W >= 760) {
        var ix0 = x(NT) - 3, ix1 = W - PADR, iy0 = y(-1250), iy1 = y(-3500), ylo = -8, yhi = 104;
        var iy = function (yr) { return iy1 - (yr - ylo) / (yhi - ylo) * (iy1 - iy0); };
        inset = { y: iy, lo: ylo, hi: yhi };
        c.fillStyle = PAPER; c.fillRect(ix0 - 1, iy0 - 22, ix1 - ix0 + 2, iy1 - iy0 + 30);
        c.strokeStyle = MUTED; c.globalAlpha = 0.5; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath();
        c.moveTo(ix0 + 0.5, y(0) + 8); c.lineTo(ix0 + 0.5, iy0 - 22); c.moveTo(ix1 - 0.5, y(0) + 8); c.lineTo(ix1 - 0.5, iy0 - 22); c.stroke();
        c.setLineDash([]); c.globalAlpha = 1;
        c.font = "10.5px " + SERIF; c.textBaseline = "middle";
        [1, 30, 60, 96].forEach(function (t) {
          c.strokeStyle = RULE; c.beginPath(); c.moveTo(ix0, iy(t) + 0.5); c.lineTo(ix1, iy(t) + 0.5); c.stroke();
          c.fillStyle = MUTED; c.textAlign = "right"; c.fillText("A.D. " + t, ix0 - 7, iy(t));
        });
        c.strokeStyle = INK; c.globalAlpha = 0.35; c.beginPath();
        var prev = null;
        good.forEach(function (d) {
          if (d[0] < NT || d[1] < ylo || d[1] > yhi) return;
          if (prev) c.lineTo(x(d[0]), iy(d[1])); else c.moveTo(x(d[0]), iy(d[1]));
          prev = d;
        });
        c.stroke(); c.globalAlpha = 1;
        good.forEach(function (d) {
          if (d[0] < NT || d[1] < ylo || d[1] > yhi) return;
          c.beginPath(); c.arc(x(d[0]), iy(d[1]), 2.2, 0, Math.PI * 2);
          if (d[5]) { c.fillStyle = INK; c.fill(); }
          else { c.strokeStyle = INK; c.lineWidth = 1; c.fillStyle = PAPER; c.fill(); c.stroke(); }
        });
        say(c, "The New Testament pages again, enlarged", ix0, iy0 - 12, "left");
      }
      // words on the figure: where his dates begin and end, and what they do between
      var a = good[0], z = good[good.length - 1];
      say(c, a[2] + ", " + a[3], x(a[0]) + 9, y(a[1]) - 13, "left");
      say(c, z[2] + ", " + z[3], x(z[0]) - 9, y(z[1]) + 15, "right");
      if (W >= 760) stories.forEach(function (st) {
        if (st.kind === "drop") {
          var px = x(st.d[0]), py = y(st.d[1]) - 34;
          c.strokeStyle = INK; c.globalAlpha = 0.6; c.lineWidth = 1; c.beginPath();
          c.moveTo(px + 3, y(st.d[1]) - 5); c.lineTo(px + 12, py + 7); c.stroke(); c.globalAlpha = 1;
          say(c, st.text, px + 14, py, "left");
        } else if (st.kind === "flat") {
          say(c, st.text, x(st.a[0]) + 5, y(st.a[1]) - 14, "left");
        } else {
          var gx0 = x(st.from) , gx1 = x(st.to), gy = Math.max(y(st.a[1]), y(st.z[1])) + 50;
          c.strokeStyle = MUTED; c.globalAlpha = 0.7; c.lineWidth = 1; c.beginPath();
          c.moveTo(gx0, gy - 12); c.lineTo(gx0, gy - 17); c.lineTo(gx1, gy - 17); c.lineTo(gx1, gy - 12); c.stroke(); c.globalAlpha = 1;
          say(c, st.text, (gx0 + gx1) / 2, gy, "center");
        }
      });
      if (hover) {
        c.strokeStyle = RUBRIC; c.lineWidth = 1; c.beginPath();
        c.moveTo(x(hover[0]) + 0.5, TOP); c.lineTo(x(hover[0]) + 0.5, base); c.stroke();
        c.fillStyle = RUBRIC; c.beginPath(); c.arc(x(hover[0]), y(hover[1]), 4.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = PAPER; c.lineWidth = 2; c.stroke();
        if (inset && hover[0] >= NT && !hover[6] && hover[1] >= inset.lo && hover[1] <= inset.hi) {
          c.beginPath(); c.arc(x(hover[0]), inset.y(hover[1]), 4.5, 0, Math.PI * 2); c.fill(); c.stroke();
        }
      }
    }
    // The dot under the pointer: the nearest column of the canon, and in it (two pages of one
    // chapter may carry different dates, and on a narrow screen many chapters share a column)
    // the dot nearest in height, on the line or in the New Testament's enlargement.
    function near(e) {
      var r = line.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, best = null, bd = 1e9, by = 1e9;
      D.forEach(function (d) { var k = Math.abs(x(d[0]) - px); if (k < bd) bd = k; });
      if (bd >= 24) return null;
      D.forEach(function (d) {
        if (Math.abs(x(d[0]) - px) > bd + 1.5) return;
        var k = Math.abs(y(d[1]) - py);
        if (inset && d[0] >= NT && !d[6] && d[1] >= inset.lo && d[1] <= inset.hi) k = Math.min(k, Math.abs(inset.y(d[1]) - py));
        if (k < by) { by = k; best = d; }
      });
      return best;
    }
    var lead = line.dataset.lead;
    function tell() {
      readout.textContent = hover
        ? hover[2] + " stands at the head of the page that begins at " + hover[3] +
          (hover[6] ? ". Set aside: it does not fit the pages either side and is likely a misreading." : hover[5] ? "." : " (read once; unconfirmed).") + " Click to open it."
        : lead;
    }
    line.addEventListener("mousemove", function (e) { hover = near(e); line.style.cursor = hover ? "pointer" : "default"; draw(); tell(); });
    line.addEventListener("mouseleave", function () { hover = null; draw(); tell(); });
    line.addEventListener("click", function (e) { var d = near(e); if (d) { if (window.__leave) window.__leave(); location.href = d[4]; } });
    // The figure under the keyboard, which until now could not touch it: the arrows go from one
    // dated page to the next in the order of the canon, and Enter opens the page.
    line.tabIndex = 0;
    var order = D.slice().sort(function (a, b) { return a[0] - b[0]; });
    line.addEventListener("keydown", function (e) {
      var i = order.indexOf(hover), k = e.key;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (k === "Enter" || k === " ") { if (hover) { e.preventDefault(); if (window.__leave) window.__leave(); location.href = hover[4]; } return; }
      if (k === "ArrowRight" || k === "ArrowDown") i = Math.min(order.length - 1, i + 1);
      else if (k === "ArrowLeft" || k === "ArrowUp") i = Math.max(0, i - 1);
      else if (k === "Home") i = 0;
      else if (k === "End") i = order.length - 1;
      else return;
      e.preventDefault(); hover = order[i]; draw(); tell();
    });
    line.addEventListener("focus", function () {
      if (!line.matches(":focus-visible")) return;
      hover = order[0]; draw(); tell();
    });
    line.addEventListener("blur", function () { if (hover) { hover = null; draw(); tell(); } });
    window.addEventListener("resize", function () { draw(); hold(lead); });
    draw(); tell(); hold(lead);
  }
})();
