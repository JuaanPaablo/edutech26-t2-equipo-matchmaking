#!/bin/zsh
# Mantiene el repo al día: cada 3 min sincroniza, y si hay cambios hace un commit por pieza y lo sube.
# Si encuentra una posible clave, NO sube nada y lo anota en scripts/.vigilar.log. Se detiene solo en el code freeze (14:00).
REPO="$(cd "$(dirname "$0")/.." && pwd)"; cd "$REPO"
LOG="$REPO/scripts/.vigilar.log"; FIN="${FIN:-1400}"
T=$'\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
pieza() { # $1 ruta, $2 descripción
  local cambios=$(git status --porcelain -- "$1")
  [ -z "$cambios" ] && return
  git add -A -- "$1"
  local nombres=$(git diff --cached --name-only -- "$1" | xargs -n1 basename | sort -u | head -4 | paste -sd, - | sed 's/,/, /g')
  if ! node scripts/revisar-claves.js $(git diff --cached --name-only --diff-filter=AM -- "$1") >>"$LOG" 2>&1; then
    git reset -q -- "$1"; echo "$(date +%H:%M) BLOQUEADO $1: posible clave, no se sube" >>"$LOG"; return
  fi
  git commit -qm "Actualizar $2: $nombres$T" && echo "$(date +%H:%M) commit $2 ($nombres)" >>"$LOG"
}
while [ "$(date +%H%M)" -lt "$FIN" ]; do
  ./scripts/sincronizar.sh >/dev/null 2>>"$LOG"
  pieza src/web "la página"; pieza src/worker "el Worker"; pieza src/supabase "el esquema de Supabase"
  pieza src/herramientas "herramientas locales"; pieza n8n "el flujo de n8n"
  pieza docs/infraestructura.html "el mapa de infraestructura"; pieza docs/pitch "el pitch"
  if [ -n "$(git log origin/main..HEAD --oneline 2>/dev/null)" ]; then
    if git pull -q --rebase && git push -q origin main 2>>"$LOG"; then echo "$(date +%H:%M) push ok" >>"$LOG"; else git rebase --abort 2>/dev/null; echo "$(date +%H:%M) push FALLÓ" >>"$LOG"; fi
  else git pull -q --ff-only 2>/dev/null; fi
  sleep 180
done
echo "$(date +%H:%M) fin: code freeze" >>"$LOG"
