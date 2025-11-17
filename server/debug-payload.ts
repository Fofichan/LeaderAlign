// Debug utility to log payloads sent to AI evaluator (DEV only)

export function debugPayload(storyInput: any) {
  if (process.env.NODE_ENV === 'development') {
    console.log('\n🔍 [DEBUG] Payload enviado al evaluador USQI:');
    console.log('case_id:', storyInput.case_id);
    console.log('story:', storyInput.story);
    console.log('acceptance_criteria[0]:');
    if (storyInput.acceptance_criteria && storyInput.acceptance_criteria[0]) {
      const firstCriteria = storyInput.acceptance_criteria[0];
      console.log('  given:', firstCriteria.given, '(sin "Dado que" duplicado?)');
      console.log('  when:', firstCriteria.when, '(sin "Cuando" duplicado?)');
      console.log('  then:', firstCriteria.then, '(sin "Entonces" duplicado?)');
    }
    console.log('revisions:', storyInput.revisions);
    console.log('pesos:', storyInput.pesos);
    console.log('');
  }
}

export function debugValidation(validation: any, storyInput: any) {
  if (process.env.NODE_ENV === 'development') {
    if (!validation.isValid) {
      console.log(`⚠️ Validación USQI (advertencia): ${validation.message}`);
      console.log(`⚠️ Detalles:`, validation.details);
    } else {
      console.log(`✓ Validación USQI exitosa para historia: ${storyInput.story?.role || 'N/A'}`);
    }
  }
}