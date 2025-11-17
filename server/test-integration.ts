// Integration test for BDD form alignment with USQI v1.1 agent
import { hasBDDFormat, extractThresholds, parseStringCriteria } from './utils/bdd-normalizer';

console.log('=== TESTING BDD FORM ALIGNMENT ===');

// Test 1: Frontend structured format handling
const frontendCriteria = [
  {
    given: "otorgo permisos de ubicación",
    when: "abro la vista Mapa",
    then: "veo marcadores a ≤1 km con actualización cada ≤30 s"
  },
  {
    given: "hay bicicletas disponibles",
    when: "se muestran en el mapa", 
    then: "se distinguen con íconos claros y precisión ≤ 10 m"
  }
];

console.log('✓ Test 1: hasBDDFormat with structured frontend data');
console.log('  Result:', hasBDDFormat(frontendCriteria));
console.log('  Expected: true');

// Test 2: Threshold extraction from multiple sources
const storyInput = {
  case_id: "test_case",
  story: {
    role: "ciudadano",
    need: "ver disponibilidad cada 30 segundos",
    benefit: "reducir tiempo de decisión en ≥40%",
    free_context: "con precisión ≤ 10 m y latencia ≤ 3 s"
  },
  acceptance_criteria: frontendCriteria,
  links: { requirements: [], decisions: [], evidence: [] },
  revisions: 0
};

console.log('\n✓ Test 2: extractThresholds from story context');
const thresholds = extractThresholds(storyInput);
console.log('  Thresholds found:', thresholds);
console.log('  Expected: ["30 s", "≥40%", "≤ 10 m", "≤ 3 s", "≤1 km", "≤30 s"]');

// Test 3: Legacy text parsing (compatibility)
const legacyText = `Dado que otorgo permisos de ubicación
Cuando abro la aplicación
Entonces veo marcadores actualizados cada 30 segundos

Dado que existen bicicletas cercanas
Cuando consulto disponibilidad
Entonces obtengo respuesta en ≤ 5 segundos`;

console.log('\n✓ Test 3: parseStringCriteria legacy compatibility');
const parsed = parseStringCriteria(legacyText);
console.log('  Parsed criteria:', parsed.length, 'items');
console.log('  First criterion:', parsed[0]);
console.log('  Has BDD format:', hasBDDFormat(parsed));

// Test 4: Empty criteria handling
console.log('\n✓ Test 4: Empty criteria handling');
console.log('  Empty array:', hasBDDFormat([]));
console.log('  Empty objects:', hasBDDFormat([{ given: '', when: '', then: '' }]));
console.log('  Expected: false for both');

// Test 5: Payload structure for USQI agent
const usqiPayload = {
  case_id: `story_test_v1`,
  story: { 
    role: "ciudadano que se mueve de forma sostenible", 
    need: "ver en un mapa la disponibilidad en tiempo real",
    benefit: "elegir un vehículo en ≤2 minutos",
    free_context: "con precisión ≤ 10 m y actualización cada 30 s"
  },
  acceptance_criteria: frontendCriteria,
  links: { requirements: [], decisions: [], evidence: [] },
  revisions: 0,
  pesos: { DEQM: 0.5, CFQM: 0.5 }
};

console.log('\n✓ Test 5: Complete USQI payload structure');
console.log('  Payload ready:', !!usqiPayload.case_id && !!usqiPayload.story.role);
console.log('  Has valid BDD:', hasBDDFormat(usqiPayload.acceptance_criteria));
console.log('  Threshold count:', extractThresholds(usqiPayload).length);

console.log('\n=== INTEGRATION TESTS COMPLETE ===');