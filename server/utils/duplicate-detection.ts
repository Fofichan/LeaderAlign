/**
 * Utilidades para detección de duplicados en historias de usuario
 */

// Función para normalizar texto
function normalizeText(text: string): string {
  if (!text) return '';
  
  return text
    .toLowerCase()
    .normalize('NFD') // Separar tildes
    .replace(/[\u0300-\u036f]/g, '') // Quitar tildes
    .replace(/[≤≥]/g, '<=') // Normalizar símbolos matemáticos
    .replace(/[%]/g, ' porciento ')
    .replace(/\s+/g, ' ') // Normalizar espacios múltiples
    .trim();
}

// Función para crear texto canónico de una historia de usuario
export function createCanonicalStory(story: {
  role: string;
  need: string;
  benefit: string;
}, acceptanceCriteria: {
  given: string;
  when: string;
  then: string;
}): string {
  const parts = [
    normalizeText(story.role),
    normalizeText(story.need),
    normalizeText(story.benefit),
    normalizeText(acceptanceCriteria.given),
    normalizeText(acceptanceCriteria.when),
    normalizeText(acceptanceCriteria.then)
  ];
  
  return parts.join('||');
}

// Función para calcular similitud de Jaccard usando shingles
function jaccardSimilarity(text1: string, text2: string, shingleSize: number = 3): number {
  if (!text1 || !text2) return 0;
  
  // Crear shingles (n-gramas de caracteres)
  const createShingles = (text: string): Set<string> => {
    const shingles = new Set<string>();
    for (let i = 0; i <= text.length - shingleSize; i++) {
      shingles.add(text.substring(i, i + shingleSize));
    }
    return shingles;
  };
  
  const shingles1 = createShingles(text1);
  const shingles2 = createShingles(text2);
  
  // Calcular intersección y unión
  const intersection = new Set(Array.from(shingles1).filter(x => shingles2.has(x)));
  const union = new Set([...Array.from(shingles1), ...Array.from(shingles2)]);
  
  return union.size === 0 ? 0 : intersection.size / union.size;
}

// Función para calcular similitud usando TF-IDF coseno (simplificado)
function cosineSimilarity(text1: string, text2: string): number {
  if (!text1 || !text2) return 0;
  
  // Tokenizar por palabras
  const tokenize = (text: string): string[] => {
    return text.split(/\s+/).filter(word => word.length > 2);
  };
  
  const tokens1 = tokenize(text1);
  const tokens2 = tokenize(text2);
  
  // Crear vocabulario único
  const vocab = new Set([...tokens1, ...tokens2]);
  
  // Calcular frecuencias
  const getFreq = (tokens: string[]): Map<string, number> => {
    const freq = new Map<string, number>();
    tokens.forEach(token => {
      freq.set(token, (freq.get(token) || 0) + 1);
    });
    return freq;
  };
  
  const freq1 = getFreq(tokens1);
  const freq2 = getFreq(tokens2);
  
  // Calcular producto punto y magnitudes
  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;
  
  for (const word of Array.from(vocab)) {
    const f1 = freq1.get(word) || 0;
    const f2 = freq2.get(word) || 0;
    
    dotProduct += f1 * f2;
    magnitude1 += f1 * f1;
    magnitude2 += f2 * f2;
  }
  
  const mag = Math.sqrt(magnitude1) * Math.sqrt(magnitude2);
  return mag === 0 ? 0 : dotProduct / mag;
}

// Función principal para calcular similitud combinada
export function calculateSimilarity(canonical1: string, canonical2: string): number {
  const jaccardScore = jaccardSimilarity(canonical1, canonical2);
  const cosineScore = cosineSimilarity(canonical1, canonical2);
  
  // Combinar métricas (peso mayor a Jaccard para detección más estricta)
  return (jaccardScore * 0.7) + (cosineScore * 0.3);
}

// Función para verificar si una historia es duplicada
export function isDuplicate(similarity: number): boolean {
  return similarity >= 0.90; // Umbral para duplicada
}

// Función para verificar si una historia es muy similar
export function isVerySimilar(similarity: number): boolean {
  return similarity >= 0.80; // Umbral para muy similar
}

// Función para generar respuesta USQI para duplicados
export function createDuplicateUSQIResponse() {
  return {
    meta: {
      version: "1.1.0",
      language: "es",
      assumptions: "CMQM=0 por restricción del caso de uso"
    },
    weights: { DEQM: 0.5, CFQM: 0.5 },
    metrics: {
      "Claridad": 0.0,
      "Baja complejidad": 0.0,
      "Alta modularidad": 0.0,
      "Contenido asegurado": 0.0,
      "Testabilidad": 0.0,
      "Verificabilidad": 0.0,
      "USQI": 0.0
    },
    flags: ["duplicada"],
    feedback: {
      summary: "Esta historia de usuario es idéntica o muy similar a otra que ya ingresaste. El intento de duplicar información es considerado manipulación del sistema.",
      improvements: [
        {
          "Qué mejorar": "Originalidad de la historia",
          "Por qué": "El sistema detectó duplicidad",
          "Cómo medir": "Redacta una historia distinta en intención, actor o criterios de aceptación"
        }
      ],
      bdd_coach_es: {
        checklist: [
          "Asegúrate de que cada historia sea única",
          "Varía el actor o la necesidad para diferenciarla",
          "Incluye un caso borde distinto"
        ],
        socratic_questions: [
          "¿Qué actor diferente del caso podría ser relevante?",
          "¿Qué condición inicial distinta podrías plantear?",
          "¿Qué resultado alternativo demostraría otro aspecto del caso?"
        ],
        value_ranges_examples: []
      }
    }
  };
}