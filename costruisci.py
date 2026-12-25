#!/usr/bin/env python3
"""Unisce codice, temi e font in un solo index.html che funziona anche senza internet. Uso: python3 costruisci.py"""
import base64, json, pathlib
q = pathlib.Path(__file__).parent
ordine = ["fine-art-bn", "rinascimento", "glamour-70", "art-deco", "minimale-svizzero", "zen", "bauhaus", "rivista", "botanico", "notturno"]  # lo stesso della versione Mac
temi = {t["id"]: t for t in (json.loads(p.read_text("utf-8")) for p in sorted((q / "temi").glob("*.json")))}
temi = [temi[i] for i in ordine] + [t for i, t in temi.items() if i not in ordine]
usate = {s["famiglia"] for t in temi for s in t["tipografia"].values()}
font = [base64.b64encode(p.read_bytes()).decode() for p in sorted((q / "font").rglob("*.ttf"))]
js = "\n".join(p.read_text("utf-8") for p in sorted((q / "src").glob("*.js")))
dati = "const TEMI = " + json.dumps(temi, ensure_ascii=False) + ";\nconst FONT_B64 = " + json.dumps(font) + ";\n"
html = (q / "src/pagina.html").read_text("utf-8")
from urllib.parse import quote
html = html.replace("/*ICONA*/", quote((q / "icona/calendario-dautore.svg").read_text("utf-8")))
html = html.replace("/*STILE*/", (q / "src/stile.css").read_text("utf-8")).replace("/*CODICE*/", (dati + js).replace("</script", "<\\/script"))
(q / "index.html").write_text(html, "utf-8")
print(f"index.html: {(q / 'index.html').stat().st_size / 1e6:.1f} MB, {len(temi)} stili, {len(font)} font, famiglie usate: {', '.join(sorted(usate))}")
