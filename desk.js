// The desk. A reader keeps verses, notes, threads and pages of the 1917
// edition, sets them in order, and writes beside them. Nothing is written
// for the reader: the frames are headings only. Everything stays in this
// browser (localStorage); nothing is sent anywhere.
(function () {
  "use strict";
  var KEY = "scofield.desk.v1";
  var SCAN = "scofieldreferenc0000revc";

  function read() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || "null");
      if (d && Array.isArray(d.items)) { d.fields = d.fields || {}; return d; }
    } catch (e) {}
    return { items: [], title: "", frame: "plain", fields: {} };
  }
  function write(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { unsaved = true; return false; }
  }
  // A private window, or a browser told to keep nothing, refuses the write. The reader is told so:
  // nothing here says "kept" of what was not.
  var unsaved = false, REFUSED = "Not kept: this browser is not letting the site save anything.";
  function has(id) { return read().items.some(function (i) { return i.id === id; }); }
  function toggle(item) {
    var d = read(), at = -1;
    d.items.forEach(function (i, k) { if (i.id === item.id) at = k; });
    if (at >= 0) d.items.splice(at, 1); else d.items.push(item);
    var ok = write(d); badge();
    return ok ? at < 0 : null;      // null: it could not be written
  }
  function badge() {
    var n = read().items.length, el = document.getElementById("desk-n");
    if (el) el.textContent = n ? " " + n : "";
  }
  // A button that keeps one thing and says which state it is in.
  function bind(button, item, label) {
    function show() {
      var on = has(item.id);
      button.textContent = on ? "Kept. Take it off the desk" : label;
      button.setAttribute("aria-pressed", on ? "true" : "false");
    }
    button.addEventListener("click", function () { if (toggle(item) === null) button.textContent = REFUSED; else show(); });
    show();
  }
  window.__desk = { read: read, has: has, toggle: toggle, bind: bind, markdown: function () { return markdown(read()); } };
  badge();
  // Another tab kept or let go of something: the count here follows.
  window.addEventListener("storage", function (e) { if (e.key === KEY) badge(); });
  Array.prototype.forEach.call(document.querySelectorAll("button[data-keep]"), function (b) {
    try { bind(b, JSON.parse(b.dataset.keep), b.dataset.label || "Keep this"); } catch (e) { b.hidden = true; }
  });

  // ------------------------------------------------ keeping, in a book
  // Touch a verse and a Keep appears beside it; a click on the verse's
  // number keeps it outright. A note is kept by the button in its head.
  var page = document.getElementById("page"), book = document.body.dataset.book;
  if (page && book) {
    var title = document.querySelector(".bt"), name = title ? title.textContent.trim() : book;
    var tip = document.createElement("p");
    tip.className = "keep-tip"; tip.hidden = true; tip.setAttribute("role", "status");
    var tipText = document.createElement("span"), tipLink = document.createElement("a");
    tipLink.href = "desk.html"; tipLink.textContent = "Open the desk";
    tip.appendChild(tipText); tip.appendChild(tipLink);
    document.body.appendChild(tip);
    var tipTimer = 0;
    var say = function (text) {
      tipText.textContent = text; tip.hidden = false;
      clearTimeout(tipTimer); tipTimer = setTimeout(function () { tip.hidden = true; }, 4200);
    };
    // the same line for a word from the page itself, which has nothing to do with the desk
    window.__desk.tell = function (text) { tipLink.hidden = true; say(text); };
    tip.addEventListener("mouseenter", function () { clearTimeout(tipTimer); });
    tip.addEventListener("mouseleave", function () { tipTimer = setTimeout(function () { tip.hidden = true; }, 1500); });
    var verseItem = function (v) {
      var m = /^v(\d+)-(\d+)$/.exec(v.id), copy = v.cloneNode(true);
      Array.prototype.forEach.call(copy.querySelectorAll(".vn, .cn"), function (n) { n.remove(); });
      return { id: book + "." + v.id, kind: "verse", ref: name + " " + m[1] + ":" + m[2], href: book + "-" + m[1] + ".html#" + v.id,
        text: copy.textContent.replace(/\s+/g, " ").trim(), leaf: window.__leafAt ? window.__leafAt(+m[1], +m[2]) : null };
    };
    // His note as it is read: where one paragraph ends and the next begins there is a space.
    var noteText = function (nb) {
      var copy = nb.cloneNode(true);
      Array.prototype.forEach.call(copy.querySelectorAll("p, div, li, br, blockquote"), function (b) { b.parentNode.insertBefore(document.createTextNode(" "), b.nextSibling); });
      return copy.textContent.replace(/\s+/g, " ").trim();
    };
    var noteItem = function (n) {
      var m = /^v(\d+)-(\d+)$/.exec(n.dataset.v || ""), hw = n.querySelector(".hw"), nb = n.querySelector(".nb");
      return { id: book + "." + n.id, kind: "note", ref: name + (m ? " " + m[1] + ":" + m[2] : ""), head: hw ? hw.textContent : "",
        href: book + (m ? "-" + m[1] : "") + ".html#" + n.id, text: nb ? noteText(nb) : "",
        leaf: m && window.__leafAt ? window.__leafAt(+m[1], +m[2]) : null };
    };
    Array.prototype.forEach.call(page.querySelectorAll(".note .nh"), function (nh) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "nk";
      nh.appendChild(b);
    });
    var mark = function () {
      var ids = {};
      read().items.forEach(function (i) { ids[i.id] = 1; });
      Array.prototype.forEach.call(page.querySelectorAll(".v, .note"), function (el) {
        var on = !!ids[book + "." + el.id];
        el.classList.toggle("kept", on);
        var b = el.querySelector(".nk");
        if (b) { b.textContent = on ? "Kept" : "Keep"; b.setAttribute("aria-pressed", on ? "true" : "false");
          b.setAttribute("aria-label", (on ? "Take this note off the desk" : "Keep this note")); }
      });
    };
    var keep = function (item, isNote) {
      var on = toggle(item);
      mark();
      tipLink.hidden = on === null;
      if (on === null) { say(REFUSED); return; }
      say((on ? "Kept: " : "Let go: ") + item.ref + (isNote ? ", his note" + (item.head ? " at \u201c" + item.head + "\u201d" : "") : "") + ". ");
    };
    // The Keep that appears beside a touched verse.
    var chip = document.createElement("button"), chipFor = null, chipAt = 0;
    chip.type = "button"; chip.className = "keep-chip"; chip.hidden = true;
    document.body.appendChild(chip);
    var hideChip = function () { chip.hidden = true; chipFor = null; };
    var showChip = function (v, x, y) {
      var it = verseItem(v);
      chipFor = v; chipAt = window.scrollY;
      chip.textContent = (has(it.id) ? "Let go of " : "Keep ") + it.ref;
      chip.hidden = false;
      var w = chip.offsetWidth, h = chip.offsetHeight, top = y - h - 16;
      if (top < 110) top = y + 22;
      chip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2)) + "px";
      chip.style.top = top + "px";
    };
    chip.addEventListener("click", function () { if (chipFor) keep(verseItem(chipFor), false); hideChip(); });
    page.addEventListener("mouseover", function (e) {
      var num = e.target.closest(".vn, .cn");
      if (num && !num.classList.contains("cited")) num.title = num.closest(".v.kept") ? "Kept. Click to let it go" : "Keep this verse";
    });
    // Runs ahead of the page's own handlers, so keeping a note never opens it.
    page.addEventListener("click", function (e) {
      var nk = e.target.closest(".nk"), num = !nk && e.target.closest(".vn, .cn");
      if (num && document.body.classList.contains("cite")) return;
      var host = nk ? nk.closest(".note") : num ? num.closest(".v") : null;
      if (!host) return;
      e.preventDefault(); e.stopPropagation();
      hideChip();
      keep(nk ? noteItem(host) : verseItem(host), !!nk);
    }, true);
    page.addEventListener("click", function (e) {
      var v = e.target.closest(".v"), sel = window.getSelection();
      var live = e.target.closest("a, button, .vn, .cn") || (!document.body.classList.contains("read") && e.target.closest("mark.lem"));
      if (!v || live || (sel && !sel.isCollapsed) || chipFor === v) { hideChip(); return; }
      showChip(v, e.clientX, e.clientY);
    });
    document.addEventListener("click", function (e) { if (!chip.hidden && e.target !== chip && !page.contains(e.target)) hideChip(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hideChip(); });
    window.addEventListener("scroll", function () { if (!chip.hidden && Math.abs(window.scrollY - chipAt) > 24) hideChip(); }, { passive: true });
    mark();
    window.addEventListener("pageshow", mark);
    window.addEventListener("storage", function (e) { if (e.key === KEY) mark(); });
  }

  // ------------------------------------------------------- the desk page
  var list = document.getElementById("kept");
  if (!list) return;
  // The frames are the headings of well-known methods and nothing else.
  var FRAMES = {
    plain: { name: "No frame", by: "", boxes: [["words", "Your words", ""]] },
    idea: { name: "The big idea", by: "after Haddon Robinson", boxes: [
      ["subject", "Subject", "What am I talking about?"],
      ["complement", "Complement", "What am I saying about what I am talking about?"],
      ["idea", "The big idea", "Subject and complement in one short sentence."]] },
    fcf: { name: "The fallen condition", by: "after Bryan Chapell", boxes: [
      ["fcf", "The fallen condition", "The human burden this text speaks to."],
      ["proposition", "Proposition", "The subject as you intend to develop it."],
      ["application", "Application", "How the need this text exposes is met."]] },
    inductive: { name: "Inductive study", by: "", boxes: [
      ["observe", "Observation", "What does the text say?"],
      ["interpret", "Interpretation", "What does it mean?"],
      ["apply", "Application", "What does it mean for me?"]] },
    soap: { name: "S.O.A.P.", by: "", boxes: [
      ["scripture", "Scripture", ""], ["observation", "Observation", ""], ["application", "Application", ""], ["prayer", "Prayer", ""]] },
    lectio: { name: "Lectio divina", by: "after Guigo II", boxes: [
      ["read", "Reading", ""], ["meditate", "Meditation", ""], ["pray", "Prayer", ""], ["contemplate", "Contemplation", ""]] }
  };
  var KIND = { verse: "Scripture", note: "Scofield\u2019s note", thread: "A thread", page: "A page of 1917" };
  var titleBox = document.getElementById("desk-title"), pick = document.getElementById("frame");
  var boxes = document.getElementById("boxes"), by = document.getElementById("frame-by");
  var undo = document.getElementById("undo");
  var state = read(), last = null, stale = false;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var saver = 0;
  // where the browser refuses the write, the count line says the pile will not last
  var NOTSAVED = ". Not saved: this browser is not letting the site save anything, so this pile is gone when the page closes.";
  function wrote() {
    var was = unsaved, ok = write(state), c = document.getElementById("count");
    badge();
    if (!ok && !was && c && state.items.length && c.textContent.indexOf(NOTSAVED) < 0) c.textContent += NOTSAVED;
  }
  function save() { clearTimeout(saver); saver = setTimeout(wrote, 150); }
  function saveNow() { clearTimeout(saver); wrote(); }

  // focus: {id, act} keeps the keyboard on a moved card; {at} on the card that took a removed one's place.
  function cards(focus) {
    list.textContent = "";
    document.getElementById("empty").hidden = state.items.length > 0;
    document.getElementById("count").textContent = state.items.length
      ? state.items.length + (state.items.length === 1 ? " thing kept" : " things kept") + (unsaved ? NOTSAVED : "") : "";
    state.items.forEach(function (it, k) {
      var li = el("li", "card k-" + it.kind);
      li.dataset.id = it.id;
      var head = el("p", "ck");
      head.appendChild(el("span", "kind", KIND[it.kind] || it.kind));
      var a = el("a", "", it.ref + (it.kind === "note" && it.head ? " \u00b7 " + it.head : "")); a.href = it.href; head.appendChild(a);
      li.appendChild(head);
      if (it.text) {
        var q = el(it.kind === "note" ? "blockquote" : "p", "ct", it.text);
        li.appendChild(q);
        if (it.kind === "note") li.appendChild(el("p", "src", "C. I. Scofield, in the Scofield Reference Bible, 1917. His words, not a summary."));
      }
      var mine = el("textarea", "mine"); mine.rows = 1; mine.placeholder = "Your note on this";
      mine.setAttribute("aria-label", "Your note on " + it.ref);
      mine.value = it.mine || "";
      mine.addEventListener("input", function () { it.mine = mine.value; grow(mine); save(); });
      li.appendChild(mine);
      var tools = el("p", "tools");
      [["Up", -1], ["Down", 1]].forEach(function (t) {
        var b = el("button", "", t[0]); b.type = "button"; b.disabled = k + t[1] < 0 || k + t[1] >= state.items.length;
        b.dataset.act = t[0];
        b.setAttribute("aria-label", "Move " + it.ref + " " + t[0].toLowerCase());
        b.addEventListener("click", function () {
          state.items.splice(k + t[1], 0, state.items.splice(k, 1)[0]); saveNow(); cards({ id: it.id, act: t[0] });
        });
        tools.appendChild(b);
      });
      if (it.leaf) {
        var pg = el("a", "", it.leaf > 10 ? "Page " + (it.leaf - 10) + ", 1917" : "1917 page"); pg.href = "pages/" + ("000" + it.leaf).slice(-4) + ".jpg"; pg.target = "_blank"; pg.rel = "noopener";
        tools.appendChild(pg);
      }
      var rm = el("button", "rm", "Remove"); rm.type = "button";
      rm.setAttribute("aria-label", "Take " + (it.kind === "note" ? "his note at " : "") + it.ref + " off the desk");
      rm.addEventListener("click", function () {
        last = { item: it, at: k };
        state.items.splice(k, 1); saveNow(); cards({ at: k }); offerUndo();
      });
      tools.appendChild(rm);
      li.appendChild(tools);
      list.appendChild(li);
      grow(mine);
    });
    if (!focus) return;
    var to = null, kids = list.children;
    if (focus.id) {
      Array.prototype.forEach.call(kids, function (li) {
        if (li.dataset.id === focus.id) to = li.querySelector('button[data-act="' + focus.act + '"]:not(:disabled)') || li.querySelector("button:not(:disabled)");
      });
    } else if (kids.length) to = kids[Math.min(focus.at, kids.length - 1)].querySelector(".rm");
    if (to) to.focus();
  }
  function grow(t) { t.style.height = "auto"; t.style.height = Math.max(t.scrollHeight, 30) + "px"; }
  function offerUndo() {
    undo.textContent = ""; undo.hidden = !last;
    if (!last) return;
    undo.appendChild(document.createTextNode("Removed " + (last.item.kind === "note" ? "his note at " : "") + last.item.ref + ". "));
    var b = el("button", "", "Put it back"); b.type = "button";
    b.addEventListener("click", function () {
      var back = last; last = null;
      state.items.splice(Math.min(back.at, state.items.length), 0, back.item);
      saveNow(); cards({ id: back.item.id, act: "Up" }); offerUndo();
    });
    undo.appendChild(b);
    if (!list.children.length) b.focus();
  }

  // What another tab kept, wrote, set in order or cleared arrives here, all of it: the title, the
  // frame and its boxes, and the reader's note on each card. Only the box being typed in is left
  // alone. Were less taken in, the next word written here would undo what was written there.
  function takeIn() {
    var d = read(), at = document.activeElement, li = list.contains(at) && at.closest("li");
    var typing = li && at.tagName === "TEXTAREA", own = {};
    state.items.forEach(function (i) { own[i.id] = i; });
    state.items = d.items.map(function (i) {
      var o = own[i.id];
      if (!o) return i;
      if (!(typing && li.dataset.id === i.id)) o.mine = i.mine;
      return o;
    });
    if (at !== titleBox) { state.title = d.title || ""; titleBox.value = state.title; }
    var inBox = boxes.contains(at) && at.tagName === "TEXTAREA", key = inBox ? state.frame + "." + at.id.slice(2) : "";
    var mine = key ? state.fields[key] : null, f = FRAMES[d.frame] ? d.frame : "plain";
    state.fields = d.fields;
    if (key && mine != null) state.fields[key] = mine;
    if (!inBox && at !== pick && f !== state.frame) { state.frame = f; pick.value = f; frame(); }
    else Array.prototype.forEach.call(boxes.querySelectorAll("textarea"), function (t) {
      if (t !== at) { t.value = state.fields[state.frame + "." + t.id.slice(2)] || ""; grow(t); }
    });
    if (typing) { stale = true; return; }
    stale = false;
    cards(li ? { id: li.dataset.id, act: at.dataset.act || "Up" } : null);
  }
  window.addEventListener("storage", function (e) { if (e.key === KEY) takeIn(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) takeIn(); });
  list.addEventListener("focusout", function () {
    if (stale) setTimeout(function () { if (stale && !list.contains(document.activeElement)) { stale = false; cards(); } }, 0);
  });

  function frame() {
    var f = FRAMES[state.frame] || FRAMES.plain;
    by.textContent = f.by ? "Headings " + f.by + ". The words are yours." : "";
    boxes.textContent = "";
    f.boxes.forEach(function (b) {
      var id = state.frame + "." + b[0], wrap = el("div", "box");
      var lab = el("label", "", b[1]); lab.htmlFor = "f-" + b[0];
      var t = el("textarea"); t.id = "f-" + b[0]; t.rows = 2; t.placeholder = b[2];
      t.value = state.fields[id] || "";
      t.addEventListener("input", function () { state.fields[id] = t.value; grow(t); save(); });
      wrap.appendChild(lab); wrap.appendChild(t); wrap.appendChild(el("div", "print-copy"));
      boxes.appendChild(wrap);
      grow(t);
    });
  }
  Object.keys(FRAMES).forEach(function (k) {
    var o = el("option", "", FRAMES[k].name + (FRAMES[k].by ? " (" + FRAMES[k].by + ")" : "")); o.value = k; pick.appendChild(o);
  });
  pick.value = FRAMES[state.frame] ? state.frame : "plain";
  titleBox.value = state.title || "";
  titleBox.addEventListener("input", function () { state.title = titleBox.value; save(); });
  pick.addEventListener("change", function () { state.frame = pick.value; saveNow(); frame(); });

  // ------------------------------------------- a passage, typed by name
  // The way in for a keyboard, and for anyone who knows the reference.
  var want = {}, got = {};
  window.__scofield = function (id, data) { if (want[id]) want[id](data); };
  function bookData(id) {
    if (!got[id]) got[id] = new Promise(function (resolve, reject) {
      want[id] = resolve;
      var s = document.createElement("script");
      s.src = "data/" + id + ".js";
      s.onerror = function () { delete got[id]; reject(); };
      document.head.appendChild(s);
    });
    return got[id];
  }
  var addBox = document.getElementById("add-ref"), addTold = document.getElementById("add-told");
  document.getElementById("add").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = addBox.value.trim(), m = /^(.*?\d)\s*[-\u2013]\s*(\d+)\s*$/.exec(q), to = 0;
    if (m) { q = m[1]; to = +m[2]; }
    var r = window.__parseRef && window.__parseRef(q);
    var how = "Give a book, chapter and verse, as John 3:16 or John 3:16-18.";
    if (r && r.over) { addTold.textContent = r.name + " has " + r.over + (r.over === 1 ? " chapter. " : " chapters. ") + how; return; }
    if (!r || !r.c || !r.v) { addTold.textContent = how; return; }
    addTold.textContent = "Reading " + r.name + "\u2026";
    bookData(r.id).then(function (d) {
      // "3:16ff" is the rest of the chapter, and so is a passage that runs on into the next
      var texts = [], end = r.rest || r.past ? 1e9 : Math.max(to, r.to || 0, r.v), k, t;
      for (k = r.v; k <= end; k++) {
        t = d.v[r.c + ":" + k];
        if (!t) break;
        texts.push([k, t]);
      }
      if (!texts.length) { addTold.textContent = "There is no " + r.name + " " + r.c + ":" + r.v + "."; return; }
      var lastV = r.v + texts.length - 1, span = lastV > r.v;
      var ref = r.name + " " + r.c + ":" + r.v + (span ? "-" + lastV : "");
      var id = r.id + ".v" + r.c + "-" + r.v + (span ? "-" + lastV : "");
      if (state.items.some(function (i) { return i.id === id; })) { addTold.textContent = ref + " is already on the desk."; return; }
      var leaf = null;
      (d.leaf || []).forEach(function (l) { if (l[1] < r.c || (l[1] === r.c && l[2] <= r.v)) leaf = l[0]; });
      state.items.push({ id: id, kind: "verse", ref: ref, href: r.id + "-" + r.c + ".html#v" + r.c + "-" + r.v, text: texts.map(function (x) { return (span ? x[0] + " " : "") + x[1]; }).join(" "), leaf: leaf });
      saveNow(); cards();
      addBox.value = "";
      addTold.textContent = "Added " + ref + (!r.rest && lastV < end ? ". The chapter ends there." : ".");
    }, function () { addTold.textContent = "That book could not be read."; });
  });

  // The whole desk as Markdown: the reader's words first, then every source in full.
  function markdown(d) {
    var f = FRAMES[d.frame] || FRAMES.plain, out = ["# " + ((d.title || "").trim() || "Untitled"), ""];
    f.boxes.forEach(function (b) {
      var text = (d.fields[d.frame + "." + b[0]] || "").trim();
      if (!text && f.boxes.length === 1) return;
      out.push("## " + b[1], "", text || "_(nothing written)_", "");
    });
    if (d.items.length) out.push("## Sources", "");
    d.items.forEach(function (it, k) {
      var n = (k + 1) + ". ";
      if (it.kind === "verse") out.push(n + "**" + it.ref + "** (King James Version)", "", "   > " + it.text, "");
      else if (it.kind === "note") out.push(n + "**C. I. Scofield, note at " + it.ref + (it.head ? ", \u201c" + it.head + "\u201d" : "") +
        "** (Scofield Reference Bible, 1917)", "", "   > " + it.text, "");
      else out.push(n + "**" + it.ref + "** (" + (KIND[it.kind] || it.kind) + ", Scofield Reference Bible, 1917)" + (it.text ? "  \n   " + it.text : ""), "");
      // a note is given the page its verse stands on: the note is at that page's foot, now and then overleaf
      if (it.leaf) out.push("   In the 1917 edition" + (it.kind === "note" ? " the verse is on " : ": ") + (it.leaf > 10 ? "page " + (it.leaf - 10) + " " : "") +
        "(scan: Internet Archive, " + SCAN + ", leaf " + it.leaf + ").", "");
      if ((it.mine || "").trim()) out.push("   My note: " + it.mine.trim().replace(/\n(?=[^\n])/g, "\n   "), "");
    });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  var told = document.getElementById("told");
  function tell(text) { told.textContent = text; setTimeout(function () { if (told.textContent === text) told.textContent = ""; }, 3000); }
  document.getElementById("copy").addEventListener("click", function () {
    saveNow();
    var text = markdown(state);
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject())
      .then(function () { tell("Copied as Markdown."); }, function () { tell("Copying was refused. Use Download instead."); });
  });
  document.getElementById("download").addEventListener("click", function () {
    saveNow();
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([markdown(state)], { type: "text/markdown" }));
    a.download = ((state.title || "desk").trim().replace(/[^\p{L}\p{M}\p{N} _-]+/gu, "").replace(/\s+/g, "-").toLowerCase() || "desk") + ".md";
    document.body.appendChild(a); a.click(); a.remove();
    tell("Saved " + a.download + ".");
  });
  document.getElementById("print").addEventListener("click", function () { window.print(); });
  document.getElementById("clear").addEventListener("click", function () {
    if (!state.items.length && !Object.keys(state.fields).length && !state.title) return;
    if (!window.confirm("Clear the desk? What you kept and what you wrote here will be removed from this browser.")) return;
    state = { items: [], title: "", frame: "plain", fields: {} };
    last = null;
    saveNow(); titleBox.value = ""; pick.value = "plain"; cards(); frame(); offerUndo();
  });
  // Paper cannot show a text box that scrolls, so its words are set out in full.
  window.addEventListener("beforeprint", function () {
    Array.prototype.forEach.call(document.querySelectorAll(".box"), function (b) {
      b.querySelector(".print-copy").textContent = b.querySelector("textarea").value;
    });
  });
  window.addEventListener("pagehide", saveNow);
  cards(); frame();
})();
