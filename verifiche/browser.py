#!/usr/bin/env python3
"""Prova la pagina vera in Chromium (qui Microsoft Edge senza finestra, profilo temporaneo), aperta come file locale:
carica le foto come farebbe chi la usa, esporta il calendario in tutti gli stili (web-*.pdf e web.json) e fa due immagini della pagina.
Uso: python3 verifiche/browser.py <cartella foto> <cartella> [comando del browser]"""
import base64, http.server, json, pathlib, subprocess, sys, tempfile, threading
W = pathlib.Path(__file__).resolve().parent.parent
foto, dest = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
browser = sys.argv[3] if len(sys.argv) > 3 else "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
fine, n, esito = threading.Event(), [0], [""]
pronte = {x: threading.Event() for x in ("copertina", "agosto")}

class Ricevitore(http.server.BaseHTTPRequestHandler):
    def do_GET(self):  # un'immagine che arriva solo a pagina pronta: tiene aperto il caricamento, così l'istantanea aspetta
        x = pathlib.PurePosixPath(self.path).name
        if x in pronte: pronte[x].wait(60)
        self.send_response(204); self.end_headers()
    def do_POST(self):
        b = self.rfile.read(int(self.headers["Content-Length"])); nome = pathlib.PurePosixPath(self.path).name
        if nome in pronte: pronte[nome].set()
        elif nome == "FINE": esito[0] = b.decode(); fine.set()
        elif nome == "web.json": (dest / nome).write_bytes(b)
        elif nome == "nuovo.zip": (dest / "web-nuovo.zip").write_bytes(b)
        else: (dest / f"web-{nome}.pdf").write_bytes(b); n[0] += 1
        self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers()
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Ricevitore); threading.Thread(target=srv.serve_forever, daemon=True).start()
prova = """<script>(async()=>{const manda=(n,b)=>fetch('http://127.0.0.1:%d/'+n,{method:'POST',body:b});const $=id=>document.getElementById(id);if(location.hash!=='#pdf'){const i=new Image();i.src='http://127.0.0.1:'+%d+'/'+location.hash.slice(1);document.body.append(i);i.hidden=true}
const imposta=(id,v)=>{const s=$(id);if(s.type==='checkbox')s.checked=v;else s.value=v;s.onchange({target:s})};const p=prova.p,foto=m=>Progetto.foto(p,m);
try{await prova.pronto;$('procedura').close();const file=%s.map(([n,b])=>new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],n));
await prova.aggiungi(file.reverse(),false);const msg=$('messaggio').textContent;
if(Progetto.immagini(p).length!==12||msg)throw new Error('foto non caricate: '+msg);
for(let m=1;m<13;m++)foto(m).ritaglio={zoom:m===12?.01:1+m%%3*.3,centroX:.5+(m%%5-2)*.05,centroY:.5+(m%%4-2)*.05};
if(location.hash==='#pdf'){const reg={},area=(k,l)=>reg[k]=l.map(n=>disegnaPagina(p,n,prova.archivio).registro.map(e=>{const a=e.riga?e.riga.ingombro(e.x,e.y,true):e.area;return{testo:e.testo,x:a.x,y:a.y,w:a.w,h:a.h}}));
const tutte=[...Array(13).keys()];for(const t of TEMI){imposta('stile',t.id);imposta('collage','griglia');imposta('etichette',true);area(t.id,tutte);await manda(t.id,await prova.pdf(tutte,true));
imposta('collage','mosaico');imposta('principale',5);imposta('etichette',false);area(t.id+'-mosaico',[0]);await manda(t.id+'-mosaico',await prova.pdf([0],false));}
prova.scambia(2,7);if(!foto(7).nomeFile.startsWith('02'))throw new Error('scambio');
await manda('nuovo.zip',await prova.zip('Città'));await manda('web.json',JSON.stringify(reg));await manda('FINE',$('stato').textContent);}
else{imposta('stile','rinascimento');prova.vai(location.hash==='#copertina'?0:8);setTimeout(()=>manda(location.hash.slice(1),''),2500);}
}catch(e){await manda('FINE','ERRORE '+e.stack)}})()</script>""" % (srv.server_port, srv.server_port, json.dumps([[f.name, base64.b64encode(f.read_bytes()).decode()] for f in sorted(foto.iterdir()) if not f.name.startswith(".")]))
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as t:
    p = pathlib.Path(t) / "prova.html"; p.write_text((W / "index.html").read_text("utf-8").replace("</body>", prova + "</body>"), "utf-8")
    base = [browser, "--headless=new", "--no-first-run", "--disable-extensions", "--disable-sync", "--window-size=1360,900", "--hide-scrollbars",
            "--disable-web-security", "--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests"]
    b = subprocess.Popen(base + [f"--user-data-dir={t}/a", "--remote-debugging-port=0", p.as_uri() + "#pdf"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ok = fine.wait(120); b.terminate(); b.wait()
    foto_pagina = [subprocess.Popen(base + [f"--user-data-dir={t}/{x}", f"--screenshot={dest}/pagina-{x}.png", p.as_uri() + "#" + x],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for x in ("copertina", "agosto")]
    for x in foto_pagina: x.wait(90)
print(foto.name, "|", n[0], "PDF dal browser |", esito[0].replace("\n", " · ") or "tempo scaduto")
sys.exit(0 if ok and n[0] == 20 and "ERRORE" not in esito[0] else 1)
