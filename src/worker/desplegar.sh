#!/bin/zsh
# Despliega La Arena en Cloudflare: copia la página a public/ y publica el Worker.
# Uso: ./desplegar.sh            (requiere haber hecho `npx wrangler login` una vez)
set -e
cd "$(dirname "$0")"
rsync -a --delete \
  --exclude 'test-*.html' --exclude 'personaje.html' --exclude '.DS_Store' \
  ../web/ ./public/
cp _headers.tpl public/_headers
echo "Archivos a publicar: $(find public -type f | wc -l | tr -d ' ') ($(du -sh public | cut -f1))"
npx wrangler deploy
