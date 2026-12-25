// Progetti: lo stesso pacchetto .calendario della versione Mac (manifest.json, Immagini/, Backup/) dentro un solo file .zip.
const Zip = (() => {
  const tab = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  const crc = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = tab[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; };
  const byte = async b => new Uint8Array(await b.arrayBuffer()), GRANDE = 0xffffffff;
  // voci: [{ nome, blob }]. Le foto sono già compresse: si copiano senza comprimerle di nuovo.
  async function scrivi(voci) {
    const pezzi = [], indice = [], o = new Date(), ora = o.getHours() << 11 | o.getMinutes() << 5 | o.getSeconds() >> 1, giorno = Math.max(0, o.getFullYear() - 1980) << 9 | o.getMonth() + 1 << 5 | o.getDate(); let pos = 0;
    for (const { nome, blob } of voci) {
      const n = new TextEncoder().encode(nome), c = crc(await byte(blob)), t = new Uint8Array(30 + n.length), v = new DataView(t.buffer), i = new Uint8Array(46 + n.length), w = new DataView(i.buffer);
      if (pos + blob.size > GRANDE - 1e6) throw new Error("Il progetto supera i 4 GB: usa foto meno pesanti.");
      v.setUint32(0, 0x04034b50, true); w.setUint32(0, 0x02014b50, true); w.setUint16(4, 0x0314, true); w.setUint32(38, 0o100644 * 65536, true); w.setUint32(42, pos, true);
      for (const [q, k] of [[v, 4], [w, 6]]) { q.setUint16(k, 20, true); q.setUint16(k + 2, 0x800, true); q.setUint16(k + 6, ora, true); q.setUint16(k + 8, giorno, true); q.setUint32(k + 10, c, true); q.setUint32(k + 14, blob.size, true); q.setUint32(k + 18, blob.size, true); q.setUint16(k + 22, n.length, true); }
      t.set(n, 30); i.set(n, 46); pezzi.push(t, blob); indice.push(i); pos += t.length + blob.size;
    }
    const f = new Uint8Array(22), v = new DataView(f.buffer), li = indice.reduce((s, x) => s + x.length, 0);
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, voci.length, true); v.setUint16(10, voci.length, true); v.setUint32(12, li, true); v.setUint32(16, pos, true);
    return new Blob([...pezzi, ...indice, f], { type: "application/zip" });
  }
  // Elenco dei file: [{ nome, leggi() → Blob }]. Si leggono solo quelli che servono.
  async function apri(file) {
    const rotto = () => new Error("Il file .zip è danneggiato o incompleto."), da = Math.max(0, file.size - 65557), coda = await byte(file.slice(da)), v = new DataView(coda.buffer); let e = coda.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw rotto();
    const quanti = v.getUint16(e + 10, true), li = v.getUint32(e + 12, true), pi = v.getUint32(e + 16, true); if (pi === GRANDE) throw new Error("Questo .zip è troppo grande: il limite è 4 GB."); if (pi + li > file.size) throw rotto();
    const b = await byte(file.slice(pi, pi + li)), w = new DataView(b.buffer), out = []; let p = 0;
    for (let k = 0; k < quanti; k++) {
      if (p + 46 > b.length || w.getUint32(p, true) !== 0x02014b50) throw rotto();
      const metodo = w.getUint16(p + 10, true), somma = w.getUint32(p + 16, true), lc = w.getUint32(p + 20, true), n = w.getUint16(p + 28, true), testa = w.getUint32(p + 42, true), nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + n));
      out.push({ nome, async leggi() {
        const t = new DataView(await file.slice(testa, testa + 30).arrayBuffer()), d = testa + 30 + t.getUint16(26, true) + t.getUint16(28, true); let x = file.slice(d, d + lc);
        if (metodo === 8) x = await new Response(x.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob(); else if (metodo) throw rotto();
        const q = await byte(x); if (crc(q) !== somma) throw rotto(); return new Blob([q]);
      } });
      p += 46 + n + w.getUint16(p + 30, true) + w.getUint16(p + 32, true);
    }
    return out;
  }
  return { scrivi, apri, crc };
})();

