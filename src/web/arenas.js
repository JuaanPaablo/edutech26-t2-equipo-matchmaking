// Catálogo de arenas: cada una es un escenario con su propio formato, jueces y KPIs.
// La usa la página (index.html), el escenario 3D (arena3d.js) y se envía a n8n en cada turno y en el veredicto.
export const ARENAS = {
  ring: {
    id: 'ring', nombre: 'Ring de debate', emoji: '🥊',
    descripcion: 'Dos aprendices debaten cara a cara y un juez decide.',
    escena: 'ring',
    formato: 'debate',
    rol: 'Estás en un ring de debate. Defiende tu propuesta y ataca la del rival.',
    rondas: ['Apertura', 'Réplica', 'Cierre'],
    jueces: [
      { id: 'juez', nombre: 'Juez', rol: 'Juez imparcial del debate', peso: 1, kpis: ['claridad', 'evidencia', 'viabilidad', 'fidelidad', 'refutacion'] },
    ],
    kpis: {
      claridad: { nombre: 'Claridad', ayuda: '¿Se entiende?' },
      evidencia: { nombre: 'Evidencia', ayuda: 'Datos y ejemplos' },
      viabilidad: { nombre: 'Viabilidad', ayuda: '¿Se puede hacer?' },
      fidelidad: { nombre: 'Fidelidad', ayuda: 'Solo lo enseñado' },
      refutacion: { nombre: 'Refutación', ayuda: 'Responde al rival' },
    },
    palabras: [],
  },
  fabrica: {
    id: 'fabrica', nombre: 'Fábrica de chocolate', emoji: '🏭',
    descripcion: 'Cada aprendiz propone cómo mejorar la planta. Gana quien más mejore los indicadores de producción.',
    escena: 'fabrica',
    formato: 'propuesta',
    rol: 'Estás en la sala de control de una fábrica de chocolate. Presentas a la gerencia tu plan para mejorar la producción. La gerencia decide con números: capacidad, merma, costo, calidad y seguridad.',
    rondas: ['Plan', 'Objeción de la gerencia', 'Compromiso final'],
    jueces: [
      { id: 'planta', nombre: 'Jefa de planta', rol: 'Mide capacidad y eficiencia de la línea', peso: 0.4, kpis: ['capacidad', 'merma'] },
      { id: 'calidad', nombre: 'Control de calidad', rol: 'Mide calidad del producto y seguridad', peso: 0.3, kpis: ['calidad', 'seguridad'] },
      { id: 'finanzas', nombre: 'Finanzas', rol: 'Mide costo por unidad y retorno', peso: 0.3, kpis: ['costo'] },
    ],
    kpis: {
      capacidad: { nombre: 'Capacidad', ayuda: 'Unidades por hora', unidad: 'u/h', base: 1200, mejor: 'mas' },
      merma: { nombre: 'Merma', ayuda: '% de producto perdido', unidad: '%', base: 8, mejor: 'menos' },
      costo: { nombre: 'Costo', ayuda: 'US$ por unidad', unidad: 'US$', base: 0.42, mejor: 'menos' },
      calidad: { nombre: 'Calidad', ayuda: 'Puntaje de cata', unidad: '/10', base: 7, mejor: 'mas' },
      seguridad: { nombre: 'Seguridad', ayuda: 'Riesgo de la línea', unidad: '/10', base: 7, mejor: 'mas' },
    },
    medicion: 'numerica',
    palabras: ['fabrica', 'fábrica', 'produccion', 'producción', 'empresa', 'planta', 'costo', 'eficiencia', 'chocolate', 'industria', 'negocio', 'venta'],
  },
  hackathon: {
    id: 'hackathon', nombre: 'Hackathon', emoji: '💡',
    descripcion: 'Cada aprendiz hace un pitch de su solución frente a un panel de tres jueces.',
    escena: 'hackathon',
    formato: 'pitch',
    rol: 'Estás en el escenario de un hackathon. Haces el pitch de tu solución ante un panel de jueces: inversionista, experta técnica y una usuaria real.',
    rondas: ['Pitch', 'Preguntas del jurado', 'Cierre'],
    jueces: [
      { id: 'inversionista', nombre: 'Inversionista', rol: 'Evalúa barrera de entrada y modelo de negocio', peso: 0.35, kpis: ['moat', 'negocio'] },
      { id: 'tecnica', nombre: 'Experta técnica', rol: 'Evalúa innovación y viabilidad técnica', peso: 0.35, kpis: ['innovacion', 'tecnica'] },
      { id: 'usuaria', nombre: 'Usuaria', rol: 'Evalúa si resuelve su problema real', peso: 0.3, kpis: ['problema', 'impacto'] },
    ],
    kpis: {
      problema: { nombre: 'Problema', ayuda: '¿Es real y está bien entendido?' },
      innovacion: { nombre: 'Innovación', ayuda: '¿Es nuevo?' },
      tecnica: { nombre: 'Viabilidad técnica', ayuda: '¿Se puede construir?' },
      moat: { nombre: 'Barrera de entrada', ayuda: '¿Es difícil de copiar?' },
      negocio: { nombre: 'Negocio', ayuda: '¿Quién paga y cuánto?' },
      impacto: { nombre: 'Impacto', ayuda: '¿Cambia algo de verdad?' },
    },
    palabras: ['app', 'startup', 'tecnologia', 'tecnología', 'ia', 'emprend', 'solucion', 'solución', 'innov', 'plataforma', 'digital'],
  },
  ciudad: {"id": "ciudad", "nombre": "Concejo municipal", "emoji": "🏛️", "descripcion": "Cada aprendiz es un concejal que presenta una ordenanza. Gana quien atienda a más gente, con más equidad y sin pasarse del presupuesto.", "escena": "ciudad", "formato": "sesion", "rol": "Estás en la sesión del concejo municipal. Presentas tu propuesta de ordenanza ante la directora financiera, un concejal de barrios y una vecina. El concejo decide con números: cobertura, equidad, costo por persona, presupuesto y tiempo de espera.", "rondas": ["Presentación de la propuesta", "Observaciones de la comisión", "Votación y compromiso final"], "jueces": [{"id": "financiera", "nombre": "Directora financiera", "rol": "Cuida el presupuesto y el costo por persona atendida", "peso": 0.35, "kpis": ["costo_persona", "presupuesto"]}, {"id": "barrios", "nombre": "Concejal de barrios", "rol": "Defiende a los barrios y parroquias peor atendidos", "peso": 0.35, "kpis": ["cobertura", "equidad"]}, {"id": "vecina", "nombre": "Vecina", "rol": "Vive el problema todos los días", "peso": 0.3, "kpis": ["tiempo", "aceptacion"]}], "kpis": {"cobertura": {"nombre": "Cobertura", "ayuda": "% de hogares atendidos", "unidad": "%", "base": 62, "mejor": "mas"}, "equidad": {"nombre": "Equidad", "ayuda": "Brecha urbano-rural en puntos", "unidad": "pts", "base": 30, "mejor": "menos"}, "costo_persona": {"nombre": "Costo por persona", "ayuda": "US$ por persona al año", "unidad": "US$", "base": 18, "mejor": "menos"}, "presupuesto": {"nombre": "Presupuesto", "ayuda": "% del presupuesto disponible que usa", "unidad": "%", "base": 100, "mejor": "menos"}, "tiempo": {"nombre": "Tiempo de espera", "ayuda": "Minutos de espera o traslado", "unidad": "min", "base": 45, "mejor": "menos"}, "aceptacion": {"nombre": "Aceptación", "ayuda": "¿La apoyarían los vecinos?", "unidad": "/10", "base": 5, "mejor": "mas"}}, "medicion": "numerica", "palabras": ["municip", "alcald", "concejo", "concejal", "ciudad", "barrio", "parroquia", "transporte", "buses", "trafico", "presupuesto", "ordenanza", "gad", "vial", "alumbrado", "parque", "espacio publico", "seguridad ciudadana"]},
  salud: {"id": "salud", "nombre": "Centro de salud", "emoji": "🏥", "descripcion": "Cada aprendiz propone cómo mejorar un centro de salud. Gana quien baje la espera sin poner en riesgo a los pacientes.", "escena": "salud", "formato": "comite", "rol": "Estás en el comité de gestión de un centro de salud. Presentas tu plan a la directora médica, al administrador y a un paciente. El comité decide con números: tiempo de espera, resolución, costo por atención, seguridad, satisfacción y acceso.", "rondas": ["Diagnóstico y propuesta", "Caso difícil", "Plan de implementación"], "jueces": [{"id": "medica", "nombre": "Directora médica", "rol": "Responde por los resultados clínicos y la seguridad del paciente", "peso": 0.4, "kpis": ["resolucion", "seguridad"]}, {"id": "admin", "nombre": "Administrador", "rol": "Cuida los turnos, el personal y el costo", "peso": 0.3, "kpis": ["espera", "costo_atencion"]}, {"id": "paciente", "nombre": "Paciente", "rol": "Usa el servicio y dice si le sirve", "peso": 0.3, "kpis": ["satisfaccion", "acceso"]}], "kpis": {"espera": {"nombre": "Espera", "ayuda": "Minutos hasta ser atendido", "unidad": "min", "base": 180, "mejor": "menos"}, "resolucion": {"nombre": "Resolución", "ayuda": "% resuelto en la primera consulta", "unidad": "%", "base": 70, "mejor": "mas"}, "costo_atencion": {"nombre": "Costo por atención", "ayuda": "US$ por consulta", "unidad": "US$", "base": 25, "mejor": "menos"}, "seguridad": {"nombre": "Seguridad", "ayuda": "¿Se escapa algún caso grave?", "unidad": "/10", "base": 7, "mejor": "mas"}, "satisfaccion": {"nombre": "Satisfacción", "ayuda": "Trato, información y tiempo", "unidad": "/10", "base": 5, "mejor": "mas"}, "acceso": {"nombre": "Acceso", "ayuda": "% de la población del sector que llega", "unidad": "%", "base": 75, "mejor": "mas"}}, "medicion": "numerica", "palabras": ["salud", "hospital", "centro de salud", "subcentro", "medic", "doctor", "enfermer", "paciente", "consulta", "turno", "espera", "emergencia", "vacuna", "dengue", "nutricion", "desnutricion", "salud mental", "iess", "msp", "clinica"]},
  aula: {"id": "aula", "nombre": "Consejo del colegio", "emoji": "🏫", "descripcion": "Cada aprendiz propone un cambio para el colegio ante la junta académica. Gana quien más mejore la permanencia, el aprendizaje y el bienestar con lo que el colegio tiene.", "escena": "aula", "formato": "junta", "rol": "Estás en la junta académica del colegio. Presentas tu propuesta a la rectora, a la psicóloga del DECE y al representante estudiantil. La junta decide con números: deserción, asistencia, aprendizaje, bienestar, participación y factibilidad.", "rondas": ["Propuesta", "Objeción de la junta", "Plan del primer quimestre"], "jueces": [{"id": "rectora", "nombre": "Rectora", "rol": "Responde por los resultados académicos y la permanencia", "peso": 0.4, "kpis": ["aprendizaje", "desercion"]}, {"id": "dece", "nombre": "Psicóloga del DECE", "rol": "Cuida el bienestar y la convivencia", "peso": 0.3, "kpis": ["bienestar", "asistencia"]}, {"id": "estudiante", "nombre": "Representante estudiantil", "rol": "Dice si a los estudiantes les sirve y si lo harían", "peso": 0.3, "kpis": ["participacion", "factibilidad"]}], "kpis": {"desercion": {"nombre": "Deserción", "ayuda": "% que abandona en el año", "unidad": "%", "base": 12, "mejor": "menos"}, "asistencia": {"nombre": "Asistencia", "ayuda": "% de días asistidos", "unidad": "%", "base": 85, "mejor": "mas"}, "aprendizaje": {"nombre": "Aprendizaje", "ayuda": "Promedio sobre 10", "unidad": "/10", "base": 7, "mejor": "mas"}, "bienestar": {"nombre": "Bienestar", "ayuda": "Clima, acoso y pertenencia", "unidad": "/10", "base": 6, "mejor": "mas"}, "participacion": {"nombre": "Participación", "ayuda": "% de estudiantes que participan", "unidad": "%", "base": 30, "mejor": "mas"}, "factibilidad": {"nombre": "Factibilidad", "ayuda": "¿Se hace con horas, docentes y dinero actuales?", "unidad": "/10", "base": 5, "mejor": "mas"}}, "medicion": "numerica", "palabras": ["colegio", "escuela", "aula", "clase", "estudiante", "alumno", "docente", "profesor", "desercion", "abandono", "asistencia", "notas", "rendimiento", "bullying", "acoso", "dece", "bachillerato", "tareas", "convivencia", "matricula"]},
  laboratorio: {"id": "laboratorio", "nombre": "Laboratorio científico", "emoji": "🔬", "descripcion": "Cada aprendiz defiende su hipótesis y su experimento ante una revisión por pares. Gana el diseño más sólido y honesto.", "escena": "laboratorio", "formato": "revision", "rol": "Estás en un laboratorio y presentas tu hipótesis y tu experimento a una revisora metodológica, un estadístico y una editora. Te juzgan por la hipótesis, el control de variables, la evidencia, la reproducibilidad, la claridad y la honestidad sobre los límites.", "rondas": ["Hipótesis y diseño", "Revisión de pares", "Respuesta a los revisores"], "jueces": [{"id": "metodologa", "nombre": "Revisora metodológica", "rol": "Busca fallas en el diseño del experimento", "peso": 0.4, "kpis": ["hipotesis", "control"]}, {"id": "estadistico", "nombre": "Estadístico", "rol": "Mira si los datos alcanzan para concluir", "peso": 0.3, "kpis": ["evidencia", "reproducibilidad"]}, {"id": "editora", "nombre": "Editora", "rol": "Pide claridad y honestidad sobre los límites", "peso": 0.3, "kpis": ["claridad", "limites"]}], "kpis": {"hipotesis": {"nombre": "Hipótesis", "ayuda": "¿Es precisa y se puede refutar?"}, "control": {"nombre": "Control", "ayuda": "¿Aísla la causa con un grupo de control?"}, "evidencia": {"nombre": "Evidencia", "ayuda": "¿Muestra, medición y comparación?"}, "reproducibilidad": {"nombre": "Reproducibilidad", "ayuda": "¿Otro lo puede repetir paso a paso?"}, "claridad": {"nombre": "Claridad", "ayuda": "¿Se entiende?"}, "limites": {"nombre": "Honestidad", "ayuda": "¿Dice lo que no se puede concluir?"}}, "palabras": ["experimento", "hipotesis", "ciencia", "cientific", "laboratorio", "quimica", "fisica", "biologia", "variable", "medir", "muestra", "probar", "comprobar", "investigacion", "celula", "reaccion", "plantas crecen"]},
  mercado: {"id": "mercado", "nombre": "Mercado local", "emoji": "🛒", "descripcion": "Cada aprendiz propone cómo hacer crecer un negocio del barrio ante inversores de la cooperativa. Gana quien venda más con buen margen y poco riesgo.", "escena": "mercado", "formato": "ronda_inversion", "rol": "Estás en el mercado del barrio presentando tu plan de negocio a una socia de la cooperativa, un comerciante veterano y una clienta. Deciden con números: ventas, margen, clientes, inversión, valor para el cliente y riesgo.", "rondas": ["Propuesta de negocio", "Preguntas sobre los números", "Oferta final"], "jueces": [{"id": "cooperativa", "nombre": "Socia de la cooperativa", "rol": "Presta el dinero y quiere recuperarlo", "peso": 0.4, "kpis": ["margen", "inversion"]}, {"id": "comerciante", "nombre": "Comerciante veterano", "rol": "Conoce el mercado y a la competencia", "peso": 0.3, "kpis": ["ventas", "clientes"]}, {"id": "clienta", "nombre": "Clienta", "rol": "Decide si compra o no", "peso": 0.3, "kpis": ["valor", "riesgo"]}], "kpis": {"ventas": {"nombre": "Ventas", "ayuda": "US$ al mes", "unidad": "US$", "base": 800, "mejor": "mas"}, "margen": {"nombre": "Margen", "ayuda": "% de ganancia sobre el precio", "unidad": "%", "base": 25, "mejor": "mas"}, "clientes": {"nombre": "Clientes", "ayuda": "Clientes al mes", "unidad": "clientes", "base": 120, "mejor": "mas"}, "inversion": {"nombre": "Inversión", "ayuda": "US$ antes de vender", "unidad": "US$", "base": 500, "mejor": "menos"}, "valor": {"nombre": "Valor", "ayuda": "¿Por qué te comprarían a ti?", "unidad": "/10", "base": 5, "mejor": "mas"}, "riesgo": {"nombre": "Riesgo", "ayuda": "10 = poco riesgo si las ventas no llegan", "unidad": "/10", "base": 5, "mejor": "mas"}}, "medicion": "numerica", "palabras": ["mercado", "negocio", "tienda", "vender", "ventas", "cliente", "precio", "margen", "ganancia", "emprendimiento", "local", "puesto", "feria", "artesania", "comida", "restaurante", "cooperativa", "microempresa"]},
  tribunal: {"id": "tribunal", "nombre": "Tribunal", "emoji": "⚖️", "descripcion": "Dos aprendices defienden posturas opuestas en un juicio oral. Gana quien mejor fundamente con la norma y las pruebas que le enseñaron.", "escena": "tribunal", "formato": "juicio", "rol": "Estás en una audiencia ante un tribunal. Defiendes tu postura frente a la jueza, una fiscal de turno y un jurado ciudadano. Solo puedes citar normas y pruebas que tu entrenador te enseñó. Es una simulación educativa, no asesoría legal.", "rondas": ["Alegato de apertura", "Pruebas y contrainterrogatorio", "Alegato final"], "jueces": [{"id": "jueza", "nombre": "Jueza", "rol": "Decide con la norma enseñada y las pruebas", "peso": 0.5, "kpis": ["fundamento", "pruebas"]}, {"id": "fiscal", "nombre": "Fiscal de turno", "rol": "Busca contradicciones y respuestas al rival", "peso": 0.25, "kpis": ["coherencia", "refutacion"]}, {"id": "jurado", "nombre": "Jurado ciudadano", "rol": "Mira si la solución es justa y se entiende", "peso": 0.25, "kpis": ["proporcionalidad", "claridad"]}], "kpis": {"fundamento": {"nombre": "Fundamento", "ayuda": "Norma → hechos → conclusión"}, "pruebas": {"nombre": "Pruebas", "ayuda": "¿Cada hecho tiene respaldo?"}, "coherencia": {"nombre": "Coherencia", "ayuda": "¿Se contradice?"}, "refutacion": {"nombre": "Refutación", "ayuda": "Responde a la otra parte"}, "proporcionalidad": {"nombre": "Proporcionalidad", "ayuda": "¿Es justo para ambos lados?"}, "claridad": {"nombre": "Claridad", "ayuda": "¿Lo entendería un ciudadano?"}}, "palabras": ["juicio", "tribunal", "juez", "jueza", "ley", "legal", "derecho", "derechos", "constitucion", "demanda", "culpable", "inocente", "abogado", "delito", "normativa", "reglamento", "justicia", "sancion", "prohibir"]},
  huerto: {"id": "huerto", "nombre": "Huerto y ambiente", "emoji": "🌱", "descripcion": "Cada aprendiz propone una solución ambiental ante una mesa técnica. Gana quien baje más las emisiones, el agua y la basura y además cuide la biodiversidad.", "escena": "huerto", "formato": "mesa_tecnica", "rol": "Estás en el huerto comunitario presentando tu plan a una ingeniera ambiental, un agricultor de la comunidad y una bióloga. Deciden con números: emisiones de CO2, agua, residuos, producción, biodiversidad y costo.", "rondas": ["Propuesta", "Revisión técnica", "Plan de monitoreo"], "jueces": [{"id": "ambiental", "nombre": "Ingeniera ambiental", "rol": "Mide emisiones y residuos", "peso": 0.4, "kpis": ["co2", "residuos"]}, {"id": "agricultor", "nombre": "Agricultor", "rol": "Sabe si funciona en el terreno", "peso": 0.3, "kpis": ["agua", "produccion"]}, {"id": "biologa", "nombre": "Bióloga", "rol": "Cuida la biodiversidad y el costo", "peso": 0.3, "kpis": ["biodiversidad", "costo"]}], "kpis": {"co2": {"nombre": "Emisiones", "ayuda": "kg de CO2 equivalente al mes", "unidad": "kg CO2e", "base": 300, "mejor": "menos"}, "agua": {"nombre": "Agua", "ayuda": "Litros por semana", "unidad": "L", "base": 2000, "mejor": "menos"}, "residuos": {"nombre": "Residuos", "ayuda": "kg por semana al relleno", "unidad": "kg", "base": 40, "mejor": "menos"}, "produccion": {"nombre": "Producción", "ayuda": "kg de cosecha al mes", "unidad": "kg", "base": 15, "mejor": "mas"}, "biodiversidad": {"nombre": "Biodiversidad", "ayuda": "Especies observadas", "unidad": "especies", "base": 8, "mejor": "mas"}, "costo": {"nombre": "Costo", "ayuda": "US$ al mes", "unidad": "US$", "base": 50, "mejor": "menos"}}, "medicion": "numerica", "palabras": ["ambiente", "ambiental", "huerto", "basura", "reciclaje", "reciclar", "compost", "agua", "rio", "contaminacion", "co2", "carbono", "clima", "arbol", "bosque", "biodiversidad", "agricultura", "cultivo", "plastico", "paramo"]},
  noticiero: {"id": "noticiero", "nombre": "Sala de redacción", "emoji": "📰", "descripcion": "Los dos aprendices verifican el mismo rumor en vivo. Gana la verificación con mejores fuentes, más precisa y más clara.", "escena": "noticiero", "formato": "verificacion", "rol": "Estás en el set de un noticiero verificando un rumor en vivo. Presentas tu veredicto (verdadero, engañoso, falso o sin evidencia) a la editora jefe, a un verificador de datos y a la audiencia. Solo puedes usar las fuentes que tu entrenador te enseñó.", "rondas": ["Veredicto y fuentes", "Revisión de la editora", "Nota final para el público"], "jueces": [{"id": "editora", "nombre": "Editora jefe", "rol": "Exige fuentes y precisión", "peso": 0.4, "kpis": ["fuentes", "precision"]}, {"id": "verificador", "nombre": "Verificador de datos", "rol": "Revisa los números y el contexto", "peso": 0.35, "kpis": ["contexto", "transparencia"]}, {"id": "audiencia", "nombre": "Audiencia", "rol": "¿Lo entiende y lo compartiría?", "peso": 0.25, "kpis": ["claridad", "alcance"]}], "kpis": {"fuentes": {"nombre": "Fuentes", "ayuda": "¿Primarias, independientes y citadas?"}, "precision": {"nombre": "Precisión", "ayuda": "¿El veredicto corresponde a la evidencia?"}, "contexto": {"nombre": "Contexto", "ayuda": "¿De dónde salió el rumor y qué tiene de cierto?"}, "transparencia": {"nombre": "Transparencia", "ayuda": "¿Dice lo que no pudo verificar?"}, "claridad": {"nombre": "Claridad", "ayuda": "¿Lo entiende cualquiera?"}, "alcance": {"nombre": "Alcance", "ayuda": "¿Es corto, claro y útil para compartir?"}}, "palabras": ["noticia", "fake", "falso", "rumor", "whatsapp", "verificar", "verdad", "desinformacion", "redes sociales", "tiktok", "periodismo", "periodico", "fuente", "dato", "viral", "cadena", "mentira"]},
};

