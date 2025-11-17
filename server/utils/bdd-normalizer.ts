// BDD Normalizer for USQI v1.1 compatibility
// Implements non-destructive normalization for criterion validation

interface BDDCriterion {
  given: string;
  when: string;
  then: string;
  example_data?: string;
}

interface StoryInput {
  case_id: string;
  story: {
    role: string;
    need: string;
    benefit: string;
    free_context?: string;
  };
  acceptance_criteria: BDDCriterion[];
  links: {
    requirements: any[];
    decisions: any[];
    evidence: any[];
  };
  revisions: number;
  pesos?: {
    DEQM: number;
    CFQM: number;
  };
}

/**
 * Checks if criteria array has valid BDD format based on structural presence
 * NOT based on literal prefixes like "Dado que..."
 */
export function hasBDDFormat(criteriaArray: BDDCriterion[]): boolean {
  // Detect BDD by structure, not by literal text prefixes
  // v1.1: Focus on content presence rather than format compliance
  return Array.isArray(criteriaArray) && criteriaArray.some(c =>
    typeof c?.given === "string" && c.given.trim().length > 0 &&
    typeof c?.when === "string" && c.when.trim().length > 0 &&
    typeof c?.then === "string" && c.then.trim().length > 0
  );
}

/**
 * Non-destructive normalization of BDD criteria
 * Trims spaces, collapses whitespace, preserves original text content
 */
export function normalizeBDDCriteria(criteriaArray: BDDCriterion[]): BDDCriterion[] {
  return criteriaArray.map(criterion => ({
    given: (criterion.given || "").trim().replace(/\s+/g, ' '),
    when: (criterion.when || "").trim().replace(/\s+/g, ' '),
    then: (criterion.then || "").trim().replace(/\s+/g, ' '),
    example_data: criterion.example_data ? criterion.example_data.trim().replace(/\s+/g, ' ') : undefined
  }));
}

/**
 * Extract thresholds from story context and criteria for verifiability scoring
 * Looks for metrics in need, benefit, free_context, and example_data
 */
export function extractThresholds(storyInput: StoryInput): string[] {
  const thresholds: string[] = [];
  
  // Extract from story fields
  const textFields = [
    storyInput.story.need,
    storyInput.story.benefit,
    storyInput.story.free_context || ""
  ];
  
  // Extract from criteria example_data
  storyInput.acceptance_criteria.forEach(criterion => {
    if (criterion.example_data) {
      textFields.push(criterion.example_data);
    }
    // Also check then field for quantifiable assertions
    textFields.push(criterion.then);
  });
  
  // Regex patterns for common thresholds
  const thresholdPatterns = [
    /\d+\s*m(?:etros?)?/gi,     // meters
    /\d+\s*km(?:etros?)?/gi,    // kilometers  
    /\d+\s*s(?:egundos?)?/gi,   // seconds
    /\d+\s*min(?:utos?)?/gi,    // minutes
    /\d+\s*%/gi,                // percentages
    /\d+\s*clics?/gi,           // clicks
    /≤\s*\d+/gi,                // less than or equal
    /≥\s*\d+/gi,                // greater than or equal
    /<\s*\d+/gi,                // less than
    />\s*\d+/gi,                // greater than
    /cada\s+\d+\s*[a-z]+/gi,    // "cada 30 segundos"
    /dentro\s+de\s+\d+/gi,      // "dentro de 5 segundos"
    /precisión.*\d+/gi,         // "precisión ≤ 10m"
    /latencia.*\d+/gi,          // "latencia ≤ 3s"
    /tiempo.*\d+/gi,            // "tiempo < 30s"
    /distancia.*\d+/gi,         // "distancia > 500m"
    /batería.*\d+/gi,           // "batería ≥ 20%"
  ];
  
  textFields.forEach(text => {
    thresholdPatterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) {
        thresholds.push(...matches);
      }
    });
  });
  
  return Array.from(new Set(thresholds)); // Remove duplicates
}

/**
 * Defensive parser for legacy format - converts string criteria to BDD structure
 * Used as compatibility layer when frontend hasn't migrated yet
 */
export function parseStringCriteria(criteriaText: string): BDDCriterion[] {
  if (!criteriaText || criteriaText.trim().length === 0) {
    return [];
  }
  
  const lines = criteriaText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  
  // Try to detect existing BDD format in text
  const givenPattern = /(?:dado|given)(?:\s+que)?:?\s*(.*)/i;
  const whenPattern = /(?:cuando|when):?\s*(.*)/i;
  const thenPattern = /(?:entonces|then):?\s*(.*)/i;
  
  let currentCriterion: Partial<BDDCriterion> = {};
  const criteria: BDDCriterion[] = [];
  
  for (const line of lines) {
    if (givenPattern.test(line)) {
      // Start new criterion if we were building one
      if (currentCriterion.given || currentCriterion.when || currentCriterion.then) {
        criteria.push(completeCriterion(currentCriterion));
        currentCriterion = {};
      }
      const match = line.match(givenPattern);
      currentCriterion.given = match?.[1] || line;
    } else if (whenPattern.test(line)) {
      const match = line.match(whenPattern);
      currentCriterion.when = match?.[1] || line;
    } else if (thenPattern.test(line)) {
      const match = line.match(thenPattern);
      currentCriterion.then = match?.[1] || line;
    } else {
      // Line doesn't match pattern, append to current field or start new given
      if (!currentCriterion.given) {
        currentCriterion.given = line;
      } else if (!currentCriterion.when) {
        currentCriterion.when = line;
      } else if (!currentCriterion.then) {
        currentCriterion.then = line;
      } else {
        // Complete current and start new
        criteria.push(completeCriterion(currentCriterion));
        currentCriterion = { given: line };
      }
    }
  }
  
  // Add final criterion
  if (currentCriterion.given || currentCriterion.when || currentCriterion.then) {
    criteria.push(completeCriterion(currentCriterion));
  }
  
  // If no structure detected, create single criterion
  if (criteria.length === 0) {
    criteria.push({
      given: "usuario otorga permisos necesarios",
      when: "usuario realiza la acción solicitada",
      then: criteriaText
    });
  }
  
  return criteria;
}

function completeCriterion(partial: Partial<BDDCriterion>): BDDCriterion {
  return {
    given: partial.given || "condición inicial establecida",
    when: partial.when || "acción del usuario",
    then: partial.then || "resultado esperado"
  };
}