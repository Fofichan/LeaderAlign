import { RslqResponse } from "@shared/schema";

export interface RSLQItem {
  id: string;
  dimension: 'behavioral' | 'natural' | 'constructive';
  subscale: string;
  text: string;
  isInverted: boolean;
}

export const RSLQ_ITEMS: RSLQItem[] = [
  // Dimensión 1: Estrategias conductuales
  // Autoestablecimiento de metas
  { id: "rslq_2", dimension: "behavioral", subscale: "goal_setting", text: "Establezco metas específicas para mi propio desempeño.", isInverted: false },
  { id: "rslq_3", dimension: "behavioral", subscale: "goal_setting", text: "Tengo conscientemente objetivos en mente para mis esfuerzos de trabajo/estudio.", isInverted: false },
  { id: "rslq_4", dimension: "behavioral", subscale: "goal_setting", text: "Trabajo hacia metas específicas que me he propuesto.", isInverted: false },
  { id: "rslq_5", dimension: "behavioral", subscale: "goal_setting", text: "Pienso en los objetivos que pretendo alcanzar en el futuro.", isInverted: false },
  { id: "rslq_6", dimension: "behavioral", subscale: "goal_setting", text: "Escribo metas específicas para mi propio desempeño.", isInverted: false },

  // Auto-recompensa
  { id: "rslq_7", dimension: "behavioral", subscale: "self_reward", text: "Cuando hago una tarea especialmente bien, me premio con algo o alguna actividad que disfruto.", isInverted: false },
  { id: "rslq_8", dimension: "behavioral", subscale: "self_reward", text: "Cuando hago algo bien, me recompenso con un evento especial como una buena comida, una película o un paseo.", isInverted: false },
  { id: "rslq_9", dimension: "behavioral", subscale: "self_reward", text: "Cuando completo exitosamente una tarea, a menudo me premio con algo que me gusta.", isInverted: false },

  // Auto-castigo
  { id: "rslq_10", dimension: "behavioral", subscale: "self_punishment", text: "Tiendo a criticarme mentalmente cuando he tenido un mal desempeño.", isInverted: true },
  { id: "rslq_11", dimension: "behavioral", subscale: "self_punishment", text: "Suelo ser duro conmigo mismo cuando no me va bien en una tarea.", isInverted: true },
  { id: "rslq_12", dimension: "behavioral", subscale: "self_punishment", text: "Siento culpa cuando realizo mal una tarea.", isInverted: true },
  { id: "rslq_13", dimension: "behavioral", subscale: "self_punishment", text: "A veces expreso abiertamente mi disgusto conmigo mismo cuando no me va bien.", isInverted: true },

  // Auto-observación
  { id: "rslq_14", dimension: "behavioral", subscale: "self_observation", text: "Me esfuerzo en llevar un control de qué tan bien estoy rindiendo en el trabajo o estudio.", isInverted: false },
  { id: "rslq_15", dimension: "behavioral", subscale: "self_observation", text: "Normalmente soy consciente de qué tan bien lo estoy haciendo mientras realizo una actividad.", isInverted: false },
  { id: "rslq_16", dimension: "behavioral", subscale: "self_observation", text: "Presto atención a qué tan bien desempeño mis tareas.", isInverted: false },
  { id: "rslq_17", dimension: "behavioral", subscale: "self_observation", text: "Llevo un registro de mi progreso en los proyectos en los que trabajo.", isInverted: false },

  // Auto-recordatorios
  { id: "rslq_18", dimension: "behavioral", subscale: "self_cueing", text: "Utilizo notas escritas para recordarme lo que necesito lograr.", isInverted: false },
  { id: "rslq_19", dimension: "behavioral", subscale: "self_cueing", text: "Uso recordatorios concretos (como notas o listas) para ayudarme a concentrarme en lo que necesito hacer.", isInverted: false },

  // Dimensión 2: Estrategias de recompensas naturales
  // Enfoque en recompensas naturales
  { id: "rslq_20", dimension: "natural", subscale: "natural_rewards", text: "Enfoco mis pensamientos en los aspectos agradables más que en los desagradables de mis actividades de trabajo o estudio.", isInverted: false },
  { id: "rslq_21", dimension: "natural", subscale: "natural_rewards", text: "Trato de rodearme de objetos y personas que fomenten mis conductas deseadas.", isInverted: false },
  { id: "rslq_22", dimension: "natural", subscale: "natural_rewards", text: "Cuando tengo opción, trato de hacer mi trabajo de formas que disfruto, en lugar de solo intentar terminarlo.", isInverted: false },
  { id: "rslq_23", dimension: "natural", subscale: "natural_rewards", text: "Busco actividades en mi trabajo/estudio que disfruto hacer.", isInverted: false },
  { id: "rslq_24", dimension: "natural", subscale: "natural_rewards", text: "Encuentro mi propia forma favorita de hacer las cosas.", isInverted: false },

  // Dimensión 3: Estrategias de pensamiento constructivo
  // Visualización de desempeño exitoso
  { id: "rslq_25", dimension: "constructive", subscale: "visualization", text: "Uso mi imaginación para visualizarme rindiendo bien en tareas importantes.", isInverted: false },
  { id: "rslq_26", dimension: "constructive", subscale: "visualization", text: "Me visualizo ejecutando exitosamente una tarea antes de hacerla.", isInverted: false },
  { id: "rslq_27", dimension: "constructive", subscale: "visualization", text: "A veces me imagino un desempeño exitoso antes de realizar una tarea.", isInverted: false },
  { id: "rslq_28", dimension: "constructive", subscale: "visualization", text: "Me visualizo intencionalmente superando los desafíos que enfrento.", isInverted: false },
  { id: "rslq_29", dimension: "constructive", subscale: "visualization", text: "A menudo ensayo mentalmente la forma en que planeo enfrentar un reto antes de vivirlo.", isInverted: false },

  // Autodiálogo
  { id: "rslq_30", dimension: "constructive", subscale: "self_talk", text: "A veces me sorprendo hablándome a mí mismo (en voz alta o en mi mente) para ayudarme a enfrentar problemas difíciles.", isInverted: false },
  { id: "rslq_31", dimension: "constructive", subscale: "self_talk", text: "A veces me hablo a mí mismo (en voz alta o en mi mente) para superar situaciones complicadas.", isInverted: false },
  { id: "rslq_32", dimension: "constructive", subscale: "self_talk", text: "Cuando estoy en situaciones difíciles, a veces me hablo a mí mismo (en voz alta o en mi mente) para ayudarme a salir adelante.", isInverted: false },

  // Evaluación de creencias y supuestos
  { id: "rslq_33", dimension: "constructive", subscale: "belief_evaluation", text: "Pienso en mis propias creencias y supuestos cuando enfrento una situación difícil.", isInverted: false },
  { id: "rslq_34", dimension: "constructive", subscale: "belief_evaluation", text: "Trato de evaluar mentalmente la exactitud de mis creencias sobre situaciones que me generan problemas.", isInverted: false },
  { id: "rslq_35", dimension: "constructive", subscale: "belief_evaluation", text: "Expreso y evalúo abiertamente mis supuestos cuando tengo un desacuerdo con alguien más.", isInverted: false },
  { id: "rslq_36", dimension: "constructive", subscale: "belief_evaluation", text: "Reflexiono y evalúo las creencias y supuestos que sostengo.", isInverted: false },
];