// Coincidencia por palabra completa (o inicio de palabra si termina en *), sin tildes.
const sinTildes = t => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const ESCENAS_3D = ['ring', 'fabrica', 'hackathon'];

// Arena ↔ problema (ver ARENAS-DISENO.md, «Arena ↔ problema»): cada arena trae sus problemas reales («retos»),
// escritos para sus jueces y sus KPIs. El Ring es la arena genérica: acepta cualquier tema, también los escritos a mano.
// El texto del reto ES el tema con el que se guarda lo que aprende cada aprendiz: no cambiar un texto ya usado.
const RETOS = {
  ring: [
    '¿Por qué sube el precio de las cosas y cómo afecta a las familias?',
    '¿Es mejor estudiar en línea o en persona?',
  ],
  fabrica: [
    '¿Cómo bajar la merma de chocolate del 8 % sin frenar la línea de 1.200 barras por hora?',
    '¿Cómo producir más barras por hora para la temporada de Navidad sin bajar la calidad?',
    '¿Cómo bajar el costo por barra si sube el precio del cacao fino de aroma?',
  ],
  hackathon: [
    '¿Cómo lograr que los estudiantes aprendan de verdad si hacen las tareas con ChatGPT?',
    '¿Qué app ayudaría a los estudiantes de colegios rurales a no quedarse atrás en matemáticas?',
    '¿Qué solución digital ayudaría a los jóvenes de Ecuador a conseguir su primer empleo?',
  ],
  ciudad: [
    '¿Cómo mejorar los buses de Quito para que los barrios del sur esperen menos?',
    '¿Cómo llevar agua potable a las parroquias rurales que todavía no la tienen?',
    '¿En qué debería gastar el municipio el presupuesto participativo del próximo año?',
  ],
  salud: [
    '¿Cómo bajar las 3 horas de espera en el centro de salud del barrio?',
    '¿Cómo frenar el dengue en un barrio de la Costa antes del invierno?',
    '¿Cómo bajar la desnutrición infantil en una parroquia rural de la Sierra?',
  ],
  aula: [
    '¿Cómo bajar la deserción escolar en un colegio de Quito?',
    '¿Cómo lograr que los estudiantes falten menos los lunes y viernes?',
    '¿Cómo cuidar la salud mental de los estudiantes?',
  ],
  laboratorio: [
    '¿La música hace que las plantas crezcan más rápido? Diseña el experimento.',
    '¿Qué filtro casero limpia mejor el agua turbia de un río?',
    '¿Estudiar con el celular cerca baja las notas? ¿Cómo lo comprobarías?',
  ],
  mercado: [
    '¿Cómo hacer que la tienda del barrio venda más aunque abrió un supermercado cerca?',
    '¿Cómo lanzar un puesto de comida en la feria con solo US$ 500?',
    '¿Cómo vender artesanías de Otavalo por internet sin perder margen?',
  ],
  tribunal: [
    '¿Debe el colegio prohibir los celulares en clase?',
    'Sancionaron a un estudiante por un video de TikTok grabado fuera del colegio: ¿fue justo?',
  ],
  huerto: [
    '¿Cómo reducir la basura plástica en el colegio?',
    '¿Cómo hacer un huerto en el colegio que ahorre agua y produzca para el bar?',
    '¿Cómo cuidar el páramo que da agua a la ciudad?',
  ],
  noticiero: [
    'Un video viral dice que comer chocolate negro adelgaza: ¿verdadero, engañoso o falso?',
    'Una cadena de WhatsApp dice que habrá apagones de 14 horas la próxima semana: ¿es cierto?',
    'Circula que el agua de la llave de Quito tiene químicos peligrosos: ¿es verdad?',
  ],
};
for (const [id, r] of Object.entries(RETOS)) if (ARENAS[id] && !ARENAS[id].retos) ARENAS[id].retos = r;
// A qué arena pertenece un tema: primero por los retos de cada arena; si es un tema libre, por palabras clave.
export function arenaDeTema(tema) {
  const t = (tema || '').trim(); if (!t) return 'ring';
  for (const a of Object.values(ARENAS)) if ((a.retos || []).includes(t)) return a.id;
  return sugerirArena(t);
}
export function sugerirArena(tema) {
  const t = ' ' + sinTildes(tema).replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
  let mejor = 'ring', puntos = 0;
  for (const a of Object.values(ARENAS)) {
    const p = (a.palabras || []).filter(w => { const x = sinTildes(w).trim(); if (!x) return false;
      return x.length <= 3 ? t.includes(' ' + x + ' ') : new RegExp('\\s' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t); }).length;
    if (p > puntos) { mejor = a.id; puntos = p; }
  }
  return mejor;
}
