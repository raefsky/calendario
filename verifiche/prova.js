// Verifiche senza browser: jsc src/01… src/05… verifiche/prova.js -- <ingresso.json>
globalThis.crypto ??= { getRandomValues: a => a }; // jsc non ce l'ha
let ok = 0, no = 0;
const verifica = (n, c, d = "") => { c ? ok++ : no++; if (!c) print("  NO  " + n + " " + d); };
const bin = p => { const x = readFile(p, "binary"); return new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x); };
const elenco = JSON.parse(readFile(arguments[0]));
verifica("Pasqua", [[2024, 3, 31], [2027, 3, 28], [2038, 4, 25], [2285, 3, 22]].every(([a, m, g]) => Cal.pasqua(a) === Cal.numero(a, m, g)));
let date = true;
for (let n = Cal.numero(1990, 1, 1); n < Cal.numero(2101, 1, 1); n++) { const d = Cal.data(n), o = new Date(n * 864e5); if (d.anno !== o.getUTCFullYear() || d.mese !== o.getUTCMonth() + 1 || d.giorno !== o.getUTCDate() || Cal.giornoSettimana(n) % 7 !== o.getUTCDay()) date = false; }
verifica("date e giorni della settimana 1990-2100", date);
verifica("settimane ISO", [[2027, 1, 1, 53], [2027, 1, 4, 1], [2026, 12, 31, 53], [2024, 12, 30, 1]].every(([a, m, g, s]) => Cal.settimanaISO(Cal.numero(a, m, g)).settimana === s));
const giorno = (p, a, m, g) => Estere.giorni(p, a).has(Cal.numero(a, m, g));
verifica("Capodanno cinese", [[2024, 2, 10], [2025, 1, 29], [2026, 2, 17], [2027, 2, 6], [2028, 1, 26], [2033, 1, 31], [2034, 2, 19]].every(([a, m, g]) => giorno("cina", a, m, g)));
verifica("fasi lunari e stagioni 2027", [[2, 6, 0], [2, 21, 2], [3, 20, 4], [6, 21, 5], [9, 23, 6], [12, 22, 7]].every(([m, g, f]) => (Astro.perGiorno(2027, true, true).get(Cal.numero(2027, m, g)) || []).includes(f)));
for (const f of elenco.font) Libreria.aggiungi(bin(f));
for (const f of elenco.temi) {
  const p = Progetto.nuovo([JSON.parse(readFile(f))]), id = p.temaGlobale;
  for (const titolo of ["Calendario 2027", "Le principesse e le regine della storia, dodici ritratti", "Le ".repeat(46)]) for (let n = 0; n <= (titolo[0] === "L" ? 0 : 12); n++) {
    p.titolo = titolo; const r = disegnaPagina(p, n, new Map()), g = r.geometria.sicura, e = r.registro;
    verifica(`${id}, pagina ${n}: testi nell'area sicura e fuori dalla rilegatura`, e.every(({ area: a }) => a.x >= g.x && a.y >= p.stampa.profonditaRilegatura && a.x1 <= g.x1 && a.y1 <= g.y1));
    const urti = e.flatMap((x, i) => e.slice(i + 1).filter(y => interseca(x.area, y.area).w > .05 && x.riga.tocca(x.x, x.y, y.riga, y.x, y.y)).map(y => x.testo + "/" + y.testo));
    verifica(`${id}, pagina ${n}: testi non sovrapposti`, !urti.length, urti.join(" "));
  }
}
print(`${ok} superati, ${no} falliti`); if (no) quit(1);