// SHA-256 per i contesti in cui il browser non offre crypto.subtle.
function sha256(b) {
  const primi = []; for (let n = 2; primi.length < 64; n++) if (primi.every(p => n % p)) primi.push(n);
  const fr = (x, e) => { const r = x ** e; return (r - Math.floor(r)) * 2 ** 32 | 0; }, k = primi.map(p => fr(p, 1 / 3)), h = primi.slice(0, 8).map(p => fr(p, 1 / 2)), w = new Int32Array(64), ruota = (x, n) => x >>> n | x << 32 - n;
  const resto = b.length % 64, coda = new Uint8Array(resto < 56 ? 64 : 128), pieni = b.length - resto, c = new DataView(coda.buffer); coda.set(b.subarray(pieni)); coda[resto] = 128;
  c.setUint32(coda.length - 8, Math.floor(b.length / 2 ** 29)); c.setUint32(coda.length - 4, b.length * 8 >>> 0);
  const giro = (v, o) => {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + (ruota(x, 7) ^ ruota(x, 18) ^ x >>> 3) + w[i - 7] + (ruota(y, 17) ^ ruota(y, 19) ^ y >>> 10); }
    let [A, B, C, D, E, F, G, H] = h;
    for (let i = 0; i < 64; i++) { const t = H + (ruota(E, 6) ^ ruota(E, 11) ^ ruota(E, 25)) + (E & F ^ ~E & G) + k[i] + w[i] | 0, u = (ruota(A, 2) ^ ruota(A, 13) ^ ruota(A, 22)) + (A & B ^ A & C ^ B & C) | 0; H = G; G = F; F = E; E = D + t | 0; D = C; C = B; B = A; A = t + u | 0; }
    [A, B, C, D, E, F, G, H].forEach((x, i) => { h[i] = h[i] + x | 0; });
  };
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); for (let o = 0; o < pieni; o += 64) giro(v, o); for (let o = 0; o < coda.length; o += 64) giro(c, o);
  return new Uint8Array(h.flatMap(x => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255]));
}

const Pacchetto = {
  nomeImmagine: f => `${f.hash}.${f.estensione || "img"}`,
  async sha256(b) { return [...(globalThis.crypto?.subtle ? new Uint8Array(await crypto.subtle.digest("SHA-256", b)) : sha256(new Uint8Array(b)))].map(x => x.toString(16).padStart(2, "0")).join(""); },
  // Controlla il contenuto di manifest.json prima di usarlo.
  interpreta(testo) {
    const p = JSON.parse(testo), no = t => { const e = new Error(t); e.definitivo = true; return e; };
    if (p.schemaVersion > Progetto.schema) throw no("Il progetto è stato creato da una versione più recente dell'app.");
    if (!Number.isInteger(p.schemaVersion) || !Number.isInteger(p.anno) || !Formati[p.formato] || !p.stampa || !p.temi?.length || !Array.isArray(p.pagine)) throw new Error("Il progetto non è leggibile.");
    for (let n = 0; n <= 12; n++) { const g = Progetto.pagina(p, n); if (!g) throw new Error("Al progetto mancano alcune pagine."); if (!g.foto?.length) g.foto = [{ ritaglio: { centroX: .5, centroY: .5, zoom: 1 } }]; }
    return p;
  },
  // voci: [{ nome, leggi }] da uno zip o da una cartella. Restituisce { p, file: Map hash → Blob, backup, daBackup }.
  async apri(voci) {
    voci = voci.filter(v => !v.nome.startsWith("__MACOSX/") && !/(^|\/)\._/.test(v.nome));
    const m = voci.filter(v => /(^|\/)manifest\.json$/.test(v.nome)).sort((a, b) => a.nome.length - b.nome.length)[0], bk = voci.filter(v => /(^|\/)Backup\/manifest-[^/]*\.json$/.test(v.nome)).sort((a, b) => b.nome.localeCompare(a.nome, "en", { numeric: true }));
    if (!m && !bk.length) throw new Error("Qui dentro non c'è un progetto di Calendario d'Autore.");
    const base = (m || bk[0]).nome.replace(/(Backup\/)?manifest[^/]*$/, ""); let p = null, daBackup = false, errore;
    for (const v of [m, ...bk].filter(Boolean)) { try { p = this.interpreta(await (await v.leggi()).text()); daBackup = v !== m; break; } catch (e) { errore ??= e; if (e.definitivo) throw e; } }
    if (!p) throw errore;
    const file = new Map(), dove = new Map(voci.map(v => [v.nome, v]));
    for (const f of Progetto.immagini(p)) {
      const v = dove.get(base + "Immagini/" + this.nomeImmagine(f)); if (file.has(f.hash) || !v) continue;
      try { const b = await v.leggi(); if (await this.sha256(await b.arrayBuffer()) === f.hash) file.set(f.hash, b); } catch { /* foto danneggiata: resta segnata come mancante */ }
    }
    const backup = []; for (const v of bk.filter(v => v.nome.startsWith(base + "Backup/")).slice(0, 10)) try { backup.push({ nome: v.nome.slice(base.length), blob: await v.leggi() }); } catch { /* si perde solo questa copia */ }
    return { p, file, backup, daBackup };
  },
  async crea(nome, { p, file, backup }) {
    const base = nome + ".calendario/", viste = new Set(), voci = [{ nome: base + "manifest.json", blob: new Blob([JSON.stringify(p, null, 2)]) }];
    for (const f of Progetto.immagini(p)) { const n = this.nomeImmagine(f); if (viste.has(n) || !file.has(f.hash)) continue; viste.add(n); voci.push({ nome: base + "Immagini/" + n, blob: file.get(f.hash) }); }
    return Zip.scrivi([...voci, ...backup.map(b => ({ nome: base + b.nome, blob: b.blob }))]);
  }
};

