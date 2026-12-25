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
// ---- Controlli di prestampa: nessun falso allarme sulle date, e gli errori messi apposta si trovano ----
const temi = elenco.temi.map(f => JSON.parse(readFile(f))), conFoto = new Map(), base = Progetto.nuovo(temi), pixel = [5000, 7000];
for (let m = 1; m < 13; m++) { Object.assign(Progetto.foto(base, m), { hash: "h" + m, nomeFile: `${m}.jpg` }); conFoto.set("h" + m, { pixel, nomeProfilo: "sRGB" }); }
let falsi = []; for (const t of temi) for (const [anno, formato, rilegatura] of [[2027, "a3Verticale", "alto"], [2000, "a4Orizzontale", "sinistra"], [2100, "a4Verticale", "nessuna"]]) { const p = JSON.parse(JSON.stringify(base)); p.temaGlobale = t.id; p.anno = anno; p.formato = formato; p.stampa.rilegatura = rilegatura; p.calendario.patrono.attivo = true; falsi.push(...Prestampa.controlla(p, [...Array(13).keys()], conFoto).map(x => `${t.id} ${anno} ${x.nome}: ${x.messaggio}`)); }
verifica("prestampa senza falsi allarmi in 30 calendari", !falsi.length, falsi.slice(0, 3).join(" | "));
let anni = true; for (let a = 1990; a <= 2100; a++) if (Cal.numero(a, 3, 1) + Prestampa.pasquaGauss(a) - 1 !== Cal.pasqua(a)) anni = false; verifica("Pasqua: i due metodi concordano 1990-2100", anni);
const L = { ottimo: 300, buono: 200, accettabile: 150 }, trova = (cambia, che, gravita, q = base, arch = conFoto, n = 3) => { const r = disegnaPagina(q, n, arch), v = []; cambia(r); Prestampa.analizza(q, n, r, L, (g, m) => v.push([g, m])); verifica("prestampa: " + che, v.some(([g, m]) => g === gravita && m.includes(che)), JSON.stringify(v)); };
trova(r => { r.giorni[4].colonna = (r.giorni[4].colonna + 1) % 7; }, "colonna sbagliata", "errore"); trova(r => { r.giorni[1].festivo = !r.giorni[1].festivo; }, "modo errato: 2", "errore"); trova(r => { r.giorni.pop(); }, "invece di 1–31", "errore"); trova(r => { r.settimane[1].numero++; }, "Numero di settimana errato", "errore");
trova(r => { r.registro[0].area = Rett(100, 5, 20, 5); }, "zona di rilegatura", "errore"); trova(r => { r.registro[0].area = Rett(1, 200, 20, 5); }, "area sicura", "errore"); trova(() => {}, "Immagine mancante: 3.jpg", "errore", base, new Map()); trova(() => {}, "non ha ancora una fotografia", "avviso", Progetto.nuovo(temi));
const piccole = px => new Map([...conFoto.keys()].map(k => [k, { pixel: px, nomeProfilo: null }])); trova(() => {}, "Risoluzione bassa", "errore", base, piccole([600, 800])); trova(() => {}, "solo da lontano", "avviso", base, piccole([1800, 2400])); trova(() => {}, "profilo colore", "nota", base, piccole(pixel)); trova(() => {}, "pochi PPI", "avviso", base, piccole([200, 300]), 0); trova(() => {}, "mancano 12 immagini", "errore", base, new Map(), 0);
// ---- Procedura guidata, spostamenti e stili ----
const sc = Procedura.nuova(2031, "zen"); verifica("procedura: valori di partenza come sul Mac", sc.formato === "a3Verticale" && sc.rilegatura === "alto" && sc.copertina === "griglia" && sc.settimane && !sc.lune); Object.assign(sc, { copertina: "nessuna", stagioni: true, paesi: ["giappone"] }); const pr = Procedura.progetto(sc, temi);
verifica("procedura: progetto", pr.titolo === "Calendario 2031" && pr.temaGlobale === "zen" && Progetto.pagina(pr, 0).inclusa === false && pr.calendario.equinoziSolstizi && pr.calendario.paesiEsteri[0] === "giappone"); verifica("procedura: progetto riapribile", !!Pacchetto.interpreta(JSON.stringify(pr)));
verifica("procedura: foto in ordine naturale", Procedura.immagini(["10.jpg", "2.PNG", ".x.jpg", "1.tiff", "a.txt"].map(name => ({ name }))).map(f => f.name).join() === "1.tiff,2.PNG,10.jpg");
const sp = JSON.parse(JSON.stringify(base)), ordine = () => [...Array(12).keys()].map(i => Progetto.foto(sp, i + 1).hash.slice(1)).join(); Progetto.sposta(sp, 12, 1); verifica("spostare un mese", ordine() === "12,1,2,3,4,5,6,7,8,9,10,11"); Progetto.scambia(sp, 1, 12); verifica("scambiare due mesi", ordine() === "11,1,2,3,4,5,6,7,8,9,10,12");
// ---- Dati di generazione e TIFF ----
const g1 = DatiFoto.cerca([["XMP", '{"c":"una dama","uc":"sfocato","seed":42,"model":"x","sampler":"Euler","steps":20,"scale":4.5,"size":"768x1024"}']]); verifica("dati di generazione JSON", g1?.prompt === "una dama" && g1.promptNegativo === "sfocato" && g1.seed === "42" && g1.guida === "4.5" && g1.origine === "XMP");
const g2 = DatiFoto.cerca([["PNG parameters", "una dama, luce\nNegative prompt: sfocato\nSteps: 20, Sampler: Euler, CFG scale: 7, Seed: 5, Size: 10x20, Model: y"]]); verifica("dati di generazione in testo", g2?.prompt === "una dama, luce" && g2.modello === "y" && g2.passi === "20" && g2.dimensione === "10x20"); verifica("testo qualunque non è un dato di generazione", DatiFoto.cerca([["PNG Comment", "Foto delle vacanze"]]) === null);
// Un TIFF scritto qui, a strisce o a riquadri, nei due ordini dei byte, a piani separati, con la sottrazione fra pixel vicini.
function faiTiff(le, { w, h, bit, piani = false, riquadri = false, predittore = 1, orienta = 1 }, val) {
  const B = bit / 8, tw = riquadri ? 16 : w, th = riquadri ? 16 : 5, pezzi = [], cn = piani ? 1 : 3, scrivi = (o, v) => { if (B === 1) o.push(v & 255); else le ? o.push(v & 255, v >> 8 & 255) : o.push(v >> 8 & 255, v & 255); };
  for (let piano = 0; piano < (piani ? 3 : 1); piano++) for (let y0 = 0; y0 < h; y0 += th) for (let x0 = 0; x0 < w; x0 += tw) { const o = []; for (let y = y0; y < (riquadri ? y0 + th : Math.min(h, y0 + th)); y++) for (let x = x0; x < x0 + tw; x++) for (let c = 0; c < cn; c++) { const q = X => X < w && y < h ? val(X, y, piani ? piano : c) : 0; scrivi(o, predittore === 2 && x > x0 ? q(x) - q(x - 1) + 65536 : q(x)); } pezzi.push(o); }
  const T = [[256, 4, [w]], [257, 4, [h]], [258, 3, [bit, bit, bit]], [259, 3, [1]], [262, 3, [2]], [riquadri ? 324 : 273, 4, null], [274, 3, [orienta]], [277, 3, [3]], ...(riquadri ? [[322, 4, [tw]], [323, 4, [th]]] : [[278, 4, [th]]]), [riquadri ? 325 : 279, 4, pezzi.map(x => x.length)], [284, 3, [piani ? 2 : 1]], [317, 3, [predittore]]].sort((a, b) => a[0] - b[0]);
  let fine = 8 + 2 + T.length * 12 + 4; const dove = pezzi.map(x => { const o = fine; fine += x.length; return o; }), b = new Uint8Array(fine + 4000), v = new DataView(b.buffer); pezzi.forEach((x, i) => b.set(x, dove[i])); b.set(le ? [0x49, 0x49] : [0x4d, 0x4d]); v.setUint16(2, 42, le); v.setUint32(4, 8, le); v.setUint16(8, T.length, le);
  T.forEach(([t, tipo, d], i) => { d ??= dove; const e = 10 + i * 12, l = tipo === 3 ? 2 : 4; v.setUint16(e, t, le); v.setUint16(e + 2, tipo, le); v.setUint32(e + 4, d.length, le); let o = e + 8; if (d.length * l > 4) { v.setUint32(o, fine, le); o = fine; fine += d.length * l; } d.forEach((x, k) => l === 2 ? v.setUint16(o + k * 2, x, le) : v.setUint32(o + k * 4, x, le)); }); return b;
}
(async () => {
  for (const le of [true, false]) for (const bit of [8, 16]) for (const o of [{}, { riquadri: true }, { piani: true }, { predittore: 2 }, { riquadri: true, predittore: 2 }]) {
    const max = bit === 8 ? 256 : 65536, w = 21, h = 18, val = (x, y, c) => (x * 977 + y * 3571 + c * 13331) % max, t = await Tiff.leggi(faiTiff(le, { w, h, bit, ...o }, val), null); let bene = t.w === w && t.h === h && t.bit === bit;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const i = ((y * w + x) * 3 + c) * bit / 8, q = bit === 8 ? t.dati[i] : t.dati[i] << 8 | t.dati[i + 1]; if (q !== val(x, y, c)) bene = false; } verifica(`TIFF ${le ? "II" : "MM"} ${bit} bit ${JSON.stringify(o)}`, bene);
  }
  const t = await Tiff.leggi(faiTiff(true, { w: 4, h: 3, bit: 8, orienta: 6 }, (x, y, c) => c ? 0 : y * 10 + x), null); verifica("TIFF ruotato", t.w === 3 && t.h === 4 && t.dati[0] === 20 && t.dati[6] === 0); let rotto = false; try { await Tiff.leggi(faiTiff(true, { w: 40, h: 40, bit: 8 }, () => 1).subarray(0, 900), null); } catch { rotto = true; } verifica("TIFF incompleto rifiutato", rotto);
})().catch(e => { no++; print("  NO  " + e); }).then(() => { print(`${ok} superati, ${no} falliti`); if (no) quit(1); });
