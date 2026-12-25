// Il motore: trasforma pagina e tema in un elenco di comandi di disegno, in millimetri (origine in alto a sinistra
// del formato finito). Lo stesso elenco va allo schermo e al PDF. Ricalca Motore.swift della versione Mac.
const K = 72 / 25.4; // punti per millimetro
const mm = pt => pt / K;

const Libreria = {
  caratteri: [],
  aggiungi(bytes) { this.caratteri.push(new Font.Carattere(bytes)); },
  istanza(st, corpo) {
    const fam = this.caratteri.filter(c => c.famiglia === st.famiglia);
    if (!fam.length) return this.istanza({ ...st, famiglia: "EB Garamond" }, corpo);
    let c = fam.filter(x => x.corsivo === !!st.corsivo); if (!c.length) c = fam;
    const peso = st.peso ?? 400, v = c.find(x => x.assi.length);
    if (v) return v.istanza({ opsz: corpo, wght: peso, ...(st.assi || {}) });
    return c.reduce((a, b) => Math.abs(b.classePeso - peso) < Math.abs(a.classePeso - peso) ? b : a).istanza({});
  }
};

const Rett = (x, y, w, h) => ({ x, y, w, h, get x1() { return this.x + this.w; }, get y1() { return this.y + this.h; } });
const rientra = (r, d) => Rett(r.x + d, r.y + d, r.w - 2 * d, r.h - 2 * d);
const interseca = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), X = Math.min(a.x1, b.x1), Y = Math.min(a.y1, b.y1); return X > x && Y > y ? Rett(x, y, X - x, Y - y) : Rett(0, 0, 0, 0); };

class Riga {
  constructor(testo, st, colore, scala, corpoForzato, alfa = 1) {
    this.testo = st.maiuscolo ? testo.toLocaleUpperCase("it") : testo;
    this.corpo = corpoForzato ?? st.corpo * scala; this.colore = colore; this.alfa = alfa;
    this.ist = Libreria.istanza(st, this.corpo);
    const fz = []; if (st.cifreTabellari ?? true) fz.push("tnum"); if (st.cifreAllineate) fz.push("lnum"); if (st.maiuscoletto) fz.push("smcp");
    const c = this.ist.componi(this.testo, st.tracking ?? 0, fz), f = this.ist.f;
    this.u = this.corpo / f.upem / K;            // mm per unità del font
    this.glifi = c.glifi; this.larghezza = Math.max(0, c.larghezza * this.u);
    this.discendente = f.discendente * this.u; this.altezzaMaiuscole = f.altezzaMaiuscole * this.u;
  }
  // Contorno realmente inchiostrato con linea di base in (x, y).
  // involucro = true conta anche i punti di controllo delle curve, come fa Core Text (serve solo per i confronti).
  ingombro(x, y, involucro = false) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const P = (px, py) => { a = Math.min(a, px); c = Math.max(c, px); b = Math.min(b, py); d = Math.max(d, py); };
    for (const g of this.glifi) for (const q of this.ist.glifo(g.g).contorni) {
      let ux = 0, uy = 0;
      if (involucro) { q.forEach(p => P(g.x + p.x, p.y)); continue; }
      Font.percorri(q, (x, y) => { P(g.x + x, y); ux = x; uy = y; }, (x, y) => { P(g.x + x, y); ux = x; uy = y; }, (cx, cy, x, y) => {
        for (const t of [(ux - cx) / (ux - 2 * cx + x), (uy - cy) / (uy - 2 * cy + y)]) if (t > 0 && t < 1) { const s = 1 - t; P(g.x + s * s * ux + 2 * s * t * cx + t * t * x, s * s * uy + 2 * s * t * cy + t * t * y); }
        P(g.x + x, y); ux = x; uy = y;
      });
    }
    return c < a ? Rett(x, y, 0, 0) : Rett(x + a * this.u, y - d * this.u, (c - a) * this.u, (d - b) * this.u);
  }
  // Vero se un glifo di questa riga tocca un glifo dell'altra (rettangoli dei singoli glifi).
  tocca(x, y, altra, X, Y) {
    const box = (r, x, y) => r.glifi.map(g => { const t = Object.create(r); t.glifi = [g]; return t.ingombro(x, y); }).filter(b => b.w > 0), B = box(altra, X, Y);
    return box(this, x, y).some(a => B.some(b => { const i = interseca(a, b); return i.w > .05 && i.h > .05; }));
  }
  xIn(x0, w, a) { return a === "sinistra" ? x0 : a === "centro" ? x0 + (w - this.larghezza) / 2 : x0 + w - this.larghezza; }
}

