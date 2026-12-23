# Calendario d'Autore (web)

Calendari fotografici da stampare, in una sola pagina che funziona nel browser anche senza internet.
Le foto restano sul computer: niente viene caricato in rete.

**Stato: in lavorazione.** Calendario 2027 in A3 verticale: copertina con il collage delle foto, dodici mesi, dieci stili,
foto JPEG e PNG, PDF. **Il lavoro non si salva ancora:** esporta il PDF prima di chiudere la pagina.

## Usarlo

Apri `index.html` con Chromium. Scegli lo stile, aggiungi le foto (riempiono i mesi in ordine di nome),
inquadrale trascinandole, poi «Esporta il PDF». Per scambiare due mesi, trascina uno sull'altro nell'elenco.

Il PDF è RGB, con testo vettoriale, font incorporati, abbondanza di 3 mm, TrimBox e BleedBox, segni di taglio facoltativi.
La foto entra nel PDF senza essere ricompressa. Non sono gestiti CMYK e PDF/X.

## Modificarlo

Il codice è in `src/`, gli stili in `temi/`. Dopo una modifica: `python3 costruisci.py` ricrea `index.html`.
`verifiche/esegui.sh` controlla date e testi e confronta ogni pagina con quella della versione Mac e richiedono quel progetto.

## Licenze

I font in `font/` sono distribuiti con licenza SIL Open Font License: il testo è accanto a ciascun font.
