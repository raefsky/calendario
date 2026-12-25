// Lettura dei TIFF RGB o in scala di grigi, 8 o 16 bit: senza compressione, LZW, Deflate, PackBits. Nessuna perdita.
const Tiff = (() => {
  function lzw(b, attesi) {
    const out = new Uint8Array(attesi), prefisso = new Uint16Array(4097), ultimo = new Uint8Array(4097), lung = new Uint16Array(4097); let n = 0, bit = 9, prossimo = 258, prima = -1, buf = 0, nb = 0, i = 0;
    for (let k = 0; k < 256; k++) { ultimo[k] = k; lung[k] = 1; }
    const scrivi = c => { const l = lung[c]; let q = n + l; n += l; while (q > n - l) { q--; if (q < attesi) out[q] = ultimo[c]; c = prefisso[c]; } return out[n - l]; };
    while (n < attesi) {
      while (nb < bit) { if (i >= b.length) return out; buf = (buf << 8 | b[i++]) & 0xffffff; nb += 8; }
      const c = buf >> nb - bit & (1 << bit) - 1; nb -= bit;
      if (c === 257) break; if (c === 256) { bit = 9; prossimo = 258; prima = -1; continue; }
      if (prima < 0) scrivi(c);
      else {
        if (c > prossimo || prossimo > 4096) throw new Error("Il file TIFF è danneggiato."); let p; prefisso[prossimo] = prima; lung[prossimo] = lung[prima] + 1;
        if (c < prossimo) { p = scrivi(c); ultimo[prossimo] = p; } else { let q = prima; while (lung[q] > 1) q = prefisso[q]; ultimo[prossimo] = ultimo[q]; scrivi(c); }
        prossimo++;
      }
      prima = c; if (prossimo >= (1 << bit) - 1 && bit < 12) bit++;
    }
    return out;
  }
  function packbits(b, attesi) { const o = new Uint8Array(attesi); let n = 0, i = 0; while (n < attesi && i < b.length) { const c = b[i++]; if (c < 128) { o.set(b.subarray(i, i + Math.min(c + 1, attesi - n)), n); i += c + 1; n += c + 1; } else if (c > 128) { o.fill(b[i++], n, n + 257 - c); n += 257 - c; } } return o; }

  // Restituisce { w, h, bit, canali, dati, alfa, profilo, testi }: campioni senza compressione, 16 bit con il byte alto per primo, foto già dritta.
  async function leggi(b, espandi) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), le = b[0] === 0x49, u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le), T = {}, no = t => { throw new Error(t); };
    if (u16(2) !== 42) no("Questo TIFF usa un formato non gestito: salvalo come TIFF normale, PNG o JPEG.");
    const d = u32(4), byte = { 1: 1, 2: 1, 3: 2, 4: 4, 6: 1, 7: 1 };
    for (let k = 0; k < u16(d); k++) {
      const e = d + 2 + k * 12, t = u16(e + 2), n = u32(e + 4), l = byte[t]; if (!l) continue; const o = n * l > 4 ? u32(e + 8) : e + 8; if (o + n * l > b.length) no("Il file TIFF è danneggiato.");
      T[u16(e)] = l === 1 ? b.subarray(o, o + n) : Array.from({ length: n }, (_, i) => l === 2 ? u16(o + i * 2) : u32(o + i * 4));
    }
    const uno = (t, x) => T[t]?.[0] ?? x, w = uno(256), h = uno(257), bit = uno(258, 1), spp = uno(277, 1), comp = uno(259, 1), foto = uno(262), piani = uno(284, 1) === 2, ct = foto === 2 ? 3 : 1, B = bit / 8;
    if (!w || !h) no("Il file TIFF è danneggiato.");
    if (foto === 5) no("Questa foto è in CMYK: qui servono foto RGB o in scala di grigi.");
    if (![0, 1, 2].includes(foto) || ![8, 16].includes(bit) || uno(339, 1) !== 1 || ![1, 5, 8, 32946, 32773].includes(comp) || spp < ct) no("Questo TIFF usa un formato non gestito: salvalo come TIFF normale, PNG o JPEG.");
    const tw = uno(322, w), th = uno(323, uno(278, h)), dove = T[324] || T[273], quanto = T[325] || T[279] || [b.length], cn = piani ? 1 : spp, tutto = new Uint8Array(w * h * spp * B), col = Math.ceil(w / tw), righe = Math.ceil(h / th), pezzi = col * righe;
    for (let i = 0; i < dove.length; i++) {
      const piano = Math.floor(i / pezzi), x0 = i % pezzi % col * tw, y0 = Math.floor(i % pezzi / col) * th, rh = T[324] ? th : Math.min(th, h - y0), passo = tw * cn * B, grezzi = b.subarray(dove[i], dove[i] + (quanto[i] ?? b.length)), n = passo * rh;
      let q = comp === 1 ? grezzi.slice(0, n) : comp === 5 ? lzw(grezzi, n) : comp === 32773 ? packbits(grezzi, n) : await espandi(grezzi);
      if (q.length < n) no("Il file TIFF è danneggiato.");
      if (B === 2 && le) for (let k = 0; k + 1 < n; k += 2) { const t = q[k]; q[k] = q[k + 1]; q[k + 1] = t; }
      if (uno(317, 1) === 2) for (let y = 0; y < rh; y++) for (let o = y * passo + cn * B, f = (y + 1) * passo; o < f; o += B) if (B === 1) q[o] += q[o - cn]; else { const s = (q[o] << 8 | q[o + 1]) + (q[o - cn * 2] << 8 | q[o - cn * 2 + 1]); q[o] = s >> 8; q[o + 1] = s; }
      for (let y = 0; y < rh && y0 + y < h; y++) {
        const largo = Math.min(tw, w - x0); if (!piani) { tutto.set(q.subarray(y * passo, y * passo + largo * cn * B), ((y0 + y) * w + x0) * spp * B); continue; }
        for (let x = 0; x < largo; x++) for (let k = 0; k < B; k++) tutto[(((y0 + y) * w + x0 + x) * spp + piano) * B + k] = q[y * passo + x * B + k];
      }
    }
    // Si separa la trasparenza e si raddrizza la foto, se il file la conserva ruotata.
    const O = uno(274, 1), scambia = O >= 5 && O <= 8, W = scambia ? h : w, H = scambia ? w : h, extra = uno(338, 0), ha = spp > ct && (extra === 1 || extra === 2), dati = new Uint8Array(w * h * ct * B), alfa = ha ? new Uint8Array(w * h * B) : null, max = bit === 8 ? 255 : 65535; let piena = true;
    const val = o => B === 1 ? tutto[o] : tutto[o] << 8 | tutto[o + 1], metti = (z, o, x) => { if (B === 1) z[o] = x; else { z[o] = x >> 8; z[o + 1] = x; } };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = O === 2 || O === 3 ? w - 1 - x : O === 5 || O === 8 ? y : O === 6 || O === 7 ? h - 1 - y : x, Y = O === 3 || O === 4 ? h - 1 - y : O === 5 || O === 6 ? x : O === 7 || O === 8 ? w - 1 - x : y, da = (y * w + x) * spp * B, a = Y * W + X, t = ha ? val(da + ct * B) : max;
      if (ha) { metti(alfa, a * B, t); if (t !== max) piena = false; }
      for (let k = 0; k < ct; k++) { let c = val(da + k * B); if (foto === 0) c = max - c; if (extra === 1 && t && t !== max) c = Math.min(max, Math.round(c * max / t)); metti(dati, (a * ct + k) * B, c); }
    }
    const testo = x => x ? new TextDecoder().decode(x).replace(/\0+$/, "") : "", testi = [["TIFF ImageDescription", testo(T[270])], ["TIFF Software", testo(T[305])], ...DatiFoto.xmp(testo(T[700])).map(s => ["XMP", s])].filter(x => x[1]);
    return { w: W, h: H, bit, canali: ct, dati, alfa: piena ? null : alfa, profilo: T[34675] || null, testi };
  }
  return { leggi };
})();
