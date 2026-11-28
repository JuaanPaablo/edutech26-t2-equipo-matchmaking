# Trabajo previo

Qué existía antes de este proyecto, en qué nos apoyamos y qué es original nuestro.

## 1. Lo que es original de este proyecto

Ningún producto revisado (a noviembre de 2026) combina estas cuatro piezas:

1. Un tutor socrático que nunca da la respuesta, **seguido** de una IA aprendiz a la que el estudiante tiene que enseñar.
2. Una IA aprendiz que **conserva entre sesiones** lo que el estudiante le enseñó.
3. **Duelos y ligas por equipos** entre las IAs entrenadas por distintos estudiantes, decididos por un evaluador aislado.
4. Español, currículo ecuatoriano, diseño para celular y panel para el docente.

## 2. Productos y prototipos similares

| Trabajo | Qué hace | Relación con nuestro proyecto |
| --- | --- | --- |
| [ALTER-Math](https://attheu.utah.edu/research/ai-paves-the-way-for-kids-to-learn-math-by-teaching-it/) (U. de Utah y otros, desde 2023) | Estudiantes de secundaria enseñan álgebra a una IA "débil". Más de 50.000 usuarios y ~1,56 veces más ganancia de aprendizaje. | El antecedente más cercano. Valida la idea; no tiene duelos, equipos ni memoria entre sesiones documentados, y opera solo en EE. UU. |
| [TeachYou / AlgoBo](https://arxiv.org/abs/2309.14534) (KAIST, CHI 2024) | Un pipeline de prompts limita lo que sabe el LLM y simula errores conceptuales. | Referencia para diseñar los errores de la IA aprendiz. Sin código público. |
| [Ruffle&Riley](https://arxiv.org/abs/2310.01420) (CMU, 2023) | Dos agentes: un estudiante al que se enseña y un profesor que ayuda. | Mismo esquema de roles. En su estudio (N=100) no hubo diferencia en el postest: por eso medimos aprendizaje, no solo engagement. |
| [Socrates](https://arxiv.org/abs/2508.05979) (2025) | Estudiantes enseñan a un LLM con vacíos de conocimiento diseñados. | Referencia de diseño. Sin código público. |
| [Agente enseñable de teoría musical](https://arxiv.org/abs/2504.00636) (2025) | Enseñar al agente mejoró el postest y bajó la carga cognitiva (N=28). | Evidencia de apoyo. |
| [Betty's Brain / Chase et al. 2009](https://link.springer.com/doi/10.1007/s10956-009-9180-4) | Agentes enseñables clásicos; describen el "efecto protegido". | Base teórica: el estudiante se esfuerza más por su agente y el error duele menos. |
| ChatGPT Study Mode, Gemini Guided Learning, Claude Learning mode, Khanmigo | Tutores socráticos donde la IA pregunta. | Cubren nuestro primer paso (el tutor), pero ninguno invierte los roles. |
| [Tutor de matemáticas UDLA](https://www.expreso.ec/buenavida/udla-impulsa-tutor-con-ia-que-transforma-el-aprendizaje-de-matematicas-271242.html) (Ecuador, 2026) | Tutor universitario con taxonomías de errores escritas por docentes. | Antecedente local; nivel universitario, no escolar. |
| Prompt Wars, Gandalf (Lakera) | Juegos de competencia con prompts. | Inspiración para los duelos y advertencia sobre el "hackeo" del agente. No son de contenido escolar. |

## 3. Repositorios de código abierto que usamos o tomamos como referencia

Marcar con ✅ los que efectivamente se usen en el código.

| Repositorio | Para qué nos sirve | Licencia | Uso |
| --- | --- | --- | --- |
| [teachable-agents-cs193v/teachable-agents](https://github.com/teachable-agents-cs193v/teachable-agents) | Patrón "Pip": la IA aprendiz solo ve su cuaderno y un evaluador separado guarda la clave oculta | **Sin licencia** (todos los derechos reservados). Solo referencia de arquitectura; reimplementamos el patrón sin copiar código | Referencia |
| [lm-sys/FastChat](https://github.com/lm-sys/FastChat) | Interfaz de arena y cálculo Elo para los duelos | Apache-2.0 | ☐ |
| [lmarena/arena-hard-auto](https://github.com/lmarena/arena-hard-auto) | LLM como juez automático | Apache-2.0 | ☐ |
| [OpenDebates/openskill.py](https://github.com/OpenDebates/openskill.py) / [philihp/openskill.js](https://github.com/philihp/openskill.js) | Rating de equipos y emparejamiento | MIT | ☐ |
| [eth-nlped/mathdial](https://github.com/eth-nlped/mathdial) | Diálogos de matemáticas con estudiantes simulados que tienen errores conceptuales | Sin archivo de licencia: consultar antes de usar | ☐ |
| [GiovanniGatti/socratic-llm](https://github.com/GiovanniGatti/socratic-llm) | Prompts y evaluación de tutor socrático | MIT | ☐ |
| [Ljyustc/SocraticLM](https://github.com/Ljyustc/SocraticLM) | Modelo y datos de enseñanza socrática | Apache-2.0 (código); datos y pesos con licencias propias | ☐ |
| [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph) | Orquestación de los tres agentes | MIT | ☐ |
| [CAHLR/OATutor](https://github.com/CAHLR/OATutor) | Tutor inteligente abierto (estructura de problemas y pistas) | MIT | ☐ |
| [plastic-labs/tutor-gpt](https://github.com/plastic-labs/tutor-gpt) | Tutor socrático con LLM | **GPL-3.0**: si se copia código, el proyecto también tendría que ser GPL. Solo referencia | Referencia |

**No usar:** [sublee/trueskill](https://github.com/sublee/trueskill). Microsoft restringe el algoritmo TrueSkill a Xbox Live o a proyectos no comerciales. Para ratings usamos OpenSkill.

## 4. Evidencia científica en la que se basa el diseño

- Kobayashi (2019): enseñar de forma interactiva produce g = 0,84 (solo 4 estudios). [Frontiers](https://www.frontiersin.org/articles/10.3389/fpsyg.2018.02755/pdf)
- Kestin et al. (2025): tutor de IA con andamiaje, +0,63 DE frente a clase activa. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12179260/)
- Bastani et al. (2025): ChatGPT sin restricciones, −17% en el examen. [PNAS](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)
- Sailer y Homner (2020): gamificación, g = 0,49 cognitivo; mejor con competencia y colaboración. [Springer](https://link.springer.com/article/10.1007/s10648-019-09498-w)
- Freeman et al. (2014): con clase expositiva reprueba un 55% más que con aprendizaje activo. [UW News](https://www.washington.edu/news/2014/05/12/improve-grades-reduce-failure-undergrads-should-tell-profs-dont-lecture-me/)
- Chen et al. (2024): un LLM que "sabe demasiado" anula el efecto de aprender enseñando. [arXiv](https://arxiv.org/abs/2412.15226)
