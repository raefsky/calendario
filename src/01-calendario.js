// Date, festività e griglia del mese. Stessi algoritmi della versione Mac, senza dipendere dall'orologio del computer.
const Cal = (() => {
  const div = (a, b) => Math.trunc(a / b);
  const bisestile = a => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  const giorniNelMese = (a, m) => m === 2 ? (bisestile(a) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;

  // Numero di giorni dal 1970-01-01 (algoritmo "days from civil").
  function numero(a, m, g) {
    const y = m <= 2 ? a - 1 : a, era = div(y >= 0 ? y : y - 399, 400), yoe = y - era * 400;
    const doy = div(153 * ((m + 9) % 12) + 2, 5) + g - 1;
    return era * 146097 + yoe * 365 + div(yoe, 4) - div(yoe, 100) + doy - 719468;
  }
  function data(n) {
    const z = n + 719468, era = div(z >= 0 ? z : z - 146096, 146097), doe = z - era * 146097;
    const yoe = div(doe - div(doe, 1460) + div(doe, 36524) - div(doe, 146096), 365);
    const doy = doe - (365 * yoe + div(yoe, 4) - div(yoe, 100)), mp = div(5 * doy + 2, 153);
    const mese = mp < 10 ? mp + 3 : mp - 9;
    return { n, anno: yoe + era * 400 + (mese <= 2 ? 1 : 0), mese, giorno: doy - div(153 * mp + 2, 5) + 1 };
  }
  // 1 = lunedì … 7 = domenica.
  const giornoSettimana = n => (((n + 3) % 7) + 7) % 7 + 1;
  // ISO 8601: la settimana appartiene all'anno del suo giovedì.
  function settimanaISO(n) {
    const gio = data(n + 4 - giornoSettimana(n));
    return { anno: gio.anno, settimana: div(gio.n - numero(gio.anno, 1, 1), 7) + 1 };
  }
  // Pasqua gregoriana (Meeus/Jones/Butcher).
  function pasqua(anno) {
    const a = anno % 19, b = div(anno, 100), c = anno % 100, d = div(b, 4), e = b % 4;
    const g = div(b - div(b + 8, 25) + 1, 3), h = (19 * a + b - d - g + 15) % 30;
    const l = (32 + 2 * e + 2 * div(c, 4) - h - c % 4) % 7, m = div(a + 11 * h + 22 * l, 451);
    const t = h + l - 7 * m + 114;
    return numero(anno, div(t, 31), t % 31 + 1);
  }
  function festivita(anno, patrono) {
    const p = pasqua(anno), f = (m, g, nome) => ({ n: numero(anno, m, g), nome });
    const p1 = patrono?.attivo && patrono.giorno <= giorniNelMese(anno, patrono.mese) ? [f(patrono.mese, patrono.giorno, patrono.nome)] : [];
    return [f(1, 1, "Capodanno"), f(1, 6, "Epifania"), { n: p, nome: "Pasqua" }, { n: p + 1, nome: "Lunedì dell'Angelo" },
      f(4, 25, "Festa della Liberazione"), f(5, 1, "Festa del Lavoro"), f(6, 2, "Festa della Repubblica"), f(8, 15, "Ferragosto"),
      f(11, 1, "Ognissanti"), f(12, 8, "Immacolata Concezione"), f(12, 25, "Natale"), f(12, 26, "Santo Stefano"), ...p1]
      .map(x => ({ ...data(x.n), nome: x.nome })).sort((x, y) => x.n - y.n);
  }
  // opzioni: come nel progetto del Mac (patrono, paesiEsteri).
  function griglia(anno, mese, opzioni = {}) {
    const fest = new Set([anno - 1, anno, anno + 1].flatMap(a => festivita(a, opzioni.patrono)).map(f => f.n));
    const paesi = Object.keys(Estere.sigle).filter(p => (opzioni.paesiEsteri || []).includes(p));
    const primo = numero(anno, mese, 1), ultimo = primo + giorniNelMese(anno, mese) - 1;
    const inizio = primo - (giornoSettimana(primo) - 1), fine = ultimo + 7 - giornoSettimana(ultimo);
    const righe = [];
    for (let n = inizio; n <= fine; n += 7) {
      const caselle = [];
      for (let c = 0; c < 7; c++) {
        const d = data(n + c);
        caselle.push({ ...d, delMese: d.mese === mese && d.anno === anno, festivo: c === 6 || fest.has(d.n), estere: paesi.filter(p => Estere.giorni(p, d.anno).has(d.n)).map(p => Estere.sigle[p]) });
      }
      righe.push({ caselle, settimana: settimanaISO(n).settimana });
    }
    return { anno, mese, righe, festivita: festivita(anno, opzioni.patrono).filter(f => f.mese === mese) };
  }
  const mesi = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
  return { numero, data, giornoSettimana, settimanaISO, pasqua, festivita, griglia, giorniNelMese, mesi,
    abbreviati: ["lun", "mar", "mer", "gio", "ven", "sab", "dom"], iniziali: ["L", "M", "M", "G", "V", "S", "D"] };
})();