const Formati = { a3Verticale: ["A3 verticale", 297, 420], a3Orizzontale: ["A3 orizzontale", 420, 297], a4Verticale: ["A4 verticale", 210, 297], a4Orizzontale: ["A4 orizzontale", 297, 210] };

function geometria(p) {
  const [, W, H] = Formati[p.formato], s = p.stampa, finita = Rett(0, 0, W, H), sicura = rientra(finita, s.areaSicura);
  let testo = sicura;
  if (s.rilegatura === "alto") { const y = Math.max(sicura.y, s.profonditaRilegatura + 4); testo = Rett(sicura.x, y, sicura.w, sicura.y1 - y); }
  if (s.rilegatura === "sinistra") { const x = Math.max(sicura.x, s.profonditaRilegatura + 4); testo = Rett(x, sicura.y, sicura.x1 - x, sicura.h); }
  const l = s.profonditaRilegatura, zona = s.rilegatura === "alto" ? Rett(0, 0, W, l) : s.rilegatura === "sinistra" ? Rett(0, 0, l, H) : null;
  return { finita, conAbbondanza: rientra(finita, -s.abbondanza), sicura, testo, zona, scala: Math.min(W, H) / 297 };
}

// Inquadratura non distruttiva: centro e zoom rispetto al riempimento dell'area.
const Inq = {
  massimo: 6,
  minimo(a, px) { const x = a.w / px[0], y = a.h / px[1]; return Math.min(1, Math.min(x, y) / Math.max(x, y)); },
  limita(z, a, px) { return Math.min(Math.max(z, this.minimo(a, px)), this.massimo); },
  scala(a, px, z) { return Math.max(a.w / px[0], a.h / px[1]) * this.limita(z, a, px); },
  rettangolo(a, px, r) {
    const s = this.scala(a, px, r.zoom), w = px[0] * s, h = px[1] * s;
    const entro = (v, lo, dim, d) => Math.min(Math.max(lo, lo + dim - d), Math.max(Math.min(lo, lo + dim - d), v));
    return Rett(entro(a.x + a.w / 2 - r.centroX * w, a.x, a.w, w), entro(a.y + a.h / 2 - r.centroY * h, a.y, a.h, h), w, h);
  },
  normalizza(a, px, r) { const q = this.rettangolo(a, px, r); return { zoom: this.limita(r.zoom, a, px), centroX: (a.x + a.w / 2 - q.x) / q.w, centroY: (a.y + a.h / 2 - q.y) / q.h }; },
  ppi(a, px, z) { return 25.4 / this.scala(a, px, z); }
};

