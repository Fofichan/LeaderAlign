// Utilidades para sanitizar prefijos BDD duplicados
// Usado tanto en frontend como backend para consistencia

export function stripPrefix(s = ""): string {
  return s.replace(/^\s*(dado\s+que|cuando|entonces)\s+/i, "").trim();
}

export function stripPrefixFromCriteria(criteria: Array<{given: string, when: string, then: string, example_data?: string}>): Array<{given: string, when: string, then: string, example_data?: string}> {
  return criteria.map(c => ({
    given: stripPrefix(c.given),
    when: stripPrefix(c.when), 
    then: stripPrefix(c.then),
    example_data: c.example_data ? c.example_data.trim() : undefined
  }));
}

export function hasGWT(c: any): boolean {
  return !!(c && c.given && c.when && c.then);
}

// Heurística para ordenar criterios: más completos primero
export function scoreCriteria(c: {given: string, when: string, then: string}): number {
  const text = c.given + c.when + c.then;
  const tokenCount = text.split(/\s+/).length;
  const numberCount = (text.match(/\d+/g)?.length || 0);
  return tokenCount + numberCount;
}

export function sortCriteriaByCompleteness(criteria: Array<{given: string, when: string, then: string, example_data?: string}>): Array<{given: string, when: string, then: string, example_data?: string}> {
  return [...criteria].sort((a, b) => scoreCriteria(b) - scoreCriteria(a));
}