// Memoria del browser: l'ultimo lavoro si ritrova alla riapertura. Tutto in una transazione: o si scrive per intero o resta com'era.
const Memoria = {
  db: null,
  chiedi: r => new Promise((s, n) => { r.onsuccess = () => s(r.result); r.onerror = () => n(r.error); }),
  async apri() { const r = indexedDB.open("calendario-dautore", 1); r.onupgradeneeded = () => { r.result.createObjectStore("lavoro"); r.result.createObjectStore("immagini"); }; this.db = await this.chiedi(r); },
  async leggi() {
    const t = this.db.transaction(["lavoro", "immagini"]), l = await this.chiedi(t.objectStore("lavoro").get("corrente")); if (!l) return null;
    const i = t.objectStore("immagini"), [k, b] = await Promise.all([this.chiedi(i.getAllKeys()), this.chiedi(i.getAll())]); return { ...l, file: new Map(k.map((x, j) => [x, b[j]])) };
  },
  // Il collegamento al file su disco sta a parte: se il browser non sa conservarlo, si perde solo quello (e «Salva» richiede dove).
  async collega(maniglia) { try { const t = this.db.transaction("lavoro", "readwrite").objectStore("lavoro"); await this.chiedi(maniglia ? t.put(maniglia, "file") : t.delete("file")); } catch { try { await this.chiedi(this.db.transaction("lavoro", "readwrite").objectStore("lavoro").delete("file")); } catch { /* non c'era */ } } },
  async collegato() { try { return await this.chiedi(this.db.transaction("lavoro").objectStore("lavoro").get("file")) || null; } catch { return null; } },
  async scrivi(lavoro, file) {
    const t = this.db.transaction(["lavoro", "immagini"], "readwrite"), i = t.objectStore("immagini"), fatto = new Promise((s, n) => { t.oncomplete = s; t.onerror = t.onabort = () => n(t.error); });
    t.objectStore("lavoro").put(lavoro, "corrente"); const r = i.getAllKeys();
    r.onsuccess = () => { const c = new Set(r.result); for (const [h, b] of file) if (!c.has(h)) i.put(b, h); for (const h of c) if (!file.has(h)) i.delete(h); };
    return fatto;
  }
};
