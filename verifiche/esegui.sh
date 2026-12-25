#!/bin/bash
# Tutte le verifiche: calcoli senza browser, poi il calendario intero fatto dalla pagina confrontato con quello del Mac
# (serve la cartella del progetto Mac, un livello sopra, con `swift build` già fatto).
# Uso: verifiche/esegui.sh <cartella con 12 foto> <cartella di lavoro> [cartella foto per il Mac]
W="$(cd "$(dirname "$0")/.." && pwd)"; V="$W/../.build/debug/Verifiche"; D="$2"; mkdir -p "$D"; rm -f "$D"/web-*.pdf "$D"/mac-*.pdf "$D"/web-*.zip; [ -x "$V" ] || { echo "Manca $V: serve swift build"; exit 1; }; E=0
python3 - "$W" "$D" <<'PY'
import json, pathlib, sys
w, d = map(pathlib.Path, sys.argv[1:])
json.dump({"font": [str(p) for p in sorted((w/"font").rglob("*.ttf"))], "temi": [str(p) for p in sorted((w/"temi").glob("*.json"))]}, open(d/"ingresso.json", "w"))
PY
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc "$W"/src/0[1-5]*.js "$W/verifiche/prova.js" -- "$D/ingresso.json" & A=$!
"$V" --riferimento-web "${3:-$1}" "$D" & B=$!
python3 "$W/verifiche/browser.py" "$1" "$D" & C=$!
# Progetti: dal Mac alla pagina e ritorno. Quello della Fase 5 ha solo quattro stili e una foto TIFF.
{ "$V" --progetti-web "${3:-$1}" "$D" && rm -f "$D/vecchio.calendario.zip" && ditto -c -k --sequesterRsrc --keepParent "$W/../Esempi/Fase 5/Prova.calendario" "$D/vecchio.calendario.zip" &&
  python3 "$W/verifiche/progetti.py" "$D" "$D/vecchio.calendario.zip" "$D"/progetto-?.calendario.zip; } & P=$!
{ rm -f "$D/pulsanti.calendario.zip"; ditto -c -k --keepParent "$W/../Esempi/Fase 5/Prova.calendario" "$D/pulsanti.calendario.zip" && python3 "$W/verifiche/progetti.py" --pulsanti "$D" "$D/pulsanti.calendario.zip"; } & Q=$!
python3 "$W/verifiche/interfaccia.py" "$1" "$D" & I=$!
for x in $A $B $C $P $Q $I; do wait $x || E=1; done
"$V" --ritorno-web "$W/../Esempi/Fase 5/Prova.calendario" "$D/web-vecchio.zip" || E=1; "$V" --ritorno-web - "$D/web-nuovo.zip" || E=1; "$V" --ritorno-web - "$D/ui-opzioni.zip" || E=1
for i in 1 2 3 4; do "$V" --ritorno-web "$D/progetto-$i.calendario" "$D/web-progetto-$i.zip" || E=1; done
{ ls "$W/temi" | sed "s/.json//"; printf "progetto-%s\n" 1 2 3 4; } | xargs -P 5 -I{} "$V" --confronta-web "$D" {} || E=1
[ $E = 0 ] && echo "TUTTO BENE" || echo "CI SONO PROBLEMI"; exit $E
