// Curiosità facoltative: fasi lunari, equinozi, solstizi (Meeus, «Astronomical Algorithms», cap. 27 e 49) e festività di
// Russia, Cina, Vietnam e Giappone. Stesse formule e stessi limiti della versione Mac.
const Astro = (() => {
  const rad = g => g % 360 * Math.PI / 180, memoria = new Map();
  // fase: 0 luna nuova, 1 primo quarto, 2 luna piena, 3 ultimo quarto.
  function jdeFase(k, fase) {
        const T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T
        let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4
        const E = 1 - 0.002516 * T - 0.0000074 * T2
        const M = rad(2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3)
        const Mp = rad(201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4)
        const F = rad(160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4)
        const O = rad(124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3)

        let c = 0
        if (fase % 2 === 0) {
            const n = fase === 0
            c += (n ? -0.40720 : -0.40614) * Math.sin(Mp)
            c += (n ? 0.17241 : 0.17302) * E * Math.sin(M)
            c += (n ? 0.01608 : 0.01614) * Math.sin(2 * Mp)
            c += (n ? 0.01039 : 0.01043) * Math.sin(2 * F)
            c += (n ? 0.00739 : 0.00734) * E * Math.sin(Mp - M)
            c += (n ? -0.00514 : -0.00515) * E * Math.sin(Mp + M)
            c += (n ? 0.00208 : 0.00209) * E * E * Math.sin(2 * M)
            c += -0.00111 * Math.sin(Mp - 2 * F)
            c += -0.00057 * Math.sin(Mp + 2 * F)
            c += 0.00056 * E * Math.sin(2 * Mp + M)
            c += -0.00042 * Math.sin(3 * Mp)
            c += 0.00042 * E * Math.sin(M + 2 * F)
            c += 0.00038 * E * Math.sin(M - 2 * F)
            c += -0.00024 * E * Math.sin(2 * Mp - M)
            c += -0.00017 * Math.sin(O)
            c += -0.00007 * Math.sin(Mp + 2 * M)
            c += 0.00004 * Math.sin(2 * Mp - 2 * F)
            c += 0.00004 * Math.sin(3 * M)
            c += 0.00003 * Math.sin(Mp + M - 2 * F)
            c += 0.00003 * Math.sin(2 * Mp + 2 * F)
            c += -0.00003 * Math.sin(Mp + M + 2 * F)
            c += 0.00003 * Math.sin(Mp - M + 2 * F)
            c += -0.00002 * Math.sin(Mp - M - 2 * F)
            c += -0.00002 * Math.sin(3 * Mp + M)
            c += 0.00002 * Math.sin(4 * Mp)
        } else {
            c += -0.62801 * Math.sin(Mp)
            c += 0.17172 * E * Math.sin(M)
            c += -0.01183 * E * Math.sin(Mp + M)
            c += 0.00862 * Math.sin(2 * Mp)
            c += 0.00804 * Math.sin(2 * F)
            c += 0.00454 * E * Math.sin(Mp - M)
            c += 0.00204 * E * E * Math.sin(2 * M)
            c += -0.00180 * Math.sin(Mp - 2 * F)
            c += -0.00070 * Math.sin(Mp + 2 * F)
            c += -0.00040 * Math.sin(3 * Mp)
            c += -0.00034 * E * Math.sin(2 * Mp - M)
            c += 0.00032 * E * Math.sin(M + 2 * F)
            c += 0.00032 * E * Math.sin(M - 2 * F)
            c += -0.00028 * E * E * Math.sin(Mp + 2 * M)
            c += 0.00027 * E * Math.sin(2 * Mp + M)
            c += -0.00017 * Math.sin(O)
            c += -0.00005 * Math.sin(Mp - M - 2 * F)
            c += 0.00004 * Math.sin(2 * Mp + 2 * F)
            c += -0.00004 * Math.sin(Mp + M + 2 * F)
            c += 0.00004 * Math.sin(Mp - 2 * M)
            c += 0.00003 * Math.sin(Mp + M - 2 * F)
            c += 0.00003 * Math.sin(3 * M)
            c += 0.00002 * Math.sin(2 * Mp - 2 * F)
            c += 0.00002 * Math.sin(Mp - M + 2 * F)
            c += -0.00002 * Math.sin(3 * Mp + M)
            const W = 0.00306 - 0.00038 * E * Math.cos(M) + 0.00026 * Math.cos(Mp) - 0.00002 * Math.cos(Mp - M) + 0.00002 * Math.cos(Mp + M) + 0.00002 * Math.cos(2 * F)
            c += fase === 1 ? W : -W
        }
        jde += c
        // Correzioni planetarie, comuni a tutte le fasi.
        const A = [
            [0.000325, 299.77, 0.107408], [0.000165, 251.88, 0.016321], [0.000164, 251.83, 26.651886],
            [0.000126, 349.42, 36.412478], [0.000110, 84.66, 18.206239], [0.000062, 141.74, 53.303771],
            [0.000060, 207.14, 2.453732], [0.000056, 154.84, 7.306860], [0.000047, 34.52, 27.261239],
            [0.000042, 207.19, 0.121824], [0.000040, 291.34, 1.844379], [0.000037, 161.72, 24.198154],
            [0.000035, 239.56, 25.513099], [0.000023, 331.55, 3.592518]]
        A.forEach(([m, a0, a1], i) => { jde += m * Math.sin(rad(a0 + a1 * k - (i ? 0 : 0.009173 * T2))); });
        return jde;
  }
  // fase: 4 equinozio di primavera, 5 solstizio d'estate, 6 equinozio d'autunno, 7 solstizio d'inverno.
  function jdeStagione(anno, fase) {
        const Y = (anno - 2000) / 1000, Y2 = Y * Y, Y3 = Y2 * Y, Y4 = Y3 * Y
        const jde0 = [
          2451623.80984 + 365242.37404 * Y + 0.05169 * Y2 - 0.00411 * Y3 - 0.00057 * Y4,
          2451716.56767 + 365241.62603 * Y + 0.00325 * Y2 + 0.00888 * Y3 - 0.00030 * Y4,
          2451810.21715 + 365242.01767 * Y - 0.11575 * Y2 + 0.00337 * Y3 + 0.00078 * Y4,
          2451900.05952 + 365242.74049 * Y - 0.06223 * Y2 - 0.00823 * Y3 + 0.00032 * Y4][fase - 4]
        const T = (jde0 - 2451545.0) / 36525
        const W = rad(35999.373 * T - 2.47)
        const dL = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W)
        const termini = [
            [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112],
            [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906],
            [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
            [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328],
            [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848],
            [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074]]
        return jde0 + 0.00001 * termini.reduce((s, x) => s + x[0] * Math.cos(rad(x[1] + x[2] * T)), 0) / dL;
  }
  // Differenza fra tempo dinamico e universale, in secondi (Espenak e Meeus).
  function deltaT(y) {
    let t = y - 1975, u = (y - 1820) / 100;
    if (y >= 1961 && y < 1986) return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718;
    t = y - 2000;
    if (y >= 1986 && y < 2005) return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
    if (y >= 2005 && y < 2050) return 62.92 + 0.32217 * t + 0.005589 * t * t;
    return -20 + 32 * u * u - (y >= 2050 && y < 2150 ? 0.5628 * (2150 - y) : 0);
  }
  const roma = new Intl.DateTimeFormat("en-u-ca-gregory", { timeZone: "Europe/Rome", year: "numeric", month: "numeric", day: "numeric" });
  function giorno(jde) {
    const jd = jde - deltaT(2000 + (jde - 2451545) / 365.25) / 86400, p = Object.fromEntries(roma.formatToParts(new Date((jd - 2440587.5) * 864e5)).map(x => [x.type, +x.value]));
    return [p.year, Cal.numero(p.year, p.month, p.day)];
  }
  const nomi = ["Luna nuova", "Primo quarto", "Luna piena", "Ultimo quarto", "Equinozio di primavera", "Solstizio d'estate", "Equinozio d'autunno", "Solstizio d'inverno"];
  // Giorno (numero) → fasi e stagioni che vi cadono, in ora italiana.
  function perGiorno(anno, lune, stagioni) {
    const c = [anno, lune, stagioni].join(); if (memoria.has(c)) return memoria.get(c);
    const m = new Map(), metti = (jde, f) => { const [a, n] = giorno(jde); if (a === anno) m.set(n, [...(m.get(n) || []), f]); };
    if (lune) { const k0 = Math.floor((anno - 2000) * 12.3685) - 2; for (let i = 0; i < 17; i++) for (let f = 0; f < 4; f++) metti(jdeFase(k0 + i + f * .25, f), f); }
    if (stagioni) for (let f = 4; f < 8; f++) metti(jdeStagione(anno, f), f);
    memoria.set(c, m); return m;
  }
  return { perGiorno, nomi };
})();

