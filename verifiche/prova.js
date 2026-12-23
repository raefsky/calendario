// Verifiche senza browser: jsc src/01… src/05… verifiche/prova.js -- <ingresso.json>
let ok = 0, no = 0;
const verifica = (n, c, d = "") => { c ? ok++ : no++; if (!c) print("  NO  " + n + " " + d); };
const bin = p => { const x = readFile(p, "binary"); return new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x); };
const elenco = JSON.parse(readFile(arguments[0]));
verifica("Pasqua", [[2024, 3, 31], [2027, 3, 28], [2038, 4, 25], [2285, 3, 22]].every(([a, m, g]) => Cal.pasqua(a) === Cal.numero(a, m, g)));
let date = true;
for (let n = Cal.numero(1990, 1, 1); n < Cal.numero(2101, 1, 1); n++) { const d = Cal.data(n), o = new Date(n * 864e5); if (d.anno !== o.getUTCFullYear() || d.mese !== o.getUTCMonth() + 1 || d.giorno !== o.getUTCDate() || Cal.giornoSettimana(n) % 7 !== o.getUTCDay()) date = false; }
verifica("date e giorni della settimana 1990-2100", date);
verifica("settimane ISO", [[2027, 1, 1, 53], [2027, 1, 4, 1], [2026, 12, 31, 53], [2024, 12, 30, 1]].every(([a, m, g, s]) => Cal.settimanaISO(Cal.numero(a, m, g)).settimana === s));
for (const f of elenco.font) Libreria.aggiungi(bin(f));
for (const f of elenco.temi) {
  const p = { ...progettoBase(), tema: JSON.parse(readFile(f)) };
  for (const titolo of ["Calendario 2027", "Le principesse e le regine della storia, dodici ritratti"]) for (let n = 0; n <= (titolo[0] === "L" ? 0 : 12); n++) {
    p.titolo = titolo; const r = disegnaPagina(p, n), g = r.geometria.sicura, e = r.registro;
    verifica(`${p.tema.id}, pagina ${n}: testi nell'area sicura e fuori dalla rilegatura`, e.every(({ area: a }) => a.x >= g.x && a.y >= p.stampa.profonditaRilegatura && a.x1 <= g.x1 && a.y1 <= g.y1));
    const urti = e.flatMap((x, i) => e.slice(i + 1).filter(y => interseca(x.area, y.area).w > .05 && x.riga.tocca(x.x, x.y, y.riga, y.x, y.y)).map(y => x.testo + "/" + y.testo));
    verifica(`${p.tema.id}, pagina ${n}: testi non sovrapposti`, !urti.length, urti.join(" "));
  }
}
print(`${ok} superati, ${no} falliti`); if (no) quit(1);
