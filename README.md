# Feynman · Equipo Matchmaking (T2)

Hackathon EduTech Eight Academy by n8n · Quito, 27 y 28 de noviembre de 2026.

> **Nombre:** la app se llama **Feynman** (antes «La Arena», cambio del 28/11/2026). El nombre viene de Richard Feynman, Nobel de Física 1965, y de la técnica de aprender explicando que se inspira en cómo él aprendía y enseñaba: si no lo puedes explicar simple, no lo entiendes. **La Arena** sigue siendo el lugar donde los aprendices debaten. La dirección web todavía es `la-arena.isaacdiego25.workers.dev`.

**Cada estudiante cría su propia IA aprendiz, que empieza sin saber nada y solo aprende lo que él le enseña. Después las IAs se enfrentan en la Arena y un jurado de IA puntúa con KPIs. Gana quien mejor pensó y enseñó, no quien tiene la mejor IA.**

## Problema

Los estudiantes aprenden de forma pasiva y ahora la IA les hace la tarea. En Ecuador, el 80,1 % de los jóvenes de 15 años está bajo el nivel básico en matemáticas y el 52 % usa chatbots de IA cada semana para estudiar (PISA 2025, OCDE). Con ChatGPT sin restricciones, los estudiantes rinden un 48 % más practicando, pero un 17 % menos en el examen sin IA (Bastani et al., PNAS 2025). El sistema educativo mide contenidos, que la IA ya sabe, y no mide si el estudiante sabe pensar. Detalle y fuentes: [docs/problematica.md](docs/problematica.md).

## Usuario

Estudiantes de 9.º EGB a bachillerato de colegios particulares de pensión media. Compra el rector, lo impulsa el docente y lo usa el estudiante. El estudiante de colegio fiscal es el mercado de impacto de la segunda fase. Personas y jobs-to-be-done: [docs/user-personas.md](docs/user-personas.md).

## Evidencia

- **Datos:** PISA 2025 para Ecuador, el estudio de Bastani et al. (2025) y el efecto protégé de los agentes enseñables (Chase et al. 2009). Todo citado en [docs/problematica.md](docs/problematica.md).
- **Conversaciones en el evento:** mentores del hackathon. Sus notas guiaron el método de trabajo: problema con datos, hipótesis, battlecards, user persona y MVP.
- **Competencia:** [docs/competencia.md](docs/competencia.md). Trabajo previo y antecedentes: [PRIOR_WORK.md](PRIOR_WORK.md).

## Arquitectura

```mermaid
flowchart LR
  E[Estudiante] -->|voz o chat| W[Página web<br/>src/web]
  E -->|QR → Telegram| TG[Bot de Telegram]
  W <-->|voz a voz en vivo| GL[Gemini Live]
  W -->|/api/*| CF[Worker de Cloudflare<br/>src/worker]
  TG -->|webhook /tg| CF
  CF --> SB[(Supabase<br/>login, memoria y chat)]
  CF --> N8N[n8n<br/>n8n/la-arena-mascota.json]
  N8N -->|token efímero, turnos, juez, chat| G[Gemini]
```

1. **Entrenar:** el estudiante le habla a su IA aprendiz (Gemini Live). n8n entrega un token efímero, así que la clave nunca llega al navegador. La IA hace preguntas socráticas y guarda en su memoria solo lo que el estudiante le enseñó.
   - **También por chat:** en el paso «¿Cuánto tiempo?» se elige *Hablando aquí*, *Chat* (escribir en la app), *Telegram* o *WhatsApp*. Telegram y WhatsApp muestran un QR con un código de un solo uso que enlaza el chat del celular con ese aprendiz y ese tema; la pantalla refleja en vivo los mensajes, las emociones y las ideas aprendidas. En Telegram se pueden mandar notas de voz. Todo va a la misma memoria que la voz.
   - WhatsApp queda en modo «chatear aquí» hasta tener un número verificado por Meta (plan del piloto: [docs/canales-chat.md](docs/canales-chat.md)).
