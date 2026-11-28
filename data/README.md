# Datos

Esta carpeta documenta los datos que usa el proyecto. **No se suben datos personales de estudiantes al repositorio.**

## 1. Datos públicos usados para justificar la problemática

No se guardan copias; se citan desde su fuente oficial.

| Dato | Fuente | Año | Uso |
| --- | --- | --- | --- |
| Resultados PISA 2025 de Ecuador (matemáticas, lectura, uso de IA, distracción) | [OCDE, nota país](https://www.oecd.org/en/publications/pisa-2025-results-volume-i-country-notes_2d4ff9ea-en/ecuador_87262a3e-en.html) | 2026 | Problemática y pitch |
| Puntajes por tipo de colegio (fiscal 351, particular 422) | INEVAL, vía [El Comercio](https://www.elcomercio.com/tendencias/ciencia/pisa-2025-deja-a-8-de-cada-10-estudiantes-de-ecuador-bajo-el-nivel-2-en-matematicas/) | 2026 | Problemática (pendiente de confirmar en el informe del INEVAL) |
| Acceso a internet, smartphone y computadora | [INEC, TIC](https://www.ecuadorencifras.gob.ec/tecnologias-de-la-informacion-y-comunicacion-tic/) | 2025 | Decisión de diseño "celular primero" |
| Pobreza de aprendizaje | [Banco Mundial](https://thedocs.worldbank.org/en/doc/228549f811fda4344376b30059aa8eaa-0140012025/original/Ecuador.pdf) | datos de 2019 | Problemática |
| Déficit docente y gasto educativo | BID, vía [Primicias](https://www.primicias.ec/revistagestion/analisis/alertas-bid-educacion-ecuador-falta-docentes-alimentacion-escolar-deuda-127673/) | 2026 | Problemática |

## 2. Datos que el producto necesita (por construir)

| Conjunto | Contenido | Origen | Estado |
| --- | --- | --- | --- |
| `temas/` | Temas del currículo del Mineduc (empezando por matemáticas de 8.º EGB a bachillerato), con objetivos de aprendizaje | Currículo oficial del Mineduc | Pendiente |
| `errores/` | Errores conceptuales típicos por tema, que la IA aprendiz usa para "equivocarse" de forma realista | Docentes aliados + literatura (p. ej., MathDial) | Pendiente |
| `soluciones/` | Soluciones verificadas paso a paso que usa el tutor | Escritas y revisadas por docentes | Pendiente |
| `preguntas_duelo/` | Banco de preguntas ocultas con su clave, solo para el evaluador | Docentes | Pendiente. **No debe ser público**, o los estudiantes podrían enseñarle las respuestas a su IA |

Formato sugerido: un archivo JSON por tema, por ejemplo `temas/fracciones-equivalentes.json`.

## 3. Datos de uso del producto (nunca en el repositorio)

- Conversaciones con el tutor y con la IA aprendiz.
- Cuaderno de cada IA aprendiz.
- Resultados de quizzes sin IA y de duelos.
- Telemetría: minutos de práctica activa, sesiones por semana.

### Reglas de privacidad

1. Se trata de datos de menores de edad: se exige consentimiento del representante antes de activar la cuenta.
2. Datos mínimos: no pedimos cédula, dirección ni fotos.
3. Las conversaciones se anonimizan después del plazo definido en `DATA_RETENTION_DAYS` (ver [.env.example](../.env.example)).
4. Los datos no se venden ni se usan para publicidad.
5. Para análisis e investigación (por ejemplo, el piloto) se usan solo datos anonimizados y agregados.
