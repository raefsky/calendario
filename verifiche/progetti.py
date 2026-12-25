#!/usr/bin/env python3
"""Apre nella pagina vera i progetti .calendario del Mac (.zip), li esporta in PDF (web-<nome>.pdf, web-progetti.json) e li salva di nuovo
(web-<nome>.zip). Poi prova la memoria del browser: ricarica la pagina e controlla di ritrovare lo stesso lavoro; rifiuta file rovinati.
Con --pulsanti la pagina arriva da un indirizzo locale invece che come file: solo così il browser offre un disco di prova\ncon cui usare davvero i pulsanti Nuovo, Apri e Salva (senza le finestre di dialogo).
Uso: python3 verifiche/progetti.py [--pulsanti] <cartella> <progetto.zip>…   Variabile BROWSER per usare un altro browser."""
import http.server, os, pathlib, subprocess, sys, tempfile, threading
W = pathlib.Path(__file__).resolve().parent.parent
pulsanti = "--pulsanti" in sys.argv; sys.argv = [a for a in sys.argv if a != "--pulsanti"]
dest, zips = pathlib.Path(sys.argv[1]), {pathlib.Path(z).name: pathlib.Path(z) for z in sys.argv[2:]}
browser = os.environ.get("BROWSER", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")
fine, esito = threading.Event(), ["tempo scaduto"]

class Ricevitore(http.server.BaseHTTPRequestHandler):
    def rispondi(self, b=b"", tipo="application/octet-stream"): self.send_response(200); self.send_header("Content-Type", tipo); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path == "/pagina": return self.rispondi(pagina, "text/html")
        z = zips.get(pathlib.PurePosixPath(self.path).name); self.rispondi(z.read_bytes() if z else b"")
    def do_POST(self):
        b = self.rfile.read(int(self.headers["Content-Length"])); nome = pathlib.PurePosixPath(self.path).name
        if nome == "FINE": esito[0] = b.decode(); fine.set()
        elif not pulsanti: (dest / ("web-" + nome)).write_bytes(b)
        self.rispondi()
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Ricevitore); threading.Thread(target=srv.serve_forever, daemon=True).start()
prova = """<script>(async()=>{const U='http://127.0.0.1:%d/',manda=(n,b)=>fetch(U+n,{method:'POST',body:b}),$=id=>document.getElementById(id),esige=(c,t)=>{if(!c)throw new Error(t)};
window.confirm=()=>true;
try{await prova.pronto;$('procedura').close();const s=JSON.parse(sessionStorage.stato||'null');
const attendi=async(f,t)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,50));}throw new Error('attesa: '+t+' '+$('messaggio').textContent+' '+$('file-progetto').textContent)};
let disco=null,scelte=0;if(%s)disco=await navigator.storage.getDirectory();
window.showSaveFilePicker=async o=>{scelte++;return disco.getFileHandle(o.suggestedName,{create:true})};window.showOpenFilePicker=async()=>[await disco.getFileHandle(s.nome+'.calendario.zip')];
const manifesto=async nome=>JSON.stringify((await Pacchetto.apri(await Zip.apri(await(await disco.getFileHandle(nome)).getFile()))).p);
for(const n of [0,55,56,63,64,65,119,120,1000]){const b=crypto.getRandomValues(new Uint8Array(n));esige([...sha256(b)].join()===[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].join(),'sha256 di '+n+' byte');}
if(s){ // dopo la ricarica
esige(prova.automatico,'memoria del browser non attiva: '+$('nota-memoria').textContent);esige(JSON.stringify(prova.p)===s.p,'dopo la ricarica il lavoro è diverso');
esige([...prova.archivio.values()].filter(Boolean).length===s.foto,'dopo la ricarica mancano foto');esige($('file-progetto').textContent.includes(s.nome),'nome perso');
if(disco){ // il file su disco resta collegato anche dopo la ricarica: Salva non chiede di nuovo dove
$('didascalia').value='Seconda';$('didascalia').oninput({target:$('didascalia')});esige(/non salvate/.test($('file-progetto').textContent),'modifica non segnalata');$('salva').click();await attendi(()=>/: salvato/.test($('file-progetto').textContent),'secondo salvataggio');
esige(scelte===0,'Salva ha chiesto di nuovo il file');esige(await manifesto(s.nome+'.calendario.zip')===JSON.stringify(prova.p),'file diverso dal lavoro');
$('nuovoVuoto').click();await attendi(()=>!prova.archivio.size,'nuovo');await attendi(()=>!$('messaggio').textContent,'nuovo');$('apri').click();await attendi(()=>/aperto|mancanti/.test($('messaggio').textContent),'apri');esige(Progetto.pagina(prova.p,1).didascalia==='Seconda','riaperto diverso');}
const prima=JSON.stringify(prova.p);await prova.apriProgetto(new File(['niente'],'rotto.zip'));esige(/danneggiato/.test($('messaggio').textContent),'zip rovinato accettato');
const mio=nome=>[{nome:'a.calendario/manifest.json',blob:new Blob([nome])}];
for(const m of ['{','{"schemaVersion":9}','{"schemaVersion":1}']){await prova.apriProgetto(new File([await Zip.scrivi(mio(m))],'x.zip'));esige($('messaggio').className==='avviso','manifest non valido accettato: '+m);}
esige(JSON.stringify(prova.p)===prima,'un file rovinato ha cambiato il lavoro aperto');
const buono=JSON.stringify(prova.p);await prova.apriProgetto(new File([await Zip.scrivi([...mio('{'),{nome:'a.calendario/Backup/manifest-20270101-000000-000.json',blob:new Blob([buono])}])],'x.zip'));
esige(/copia di sicurezza/.test($('messaggio').textContent)&&JSON.stringify(prova.p)===buono,'copia di sicurezza non usata');
await manda('FINE',s.fatti+' progetti aperti,'+(disco?' pulsanti Salva e Apri provati,':'')+' esportati e salvati; lavoro ritrovato dopo la ricarica; file rovinati rifiutati');}
else{const nomi=%s,reg={};let fatti=0;
for(const z of nomi){const n=z.replace('.calendario.zip','');await prova.apriProgetto(new File([await(await fetch(U+z)).blob()],z));const p=prova.p,m=$('messaggio').textContent;
esige($('file-progetto').textContent.startsWith(n),z+': '+m);
if(n.startsWith('progetto')){esige(/^Immagini mancanti: [^,]*\\.$/.test(m),z+': avviso inatteso: '+m);const t=[...Array(13).keys()];
reg[n]=t.map(i=>disegnaPagina(p,i,prova.archivio).registro.map(e=>{const a=e.riga?e.riga.ingombro(e.x,e.y,true):e.area;return{testo:e.testo,x:a.x,y:a.y,w:a.w,h:a.h}}));await manda(n+'.pdf',await prova.pdf(t,n==='progetto-1'));}
await manda(n+'.zip',await prova.zip(n));fatti++;}
await manda('progetti.json',JSON.stringify(reg));$('didascalia').value='Prova di memoria';$('didascalia').oninput({target:$('didascalia')});if(disco){$('salva').click();await attendi(()=>/^Salvato in/.test($('messaggio').textContent),'salva');esige(scelte===1&&await manifesto(nomi.at(-1))===JSON.stringify(prova.p),'primo salvataggio');}await prova.memorizza();
sessionStorage.stato=JSON.stringify({p:JSON.stringify(prova.p),foto:[...prova.archivio.values()].filter(Boolean).length,nome:nomi.at(-1).replace('.calendario.zip',''),fatti});location.reload();}
}catch(e){await manda('FINE','ERRORE '+e.stack)}})()</script>""" % (srv.server_port, "true" if pulsanti else "false", __import__("json").dumps(list(zips)))
pagina = (W / "index.html").read_text("utf-8").replace("</body>", prova + "</body>").encode()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as t:
    p = pathlib.Path(t) / "prova.html"; p.write_bytes(pagina)
    b = subprocess.Popen([browser, "--headless=new", "--no-first-run", "--disable-extensions", "--disable-sync", "--disable-web-security", "--remote-debugging-port=0",
                          "--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests", f"--user-data-dir={t}/a", f"http://127.0.0.1:{srv.server_port}/pagina" if pulsanti else p.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ok = fine.wait(120); b.terminate(); b.wait()
print("Progetti |", esito[0]); sys.exit(0 if ok and "ERRORE" not in esito[0] else 1)
