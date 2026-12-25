// Scrittura del PDF: testo vettoriale con sottoinsiemi dei font incorporati, foto con i dati originali,
// TrimBox = formato finito, BleedBox = con abbondanza, segni di taglio facoltativi. Colore RGB (sRGB).
const PDF = (() => {
  const SEGNI = { distanza: 2, lunghezza: 5, spessore: .25 };
  const N = x => { const s = x.toFixed(4).replace(/\.?0+$/, ""); return s === "-0" ? "0" : s; };
  const ascii = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  const esa = (n, l = 4) => n.toString(16).toUpperCase().padStart(l, "0");
  const testoPDF = s => "<FEFF" + [...Array(s.length).keys()].map(i => esa(s.charCodeAt(i))).join("") + ">";

  class Scrittore {
    constructor() { this.b = new Uint8Array(1 << 16); this.n = 0; }
    byte(a) { if (this.n + a.length > this.b.length) { const c = new Uint8Array(Math.max(this.b.length * 2, this.n + a.length)); c.set(this.b.subarray(0, this.n)); this.b = c; } this.b.set(a, this.n); this.n += a.length; }
    u8(v) { this.byte([v & 255]); } u16(v) { this.byte([v >> 8 & 255, v & 255]); } u32(v) { this.byte([v >>> 24, v >> 16 & 255, v >> 8 & 255, v & 255]); }
    fine() { return this.b.slice(0, this.n); }
  }

  // Profilo ICC sRGB minimo (matrice e curva), costruito qui: niente file esterni.
  function profiloSRGB() {
    const s15 = (w, v) => w.u32(Math.round(v * 65536) >>> 0), tag = f => { const w = new Scrittore(); f(w); while (w.n % 4) w.u8(0); return w.fine(); };
    const mluc = t => tag(w => { w.byte(ascii("mluc\0\0\0\0")); w.u32(1); w.u32(12); w.byte(ascii("enUS")); w.u32(t.length * 2); w.u32(28); for (const c of t) w.u16(c.charCodeAt(0)); });
    const xyz = (...v) => tag(w => { w.byte(ascii("XYZ \0\0\0\0")); v.forEach(x => s15(w, x)); });
    const curva = tag(w => { w.byte(ascii("para\0\0\0\0")); w.u16(3); w.u16(0); [2.4, 1 / 1.055, .055 / 1.055, 1 / 12.92, .04045].forEach(x => s15(w, x)); });
    const chad = tag(w => { w.byte(ascii("sf32\0\0\0\0")); [1.047886, .022919, -.050216, .029582, .990484, -.017079, -.009252, .015073, .751678].forEach(x => s15(w, x)); });
    const t = [["desc", mluc("sRGB")], ["cprt", mluc("Public domain")], ["wtpt", xyz(.9642, 1, .8249)], ["chad", chad],
      ["rXYZ", xyz(.436066, .222488, .013916)], ["gXYZ", xyz(.385147, .716873, .097076)], ["bXYZ", xyz(.143066, .060608, .714096)], ["rTRC", curva], ["gTRC", curva], ["bTRC", curva]];
    const w = new Scrittore(); let o = 128 + 4 + t.length * 12; const tot = o + t.reduce((n, x) => n + x[1].length, 0);
    w.u32(tot); w.u32(0); w.u32(0x04300000); w.byte(ascii("mntrRGB XYZ ")); [2026, 1, 1, 0, 0, 0].forEach(x => w.u16(x)); w.byte(ascii("acsp")); w.u32(0); w.u32(0); w.u32(0); w.u32(0); w.u32(0); w.u32(0); w.u32(0);
    [.9642, 1, .8249].forEach(x => s15(w, x)); while (w.n < 128) w.u8(0);
    w.u32(t.length); for (const [n, d] of t) { w.byte(ascii(n)); w.u32(o); w.u32(d.length); o += d.length; } for (const [, d] of t) w.byte(d);
    return w.fine();
  }

  // Font TrueType con i soli glifi usati, nella forma esatta dell'istanza (peso, dimensione ottica).
  function sottoinsieme(ist, glifi) {
    const f = ist.f, loca = [0], g = new Scrittore(), hm = new Scrittore(); let box = [1e4, 1e4, -1e4, -1e4], maxP = 0, maxC = 0, maxA = 0;
    for (const id of glifi) {
      const { contorni, adv } = ist.glifo(id), cs = contorni.map(c => c.map(p => ({ x: Math.round(p.x), y: Math.round(p.y), on: p.on }))).filter(c => c.length > 1);
      const pt = cs.flat(), xs = pt.map(p => p.x), ys = pt.map(p => p.y), x0 = pt.length ? Math.min(...xs) : 0;
      hm.u16(Math.round(adv)); hm.u16(x0); maxA = Math.max(maxA, Math.round(adv));
      if (pt.length) {
        const y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys); box = [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)];
        maxP = Math.max(maxP, pt.length); maxC = Math.max(maxC, cs.length);
        g.u16(cs.length); [x0, y0, x1, y1].forEach(v => g.u16(v)); let e = -1; for (const c of cs) g.u16(e += c.length); g.u16(0);
        pt.forEach((p, i) => g.u8((p.on ? 1 : 0) | (i ? 0 : 0x40))); let q = 0; for (const x of xs) { g.u16(x - q); q = x; } q = 0; for (const y of ys) { g.u16(y - q); q = y; }
        while (g.n % 4) g.u8(0);
      }
      loca.push(g.n);
    }
    const tab = {}, W = fn => { const w = new Scrittore(); fn(w); return w.fine(); }, n = glifi.length;
    tab.glyf = g.fine(); tab.loca = W(w => loca.forEach(x => w.u32(x))); tab.hmtx = hm.fine();
    const h = f.r.b.slice(f.t.head, f.t.head + 54), hv = new DataView(h.buffer); hv.setUint32(8, 0); box.forEach((v, i) => hv.setInt16(36 + i * 2, v)); hv.setInt16(50, 1); tab.head = h;
    const hh = f.r.b.slice(f.t.hhea, f.t.hhea + 36), hhv = new DataView(hh.buffer); hhv.setUint16(10, maxA); hhv.setUint16(34, n); tab.hhea = hh;
    tab.maxp = W(w => { w.u32(0x10000); w.u16(n); w.u16(maxP); w.u16(maxC); w.u16(0); w.u16(0); w.u16(1); for (let i = 0; i < 8; i++) w.u16(0); });
    const nomi = Object.keys(tab).sort(), w = new Scrittore(), somma = b => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + ((b[i] << 24 | (b[i + 1] || 0) << 16 | (b[i + 2] || 0) << 8 | (b[i + 3] || 0)) >>> 0)) >>> 0; return s; };
    const log = Math.floor(Math.log2(nomi.length)); w.u32(0x10000); w.u16(nomi.length); w.u16(16 << log); w.u16(log); w.u16(nomi.length * 16 - (16 << log));
    let o = 12 + nomi.length * 16, oh = 0; for (const k of nomi) { w.byte(ascii(k)); w.u32(somma(tab[k])); w.u32(o); w.u32(tab[k].length); if (k === "head") oh = o; o += tab[k].length + 3 & ~3; }
    for (const k of nomi) { w.byte(tab[k]); while (w.n % 4) w.u8(0); }
    const r = w.fine(); new DataView(r.buffer).setUint32(oh + 8, (0xB1B0AFBA - somma(r)) >>> 0); return { dati: r, box };
  }

  const ORIENT = { 1: [1, 0, 0, 1, 0, 0], 2: [-1, 0, 0, 1, 1, 0], 3: [-1, 0, 0, -1, 1, 1], 4: [1, 0, 0, -1, 0, 1], 5: [0, -1, -1, 0, 1, 1], 6: [0, -1, 1, 0, 0, 1], 7: [0, 1, 1, 0, 0, 0], 8: [0, 1, -1, 0, 1, 0] };

  // pagine: risultati di disegnaPagina. comprimi: funzione zlib facoltativa (null = flussi non compressi).
  async function crea(pagine, { titolo = "", segni = false, comprimi = null, abbondanza = true, avanza = null } = {}) {
    const w = new Scrittore(), pos = []; const nuovo = () => { pos.push(0); return pos.length; };
    const ogg = (id, s) => { pos[id - 1] = w.n; w.byte(ascii(`${id} 0 obj\n${s}\nendobj\n`)); return id; };
    const flusso = async (id, diz, d, giaPronto = false) => {
      if (!giaPronto && comprimi) { d = await comprimi(d); diz += " /Filter /FlateDecode"; }
      pos[id - 1] = w.n; w.byte(ascii(`${id} 0 obj\n<< ${diz} /Length ${d.length} >>\nstream\n`)); w.byte(d); w.byte(ascii("\nendstream\nendobj\n")); return id;
    };
    w.byte(ascii("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n"));
    const cat = nuovo(), albero = nuovo(), icc = nuovo(); await flusso(icc, "/N 3 /Alternate /DeviceRGB", profiloSRGB());
    const fonts = new Map(), foto = new Map(), alfe = new Map(), idPagine = [];
    // Le pagine possono essere già disegnate oppure funzioni, disegnate una alla volta.
    for (let pg of pagine) {
      if (typeof pg === "function") pg = pg(); await avanza?.(idPagine.length, pagine.length);
      const g = pg.geometria, ab = abbondanza ? -g.conAbbondanza.x : 0, est = segni ? ab + SEGNI.distanza + SEGNI.lunghezza + 1 : ab, e = est * K;
      const FW = g.finita.w * K, FH = g.finita.h * K, X = x => N(e + x * K), Y = y => N(e + FH - y * K), M = v => N(v * K);
      const uf = new Set(), ux = new Set(), ua = new Set(), out = ["q"], box = r => `${X(r.x)} ${Y(r.y1)} ${M(r.w)} ${M(r.h)} re`;
      const colore = (c, op) => `${[1, 3, 5].map(i => N(parseInt(c.slice(i, i + 2), 16) / 255)).join(" ")} ${op}`;
      out.push(box(abbondanza ? g.conAbbondanza : g.finita), "W n", "/sRGB cs /sRGB CS");
      for (const c of pg.comandi) {
        if (c.t === "rett") out.push(colore(c.c, "sc"), box(c.r), "f");
        else if (c.t === "linea") out.push(colore(c.c, "SC"), M(c.w) + " w", `${X(c.x0)} ${Y(c.y0)} m ${X(c.x1)} ${Y(c.y1)} l S`);
        else if (c.t === "cornice") out.push(colore(c.c, "SC"), M(c.w) + " w", box(c.r), "S");
        else if (c.t === "luna") {
          // Nuova: disco pieno; piena: cerchio; quarti: cerchio con metà piena (destra il primo, sinistra l'ultimo).
          const x = e + (c.r.x + c.r.w / 2) * K, y = e + FH - (c.r.y + c.r.h / 2) * K, arco = (r, da) => { const q = r * .5522847498, P = (a, b) => { for (let i = 0; i < da; i++) [a, b] = [b, -a]; return N(x + a) + " " + N(y + b); }; return `${P(q, r)} ${P(r, q)} ${P(r, 0)} c`; };
          const r = c.r.w / 2 * K, giro = r => `${N(x)} ${N(y + r)} m ${[0, 1, 2, 3].map(i => arco(r, i)).join(" ")} h`;
          if (c.fase) out.push(colore(c.c, "SC"), M(c.w) + " w", giro(r - c.w * K / 2), "S");
          if (c.fase !== 2) out.push(colore(c.c, "sc"), c.fase === 0 ? giro(r) : c.fase === 1 ? `${N(x)} ${N(y + r)} m ${arco(r, 0)} ${arco(r, 1)} h` : `${N(x)} ${N(y - r)} m ${arco(r, 2)} ${arco(r, 3)} h`, "f");
        }
        else if (c.t === "foto") {
          if (!foto.has(c.foto)) foto.set(c.foto, nuovo()); const id = foto.get(c.foto), d = c.dove; ux.add(id);
          out.push("q", box(c.area), "W n", `${M(d.w)} 0 0 ${M(d.h)} ${X(d.x)} ${Y(d.y1)} cm`, ORIENT[c.foto.orientamento].join(" ") + " cm", `/Im${id} Do`, "Q");
        } else {
          const r = c.riga, f = r.ist.f; if (!r.glifi.length) continue;
          if (!fonts.has(r.ist)) fonts.set(r.ist, { id: nuovo(), nuovi: new Map([[0, 0]]), testo: new Map() });
          const F = fonts.get(r.ist); uf.add(F.id); let tj = "", x = 0;
          for (const q of r.glifi) {
            if (!F.nuovi.has(q.g)) F.nuovi.set(q.g, F.nuovi.size); const n = F.nuovi.get(q.g); if (!F.testo.has(n)) F.testo.set(n, q.t);
            const sc = (x - q.x) * 1000 / f.upem; if (Math.abs(sc) > .001) { tj += N(sc); x = q.x; }
            tj += `<${esa(n)}>`; x += Math.round(r.ist.glifo(q.g).adv);
          }
          if (r.alfa < 1) { if (!alfe.has(r.alfa)) alfe.set(r.alfa, nuovo()); ua.add(r.alfa); out.push("q", `/G${alfe.get(r.alfa)} gs`); }
          out.push(colore(r.colore, "sc"), `BT /F${F.id} ${N(r.corpo)} Tf ${X(c.x)} ${Y(c.y)} Td [${tj}] TJ ET`); if (r.alfa < 1) out.push("Q");
        }
      }
      out.push("Q");
      if (segni) {
        const d = (ab + SEGNI.distanza) * K, l = SEGNI.lunghezza * K; out.push(`q 0 0 0 RG ${SEGNI.spessore} w`);
        for (const x of [e, e + FW]) for (const [y, v] of [[e, -1], [e + FH, 1]]) out.push(`${N(x)} ${N(y + v * d)} m ${N(x)} ${N(y + v * (d + l))} l S`);
        for (const y of [e, e + FH]) for (const [x, v] of [[e, -1], [e + FW, 1]]) out.push(`${N(x + v * d)} ${N(y)} m ${N(x + v * (d + l))} ${N(y)} l S`);
        out.push("Q");
      }
      const cont = await flusso(nuovo(), "", ascii(out.join("\n"))), id = nuovo(), b = ab * K; idPagine.push(id);
      const ris = [`/ColorSpace << /sRGB [/ICCBased ${icc} 0 R] >>`, uf.size && `/Font << ${[...uf].map(i => `/F${i} ${i} 0 R`).join(" ")} >>`, ux.size && `/XObject << ${[...ux].map(i => `/Im${i} ${i} 0 R`).join(" ")} >>`,
        ua.size && `/ExtGState << ${[...ua].map(a => `/G${alfe.get(a)} ${alfe.get(a)} 0 R`).join(" ")} >>`].filter(Boolean).join(" ");
      const q = d => [e - d, e - d, e + FW + d, e + FH + d].map(N).join(" ");
      ogg(id, `<< /Type /Page /Parent ${albero} 0 R /MediaBox [0 0 ${N(FW + 2 * e)} ${N(FH + 2 * e)}] /BleedBox [${q(b)}] /TrimBox [${q(0)}] /Group << /S /Transparency /CS /DeviceRGB >> /Resources << ${ris} >> /Contents ${cont} 0 R >>`);
    }
    for (const [a, id] of alfe) ogg(id, `<< /Type /ExtGState /ca ${a} >>`);
    for (const [im, id] of foto) {
      const grigi = im.canali === 1; let sp = grigi ? "/DeviceGray" : `[/ICCBased ${icc} 0 R]`;
      if (im.profilo) { const i = nuovo(); await flusso(i, `/N ${im.canali}` + (im.profilo.compresso ? " /Filter /FlateDecode" : ""), im.profilo.dati, im.profilo.compresso); sp = `[/ICCBased ${i} 0 R]`; }
      if (im.indici) sp = `[/Indexed ${sp} ${im.tavolozza.length / 3 - 1} <${[...im.tavolozza].map(x => esa(x, 2)).join("")}>]`;
      let diz = `/Type /XObject /Subtype /Image /Width ${im.larghezza} /Height ${im.altezza} /BitsPerComponent ${im.bit}`, m = "";
      if (im.alfa) { const i = nuovo(); await flusso(i, `${im.bitAlfa ? diz.replace(/\d+$/, im.bitAlfa) : diz} /ColorSpace /DeviceGray /Filter /FlateDecode`, im.alfa, true); m = ` /SMask ${i} 0 R`; } else if (im.maschera) m = ` /Mask [${im.maschera.flatMap(x => [x, x]).join(" ")}]`;
      const fl = im.tipo === "jpeg" ? "/DCTDecode" : "/FlateDecode" + (im.semplice ? "" : ` /DecodeParms << /Predictor 15 /Colors ${im.indici ? 1 : im.canali} /BitsPerComponent ${im.bit} /Columns ${im.larghezza} >>`);
      await flusso(id, `${diz} /ColorSpace ${sp}${m} /Filter ${fl}`, im.dati, true);
    }
    let nf = 0;
    for (const [ist, F] of fonts) {
      const f = ist.f, gl = [...F.nuovi.keys()], { dati, box } = sottoinsieme(ist, gl), sc = 1000 / f.upem; let k = nf++, sigla = ""; for (let i = 0; i < 6; i++) { sigla = String.fromCharCode(65 + k % 26) + sigla; k = Math.floor(k / 26); }
      const nome = sigla + "+" + ist.id.replace(/[^A-Za-z0-9]+/g, "-"), ff = nuovo(), ds = nuovo(), cid = nuovo(), tu = nuovo();
      await flusso(ff, `/Length1 ${dati.length}`, dati);
      ogg(ds, `<< /Type /FontDescriptor /FontName /${nome} /Flags ${4 + (f.corsivo ? 64 : 0)} /FontBBox [${box.map(x => Math.round(x * sc)).join(" ")}] /ItalicAngle ${f.corsivo ? -12 : 0} /Ascent ${N(f.ascendente * sc)} /Descent ${N(-f.discendente * sc)} /CapHeight ${N(f.altezzaMaiuscole * sc)} /StemV 80 /FontFile2 ${ff} 0 R >>`);
      ogg(cid, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${nome} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${ds} 0 R /DW 0 /W [0 [${gl.map(g => N(Math.round(ist.glifo(g).adv) * sc)).join(" ")}]] /CIDToGIDMap /Identity >>`);
      const v = [...F.testo], bl = []; for (let i = 0; i < v.length; i += 100) { const p = v.slice(i, i + 100); bl.push(`${p.length} beginbfchar\n${p.map(([n, t]) => `<${esa(n)}> <${[...Array(t.length).keys()].map(j => esa(t.charCodeAt(j))).join("")}>`).join("\n")}\nendbfchar`); }
      await flusso(tu, "", ascii(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${bl.join("\n")}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
      ogg(F.id, `<< /Type /Font /Subtype /Type0 /BaseFont /${nome} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${tu} 0 R >>`);
    }
    ogg(albero, `<< /Type /Pages /Count ${idPagine.length} /Kids [${idPagine.map(i => i + " 0 R").join(" ")}] >>`);
    ogg(cat, `<< /Type /Catalog /Pages ${albero} 0 R /Lang (it-IT) >>`);
    const info = ogg(nuovo(), `<< /Title ${testoPDF(titolo)} /Creator ${testoPDF("Calendario d'Autore")} >>`), xr = w.n;
    w.byte(ascii(`xref\n0 ${pos.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${pos.length + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF\n`));
    return w.fine();
  }
  return { crea, profiloSRGB };
})();