// Il progetto è lo stesso oggetto che la versione Mac salva in manifest.json: qui si legge e si modifica senza convertirlo.
const Progetto = {
  schema: 1,
  nuovo(temi) {
    const id = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("").toUpperCase(); };
    const pagina = tipo => ({ id: id(), tipo, didascalia: "", inclusa: true, foto: [{ ritaglio: { centroX: .5, centroY: .5, zoom: 1 } }] });
    return {
      schemaVersion: 1, titolo: "Calendario 2027", anno: 2027, formato: "a3Verticale",
      stampa: { abbondanza: 3, areaSicura: 10, rilegatura: "alto", profonditaRilegatura: 18, foroAppendino: true, diametroForo: 8 },
      calendario: { patrono: { attivo: false, mese: 6, giorno: 29, nome: "Santi Pietro e Paolo" }, paesiEsteri: [], fasiLunari: false, equinoziSolstizi: false },
      mostraSettimane: true, giorniAdiacenti: "attenua", crediti: "", soglie: { ottimo: 300, buono: 200, accettabile: 150 },
      opzioniCollage: { disposizione: "griglia", mesePrincipale: 1, spazio: 3, etichette: true },
      temaGlobale: temi[0].id, temi: JSON.parse(JSON.stringify(temi)), pagine: [pagina({ copertina: {} }), ...Array.from({ length: 12 }, (_, i) => pagina({ mese: { _0: i + 1 } }))]
    };
  },
  // Pagina n: 0 = copertina, 1…12 = mesi.
  pagina(p, n) { return p.pagine.find(x => n ? x.tipo.mese?._0 === n : x.tipo.copertina); },
  foto(p, n) { return this.pagina(p, n).foto[0]; },
  tema(p, pg) { return p.temi.find(t => t.id === pg.temaID) || p.temi.find(t => t.id === p.temaGlobale) || p.temi[0]; },
  collage(p) { return p.opzioniCollage ??= { disposizione: "griglia", mesePrincipale: 1, spazio: 3, etichette: true }; },
  // Foto e didascalia si spostano insieme; stile e layout restano al mese.
  sposta(p, da, a) {
    const pg = Array.from({ length: 12 }, (_, i) => this.pagina(p, i + 1)), seq = pg.map(x => [x.foto, x.didascalia]); seq.splice(a - 1, 0, ...seq.splice(da - 1, 1));
    pg.forEach((x, i) => { [x.foto, x.didascalia] = seq[i]; });
  },
  scambia(p, a, b) { const x = this.pagina(p, a), y = this.pagina(p, b); for (const k of ["foto", "didascalia"]) [x[k], y[k]] = [y[k], x[k]]; },
  // Riporta uno stile ai valori di partenza, conservando il nome di quelli personali.
  ripristina(p, id, originali) {
    const i = p.temi.findIndex(t => t.id === id), t = p.temi[i], o = originali.find(x => x.id === (t.origine ?? id)); if (!o) return false;
    const n = JSON.parse(JSON.stringify(o)); n.id = id; if (t.origine) { n.origine = t.origine; n.nome = t.nome; } p.temi[i] = n; return true;
  },
  immagini(p) { return p.pagine.flatMap(x => [...x.foto, ...(x.sfondo ? [x.sfondo] : [])]).filter(f => f.hash); }
};

// Collage della copertina: per ogni mese il rettangolo della sua foto.
function celleCollage(a, c, orizzontale, spazio, etichetta) {
  const mosaico = c.disposizione === "mosaico", [nc, nr] = mosaico ? [5, 3] : orizzontale ? [6, 2] : [4, 3], passo = spazio + etichetta;
  const w = (a.w - spazio * (nc - 1)) / nc, h = (a.h - passo * (nr - 1) - etichetta) / nr;
  const cella = (x, y, n = 1) => Rett(a.x + x * (w + spazio), a.y + y * (h + passo), w * n + spazio * (n - 1), h * n + passo * (n - 1));
  if (!mosaico) return Array.from({ length: 12 }, (_, i) => [i + 1, cella(i % nc, Math.floor(i / nc))]);
  const altri = Array.from({ length: 12 }, (_, i) => i + 1).filter(m => m !== c.mesePrincipale), out = [[c.mesePrincipale, cella(0, 0, 2)]];
  for (let y = 0; y < nr; y++) for (let x = 0; x < nc; x++) if (!(y < 2 && x < 2) && altri.length) out.push([altri.shift(), cella(x, y)]);
  return out;
}

