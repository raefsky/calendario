# Calendario d'Autore (web)

Calendari fotografici da stampare, in una sola pagina che funziona nel browser anche senza internet.
Le foto restano sul computer: niente viene caricato in rete.

Copertina con il collage delle foto e dodici mesi, anni dal 1990 al 2100, A3 e A4, dieci stili modificabili. Le stesse opzioni
della versione Mac: procedura guidata, layout, colori, caratteri, composizione, sfondo, festività, patrono, fasi lunari,
tavolo luminoso, controlli di prestampa, esportazione in PDF, PNG e JPEG.

## Installarlo su Debian 13

Scarica `calendario-dautore_1.4.0_all.deb` dalla pagina delle versioni e installalo:

```
sudo apt install ./calendario-dautore_1.4.0_all.deb
```

Compare nel menu, fra i programmi di grafica, e si apre in una finestra propria. Usa Chromium, che viene installato se manca.
Il lavoro in corso sta in `~/.config/calendario-dautore` e resta anche se si toglie il pacchetto.

## Usarlo senza installare

Apri `index.html` con Chromium, Chrome o Edge. All'avvio una procedura in sette passi chiede anno, formato, stile, copertina, opzioni e foto;
si può chiudere e fare tutto a mano. Le foto (JPEG, PNG, TIFF) riempiono i mesi in ordine di nome e si inquadrano trascinandole.
«Tavolo luminoso» mostra i dodici mesi insieme: trascinandone uno su un altro si cambia l'ordine.

«Esporta…» controlla prima risoluzione, foto mancanti, margini e date. Il PDF è RGB, con testo vettoriale, font incorporati,
abbondanza, TrimBox e BleedBox, segni di taglio facoltativi; le foto non perdono qualità. Non sono gestiti CMYK e PDF/X.

Tasti: Ctrl+Z annulla, Ctrl+S salva, Ctrl+O apre, Ctrl+I aggiunge foto, Ctrl+E esporta, Ctrl+L tavolo luminoso, Ctrl+G guide,
Ctrl+Maiusc+P anteprima, PagSu e PagGiù cambiano pagina, + − 0 zoom della foto.

## Salvare e scambiare i progetti

«Salva» scrive un file `Nome.calendario.zip`: contiene il progetto e le foto originali, identiche. È lo stesso pacchetto `.calendario`
della versione Mac: sul Mac basta un doppio clic sullo zip per riaverlo. Al contrario, sul Mac si comprime il progetto
(clic destro, Comprimi) e qui si usa «Apri…», oppure si trascina nella pagina la cartella `.calendario`.

Se la pagina si chiude, alla riapertura si ritrova l'ultimo lavoro. Cancellare i dati del browser lo elimina: per conservarlo serve il file.
Nei caratteri si scelgono quelli inclusi; un progetto Mac che usa un carattere di sistema qui viene mostrato con EB Garamond.

## Modificarlo

Il codice è in `src/`, gli stili in `temi/`. Dopo una modifica: `python3 costruisci.py` ricrea `index.html`.
`verifiche/esegui.sh` controlla date e testi, confronta ogni pagina con quella della versione Mac
e prova lo scambio dei progetti nei due versi. Richiede il progetto Mac. `verifiche/interfaccia.py` usa la pagina come una persona.
`debian/pacchetto.py` crea il pacchetto `.deb`; `verifiche/debian.sh` lo prova su Debian 13, a ogni modifica, con GitHub Actions.

## Licenze

Il programma è distribuito con licenza PolyForm Noncommercial 1.0.0 (vedi `LICENSE`): uso libero, non commerciale.
I font in `font/` sono distribuiti con licenza SIL Open Font License: il testo è accanto a ciascun font.
