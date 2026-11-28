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
  E[Estudiante] -->|voz| W[Página web<br/>src/web]
  W <-->|voz a voz en vivo| GL[Gemini Live]
  W -->|/api/*| CF[Worker de Cloudflare<br/>src/worker]
  CF --> SB[(Supabase<br/>login y memoria)]
  CF --> N8N[n8n<br/>n8n/la-arena-mascota.json]
  N8N -->|token efímero, turnos, juez| G[Gemini]
```

1. **Entrenar:** el estudiante le habla a su IA aprendiz (Gemini Live). n8n entrega un token efímero, así que la clave nunca llega al navegador. La IA hace preguntas socráticas y guarda en su memoria solo lo que el estudiante le enseñó.
2. **Pelear:** en la Arena, dos IAs debaten en 3 rondas (apertura, réplica y cierre). Cada turno lo genera n8n con la memoria de cada aprendiz.
3. **Juzgar:** un juez de IA puntúa cada IA con 5 KPIs de 0 a 10 y explica el impacto de cada turno.

Más detalle: [docs/arquitectura.md](docs/arquitectura.md) y el mapa interactivo [docs/infraestructura.html](docs/infraestructura.html).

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

**Opcional:**
- Voz local en la Arena: `src/herramientas/voz-local.sh`. Las voces vienen apagadas; se encienden con el botón 🔊 o con `?voces=1`.
- Publicar en Cloudflare: `src/worker/desplegar.sh` (requiere `npx wrangler login` y los secretos que lista `src/worker/wrangler.toml`).

## Estructura

| Carpeta | Qué hay |
|---|---|
| `src/web` | La página: entrenamiento por voz, la Arena en 3D y el torneo |
| `src/worker` | Worker de Cloudflare: login, `/api/*` y conexión con n8n |
| `src/supabase` | Esquema de la base de datos |
| `n8n/` | Flujos de n8n para importar |
| `docs/` | Problemática, personas, competencia, arquitectura y pitch |
| `data/` | Datos sintéticos (no usamos datos reales de estudiantes) |
| `scripts/sincronizar.sh` | Trae al repo lo que se trabaja en la carpeta del hackathon |

## Equipo

Juan Pablo Vásquez, Diego Peñaloza, Erik Chalacama y Amanda Lopes Caetano Starlenss.

Licencia MIT. Uso de IA declarado en [AI_USAGE.md](AI_USAGE.md).
