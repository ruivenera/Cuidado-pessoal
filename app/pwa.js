/* Corre só na app do ecrã inicial (Worker). Substitui as capacidades do Claude:
   - db  → API /api/sync/<código> no Cloudflare KV
   - user → utilizador local, sempre dono
   - sample (IA) → indisponível: o coach fica escondido */
(function () {
  window.PWA = true;
  document.documentElement.classList.add("pwa");
  var K = "cp-code", code = null;
  try { code = localStorage.getItem(K); } catch (e) {}
  if (!code || !/^[A-Z0-9]{12}$/.test(code)) {
    var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(12));
    code = Array.from(r, function (x) { return A[x % A.length]; }).join("");
    try { localStorage.setItem(K, code); } catch (e) {}
  }
  window.PWA_CODE = function () { return code; };
  window.PWA_SETCODE = function (c) {
    try { localStorage.setItem(K, c); localStorage.removeItem("skin2-docs"); localStorage.removeItem("skin2-active"); } catch (e) {}
    location.reload();
  };
  var api = function (id) { return "/api/sync/" + code + (id ? "/" + encodeURIComponent(id) : ""); };
  var last = function (p) { return p.split("/").pop(); };
  var json = { "content-type": "application/json" };
  var db = {
    collection: function () {
      return { get: async function () {
        var r = await fetch(api(), { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        var j = await r.json();
        return { docs: Object.keys(j.docs || {}).map(function (id) { var v = j.docs[id]; return { id: id, data: function () { return v; } }; }) };
      } };
    },
    doc: function (p) {
      return {
        set: async function (o) { var r = await fetch(api(last(p)), { method: "PUT", headers: json, body: JSON.stringify(o) }); if (!r.ok) throw new Error("HTTP " + r.status); },
        delete: async function () { await fetch(api(last(p)), { method: "DELETE" }); }
      };
    }
  };
  var user = { id: async function () { return "pwa"; }, isOwner: async function () { return true; } };
  window.claude = { use: async function (n) { return n === "db" ? db : n === "user" ? user : null; } };
  window.PWA_BULK = async function (docs) {
    var r = await fetch(api("_bulk"), { method: "POST", headers: json, body: JSON.stringify({ docs: docs }) });
    if (!r.ok) throw new Error("HTTP " + r.status);
  };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function () {});
})();
