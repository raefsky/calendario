#!/usr/bin/env python3
"""Crea il pacchetto per Debian 13 senza strumenti Debian: basta Python. Lo stesso contenuto dà sempre lo stesso file.
Uso: python3 debian/pacchetto.py <cartella di uscita>   Per installarlo: sudo apt install ./calendario-dautore_<versione>_all.deb"""
import calendar, email.utils, gzip, hashlib, io, lzma, pathlib, re, sys, tarfile
W = pathlib.Path(__file__).resolve().parent.parent; D = W / "debian"
registro = (D / "changelog").read_text("utf-8"); versione = re.match(r"\S+ \((\S+)\)", registro)[1]
data = int(calendar.timegm(email.utils.parsedate_tz(re.search(r"^ -- .*?>  (.*)$", registro, re.M)[1])[:9])) - 3600
chi = "raefsky <raefsky@users.noreply.github.com>"; gz = lambda s: gzip.compress(s.encode(), 9, mtime=data)

def riquadro(testo): return "".join(" " + (r if r.strip() else ".") + "\n" for r in testo.strip().splitlines())
def licenze():
    out = f"Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/\nUpstream-Name: Calendario d'Autore\nSource: https://github.com/raefsky/calendario\n\nFiles: *\nCopyright: 2026 raefsky\nLicense: PolyForm-Noncommercial-1.0.0\n"
    ofl = ""
    for f in sorted((W / "font").glob("*/OFL.txt")):
        t = f.read_text("utf-8"); righe = [r for r in t.splitlines() if re.match(r"Copyright\s.*\d{4}", r)]; ofl = ofl or t[t.index("-----"):]
        out += f"\nFiles: font/{f.parent.name}/*\nCopyright: " + "\n ".join(re.sub(r"^Copyright\s+(©\s*|\(c\)\s*)?", "", r) for r in righe) + "\nLicense: OFL-1.1\nComment: I font sono contenuti in index.html.\n"
    return out + "\nLicense: PolyForm-Noncommercial-1.0.0\n" + riquadro((W / "LICENSE").read_text("utf-8")) + "\nLicense: OFL-1.1\n" + riquadro(ofl)

file = {"usr/bin/calendario-dautore": ((D / "calendario-dautore").read_bytes(), 0o755), "usr/share/calendario-dautore/index.html": (W / "index.html").read_bytes(), "usr/share/applications/calendario-dautore.desktop": (D / "calendario-dautore.desktop").read_bytes(),
        "usr/share/icons/hicolor/scalable/apps/calendario-dautore.svg": (W / "icona/calendario-dautore.svg").read_bytes(), "usr/share/man/man1/calendario-dautore.1.gz": gz((D / "calendario-dautore.1").read_text("utf-8")),
        "usr/share/doc/calendario-dautore/copyright": licenze().encode(), "usr/share/doc/calendario-dautore/changelog.gz": gz(registro)}
for i in (W / "icona").glob("*.png"): file[f"usr/share/icons/hicolor/{i.stem}x{i.stem}/apps/calendario-dautore.png"] = i.read_bytes()
file = {k: v if isinstance(v, tuple) else (v, 0o644) for k, v in sorted(file.items())}

def archivio(voci):  # tar.xz con proprietario root e date fisse
    b = io.BytesIO()
    with tarfile.open(fileobj=b, mode="w", format=tarfile.USTAR_FORMAT) as t:
        cartelle = sorted({"."} | {str(pathlib.PurePosixPath("./" + k).parents[i]) for k in voci for i in range(len(pathlib.PurePosixPath(k).parents))} - {""})
        for nome, (dati, modo) in [(c, (None, 0o755)) for c in cartelle] + list(voci.items()):
            i = tarfile.TarInfo("./" if nome == "." else "./" + nome); i.mtime, i.mode, i.uname, i.gname = data, modo, "root", "root"
            if dati is None: i.type = tarfile.DIRTYPE; t.addfile(i)
            else: i.size = len(dati); t.addfile(i, io.BytesIO(dati))
    return lzma.compress(b.getvalue(), preset=6)

# chromium-sandbox: Chromium non parte dove il nucleo vieta gli spazi utente non privilegiati; Debian non lo installa da sé.
control = f"""Package: calendario-dautore
Version: {versione}
Section: graphics
Priority: optional
Architecture: all
Depends: chromium, chromium-sandbox
Installed-Size: {sum(-(-len(d) // 1024) for d, _ in file.values()) + 30}
Maintainer: {chi}
Homepage: https://github.com/raefsky/calendario
Description: create printable photo calendars from your own pictures
 Calendario d'Autore lays out a cover and twelve monthly pages around your
 photos, in ten typographic styles, A3 or A4. It exports PDF files with vector
 text, bleed and optional crop marks, or PNG and JPEG images.
 .
 It opens in its own Chromium window, works offline and never sends photos
 anywhere. The interface is in Italian.
"""
somme = "".join(f"{hashlib.md5(d).hexdigest()}  {k}\n" for k, (d, _) in file.items())
pezzi = [("debian-binary", b"2.0\n"), ("control.tar.xz", archivio({"control": (control.encode(), 0o644), "md5sums": (somme.encode(), 0o644)})), ("data.tar.xz", archivio(file))]
out = pathlib.Path(sys.argv[1]) / f"calendario-dautore_{versione}_all.deb"
with open(out, "wb") as f:
    f.write(b"!<arch>\n")
    for nome, d in pezzi: f.write(f"{nome:<16}{data:<12}{0:<6}{0:<6}{'100644':<8}{len(d):<10}`\n".encode() + d + (b"\n" if len(d) % 2 else b""))
print(out, f"{out.stat().st_size / 1e6:.1f} MB", hashlib.sha256(out.read_bytes()).hexdigest())
