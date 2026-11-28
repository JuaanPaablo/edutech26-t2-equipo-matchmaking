# Uso de inteligencia artificial

Este documento explica con transparencia cómo usamos IA en dos planos: **dentro del producto** y **durante el desarrollo del proyecto**.

## 1. IA dentro del producto

El producto usa modelos de lenguaje (LLM) en tres roles separados. La separación es intencional: evita que el estudiante pueda copiar respuestas y que la IA "sepa demasiado".

| Agente | Qué hace | Qué NO hace |
| --- | --- | --- |
| **Tutor socrático** | Guía al estudiante paso a paso con preguntas, apoyado en un banco de soluciones verificadas del currículo ecuatoriano. | Nunca entrega la respuesta final. |
| **IA aprendiz** | Hace de "alumno novato" con errores conceptuales realistas. Pregunta "¿por qué?" y guarda en un cuaderno lo que el estudiante le enseña. | No usa conocimiento propio: solo sabe lo que está en su cuaderno. |
| **Evaluador aislado** | Guarda la clave de respuestas y pone a prueba a la IA aprendiz con preguntas que el estudiante no ve. Decide los resultados de los duelos. | No es accesible desde el texto del estudiante. |

### Riesgos conocidos y cómo los mitigamos

- **Copiar con IA.** Un estudio con ~1.000 estudiantes de secundaria encontró que ChatGPT sin restricciones bajó 17% el rendimiento en el examen sin IA ([Bastani et al., PNAS 2025](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)). Por eso el tutor no da respuestas y la evaluación ocurre sin la ayuda del estudiante.
- **"Hackear" a la IA aprendiz** (pegarle las respuestas en lugar de enseñarle). Mitigación: cuaderno aislado, preguntas de duelo ocultas y puntaje basado en la calidad de la explicación.
- **Alucinaciones.** El tutor se ancla en soluciones verificadas y el docente puede revisar y editar los temas.
- **Errores que el docente no ve.** La IA no califica sola: el docente ve el panel y decide.
- **Privacidad de menores.** Consentimiento del representante, datos mínimos, sin venta de datos ni publicidad. La guía del Mineduc recomienda evitar la IA en menores de 14 años ([Mineduc](https://recursos.educacion.gob.ec/wp-content/uploads/REDA/AED/orientaciones_uso_pedag%C3%B3gico_ia.pdf)), por eso empezamos desde 9.º EGB.

## 2. IA durante el desarrollo del proyecto

| Herramienta | Para qué la usamos | Revisión humana |
| --- | --- | --- |
| Claude (Anthropic), con agentes de investigación en paralelo | Investigación de la problemática (PISA 2025, INEVAL, INEC, BID), evidencia pedagógica, análisis de competencia, battle cards, propuesta de valor, user personas y redacción de esta documentación | El equipo revisó las cifras. Las que siguen pendientes de verificar están marcadas en [docs/problematica.md](docs/problematica.md) |
| _Completar por el equipo_ | _p. ej., asistentes de código, generación de imágenes, prototipado_ | _Describir cómo se revisó_ |

### Principios que seguimos

1. Toda cifra usada en el pitch o en los documentos lleva su fuente enlazada.
2. Lo que no está verificado se marca como tal.
3. No presentamos como propio el trabajo de otros: ver [PRIOR_WORK.md](PRIOR_WORK.md).
4. Las decisiones de producto, diseño y negocio las toma el equipo.
