// La pagina: elenco dei mesi, anteprima su canvas e comandi. Disegna gli stessi comandi che finiscono nel PDF.
if (typeof document !== "undefined") (() => {
  const $ = id => document.getElementById(id), canvas = $("foglio");
  // Il lavoro aperto: progetto, foto originali (Map hash → Blob), copie di sicurezza, nome e file su disco.
  let p = Progetto.nuovo(TEMI), file = new Map(), backup = [], nomeProgetto = "", maniglia = null, modificato = false;
  const archivio = new Map(); // hash → foto letta, oppure null se il formato non è leggibile qui
  let n = 1, vista = null, pagina = null, inCorso = false, sostituisci = false, daRifare = new Set(), timer = 0;
  const NOMI = ["Copertina", ...Cal.mesi], fotoAperta = () => n ? Progetto.foto(p, n) : null, letta = f => f?.hash ? archivio.get(f.hash) : null, presente = i => !!Progetto.foto(p, i)?.hash, VUOTA = () => ({ ritaglio: { centroX: .5, centroY: .5, zoom: 1 } });
  for (const f of FONT_B64) Libreria.aggiungi(Uint8Array.from(atob(f), c => c.charCodeAt(0)));
  const passa = Tipo => async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new Tipo("deflate"))).arrayBuffer());
  const comprimi = passa(CompressionStream), espandi = passa(DecompressionStream);
  for (const [k, [nome]] of Object.entries(Formati)) $("formato").add(new Option(nome, k));
  Cal.mesi.forEach((m, i) => $("principale").add(new Option(m, i + 1)));

  // ---- Disegno ----
  const tracciati = new WeakMap();
  function tracciato(ist, g) {
    if (!tracciati.has(ist)) tracciati.set(ist, new Map()); const m = tracciati.get(ist);
    if (!m.has(g)) { const q = new Path2D(); for (const c of ist.glifo(g).contorni) { Font.percorri(c, (x, y) => q.moveTo(x, y), (x, y) => q.lineTo(x, y), (a, b, x, y) => q.quadraticCurveTo(a, b, x, y)); q.closePath(); } m.set(g, q); }
    return m.get(g);
  }
  function dipingi(cv, pg, margine, guide) {
    const d = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, g = pg.geometria, A = guide === null ? g.finita : g.conAbbondanza, c = cv.getContext("2d");
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    const k = Math.max(.01, Math.min((W - margine) / A.w, (H - margine) / A.h)), v = { k, x: (W - A.w * k) / 2 - A.x * k, y: (H - A.h * k) / 2 - A.y * k };
    c.setTransform(k * d, 0, 0, k * d, v.x * d, v.y * d); c.imageSmoothingQuality = "high";
    const ritaglia = r => { c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); };
    c.save(); ritaglia(A);
    for (const q of pg.comandi) {
      if (q.t === "rett") { c.fillStyle = q.c; c.fillRect(q.r.x, q.r.y, q.r.w, q.r.h); }
      else if (q.t === "linea") { c.strokeStyle = q.c; c.lineWidth = q.w; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke(); }
      else if (q.t === "cornice") { c.strokeStyle = q.c; c.lineWidth = q.w; c.strokeRect(q.r.x, q.r.y, q.r.w, q.r.h); }
      else if (q.t === "luna") {
        const r = q.r.w / 2, x = q.r.x + r, y = q.r.y + r; c.fillStyle = c.strokeStyle = q.c; c.lineWidth = q.w;
        if (q.fase) { c.beginPath(); c.arc(x, y, r - q.w / 2, 0, 7); c.stroke(); }
        if (q.fase !== 2) { c.beginPath(); c.arc(x, y, r, q.fase === 3 ? Math.PI / 2 : -Math.PI / 2, q.fase === 0 ? 5 : q.fase === 1 ? Math.PI / 2 : Math.PI * 1.5); c.fill(); }
      }
      else if (q.t === "foto") { c.save(); ritaglia(q.area); c.drawImage(q.foto.anteprima, q.dove.x, q.dove.y, q.dove.w, q.dove.h); c.restore(); }
      else for (const z of q.riga.glifi) { c.save(); c.translate(q.x + z.x * q.riga.u, q.y); c.scale(q.riga.u, -q.riga.u); c.globalAlpha = q.riga.alfa; c.fillStyle = q.riga.colore; c.fill(tracciato(q.riga.ist, z.g)); c.restore(); }
    }
    c.restore();
    if (guide) {
      c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.rect(A.x, A.y, A.w, A.h); c.rect(0, 0, g.finita.w, g.finita.h); c.fill("evenodd");
      c.lineWidth = 1 / k; c.strokeStyle = "rgba(199,41,36,.9)"; c.strokeRect(0, 0, g.finita.w, g.finita.h);
      c.setLineDash([2, 1.2]); c.strokeStyle = "rgba(26,128,143,.9)"; c.strokeRect(g.sicura.x, g.sicura.y, g.sicura.w, g.sicura.h); c.setLineDash([]);
      c.fillStyle = "rgba(89,89,89,.16)"; const l = p.stampa.profonditaRilegatura; if (p.stampa.rilegatura === "alto") c.fillRect(0, 0, g.finita.w, l); if (p.stampa.rilegatura === "sinistra") c.fillRect(0, 0, l, g.finita.h);
    }
    return v;
  }
  // Ridisegna la pagina aperta; le miniature indicate si aggiornano appena c'è una pausa.
  function ridisegna(...miniature) {
    pagina = disegnaPagina(p, n, archivio); vista = dipingi(canvas, pagina, 48, $("guide").checked); aggiornaPannello();
    for (const m of miniature) daRifare.add(m); clearTimeout(timer); timer = setTimeout(rifai, 120);
  }
  function rifai() { const m = daRifare.values().next().value; if (m === undefined) return; daRifare.delete(m); dipingi(voci[m].firstChild, disegnaPagina(p, m, archivio), 0, null); timer = setTimeout(rifai, 0); }
  const tutto = () => ridisegna(...NOMI.keys());
  // Dopo ogni modifica del progetto: ridisegna e prenota il salvataggio automatico.
  function cambiato(...miniature) { modificato = true; ridisegna(...miniature); prenota(); }

  // ---- Elenco delle pagine ----
  const voci = NOMI.map((nome, i) => {
    const b = document.createElement("button"); b.append(document.createElement("canvas"), nome); b.onclick = () => { n = i; ridisegna(); }; $("pagine").append(b);
    if (i) {
      b.draggable = true; b.ondragstart = e => { e.dataTransfer.setData("text/x-mese", i); e.dataTransfer.effectAllowed = "move"; };
      b.ondragover = e => { e.preventDefault(); b.classList.add("sopra"); }; b.ondragleave = () => b.classList.remove("sopra");
      b.ondrop = e => { b.classList.remove("sopra"); const da = +e.dataTransfer.getData("text/x-mese"); if (!da) { n = i; return; } e.preventDefault(); e.stopPropagation(); scambia(da, i); };
    }
    return b;
  });
  function scambia(a, b) { if (a === b) return; const x = Progetto.pagina(p, a), y = Progetto.pagina(p, b); for (const k of ["foto", "didascalia"]) [x[k], y[k]] = [y[k], x[k]]; cambiato(0, a, b); }

  // ---- Pannello ----
  function aggiornaPannello() {
    voci.forEach((b, i) => b.setAttribute("aria-current", i === n)); const con = Cal.mesi.filter((_, i) => presente(i + 1)).length, pag = Progetto.pagina(p, n), nomeFormato = Formati[p.formato][0];
    $("file-progetto").textContent = (nomeProgetto || "Senza nome") + (modificato || !nomeProgetto ? ": modifiche non salvate in un file." : ": salvato."); $("file-progetto").className = "nome";
    $("stileProprio").hidden = !pag.temaID; $("stileProprio").firstElementChild.textContent = "Questa pagina usa " + Progetto.tema(p, pag).nome + "."; $("datiStampa").textContent = `${nomeFormato}, RGB, abbondanza di ${String(p.stampa.abbondanza).replace(".", ",")} mm.`;
    $("stato").textContent = `Anno ${p.anno}, ${nomeFormato}. Foto: ${con} su 12.`;
    $("sezCopertina").hidden = n !== 0; $("sezFoto").hidden = n === 0; $("principale").parentElement.hidden = Progetto.collage(p).disposizione !== "mosaico";
    if (!n) return;
    if ($("didascalia") !== document.activeElement) $("didascalia").value = pag.didascalia || "";
    const q0 = fotoAperta(), f = letta(q0), d = $("datiFoto"); $("titoloFoto").textContent = "Foto di " + NOMI[n].toLowerCase();
    for (const i of ["zoom", "intera", "riempi"]) $(i).disabled = !f; $("togli").disabled = !q0.hash;
    d.textContent = f ? "" : !q0.hash ? "Nessuna foto." : `${q0.nomeFile || "Foto"}: ${archivio.has(q0.hash) ? "formato non leggibile qui. Resta nel progetto e sul Mac si vede." : "immagine mancante."}`; $("percento").textContent = ""; if (!f) return;
    const a = pagina.areaFoto, z0 = Math.log(Inq.minimo(a, f.pixel)), z = Inq.limita(q0.ritaglio.zoom, a, f.pixel), ppi = Math.round(Inq.ppi(a, f.pixel, z)), L = p.soglie || { ottimo: 300, buono: 200, accettabile: 150 };
    $("zoom").value = (Math.log(z) - z0) / (Math.log(Inq.massimo) - z0); $("percento").textContent = Math.round(z * 100) + "%";
    const nome = document.createElement("span"), q = document.createElement("span"); nome.className = "nome"; nome.textContent = q0.nomeFile || "";
    q.textContent = `${ppi} PPI: ${ppi >= L.ottimo ? "ottimo" : ppi >= L.buono ? "buono per calendario da muro" : ppi >= L.accettabile ? "accettabile da lontano" : "troppo basso"}`; if (ppi < L.accettabile) q.className = "avviso";
    d.append(nome, document.createElement("br"), `${f.pixel[0]} × ${f.pixel[1]} pixel, ${f.nomeProfilo ? "profilo " + f.nomeProfilo : "nessun profilo, trattata come sRGB"}`, document.createElement("br"), q);
  }
  const dillo = (t, male = false) => { $("messaggio").textContent = t; $("messaggio").className = male ? "avviso" : ""; };

  // ---- Foto ----
  async function leggiFoto(blob) {
    const f = await Immagini.leggi(new Uint8Array(await blob.arrayBuffer()), espandi, comprimi), k = Math.min(1, 2000 / Math.max(...f.pixel));
    f.anteprima = await createImageBitmap(blob, k < 1 ? { resizeWidth: Math.round(f.pixel[0] * k), resizeHeight: Math.round(f.pixel[1] * k), resizeQuality: "high" } : {}); return f;
  }
  // Importa un file: ne tiene una copia identica e i dati che servono anche alla versione Mac.
  async function importa(x) {
    const b = new Blob([await x.arrayBuffer()]), hash = await Pacchetto.sha256(await b.arrayBuffer()); if (!archivio.get(hash)) archivio.set(hash, await leggiFoto(b)); file.set(hash, b);
    const f = archivio.get(hash), r = { hash, nomeFile: x.name, estensione: (x.name.match(/\.(\w+)$/)?.[1] || (f.tipo === "png" ? "png" : "jpg")).toLowerCase(), pixelLarghezza: f.pixel[0], pixelAltezza: f.pixel[1], bitPerCanale: f.bit, ...VUOTA() };
    if (f.nomeProfilo) r.profiloColore = f.nomeProfilo; return r;
  }
  // Libera le foto che nessuna pagina usa più.
  function pulisci() { const usate = new Set(Progetto.immagini(p).map(f => f.hash)); for (const h of file.keys()) if (!usate.has(h)) file.delete(h); for (const [h, f] of archivio) if (!usate.has(h)) { f?.anteprima.close(); archivio.delete(h); } }
  // Una foto scelta per il mese aperto lo sostituisce; altrimenti si riempiono i mesi vuoti, dal mese aperto in poi.
  async function aggiungi(lista, qui) {
    if (inCorso || !lista.length) return; inCorso = true; const problemi = []; let fuori = 0;
    const scelte = [...lista].sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true })), da = n || 1;
    const vuoti = [...Array(12).keys()].map(i => (da - 1 + i) % 12 + 1).filter(m => !presente(m)), posti = qui && n ? [n] : vuoti;
    for (const x of scelte) {
      if (!posti.length) { fuori++; continue; }
      dillo(`Leggo ${x.name}…`);
      try { const f = await importa(x), m = posti.shift(); Progetto.pagina(p, m).foto[0] = f; pulisci(); cambiato(0, m); }
      catch (e) { problemi.push(`${x.name}: ${e.message || "non riesco a leggerla."}`); }
    }
    if (fuori) problemi.push(fuori === 1 ? "Una foto è rimasta fuori: non ci sono altri mesi vuoti." : `${fuori} foto sono rimaste fuori: non ci sono altri mesi vuoti.`);
    dillo(problemi.join(" "), true); inCorso = false;
  }
  function zoom(z) { const m = fotoAperta(), f = letta(m); if (!f) return; m.ritaglio = Inq.normalizza(pagina.areaFoto, f.pixel, { ...m.ritaglio, zoom: z }); cambiato(0, n); }

  // ---- Progetto ----
  let automatico = false, attesa = 0, scrittura = null;
  function aggiornaCampi() {
    $("stile").replaceChildren(...p.temi.map(t => new Option(t.nome, t.id))); $("stile").value = p.temaGlobale; $("titolo").value = p.titolo; $("anno").value = p.anno; $("formato").value = p.formato;
    const o = p.calendario ??= {}, c = Progetto.collage(p); $("settimane").checked = p.mostraSettimane; $("lune").checked = !!o.fasiLunari; $("stagioni").checked = !!o.equinoziSolstizi;
    $("includi").checked = Progetto.pagina(p, 0).inclusa !== false; $("collage").value = c.disposizione; $("principale").value = c.mesePrincipale; $("etichette").checked = c.etichette;
  }
  // Mette in uso un progetto e ne legge le foto. Restituisce gli avvisi da mostrare.
  async function usa(d, nome, su) {
    for (const f of archivio.values()) f?.anteprima.close(); archivio.clear();
    ({ p, file, backup } = d); nomeProgetto = nome; maniglia = su || null; n = 1; modificato = !!d.modificato; pulisci();
    p.temi.push(...JSON.parse(JSON.stringify(TEMI.filter(t => !p.temi.some(x => x.id === t.id))))); aggiornaCampi(); tutto();
    const foto = Progetto.immagini(p), nomi = l => [...new Set(l)].join(", "), illeggibili = [], mancanti = [];
    for (const f of foto) {
      if (archivio.has(f.hash)) { if (archivio.get(f.hash) === null) illeggibili.push(f.nomeFile); continue; }
      if (!file.has(f.hash)) { mancanti.push(f.nomeFile || "una foto"); continue; }
      dillo(`Leggo ${f.nomeFile || "le foto"}…`); try { archivio.set(f.hash, await leggiFoto(file.get(f.hash))); } catch { archivio.set(f.hash, null); illeggibili.push(f.nomeFile); }
      tutto();
    }
    const font = new Set(p.pagine.flatMap(x => Object.values(Progetto.tema(p, x).tipografia).map(s => s.famiglia)).filter(x => !Libreria.caratteri.some(c => c.famiglia === x))), a = [];
    if (d.daBackup) a.push("Il progetto era danneggiato: ho aperto l'ultima copia di sicurezza.");
    if (mancanti.length) a.push(`Immagini mancanti: ${nomi(mancanti)}.`); if (illeggibili.length) a.push(`Qui si leggono solo JPEG e PNG. Restano nel progetto, ma non si vedono: ${nomi(illeggibili)}.`);
    if (font.size) a.push(`Font non disponibili qui, sostituiti con EB Garamond: ${nomi(font)}.`); return a;
  }
  const lascia = () => !modificato || (!file.size && !nomeProgetto) || confirm("Il calendario aperto ha modifiche non salvate in un file. Vuoi continuare e perderle?");
  const solo = async f => { if (inCorso) return; inCorso = true; try { await f(); } catch (e) { if (e.name !== "AbortError") dillo(e.message, true); else dillo(""); } inCorso = false; ridisegna(); };
  function nuovo() { if (lascia()) solo(async () => { await usa({ p: Progetto.nuovo(TEMI), file: new Map(), backup: [] }, ""); dillo(""); prenota(); }); }
  const senzaCoda = s => s.replace(/\.zip$/i, "").replace(/\.calendario$/i, "");
  // `da`: un file .zip oppure { nome, voci } di una cartella .calendario.
  const apriProgetto = (da, su) => solo(async () => {
    if (!lascia()) return; dillo("Apro il progetto…"); const d = await Pacchetto.apri(da.voci || await Zip.apri(da)), avvisi = await usa({ ...d, modificato: d.daBackup }, senzaCoda(da.nome || da.name), su);
    dillo(avvisi.join(" ") || "Progetto aperto.", avvisi.length > 0); prenota();
  });
  const tipi = [{ description: "Progetto di Calendario d'Autore", accept: { "application/zip": [".zip"] } }];
  async function scegliProgetto() {
    if (!window.showOpenFilePicker) return $("sceltaProgetto").click();
    try { const [h] = await showOpenFilePicker({ types: tipi }); await apriProgetto(await h.getFile(), h); } catch (e) { if (e.name !== "AbortError") $("sceltaProgetto").click(); }
  }
  const salva = conNome => solo(async () => {
    const proposto = (nomeProgetto || p.titolo || `Calendario ${p.anno}`).replace(/[\\/:*?"<>|]/g, "-"); let h = conNome ? null : maniglia, nome = proposto;
    if (h && await h.requestPermission({ mode: "readwrite" }) !== "granted") h = null;
    if (!h && window.showSaveFilePicker) { h = await showSaveFilePicker({ suggestedName: proposto + ".calendario.zip", types: tipi }); }
    if (h) nome = senzaCoda(h.name);
    dillo("Salvo il progetto…"); const testo = JSON.stringify(p), z = await Pacchetto.crea(nome, { p, file, backup });
    if (h) { const w = await h.createWritable(); await w.write(z); await w.close(); } else scarica(z, nome + ".calendario.zip");
    nomeProgetto = nome; maniglia = h; modificato = JSON.stringify(p) !== testo; prenota(); dillo(h ? `Salvato in ${h.name}.` : `Salvato fra i file scaricati: ${nome}.calendario.zip.`);
  });
  // Cartelle e file trascinati: un progetto si apre, le foto si aggiungono.
  async function arrivo(dt) {
    const foto = [...dt.files], qui = foto.length === 1, cartella = [...dt.items].map(i => i.webkitGetAsEntry?.()).find(e => e?.isDirectory), zip = foto.find(f => /\.zip$/i.test(f.name));
    if (zip && !cartella) return apriProgetto(zip); if (!cartella) return aggiungi(foto, qui);
    const voci = [], giro = async d => { const r = d.createReader(); for (let l; (l = await new Promise((s, n) => r.readEntries(s, n))).length;) for (const e of l) e.isDirectory ? await giro(e) : voci.push({ nome: e.fullPath.slice(1), leggi: () => new Promise((s, n) => e.file(s, n)) }); };
    try { await giro(cartella); } catch { return dillo("Non riesco a leggere la cartella.", true); } apriProgetto({ nome: cartella.name, voci });
  }
  // Salvataggio automatico nel browser, poco dopo l'ultima modifica.
  function prenota() { if (!automatico) return; clearTimeout(attesa); attesa = setTimeout(memorizza, 1200); }
  async function memorizza() {
    clearTimeout(attesa); attesa = 0; if (!automatico) return;
    const s = scrittura = (scrittura || Promise.resolve()).then(() => Memoria.scrivi({ manifest: JSON.stringify(p), nome: nomeProgetto, backup, modificato }, file)).then(() => Memoria.collega(maniglia)).catch(() => { automatico = false; nota("Non riesco a conservare il lavoro in questo browser: salvalo in un file prima di chiudere."); });
    await s; if (scrittura === s) scrittura = null;
  }
  const nota = t => { $("nota-memoria").textContent = t; $("nota-memoria").className = "avviso"; };
  // All'avvio: solo la prima finestra conserva il lavoro, così due finestre non si sovrascrivono.
  const avvia = () => solo(async () => {
    const mio = await new Promise(s => navigator.locks ? navigator.locks.request("calendario-dautore", { ifAvailable: true }, l => { s(!!l); return l && new Promise(() => {}); }).catch(() => s(true)) : s(true));
    if (!mio) return nota("Il calendario è già aperto in un'altra finestra: qui il lavoro non si conserva da solo, salvalo in un file.");
    let l; try { await Memoria.apri(); l = await Memoria.leggi(); } catch { return nota("Questo browser non conserva il lavoro: salvalo in un file prima di chiudere."); }
    if (l) try { const a = await usa({ p: Pacchetto.interpreta(l.manifest), file: l.file, backup: l.backup || [], modificato: l.modificato }, l.nome, await Memoria.collegato()); dillo(a.join(" "), true); } catch (e) { automatico = false; return nota("Non riesco a riaprire l'ultimo lavoro: " + e.message + " Non l'ho cancellato; qui salva in un file."); }
    automatico = true; navigator.storage?.persist?.();
  });
  const scarica = (b, nome) => { const u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };

  // ---- PDF ----
  const pdf = (elenco, segni) => PDF.crea(elenco.map(i => disegnaPagina(p, i, archivio)), { titolo: p.titolo, segni, comprimi });
  async function esporta() {
    if (inCorso) return; inCorso = true; $("esporta").disabled = true; dillo("Preparo il PDF…"); await new Promise(r => setTimeout(r, 30));
    try {
      const una = $("cosa").value === "una", elenco = una ? [n] : [...NOMI.keys()].filter(i => Progetto.pagina(p, i).inclusa !== false), b = await pdf(elenco, $("segni").checked);
      scarica(new Blob([b], { type: "application/pdf" }), (una ? `${NOMI[n]} ${p.anno}` : p.titolo || `Calendario ${p.anno}`).replace(/[\\/:*?"<>|]/g, "-") + ".pdf");
      const senza = Cal.mesi.filter((_, i) => !letta(Progetto.foto(p, i + 1)) && (elenco.includes(i + 1) || elenco.includes(0)));
      dillo(senza.length ? `PDF esportato, ma mancano le foto di: ${senza.join(", ").toLowerCase()}.` : `PDF esportato: ${elenco.length === 1 ? "una pagina" : elenco.length + " pagine"}.`, senza.length > 0);
    } catch (e) { dillo("Esportazione non riuscita: " + e.message, true); }
    inCorso = false; $("esporta").disabled = false;
  }

  // ---- Comandi ----
  $("stile").onchange = e => { p.temaGlobale = e.target.value; cambiato(...NOMI.keys()); };
  $("titolo").oninput = e => { p.titolo = e.target.value; cambiato(0); }; $("guide").onchange = () => ridisegna();
  $("includi").onchange = e => { Progetto.pagina(p, 0).inclusa = e.target.checked; cambiato(); }; $("collage").onchange = e => { Progetto.collage(p).disposizione = e.target.value; cambiato(0); };
  $("principale").onchange = e => { Progetto.collage(p).mesePrincipale = +e.target.value; cambiato(0); }; $("etichette").onchange = e => { Progetto.collage(p).etichette = e.target.checked; cambiato(0); };
  $("comeGli").onclick = () => { delete Progetto.pagina(p, n).temaID; cambiato(n); }; $("formato").onchange = e => { p.formato = e.target.value; cambiato(...NOMI.keys()); };
  $("anno").onchange = e => { const a = Math.round(+e.target.value); if (!(a >= 1990 && a <= 2100)) { e.target.value = p.anno; return; } if (p.titolo === `Calendario ${p.anno}`) $("titolo").value = p.titolo = `Calendario ${a}`; p.anno = a; cambiato(...NOMI.keys()); };
  $("settimane").onchange = e => { p.mostraSettimane = e.target.checked; cambiato(...NOMI.keys()); }; $("didascalia").oninput = e => { Progetto.pagina(p, n).didascalia = e.target.value; cambiato(n); };
  for (const [id, k] of [["lune", "fasiLunari"], ["stagioni", "equinoziSolstizi"]]) $(id).onchange = e => { p.calendario[k] = e.target.checked; cambiato(...NOMI.keys()); };
  $("nuovo").onclick = nuovo; $("salva").onclick = () => salva(false); $("salvaNome").onclick = () => salva(true); $("apri").onclick = scegliProgetto;
  $("sceltaProgetto").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) apriProgetto(f); };
  addEventListener("keydown", e => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k === "s") { e.preventDefault(); salva(e.shiftKey); } if (k === "o") { e.preventDefault(); scegliProgetto(); } });
  $("scegli").onclick = () => { sostituisci = false; $("file").multiple = true; $("file").click(); }; $("sostituisci").onclick = () => { sostituisci = true; $("file").multiple = false; $("file").click(); };
  $("file").onchange = e => { aggiungi([...e.target.files], sostituisci); e.target.value = ""; };
  $("togli").onclick = () => { Progetto.pagina(p, n).foto[0] = VUOTA(); pulisci(); cambiato(0, n); };
  $("zoom").oninput = e => { const z0 = Math.log(Inq.minimo(pagina.areaFoto, letta(fotoAperta()).pixel)); zoom(Math.exp(z0 + e.target.value * (Math.log(Inq.massimo) - z0))); };
  $("intera").onclick = () => zoom(0); $("riempi").onclick = () => zoom(1); $("esporta").onclick = esporta;
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); arrivo(e.dataTransfer); });
  canvas.onpointerdown = e => { if (letta(fotoAperta())) canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    const m = fotoAperta(), f = letta(m); if (!f || !canvas.hasPointerCapture(e.pointerId)) return; const a = pagina.areaFoto, q = Inq.rettangolo(a, f.pixel, m.ritaglio), r = Inq.normalizza(a, f.pixel, m.ritaglio);
    r.centroX -= e.movementX / vista.k / q.w; r.centroY -= e.movementY / vista.k / q.h; m.ritaglio = Inq.normalizza(a, f.pixel, r); cambiato(0, n);
  };
  canvas.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (letta(fotoAperta())) zoom(fotoAperta().ritaglio.zoom * Math.exp(-e.deltaY * .0025)); }, { passive: false });
  // Si chiede conferma prima di chiudere solo se qualcosa andrebbe perso.
  addEventListener("beforeunload", e => { if (attesa) memorizza(); if (scrittura || (!automatico && modificato)) e.preventDefault(); });
  new ResizeObserver(() => ridisegna()).observe($("tela")); aggiornaCampi(); tutto(); const pronto = avvia();
  window.prova = { get p() { return p; }, get archivio() { return archivio; }, get automatico() { return automatico; }, pronto, aggiungi, scambia, pdf, tutto, apriProgetto, memorizza, zip: nome => Pacchetto.crea(nome, { p, file, backup }), vai: i => { n = i; ridisegna(); } }; // usato dalle verifiche
})();
