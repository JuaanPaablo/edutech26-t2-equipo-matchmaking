#!/bin/zsh
# Servidor local de voz para La Arena (Kokoro-82M y Qwen3-TTS con mlx-audio), en http://127.0.0.1:8766
# La página lo usa primero; si está apagado, cae a Gemini (n8n) y luego a la voz del navegador.
exec uvx --from "mlx-audio[server]" --with uvicorn --with fastapi --with python-multipart \
  --with "misaki[en]" --with espeakng-loader --with phonemizer-fork \
  mlx_audio.server --host 127.0.0.1 --port 8766
