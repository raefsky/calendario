// Controlli prima della stampa: foto, risoluzione, testi, date. Le pagine sono disegnate dallo stesso motore dell'esportazione.
const Prestampa = (() => {
  // Pasqua con il metodo di Gauss: diverso da quello usato per disegnare il calendario.
  function pasquaGauss(a) {
    const k = Math.floor(a / 100), M = (15 - Math.floor((13 + 8 * k) / 25) + k - Math.floor(k / 4)) % 30, N = (4 + k - Math.floor(k / 4)) % 7, d = (19 * (a % 19) + M) % 30, e = (2 * (a % 4) + 4 * (a % 7) + 6 * d + N) % 7;
    return d === 29 && e === 6 ? 50 : d === 28 && e === 6 && (11 * M + 11) % 30 < 19 ? 49 : 22 + d + e; // giorno contato dal primo marzo
  }
  const data = (a, m, g) => new Date(Date.UTC(a, m - 1, g)), chiave = d => `${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  function festivi(a, o) {
    const s = new Set(["1-1", "1-6", "4-25", "5-1", "6-2", "8-15", "11-1", "12-8", "12-25", "12-26"]), p = pasquaGauss(a); s.add(chiave(data(a, 3, p))); s.add(chiave(data(a, 3, p + 1)));
    if (o?.patrono?.attivo) s.add(`${o.patrono.mese}-${o.patrono.giorno}`); return s;
  }
  function settimanaISO(d) { const g = new Date(d); g.setUTCDate(g.getUTCDate() + 4 - (g.getUTCDay() || 7)); return Math.ceil(((g - Date.UTC(g.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); }
  const riassunto = v => v.length > 8 ? v.slice(0, 8).join(", ") + "…" : v.join(", "), abbrevia = s => s.length > 40 ? s.slice(0, 38) + "…" : s;
  const livello = (ppi, L) => ppi >= L.ottimo ? 3 : ppi >= L.buono ? 2 : ppi >= L.accettabile ? 1 : 0;

  // Restituisce [{ pagina, nome, gravita: "errore" | "avviso" | "nota", messaggio }], dal più grave.
  function controlla(p, pagine, archivio) {
    const out = [], L = { ottimo: 300, buono: 200, accettabile: 150, ...p.soglie };
    for (const n of pagine) analizza(p, n, disegnaPagina(p, n, archivio), L, (gravita, messaggio) => out.push({ pagina: n, nome: n ? Cal.mesi[n - 1] : "Copertina", gravita, messaggio }));
    const peso = { errore: 0, avviso: 1, nota: 2 }; return out.sort((a, b) => peso[a.gravita] - peso[b.gravita] || a.pagina - b.pagina);
  }
  function analizza(p, n, r, L, dillo) {
    const mancano = [], basse = []; let senza = 0;
    for (const f of r.fotografie) {
      const c = f.tipo === "collage", file = f.file + (f.tipo === "sfondo" ? " (immagine di sfondo)" : "");
      if (f.assente) { if (c) senza++; else dillo("avviso", "La tavola non ha ancora una fotografia: verrebbe stampato il segnaposto grigio."); }
      else if (f.mancante) { if (c) mancano.push(f.file); else dillo("errore", f.illeggibile ? `${file}: formato non leggibile qui.` : `Immagine mancante: ${file}. Ritrovala con «Cerca le foto mancanti…».`); }
      else {
        const v = Math.round(f.ppi), l = livello(f.ppi, L);
        if (l === 0) { if (c) basse.push(`${f.file} ${v} PPI`); else dillo("errore", `Risoluzione bassa: ${v} PPI effettivi (sotto ${L.accettabile}). In stampa i dettagli risulteranno morbidi. ${file}`); }
        else if (l === 1 && !c) dillo("avviso", `Risoluzione accettabile solo da lontano: ${v} PPI effettivi (sotto ${L.buono}). ${file}`);
        if (f.senzaProfilo && !c) dillo("nota", `${file} non ha un profilo colore: è trattata come sRGB.`);
      }
    }
    if (mancano.length) dillo("errore", `Nel collage ${mancano.length === 1 ? "manca un'immagine" : `mancano ${mancano.length} immagini`}: ${mancano.join(", ")}.`);
    if (senza) dillo("avviso", senza === 1 ? "Nel collage un mese è ancora senza foto." : `Nel collage ${senza} mesi sono ancora senza foto.`);
    if (basse.length) dillo("avviso", `Nel collage alcune foto hanno pochi PPI: ${basse.join("; ")}.`);
    const { zona, sicura: s } = r.geometria, t = .01;
    for (const { testo, area: a } of r.registro) {
      if (zona && a.x < zona.x1 && a.x1 > zona.x && a.y < zona.y1 && a.y1 > zona.y) dillo("errore", `Il testo «${abbrevia(testo)}» entra nella zona di rilegatura: verrebbe forato o coperto dalla spirale.`);
      else if (a.x < s.x - t || a.y < s.y - t || a.x1 > s.x1 + t || a.y1 > s.y1 + t) dillo("errore", `Il testo «${abbrevia(testo)}» esce dall'area sicura: rischia di essere tagliato al rifilo.`);
    }
    if (n) date(p, n, r, dillo);
  }
  // Le date disegnate si confrontano con quelle del browser, calcolate per un'altra strada.
  function date(p, m, { giorni, settimane }, dillo) {
    const quanti = data(p.anno, m + 1, 0).getUTCDate(), visti = giorni.map(g => g.giorno).sort((a, b) => a - b);
    if (visti.length !== quanti || visti.some((g, i) => g !== i + 1)) return dillo("errore", `La griglia mostra i giorni ${riassunto(visti)} invece di 1–${quanti}.`);
    if (giorni.some(g => g.mese !== m || g.anno !== p.anno)) dillo("errore", "La griglia contiene giorni di un altro mese segnati come del mese.");
    const f = festivi(p.anno, p.calendario), col = [], fes = [];
    for (const g of giorni) { const d = data(p.anno, m, g.giorno), w = d.getUTCDay(); if ((w + 6) % 7 !== g.colonna) col.push(g.giorno); if ((w === 0 || f.has(chiave(d))) !== g.festivo) fes.push(g.giorno); }
    if (col.length) dillo("errore", `Giorni nella colonna sbagliata della settimana: ${riassunto(col)}.`);
    if (fes.length) dillo("errore", `Domeniche o festività segnate in modo errato: ${riassunto(fes)}.`);
    for (const s of settimane) { const d = new Date(s.lunedi * 864e5), a = settimanaISO(d); if (a !== s.numero) dillo("errore", `Numero di settimana errato: ${s.numero} invece di ${a}.`); if (d.getUTCDay() !== 1) dillo("errore", `La riga della settimana ${s.numero} non comincia di lunedì.`); }
  }
  return { controlla, analizza, livello, pasquaGauss };
})();
