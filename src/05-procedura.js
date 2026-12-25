// Le scelte della procedura guidata e il progetto che ne nasce. Non dipende dalla pagina.
const Procedura = {
  passi: ["Anno e titolo", "Formato", "Stile", "Copertina", "Opzioni", "Fotografie", "Riepilogo"],
  copertine: { griglia: ["Collage a griglia", "Le dodici foto dei mesi in caselle uguali."], mosaico: ["Collage a mosaico", "Un mese in grande, gli altri undici attorno."], nessuna: ["Nessuna copertina", "Il calendario comincia da gennaio."] },
  rilegature: { nessuna: "Nessuna", alto: "Lato superiore", sinistra: "Lato sinistro" }, paesi: { russia: "Russia", cina: "Cina", vietnam: "Vietnam", giappone: "Giappone" },
  nuova: (anno, tema, formato = "a3Verticale", rilegatura = "alto") => ({ anno, titolo: "", formato, rilegatura, tema, copertina: "griglia", mesePrincipale: 1, settimane: true, lune: false, stagioni: false, paesi: [], foto: null }),
  annoValido: s => Number.isInteger(s.anno) && s.anno >= 1990 && s.anno <= 2100,
  titolo: s => s.titolo.trim() || `Calendario ${s.anno}`,
  progetto(s, temi) {
    const p = Progetto.nuovo(temi); p.anno = s.anno; p.titolo = this.titolo(s); if (temi.some(t => t.id === s.tema)) p.temaGlobale = s.tema;
    p.formato = s.formato; p.stampa.rilegatura = s.rilegatura; p.mostraSettimane = s.settimane; Object.assign(p.calendario, { fasiLunari: s.lune, equinoziSolstizi: s.stagioni, paesiEsteri: [...s.paesi] });
    p.opzioniCollage.disposizione = s.copertina === "mosaico" ? "mosaico" : "griglia"; p.opzioniCollage.mesePrincipale = s.mesePrincipale; Progetto.pagina(p, 0).inclusa = s.copertina !== "nessuna"; return p;
  },
  // Le foto di una cartella, in ordine di nome.
  immagini: file => file.filter(f => /\.(jpe?g|png|tiff?)$/i.test(f.name) && !f.name.startsWith(".")).sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true })),
  riassunto: n => n === 12 ? "12 immagini: una per mese." : n > 12 ? `${n} immagini: si usano le prime 12, le altre restano fuori.` : (n === 1 ? "Un'immagine" : `${n} immagini`) + ": i mesi rimanenti restano con il segnaposto.",
  opzioni(s) {
    const o = ["festività italiane", s.settimane && "numero della settimana", s.lune && "fasi lunari", s.stagioni && "equinozi e solstizi", s.paesi.length && "festività di " + Object.keys(this.paesi).filter(k => s.paesi.includes(k)).map(k => this.paesi[k]).join(", ")].filter(Boolean);
    return o.length > 1 ? o.join(", ") : "solo festività italiane";
  }
};