function aree(p, c, layout) {
  const g = geometria(p), s = g.scala, W = g.finita.w, H = g.finita.h, b = p.stampa.abbondanza, T = p.crediti ? Rett(g.testo.x, g.testo.y, g.testo.w, g.testo.h - 9 * g.scala) : g.testo;
  const marg = Math.max(c.margine * s, p.stampa.areaSicura), q = Math.min(Math.max(c.proporzioneFoto, .3), .85);
  if (layout === "A") {
    const alto = Math.max(marg, T.y), sx = Math.max(marg, T.x);
    const foto = c.fotoAlVivo ? Rett(-b, -b, W + 2 * b, H * q + b) : Rett(sx, alto, W - sx - marg, H * q - alto);
    const y0 = foto.y1 + 13 * s;
    return { foto, blocco: Rett(sx, y0, Math.min(W - marg, T.x1) - sx, Math.min(H - marg, T.y1) - y0) };
  }
  if (layout === "B") {
    const o = W > H, pw = o ? W * .36 : W * .5, ph = o ? H * .55 : H * .31;
    const px = c.allineamento === "sinistra" ? marg : c.allineamento === "centro" ? (W - pw) / 2 : W - marg - pw;
    const pannello = Rett(px, H - marg - ph, pw, ph);
    return { foto: g.conAbbondanza, pannello, blocco: interseca(rientra(pannello, 11 * s), T) };
  }
  const sin = c.allineamento !== "destra", fw = W * q, alto = Math.max(marg, T.y);
  const foto = c.fotoAlVivo ? Rett(sin ? -b : W - fw, -b, fw + b, H + 2 * b)
    : Rett(sin ? Math.max(marg, T.x) : W - fw, alto, sin ? fw - Math.max(marg, T.x) : fw - marg, H - alto - marg);
  const x0 = sin ? fw + 14 * s : Math.max(marg, T.x), x1 = sin ? Math.min(W - marg, T.x1) : W - fw - 14 * s;
  return { foto, blocco: Rett(x0, alto, x1 - x0, Math.min(H - marg, T.y1) - alto) };
}

// Area della foto principale (mm), limitata alla pagina con abbondanza; null per la copertina.
function areaFoto(p, n) { const pg = Progetto.pagina(p, n), c = Progetto.tema(p, pg).composizione; return n ? interseca(aree(p, c, pg.layout || c.layout).foto, geometria(p).conAbbondanza) : null; }

// Proporzioni e pixel consigliati per generare o scattare una foto adatta all'area.
function guidaFoto(a) {
  const r = a.w / a.h, h0 = Math.sqrt(2.8e6 / r), px = (v, ppi) => Math.ceil(v / 25.4 * ppi), m64 = v => Math.max(64, Math.round(v / 64) * 64), w = m64(h0 * r), h = m64(h0), R2 = Math.SQRT2;
  const noti = [["1:1", 1], ["4:5", .8], ["5:7", 5 / 7], ["2:3", 2 / 3], ["3:4", .75], ["1:√2", 1 / R2], ["5:4", 1.25], ["7:5", 1.4], ["3:2", 1.5], ["4:3", 4 / 3], ["√2:1", R2], ["16:9", 16 / 9]].sort((x, y) => Math.abs(x[1] - r) - Math.abs(y[1] - r))[0];
  return { rapporto: Math.abs(noti[1] - r) / r < .015 ? "circa " + noti[0] : r.toFixed(3).replace(".", ",") + " : 1", px300: [px(a.w, 300), px(a.h, 300)], px200: [px(a.w, 200), px(a.h, 200)], consigliata: [w, h], ppi: w / (a.w / 25.4) };
}

