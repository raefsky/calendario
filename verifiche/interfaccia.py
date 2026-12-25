#!/usr/bin/env python3
"""Usa la pagina vera (vedi interfaccia.js) e ne conserva i file esportati: ui-*. Con dei nomi alla fine fa invece un'istantanea di quel punto.
Uso: python3 verifiche/interfaccia.py <cartella 12 foto> <cartella> [passo1 … passo7 creato sfondo tavolo esporta]   Variabili: BROWSER, SCURO (1 scuro, 0 chiaro)"""
import http.server, json, os, pathlib, subprocess, sys, tempfile, threading
W = pathlib.Path(__file__).resolve().parent.parent
foto, dest, viste = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3:]
browser = os.environ.get("BROWSER", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")
nomi = sorted(f.name for f in foto.iterdir() if not f.name.startswith("."))

def prova(vista):
    fine, esito = threading.Event(), ["tempo scaduto"]
    class R(http.server.BaseHTTPRequestHandler):
        def rispondi(self, b=b""): self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(b)
        def do_GET(self):
            x = pathlib.PurePosixPath(self.path).name
            if x == "aspetta": fine.wait(60)
            self.rispondi((foto / x).read_bytes() if x in nomi else b"")
        def do_POST(self):
            b = self.rfile.read(int(self.headers["Content-Length"])); nome = pathlib.PurePosixPath(self.path).name
            if nome in ("FINE", "ISTANTE"): esito[0] = b.decode(); fine.set()
            elif not vista: (dest / ("ui-" + nome)).write_bytes(b)
            self.rispondi()
        def log_message(self, *a): pass
    http.server.ThreadingHTTPServer.request_queue_size = 64; srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), R); threading.Thread(target=srv.serve_forever, daemon=True).start(); u = f"http://127.0.0.1:{srv.server_port}/"
    js = (W / "verifiche/interfaccia.js").read_text("utf-8").replace('"PORTA"', json.dumps(u)).replace("FOTO.map", json.dumps(nomi) + ".map")
    if vista: js = f"{{const i=new Image();i.src='{u}aspetta';i.hidden=true;document.body.append(i)}}" + js  # tiene aperto il caricamento fino al punto giusto
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as t:
        p = pathlib.Path(t) / "prova.html"; p.write_text((W / "index.html").read_text("utf-8").replace("</body>", f"<script>{js}</script></body>"), "utf-8")
        b = subprocess.Popen([browser, "--headless=new", "--no-first-run", "--disable-extensions", "--disable-sync", "--window-size=1360,900", "--hide-scrollbars", "--disable-web-security", "--allow-file-access-from-files",
            "--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests", f"--user-data-dir={t}/a"] + (["--no-sandbox"] if os.environ.get("SENZA_SANDBOX") else []) + ([f"--blink-settings=preferredColorScheme={0 if os.environ['SCURO'] == '1' else 1}"] if os.environ.get("SCURO") else [])
            + ([f"--screenshot={dest}/ui-{vista}{ {'1': '-scuro', '0': '-chiaro'}.get(os.environ.get('SCURO'), '')}.png"] if vista else ["--remote-debugging-port=0"]) + [p.as_uri() + ("#" + vista if vista else "")], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ok = fine.wait(110)
        if vista:
            try: b.wait(40)
            except subprocess.TimeoutExpired: ok = False
        b.terminate(); b.wait()
    return ok and "ERRORE" not in esito[0], esito[0]

if viste:
    r = [prova(v) for v in viste]; print("Istantanee |", ", ".join(v + ("" if x[0] else " NO " + x[1]) for v, x in zip(viste, r))); sys.exit(0 if all(x[0] for x in r) else 1)
ok, e = prova(""); print("Interfaccia |", e); sys.exit(0 if ok else 1)