export class RSLQService {
  static getDimensionItems(dimension: 'behavioral' | 'natural' | 'constructive'): RSLQItem[] {
    return RSLQ_ITEMS.filter(item => item.dimension === dimension);
  }

  static getSubscaleItems(subscale: string): RSLQItem[] {
    return RSLQ_ITEMS.filter(item => item.subscale === subscale);
  }

  static getAllItems(): RSLQItem[] {
    return RSLQ_ITEMS;
  }

  static calculateSubscaleScore(responses: RslqResponse[], subscale: string): number {
    const subscaleResponses = responses.filter(r => r.subscale === subscale);
    if (subscaleResponses.length === 0) return 0;

    const sum = subscaleResponses.reduce((total, response) => {
      // Handle inverted items
      const value = response.isInverted ? (6 - response.value) : response.value;
      return total + value;
    }, 0);

    return sum / subscaleResponses.length;
  }

  static calculateDimensionScore(responses: RslqResponse[], dimension: 'behavioral' | 'natural' | 'constructive'): number {
    const dimensionResponses = responses.filter(r => r.dimension === dimension);
    if (dimensionResponses.length === 0) return 0;

    const sum = dimensionResponses.reduce((total, response) => {
      const value = response.isInverted ? (6 - response.value) : response.value;
      return total + value;
    }, 0);

    return sum / dimensionResponses.length;
  }

  static calculateTotalScore(responses: RslqResponse[]): number {
    if (responses.length === 0) return 0;

    const behavioral = this.calculateDimensionScore(responses, 'behavioral');
    const natural = this.calculateDimensionScore(responses, 'natural');
    const constructive = this.calculateDimensionScore(responses, 'constructive');

    return (behavioral + natural + constructive) / 3;
  }

  static getProgressByDimension(responses: RslqResponse[]): {
    behavioral: { completed: number; total: number };
    natural: { completed: number; total: number };
    constructive: { completed: number; total: number };
  } {
    const behavioralItems = this.getDimensionItems('behavioral');
    const naturalItems = this.getDimensionItems('natural');
    const constructiveItems = this.getDimensionItems('constructive');

    const behavioralCompleted = responses.filter(r => r.dimension === 'behavioral').length;
    const naturalCompleted = responses.filter(r => r.dimension === 'natural').length;
    const constructiveCompleted = responses.filter(r => r.dimension === 'constructive').length;

    return {
      behavioral: { completed: behavioralCompleted, total: behavioralItems.length },
      natural: { completed: naturalCompleted, total: naturalItems.length },
      constructive: { completed: constructiveCompleted, total: constructiveItems.length },
    };
  }
}

export const rslqService = RSLQService;
