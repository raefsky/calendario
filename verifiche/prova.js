// Verifiche senza browser: jsc src/01… 05… verifiche/prova.js -- <foto> <cartella>
const [FOTO, DEST] = arguments; let ok = 0, no = 0;
const verifica = (n, c, d = "") => { c ? ok++ : no++; if (!c) print("  NO  " + n + " " + d); };
const bin = p => { const x = readFile(p, "binary"); return new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x); };
const elenco = JSON.parse(readFile(DEST + "/ingresso.json"));
(async () => {
  verifica("Pasqua", [[2024, 3, 31], [2027, 3, 28], [2038, 4, 25], [2285, 3, 22]].every(([a, m, g]) => Cal.pasqua(a) === Cal.numero(a, m, g)));
  for (let n = Cal.numero(1990, 1, 1); n < Cal.numero(2101, 1, 1); n++) { const d = Cal.data(n), o = new Date(n * 864e5); if (d.anno !== o.getUTCFullYear() || d.mese !== o.getUTCMonth() + 1 || d.giorno !== o.getUTCDate() || Cal.giornoSettimana(n) % 7 !== o.getUTCDay()) { verifica("data " + n, false); break; } }
  verifica("settimane ISO", [[2027, 1, 1, 53], [2027, 1, 4, 1], [2026, 12, 31, 53], [2024, 12, 30, 1]].every(([a, m, g, s]) => Cal.settimanaISO(Cal.numero(a, m, g)).settimana === s));
  for (const f of elenco.font) Libreria.aggiungi(bin(f));
  const foto = await Immagini.leggi(bin(FOTO)), reg = {};
  for (const f of elenco.temi) {
    const p = { ...progettoBase(), tema: JSON.parse(readFile(f)), foto }, r = disegnaPagina(p);
    const g = r.geometria; verifica("testi nell'area sicura e fuori dalla rilegatura: " + p.tema.id, r.registro.every(e => e.area.x >= g.sicura.x && e.area.y >= p.stampa.profonditaRilegatura && e.area.x1 <= g.sicura.x1 && e.area.y1 <= g.sicura.y1));
    reg[p.tema.id] = r.registro.map(e => { const a = e.riga.ingombro(e.x, e.y, true); return { testo: e.testo, x: a.x, y: a.y, w: a.w, h: a.h }; });
    for (const segni of [false, true]) writeFile(`${DEST}/web-${p.tema.id}${segni ? "-segni" : ""}.pdf`, await PDF.crea([r], { titolo: "Gennaio 2027", segni }));
  }
  writeFile(DEST + "/web.json", JSON.stringify(reg)); print(`${ok} superati, ${no} falliti`);
})().catch(e => { print("ERRORE " + e + "\n" + e.stack); });
