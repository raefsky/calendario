#!/bin/bash
# Prova il pacchetto su una Debian 13 usa e getta (contenitore): da non lanciare sul proprio computer, installa e rimuove programmi.
# Uso, da amministratore: verifiche/debian.sh <pacchetto.deb> <cartella dei risultati>
set -eu
W="$(cd "$(dirname "$0")/.." && pwd)"; DEB="$(readlink -f "$1")"; E="$2"; mkdir -p "$E"; P=calendario-dautore
bene() { echo "ok  $*" | tee -a "$E/esito.txt"; }
. /etc/os-release; echo "$PRETTY_NAME, $(dpkg --print-architecture)" | tee "$E/esito.txt"; [ "$VERSION_ID" = 13 ] && [ "$(dpkg --print-architecture)" = amd64 ]
export DEBIAN_FRONTEND=noninteractive
apt-get install -y "$DEB" > "$E/installazione.txt" 2>&1; bene "installato con apt insieme a Chromium $(dpkg-query -W -f '${Version}' chromium)"
apt-get install -y --no-install-recommends xvfb xauth dbus-x11 xfwm4 libgtk-3-bin libgtk-3-0t64 hicolor-icon-theme gir1.2-gtk-3.0 python3-gi desktop-file-utils lintian imagemagick poppler-utils x11-utils xdotool fonts-noto-core man-db >> "$E/installazione.txt" 2>&1
dpkg --verify $P; (cd / && md5sum -c --quiet /var/lib/dpkg/info/$P.md5sums); cmp "$W/index.html" /usr/share/$P/index.html; bene "file installati integri"
lintian --tag-display-limit 0 "$DEB" | tee "$E/lintian.txt" || true; ! grep '^E:' "$E/lintian.txt"; bene "lintian senza errori"
desktop-file-validate /usr/share/applications/$P.desktop; bene "voce di menu valida"
useradd -m prova; chown prova "$E"; cat > /tmp/sessione.sh <<'FINE'
set -eu; E="$1"; W="$2"; P=calendario-dautore; cd "$HOME"
python3 - <<'PY'
import gi; gi.require_version("Gtk", "3.0"); from gi.repository import Gio, Gtk
a = [x for x in Gio.AppInfo.get_all() if x.get_id() == "calendario-dautore.desktop"]; assert a and a[0].should_show(), "voce non nel menu"
for d in (16, 32, 48, 256): i = Gtk.IconTheme.get_default().lookup_icon("calendario-dautore", d, 0); assert i and "calendario-dautore" in i.get_filename(); print(a[0].get_display_name(), d, i.get_filename())
PY
xfwm4 >/dev/null 2>&1 & sleep 1
gtk-launch $P > "$E/avvio.txt" 2>&1 &
for i in $(seq 60); do F=$(xdotool search --onlyvisible --class $P 2>/dev/null | head -1 || true); [ -n "$F" ] && break; sleep .5; done
[ -n "$F" ] || { echo "Finestra non trovata"; tail -20 "$E/avvio.txt"; ps -u "$(id -u)" -o pid,args | cut -c1-200 | head -20; xwininfo -root -tree | head -40; import -window root "$E/avvio.png"; exit 1; }
sleep 7; xprop -id "$F" WM_CLASS _NET_WM_NAME | tee "$E/finestra.txt"; import -window root "$E/avvio.png"
ls "$HOME/.config/$P" >/dev/null
pkill -u "$(id -u)" chromium || true; sleep 1
mkdir -p foto; for n in 01 02 03 04 05 06 07 08 09 10 11 12; do case $n in 03|07) e=tif;; 04|11) e=png;; *) e=jpg;; esac; convert -size 1500x2000 plasma:fractal -seed $n -colorspace sRGB foto/$n.$e; done
BROWSER=chromium python3 "$W/verifiche/interfaccia.py" foto "$E"
BROWSER=chromium python3 "$W/verifiche/interfaccia.py" foto "$E" creato
FINE
su prova -c "LANG=C.UTF-8 dbus-run-session xvfb-run -a -s '-screen 0 1360x900x24' bash /tmp/sessione.sh '$E' '$W'" 2>&1 | tee "$E/sessione.txt"; [ "${PIPESTATUS[0]}" = 0 ]
grep -q '"calendario-dautore"' "$E/finestra.txt"; bene "avviato dal menu in una finestra propria, con la sua icona"
grep -q '^Interfaccia | procedura' "$E/sessione.txt"; bene "procedura guidata, comandi ed esportazioni usati con il Chromium di Debian"
pdffonts "$E/ui-calendario.pdf" | tee "$E/font.txt"; ! awk 'NR>2 && $(NF-4) != "yes"' "$E/font.txt" | grep .; [ "$(pdfinfo "$E/ui-calendario.pdf" | awk '/^Pages/{print $2}')" = 13 ]; pdftoppm -r 40 -png -f 1 -l 2 "$E/ui-calendario.pdf" "$E/pdf"; bene "PDF di 13 pagine con font incorporati"
man -w $P >/dev/null; bene "pagina di manuale"
apt-get remove -y $P >> "$E/installazione.txt" 2>&1; [ ! -e /usr/share/$P ] && [ ! -e /usr/bin/$P ] && [ ! -e /usr/share/applications/$P.desktop ] && [ -d /home/prova/.config/$P ]; bene "rimosso senza lasciare file di sistema; il lavoro dell'utente resta"
echo "TUTTO BENE" | tee -a "$E/esito.txt"