// Disegna la pagina n del progetto. `archivio` è una Map hash → foto letta da Immagini.leggi.
// Restituisce { comandi, registro, geometria, areaFoto } più ciò che serve ai controlli: foto, giorni e settimane disegnati.
// etichette = false toglie le misure scritte nel segnaposto (miniature).
function disegnaPagina(p, n, archivio, etichette = true) {
  const pag = Progetto.pagina(p, n), { colori: col, tipografia: tip, composizione: comp } = Progetto.tema(p, pag);
  const g = geometria(p), s = g.scala, layout = pag.layout || comp.layout;
  const comandi = [], registro = [], fotografie = [], giorni = [], settimane = [];
  const rett = (r, c) => comandi.push({ t: "rett", r, c });
  const linea = (x0, y0, x1, y1, pt) => comandi.push({ t: "linea", x0, y0, x1, y1, w: mm(pt), c: col.filetti });
  const cornice = (r, pt) => comandi.push({ t: "cornice", r, w: mm(pt), c: col.filetti });
  const R = (t, st, c, corpo, alfa) => new Riga(t, st, c, s, corpo, alfa);
  const scrivi = (r, x, y) => { comandi.push({ t: "testo", riga: r, x, y }); registro.push({ testo: r.testo, area: r.ingombro(x, y), riga: r, x, y }); };

  rett(g.conAbbondanza, col.carta);
  function fotografia(area, f, ritaglio, tipo = "foto") {
    const foto = f?.hash && archivio.get(f.hash), dati = { tipo, file: f?.nomeFile || "senza nome", assente: !f?.hash, mancante: !!f?.hash && !foto, illeggibile: !!f?.hash && foto === null }; fotografie.push(dati);
    if (foto) { dati.ppi = Inq.ppi(area, foto.pixel, ritaglio.zoom); dati.senzaProfilo = !foto.nomeProfilo; return comandi.push({ t: "foto", area, dove: Inq.rettangolo(area, foto.pixel, ritaglio), foto, hash: f.hash }); }
    rett(area, col.segnaposto);
    if (!f?.hash) {
      if (tipo !== "foto" || !etichette) return;
      const lin = i => parseInt(col.segnaposto.slice(i, i + 2), 16) / 255, chiaro = .2126 * lin(1) + .7152 * lin(3) + .0722 * lin(5) < .45, st = { ...tip.secondario, corsivo: false, maiuscolo: false };
      const v = interseca(area, g.finita), it = x => String(x).replace(/\B(?=(\d{3})+$)/g, "."), px = x => it(Math.ceil(x / 25.4 * 300));
      [`Fotografia · ${Cal.mesi[n - 1]}`, `${area.w.toFixed(0)} × ${area.h.toFixed(0)} mm con abbondanza`, `${px(area.w)} × ${px(area.h)} px a 300 PPI`].forEach((t, i) => {
        const r = R(t, st, chiaro ? "#FFFFFF" : "#000000", undefined, chiaro ? .62 : .5); comandi.push({ t: "testo", riga: r, x: r.xIn(v.x, v.w, "centro"), y: v.y + v.h / 2 + (i - 1) * 4.2 * s }); });
      return;
    }
    const v = interseca(area, g.finita), st = { ...tip.secondario, corsivo: false, maiuscolo: false };
    [archivio.get(f.hash) === null ? "Formato non leggibile qui" : "Immagine mancante", f.nomeFile || ""].forEach((t, i) => { const r = R(t, st, "#9E1F1A"); comandi.push({ t: "testo", riga: r, x: r.xIn(v.x, v.w, "centro"), y: v.y + v.h / 2 + i * 4.2 * s }); });
  }
  const crediti = () => { if (p.crediti) { const r = R(p.crediti, tip.secondario, col.secondario); scrivi(r, r.xIn(g.testo.x, g.testo.w, comp.allineamento === "centro" ? "centro" : "sinistra"), g.testo.y1 - r.discendente); } };
  if (pag.sfondo?.hash) fotografia(g.conAbbondanza, pag.sfondo, pag.sfondo.ritaglio, "sfondo");
  if (n === 0) { copertina(); crediti(); return { comandi, registro, fotografie, giorni, settimane, geometria: g, areaFoto: null }; }

  const a = aree(p, comp, layout), opz = p.calendario || {}, gr = Cal.griglia(p.anno, n, opz), area = interseca(a.foto, g.conAbbondanza);
  fotografia(area, pag.foto[0], pag.foto[0]?.ritaglio);
  if (a.pannello) { rett(a.pannello, col.pannello); if (comp.ornamento === "doppioFiletto") { cornice(rientra(a.pannello, 3.2 * s), .5); cornice(rientra(a.pannello, 4.4 * s), .25); } }

  const all = comp.allineamento, elenco = comp.elencoFestivita ? gr.festivita.map(f => R(f.giorno + "\u2002" + f.nome, tip.secondario, col.secondario)) : [];
  if (pag.didascalia) elenco.push(R(pag.didascalia, { ...tip.secondario, corsivo: true }, col.secondario));
  const nRighe = comp.righeFisse ? Math.max(6, gr.righe.length) : gr.righe.length;
  const colSett = w => p.mostraSettimane ? w * .075 : 0, inter = 3.6 * s;
  if (layout === "A" && all !== "centro") {
    const r = a.blocco, gw = r.w * .58, tw = r.w - gw - 12 * s, sin = all === "sinistra", tx = sin ? r.x : r.x + gw + 12 * s, al = sin ? "sinistra" : "destra";
    titolo(tx, r.y, tw, al);
    const ch = Math.max(4, Math.min(r.h / (nRighe + .85), (gw - colSett(gw)) / 7 * .78));
    griglia(sin ? r.x1 - gw : r.x, r.y, gw, ch);
    let y = r.y + ch * (nRighe + .85) - Math.max(0, elenco.length - 1) * inter - ch * .3;
    for (const e of elenco) { scrivi(e, e.xIn(tx, tw, al), y); y += inter; }
  } else {
    const r = a.blocco, al = all === "centro" ? "centro" : "sinistra", hT = titolo(r.x, r.y, r.w, al);
    const hE = elenco.length ? elenco.length * inter + 3 * s : 0, gw = Math.min(r.w, layout === "A" ? 168 * s : Infinity);
    const gx = al === "centro" ? r.x + r.w / 2 - gw / 2 : r.x;
    const ch = Math.max(4, Math.min((r.h - hT - 10 * s - hE) / (nRighe + .85), (gw - colSett(gw)) / 7 * .78)), hG = ch * (nRighe + .85), gy = r.y1 - hE - hG;
    griglia(gx, gy, gw, ch);
    let y = gy + hG + 3 * s + inter * .6;
    for (const e of elenco) { scrivi(e, e.xIn(gx, gw, al), y); y += inter; }
  }
  crediti();
  return { comandi, registro, fotografie, giorni, settimane, geometria: g, areaFoto: area };

  function copertina() {
    const T = g.testo, W = g.finita.w, H = g.finita.h, marg = Math.max(comp.margine * s, p.stampa.areaSicura), c = Progetto.collage(p);
    const x0 = Math.max(marg, T.x), y0 = Math.max(marg, T.y), w = W - marg - x0, h = (W > H ? .62 : .66) * H - y0, al = comp.allineamento === "centro" ? "centro" : "sinistra";
    for (const [m, r] of celleCollage(Rett(x0, y0, w, h), c, W > H, c.spazio * s, c.etichette ? 7 * s : 0)) {
      const q = Progetto.foto(p, m), pf = q?.puntoFocale; fotografia(r, q, pf?.length === 2 ? { centroX: pf[0], centroY: pf[1], zoom: 1 } : { ...q?.ritaglio, zoom: 1 }, "collage");
      if (c.etichette) { const e = R(Cal.mesi[m - 1], tip.secondario, col.secondario); scrivi(e, e.xIn(r.x, r.w, al), r.y1 + 4.2 * s); }
    }
    const st = { ...tip.mese, corpo: tip.mese.corpo * 1.5 }; let rA = R(String(p.anno), st, col.inchiostro);
    if (rA.larghezza > w) rA = R(String(p.anno), st, col.inchiostro, st.corpo * s * w / rA.larghezza);
    const base = y0 + h + 22 * s + rA.altezzaMaiuscole; scrivi(rA, rA.xIn(x0, w, al), base);
    let rT = R(p.titolo || " ", tip.anno, col.accento); for (let i = 0; i < 5 && rT.larghezza > w; i++) rT = R(p.titolo, tip.anno, col.accento, rT.corpo * w / rT.larghezza);
    // Se il titolo toccherebbe le cifre che scendono sotto la riga (il 7 di Cormorant), va appena più in basso.
    const xA = rA.xIn(x0, w, al), xT = rT.xIn(x0, w, al); let bT = base + 12 * s + rT.altezzaMaiuscole;
    if (rT.tocca(xT, bT, rA, xA, base)) bT = rA.ingombro(xA, base).y1 + 4 * s + rT.altezzaMaiuscole;
    scrivi(rT, xT, bT);
  }

  function titolo(x, y, w, al) {
    const B = layout === "B", nome = Cal.mesi[n - 1], anno = String(p.anno), cM = tip.mese.corpo * s * (B ? .66 : 1);
    let rM = R(nome, tip.mese, col.inchiostro, cM), rA = R(anno, tip.anno, col.accento, tip.anno.corpo * s * (B ? .8 : 1)), h, sx, lt;
    if (comp.disposizioneTitolo === "affiancato") {
      const sp = 5 * s;
      if (rM.larghezza + sp + rA.larghezza > w) { const f = (w - sp) / (rM.larghezza + rA.larghezza) * .98; rM = R(nome, tip.mese, col.inchiostro, rM.corpo * f); rA = R(anno, tip.anno, col.accento, rA.corpo * f); }
      lt = rM.larghezza + sp + rA.larghezza; sx = al === "sinistra" ? x : al === "centro" ? x + (w - lt) / 2 : x + w - lt;
      const base = y + rM.altezzaMaiuscole; scrivi(rM, sx, base); scrivi(rA, sx + rM.larghezza + sp, base);
      h = rM.altezzaMaiuscole + rM.discendente;
    } else {
      const grande = comp.disposizioneTitolo === "annoGrande";
      if (rM.larghezza > w) rM = R(nome, tip.mese, col.inchiostro, cM * w / rM.larghezza * .98);
      if (grande) rA = R(anno, tip.anno, col.accento, tip.anno.corpo * 2.6 * s);
      if (rA.larghezza > w) rA = R(anno, tip.anno, col.accento, rA.corpo * w / rA.larghezza * .98);
      const bA = y + rA.altezzaMaiuscole, xa = rA.xIn(x, w, al); scrivi(rA, xa, bA);
      if (comp.ornamento === "doppioFiletto") { const ym = bA - rA.altezzaMaiuscole / 2, l = 16 * s, d = 5 * s; linea(xa - d - l, ym, xa - d, ym, .4); linea(xa + rA.larghezza + d, ym, xa + rA.larghezza + d + l, ym, .4); }
      const bM = bA + (grande ? 5 : 7) * s + rM.altezzaMaiuscole, xm = rM.xIn(x, w, al); scrivi(rM, xm, bM);
      h = bM - y + rM.discendente * .6; sx = Math.min(xa, xm); lt = Math.max(rM.larghezza, rA.larghezza);
    }
    if (comp.ornamento === "filetto") {
      const l = Math.min(22 * s, w), yl = y + h + 4 * s, x0 = al === "sinistra" ? sx : al === "centro" ? sx + (lt - l) / 2 : sx + lt - l;
      linea(x0, yl, x0 + l, yl, .5); h += 4 * s;
    }
    return h;
  }

  function griglia(x, y, w, ch) {
    const cs = colSett(w), cw = (w - cs) / 7, hT = ch * .85, pad = cw * .16, aN = comp.allineamentoNumeri, et = comp.etichetteGiorni === "iniziali" ? Cal.iniziali : Cal.abbreviati;
    // I numeri non devono mai toccarsi né uscire dalla casella.
    const prova = R("28", tip.numeriFestivi, col.inchiostro);
    const fN = Math.min(1, (cw - 2 * pad) * .98 / Math.max(prova.larghezza, .01), ch * .46 / Math.max(prova.altezzaMaiuscole, .01));
    const fE = Math.min(1, (cw - pad) / Math.max(...et.map(e => R(e, tip.giorniSettimana, col.secondario).larghezza), .01));
    et.forEach((e, i) => { const r = R(e, tip.giorniSettimana, i === 6 ? col.festivo : col.secondario, tip.giorniSettimana.corpo * s * fE); scrivi(r, r.xIn(x + cs + i * cw + pad, cw - 2 * pad, aN), y + hT * .5); });
    if (comp.filettiGriglia) linea(x, y + hT * .78, x + w, y + hT * .78, .35);
    const num = (t, st) => R(t, st, col.inchiostro, st.corpo * s * fN), astro = opz.fasiLunari || opz.equinoziSolstizi ? Astro.perGiorno(p.anno, !!opz.fasiLunari, !!opz.equinoziSolstizi) : new Map();
    const hN = R("0", tip.numeri, col.inchiostro, tip.numeri.corpo * s * fN).altezzaMaiuscole;
    // Il simbolo della luna sta a lato del numero se c'è posto accanto al più largo, altrimenti sotto: uguale in tutta la griglia.
    const dL = hN * .5, largo = Math.max(num("28", tip.numeriFestivi).larghezza, num("28", tip.numeri).larghezza), diLato = (aN === "centro" ? (cw - largo) / 2 - pad * .5 : cw - 1.5 * pad - largo) >= dL * 1.7;
    const luna = (f, x, y, d) => { const r = Rett(x, y, d, d); comandi.push({ t: "luna", fase: f, r, w: mm(.4), c: col.secondario }); registro.push({ testo: Astro.nomi[f], area: r }); };
    gr.righe.forEach((riga, ri) => {
      const top = y + hT + ri * ch, base = top + (ch + hN) / 2 - ch * .08;
      if (p.mostraSettimane) { scrivi(R(String(riga.settimana), tip.settimane, col.secondario), x, base); settimane.push({ numero: riga.settimana, lunedi: riga.caselle[0].n }); }
      riga.caselle.forEach((c, ci) => {
        if (!c.delMese && p.giorniAdiacenti === "nascondi") return;
        const st = c.delMese && c.festivo ? tip.numeriFestivi : tip.numeri;
        const r = R(String(c.giorno), st, !c.delMese ? col.secondario : c.festivo ? col.festivo : col.inchiostro, st.corpo * s * fN, c.delMese || p.giorniAdiacenti === "mostra" ? 1 : .42);
        const cx = x + cs + ci * cw, xx = r.xIn(cx + pad, cw - 2 * pad, aN); scrivi(r, xx, base); if (!c.delMese) return;
        giorni.push({ n: c.n, giorno: c.giorno, mese: c.mese, anno: c.anno, colonna: ci, festivo: c.festivo });
        const fen = astro.get(c.n) || [], fL = fen.find(f => f < 4), fS = fen.find(f => f > 3), note = [...c.estere]; let sotto = false;
        if (fL !== undefined) {
          const dist = dL * .55, y = base - (hN + dL) / 2;
          if (diLato && aN === "destra" && xx - (cx + pad * .5) >= dL + dist) luna(fL, xx - dist - dL, y, dL);
          else if (diLato && aN !== "destra" && cx + cw - pad * .5 - (xx + r.larghezza) >= dL + dist) luna(fL, xx + r.larghezza + dist, y, dL);
          else sotto = true;
        }
        if (fS !== undefined) note.push(fS % 2 ? "solstizio" : "equinozio");
        if (!note.length && !sotto) return;
        const sn = { ...tip.settimane, corpo: tip.settimane.corpo * .9, maiuscolo: fS === undefined }, d = sotto ? dL * .8 : 0, sp = sotto && note.length ? d * .6 : 0, disp = cw - 2 * pad - d - sp;
        let e = R(note.join(" "), sn, col.secondario); if (note.length && e.larghezza > disp) e = R(e.testo, sn, col.secondario, sn.corpo * s * disp / e.larghezza * .98);
        const l = (note.length ? e.larghezza : 0) + d + sp, x0 = aN === "sinistra" ? cx + pad : aN === "centro" ? cx + (cw - l) / 2 : cx + cw - pad - l;
        const bN = base + R("0", sn, col.secondario).altezzaMaiuscole + ch * .14;
        if (sotto) luna(fL, x0, bN - ((note.length ? e.altezzaMaiuscole : d) + d) / 2, d);
        if (note.length) scrivi(e, x0 + d + sp, bN);
      });
      if (comp.filettiGriglia && ri < gr.righe.length - 1) linea(x + cs, top + ch, x + w, top + ch, .25);
    });
  }
}
