// La pagina: elenco dei mesi, anteprima su canvas e comandi. Disegna gli stessi comandi che finiscono nel PDF.
if (typeof document !== "undefined") (() => {
  const $ = id => document.getElementById(id), canvas = $("foglio"), p = progettoBase();
  let n = 1, vista = null, pagina = null, inCorso = false, sostituisci = false, daRifare = new Set(), timer = 0;
  const NOMI = ["Copertina", ...Cal.mesi], mese = () => n ? p.mesi[n - 1] : null;
  for (const f of FONT_B64) Libreria.aggiungi(Uint8Array.from(atob(f), c => c.charCodeAt(0)));
  const passa = Tipo => async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new Tipo("deflate"))).arrayBuffer());
  const comprimi = passa(CompressionStream), espandi = passa(DecompressionStream);
  p.tema = TEMI[0]; for (const t of TEMI) $("stile").add(new Option(t.nome, t.id));
  Cal.mesi.forEach((m, i) => $("principale").add(new Option(m, i + 1))); $("titolo").value = p.titolo;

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
      else if (q.t === "foto") { c.save(); ritaglia(q.area); c.drawImage(q.foto.anteprima, q.dove.x, q.dove.y, q.dove.w, q.dove.h); c.restore(); }
      else for (const z of q.riga.glifi) { c.save(); c.translate(q.x + z.x * q.riga.u, q.y); c.scale(q.riga.u, -q.riga.u); c.globalAlpha = q.riga.alfa; c.fillStyle = q.riga.colore; c.fill(tracciato(q.riga.ist, z.g)); c.restore(); }
    }
    c.restore();
    if (guide) {
      c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.rect(A.x, A.y, A.w, A.h); c.rect(0, 0, g.finita.w, g.finita.h); c.fill("evenodd");
      c.lineWidth = 1 / k; c.strokeStyle = "rgba(199,41,36,.9)"; c.strokeRect(0, 0, g.finita.w, g.finita.h);
      c.setLineDash([2, 1.2]); c.strokeStyle = "rgba(26,128,143,.9)"; c.strokeRect(g.sicura.x, g.sicura.y, g.sicura.w, g.sicura.h); c.setLineDash([]);
      c.fillStyle = "rgba(89,89,89,.16)"; c.fillRect(0, 0, g.finita.w, p.stampa.profonditaRilegatura);
    }
    return v;
  }
  // Ridisegna la pagina aperta; le miniature indicate si aggiornano appena c'è una pausa.
  function ridisegna(...miniature) {
    pagina = disegnaPagina(p, n); vista = dipingi(canvas, pagina, 48, $("guide").checked); aggiornaPannello();
    for (const m of miniature) daRifare.add(m); clearTimeout(timer); timer = setTimeout(rifai, 120);
  }
  function rifai() { const m = daRifare.values().next().value; if (m === undefined) return; daRifare.delete(m); dipingi(voci[m].firstChild, disegnaPagina(p, m), 0, null); timer = setTimeout(rifai, 0); }
  const tutto = () => ridisegna(...NOMI.keys());

  // ---- Elenco delle pagine ----
  const voci = NOMI.map((nome, i) => {
    const b = document.createElement("button"); b.append(document.createElement("canvas"), nome); b.onclick = () => { n = i; ridisegna(); }; $("pagine").append(b);
    if (i) {
      b.draggable = true; b.ondragstart = e => { e.dataTransfer.setData("text/x-mese", i); e.dataTransfer.effectAllowed = "move"; };
      b.ondragover = e => { e.preventDefault(); b.classList.add("sopra"); }; b.ondragleave = () => b.classList.remove("sopra");
      b.ondrop = e => { e.preventDefault(); e.stopPropagation(); b.classList.remove("sopra"); const da = +e.dataTransfer.getData("text/x-mese"); if (da) scambia(da, i); else { n = i; aggiungi(e.dataTransfer.files, e.dataTransfer.files.length === 1); } };
    }
    return b;
  });
  function scambia(a, b) { if (a === b) return; const m = p.mesi; [m[a - 1], m[b - 1]] = [m[b - 1], m[a - 1]]; ridisegna(0, a, b); }

  // ---- Pannello ----
  function aggiornaPannello() {
    voci.forEach((b, i) => b.setAttribute("aria-current", i === n)); const con = p.mesi.filter(m => m.foto).length;
    $("stato").textContent = `Anno ${p.anno}, A3 verticale. Foto: ${con} su 12.`;
    $("sezCopertina").hidden = n !== 0; $("sezFoto").hidden = n === 0; $("principale").parentElement.hidden = p.collage.disposizione !== "mosaico";
    if (!n) return;
    const f = mese().foto, d = $("datiFoto"); $("titoloFoto").textContent = "Foto di " + NOMI[n].toLowerCase();
    for (const i of ["zoom", "intera", "riempi", "togli"]) $(i).disabled = !f; d.textContent = f ? "" : "Nessuna foto."; $("percento").textContent = ""; if (!f) return;
    const a = pagina.areaFoto, z0 = Math.log(Inq.minimo(a, f.pixel)), z = Inq.limita(mese().ritaglio.zoom, a, f.pixel), ppi = Math.round(Inq.ppi(a, f.pixel, z));
    $("zoom").value = (Math.log(z) - z0) / (Math.log(Inq.massimo) - z0); $("percento").textContent = Math.round(z * 100) + "%";
    const nome = document.createElement("span"), q = document.createElement("span"); nome.className = "nome"; nome.textContent = f.nome;
    q.textContent = `${ppi} PPI: ${ppi >= 300 ? "ottimo" : ppi >= 200 ? "buono per calendario da muro" : ppi >= 150 ? "accettabile da lontano" : "troppo basso"}`; if (ppi < 150) q.className = "avviso";
    d.append(nome, document.createElement("br"), `${f.pixel[0]} × ${f.pixel[1]} pixel, ${f.profilo ? "profilo colore incluso" : "nessun profilo, trattata come sRGB"}`, document.createElement("br"), q);
  }
  const dillo = (t, male = false) => { $("messaggio").textContent = t; $("messaggio").className = male ? "avviso" : ""; };

  // ---- Foto ----
  async function apri(file) {
    const f = await Immagini.leggi(new Uint8Array(await file.arrayBuffer()), espandi, comprimi), k = Math.min(1, 2000 / Math.max(...f.pixel));
    f.nome = file.name; f.anteprima = await createImageBitmap(file, k < 1 ? { resizeWidth: Math.round(f.pixel[0] * k), resizeHeight: Math.round(f.pixel[1] * k), resizeQuality: "high" } : {}); return f;
  }
  // Una foto scelta per il mese aperto lo sostituisce; altrimenti si riempiono i mesi vuoti, dal mese aperto in poi.
  async function aggiungi(lista, qui) {
    if (inCorso || !lista.length) return; inCorso = true; const problemi = []; let fuori = 0;
    const file = [...lista].sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true })), da = n || 1;
    const vuoti = [...Array(12).keys()].map(i => (da - 1 + i) % 12 + 1).filter(m => !p.mesi[m - 1].foto), posti = qui && n ? [n] : vuoti;
    for (const x of file) {
      if (!posti.length) { fuori++; continue; }
      dillo(`Leggo ${x.name}…`);
      try { const f = await apri(x), m = posti.shift(); p.mesi[m - 1].foto?.anteprima.close(); p.mesi[m - 1] = { foto: f, ritaglio: { centroX: .5, centroY: .5, zoom: 1 } }; ridisegna(0, m); }
      catch (e) { problemi.push(`${x.name}: ${e.message || "non riesco a leggerla."}`); }
    }
    if (fuori) problemi.push(fuori === 1 ? "Una foto è rimasta fuori: non ci sono altri mesi vuoti." : `${fuori} foto sono rimaste fuori: non ci sono altri mesi vuoti.`);
    dillo(problemi.join(" "), true); inCorso = false;
  }
  function zoom(z) { const m = mese(); if (!m?.foto) return; m.ritaglio = Inq.normalizza(pagina.areaFoto, m.foto.pixel, { ...m.ritaglio, zoom: z }); ridisegna(0, n); }

  // ---- PDF ----
  const pdf = (elenco, segni) => PDF.crea(elenco.map(i => disegnaPagina(p, i)), { titolo: p.titolo, segni, comprimi });
  async function esporta() {
    if (inCorso) return; inCorso = true; $("esporta").disabled = true; dillo("Preparo il PDF…"); await new Promise(r => setTimeout(r, 30));
    try {
      const una = $("cosa").value === "una", elenco = una ? [n] : [...NOMI.keys()].filter(i => i || p.copertina), b = await pdf(elenco, $("segni").checked);
      const u = URL.createObjectURL(new Blob([b], { type: "application/pdf" })), a = document.createElement("a");
      a.href = u; a.download = (una ? `${NOMI[n]} ${p.anno}` : p.titolo || `Calendario ${p.anno}`).replace(/[\\/:*?"<>|]/g, "-") + ".pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
      const senza = Cal.mesi.filter((_, i) => !p.mesi[i].foto && (elenco.includes(i + 1) || elenco.includes(0)));
      dillo(senza.length ? `PDF esportato, ma mancano le foto di: ${senza.join(", ").toLowerCase()}.` : `PDF esportato: ${elenco.length === 1 ? "una pagina" : elenco.length + " pagine"}.`, senza.length > 0);
    } catch (e) { dillo("Esportazione non riuscita: " + e.message, true); }
    inCorso = false; $("esporta").disabled = false;
  }

  // ---- Comandi ----
  $("stile").onchange = e => { p.tema = TEMI.find(t => t.id === e.target.value); tutto(); };
  $("titolo").oninput = e => { p.titolo = e.target.value; ridisegna(0); }; $("guide").onchange = () => ridisegna();
  $("includi").onchange = e => { p.copertina = e.target.checked; }; $("collage").onchange = e => { p.collage.disposizione = e.target.value; ridisegna(0); };
  $("principale").onchange = e => { p.collage.mesePrincipale = +e.target.value; ridisegna(0); }; $("etichette").onchange = e => { p.collage.etichette = e.target.checked; ridisegna(0); };
  $("scegli").onclick = () => { sostituisci = false; $("file").multiple = true; $("file").click(); }; $("sostituisci").onclick = () => { sostituisci = true; $("file").multiple = false; $("file").click(); };
  $("file").onchange = e => { aggiungi([...e.target.files], sostituisci); e.target.value = ""; };
  $("togli").onclick = () => { mese().foto?.anteprima.close(); mese().foto = null; ridisegna(0, n); };
  $("zoom").oninput = e => { const z0 = Math.log(Inq.minimo(pagina.areaFoto, mese().foto.pixel)); zoom(Math.exp(z0 + e.target.value * (Math.log(Inq.massimo) - z0))); };
  $("intera").onclick = () => zoom(0); $("riempi").onclick = () => zoom(1); $("esporta").onclick = esporta;
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); aggiungi(e.dataTransfer.files, e.dataTransfer.files.length === 1); });
  canvas.onpointerdown = e => { if (mese()?.foto) canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    const m = mese(); if (!m?.foto || !canvas.hasPointerCapture(e.pointerId)) return; const a = pagina.areaFoto, q = Inq.rettangolo(a, m.foto.pixel, m.ritaglio), r = Inq.normalizza(a, m.foto.pixel, m.ritaglio);
    r.centroX -= e.movementX / vista.k / q.w; r.centroY -= e.movementY / vista.k / q.h; m.ritaglio = Inq.normalizza(a, m.foto.pixel, r); ridisegna(0, n);
  };
  canvas.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (mese()?.foto) zoom(mese().ritaglio.zoom * Math.exp(-e.deltaY * .0025)); }, { passive: false });
  // Il lavoro non si salva ancora: prima di chiudere si chiede conferma.
  addEventListener("beforeunload", e => { if (p.mesi.some(m => m.foto)) e.preventDefault(); });
  new ResizeObserver(() => ridisegna()).observe($("tela")); tutto();
  window.prova = { p, aggiungi, scambia, pdf, tutto, vai: i => { n = i; ridisegna(); } }; // usato dalle verifiche
})();
