// La pagina: elenco dei mesi, anteprima su canvas e comandi. Disegna gli stessi comandi che finiscono nel PDF.
if (typeof document !== "undefined") (() => {
  const $ = id => document.getElementById(id), canvas = $("foglio");
  // Il lavoro aperto: progetto, foto originali (Map hash → Blob), copie di sicurezza, nome e file su disco.
  let p = Progetto.nuovo(TEMI), file = new Map(), backup = [], nomeProgetto = "", maniglia = null, modificato = false;
  const archivio = new Map(); // hash → foto letta, oppure null se il formato non è leggibile qui
  let n = 1, vista = null, pagina = null, inCorso = false, destino = "vuoti", daRifare = new Set(), timer = 0, guide = true, righelli = true, mira = false, tavolo = false, soloFoto = false, trascinando = "sposta";
  const NOMI = ["Copertina", ...Cal.mesi], TUTTE = [...NOMI.keys()], VUOTA = () => ({ ritaglio: { centroX: .5, centroY: .5, zoom: 1 } });
  const pag = () => Progetto.pagina(p, n), stile = () => Progetto.tema(p, pag()), fotoAperta = () => n ? Progetto.foto(p, n) : null, letta = f => f?.hash ? archivio.get(f.hash) : null, presente = i => !!Progetto.foto(p, i)?.hash;
  const el = (tag, prop = {}, ...figli) => { const e = Object.assign(document.createElement(tag), prop); e.append(...figli); return e; }, virgola = (v, d = 1) => String(+v.toFixed(d)).replace(".", ",");
  // Piccole preferenze di questo computer: stili personali e «Mostra all'avvio».
  const ricordi = { leggi(k, x) { try { return JSON.parse(localStorage.getItem("calendario-dautore-" + k)) ?? x; } catch { return x; } }, scrivi(k, v) { try { localStorage.setItem("calendario-dautore-" + k, JSON.stringify(v)); return true; } catch { return false; } } };
  const stiliDisponibili = () => [...TEMI, ...ricordi.leggi("stili", [])];
  for (const f of FONT_B64) Libreria.aggiungi(Uint8Array.from(atob(f), c => c.charCodeAt(0)));
  const passa = Tipo => async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new Tipo("deflate"))).arrayBuffer());
  const comprimi = passa(CompressionStream), espandi = passa(DecompressionStream);

  // ---- Disegno ----
  const tracciati = new WeakMap();
  function tracciato(ist, g) {
    if (!tracciati.has(ist)) tracciati.set(ist, new Map()); const m = tracciati.get(ist);
    if (!m.has(g)) { const q = new Path2D(); for (const c of ist.glifo(g).contorni) { Font.percorri(c, (x, y) => q.moveTo(x, y), (x, y) => q.lineTo(x, y), (a, b, x, y) => q.quadraticCurveTo(a, b, x, y)); q.closePath(); } m.set(g, q); }
    return m.get(g);
  }
  // Un comando del motore sul canvas; img è l'immagine da usare per le foto (anteprima o piena risoluzione).
  function traccia(c, q, img) {
    if (q.t === "rett") { c.fillStyle = q.c; c.fillRect(q.r.x, q.r.y, q.r.w, q.r.h); }
    else if (q.t === "linea") { c.strokeStyle = q.c; c.lineWidth = q.w; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke(); }
    else if (q.t === "cornice") { c.strokeStyle = q.c; c.lineWidth = q.w; c.strokeRect(q.r.x, q.r.y, q.r.w, q.r.h); }
    else if (q.t === "luna") {
      const r = q.r.w / 2, x = q.r.x + r, y = q.r.y + r; c.fillStyle = c.strokeStyle = q.c; c.lineWidth = q.w;
      if (q.fase) { c.beginPath(); c.arc(x, y, r - q.w / 2, 0, 7); c.stroke(); }
      if (q.fase !== 2) { c.beginPath(); c.arc(x, y, r, q.fase === 3 ? Math.PI / 2 : -Math.PI / 2, q.fase === 0 ? 5 : q.fase === 1 ? Math.PI / 2 : Math.PI * 1.5); c.fill(); }
    }
    else if (q.t === "foto") { c.save(); c.beginPath(); c.rect(q.area.x, q.area.y, q.area.w, q.area.h); c.clip(); c.drawImage(img, q.dove.x, q.dove.y, q.dove.w, q.dove.h); c.restore(); }
    else for (const z of q.riga.glifi) { c.save(); c.translate(q.x + z.x * q.riga.u, q.y); c.scale(q.riga.u, -q.riga.u); c.globalAlpha = q.riga.alfa; c.fillStyle = q.riga.colore; c.fill(tracciato(q.riga.ist, z.g)); c.restore(); }
  }
  // opz: margine in pixel, guide, righelli, area da mostrare (altrimenti la pagina).
  function dipingi(cv, pg, { margine = 0, guide = false, righelli = false, area } = {}) {
    const d = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight, g = pg.geometria, A = area || (guide ? g.conAbbondanza : g.finita), c = cv.getContext("2d"), R = righelli ? 20 : 0;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    const k = Math.max(.01, Math.min((W - R - margine) / A.w, (H - R - margine) / A.h)), v = { k, x: R + (W - R - A.w * k) / 2 - A.x * k, y: R + (H - R - A.h * k) / 2 - A.y * k };
    c.setTransform(k * d, 0, 0, k * d, v.x * d, v.y * d); c.imageSmoothingQuality = "high";
    c.save(); c.beginPath(); c.rect(A.x, A.y, A.w, A.h); c.clip(); for (const q of pg.comandi) traccia(c, q, q.foto?.anteprima); c.restore();
    if (guide) {
      c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.rect(A.x, A.y, A.w, A.h); c.rect(0, 0, g.finita.w, g.finita.h); c.fill("evenodd");
      c.lineWidth = 1 / k; c.strokeStyle = "rgba(199,41,36,.9)"; c.strokeRect(0, 0, g.finita.w, g.finita.h);
      c.setLineDash([2, 1.2]); c.strokeStyle = "rgba(26,128,143,.9)"; c.strokeRect(g.sicura.x, g.sicura.y, g.sicura.w, g.sicura.h);
      if (g.zona) {
        const z = g.zona; c.fillStyle = "rgba(89,89,89,.16)"; c.fillRect(z.x, z.y, z.w, z.h); c.strokeStyle = "rgba(64,64,64,.7)"; c.setLineDash([1, 1]); c.strokeRect(z.x, z.y, z.w, z.h); c.setLineDash([]);
        if (p.stampa.foroAppendino) { c.beginPath(); c.arc(z.w / 2, z.h / 2, (p.stampa.diametroForo || 8) / 2, 0, 7); c.stroke(); }
      }
      c.setLineDash([]); const f = fotoAperta(), l = letta(f);
      if (l && f.puntoFocale?.length === 2) {
        const q = Inq.rettangolo(pg.areaFoto, l.pixel, f.ritaglio), x = q.x + f.puntoFocale[0] * q.w, y = q.y + f.puntoFocale[1] * q.h;
        for (const [col, w] of [["rgba(0,0,0,.6)", .9], ["rgba(255,255,255,.95)", .35]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, 3, 0, 7); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { c.moveTo(x + a * 3, y + b * 3); c.lineTo(x + a * 6, y + b * 6); } c.stroke(); }
      }
    }
    if (righelli) righello(c, d, W, H, R, v, g.finita);
    return v;
  }
  // Righelli in millimetri, con lo zero sull'angolo del formato finito.
  function righello(c, d, W, H, R, { k, x, y }, f) {
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = "#dbdbdb"; c.fillRect(0, 0, W, R); c.fillRect(0, 0, R, H); c.fillStyle = "#9e9e9e"; c.fillRect(R, R - .5, W, .5); c.fillRect(R - .5, R, .5, H);
    c.fillStyle = "#555"; c.font = "9px sans-serif"; const passo = k >= 3 ? 1 : k >= 1 ? 5 : 10, ogni = k < 1.2 ? 50 : k < 2.5 ? 20 : 10;
    for (const [lungo, o, oriz] of [[f.w, x, true], [f.h, y, false]]) for (let q = 0; q <= lungo; q += passo) {
      const a = o + q * k, l = q % 10 === 0 ? 8 : q % 5 === 0 ? 5 : 3; if (a < R) continue; if (oriz) c.fillRect(a, R - l, .5, l); else c.fillRect(R - l, a, l, .5);
      if (q % ogni === 0) { if (oriz) c.fillText(q, a + 2, 9); else { c.save(); c.translate(9, a + 2); c.rotate(-Math.PI / 2); c.textAlign = "right"; c.fillText(q, 0, 0); c.restore(); } }
    }
    c.fillStyle = "#dbdbdb"; c.fillRect(0, 0, R, R); c.fillStyle = "#555"; c.fillText("mm", 2, 13);
  }
  // Ridisegna la pagina aperta; le miniature indicate si aggiornano appena c'è una pausa.
  function ridisegna(...miniature) {
    pagina = disegnaPagina(p, n, archivio, !anteprima()); vista = dipingi(canvas, pagina, { margine: 48, guide: guide && !anteprima(), righelli: righelli && !anteprima() }); aggiornaPannello();
    for (const m of miniature) daRifare.add(m); clearTimeout(timer); timer = setTimeout(rifai, 120);
  }
  function rifai() { const m = daRifare.values().next().value; if (m === undefined) return; daRifare.delete(m); const pg = disegnaPagina(p, m, archivio, false); dipingi(voci[m].firstChild, pg); if (tavolo && m) riempiCella(m, pg); timer = setTimeout(rifai, 0); }
  const tutto = () => ridisegna(...TUTTE), anteprima = () => document.body.classList.contains("anteprima");
  // Dopo ogni modifica del progetto: ridisegna e prenota il salvataggio automatico.
  function cambiato(...miniature) { modificato = true; registra(); ridisegna(...miniature); prenota(); }

  // ---- Annulla e ripristina: le modifiche ravvicinate (trascinamenti, cursori) sono un solo passo ----
  let passati = [], futuri = [], copia = "", ultima = 0;
  function registra() { const a = JSON.stringify(p); if (a === copia) return; if (Date.now() - ultima > 800) { passati.push(copia); if (passati.length > 200) passati.shift(); } ultima = Date.now(); futuri = []; copia = a; }
  const inStoria = () => new Set([copia, ...passati, ...futuri].flatMap(x => x.match(/"hash":"[^"]+"/g) || []).map(x => x.slice(8, -1)));
  function azzeraStoria() { passati = []; futuri = []; ultima = 0; copia = JSON.stringify(p); }
  function torna(da, a) { if (inCorso || !da.length) return; a.push(copia); copia = da.pop(); p = JSON.parse(copia); ultima = 0; modificato = true; aggiornaCampi(); tutto(); prenota(); }
  const annulla = () => torna(passati, futuri), ripeti = () => torna(futuri, passati);

  // ---- Elenco delle pagine ----
  const voci = NOMI.map((nome, i) => {
    const b = document.createElement("button"); b.append(document.createElement("canvas"), nome); b.onclick = () => { n = i; ridisegna(); }; $("pagine").append(b);
    if (i) trascinabile(b, i); return b;
  });
  function trascinabile(b, i) {
    b.draggable = true; b.ondragstart = e => { e.dataTransfer.setData("text/x-mese", i); e.dataTransfer.effectAllowed = "move"; };
    b.ondragover = e => { e.preventDefault(); b.classList.add("sopra"); }; b.ondragleave = () => b.classList.remove("sopra");
    b.ondrop = e => { b.classList.remove("sopra"); const da = +e.dataTransfer.getData("text/x-mese"); if (!da) { n = i; return; } e.preventDefault(); e.stopPropagation(); riordina(da, i, e.altKey); };
  }
  function scambia(a, b) { if (a === b) return; Progetto.scambia(p, a, b); cambiato(0, a, b); }
  // Trascinando un mese su un altro: si sposta (gli altri scorrono) oppure si scambia, secondo la scelta nel tavolo; con Alt il contrario.
  function riordina(da, a, alt) { if (da === a) return; n = a; if ((trascinando === "scambia") !== !!alt) scambia(da, a); else { Progetto.sposta(p, da, a); cambiato(...TUTTE); } }

  // ---- Tavolo luminoso: i dodici mesi affiancati e la sequenza dei colori ----
  const celle = [], mesi = el("div", { id: "mesi" }), sequenza = el("div", { id: "sequenza" });
  Cal.mesi.forEach((nome, i) => {
    const b = el("button", { onclick: () => { n = i + 1; ridisegna(); }, ondblclick: () => mostraTavolo(false) }, el("canvas"), el("span", {}, nome, el("small"))); trascinabile(b, i + 1); celle[i + 1] = b; mesi.append(b);
    sequenza.append(el("div", {}, el("i"), nome.slice(0, 3)));
  });
  const modoTavolo = el("select", { ariaLabel: "Che cosa mostrare", onchange: e => { soloFoto = e.target.value === "foto"; tutto(); } }, new Option("Tavole intere", "tavole"), new Option("Solo foto", "foto"));
  const modoTrascina = el("select", { ariaLabel: "Trascinando un mese", onchange: e => { trascinando = e.target.value; } }, new Option("Trascinando: sposta", "sposta"), new Option("Trascinando: scambia", "scambia"));
  $("tavolo").append(el("h1", { textContent: "Tavolo luminoso" }), el("div", { className: "riga" }, el("p", { textContent: "Trascina un mese su un altro per cambiare l'ordine delle foto; stile e layout restano al mese. Doppio clic per aprire la tavola." }), modoTavolo, modoTrascina), mesi, el("h2", { textContent: "Sequenza cromatica" }), sequenza, el("p", { textContent: "Colore medio della parte di foto visibile in ogni tavola." }));
  function mostraTavolo(si) { tavolo = si; $("tavolo").hidden = !si; if (si) mesi.style.setProperty("--colonne", geometria(p).finita.w > geometria(p).finita.h ? 3 : 4); tutto(); }
  function riempiCella(m, pg) {
    const b = celle[m], cv = b.firstChild, f = Progetto.foto(p, m), A = soloFoto ? interseca(pg.areaFoto, pg.geometria.finita) : pg.geometria.finita; cv.style.aspectRatio = `${A.w} / ${A.h}`; dipingi(cv, pg, { area: A });
    b.querySelector("small").textContent = !f.hash ? "senza foto" : letta(f) ? f.nomeFile || "" : "manca"; const i = sequenza.children[m - 1].firstChild, c = coloreMedio(m, pg.areaFoto); i.className = c ? "" : "vuoto"; i.style.background = c || "";
  }
  // Colore medio della parte visibile della foto, calcolato in luce lineare.
  function coloreMedio(m, a) {
    const f = Progetto.foto(p, m), l = letta(f); if (!l) return null;
    const q = Inq.rettangolo(a, l.pixel, f.ritaglio), v = interseca(a, q), k = l.anteprima.width / q.w, c = new OffscreenCanvas(24, 24).getContext("2d", { willReadFrequently: true });
    c.imageSmoothingQuality = "high"; c.drawImage(l.anteprima, (v.x - q.x) * k, (v.y - q.y) * k, v.w * k, v.h * k, 0, 0, 24, 24); const d = c.getImageData(0, 0, 24, 24).data, t = [0, 0, 0]; let peso = 0;
    for (let i = 0; i < d.length; i += 4) { const w = d[i + 3] / 255; peso += w; for (let j = 0; j < 3; j++) { const x = d[i + j] / 255; t[j] += w * (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); } }
    return peso ? "rgb(" + t.map(x => { x /= peso; return Math.round(255 * (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)); }).join(",") + ")" : null;
  }

  // ---- Pannello: ogni comando dichiara da dove legge, dove scrive e quando serve ----
  const controlli = [], sez = { calendario: $("sezCalendario"), tavola: $("sezTavola"), copertina: $("sezCopertina"), tema: $("sezTema"), colori: $("sezColori"), tipografia: $("sezTipografia"), composizione: $("sezComposizione"), formato: $("sezFormato") };
  let contatore = 0, ultimoCampo = null;
  // tipo: scelta, casella, testo, numero, cursore, colore. opz: valori, min, max, passo, unita, quando, pagine, id, classe.
  function campo(dove, nome, tipo, leggi, scrivi, opz = {}) {
    const id = opz.id || "c" + ++contatore, max = opz.max ?? 100, min = opz.min ?? 0, pagine = () => opz.pagine?.() ?? TUTTE, riga = el("div", { className: "riga " + (opz.classe || "") });
    const e = tipo === "scelta" ? el("select", { id }) : el("input", { id, type: { casella: "checkbox", testo: "text", numero: "number", cursore: "range", colore: "color" }[tipo] }), valore = tipo === "cursore" || tipo === "colore" ? el(tipo === "colore" ? "code" : "span", { className: "valore" }) : null;
    if (tipo === "numero" || tipo === "cursore") Object.assign(e, { min, max, step: opz.passo ?? 1 });
    const etichetta = el("label", { htmlFor: id, textContent: nome }); if (tipo === "casella") { etichetta.className = "lungo"; riga.append(e, etichetta); } else { if (opz.senzaEtichetta) e.ariaLabel = nome; else riga.append(etichetta); riga.append(e); if (valore) riga.append(valore); }
    const fatto = v => { scrivi(v); cambiato(...pagine()); };
    if (tipo === "scelta") e.onchange = ev => fatto(ev.target.value); else if (tipo === "casella") e.onchange = ev => fatto(ev.target.checked);
    else if (tipo === "numero") e.onchange = ev => { const v = +ev.target.value; if (ev.target.value === "" || !(v >= min && v <= max)) return aggiorna(true); fatto(v); aggiorna(true); };
    else e.oninput = ev => fatto(tipo === "cursore" ? +ev.target.value : ev.target.value);
    let firma = "";
    function aggiorna(forza) {
      riga.hidden = !!opz.quando && !opz.quando(); if (riga.hidden) return; const v = leggi();
      if (tipo === "scelta") { const l = typeof opz.valori === "function" ? opz.valori() : opz.valori, f = JSON.stringify(l); if (f !== firma) { firma = f; e.replaceChildren(...l.map(([k, t]) => new Option(t, k))); } e.value = v ?? ""; }
      else if (tipo === "casella") e.checked = !!v;
      else if (tipo === "colore") { e.value = String(v).slice(0, 7).toLowerCase(); valore.textContent = String(v).toUpperCase(); }
      else { if (forza || document.activeElement !== e) e.value = v ?? ""; if (valore) valore.textContent = virgola(+v, 2) + (opz.unita || ""); }
    }
    controlli.push(aggiorna); dove.append(riga); return e;
  }
  const bottoni = (dove, ...l) => { const r = el("div", { className: "riga" }); for (const [t, f, quando] of l) { const b = el("button", { textContent: t, onclick: f }); if (quando) controlli.push(() => { b.hidden = !quando(); }); r.append(b); } dove.append(r); return r; };
  const titoletto = (dove, t, quando) => { const h = el("h3", { textContent: t }); if (quando) controlli.push(() => { h.hidden = !quando(); }); dove.append(h); };
  const scritta = (dove, f) => { const x = el("p"); controlli.push(() => { x.textContent = f(); x.hidden = !x.textContent; }); dove.append(x); };
  const questa = () => [n], conCopertina = () => [0, n], comp = () => stile().composizione, cal = () => p.calendario ??= {}, lega = (o, k) => [() => o()[k], v => { o()[k] = v; }];
  const LAYOUT = [["A", "A · Foto dominante, calendario in basso"], ["B", "B · Foto a tutta pagina, area tipografica"], ["C", "C · Editoriale asimmetrico"]], LATI = [["sinistra", "A sinistra"], ["centro", "Al centro"], ["destra", "A destra"]];
  const mettiSe = (o, k, v) => { if (v) o[k] = v; else delete o[k]; };

  // Tavola
  campo(sez.tavola, "Stile", "scelta", () => pag().temaID || "", v => mettiSe(pag(), "temaID", v), { id: "stilePagina", valori: () => [["", "Come il calendario"], ...p.temi.map(t => [t.id, t.nome])], pagine: questa });
  campo(sez.tavola, "Layout", "scelta", () => pag().layout || "", v => mettiSe(pag(), "layout", v), { id: "layoutPagina", valori: [["", "Dallo stile"], ...LAYOUT], pagine: questa, quando: () => n > 0 });
  campo(sez.tavola, "Didascalia", "testo", () => pag().didascalia || "", v => { pag().didascalia = v; }, { id: "didascalia", pagine: questa, quando: () => n > 0 });
  campo(sez.tavola, "Includi la copertina", "casella", () => pag().inclusa !== false, v => { pag().inclusa = v; }, { id: "includi", pagine: () => [], quando: () => n === 0 });
  campo(sez.tavola, "Fondo", "colore", ...lega(() => stile().colori, "carta"));
  scritta(sez.tavola, () => pag().sfondo?.hash ? "Sfondo: " + (pag().sfondo.nomeFile || "immagine") : "");
  bottoni(sez.tavola, ["Immagine di sfondo…", () => scegliFile("sfondo")], ["Usa in tutte", () => { const f = JSON.stringify(pag().sfondo); for (const x of p.pagine) x.sfondo = JSON.parse(f); cambiato(...TUTTE); }, () => pag().sfondo?.hash], ["Togli lo sfondo", () => { delete pag().sfondo; cambiato(n); }, () => pag().sfondo?.hash]);
  // Collage della copertina
  const coll = () => Progetto.collage(p), copertina = () => [0];
  campo(sez.copertina, "Disposizione", "scelta", ...lega(coll, "disposizione"), { id: "collage", valori: [["griglia", "Griglia"], ["mosaico", "Mosaico"]], pagine: copertina });
  campo(sez.copertina, "In evidenza", "scelta", () => coll().mesePrincipale, v => { coll().mesePrincipale = +v; }, { id: "principale", valori: Cal.mesi.map((m, i) => [i + 1, m]), pagine: copertina, quando: () => coll().disposizione === "mosaico" });
  campo(sez.copertina, "Spazio", "cursore", ...lega(coll, "spazio"), { max: 10, passo: .5, unita: " mm", pagine: copertina });
  campo(sez.copertina, "Nome del mese sulle foto", "casella", ...lega(coll, "etichette"), { id: "etichette", pagine: copertina });
  // Stile
  campo(sez.tema, "Calendario", "scelta", () => p.temaGlobale, v => { p.temaGlobale = v; }, { id: "stile", valori: () => p.temi.map(t => [t.id, t.nome]) });
  scritta(sez.tema, () => stile().descrizione || ""); scritta(sez.tema, () => pag().temaID ? `Colori, caratteri e composizione qui sotto sono quelli di ${stile().nome}, lo stile di questa pagina.` : "");
  bottoni(sez.tema, ["Ripristina valori originali", () => { if (Progetto.ripristina(p, stile().id, stiliDisponibili())) cambiato(...TUTTE); }], ["Salva come preset…", salvaPreset]);
  function salvaPreset() {
    const t = stile(), nome = prompt("Nome del nuovo stile:", t.nome + " (personale)")?.trim(); if (!nome) return;
    const x = JSON.parse(JSON.stringify(t)); x.origine = t.origine ?? t.id; x.nome = nome; x.id = "utente-" + [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, "0")).join("");
    p.temi.push(x); if (pag().temaID) pag().temaID = x.id; else p.temaGlobale = x.id; cambiato(...TUTTE);
    dillo(ricordi.scrivi("stili", [...ricordi.leggi("stili", []), x]) ? `Stile «${nome}» salvato: lo trovi anche nei prossimi calendari.` : `Stile «${nome}» salvato solo in questo progetto.`);
  }
  // Colori
  for (const [k, nome] of [["carta", "Carta"], ["inchiostro", "Testo"], ["secondario", "Secondario"], ["festivo", "Festivi"], ["accento", "Accento"], ["filetti", "Filetti"], ["pannello", "Riquadro (B)"], ["segnaposto", "Segnaposto"]]) campo(sez.colori, nome, "colore", ...lega(() => stile().colori, k), { id: "colore-" + k });
  // Caratteri
  const FAMIGLIE = [...new Set(Libreria.caratteri.map(c => c.famiglia))].sort(), PESI = [["100", "Sottile"], ["200", "Extra leggero"], ["300", "Leggero"], ["400", "Normale"], ["500", "Medio"], ["600", "Semigrassetto"], ["700", "Grassetto"], ["800", "Extra grassetto"], ["900", "Nero"]];
  for (const [k, nome] of [["mese", "Mese"], ["anno", "Anno"], ["giorniSettimana", "Giorni"], ["numeri", "Numeri"], ["numeriFestivi", "Festivi"], ["settimane", "Settimane"], ["secondario", "Secondario"]]) {
    const st = () => stile().tipografia[k];
    campo(sez.tipografia, nome, "scelta", ...lega(st, "famiglia"), { id: "carattere-" + k, valori: () => { const f = st().famiglia; return [...(FAMIGLIE.includes(f) ? [] : [[f, f + " (non disponibile qui)"]]), ...FAMIGLIE.map(x => [x, x])]; } });
    const c = campo(sez.tipografia, nome + ": corpo", "numero", ...lega(st, "corpo"), { id: "corpo-" + k, min: 4, max: 200, passo: .5, classe: "carattere", senzaEtichetta: true }); c.after("pt");
    const w = campo(c.parentElement, nome + ": peso", "scelta", () => st().peso ?? 400, v => { st().peso = +v; }, { id: "peso-" + k, valori: () => { const q = String(st().peso ?? 400); return PESI.some(x => x[0] === q) ? PESI : [...PESI, [q, q]]; }, senzaEtichetta: true }); w.parentElement.replaceWith(w);
  }
  // Composizione
  campo(sez.composizione, "Layout", "scelta", ...lega(comp, "layout"), { id: "layoutStile", valori: LAYOUT });
  campo(sez.composizione, "Margine", "cursore", ...lega(comp, "margine"), { min: 10, max: 50, passo: .5, unita: " mm" });
  campo(sez.composizione, "Altezza foto", "cursore", ...lega(comp, "proporzioneFoto"), { min: .35, max: .8, passo: .01 });
  campo(sez.composizione, "Foto al vivo", "casella", ...lega(comp, "fotoAlVivo"));
  campo(sez.composizione, "Titolo", "scelta", ...lega(comp, "disposizioneTitolo"), { valori: [["affiancato", "Mese e anno affiancati"], ["sovrapposto", "Anno sopra il mese"], ["annoGrande", "Anno in evidenza"]] });
  campo(sez.composizione, "Allinea", "scelta", ...lega(comp, "allineamento"), { valori: LATI }); campo(sez.composizione, "Numeri", "scelta", ...lega(comp, "allineamentoNumeri"), { valori: LATI });
  campo(sez.composizione, "Giorni", "scelta", ...lega(comp, "etichetteGiorni"), { valori: [["iniziali", "Iniziali (L M M)"], ["abbreviate", "Abbreviati (lun mar)"]] });
  campo(sez.composizione, "Ornamento", "scelta", ...lega(comp, "ornamento"), { valori: [["nessuno", "Nessuno"], ["filetto", "Filetto"], ["doppioFiletto", "Doppio filetto"]] });
  campo(sez.composizione, "Filetti nella griglia", "casella", ...lega(comp, "filettiGriglia")); campo(sez.composizione, "Griglia sempre a sei righe", "casella", ...lega(comp, "righeFisse")); campo(sez.composizione, "Elenco delle festività", "casella", ...lega(comp, "elencoFestivita"));
  // Calendario
  campo(sez.calendario, "Titolo", "testo", () => p.titolo, v => { p.titolo = v; }, { id: "titolo", pagine: copertina });
  campo(sez.calendario, "Anno", "numero", () => p.anno, v => { const a = Math.round(v); if (p.titolo === `Calendario ${p.anno}`) p.titolo = `Calendario ${a}`; p.anno = a; }, { id: "anno", min: 1990, max: 2100 });
  campo(sez.calendario, "Numero della settimana", "casella", () => p.mostraSettimane, v => { p.mostraSettimane = v; }, { id: "settimane" });
  campo(sez.calendario, "Altri mesi", "scelta", () => p.giorniAdiacenti || "attenua", v => { p.giorniAdiacenti = v; }, { valori: [["nascondi", "Nascondi i giorni"], ["attenua", "Attenua i giorni"], ["mostra", "Mostra i giorni"]] });
  campo(sez.calendario, "Fasi lunari", "casella", ...lega(cal, "fasiLunari"), { id: "lune" }); campo(sez.calendario, "Equinozi e solstizi", "casella", ...lega(cal, "equinoziSolstizi"), { id: "stagioni" });
  const patrono = () => cal().patrono ??= { attivo: false, mese: 6, giorno: 29, nome: "Santi Pietro e Paolo" }, conPatrono = () => patrono().attivo, giorniMese = m => new Date(Date.UTC(p.anno, m, 0)).getUTCDate();
  campo(sez.calendario, "Festa patronale", "casella", ...lega(patrono, "attivo"), { id: "patrono" });
  campo(sez.calendario, "Santo", "testo", ...lega(patrono, "nome"), { quando: conPatrono });
  campo(sez.calendario, "Giorno", "numero", () => patrono().giorno, v => { patrono().giorno = Math.min(Math.round(v), giorniMese(patrono().mese)); }, { min: 1, max: 31, quando: conPatrono });
  campo(sez.calendario, "Mese", "scelta", () => patrono().mese, v => { const o = patrono(); o.mese = +v; o.giorno = Math.min(o.giorno, giorniMese(o.mese)); }, { valori: Cal.mesi.map((m, i) => [i + 1, m]), quando: conPatrono });
  titoletto(sez.calendario, "Festività estere, per curiosità");
  for (const [k, nome] of Object.entries(Procedura.paesi)) campo(sez.calendario, nome, "casella", () => (cal().paesiEsteri || []).includes(k), v => { const l = new Set(cal().paesiEsteri || []); if (v) l.add(k); else l.delete(k); cal().paesiEsteri = [...l]; }, { id: "paese-" + k });
  // Formato e stampa
  const st = () => p.stampa, rilegato = () => st().rilegatura !== "nessuna", soglie = () => p.soglie ??= { ottimo: 300, buono: 200, accettabile: 150 };
  campo(sez.formato, "Formato", "scelta", () => p.formato, v => { p.formato = v; }, { id: "formato", valori: Object.entries(Formati).map(([k, [nome]]) => [k, nome]) });
  campo(sez.formato, "Abbondanza", "cursore", ...lega(st, "abbondanza"), { id: "abbondanza", max: 10, passo: .5, unita: " mm" }); campo(sez.formato, "Area sicura", "cursore", ...lega(st, "areaSicura"), { min: 3, max: 25, passo: .5, unita: " mm" });
  campo(sez.formato, "Rilegatura", "scelta", ...lega(st, "rilegatura"), { id: "rilegatura", valori: Object.entries(Procedura.rilegature) });
  campo(sez.formato, "Profondità", "cursore", ...lega(st, "profonditaRilegatura"), { min: 10, max: 30, passo: .5, unita: " mm", quando: rilegato });
  campo(sez.formato, "Foro per l'appendino", "casella", ...lega(st, "foroAppendino"), { quando: rilegato });
  titoletto(sez.formato, "Soglie della risoluzione");
  for (const [k, nome, min, max] of [["ottimo", "Ottimo", 200, 400], ["buono", "Buono", 120, 300], ["accettabile", "Accettabile", 72, 250]]) campo(sez.formato, nome, "cursore", ...lega(soglie, k), { min, max, passo: k === "accettabile" ? 1 : 10, unita: " PPI" });
  scritta(sez.formato, () => "Colore RGB (sRGB). CMYK e PDF/X non sono gestiti.");

  const scritteDL = (dove, righe) => dove.replaceChildren(...righe.flatMap(r => typeof r === "string" ? [el("h3", { textContent: r })] : [el("dt", { textContent: r[0] }), el("dd", { textContent: r[1] })]));
  const giudizio = ppi => ["troppo basso", "accettabile da lontano", "buono per calendario da muro", "ottimo"][Prestampa.livello(ppi, soglie())], per = ([a, b]) => `${a} × ${b}`;
  function aggiornaPannello(forza) {
    for (const f of controlli) f(forza); const [, W, H] = Formati[p.formato]; voci.forEach((b, i) => { b.firstChild.style.height = Math.round(90 * H / W) + "px"; b.setAttribute("aria-current", i === n); if (i) celle[i].setAttribute("aria-current", i === n); });
    const con = Cal.mesi.filter((_, i) => presente(i + 1)).length;
    $("file-progetto").textContent = (nomeProgetto || "Senza nome") + (modificato || !nomeProgetto ? ": modifiche non salvate in un file." : ": salvato."); $("file-progetto").className = "nome";
    $("stato").textContent = `Anno ${p.anno}, ${Formati[p.formato][0]}. Foto: ${con} su 12.`; $("cercaFoto").hidden = !mancanti().length; $("annulla").disabled = !passati.length; $("ripristina").disabled = !futuri.length;
    for (const [id, v] of [["vediTavolo", tavolo], ["vediGuide", guide], ["vediRighelli", righelli]]) $(id).setAttribute("aria-pressed", v); canvas.className = mira ? "mira" : ""; $("focale").textContent = mira ? "Clicca sulla foto…" : "Scegli il punto focale";
    if (tavolo) mesi.style.setProperty("--colonne", Formati[p.formato][1] > Formati[p.formato][2] ? 3 : 4);
    $("sezCopertina").hidden = n !== 0; $("sezFoto").hidden = n === 0; if (!n) return;
    const q0 = fotoAperta(), f = letta(q0), d = $("datiFoto"), G = guidaFoto(areaFoto(p, n)), A = areaFoto(p, n), m = q0.metadati; $("titoloFoto").textContent = "Foto di " + NOMI[n].toLowerCase();
    for (const i of ["zoom", "intera", "riempi", "centra", "focale"]) $(i).disabled = !f; $("togli").disabled = !q0.hash; $("togliFocale").hidden = !q0.puntoFocale; $("sostituisci").textContent = q0.hash ? "Sostituisci…" : "Scegli la foto…"; $("notaZoom").hidden = true;
    scritteDL($("generazione"), m ? ["Dati di generazione", ...[["prompt", "Prompt"], ["promptNegativo", "Negativo"], ["modello", "Modello"], ["seed", "Seed"], ["campionatore", "Campionatore"], ["passi", "Passi"], ["guida", "Guida"], ["dimensione", "Dimensione"]].filter(([k]) => m[k]).map(([k, t]) => [t, m[k]])] : []);
    scritteDL($("guidaFoto"), ["Guida per generare la foto", ["Area", `${virgola(A.w, 0)} × ${virgola(A.h, 0)} mm`], ["Proporzioni", G.rapporto], ["A 300 PPI", per(G.px300) + " px"], ["A 200 PPI", per(G.px200) + " px"], ["Da generare", per(G.consigliata) + " px"], ["In stampa", `${Math.round(G.ppi)} PPI; ingrandita ×2 nel programma di generazione ${Math.round(G.ppi * 2)} PPI, ${giudizio(G.ppi * 2)}`]]);
    d.textContent = f ? "" : !q0.hash ? "Nessuna foto." : `${q0.nomeFile || "Foto"}: ${archivio.has(q0.hash) ? "formato non leggibile qui. Resta nel progetto e sul Mac si vede." : "immagine mancante."}`; $("percento").textContent = ""; if (!f) return;
    const z0 = Math.log(Inq.minimo(A, f.pixel)), z = Inq.limita(q0.ritaglio.zoom, A, f.pixel), ppi = Inq.ppi(A, f.pixel, z), basso = !Prestampa.livello(ppi, soglie());
    $("zoom").value = (Math.log(z) - z0) / (Math.log(Inq.massimo) - z0); $("percento").textContent = Math.round(z * 100) + "%"; $("notaZoom").hidden = z >= .9995;
    d.append(el("span", { className: "nome", textContent: q0.nomeFile || "" }), el("br"), `${f.pixel[0]} × ${f.pixel[1]} pixel, ${f.bit} bit, ${f.nomeProfilo ? "profilo " + f.nomeProfilo : "nessun profilo, trattata come sRGB"}`, el("br"), el("span", { className: basso ? "avviso" : "", textContent: `${Math.round(ppi)} PPI: ${giudizio(ppi)}` }));
  }
  const dillo = (t, male = false) => { $("messaggio").textContent = t; $("messaggio").className = male ? "avviso" : ""; };

  // ---- Foto ----
  async function leggiFoto(blob) {
    const f = await Immagini.leggi(new Uint8Array(await blob.arrayBuffer()), espandi, comprimi), k = Math.min(1, 2000 / Math.max(...f.pixel)); f.visibile = f.visibile ? new Blob([f.visibile], { type: "image/png" }) : blob;
    f.anteprima = await createImageBitmap(f.visibile, k < 1 ? { resizeWidth: Math.round(f.pixel[0] * k), resizeHeight: Math.round(f.pixel[1] * k), resizeQuality: "high" } : {}); return f;
  }
  // Importa un file: ne tiene una copia identica e i dati che servono anche alla versione Mac.
  async function importa(x) {
    const b = new Blob([await x.arrayBuffer()]), hash = await Pacchetto.sha256(await b.arrayBuffer()); if (!archivio.get(hash)) archivio.set(hash, await leggiFoto(b)); file.set(hash, b);
    const f = archivio.get(hash), r = { hash, nomeFile: x.name, estensione: (x.name.match(/\.(\w+)$/)?.[1] || { png: "png", tiff: "tif" }[f.tipo] || "jpg").toLowerCase(), pixelLarghezza: f.pixel[0], pixelAltezza: f.pixel[1], bitPerCanale: f.bit, ...VUOTA() };
    if (f.nomeProfilo) r.profiloColore = f.nomeProfilo; if (f.generazione) r.metadati = f.generazione; return r;
  }
  // Libera le foto che nessuna pagina usa più, nemmeno annullando le ultime modifiche.
  function pulisci() { const usate = inStoria(); for (const f of Progetto.immagini(p)) usate.add(f.hash); for (const h of file.keys()) if (!usate.has(h)) file.delete(h); for (const [h, f] of archivio) if (!usate.has(h)) { f?.anteprima.close(); archivio.delete(h); } }
  // Una foto scelta per il mese aperto lo sostituisce; altrimenti si riempiono i mesi vuoti, dal mese aperto in poi.
  async function aggiungi(lista, qui) {
    if (inCorso || !lista.length) return; inCorso = true; const problemi = []; let fuori = 0;
    const scelte = [...lista].sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true })), da = n || 1;
    const vuoti = [...Array(12).keys()].map(i => (da - 1 + i) % 12 + 1).filter(m => !presente(m)), posti = qui && n ? [n] : vuoti;
    for (const x of scelte) {
      if (!posti.length) { fuori++; continue; }
      dillo(`Leggo ${x.name}…`);
      try { const f = await importa(x), m = posti.shift(); Progetto.pagina(p, m).foto[0] = f; cambiato(0, m); }
      catch (e) { problemi.push(`${x.name}: ${e.message || "non riesco a leggerla."}`); }
    }
    if (fuori) problemi.push(fuori === 1 ? "Una foto è rimasta fuori: non ci sono altri mesi vuoti." : `${fuori} foto sono rimaste fuori: non ci sono altri mesi vuoti.`);
    dillo(problemi.join(" "), true); inCorso = false; pulisci(); aggiornaPannello();
  }
  const sfondo = x => solo(async () => { dillo(`Leggo ${x.name}…`); const i = n; Progetto.pagina(p, i).sfondo = await importa(x); cambiato(i); dillo(""); });
  function zoom(z) { const m = fotoAperta(), f = letta(m); if (!f) return; m.ritaglio = Inq.normalizza(pagina.areaFoto, f.pixel, { ...m.ritaglio, zoom: z }); cambiato(0, n); }
  // A passi del 10%, fermandosi sempre al 100% quando lo si attraversa.
  function passoZoom(verso) { const m = fotoAperta(), f = letta(m); if (!f) return; const z = Inq.limita(m.ritaglio.zoom, pagina.areaFoto, f.pixel), q = z * (verso > 0 ? 1.1 : 1 / 1.1); zoom((z < .999 && q > 1) || (z > 1.001 && q < 1) ? 1 : q); }
  function centra(z) { const m = fotoAperta(); if (!letta(m)) return; m.ritaglio = { centroX: .5, centroY: .5, zoom: z ?? m.ritaglio.zoom }; zoom(m.ritaglio.zoom); }
  function metti(e) { // punto focale
    const m = fotoAperta(), f = letta(m), r = canvas.getBoundingClientRect(); mira = false; if (!f) return; const q = Inq.rettangolo(pagina.areaFoto, f.pixel, m.ritaglio), x = ((e.clientX - r.x - vista.x) / vista.k - q.x) / q.w, y = ((e.clientY - r.y - vista.y) / vista.k - q.y) / q.h;
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) { m.puntoFocale = [x, y]; if (!guide) guide = true; cambiato(0, n); } else ridisegna();
  }
  // Foto mancanti: si ritrovano in una cartella dal contenuto, anche se hanno cambiato nome.
  const mancanti = () => [...new Set(Progetto.immagini(p).map(f => f.hash).filter(h => !file.has(h)))];
  const ritrova = lista => solo(async () => {
    const cerco = new Set(mancanti()), quante = cerco.size, foto = Procedura.immagini(lista);
    for (const [i, x] of foto.entries()) { if (!cerco.size) break; if (i % 5 === 0) dillo(`Cerco fra le immagini: ${i + 1} di ${foto.length}…`); const b = new Blob([await x.arrayBuffer()]), h = await Pacchetto.sha256(await b.arrayBuffer()); if (!cerco.delete(h)) continue; file.set(h, b); try { archivio.set(h, await leggiFoto(b)); } catch { archivio.set(h, null); } }
    tutto(); modificato = true; prenota(); dillo(cerco.size ? `Ritrovate ${quante - cerco.size} foto su ${quante}.` : quante === 1 ? "Foto ritrovata." : "Foto ritrovate tutte.", cerco.size > 0);
  });
  function scegliFile(per) { destino = per; $("file").multiple = per === "vuoti" || per === "procedura"; $("file").click(); }
  function scegliCartella(per) { destino = per; $("cartella").click(); }

  // ---- Progetto ----
  let automatico = false, attesa = 0, scrittura = null;
  const aggiornaCampi = () => { for (const f of controlli) f(true); };
  // Mette in uso un progetto e ne legge le foto. Restituisce gli avvisi da mostrare.
  async function usa(d, nome, su) {
    for (const f of archivio.values()) f?.anteprima.close(); archivio.clear();
    ({ p, file, backup } = d); nomeProgetto = nome; maniglia = su || null; n = 1; modificato = !!d.modificato;
    p.temi.push(...JSON.parse(JSON.stringify(stiliDisponibili().filter(t => !p.temi.some(x => x.id === t.id))))); azzeraStoria(); pulisci(); aggiornaCampi(); azzeraStoria(); tutto();
    const foto = Progetto.immagini(p), nomi = l => [...new Set(l)].join(", "), illeggibili = [], mancano = [];
    for (const f of foto) {
      if (archivio.has(f.hash)) { if (archivio.get(f.hash) === null) illeggibili.push(f.nomeFile); continue; }
      if (!file.has(f.hash)) { mancano.push(f.nomeFile || "una foto"); continue; }
      dillo(`Leggo ${f.nomeFile || "le foto"}…`); try { archivio.set(f.hash, await leggiFoto(file.get(f.hash))); } catch { archivio.set(f.hash, null); illeggibili.push(f.nomeFile); }
      tutto();
    }
    const font = new Set(p.pagine.flatMap(x => Object.values(Progetto.tema(p, x).tipografia).map(s => s.famiglia)).filter(x => !Libreria.caratteri.some(c => c.famiglia === x))), a = [];
    if (d.daBackup) a.push("Il progetto era danneggiato: ho aperto l'ultima copia di sicurezza.");
    if (mancano.length) a.push(`Immagini mancanti: ${nomi(mancano)}.`); if (illeggibili.length) a.push(`Foto in un formato non leggibile qui. Restano nel progetto, ma non si vedono: ${nomi(illeggibili)}.`);
    if (font.size) a.push(`Font non disponibili qui, sostituiti con EB Garamond: ${nomi(font)}.`); return a;
  }
  const lascia = () => !modificato || (!file.size && !nomeProgetto) || confirm("Il calendario aperto ha modifiche non salvate in un file. Vuoi continuare e perderle?");
  const solo = async f => { if (inCorso) return; inCorso = true; try { await f(); } catch (e) { if (e.name !== "AbortError") dillo(e.message, true); else dillo(""); } inCorso = false; ridisegna(); };
  const comincia = q => solo(async () => { await usa({ p: q, file: new Map(), backup: [] }, ""); dillo(""); prenota(); });
  function nuovo() { if (lascia()) return comincia(Progetto.nuovo(stiliDisponibili())); }
  const senzaCoda = s => s.replace(/\.zip$/i, "").replace(/\.calendario$/i, ""), pulito = s => s.replace(/[\\/:*?"<>|]/g, "-");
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
    const proposto = pulito(nomeProgetto || p.titolo || `Calendario ${p.anno}`); let h = conNome ? null : maniglia, nome = proposto;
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
    try { await giro(cartella); if (!voci.some(v => /manifest[^/]*\.json$/.test(v.nome))) return aggiungi(Procedura.immagini(await Promise.all(voci.filter(v => v.nome.split("/").length === 2).map(v => v.leggi())))); } catch { return dillo("Non riesco a leggere la cartella.", true); } apriProgetto({ nome: cartella.name, voci });
  }
  // Salvataggio automatico nel browser, poco dopo l'ultima modifica.
  function prenota() { if (!automatico) return; clearTimeout(attesa); attesa = setTimeout(memorizza, 1200); }
  async function memorizza() {
    clearTimeout(attesa); attesa = 0; if (!automatico) return; const usate = new Set(Progetto.immagini(p).map(f => f.hash)), sue = new Map([...file].filter(([h]) => usate.has(h)));
    const s = scrittura = (scrittura || Promise.resolve()).then(() => Memoria.scrivi({ manifest: JSON.stringify(p), nome: nomeProgetto, backup, modificato }, sue)).then(() => Memoria.collega(maniglia)).catch(() => { automatico = false; nota("Non riesco a conservare il lavoro in questo browser: salvalo in un file prima di chiudere."); });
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

  // ---- Esportazione ----
  const incluse = () => TUTTE.filter(i => Progetto.pagina(p, i).inclusa !== false), respiro = () => new Promise(r => setTimeout(r, 0));
  const pdf = (elenco, segni, altro = {}) => PDF.crea(elenco.map(i => () => disegnaPagina(p, i, archivio, false)), { titolo: p.titolo, segni, comprimi, ...altro });
  // Una pagina come immagine: si ridisegna dalle foto a piena risoluzione, lette una alla volta.
  async function immagine(i, { tipo = "png", ppi = 300, abbondanza = true } = {}) {
    const pg = disegnaPagina(p, i, archivio, false), g = pg.geometria, A = abbondanza ? g.conAbbondanza : g.finita, [W, H] = Uscita.pixel(A, ppi), cv = new OffscreenCanvas(W, H), c = cv.getContext("2d", { alpha: false }); if (!c) throw new Error("Memoria insufficiente per un'immagine così grande: prova a 200 PPI.");
    c.setTransform(W / A.w, 0, 0, H / A.h, -A.x * W / A.w, -A.y * H / A.h); c.imageSmoothingQuality = "high";
    for (const q of pg.comandi) if (q.t === "foto") { const b = await createImageBitmap(q.foto.visibile); traccia(c, q, b); b.close(); } else traccia(c, q);
    const b = new Uint8Array(await (await cv.convertToBlob({ type: "image/" + tipo, quality: .92 })).arrayBuffer()); return new Blob([Uscita[tipo](b, ppi)], { type: "image/" + tipo });
  }
  const scelto = nome => $("uscita").querySelector(`[name=${nome}]:checked`).value, elencoUscita = () => scelto("quali") === "una" ? [n] : incluse(); let gravi = 0;
  function apriUscita(una) { if (inCorso) return; $("uscita").querySelector(`[name=quali][value=${una ? "una" : "tutte"}]`).checked = true; controllaUscita(); if (!$("uscita").open) $("uscita").showModal(); }
  function aggiornaUscita() {
    const tipo = scelto("tipo"), una = scelto("quali") === "una", ab = $("conAbbondanza").checked, g = geometria(p), l = incluse(); $("rigaSegni").hidden = tipo !== "pdf"; $("rigaPPI").hidden = tipo === "pdf"; $("segni").disabled = !ab;
    $("uscitaTutte").textContent = `Tutto il calendario (${l.length} pagine)`; $("uscitaUna").textContent = `Solo ${NOMI[n].toLowerCase()}`; $("uscitaAbbondanza").textContent = `Abbondanza di ${virgola(p.stampa.abbondanza)} mm per lato`;
    const r = ab ? g.conAbbondanza : g.finita, px = Uscita.pixel(r, +$("ppi").value);
    $("uscitaNota").textContent = tipo === "pdf" ? `Pagina di ${virgola(r.w)} × ${virgola(r.h)} mm${ab && $("segni").checked ? ", più il margine per i segni di taglio" : ""}. Testi vettoriali, foto alla risoluzione originale.` : `${px[0]} × ${px[1]} pixel per pagina${una ? "" : ", un file per pagina"}. I segni di taglio sono solo nel PDF.`;
    $("uscitaVai").textContent = gravi ? "Esporta comunque…" : "Esporta";
  }
  function controllaUscita() {
    const l = Prestampa.controlla(p, elencoUscita(), archivio), q = g => l.filter(x => x.gravita === g).length, [e, a, o] = ["errore", "avviso", "nota"].map(q), quanti = (k, uno, tanti) => k ? `${k} ${k === 1 ? uno : tanti}` : ""; gravi = e;
    $("riepilogo").textContent = l.length ? [quanti(e, "problema grave", "problemi gravi"), quanti(a, "avviso", "avvisi"), quanti(o, "nota", "note")].filter(Boolean).join(", ") + "." : "Nessun problema trovato.";
    $("problemi").replaceChildren(...l.map(x => el("button", { className: x.gravita, onclick: () => { n = x.pagina; $("uscita").close(); mostraTavolo(false); } }, el("i", { title: x.gravita }), el("span", { textContent: x.nome }), el("span", { textContent: x.messaggio })))); aggiornaUscita();
  }
  async function esporta() {
    if (inCorso) return; const tipo = scelto("tipo"), una = scelto("quali") === "una", elenco = elencoUscita(), abbondanza = $("conAbbondanza").checked, segni = abbondanza && $("segni").checked, ppi = +$("ppi").value, titolo = pulito(p.titolo || `Calendario ${p.anno}`), est = { pdf: "pdf", png: "png", jpeg: "jpg" }[tipo];
    if (!elenco.length) return; let dir = null; const nomeUna = pulito(`${NOMI[n]} ${p.anno}`);
    if (tipo !== "pdf" && !una && window.showDirectoryPicker) try { dir = await (await showDirectoryPicker({ mode: "readwrite" })).getDirectoryHandle(titolo, { create: true }); } catch (e) { if (e.name === "AbortError") return; dir = null; }
    $("uscita").close(); inCorso = true; $("esporta").disabled = true; dillo("Preparo l'esportazione…"); await respiro();
    try {
      if (tipo === "pdf") { const b = await pdf(elenco, segni, { abbondanza, avanza: async (i, t) => { dillo(`Preparo il PDF: pagina ${i + 1} di ${t}…`); await respiro(); } }); scarica(new Blob([b], { type: "application/pdf" }), (una ? nomeUna : titolo) + ".pdf"); }
      else {
        const voci = [];
        for (const [k, i] of elenco.entries()) {
          dillo(`Preparo le immagini: ${k + 1} di ${elenco.length}…`); await respiro(); const b = await immagine(i, { tipo, ppi, abbondanza }), nome = `${String(i).padStart(2, "0")} ${NOMI[i]}.${est}`;
          if (una) scarica(b, `${nomeUna}.${est}`); else if (dir) { const w = await (await dir.getFileHandle(nome, { create: true })).createWritable(); await w.write(b); await w.close(); } else voci.push({ nome: `${titolo}/${nome}`, blob: b });
        }
        if (voci.length) scarica(await Zip.scrivi(voci), titolo + ".zip");
      }
      dillo(`${{ pdf: "PDF esportato", png: "PNG esportati", jpeg: "JPEG esportati" }[tipo]}: ${elenco.length === 1 ? "una pagina" : elenco.length + " pagine"}${dir ? ` nella cartella «${titolo}»` : ""}.`);
    } catch (e) { dillo("Esportazione non riuscita: " + e.message, true); }
    inCorso = false; $("esporta").disabled = false;
  }

  // ---- Procedura guidata ----
  let scelte = null, passo = 0; const corpo = $("passoCorpo"), dlg = $("procedura");
  function apriProcedura() { if (inCorso || dlg.open) return; scelte = Procedura.nuova(p.anno, p.temaGlobale, p.formato, p.stampa.rilegatura); passo = 0; $("allAvvio").checked = ricordi.leggi("procedura", true); dlg.showModal(); mostraPasso(); }
  const provvisorio = () => Procedura.progetto(scelte, stiliDisponibili()), figura = (q, i, w) => { const cv = el("canvas"), [, W, H] = Formati[q.formato]; cv.style.width = w + "px"; cv.style.height = w * H / W + "px"; setTimeout(() => { if (cv.isConnected) dipingi(cv, disegnaPagina(q, i, new Map(), false)); }); return cv; };
  const riga = (nome, e) => { e.id = "w" + ++contatore; return el("div", { className: "riga" }, el("label", { htmlFor: e.id, textContent: nome }), e); }, testo = t => el("p", { textContent: t });
  const casella = (nome, v, f) => el("div", {}, el("label", {}, el("input", { type: "checkbox", checked: v, onchange: e => f(e.target.checked) }), " " + nome));
  const PASSI = [
    () => {
      const bis = testo(""), mostra = () => { const a = scelte.anno, si = a % 4 === 0 && (a % 100 !== 0 || a % 400 === 0); bis.textContent = !Procedura.annoValido(scelte) ? "Scegli un anno fra 1990 e 2100." : si ? "Anno bisestile: febbraio ha 29 giorni." : ""; $("avanti").disabled = !Procedura.annoValido(scelte); titolo.placeholder = `Calendario ${scelte.anno}`; };
      const titolo = el("input", { type: "text", value: scelte.titolo, oninput: e => { scelte.titolo = e.target.value; } }), anno = el("input", { type: "number", min: 1990, max: 2100, value: scelte.anno, oninput: e => { scelte.anno = +e.target.value; mostra(); } }); setTimeout(mostra);
      return [testo("Per quale anno è il calendario? Date, festività, Pasqua e settimane si calcolano da sole."), riga("Anno", anno), bis, riga("Titolo", titolo), testo("Il titolo compare sulla copertina e dà il nome al file. Se lo lasci vuoto si usa quello indicato.")];
    },
    () => {
      const l = el("div", { className: "scelte" }, ...Object.entries(Formati).map(([k, [nome, W, H]]) => { const i = el("i"); i.style.width = W / 420 * 100 + "px"; i.style.height = H / 420 * 100 + "px"; return el("button", { ariaPressed: scelte.formato === k, onclick: () => { scelte.formato = k; mostraPasso(); } }, el("div", { className: "foglio" }, i), el("span", {}, nome, el("small", { textContent: `${W} × ${H} mm` }))); }));
      const r = el("select", { onchange: e => { scelte.rilegatura = e.target.value; } }, ...Object.entries(Procedura.rilegature).map(([k, t]) => new Option(t, k))); r.value = scelte.rilegatura;
      return [testo("Il formato della pagina finita. L'abbondanza per il taglio si aggiunge da sola all'esportazione."), l, riga("Rilegatura", r), testo("Con la spirale in alto, testi e date restano lontani dalla zona dei fori.")];
    },
    () => {
      const q = provvisorio(), l = el("div", { className: "scelte" }, ...q.temi.map(t => el("button", { ariaPressed: q.temaGlobale === t.id, onclick: () => { scelte.tema = t.id; mostraPasso(); } }, figura({ ...q, temaGlobale: t.id }, 1, 104), el("span", { textContent: t.nome }))));
      return [testo(Progetto.tema(q, {}).descrizione || ""), l, testo("Potrai cambiarlo per tutto il calendario o per un solo mese, e modificarne colori e caratteri.")];
    },
    () => {
      const m = el("select", { onchange: e => { scelte.mesePrincipale = +e.target.value; mostraPasso(); } }, ...Cal.mesi.map((x, i) => new Option(x, i + 1))); m.value = scelte.mesePrincipale;
      return [el("div", { className: "fianco" }, el("div", {}, ...Object.entries(Procedura.copertine).map(([k, [t, d]]) => el("label", {}, el("input", { type: "radio", name: "copertina", checked: scelte.copertina === k, onchange: () => { scelte.copertina = k; mostraPasso(); } }), " " + t, el("small", { textContent: d }))), ...(scelte.copertina === "mosaico" ? [riga("Mese in grande", m)] : [])), scelte.copertina === "nessuna" ? testo("Senza copertina") : figura(provvisorio(), 0, 250))];
    },
    () => [testo("Le festività italiane e la Pasqua ci sono sempre. Il resto è facoltativo e si cambia anche dopo."), casella("Numero della settimana", scelte.settimane, v => { scelte.settimane = v; }), casella("Fasi lunari", scelte.lune, v => { scelte.lune = v; }), casella("Equinozi e solstizi", scelte.stagioni, v => { scelte.stagioni = v; }), el("h3", { textContent: "Festività estere, per curiosità" }),
      ...Object.entries(Procedura.paesi).map(([k, t]) => casella(t, scelte.paesi.includes(k), v => { scelte.paesi = v ? [...scelte.paesi, k] : scelte.paesi.filter(x => x !== k); }))],
    () => {
      const f = scelte.foto, out = [testo("Scegli una cartella oppure direttamente le foto: vanno ai mesi in ordine di nome. Gli originali non vengono modificati. Puoi anche saltare questo passo."), el("div", { className: "riga" }, el("button", { textContent: "Scegli una cartella…", onclick: () => scegliCartella("procedura") }), el("button", { textContent: "Scegli le foto…", onclick: () => scegliFile("procedura") }), ...(f ? [el("button", { textContent: "Togli", onclick: () => { scelte.foto = null; mostraPasso(); } })] : []))];
      if (f) out.push(testo(f.length ? Procedura.riassunto(f.length) : "Qui non ci sono foto JPEG, PNG o TIFF.")); if (f?.length) { const d = el("dl"); scritteDL(d, f.slice(0, 12).map((x, i) => [Cal.mesi[i], x.name])); out.push(d); } return out;
    },
    () => { const d = el("dl"), q = provvisorio(), c = Procedura.copertine[scelte.copertina][0]; scritteDL(d, [["Titolo", Procedura.titolo(scelte)], ["Anno", String(scelte.anno)], ["Formato", `${Formati[scelte.formato][0]}, rilegatura: ${Procedura.rilegature[scelte.rilegatura].toLowerCase()}`], ["Stile", Progetto.tema(q, {}).nome], ["Copertina", c + (scelte.copertina === "mosaico" ? `, ${Cal.mesi[scelte.mesePrincipale - 1].toLowerCase()} in grande` : "")], ["Opzioni", Procedura.opzioni(scelte)], ["Fotografie", scelte.foto?.length ? Procedura.riassunto(scelte.foto.length) : "Da aggiungere dopo"]]); return [testo("Controlla le scelte: dopo potrai cambiare tutto."), d]; }
  ];
  function mostraPasso(v = passo) {
    const sopra = v === passo ? corpo.scrollTop : 0; passo = v; $("passoNumero").textContent = `Passo ${v + 1} di ${PASSI.length}`; $("passoTitolo").textContent = Procedura.passi[v]; $("indietro").disabled = !v; $("avanti").disabled = false; $("avanti").textContent = v === PASSI.length - 1 ? "Crea il calendario" : "Avanti";
    $("elencoPassi").replaceChildren(...Procedura.passi.map((t, i) => el("li", {}, el("button", { textContent: t, ariaCurrent: i === v ? "step" : null, disabled: !Procedura.annoValido(scelte), onclick: () => mostraPasso(i) })))); corpo.replaceChildren(...PASSI[v]()); corpo.scrollTop = sopra;
  }
  function avanti() { if (!Procedura.annoValido(scelte)) return mostraPasso(0); if (passo < PASSI.length - 1) return mostraPasso(passo + 1); return creaDaProcedura(); }
  async function creaDaProcedura() { if (!lascia()) return; const s = scelte; dlg.close(); mostraTavolo(false); await comincia(Procedura.progetto(s, stiliDisponibili())); modificato = true; if (s.foto?.length) await aggiungi(s.foto.slice(0, 12), false); if (s.copertina !== "nessuna") n = 0; azzeraStoria(); ridisegna(); prenota(); if (!$("messaggio").textContent) dillo(s.foto?.length ? "Calendario creato." : "Calendario creato: aggiungi le foto quando vuoi."); }

  // ---- Comandi ----
  const su = (id, f) => { $(id).onclick = f; };
  su("annulla", annulla); su("ripristina", ripeti); su("nuovo", apriProcedura); su("nuovoVuoto", nuovo); su("salva", () => salva(false)); su("salvaNome", () => salva(true)); su("apri", scegliProgetto); su("cercaFoto", () => scegliCartella("mancanti"));
  su("scegli", () => scegliFile("vuoti")); su("sostituisci", () => scegliFile("qui")); su("togli", () => { pag().foto[0] = VUOTA(); cambiato(0, n); });
  su("vediTavolo", () => mostraTavolo(!tavolo)); su("vediGuide", () => { guide = !guide; ridisegna(); }); su("vediRighelli", () => { righelli = !righelli; ridisegna(); });
  function vediAnteprima(si) { document.body.classList.toggle("anteprima", si); $("esciAnteprima").hidden = !si; if (si) mostraTavolo(false); ridisegna(); } su("vediAnteprima", () => vediAnteprima(true)); su("esciAnteprima", () => vediAnteprima(false));
  su("intera", () => centra(0)); su("riempi", () => zoom(1)); su("centra", () => centra()); su("focale", () => { mira = !mira; mostraTavolo(false); ridisegna(); }); su("togliFocale", () => { delete fotoAperta().puntoFocale; cambiato(0, n); });
  su("esporta", () => apriUscita(false)); su("uscitaChiudi", () => $("uscita").close()); su("uscitaVai", esporta); $("uscitaScelte").onchange = e => e.target.name === "quali" ? controllaUscita() : aggiornaUscita();
  su("proceduraChiudi", () => dlg.close()); su("indietro", () => mostraPasso(passo - 1)); su("avanti", avanti); $("allAvvio").onchange = e => ricordi.scrivi("procedura", e.target.checked);
  $("sceltaProgetto").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) apriProgetto(f); };
  const arrivate = l => { if (destino === "procedura") { scelte.foto = Procedura.immagini(l); mostraPasso(); } else if (destino === "mancanti") ritrova(l); else if (destino === "sfondo") { if (l[0]) sfondo(l[0]); } else aggiungi(l, destino === "qui"); };
  $("file").onchange = e => { const l = [...e.target.files]; e.target.value = ""; if (l.length) arrivate(l); };
  $("cartella").onchange = e => { const l = [...e.target.files]; e.target.value = ""; if (l.length) arrivate(destino === "procedura" ? l.filter(f => f.webkitRelativePath.split("/").length === 2) : l); }; // la procedura non guarda nelle sottocartelle
  $("zoom").oninput = e => { const z0 = Math.log(Inq.minimo(pagina.areaFoto, letta(fotoAperta()).pixel)); zoom(Math.exp(z0 + e.target.value * (Math.log(Inq.massimo) - z0))); };
  const vai = i => { n = Math.max(0, Math.min(12, i)); ridisegna(); voci[n].scrollIntoView({ block: "nearest", inline: "nearest" }); };
  addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]")) return; const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, scrive = e.target.matches?.("input:not([type=checkbox], [type=range], [type=color]), select"), fai = f => { e.preventDefault(); f(); };
    if (ctrl && e.altKey) { if (n && (k === "arrowleft" || k === "arrowright")) fai(() => { const a = n + (k === "arrowleft" ? -1 : 1); if (a >= 1 && a <= 12) scambia(n, a), vai(a); }); return; }
    if (ctrl) switch (k) {
      case "s": return fai(() => salva(e.shiftKey)); case "o": return fai(scegliProgetto); case "e": return fai(() => apriUscita(e.shiftKey)); case "i": if (!e.shiftKey || n) fai(() => scegliFile(e.shiftKey ? "qui" : "vuoti")); return;
      case "l": return fai(() => mostraTavolo(!tavolo)); case "g": return fai(() => $("vediGuide").click()); case "p": if (e.shiftKey) fai(() => vediAnteprima(!anteprima())); return;
      case "z": if (!scrive) fai(e.shiftKey ? ripeti : annulla); return; case "y": if (!scrive) fai(ripeti); return; case "arrowup": if (!scrive) fai(() => vai(n - 1)); return; case "arrowdown": if (!scrive) fai(() => vai(n + 1)); return; default: return;
    }
    if (k === "escape") { if (anteprima()) vediAnteprima(false); else if (mira) { mira = false; ridisegna(); } return; }
    if (scrive || e.altKey) return; if (k === "pageup") fai(() => vai(n - 1)); else if (k === "pagedown") fai(() => vai(n + 1)); else if (k === "+" || k === "=") fai(() => passoZoom(1)); else if (k === "-") fai(() => passoZoom(-1)); else if (k === "0") fai(() => zoom(1));
  });
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); if (!dlg.open && !$("uscita").open) arrivo(e.dataTransfer); });
  canvas.onpointerdown = e => { if (!letta(fotoAperta()) || e.button) return; if (mira || e.altKey) return metti(e); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    const m = fotoAperta(), f = letta(m); if (!f || !canvas.hasPointerCapture(e.pointerId)) return; const a = pagina.areaFoto, q = Inq.rettangolo(a, f.pixel, m.ritaglio), r = Inq.normalizza(a, f.pixel, m.ritaglio);
    r.centroX -= e.movementX / vista.k / q.w; r.centroY -= e.movementY / vista.k / q.h; m.ritaglio = Inq.normalizza(a, f.pixel, r); cambiato(0, n);
  };
  canvas.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (letta(fotoAperta())) zoom(fotoAperta().ritaglio.zoom * Math.exp(-e.deltaY * .0025)); }, { passive: false });
  // Si chiede conferma prima di chiudere solo se qualcosa andrebbe perso.
  addEventListener("beforeunload", e => { if (attesa) memorizza(); if (scrittura || (!automatico && modificato && file.size)) e.preventDefault(); });
  new ResizeObserver(() => ridisegna()).observe($("tela")); aggiornaCampi(); azzeraStoria(); tutto();
  const pronto = avvia().then(() => { if (ricordi.leggi("procedura", true)) apriProcedura(); });
  window.prova = { get p() { return p; }, get archivio() { return archivio; }, get automatico() { return automatico; }, get passo() { return passo; }, get scelte() { return scelte; }, get n() { return n; }, pronto, aggiungi, scambia, riordina, pdf, immagine, tutto, apriProgetto, memorizza, ritrova, annulla, ripeti, mostraPasso, avanti, mostraTavolo, sfondo, zip: nome => Pacchetto.crea(nome, { p, file, backup }), vai }; // usato dalle verifiche
})();
