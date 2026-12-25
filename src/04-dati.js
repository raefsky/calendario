// Dati di generazione (prompt, seme, modello…) scritti nel file da programmi come Draw Things. Stesse regole della versione Mac.
const DatiFoto = (() => {
  const entita = s => s.replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  // I testi contenuti in un blocco XMP: fra i tag e negli attributi.
  const xmp = s => [...s.matchAll(/>([^<]+)</g), ...s.matchAll(/="([^"]*)"/g)].map(m => entita(m[1]).trim()).filter(Boolean);
  const pieno = m => m.prompt || m.seed || m.modello ? m : null;
  function json(s) {
    s = s.trim(); if (s[0] !== "{") return null; let o; try { o = JSON.parse(s); } catch { return null; }
    const m = {}, k = { prompt: ["c", "prompt", "Prompt", "positive_prompt"], promptNegativo: ["uc", "negative_prompt", "negativePrompt", "Negative prompt"], seed: ["seed", "Seed"], modello: ["model", "Model", "model_name", "modelName"],
      campionatore: ["sampler", "Sampler", "sampler_name"], passi: ["steps", "Steps"], guida: ["scale", "cfg", "guidance_scale", "CFG scale", "cfg_scale"], dimensione: ["size", "Size"] };
    for (const [n, l] of Object.entries(k)) { const v = l.map(x => o[x]).find(v => (typeof v === "string" && v) || typeof v === "number"); if (v !== undefined) m[n] = String(v); }
    return pieno(m);
  }
  function parametri(s) {
    if (!/Seed:|Steps:/.test(s)) return null;
    const m = {}, testo = []; let resto = "";
    for (const r of s.split("\n")) { if (r.startsWith("Negative prompt:")) m.promptNegativo = r.slice(16).trim(); else if (/Steps:|Seed:/.test(r)) resto += r; else if (m.promptNegativo === undefined) testo.push(r); }
    const p = testo.join("\n").trim(); if (p) m.prompt = p; const nomi = { Seed: "seed", Model: "modello", Sampler: "campionatore", Steps: "passi", "CFG scale": "guida", "Guidance Scale": "guida", Size: "dimensione" };
    for (const x of resto.split(",")) { const i = x.indexOf(":"); if (i > 0 && nomi[x.slice(0, i).trim()]) m[nomi[x.slice(0, i).trim()]] = x.slice(i + 1).trim(); }
    return pieno(m);
  }
  // testi: [[dove, testo]]. Prima il JSON, poi il testo in stile «parameters».
  function cerca(testi) { for (const f of [json, parametri]) for (const [origine, s] of testi) { const m = f(s); if (m) return { ...m, origine }; } return null; }
  return { cerca, xmp };
})();
