# Calendario d'Autore (web)

Calendari fotografici da stampare, in una sola pagina che funziona nel browser anche senza internet.
Le foto restano sul computer: niente viene caricato in rete.

**Stato: in lavorazione.** Copertina con il collage delle foto, dodici mesi, anni dal 1990 al 2100, A3 e A4, dieci stili,
foto JPEG e PNG, fasi lunari, equinozi e solstizi, didascalie, PDF. Il lavoro si conserva nel browser e si salva in un file.

## Usarlo

Apri `index.html` con Chromium. Scegli lo stile, aggiungi le foto (riempiono i mesi in ordine di nome),
inquadrale trascinandole, poi «Esporta il PDF». Per scambiare due mesi, trascina uno sull'altro nell'elenco.

Il PDF è RGB, con testo vettoriale, font incorporati, abbondanza di 3 mm, TrimBox e BleedBox, segni di taglio facoltativi.
La foto entra nel PDF senza essere ricompressa. Non sono gestiti CMYK e PDF/X.

## Salvare e scambiare i progetti

«Salva» scrive un file `Nome.calendario.zip`: contiene il progetto e le foto originali, identiche. È lo stesso pacchetto `.calendario`
della versione Mac: sul Mac basta un doppio clic sullo zip per riaverlo. Al contrario, sul Mac si comprime il progetto
(clic destro, Comprimi) e qui si usa «Apri…», oppure si trascina nella pagina la cartella `.calendario`.

Se la pagina si chiude, alla riapertura si ritrova l'ultimo lavoro. Cancellare i dati del browser lo elimina: per conservarlo serve il file.
Le foto TIFF o HEIC di un progetto Mac restano nel progetto, ma qui non si vedono.

## Modificarlo

Il codice è in `src/`, gli stili in `temi/`. Dopo una modifica: `python3 costruisci.py` ricrea `index.html`.
`verifiche/esegui.sh` controlla date e testi, confronta ogni pagina con quella della versione Mac
e prova lo scambio dei progetti nei due versi. Richiede il progetto Mac.

## Licenze

Il programma è distribuito con licenza PolyForm Noncommercial 1.0.0 (vedi `LICENSE`): uso libero, non commerciale.
I font in `font/` sono distribuiti con licenza SIL Open Font License: il testo è accanto a ciascun font.
