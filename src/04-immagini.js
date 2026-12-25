// Lettura di JPEG, PNG e TIFF. JPEG e PNG non si ricomprimono: i dati della foto entrano nel PDF così come sono nel file.
const Immagini = (() => {
  const testo = (b, o, n) => { let s = ""; for (let i = 0; i < n; i++) s += String.fromCharCode(b[o + i]); return s; };
  const utf8 = b => new TextDecoder().decode(b).replace(/\0+$/, "");
  const unisci = l => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) { r.set(x, o); o += x.length; } return r; };

  function jpeg(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), icc = [], testi = []; let p = 2, f = null, orientamento = 1, srgb = false;
    while (p + 4 <= b.length) {
      if (b[p] !== 0xff) throw new Error("Il file JPEG è danneggiato.");
      const m = b[p + 1]; if (m === 0xff) { p++; continue; } if (m === 0xda) break;
      const n = v.getUint16(p + 2), d = p + 4;
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) f = { bit: b[d], h: v.getUint16(d + 1), w: v.getUint16(d + 3), canali: b[d + 5] };
      if (m === 0xe2 && testo(b, d, 11) === "ICC_PROFILE") icc[b[d + 12]] = b.subarray(d + 14, p + 2 + n);
      if (m === 0xe1 && testo(b, d, 4) === "Exif") { const x = exif(b, d + 6, p + 2 + n); orientamento = x.orientamento || orientamento; srgb ||= x.srgb; testi.push(...x.testi); }
      if (m === 0xe1 && testo(b, d, 28) === "http://ns.adobe.com/xap/1.0/") testi.push(...DatiFoto.xmp(utf8(b.subarray(d + 29, p + 2 + n))).map(s => ["XMP", s]));
      if (m === 0xfe) testi.push(["JPEG", utf8(b.subarray(d, p + 2 + n))]);
      p += 2 + n;
    }
    if (!f) throw new Error("Il file JPEG è danneggiato.");
    if (f.canali === 4) throw new Error("Questa foto è in CMYK: qui servono foto RGB o in scala di grigi.");
    const g = orientamento >= 5, pezzi = icc.filter(Boolean);
    return { nomeProfilo: pezzi.length ? nomeProfilo(unisci(pezzi)) : srgb ? "sRGB IEC61966-2.1" : null, tipo: "jpeg", generazione: DatiFoto.cerca(testi), dati: b, larghezza: f.w, altezza: f.h, bit: f.bit, canali: f.canali, orientamento, pixel: g ? [f.h, f.w] : [f.w, f.h], profilo: pezzi.length ? { dati: unisci(pezzi), compresso: false } : null };
  }
  // Nome del profilo ICC (etichetta «desc», nelle due forme in uso).
  function nomeProfilo(b) {
    try {
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      for (let i = 0; i < v.getUint32(128); i++) {
        const t = 132 + i * 12; if (testo(b, t, 4) !== "desc") continue; const o = v.getUint32(t + 4);
        if (testo(b, o, 4) === "desc") return testo(b, o + 12, v.getUint32(o + 8) - 1);
        let s = ""; for (let k = 0, q = o + v.getUint32(o + 24); k < v.getUint32(o + 20); k += 2) s += String.fromCharCode(v.getUint16(q + k)); return s;
      }
    } catch { /* profilo insolito: resta un nome generico */ }
    return "Profilo incorporato";
  }
  // Dai dati EXIF servono l'orientamento, l'indicazione «spazio colore sRGB» e gli eventuali testi.
  function exif(b, o, fine) {
    const r = { testi: [] }; if (o + 8 > fine) return r;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), le = b[o] === 0x49;
    const elenco = i => {
      if (i + 2 > fine) return;
      for (let k = 0; k < v.getUint16(i, le); k++) {
        const e = i + 2 + k * 12; if (e + 12 > fine) return; const x = v.getUint16(e + 8, le), q = v.getUint32(e + 4, le), z = q > 4 ? o + v.getUint32(e + 8, le) : e + 8, dato = () => z + q <= fine ? b.subarray(z, z + q) : new Uint8Array();
        switch (v.getUint16(e, le)) { case 0x112: r.orientamento = x >= 1 && x <= 8 ? x : 1; break; case 0xa001: r.srgb = x === 1; break; case 0x10e: r.testi.push(["TIFF ImageDescription", utf8(dato())]); break;
          case 0x9286: { const d = dato(), t = d.subarray(8); r.testi.push(["EXIF UserComment", testo(d, 0, Math.min(7, d.length)) === "UNICODE" ? new TextDecoder(le && !(t[0] === 0 && t[1]) ? "utf-16le" : "utf-16be").decode(t) : utf8(t)]); break; } case 0x8769: if (i === primo) elenco(o + v.getUint32(e + 8, le)); }
      }
    };
    const primo = o + v.getUint32(o + 4, le); elenco(primo); return r;
  }

  // Toglie i filtri di riga del PNG. Restituisce i campioni e il punto a cui si è arrivati.
  function senzaFiltri(r, o, w, h, bitPixel) {
    const passo = Math.ceil(w * bitPixel / 8), bpp = Math.max(1, bitPixel >> 3), out = new Uint8Array(passo * h); if (o + (passo + 1) * h > r.length) throw new Error("Il file PNG è danneggiato.");
    for (let y = 0; y < h; y++) {
      const f = r[o++], q = y * passo, su = q - passo;
      for (let i = 0; i < passo; i++) {
        const A = i >= bpp ? out[q + i - bpp] : 0, B = y ? out[su + i] : 0, C = y && i >= bpp ? out[su + i - bpp] : 0; let x = r[o++];
        if (f === 1) x += A; else if (f === 2) x += B; else if (f === 3) x += (A + B) >> 1;
        else if (f === 4) { const e = A + B - C, a = Math.abs(e - A), bb = Math.abs(e - B), c = Math.abs(e - C); x += a <= bb && a <= c ? A : bb <= c ? B : C; }
        out[q + i] = x;
      }
    }
    return [out, o];
  }
  // PNG interlacciato: sette passate che si ricompongono in un'immagine normale.
  function ricomponi(r, w, h, bp) {
    const passo = Math.ceil(w * bp / 8), out = new Uint8Array(passo * h); let o = 0;
    for (const [x0, y0, dx, dy] of [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]]) {
      const pw = Math.ceil((w - x0) / dx), ph = Math.ceil((h - y0) / dy); if (pw < 1 || ph < 1) continue; let q; [q, o] = senzaFiltri(r, o, pw, ph, bp); const pp = Math.ceil(pw * bp / 8);
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const X = x0 + x * dx, Y = y0 + y * dy;
        if (bp >= 8) for (let k = 0; k < bp / 8; k++) out[Y * passo + X * bp / 8 + k] = q[y * pp + x * bp / 8 + k];
        else out[Y * passo + (X * bp >> 3)] |= (q[y * pp + (x * bp >> 3)] >> 8 - bp - (x * bp & 7) & (1 << bp) - 1) << 8 - bp - (X * bp & 7);
      }
    }
    return out;
  }
  async function png(b, espandi, comprimi) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), idat = [], testi = []; let p = 8, h = null, profilo = null, tavolozza = null, trasparenza = null, srgb = false;
    while (p + 8 <= b.length) {
      const n = v.getUint32(p), t = testo(b, p + 4, 4), d = p + 8;
      if (t === "IHDR") h = { w: v.getUint32(d), h: v.getUint32(d + 4), bit: b[d + 8], tipo: b[d + 9], intreccio: b[d + 12] };
      if (t === "PLTE") tavolozza = b.subarray(d, d + n);
      if (t === "sRGB") srgb = true;
      if (t === "tRNS") trasparenza = b.subarray(d, d + n);
      if (t === "iCCP") { let z = d; while (b[z]) z++; profilo = { dati: b.subarray(z + 2, d + n), compresso: true }; }
      if (["tEXt", "zTXt", "iTXt"].includes(t)) try {
        let z = d; while (b[z]) z++; const nome = testo(b, d, z - d); let x = b.subarray(z + 1, d + n), c = false;
        if (t === "zTXt") { x = x.subarray(1); c = true; } if (t === "iTXt") { c = x[0] === 1; let k = 2; for (let i = 0; i < 2; i++) { while (x[k]) k++; k++; } x = x.subarray(k); }
        const s = utf8(c ? await espandi(x) : x); testi.push(...(nome.startsWith("XML") ? DatiFoto.xmp(s).map(q => ["XMP", q]) : [["PNG " + nome, s]]));
      } catch { /* testo illeggibile: non serve alla stampa */ }
      if (t === "IDAT") idat.push(b.subarray(d, d + n));
      if (t === "IEND") break;
      p += 12 + n;
    }
    if (!h || !idat.length) throw new Error("Il file PNG è danneggiato.");
    const ct = { 0: 1, 2: 3, 3: 1, 4: 1, 6: 3 }[h.tipo], alfa = h.tipo >= 4 ? 1 : 0, bp = (ct + alfa) * h.bit, by = h.bit / 8;
    const base = { tipo: "png", larghezza: h.w, altezza: h.h, bit: h.bit, canali: ct, orientamento: 1, pixel: [h.w, h.h], profilo, generazione: DatiFoto.cerca(testi), nomeProfilo: profilo ? nomeProfilo(espandi ? await espandi(profilo.dati) : new Uint8Array()) : srgb ? "sRGB IEC61966-2.1" : null };
    if (h.tipo === 3) Object.assign(base, { canali: 3, indici: true, tavolozza });
    // Un solo colore trasparente (PNG senza canale alfa) si dichiara nel PDF, senza toccare i dati.
    if (trasparenza && !alfa && h.tipo !== 3) base.maschera = Array.from({ length: ct }, (_, i) => trasparenza[i * 2] << 8 | trasparenza[i * 2 + 1]);
    const dati = unisci(idat); if (!h.intreccio && !alfa && !(trasparenza && h.tipo === 3)) return { ...base, dati };
    const r = await espandi(dati), q = h.intreccio ? ricomponi(r, h.w, h.h, bp) : senzaFiltri(r, 0, h.w, h.h, bp)[0]; base.semplice = true;
    if (h.tipo === 3) {
      if (!trasparenza) return { ...base, dati: await comprimi(q) };
      const a = new Uint8Array(h.w * h.h), passo = Math.ceil(h.w * h.bit / 8); for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) a[y * h.w + x] = trasparenza[q[y * passo + (x * h.bit >> 3)] >> 8 - h.bit - (x * h.bit & 7) & (1 << h.bit) - 1] ?? 255;
      return { ...base, dati: await comprimi(q), alfa: a.every(x => x === 255) ? null : await comprimi(a), bitAlfa: 8 };
    }
    if (!alfa) return { ...base, dati: await comprimi(q) };
    // Con canale alfa: si separano colore e trasparenza, senza perdita.
    const col = new Uint8Array(h.w * h.h * ct * by), al = new Uint8Array(h.w * h.h * by); let ic = 0, ia = 0, piena = true;
    for (let i = 0; i < q.length;) { for (let k = 0; k < ct * by; k++) col[ic++] = q[i++]; for (let k = 0; k < by; k++) { const x = q[i++]; al[ia++] = x; if (x !== 255) piena = false; } }
    return { ...base, dati: await comprimi(col), alfa: piena ? null : await comprimi(al) };
  }
  // Un PNG con questi campioni: serve al browser per mostrare i TIFF, che da solo non legge.
  async function scriviPNG({ w, h, bit, canali, dati, alfa, profilo }, comprimi) {
    const B = bit / 8, ct = canali + (alfa ? 1 : 0), passo = w * ct * B, r = new Uint8Array((passo + 1) * h);
    for (let y = 0; y < h; y++) {
      const o = y * (passo + 1) + 1; if (!alfa) { r.set(dati.subarray(y * passo, (y + 1) * passo), o); continue; }
      for (let x = 0; x < w; x++) { const i = y * w + x, n = canali * B; for (let k = 0; k < n; k++) r[o + x * ct * B + k] = dati[i * n + k]; for (let k = 0; k < B; k++) r[o + x * ct * B + n + k] = alfa[i * B + k]; }
    }
    const pezzo = (t, d) => { const x = new Uint8Array(12 + d.length), v = new DataView(x.buffer); v.setUint32(0, d.length); for (let i = 0; i < 4; i++) x[4 + i] = t.charCodeAt(i); x.set(d, 8); v.setUint32(8 + d.length, Zip.crc(x.subarray(4, 8 + d.length))); return x; };
    const i = new Uint8Array(13), v = new DataView(i.buffer); v.setUint32(0, w); v.setUint32(4, h); i[8] = bit; i[9] = canali === 3 ? (alfa ? 6 : 2) : alfa ? 4 : 0;
    return unisci([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), pezzo("IHDR", i), ...(profilo ? [pezzo("iCCP", unisci([Uint8Array.of(73, 67, 67, 0, 0), await comprimi(profilo)]))] : []), pezzo("IDAT", await comprimi(r)), pezzo("IEND", new Uint8Array())]);
  }
  async function tiff(b, espandi, comprimi) {
    const t = await Tiff.leggi(b, espandi);
    return { tipo: "tiff", larghezza: t.w, altezza: t.h, bit: t.bit, canali: t.canali, orientamento: 1, pixel: [t.w, t.h], profilo: t.profilo ? { dati: t.profilo, compresso: false } : null, nomeProfilo: t.profilo ? nomeProfilo(t.profilo) : null, generazione: DatiFoto.cerca(t.testi),
      semplice: true, dati: await comprimi(t.dati), alfa: t.alfa ? await comprimi(t.alfa) : null, visibile: await scriviPNG(t, comprimi) };
  }

  async function leggi(b, espandi, comprimi) {
    if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b);
    if (testo(b, 1, 3) === "PNG") return png(b, espandi, comprimi);
    if ((b[0] === 0x49 && b[1] === 0x49) || (b[0] === 0x4d && b[1] === 0x4d)) return tiff(b, espandi, comprimi);
    throw new Error("Si possono usare foto JPEG, PNG e TIFF.");
  }
  return { leggi, unisci, scriviPNG };
})();
