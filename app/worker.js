/* Modelo do Worker: o build.py troca os marcadores das 4 constantes abaixo e grava src/index.js. */
const HTML = __HTML__;
const SW = __SW__;
const MANIFEST = __MANIFEST__;
const ICONS = __ICONS__;

const H = { "x-content-type-options": "nosniff" };
const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...H, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function hash(code) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cuidado-pessoal:" + code));
  return [...new Uint8Array(d)].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function listAll(kv, prefix) {
  const keys = [];
  let cursor;
  do {
    const r = await kv.list({ prefix, cursor });
    keys.push(...r.keys.map(k => k.name));
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return keys;
}

async function sync(req, env, code, id) {
  if (!/^[A-Z0-9]{12}$/.test(code)) return j({ error: "código inválido" }, 400);
  if (id && !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return j({ error: "id inválido" }, 400);
  const p = (await hash(code)) + ":";
  const kv = env.DATA;

  if (req.method === "GET" && !id) {
    const keys = await listAll(kv, p);
    const docs = {};
    for (let i = 0; i < keys.length; i += 40) {
      const part = keys.slice(i, i + 40);
      const vals = await Promise.all(part.map(k => kv.get(k, "json")));
      part.forEach((k, n) => { if (vals[n] != null) docs[k.slice(p.length)] = vals[n]; });
    }
    return j({ docs });
  }
  const body = async () => {
    const t = await req.text();
    if (t.length > 2_000_000) throw new Error("grande demais");
    return JSON.parse(t);
  };
  if (req.method === "POST" && id === "_bulk") {
    let o;
    try { o = await body(); } catch { return j({ error: "pedido inválido" }, 400); }
    const docs = o && o.docs && typeof o.docs === "object" ? o.docs : {};
    const ids = Object.keys(docs).filter(k => /^[A-Za-z0-9_-]{1,80}$/.test(k)).slice(0, 900);
    for (let i = 0; i < ids.length; i += 25) await Promise.all(ids.slice(i, i + 25).map(k => kv.put(p + k, JSON.stringify(docs[k]))));
    return j({ ok: true, n: ids.length });
  }
  if (req.method === "PUT" && id) {
    let o;
    try { o = await body(); } catch { return j({ error: "pedido inválido" }, 400); }
    await kv.put(p + id, JSON.stringify(o));
    return j({ ok: true });
  }
  if (req.method === "DELETE" && id) {
    await kv.delete(p + id);
    return j({ ok: true });
  }
  return j({ error: "método" }, 405);
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const m = u.pathname.match(/^\/api\/sync\/([^/]+)(?:\/([^/]+))?$/);
    if (m) {
      try { return await sync(req, env, m[1], m[2] && decodeURIComponent(m[2])); }
      catch (e) { return j({ error: "erro interno" }, 500); }
    }
    if (u.pathname === "/sw.js") return new Response(SW, { headers: { ...H, "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" } });
    if (u.pathname === "/manifest.webmanifest") return new Response(MANIFEST, { headers: { ...H, "content-type": "application/manifest+json", "cache-control": "no-cache" } });
    const ic = u.pathname.match(/^\/icon-(180|192|512)\.png$/);
    if (ic) return new Response(b64(ICONS[ic[1]]), { headers: { ...H, "content-type": "image/png", "cache-control": "public, max-age=86400" } });
    if (u.pathname === "/" || u.pathname === "/index.html") return new Response(HTML, { headers: { ...H, "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
    return new Response("Não encontrado", { status: 404, headers: H });
  }
};
