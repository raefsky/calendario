// La pagina: anteprima su canvas e comandi. Disegna gli stessi comandi che finiscono nel PDF.
if (typeof document !== "undefined") (() => {
  const $ = id => document.getElementById(id), canvas = $("foglio"), p = progettoBase(); let img = null, vista = null, pagina = null, inCorso = false;
  for (const f of FONT_B64) Libreria.aggiungi(Uint8Array.from(atob(f), c => c.charCodeAt(0)));
  const passa = Tipo => async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new Tipo("deflate"))).arrayBuffer());
  const comprimi = passa(CompressionStream), espandi = passa(DecompressionStream);
  p.tema = TEMI[0]; for (const t of TEMI) $("stile").add(new Option(t.nome, t.id));

  const tracciati = new WeakMap();
  function tracciato(ist, g) {
    if (!tracciati.has(ist)) tracciati.set(ist, new Map()); const m = tracciati.get(ist);
    if (!m.has(g)) { const q = new Path2D(); for (const c of ist.glifo(g).contorni) { Font.percorri(c, (x, y) => q.moveTo(x, y), (x, y) => q.lineTo(x, y), (a, b, x, y) => q.quadraticCurveTo(a, b, x, y)); q.closePath(); } m.set(g, q); }
    return m.get(g);
  }
  function ridisegna() {
    pagina = disegnaPagina(p); const d = devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight, g = pagina.geometria, A = g.conAbbondanza, c = canvas.getContext("2d");
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
    const k = Math.max(.1, Math.min((W - 48) / A.w, (H - 48) / A.h)); vista = { k, x: (W - A.w * k) / 2 - A.x * k, y: (H - A.h * k) / 2 - A.y * k };
    c.setTransform(k * d, 0, 0, k * d, vista.x * d, vista.y * d); c.imageSmoothingQuality = "high";
    const ritaglia = r => { c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip(); };
    c.save(); ritaglia(A);
    for (const q of pagina.comandi) {
      if (q.t === "rett") { c.fillStyle = q.c; c.fillRect(q.r.x, q.r.y, q.r.w, q.r.h); }
      else if (q.t === "linea") { c.strokeStyle = q.c; c.lineWidth = q.w; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke(); }
      else if (q.t === "cornice") { c.strokeStyle = q.c; c.lineWidth = q.w; c.strokeRect(q.r.x, q.r.y, q.r.w, q.r.h); }
      else if (q.t === "foto") { c.save(); ritaglia(q.area); c.drawImage(img, q.dove.x, q.dove.y, q.dove.w, q.dove.h); c.restore(); }
      else for (const z of q.riga.glifi) { c.save(); c.translate(q.x + z.x * q.riga.u, q.y); c.scale(q.riga.u, -q.riga.u); c.globalAlpha = q.riga.alfa; c.fillStyle = q.riga.colore; c.fill(tracciato(q.riga.ist, z.g)); c.restore(); }
    }
    c.restore();
    if ($("guide").checked) {
      c.fillStyle = "rgba(255,255,255,.38)"; c.beginPath(); c.rect(A.x, A.y, A.w, A.h); c.rect(0, 0, g.finita.w, g.finita.h); c.fill("evenodd");
      c.lineWidth = 1 / k; c.strokeStyle = "rgba(199,41,36,.9)"; c.strokeRect(0, 0, g.finita.w, g.finita.h);
      c.setLineDash([2, 1.2]); c.strokeStyle = "rgba(26,128,143,.9)"; c.strokeRect(g.sicura.x, g.sicura.y, g.sicura.w, g.sicura.h); c.setLineDash([]);
      c.fillStyle = "rgba(89,89,89,.16)"; c.fillRect(0, 0, g.finita.w, p.stampa.profonditaRilegatura);
    }
    aggiornaPannello();
  }
  function aggiornaPannello() {
    const f = p.foto; for (const i of ["zoom", "intera", "riempi"]) $(i).disabled = !f; if (!f) return;
    const a = pagina.areaFoto, z0 = Math.log(Inq.minimo(a, f.pixel)), z1 = Math.log(Inq.massimo), z = Inq.limita(p.ritaglio.zoom, a, f.pixel), ppi = Math.round(Inq.ppi(a, f.pixel, z));
    $("zoom").value = (Math.log(z) - z0) / (z1 - z0); $("percento").textContent = Math.round(z * 100) + "%";
    const giudizio = ppi >= 300 ? "ottimo" : ppi >= 200 ? "buono per calendario da muro" : ppi >= 150 ? "accettabile da lontano" : "troppo basso", d = $("datiFoto"); d.textContent = "";
    const n = document.createElement("span"); n.className = "nome"; n.textContent = f.nome; const q = document.createElement("span"); q.textContent = `${ppi} PPI: ${giudizio}`; if (ppi < 150) q.className = "avviso";
    d.append(n, document.createElement("br"), `${f.pixel[0]} × ${f.pixel[1]} pixel, ${f.profilo ? "profilo colore incluso" : "nessun profilo, trattata come sRGB"}`, document.createElement("br"), q);
  }
  const dillo = (t, male = false) => { $("messaggio").textContent = t; $("messaggio").className = male ? "avviso" : ""; };
  async function carica(file) {
    if (!file) return;
    try {
      const f = await Immagini.leggi(new Uint8Array(await file.arrayBuffer()), espandi, comprimi), nuova = await createImageBitmap(file);
      f.nome = file.name; if (img) img.close(); img = nuova; p.foto = f; p.ritaglio = { centroX: .5, centroY: .5, zoom: 1 }; dillo(""); ridisegna();
    } catch (e) { dillo(e.message || "Non riesco a leggere questa foto.", true); }
  }
  function zoom(z) { if (!p.foto) return; p.ritaglio = Inq.normalizza(pagina.areaFoto, p.foto.pixel, { ...p.ritaglio, zoom: z }); ridisegna(); }
  async function esporta() {
    if (inCorso) return; inCorso = true; $("esporta").disabled = true; dillo("Preparo il PDF…");
    try {
      const b = await PDF.crea([disegnaPagina(p)], { titolo: "Gennaio 2027", segni: $("segni").checked, comprimi }), u = URL.createObjectURL(new Blob([b], { type: "application/pdf" })), a = document.createElement("a");
      a.href = u; a.download = `Gennaio 2027 - ${p.tema.nome}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); dillo(p.foto ? "PDF esportato." : "PDF esportato, ma senza foto.");
    } catch (e) { dillo("Esportazione non riuscita: " + e.message, true); }
    inCorso = false; $("esporta").disabled = false;
  }
  $("stile").onchange = e => { p.tema = TEMI.find(t => t.id === e.target.value); ridisegna(); if (p.foto) zoom(p.ritaglio.zoom); };
  $("guide").onchange = ridisegna; $("scegli").onclick = () => $("file").click(); $("file").onchange = e => { carica(e.target.files[0]); e.target.value = ""; };
  $("zoom").oninput = e => { const z0 = Math.log(Inq.minimo(pagina.areaFoto, p.foto.pixel)); zoom(Math.exp(z0 + e.target.value * (Math.log(Inq.massimo) - z0))); };
  $("intera").onclick = () => zoom(0); $("riempi").onclick = () => zoom(1); $("esporta").onclick = esporta;
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); carica(e.dataTransfer.files[0]); });
  canvas.onpointerdown = e => { if (p.foto) canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    if (!p.foto || !canvas.hasPointerCapture(e.pointerId)) return; const a = pagina.areaFoto, q = Inq.rettangolo(a, p.foto.pixel, p.ritaglio), n = Inq.normalizza(a, p.foto.pixel, p.ritaglio);
    n.centroX -= e.movementX / vista.k / q.w; n.centroY -= e.movementY / vista.k / q.h; p.ritaglio = Inq.normalizza(a, p.foto.pixel, n); ridisegna();
  };
  canvas.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(p.ritaglio.zoom * Math.exp(-e.deltaY * .0025)); }, { passive: false });
  new ResizeObserver(ridisegna).observe($("tela"));
  window.prova = { carica, pdf: segni => PDF.crea([disegnaPagina(p)], { titolo: "Gennaio 2027", segni, comprimi }), p }; // usato dalle verifiche
})();