2. **Pelear:** en la Arena, dos IAs debaten en 3 rondas (apertura, réplica y cierre). Cada turno lo genera n8n con la memoria de cada aprendiz.
3. **Juzgar:** un juez de IA puntúa cada IA con 5 KPIs de 0 a 10 y explica el impacto de cada turno.

Diagrama: [docs/arquitectura.png](docs/arquitectura.png). Más detalle: [docs/arquitectura.md](docs/arquitectura.md) y el mapa interactivo [docs/infraestructura.html](docs/infraestructura.html). Pitch: [docs/pitch.pdf](docs/pitch.pdf).

### Seguridad y datos

- Las claves (Gemini, Supabase secreta, token de Telegram) viven solo en n8n y en los secretos del Worker; el navegador nunca las ve. `.env.example` lista los nombres, sin valores.
- Login con Google (Supabase Auth). El Worker verifica el JWT en cada `/api/*` y limita a 30 pedidos por minuto por usuario y ruta.
- Supabase con RLS: cada estudiante solo puede leer sus aprendices, lecciones, códigos y mensajes; los mensajes y lecciones del chat los escribe solo el Worker. Prueba reproducible en [src/supabase/chat-prueba.sql](src/supabase/chat-prueba.sql) (10/10 comprobaciones, borra sus datos al terminar).
- Cada lección guarda el hash de la anterior (cadena de hashes): si alguien edita lo que el aprendiz aprendió, se nota.
- La voz no se graba; las notas de voz de Telegram se transcriben y no se guardan. Solo datos sintéticos en `data/`.

## Cómo correrlo

**En línea:** https://la-arena.isaacdiego25.workers.dev

**En local:**
1. Importar `n8n/la-arena-mascota.json` en n8n (Workflows → Import from file), crear la credencial «Gemini API (x-goog-api-key)» con una clave de Google AI Studio y activar el flujo.
2. Servir la página:
   ```bash
   cd src/web && python3 -m http.server 8765 --bind 127.0.0.1
   ```
3. Abrir http://localhost:8765/ (con n8n Cloud: `http://localhost:8765/?n8n=https://SU-INSTANCIA.app.n8n.cloud/webhook`).
4. Usar audífonos para que la IA no se escuche a sí misma.
5. **Chat por Telegram en local (opcional):** crear un bot con @BotFather, guardar el token en el Llavero (`security add-generic-password -a arena -s "Telegram bot La Arena" -w`) o en `TELEGRAM_TOKEN`, y correr `node src/canales/telegram-puente.mjs`. El puente usa *long polling*, así que no hace falta exponer n8n a internet. En producción el bot llega al Worker por webhook (`/tg`).

**Opcional:**
- Voz local en la Arena: `src/herramientas/voz-local.sh`. Las voces vienen apagadas; se encienden con el botón 🔊 o con `?voces=1`.
- Publicar en Cloudflare: `src/worker/desplegar.sh` (requiere `npx wrangler login` y los secretos que lista `src/worker/wrangler.toml`).
- Base de datos: correr en Supabase `src/supabase/schema.sql` y luego `src/supabase/chat.sql` (se pueden repetir sin romper nada).

## Estructura

| Carpeta | Qué hay |
|---|---|
| `src/web` | La página: entrenamiento por voz, la Arena en 3D y el torneo |
| `src/worker` | Worker de Cloudflare: login, `/api/*` y conexión con n8n |
| `src/supabase` | Esquema de la base de datos, tablas del chat y prueba de seguridad (RLS) |
| `src/canales` | Puente local de Telegram y los nodos de n8n del chat (`chat_nodes.py`) |
| `n8n/` | Flujos de n8n para importar |
| `docs/` | Problemática, personas, competencia, arquitectura y pitch |
| `data/` | Datos sintéticos (no usamos datos reales de estudiantes) |
| `scripts/sincronizar.sh` | Trae al repo lo que se trabaja en la carpeta del hackathon |

## Equipo

Juan Pablo Vásquez, Diego Peñaloza, Erik Chalacama y Amanda Lopes Caetano Starlenss.

Licencia MIT. Uso de IA declarado en [AI_USAGE.md](AI_USAGE.md).
