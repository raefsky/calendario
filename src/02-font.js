// Lettura dei font TrueType, anche variabili: contorni, avanzamenti, crenatura, cifre tabellari, maiuscoletto.
// Serve a disegnare lo stesso identico contorno a schermo e nel PDF, senza dipendere dal browser.
const Font = (() => {
  // Regola di Core Text (versione Mac): la crenatura fra coppie si applica solo se lo stile ha una spaziatura
  // diversa da zero. Qui è lo stesso, così le pagine coincidono.
  class Lettore {
    constructor(b) { this.b = b; this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); }
    u8(o) { return this.v.getUint8(o); } i8(o) { return this.v.getInt8(o); }
    u16(o) { return this.v.getUint16(o); } i16(o) { return this.v.getInt16(o); }
    u32(o) { return this.v.getUint32(o); } i32(o) { return this.v.getInt32(o); }
    f2(o) { return this.i16(o) / 16384; }
    tag(o) { return String.fromCharCode(this.u8(o), this.u8(o + 1), this.u8(o + 2), this.u8(o + 3)); }
  }

  class Carattere {
    constructor(bytes) {
      const r = this.r = new Lettore(bytes), t = this.t = {};
      for (let i = 0, n = r.u16(4); i < n; i++) t[r.tag(12 + i * 16)] = r.u32(12 + i * 16 + 8);
      this.upem = r.u16(t.head + 18);
      this.locaLungo = r.i16(t.head + 50) === 1;
      this.nGlifi = r.u16(t.maxp + 4);
      this.nMetriche = r.u16(t.hhea + 34);
      this.ascendente = r.i16(t.hhea + 4); this.discendente = -r.i16(t.hhea + 6);
      this.altezzaMaiuscole = r.i16(t["OS/2"] + 88);
      this.classePeso = r.u16(t["OS/2"] + 4);
      this.corsivo = (r.u16(t["OS/2"] + 62) & 1) === 1 || (r.u16(t.head + 44) & 2) === 2;
      this.famiglia = this.nome(16) || this.nome(1);
      this.leggiCmap();
      this.assi = [];
      if (t.fvar) {
        const o = t.fvar + r.u16(t.fvar + 4), n = r.u16(t.fvar + 8), d = r.u16(t.fvar + 10);
        for (let i = 0; i < n; i++) { const p = o + i * d; this.assi.push({ tag: r.tag(p), min: r.i32(p + 4) / 65536, def: r.i32(p + 8) / 65536, max: r.i32(p + 12) / 65536 }); }
        // Valori iniziali: quelli del primo stile con nome, come fa macOS (Fraunces corsivo: SOFT 100).
        this.iniziali = r.u16(t.fvar + 12) ? this.assi.map((_, i) => r.i32(o + n * d + 4 + i * 4) / 65536) : this.assi.map(a => a.def);
      }
      this.istanze = new Map();
    }
    nome(id) {
      const r = this.r, o = this.t.name, n = r.u16(o + 2), s = o + r.u16(o + 4);
      for (let i = 0; i < n; i++) {
        const p = o + 6 + i * 12;
        if (r.u16(p) === 3 && r.u16(p + 6) === id) {
          let x = ""; for (let k = 0, l = r.u16(p + 8), q = s + r.u16(p + 10); k < l; k += 2) x += String.fromCharCode(r.u16(q + k));
          return x;
        }
      }
      return null;
    }
    leggiCmap() {
      const r = this.r, o = this.t.cmap; let scelta = 0, voto = -1;
      for (let i = 0; i < r.u16(o + 2); i++) {
        const s = o + r.u32(o + 4 + i * 8 + 4), f = r.u16(s), v = f === 12 ? 2 : f === 4 ? 1 : -1;
        if (v > voto) { voto = v; scelta = s; }
      }
      this.cm = scelta; this.cmF = r.u16(scelta);
    }
    glifo(cp) {
      const r = this.r, o = this.cm;
      if (this.cmF === 12) {
        for (let i = 0, n = r.u32(o + 12); i < n; i++) { const p = o + 16 + i * 12; if (cp >= r.u32(p) && cp <= r.u32(p + 4)) return r.u32(p + 8) + cp - r.u32(p); }
        return 0;
      }
      const sc = r.u16(o + 6), fine = o + 14, ini = fine + sc + 2, del = ini + sc, ro = del + sc;
      for (let i = 0; i < sc; i += 2) if (cp <= r.u16(fine + i)) {
        if (cp < r.u16(ini + i)) return 0;
        const x = r.u16(ro + i);
        if (!x) return (cp + r.u16(del + i)) & 0xffff;
        const g = r.u16(ro + i + x + (cp - r.u16(ini + i)) * 2);
        return g ? (g + r.u16(del + i)) & 0xffff : 0;
      }
      return 0;
    }
    // valori: { wght: 500, … }. Restituisce sempre lo stesso oggetto per gli stessi valori.
    istanza(valori) {
      const fin = this.assi.map((a, i) => Math.min(a.max, Math.max(a.min, valori[a.tag] ?? this.iniziali[i])));
      const k = fin.join("|");
      if (!this.istanze.has(k)) this.istanze.set(k, new Istanza(this, fin));
      return this.istanze.get(k);
    }
  }

  class Istanza {
    constructor(f, valori) {
      this.f = f; this.valori = valori; this.cache = new Map(); this.regole = new Map();
      this.id = f.famiglia + (f.corsivo ? " Italic" : "") + (valori.length ? " " + valori.map(v => Math.round(v * 100) / 100).join(" ") : " " + f.classePeso);
      this.coord = f.assi.map((a, i) => { const v = valori[i]; return v < a.def ? (v - a.def) / (a.def - a.min) : v > a.def ? (v - a.def) / (a.max - a.def) : 0; });
      const r = f.r;
      if (f.t.avar && f.assi.length) {
        let p = f.t.avar + 8;
        this.coord = this.coord.map(c => {
          const n = r.u16(p); p += 2; let ris = c;
          for (let i = 1; i < n; i++) {
            const a0 = r.f2(p + (i - 1) * 4), b0 = r.f2(p + (i - 1) * 4 + 2), a1 = r.f2(p + i * 4), b1 = r.f2(p + i * 4 + 2);
            if (c >= a0 && c <= a1) { ris = a1 === a0 ? b0 : b0 + (b1 - b0) * (c - a0) / (a1 - a0); break; }
          }
          p += n * 4; return ris;
        });
      }
      this.variata = this.coord.some(c => c !== 0);
    }

    // ---- Contorni ----
    grezzo(g) {
      const r = this.f.r, t = this.f.t, L = this.f.locaLungo;
      const a = L ? r.u32(t.loca + g * 4) : r.u16(t.loca + g * 2) * 2, b = L ? r.u32(t.loca + g * 4 + 4) : r.u16(t.loca + g * 2 + 2) * 2;
      const nm = this.f.nMetriche, i = Math.min(g, nm - 1);
      const adv = r.u16(t.hmtx + i * 4), lsb = g < nm ? r.i16(t.hmtx + g * 4 + 2) : r.i16(t.hmtx + nm * 4 + (g - nm) * 2);
      if (a === b) return { punti: [], fini: [], adv, pp1: 0 };
      let p = t.glyf + a; const nc = r.i16(p), xMin = r.i16(p + 2); p += 10;
      if (nc >= 0) {
        const fini = []; for (let k = 0; k < nc; k++, p += 2) fini.push(r.u16(p));
        p += 2 + r.u16(p);
        const n = nc ? fini[nc - 1] + 1 : 0, fl = [];
        while (fl.length < n) { const f = r.u8(p++); fl.push(f); if (f & 8) for (let k = r.u8(p++); k > 0; k--) fl.push(f); }
        const leggi = (corto, uguale) => { let v = 0; return fl.map(f => { if (f & corto) { const d = r.u8(p++); v += f & uguale ? d : -d; } else if (!(f & uguale)) { v += r.i16(p); p += 2; } return v; }); };
        const xs = leggi(2, 16), ys = leggi(4, 32);
        return { punti: xs.map((x, k) => ({ x, y: ys[k], on: !!(fl[k] & 1) })), fini, adv, pp1: xMin - lsb };
      }
      const comp = []; let f;
      do {
        f = r.u16(p); const c = { g: r.u16(p + 2), x: 0, y: 0, m: [1, 0, 0, 1] }; p += 4;
        if (f & 1) { if (f & 2) { c.x = r.i16(p); c.y = r.i16(p + 2); } p += 4; } else { if (f & 2) { c.x = r.i8(p); c.y = r.i8(p + 1); } p += 2; }
        if (f & 8) { c.m[0] = c.m[3] = r.f2(p); p += 2; } else if (f & 0x40) { c.m[0] = r.f2(p); c.m[3] = r.f2(p + 2); p += 4; }
        else if (f & 0x80) { c.m = [r.f2(p), r.f2(p + 2), r.f2(p + 4), r.f2(p + 6)]; p += 8; }
        comp.push(c);
      } while (f & 0x20);
      return { comp, adv, pp1: xMin - lsb };
    }

    // Somma degli spostamenti gvar per i punti (più i 4 punti fantasma).
    delta(g, base, fini) {
      const n = base.length, dx = new Float64Array(n), dy = new Float64Array(n), f = this.f, r = f.r, o = f.t.gvar;
      if (!o || !this.variata) return { dx, dy };
      const na = r.u16(o + 4), condivise = o + r.u32(o + 8), lungo = r.u16(o + 14) & 1, dati = o + r.u32(o + 16);
      const off = k => lungo ? r.u32(o + 20 + k * 4) : r.u16(o + 20 + k * 2) * 2;
      if (off(g) === off(g + 1)) return { dx, dy };
      const ini = dati + off(g), cnt = r.u16(ini); let h = ini + 4, d = ini + r.u16(ini + 2);
      const punti = p => {
        let c = r.u8(p++); if (c & 0x80) c = (c & 0x7f) << 8 | r.u8(p++);
        if (!c) return [null, p];
        const e = []; let v = 0;
        while (e.length < c) { const k = r.u8(p++), m = (k & 0x7f) + 1; for (let i = 0; i < m; i++) { if (k & 0x80) { v += r.u16(p); p += 2; } else v += r.u8(p++); e.push(v); } }
        return [e, p];
      };
      const scarti = (p, m) => {
        const e = [];
        while (e.length < m) { const k = r.u8(p++), q = (k & 0x3f) + 1; for (let i = 0; i < q; i++) { if (k & 0x80) e.push(0); else if (k & 0x40) { e.push(r.i16(p)); p += 2; } else e.push(r.i8(p++)); } }
        return [e, p];
      };
      let comuni = null; if (cnt & 0x8000) [comuni, d] = punti(d);
      for (let i = 0; i < (cnt & 0xfff); i++) {
        const dim = r.u16(h), ti = r.u16(h + 2); h += 4;
        const tupla = p => Array.from({ length: na }, (_, k) => r.f2(p + k * 2));
        let picco; if (ti & 0x8000) { picco = tupla(h); h += na * 2; } else picco = tupla(condivise + (ti & 0xfff) * na * 2);
        let da = null, a = null; if (ti & 0x4000) { da = tupla(h); a = tupla(h + na * 2); h += na * 4; }
        let q = d; d += dim;
        let s = 1;
        for (let k = 0; k < na && s; k++) {
          const P = picco[k], c = this.coord[k]; if (P === 0) continue;
          s *= regione(c, da ? da[k] : Math.min(0, P), P, a ? a[k] : Math.max(0, P));
        }
        if (!s) continue;
        let idx = comuni; if (ti & 0x2000) [idx, q] = punti(q);
        const m = idx ? idx.length : n; let ex, ey; [ex, q] = scarti(q, m); [ey, q] = scarti(q, m);
        if (!idx) { for (let k = 0; k < n; k++) { dx[k] += s * ex[k]; dy[k] += s * ey[k]; } continue; }
        const tx = new Float64Array(n), ty = new Float64Array(n), tocco = new Uint8Array(n);
        idx.forEach((k, j) => { if (k < n) { tx[k] = ex[j]; ty[k] = ey[j]; tocco[k] = 1; } });
        if (fini) { let i0 = 0; for (const i1 of fini) { interpola(base, tx, ty, tocco, i0, i1); i0 = i1 + 1; } }
        for (let k = 0; k < n; k++) { dx[k] += s * tx[k]; dy[k] += s * ty[k]; }
      }
      return { dx, dy };
    }

    // { contorni: [[{x,y,on}]], adv } in unità del font.
    glifo(g) {
      if (this.cache.has(g)) return this.cache.get(g);
      const z = this.grezzo(g); let ris;
      const fant = [{ x: z.pp1, y: 0 }, { x: z.pp1 + z.adv, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
      if (z.comp) {
        const n = z.comp.length, { dx, dy } = this.delta(g, z.comp.concat(fant), null), contorni = [];
        z.comp.forEach((c, i) => {
          for (const q of this.glifo(c.g).contorni) contorni.push(q.map(p => ({ x: p.x * c.m[0] + p.y * c.m[2] + c.x + dx[i] - dx[n], y: p.x * c.m[1] + p.y * c.m[3] + c.y + dy[i], on: p.on })));
        });
        ris = { contorni, adv: z.adv + dx[n + 1] - dx[n] };
      } else {
        const n = z.punti.length, { dx, dy } = this.delta(g, z.punti.concat(fant), z.fini), contorni = []; let i0 = 0;
        for (const i1 of z.fini) { const c = []; for (let i = i0; i <= i1; i++) c.push({ x: z.punti[i].x + dx[i] - dx[n], y: z.punti[i].y + dy[i], on: z.punti[i].on }); contorni.push(c); i0 = i1 + 1; }
        ris = { contorni, adv: z.adv + dx[n + 1] - dx[n] };
      }
      this.cache.set(g, ris); return ris;
    }

    // ---- Regole OpenType ----
    lookup(tab, tags) {
      const k = tab + tags.join(); if (this.regole.has(k)) return this.regole.get(k);
      const r = this.f.r, o = this.f.t[tab], ris = [];
      if (o) {
        const sl = o + r.u16(o + 4), fl = o + r.u16(o + 6), ll = o + r.u16(o + 8); let sc = 0;
        for (let i = 0; i < r.u16(sl); i++) { const t = r.tag(sl + 2 + i * 6); if (t === "latn" || (t === "DFLT" && !sc)) sc = sl + r.u16(sl + 2 + i * 6 + 4); }
        if (sc && r.u16(sc)) {
          const ls = sc + r.u16(sc), idx = new Set(), alt = this.variantiFunzioni(o);
          for (let i = 0; i < r.u16(ls + 4); i++) {
            const p = fl + 2 + r.u16(ls + 6 + i * 2) * 6;
            if (tags.includes(r.tag(p))) { const q = alt.get(r.u16(ls + 6 + i * 2)) ?? fl + r.u16(p + 4); for (let j = 0; j < r.u16(q + 2); j++) idx.add(r.u16(q + 4 + j * 2)); }
          }
          for (const i of [...idx].sort((a, b) => a - b)) {
            const l = ll + r.u16(ll + 2 + i * 2); let tipo = r.u16(l); const sub = [];
            for (let j = 0; j < r.u16(l + 4); j++) {
              let s = l + r.u16(l + 6 + j * 2);
              if (tipo === (tab === "GSUB" ? 7 : 9) || r._e === l) { r._e = l; tipo = r.u16(s + 2); s += r.u32(s + 4); }
              sub.push(s);
            }
            r._e = null; ris.push({ tipo, sub });
          }
        }
      }
      this.regole.set(k, ris); return ris;
    }
    // Font variabili: a certi valori (es. corpi piccoli) alcune funzioni usano altre regole, e quindi altre forme.
    variantiFunzioni(o) {
      const r = this.f.r, m = new Map(); if (r.u32(o) !== 0x00010001 || !r.u32(o + 10)) return m;
      const v = o + r.u32(o + 10);
      for (let i = 0; i < r.u32(v + 4); i++) {
        const cs = v + r.u32(v + 8 + i * 8), fs = v + r.u32(v + 12 + i * 8); let vale = true;
        for (let k = 0; k < r.u16(cs) && vale; k++) { const c = cs + r.u32(cs + 2 + k * 4), x = this.coord[r.u16(c + 2)]; vale = r.u16(c) === 1 && x >= r.f2(c + 4) && x <= r.f2(c + 6); }
        if (!vale) continue;
        for (let k = 0; k < r.u16(fs + 4); k++) m.set(r.u16(fs + 6 + k * 6), fs + r.u32(fs + 8 + k * 6));
        break;
      }
      return m;
    }
    copertura(o, g) {
      const r = this.f.r, n = r.u16(o + 2);
      if (r.u16(o) === 1) { for (let i = 0; i < n; i++) if (r.u16(o + 4 + i * 2) === g) return i; return -1; }
      for (let i = 0; i < n; i++) { const p = o + 4 + i * 6; if (g >= r.u16(p) && g <= r.u16(p + 2)) return r.u16(p + 4) + g - r.u16(p); }
      return -1;
    }
    classe(o, g) {
      const r = this.f.r;
      if (r.u16(o) === 1) { const i = g - r.u16(o + 2); return i >= 0 && i < r.u16(o + 4) ? r.u16(o + 6 + i * 2) : 0; }
      for (let i = 0; i < r.u16(o + 2); i++) { const p = o + 4 + i * 6; if (g >= r.u16(p) && g <= r.u16(p + 2)) return r.u16(p + 4); }
      return 0;
    }
    // Variazione della crenatura nei font variabili (GDEF, ItemVariationStore).
    scartoVariabile(dev) {
      const f = this.f, r = f.r, gd = f.t.GDEF;
      if (!this.variata || !gd || r.u16(dev + 4) !== 0x8000 || r.u32(gd) < 0x00010003 || !r.u32(gd + 14)) return 0;
      const st = gd + r.u32(gd + 14), reg = st + r.u32(st + 2), dt = st + r.u32(st + 8 + r.u16(dev) * 4), na = r.u16(reg);
      const riga = r.u16(dev + 2), wc = r.u16(dt + 2), nr = r.u16(dt + 4), lunghi = !!(wc & 0x8000), w = wc & 0x7fff;
      const [A, B] = lunghi ? [4, 2] : [2, 1], dimRiga = w * A + (nr - w) * B; let p = dt + 6 + nr * 2 + riga * dimRiga, tot = 0;
      for (let i = 0; i < nr; i++) {
        const v = i < w ? (lunghi ? r.i32(p) : r.i16(p)) : (lunghi ? r.i16(p) : r.i8(p)); p += i < w ? A : B;
        let s = 1; const q = reg + 4 + r.u16(dt + 6 + i * 2) * na * 6;
        for (let k = 0; k < na && s; k++) { const P = r.f2(q + k * 6 + 2); if (P) s *= regione(this.coord[k], r.f2(q + k * 6), P, r.f2(q + k * 6 + 4)); }
        tot += v * s;
      }
      return tot;
    }
    sostituisci(gl, tags) {
      const r = this.f.r;
      for (const { tipo, sub } of this.lookup("GSUB", tags)) {
        for (let i = 0; i < gl.length; i++) for (const s of sub) {
          if (tipo !== 1 && tipo !== 4) break;
          const c = this.copertura(s + r.u16(s + 2), gl[i].g); if (c < 0) continue;
          if (tipo === 1) { gl[i].g = r.u16(s) === 1 ? (gl[i].g + r.i16(s + 4)) & 0xffff : r.u16(s + 6 + c * 2); break; }
          const set = s + r.u16(s + 6 + c * 2); let fatto = false;
          for (let j = 0; j < r.u16(set) && !fatto; j++) {
            const l = set + r.u16(set + 2 + j * 2), n = r.u16(l + 2); let ok = i + n <= gl.length;
            for (let k = 1; k < n && ok; k++) ok = gl[i + k].g === r.u16(l + 4 + (k - 1) * 2);
            if (ok) { gl.splice(i, n, { g: r.u16(l), t: gl.slice(i, i + n).map(x => x.t).join("") }); fatto = true; }
          }
          if (fatto) break;
        }
      }
    }
    crenatura(a, b) {
      const r = this.f.r; let tot = 0;
      const bit = v => { let n = 0; for (; v; v >>= 1) n += v & 1; return n; };
      const valore = (p, vf, base) => {
        let v = 0; if (vf & 4) v += r.i16(p + 2 * bit(vf & 3));
        if (vf & 0x40) { const d = r.u16(p + 2 * bit(vf & 0x3f)); if (d) v += this.scartoVariabile(base + d); }
        return v;
      };
      for (const { tipo, sub } of this.lookup("GPOS", ["kern"])) {
        if (tipo !== 2) continue;
        for (const s of sub) {
          const c = this.copertura(s + r.u16(s + 2), a); if (c < 0) continue;
          const v1 = r.u16(s + 4), v2 = r.u16(s + 6), l1 = 2 * bit(v1), l2 = 2 * bit(v2);
          if (r.u16(s) === 1) {
            const ps = s + r.u16(s + 10 + c * 2), dim = 2 + l1 + l2; let trovato = false;
            for (let i = 0; i < r.u16(ps) && !trovato; i++) { const p = ps + 2 + i * dim; if (r.u16(p) === b) { tot += valore(p + 2, v1, ps); trovato = true; } }
            if (trovato) break;
          } else {
            const c1 = this.classe(s + r.u16(s + 8), a), c2 = this.classe(s + r.u16(s + 10), b), n2 = r.u16(s + 14);
            tot += valore(s + 16 + (c1 * n2 + c2) * (l1 + l2), v1, s); break;
          }
        }
      }
      return tot;
    }
    // Compone una stringa: glifi con posizione in unità del font. `tracking` in millesimi di em dopo ogni glifo.
    componi(testo, tracking, funzioni) {
      const gl = [...testo].map(c => ({ g: this.f.glifo(c.codePointAt(0)), t: c }));
      // Spazio di mezzo em assente nel font: il Mac lo prende da un font di sistema. Stessa larghezza (misurata).
      for (const e of gl) if (e.t === "\u2002" && !e.g) { e.g = this.f.glifo(32); e.largo = this.f.upem * (this.f.famiglia === "Fraunces" ? .5 : .278); }
      this.sostituisci(gl, ["rvrn", "rclt", ...(tracking ? [] : ["liga", "clig"]), ...funzioni]);
      const k = tracking / 1000 * this.f.upem; let x = 0;
      gl.forEach((e, i) => { e.x = x; e.adv = e.largo ?? this.glifo(e.g).adv; x += e.adv + k + (tracking && i + 1 < gl.length ? this.crenatura(e.g, gl[i + 1].g) : 0); });
      return { glifi: gl, larghezza: gl.length ? x - k : 0 };
    }
  }

  function regione(c, a, p, b) {
    if (c === p) return 1; if (c <= a || c >= b) return 0;
    return c < p ? (c - a) / (p - a) : (b - c) / (b - p);
  }
  // Punti non toccati: interpolati fra i vicini toccati dello stesso contorno (regola IUP).
  function interpola(base, dx, dy, tocco, i0, i1) {
    const t = []; for (let i = i0; i <= i1; i++) if (tocco[i]) t.push(i);
    if (!t.length) return;
    const n = i1 - i0 + 1;
    for (let j = 0; j < t.length; j++) {
      const a = t[j], b = t[(j + 1) % t.length];
      for (let i = a === i1 ? i0 : a + 1; i !== b; i = i === i1 ? i0 : i + 1) {
        for (const [d, k] of [[dx, "x"], [dy, "y"]]) {
          let p = a, q = b; if (base[p][k] > base[q][k]) [p, q] = [q, p];
          const v = base[i][k], u = base[p][k], w = base[q][k];
          d[i] = u === w ? (d[p] === d[q] ? d[p] : 0) : v <= u ? d[p] : v >= w ? d[q] : d[p] + (d[q] - d[p]) * (v - u) / (w - u);
        }
        if (n === 1) break;
      }
    }
  }
  // Percorre un contorno come segmenti: M(x,y), L(x,y), Q(cx,cy,x,y).
  function percorri(contorno, M, L, Q) {
    const n = contorno.length; if (n < 2) return;
    const medio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
    let s = contorno.findIndex(p => p.on), inizio, seq;
    if (s < 0) { inizio = medio(contorno[n - 1], contorno[0]); seq = contorno.slice(); } else { inizio = contorno[s]; seq = contorno.slice(s + 1).concat(contorno.slice(0, s)); }
    M(inizio.x, inizio.y); let c = null;
    for (const p of seq.concat([inizio])) {
      if (p.on) { c ? Q(c.x, c.y, p.x, p.y) : L(p.x, p.y); c = null; }
      else { if (c) { const m = medio(c, p); Q(c.x, c.y, m.x, m.y); } c = p; }
    }
  }
  return { Carattere, percorri };
})();
