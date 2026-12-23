#!/bin/bash
# Tutte le verifiche: calcoli senza browser, poi il calendario intero fatto dalla pagina confrontato con quello del Mac
# (serve la cartella del progetto Mac, un livello sopra, con `swift build` già fatto).
# Uso: verifiche/esegui.sh <cartella con 12 foto> <cartella di lavoro> [cartella foto per il Mac]
W="$(cd "$(dirname "$0")/.." && pwd)"; V="$W/../.build/debug/Verifiche"; D="$2"; mkdir -p "$D"; rm -f "$D"/web-*.pdf "$D"/mac-*.pdf; E=0
python3 - "$W" "$D" <<'PY'
import json, pathlib, sys
w, d = map(pathlib.Path, sys.argv[1:])
json.dump({"font": [str(p) for p in sorted((w/"font").rglob("*.ttf"))], "temi": [str(p) for p in sorted((w/"temi").glob("*.json"))]}, open(d/"ingresso.json", "w"))
PY
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc "$W"/src/0[1-5]*.js "$W/verifiche/prova.js" -- "$D/ingresso.json" & A=$!
"$V" --riferimento-web "${3:-$1}" "$D" & B=$!
python3 "$W/verifiche/browser.py" "$1" "$D" & C=$!
for x in $A $B $C; do wait $x || E=1; done
ls "$W/temi" | sed "s/.json//" | xargs -P 5 -I{} "$V" --confronta-web "$D" {} || E=1
[ $E = 0 ] && echo "TUTTO BENE" || echo "CI SONO PROBLEMI"; exit $E
