#!/usr/bin/env python3
"""Prova la pagina vera in Chromium (qui Microsoft Edge senza finestra, profilo temporaneo), aperta come file locale:
carica la foto, esporta i PDF in tutti gli stili e li salva in <cartella>/web-*.pdf, più un'immagine della pagina.
Uso: python3 verifiche/browser.py <foto> <cartella> [comando del browser]"""
import base64, http.server, pathlib, subprocess, sys, tempfile, threading
W = pathlib.Path(__file__).resolve().parent.parent
foto, dest = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
browser = sys.argv[3] if len(sys.argv) > 3 else "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
fine, n, esito = threading.Event(), [0], [""]

class Ricevitore(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        b = self.rfile.read(int(self.headers["Content-Length"])); nome = pathlib.PurePosixPath(self.path).name
        if nome == "FINE": esito[0] = b.decode(); fine.set()
        else: (dest / f"web-{nome}.pdf").write_bytes(b); n[0] += 1
        self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers()
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Ricevitore); threading.Thread(target=srv.serve_forever, daemon=True).start()
prova = """<script>(async()=>{const manda=(n,b)=>fetch('http://127.0.0.1:%d/'+n,{method:'POST',body:b});
const scegli=id=>{const s=document.getElementById('stile');s.value=id;s.onchange({target:s})};
try{const b=Uint8Array.from(atob("%s"),c=>c.charCodeAt(0));await prova.carica(new File([b],"%s"));
if(location.hash==='#pdf')for(const t of TEMI){scegli(t.id);for(const g of [false,true])await manda(t.id+(g?'-segni':''),await prova.pdf(g));}
scegli('rinascimento');if(location.hash==='#pdf')await manda('FINE',document.getElementById('messaggio').textContent+document.getElementById('datiFoto').innerText);
}catch(e){await manda('FINE','ERRORE '+e.stack)}})()</script>""" % (srv.server_port, base64.b64encode(foto.read_bytes()).decode(), foto.name)
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as t:
    p = pathlib.Path(t) / "prova.html"; p.write_text((W / "index.html").read_text("utf-8").replace("</body>", prova + "</body>"), "utf-8")
    base = [browser, "--headless=new", "--no-first-run", "--disable-extensions", "--disable-sync", "--window-size=1360,860", "--hide-scrollbars",
            "--disable-web-security", "--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests"]
    b = subprocess.Popen(base + [f"--user-data-dir={t}/a", "--remote-debugging-port=0", p.as_uri() + "#pdf"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ok = fine.wait(60); b.terminate(); b.wait()
    subprocess.run(base + [f"--user-data-dir={t}/b", "--virtual-time-budget=15000", f"--screenshot={dest}/pagina.png", p.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
print(foto.name, "|", n[0], "PDF dal browser |", esito[0].replace("\n", " · ") or "tempo scaduto")
sys.exit(0 if ok and n[0] == 20 and "ERRORE" not in esito[0] else 1)
