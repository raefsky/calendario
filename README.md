# Calendario d'Autore (web)

Calendari fotografici da stampare, in una sola pagina che funziona nel browser anche senza internet.
Le foto restano sul computer: niente viene caricato in rete.

**Stato: prototipo.** Per ora c'è solo gennaio 2027 in A3 verticale, con dieci stili, una foto (JPEG o PNG), zoom e PDF.

## Usarlo

Apri `index.html` con Chromium. Scegli lo stile e la foto, inquadrala trascinandola, poi «Esporta il PDF».

Il PDF è RGB, con testo vettoriale, font incorporati, abbondanza di 3 mm, TrimBox e BleedBox, segni di taglio facoltativi.
La foto entra nel PDF senza essere ricompressa. Non sono gestiti CMYK e PDF/X.

## Modificarlo

Il codice è in `src/`, gli stili in `temi/`. Dopo una modifica: `python3 costruisci.py` ricrea `index.html`.
Le prove in `verifiche/` confrontano ogni pagina con quella della versione Mac e richiedono quel progetto.

## Licenze

I font in `font/` sono distribuiti con licenza SIL Open Font License: il testo è accanto a ciascun font.
