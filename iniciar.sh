#!/bin/bash
# Liga o Coaxo neste computador. Para desligar: Ctrl+C.
cd "$(dirname "$0")/apps/legacy" || exit 1
porta=8000
while (exec 3<>/dev/tcp/127.0.0.1/$porta) 2>/dev/null; do porta=$((porta + 1)); done
echo
echo "  Coaxo ligado. Abra no navegador:  http://localhost:$porta"
echo "  Para desligar, aperte Ctrl+C nesta janela."
echo
( sleep 1; cmd.exe /c start "http://localhost:$porta" || xdg-open "http://localhost:$porta" ) >/dev/null 2>&1 &
exec python3 -m http.server "$porta" >/dev/null 2>&1
