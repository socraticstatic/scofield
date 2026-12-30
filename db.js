// The site's line to its database (Supabase, schema "scofield"). Each view
// asks one function for what it needs. If the database cannot be reached,
// the view falls back to the copy of the same data on disk and says so.
(function () {
  "use strict";
  var C = window.__dbConfig;
  // A request cancelled because the reader is leaving the page is not a
  // database that cannot be reached: it gets no answer and no fallback.
  var leaving = false;
  window.addEventListener("beforeunload", function () { leaving = true; });
  window.addEventListener("pagehide", function () { leaving = true; });
  window.addEventListener("pageshow", function () { leaving = false; });
  function rpc(name, args) {
    if (!C) return Promise.reject(new Error("no database configured"));
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 7000);
    return fetch(C.url + "/rest/v1/rpc/" + name, {
      method: "POST", signal: ctl.signal,
      headers: { apikey: C.key, Authorization: "Bearer " + C.key,
                 "Content-Profile": C.schema, "Content-Type": "application/json" },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("the database answered " + r.status);
      return r.json().then(direct);
    }, function (e) {
      clearTimeout(timer);
      if (leaving) return new Promise(function () {});
      throw e;
    });
  }
  // The database names a place by its book ("GEN.html#n18-1"), and the book's front then sends
  // the reader on. Here each place is given its chapter's own address, as the copy on disk has
  // it, so no link in any view goes by way of a second page. An introduction ("GEN.html") is left.
  function direct(x) {
    if (typeof x === "string") return x.replace(/^([0-9A-Z]{3})\.html#([nv])(\d+)-/, "$1-$3.html#$2$3-");
    if (Array.isArray(x)) { for (var i = 0; i < x.length; i++) x[i] = direct(x[i]); return x; }
    if (x && typeof x === "object") Object.keys(x).forEach(function (k) { x[k] = direct(x[k]); });
    return x;
  }
  function script(src) {
    return new Promise(function (done, fail) {
      var s = document.createElement("script");
      s.src = src; s.onload = done; s.onerror = fail;
      document.head.appendChild(s);
    });
  }
  function say(from) {
    document.body.dataset.source = from;
    var el = document.getElementById("source");
    if (el) el.textContent = from === "db" ? "Read from the database."
      : "The database could not be reached. This is the copy on disk.";
  }
  window.__db = { rpc: rpc, script: script, say: say };
})();
