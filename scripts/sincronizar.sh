#!/bin/zsh
# Copia al repo lo que el equipo trabaja en la carpeta del hackathon (pixel-mascota, pitch, docs).
# Uso: ./scripts/sincronizar.sh   y luego revisar `git status` y hacer commits pequeños por pieza.
set -e
REPO="$(cd "$(dirname "$0")/.." && pwd)"
ORIGEN="${ORIGEN:-$REPO/../pixel-mascota}"
X=(--exclude .DS_Store --exclude node_modules --exclude .wrangler --exclude '.env' --exclude '.dev.vars*' --exclude '__pycache__')
rsync -a --delete $X --exclude 'test-*.html' "$ORIGEN/web/"        "$REPO/src/web/"
mkdir -p "$REPO/src/worker"
rsync -a --delete $X "$ORIGEN/cloudflare/src/" "$REPO/src/worker/src/"
cp "$ORIGEN/cloudflare/"{wrangler.toml,package.json,package-lock.json,desplegar.sh,subir-n8n-cloud.py} "$REPO/src/worker/"
mkdir -p "$REPO/src/supabase" "$REPO/src/herramientas" "$REPO/n8n"
cp "$ORIGEN/supabase/"{schema.sql,chat.sql,chat-prueba.sql} "$REPO/src/supabase/"
mkdir -p "$REPO/src/canales"; cp "$ORIGEN/canales/"{telegram-puente.mjs,chat_nodes.py} "$REPO/src/canales/"
cp "$ORIGEN/"{voz-local.sh,prueba_ws.py} "$REPO/src/herramientas/"
cp "$ORIGEN/flujo-pixel-gemini-live.json" "$REPO/n8n/la-arena-mascota.json"
[ -f "$REPO/../INFRAESTRUCTURA.html" ] && cp "$REPO/../INFRAESTRUCTURA.html" "$REPO/docs/infraestructura.html"
mkdir -p "$REPO/docs/pitch"; [ -f "$REPO/../pitch/slides.html" ] && cp "$REPO/../pitch/slides.html" "$REPO/docs/pitch/slides.html"
# El Worker publica la copia de src/web que hace desplegar.sh en public/: esa copia no se versiona.
echo "Listo. Revisa: git -C \"$REPO\" status"
