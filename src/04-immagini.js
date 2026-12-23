// Lettura di JPEG e PNG senza ricomprimerli: i dati della foto entrano nel PDF così come sono nel file.
const Immagini = (() => {
  const testo = (b, o, n) => { let s = ""; for (let i = 0; i < n; i++) s += String.fromCharCode(b[o + i]); return s; };
  const unisci = l => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) { r.set(x, o); o += x.length; } return r; };

  function jpeg(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), icc = []; let p = 2, f = null, orientamento = 1, srgb = false;
    while (p + 4 <= b.length) {
      if (b[p] !== 0xff) throw new Error("Il file JPEG è danneggiato.");
      const m = b[p + 1]; if (m === 0xff) { p++; continue; } if (m === 0xda) break;
      const n = v.getUint16(p + 2), d = p + 4;
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) f = { bit: b[d], h: v.getUint16(d + 1), w: v.getUint16(d + 3), canali: b[d + 5] };
      if (m === 0xe2 && testo(b, d, 11) === "ICC_PROFILE") icc[b[d + 12]] = b.subarray(d + 14, p + 2 + n);
      if (m === 0xe1 && testo(b, d, 4) === "Exif") { const x = exif(b, d + 6, p + 2 + n); orientamento = x.orientamento || orientamento; srgb ||= x.srgb; }
      p += 2 + n;
    }
    if (!f) throw new Error("Il file JPEG è danneggiato.");
    if (f.canali === 4) throw new Error("Questa foto è in CMYK: qui servono foto RGB o in scala di grigi.");
    const g = orientamento >= 5, pezzi = icc.filter(Boolean);
    return { nomeProfilo: pezzi.length ? nomeProfilo(unisci(pezzi)) : srgb ? "sRGB IEC61966-2.1" : null, tipo: "jpeg", dati: b, larghezza: f.w, altezza: f.h, bit: f.bit, canali: f.canali, orientamento, pixel: g ? [f.h, f.w] : [f.w, f.h], profilo: pezzi.length ? { dati: unisci(pezzi), compresso: false } : null };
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
  // Dai dati EXIF servono solo l'orientamento e l'indicazione «spazio colore sRGB».
  function exif(b, o, fine) {
    const r = {}; if (o + 8 > fine) return r;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), le = b[o] === 0x49;
    const elenco = i => {
      if (i + 2 > fine) return;
      for (let k = 0; k < v.getUint16(i, le); k++) {
        const e = i + 2 + k * 12; if (e + 12 > fine) return; const x = v.getUint16(e + 8, le);
        switch (v.getUint16(e, le)) { case 0x112: r.orientamento = x >= 1 && x <= 8 ? x : 1; break; case 0xa001: r.srgb = x === 1; break; case 0x8769: if (i === primo) elenco(o + v.getUint32(e + 8, le)); }
      }
    };
    const primo = o + v.getUint32(o + 4, le); elenco(primo); return r;
  }

  async function png(b, espandi, comprimi) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), idat = []; let p = 8, h = null, profilo = null, tavolozza = null, trasparenza = false, srgb = false;
    while (p + 8 <= b.length) {
      const n = v.getUint32(p), t = testo(b, p + 4, 4), d = p + 8;
      if (t === "IHDR") h = { w: v.getUint32(d), h: v.getUint32(d + 4), bit: b[d + 8], tipo: b[d + 9], intreccio: b[d + 12] };
      if (t === "PLTE") tavolozza = b.subarray(d, d + n);
      if (t === "sRGB") srgb = true;
      if (t === "tRNS") trasparenza = true;
      if (t === "iCCP") { let z = d; while (b[z]) z++; profilo = { dati: b.subarray(z + 2, d + n), compresso: true }; }
      if (t === "IDAT") idat.push(b.subarray(d, d + n));
      if (t === "IEND") break;
      p += 12 + n;
    }
    if (!h || !idat.length) throw new Error("Il file PNG è danneggiato.");
    if (h.intreccio) throw new Error("Questo PNG è «interlacciato»: salvalo di nuovo come PNG normale o JPEG.");
    if (trasparenza) throw new Error("Questo PNG usa una trasparenza non ancora gestita: salvalo come PNG RGB o JPEG.");
    const base = { tipo: "png", larghezza: h.w, altezza: h.h, bit: h.bit, orientamento: 1, pixel: [h.w, h.h], profilo, nomeProfilo: profilo ? nomeProfilo(espandi ? await espandi(profilo.dati) : new Uint8Array()) : srgb ? "sRGB IEC61966-2.1" : null };
    const dati = unisci(idat);
    if (h.tipo === 2 || h.tipo === 0) return { ...base, canali: h.tipo === 2 ? 3 : 1, dati };
    if (h.tipo === 3) return { ...base, canali: 3, indici: true, tavolozza, dati };
    // Con canale alfa: si separano colore e trasparenza, senza perdita.
    const ct = h.tipo === 6 ? 3 : 1, by = h.bit / 8, bpp = (ct + 1) * by, r = await espandi(dati), passo = h.w * bpp;
    const col = new Uint8Array(h.w * h.h * ct * by), alfa = new Uint8Array(h.w * h.h * by); let ic = 0, ia = 0, piena = true;
    let prima = new Uint8Array(passo);
    for (let y = 0; y < h.h; y++) {
      const o = y * (passo + 1), f = r[o], q = r.subarray(o + 1, o + 1 + passo);
      for (let i = 0; i < passo; i++) {
        const A = i >= bpp ? q[i - bpp] : 0, B = prima[i], C = i >= bpp ? prima[i - bpp] : 0;
        if (f === 1) q[i] += A; else if (f === 2) q[i] += B; else if (f === 3) q[i] += (A + B) >> 1;
        else if (f === 4) { const e = A + B - C, a = Math.abs(e - A), bb = Math.abs(e - B), c = Math.abs(e - C); q[i] += a <= bb && a <= c ? A : bb <= c ? B : C; }
      }
      for (let i = 0; i < passo; i += bpp) { for (let k = 0; k < ct * by; k++) col[ic++] = q[i + k]; for (let k = 0; k < by; k++) { const x = q[i + ct * by + k]; alfa[ia++] = x; if (x !== 255) piena = false; } }
      prima = q;
    }
    return { ...base, canali: ct, dati: await comprimi(col), semplice: true, alfa: piena ? null : await comprimi(alfa) };
  }

  async function leggi(b, espandi, comprimi) {
    if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b);
    if (testo(b, 1, 3) === "PNG") return png(b, espandi, comprimi);
    throw new Error("Per ora si possono usare foto JPEG e PNG.");
  }
  return { leggi, unisci };
})();
