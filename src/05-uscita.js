// Completa i PNG e i JPEG scritti dal browser: dimensione di stampa (PPI) e profilo sRGB, senza toccare i pixel.
const Uscita = {
  png(b, ppi) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), nuovi = [], viste = new Set(); let p = 8;
    while (p + 8 <= b.length) { viste.add(String.fromCharCode(...b.subarray(p + 4, p + 8))); p += 12 + v.getUint32(p); }
    const pezzo = (t, d) => { const x = new Uint8Array(12 + d.length), w = new DataView(x.buffer); w.setUint32(0, d.length); for (let i = 0; i < 4; i++) x[4 + i] = t.charCodeAt(i); x.set(d, 8); w.setUint32(8 + d.length, Zip.crc(x.subarray(4, 8 + d.length))); return x; };
    if (!viste.has("sRGB") && !viste.has("iCCP")) nuovi.push(pezzo("sRGB", Uint8Array.of(0)));
    if (!viste.has("pHYs")) { const d = new Uint8Array(9), w = new DataView(d.buffer), m = Math.round(ppi / .0254); w.setUint32(0, m); w.setUint32(4, m); d[8] = 1; nuovi.push(pezzo("pHYs", d)); }
    return Immagini.unisci([b.subarray(0, 33), ...nuovi, b.subarray(33)]); // subito dopo IHDR
  },
  jpeg(b, ppi) {
    const t = (o, s) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0)); let p = 2, icc = false, jfif = false;
    while (b[p] === 0xff && b[p + 1] !== 0xda && p < b.length) { if (b[p + 1] === 0xe0 && t(p + 4, "JFIF")) jfif = true; if (b[p + 1] === 0xe2 && t(p + 4, "ICC_PROFILE")) icc = true; p += 2 + (b[p + 2] << 8 | b[p + 3]); }
    const testa = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, ppi >> 8, ppi & 255, ppi >> 8, ppi & 255, 0, 0), pezzi = [testa];
    if (!icc) { const d = PDF.profiloSRGB(), n = d.length + 16; pezzi.push(Uint8Array.of(0xff, 0xe2, n >> 8, n & 255, ...[..."ICC_PROFILE"].map(c => c.charCodeAt(0)), 0, 1, 1), d); }
    return Immagini.unisci([...pezzi, b.subarray(jfif ? 4 + (b[4] << 8 | b[5]) : 2)]);
  },
  // Pixel della pagina a una certa risoluzione.
  pixel: (area, ppi) => [Math.round(area.w / 25.4 * ppi), Math.round(area.h / 25.4 * ppi)]
};
