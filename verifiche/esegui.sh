#!/bin/bash
# Confronta la versione web con quella Mac (serve la cartella del progetto Mac, un livello sopra).
# Uso: verifiche/esegui.sh <foto> <cartella di lavoro>
set -e
W="$(cd "$(dirname "$0")/.." && pwd)"; M="$W/.."; FOTO="$1"; D="$2"; mkdir -p "$D"
python3 - "$W" "$D" <<'PY'
import json, pathlib, sys
w, d = map(pathlib.Path, sys.argv[1:])
json.dump({"font": [str(p) for p in sorted((w/"font").rglob("*.ttf"))], "temi": [str(p) for p in sorted((w/"temi").glob("*.json"))]}, open(d/"ingresso.json", "w"))
PY
"$M/.build/debug/Verifiche" --riferimento-web "$FOTO" "$D"
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc "$W"/src/0[1-5]*.js "$W/verifiche/prova.js" -- "$FOTO" "$D"
ls "$W/temi" | sed "s/.json//" | xargs -P 4 -I{} "$M/.build/debug/Verifiche" --confronta-web "$D" {}