const Estere = (() => {
  const memoria = new Map();
  const sigle = { russia: "RU", cina: "CN", vietnam: "VN", giappone: "JP" };
  // Giorni dell'anno (in base 36, contati da 0) in cui cadono 1-1, 3-10, 5-5 e 8-15 del calendario cinese, 1990-2100, presi dalla
  // versione Mac. Non si usa il calendario del browser: Chromium sbaglia di un giorno quando la luna nuova è vicina a mezzanotte (2027).
  const LUNARI = "0q2m437n19354m7c0y2u4c720m2i4u7k14314j7a0u2q486z1d394r7i112x4f760r2n457p1a364o7e0z2w4d730n2k4v7l16334l7b0v2s4a710l3a4t7j132z4h780s2o467q1c374p7f112x4f750p2m437n18344m7c0x2t4c720m2i4u7l14304i790u2q486y1d394q7h122y4g760r2n457o1a364o7e0z2v4d730o2k4w7m16324k7b0v2r49700l3a4s7j14304h780s2o467q1b374p7f102x4f750p2m447o17344m7c0x2t4b720m2i4u7l15314j7a0u2q476y1d394q7h122y4g760r2o467p19364o7e0y2v4d730n2k427m16324l7b0v2r49700l3a4s7i14304h770t2p477q1b374p7f102w4e750p2l447o18344m7d0w2s4a710m2i4t7k15314j790v2r486y1d394q7g122y4g760r2n457p19364o7f0y2u4c730n2j4v7m16324k7b0w2s4a700k2h4s7i13304h770s2p477q1b384q7g0z2w4e750p2l437n18344m7d0x2t4b720m2i4t7j15314j790u2q486y1d394r7h112x4g760q2m457p19354n7e0z2v4d730n2j4u7l16324k7a0w2s4a700l2h4t7j132z4h770s2o477q1b374p7g102w4e750p2l427n18344l7c0x2t4b710n2j4u7k14314j780t2q486y1c394r7h112y4g770q2m447p19354n7e0z2v4c730o2k4v7l16324k7a0v2s4a6z0k3a4t7j13304i78";
  function lunare(a) {
    const i = (a - 1990) * 8, m = {}; if (a < 1990 || a > 2100) return m;
    ["1-1", "3-10", "5-5", "8-15"].forEach((k, j) => { m[k] = Cal.numero(a, 1, 1) + parseInt(LUNARI.substr(i + j * 2, 2), 36); }); return m;
  }
  const lunedi = (n, a, m) => { const p = Cal.numero(a, m, 1); return p + (8 - Cal.giornoSettimana(p)) % 7 + (n - 1) * 7; };
  const calcola = {
    russia: (a, N) => [1, 2, 3, 4, 5, 6, 7, 8].map(g => N(1, g)).concat(N(2, 23), N(3, 8), N(5, 1), N(5, 9), N(6, 12), N(11, 4)),
    cina(a, N) {
      const l = lunare(a), c = l["1-1"], y = a % 100, f = [N(1, 1), N(4, Math.floor(y * .2422 + 4.81) - Math.floor(y / 4)), N(5, 1), N(5, 2), l["5-5"], l["8-15"], N(10, 1), N(10, 2), N(10, 3)];
      return c && Cal.data(c).mese <= 2 ? f.concat(c - 1, c, c + 1, c + 2) : f;
    },
    vietnam(a, N) { const l = lunare(a), c = l["1-1"], f = [N(1, 1), l["3-10"], N(4, 30), N(5, 1), N(9, 2)]; return c && Cal.data(c).mese <= 2 ? f.concat(c - 1, c, c + 1, c + 2) : f; },
    giappone(a, N) {
      const y = a - 1980, eq = b => Math.trunc(b + .242194 * y - Math.floor(y / 4)), dentro = n => Cal.data(n).anno === a;
      const f = [N(1, 1), lunedi(2, a, 1), N(2, 11), N(2, 23), N(3, eq(20.8431)), N(4, 29), N(5, 3), N(5, 4), N(5, 5), lunedi(3, a, 7), N(8, 11), lunedi(3, a, 9), N(9, eq(23.2488)), lunedi(2, a, 10), N(11, 3), N(11, 23)], s = new Set(f);
      for (const n of [...f]) if (!s.has(n + 1) && s.has(n + 2) && Cal.giornoSettimana(n + 1) !== 7 && dentro(n + 1)) { f.push(n + 1); s.add(n + 1); }
      for (const n of [...f]) if (Cal.giornoSettimana(n) === 7) { let d = n + 1; while (s.has(d)) d++; if (dentro(d)) { f.push(d); s.add(d); } }
      return f;
    }
  };
  function giorni(paese, a) { const k = paese + a; if (!memoria.has(k)) memoria.set(k, new Set(calcola[paese](a, (m, g) => Cal.numero(a, m, g)).filter(Boolean))); return memoria.get(k); }
  return { giorni, sigle };
})();
