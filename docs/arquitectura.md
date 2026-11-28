# Arquitectura del producto

El producto tiene tres agentes separados y un ciclo de cuatro pasos. La separación es lo que impide copiar y lo que un simple prompt en ChatGPT no puede reproducir.

## Ciclo de aprendizaje

```mermaid
flowchart LR
    A[1. Aprende con el tutor socrático] --> B[2. Enseña a su IA aprendiz]
    B --> C[3. El evaluador pone a prueba a la IA]
    C -->|La IA falla| B
    C -->|La IA aprueba| D[4. Duelo por equipos]
    D --> E[Liga del curso y panel docente]
```

1. **Aprende:** el tutor guía al estudiante con preguntas, sin dar la respuesta final.
2. **Enseña:** el estudiante le explica el tema a su IA aprendiz, que tiene errores conceptuales realistas y pregunta "¿por qué?".
3. **Evalúa:** el evaluador le hace a la IA preguntas que el estudiante no ve. Si la IA falla, el estudiante vuelve a enseñarle.
4. **Compite:** las IAs de un equipo se enfrentan a las de otro equipo con preguntas ocultas.

## Los tres agentes

```mermaid
flowchart TB
    E[Estudiante] -->|explica| N[(Cuaderno de la IA aprendiz)]
    N --> AP[IA aprendiz]
    AP -->|pregunta por qué| E
    K[(Clave de respuestas oculta)] --> EV[Evaluador aislado]
    EV -->|preguntas ocultas| AP
    AP -->|respuestas| EV
    EV --> R[Resultados: panel docente y duelos]
    T[Tutor socrático] <-->|preguntas guía| E
    S[(Soluciones verificadas)] --> T
```

| Agente | Ve | No ve |
| --- | --- | --- |
| Tutor socrático | El tema, las soluciones verificadas, la conversación con el estudiante | — (pero nunca entrega la respuesta final) |
| IA aprendiz | Solo su cuaderno (lo que el estudiante le enseñó) y sus errores de partida | La clave, las soluciones del tutor, su propio conocimiento general |
| Evaluador | La clave oculta y las respuestas de la IA aprendiz | El texto del estudiante (para que no pueda manipularlo) |

Patrón inspirado en "Pip" (Stanford CS193V), reimplementado sin copiar código (ver [PRIOR_WORK.md](../PRIOR_WORK.md)).

## Duelos y ranking

- Equipos de 3 a 5 estudiantes por curso; cada equipo entrena sus IAs sobre el mismo tema.
- En un duelo, el evaluador hace `DUEL_QUESTIONS` preguntas ocultas a las IAs de ambos equipos.
- El rating de cada equipo se actualiza con OpenSkill (licencia MIT). No se usa TrueSkill (restricción comercial).
- Pierde la IA, no el estudiante: no hay rankings individuales globales.

## Defensas contra el "hackeo"

- La IA aprendiz no recibe texto que parezca respuesta directa a una pregunta de duelo (filtro de inyección).
- Las preguntas de duelo están en un banco privado (ver [data/README.md](../data/README.md)).
- El puntaje premia la calidad de la explicación (por qué), no solo el acierto.

## Arranque y sesión (producción)

Lo hace `src/web/prod.js`, que solo actúa cuando la página la sirve el Worker de Cloudflare.

- **Sin sesión guardada:** se muestra la portada («¿Sabes lo suficiente para enseñarlo?») con el botón de Google.
- **Con sesión guardada** (o al volver de Google con `?code=`): en vez de la portada se muestra «Entrando a tu cuenta…» hasta que se confirma la sesión y cargan el perfil y los aprendices. Si en 10 s no se confirma, aparece la portada.
- **La app arranca una sola vez** (`alEntrar` con candado), aunque `onAuthStateChange` y `getSession` lleguen casi juntos.
- **supabase-js 2.49.4** se sirve desde el mismo dominio (`src/web/vendor/supabase/`), con jsdelivr como respaldo.

*Por qué (28/11/2026):* al recargar con la sesión iniciada, la portada quedaba encima varios segundos mientras cargaba todo en cadena y la app parecía congelada; después se redibujaba dos veces. Medido con una traza de Chrome: no había bloqueo del procesador (tarea más larga, 71 ms), era la espera de red.

## Decisiones técnicas abiertas

- [ ] Stack (frontend, backend, base de datos). `.env.example` asume Postgres/Supabase como ejemplo.
- [ ] Proveedor y modelo de cada agente.
- [ ] Integración con Google Classroom.
- [ ] Modo de bajo consumo de datos para colegios fiscales.
