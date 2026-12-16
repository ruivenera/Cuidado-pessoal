"""Monta src/index.js a partir de app/index.html (a mesma página do artefacto do Claude).

    python3 app/build.py
"""
import base64, hashlib, json, pathlib, re

A = pathlib.Path(__file__).parent
ROOT = A.parent

html = (A / "index.html").read_text(encoding="utf-8")
pwa = (A / "pwa.js").read_text(encoding="utf-8")

# Ícones e metadados da app instalada no ecrã inicial.
head = (
    '<link rel="manifest" href="/manifest.webmanifest">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n'
    '<meta name="mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n'
    '<meta name="theme-color" content="#1f3d34">\n'
)
html = re.sub(r'<link rel="apple-touch-icon" href="[^"]*">', '<link rel="apple-touch-icon" href="/icon-180.png">', html, count=1)
html = html.replace("</title>", "</title>\n" + head, 1)
# O adaptador tem de correr antes do script da app (o último <script> da página).
i = html.rindex("<script>")
html = html[:i] + "<script>\n" + pwa + "\n</script>\n" + html[i:]

version = hashlib.sha256((html + pwa).encode()).hexdigest()[:10]
sw = (A / "sw.js").read_text(encoding="utf-8").replace("__VERSION__", version)
manifest = json.dumps({
    "name": "Cuidado Pessoal", "short_name": "Cuidado", "lang": "pt-PT",
    "start_url": "/", "scope": "/", "display": "standalone",
    "background_color": "#f7f3ec", "theme_color": "#1f3d34",
    "icons": [
        {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
    ],
}, ensure_ascii=False)
icons = {s: base64.b64encode((A / "icons" / f"icon-{s}.png").read_bytes()).decode() for s in ("180", "192", "512")}

js = (A / "worker.js").read_text(encoding="utf-8")
for k, v in (("__HTML__", html), ("__SW__", sw), ("__MANIFEST__", manifest), ("__ICONS__", icons)):
    js = js.replace(k, json.dumps(v, ensure_ascii=False).replace("</", "<\\/"), 1)
js = "// Gerado por app/build.py — não editar à mão.\n" + js
(ROOT / "src").mkdir(exist_ok=True)
(ROOT / "src" / "index.js").write_text(js, encoding="utf-8")
print("src/index.js", len(js) // 1024, "KB · versão", version)
