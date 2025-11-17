import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { X, CheckCircle, AlertCircle, TrendingUp, XCircle, AlertTriangle } from "lucide-react";

interface USQIReport {
  meta: {
    version: string;
    language: string;
    assumptions?: string;
  };
  weights: {
    DEQM: number;
    CFQM: number;
  };
  metrics: {
    DEQM: {
      clarity: number;
      low_complexity: number;
      high_modularity: number;
      score: number;
    };
    CFQM: {
      assured_contents: number;
      testability: number;
      verifiability: number;
      score: number;
    };
    USQI: number;
  };
  flags: string[];
  feedback: {
    summary: string;
    improvements: string[];
    bdd_coach_es: {
      checklist: string[];
      templates: string[];
      socratic_questions: string[];
      value_ranges_examples?: string[];
    };
  };
}

interface CoachFeedback {
  message: string;
  focus_factor: "DEQM" | "CFQM" | "CMQM";
  block_done: boolean;
  rationale_short?: string;
}

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  storyText: string;
  usqiReport: USQIReport | null;
  coachFeedback: CoachFeedback | null;
  isLoading: boolean;
  debugInfo?: any;
  onUpdateScore?: (usqiScore: number) => void;
}

const FeedbackModal = ({ 
  isOpen, 
  onClose, 
  storyText, 
  usqiReport, 
  coachFeedback, 
  isLoading,
  debugInfo,
  onUpdateScore 
}: FeedbackModalProps) => {
  const [showDetails, setShowDetails] = useState(false);
  const [showDebug, setShowDebug] = useState(false);

  if (!isOpen) return null;

  const getScoreColor = (score: number) => {
    if (score >= 0.8) return "text-green-600";
    if (score >= 0.6) return "text-yellow-600";
    return "text-red-600";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 0.8) return "Excelente";
    if (score >= 0.6) return "Bueno";
    return "Necesita mejora";
  };

  const formatScore = (score: number) => Math.round(score * 100);

  // Helper function to safely access metrics in both old and new format
  const getMetric = (metrics: any, metricName: string) => {
    // New flat structure
    if (metrics[metricName] !== undefined) {
      return metrics[metricName];
    }
    
    // Old nested structure fallback
    switch (metricName) {
      case 'Claridad':
        return metrics.DEQM?.clarity || 0;
      case 'Baja complejidad':
        return metrics.DEQM?.low_complexity || 0;
      case 'Alta modularidad':
        return metrics.DEQM?.high_modularity || 0;
      case 'Contenido asegurado':
        return metrics.CFQM?.assured_contents || 0;
      case 'Testabilidad':
        return metrics.CFQM?.testability || 0;
      case 'Verificabilidad':
        return metrics.CFQM?.verifiability || 0;
      default:
        return 0;
    }
  };

  // Calculate DEQM and CFQM scores
  const calculateDEQM = (metrics: any) => {
    return getMetric(metrics, 'Claridad') * 0.5 + 
           getMetric(metrics, 'Baja complejidad') * 0.25 + 
           getMetric(metrics, 'Alta modularidad') * 0.25;
  };

  const calculateCFQM = (metrics: any) => {
    return getMetric(metrics, 'Contenido asegurado') * 0.4 + 
           getMetric(metrics, 'Testabilidad') * 0.3 + 
           getMetric(metrics, 'Verificabilidad') * 0.3;
  };

  // Helper function to format summary - handles both string and object formats
  const formatSummary = (summary: any) => {
    if (typeof summary === 'string') {
      return summary;
    }
    
    if (typeof summary === 'object' && summary !== null) {
      // New structured format - remove USQI_total since it's shown in the score section
      const parts = [];
      if (summary.estado_cualitativo) parts.push(`Estado: ${summary.estado_cualitativo}`);
      if (summary.fortalezas) parts.push(`Fortalezas: ${summary.fortalezas}`);
      if (summary.debilidades) parts.push(`Áreas de mejora: ${summary.debilidades}`);
      return parts.join('. ');
    }
    
    return 'Resumen no disponible';
  };

  const flagTranslations: Record<string, string> = {
    "vaguedad": "Términos vagos detectados",
    "sin_BDD": "Criterios BDD incompletos - Usa formato: Dado que... Cuando... Entonces...",
    "sin_rol": "Rol genérico detectado - Especifica el tipo de usuario",
    "sin_valor": "Beneficio no claro - Define el valor esperado",
    "no_divisible": "Múltiples objetivos - Divide en historias más simples",
    "tamaño_excesivo": "Historia muy compleja - Simplifica el alcance",
    "ambiguedad": "Términos ambiguos detectados",
    "servicio_ai_no_disponible": "Servicio de IA temporalmente no disponible",
    "duplicada": "Historia duplicada detectada - Intento de manipulación del sistema"
  };
  
  // Check if this is a duplicate story
  const isDuplicateStory = usqiReport?.flags?.includes("duplicada");

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-2xl font-bold text-gray-900">Feedback de IA</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="hover:bg-gray-100 p-2 rounded-full h-8 w-8"
              data-testid="button-close-feedback"
            >
              <X size={16} className="text-gray-600" />
            </Button>
          </div>

          {/* Story Summary */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium text-gray-900 mb-2">Historia evaluada:</h4>
            <p className="text-sm text-gray-700">{storyText}</p>
          </div>

          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-gray-600">Analizando tu historia con IA...</p>
            </div>
          ) : isDuplicateStory ? (
            // Duplicate story warning
            <div className="mb-6 p-6 bg-red-50 border-2 border-red-200 rounded-lg">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-8 h-8 text-red-600 flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-bold text-red-900 mb-3 text-lg">Historia Duplicada Detectada</h4>
                  <div className="text-red-800 mb-4">
                    <p className="mb-2">
                      <strong>Se detectó que tu historia de usuario es duplicada o muy similar a otra que ya ingresaste.</strong>
                    </p>
                    <p className="mb-2">
                      Esto es un intento de manipular el sistema y será descartada. El puntaje asignado es <strong>0</strong>.
                    </p>
                    <p>
                      Intenta crear una historia distinta que aporte al caso Ecomóvil.
                    </p>
                  </div>
                  
                  {/* Show USQI = 0 */}
                  <div className="mt-4 p-3 bg-red-100 rounded-lg">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-red-600">0</div>
                      <div className="text-sm text-red-700">USQI Total</div>
                      <div className="text-xs text-red-600">Historia descartada</div>
                    </div>
                  </div>
                  
                  {/* Show BDD guidance for creating different stories */}
                  {usqiReport?.feedback.bdd_coach_es && (
                    <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <h5 className="font-medium text-blue-800 mb-2">Guía para crear historias únicas</h5>
                      
                      {usqiReport.feedback.bdd_coach_es.checklist.length > 0 && (
                        <div className="mb-3">
                          <h6 className="text-sm font-medium text-blue-700 mb-1">Lista de verificación:</h6>
                          <div className="text-sm text-blue-700 space-y-1">
                            {usqiReport.feedback.bdd_coach_es.checklist.map((item, index) => (
                              <div key={index}>• {item}</div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {usqiReport.feedback.bdd_coach_es.socratic_questions.length > 0 && (
                        <div>
                          <h6 className="text-sm font-medium text-blue-700 mb-1">Preguntas para reflexionar:</h6>
                          <div className="text-sm text-blue-700 space-y-1">
                            {usqiReport.feedback.bdd_coach_es.socratic_questions.map((question, index) => (
                              <div key={index} className="italic">• {question}</div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Main feedback message */}
              {coachFeedback && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-start space-x-3">
                    <AlertCircle className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-blue-900 mb-2">Recomendación</h4>
                      <p className="text-blue-800">{coachFeedback.message}</p>
                      {coachFeedback.rationale_short && (
                        <p className="text-sm text-blue-600 mt-1">
                          <strong>Razón:</strong> {coachFeedback.rationale_short}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* USQI Report */}
              {usqiReport && (
                <>
                  {/* Summary */}
                  {usqiReport.feedback.summary && (
                    <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                      <h4 className="font-semibold mb-2">Resumen de Evaluación</h4>
                      <p className="text-gray-700">{formatSummary(usqiReport.feedback.summary)}</p>
                    </div>
                  )}

                  {/* USQI Scores */}
                  <div className="mb-6">
                    <h4 className="font-semibold mb-4 flex items-center">
                      <TrendingUp className="w-5 h-5 mr-2" />
                      Puntuación USQI v{usqiReport.meta.version}
                    </h4>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
                      <div className="text-center">
                        <div className={`text-3xl font-bold ${getScoreColor(usqiReport.metrics.USQI)}`}>
                          {formatScore(usqiReport.metrics.USQI)}
                        </div>
                        <div className="text-sm text-gray-600">USQI Total</div>
                        <div className="text-xs text-gray-500">{getScoreLabel(usqiReport.metrics.USQI)}</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>DEQM:</span>
                          <span className={getScoreColor(calculateDEQM(usqiReport.metrics))}>{formatScore(calculateDEQM(usqiReport.metrics))}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>CFQM:</span>
                          <span className={getScoreColor(calculateCFQM(usqiReport.metrics))}>{formatScore(calculateCFQM(usqiReport.metrics))}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-2">
                          Pesos: DEQM {(usqiReport.weights.DEQM * 100).toFixed(0)}%, CFQM {(usqiReport.weights.CFQM * 100).toFixed(0)}%
                        </div>
                      </div>
                    </div>

                    {/* Detailed metrics breakdown - Always show DEQM and CFQM */}
                    <div className="mt-4 p-4 bg-gray-50 border rounded-lg">
                      <div className="flex items-center justify-between mb-3">
                        <h5 className="font-medium">Métricas de calidad</h5>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowDetails(!showDetails)}
                          className="text-sm"
                        >
                          {showDetails ? "Menos detalles" : "Más detalles"}
                        </Button>
                      </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <h6 className="font-medium text-blue-700 mb-2">DEQM - Calidad de Datos</h6>
                            <div className="space-y-1">
                              <div className="flex justify-between">
                                <span>Claridad:</span>
                                <span>{formatScore(getMetric(usqiReport.metrics, 'Claridad'))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Baja complejidad:</span>
                                <span>{formatScore(getMetric(usqiReport.metrics, 'Baja complejidad'))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Alta modularidad:</span>
                                <span>{formatScore(getMetric(usqiReport.metrics, 'Alta modularidad'))}</span>
                              </div>
                            </div>
                          </div>
                          <div>
                            <h6 className="font-medium text-green-700 mb-2">CFQM - Confirmabilidad</h6>
                            <div className="space-y-1">
                              <div className="flex justify-between">
                                <span>Contenido asegurado:</span>
                                <span>{formatScore(getMetric(usqiReport.metrics, 'Contenido asegurado'))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Testabilidad:</span>
                                <span>{formatScore(getMetric(usqiReport.metrics, 'Testabilidad'))}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Verificabilidad:</span>
                                <span>{formatScore(getMetric(usqiReport.metrics, 'Verificabilidad'))}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      
                      {showDetails && (
                        <div className="mt-4 text-xs text-gray-600 space-y-2">
                          <p><strong>Fórmulas:</strong></p>
                          <p>DEQM = 0.5×claridad + 0.25×baja_complejidad + 0.25×alta_modularidad</p>
                          <p>CFQM = 0.4×contenido_asegurado + 0.3×testabilidad + 0.3×verificabilidad</p>
                          <p>USQI = 0.5×DEQM + 0.5×CFQM</p>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Flags */}
              {usqiReport?.flags && usqiReport.flags.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Aspectos detectados</h4>
                  <div className="space-y-2">
                    {usqiReport.flags.map((flag, index) => (
                      <div key={index} className="flex items-start space-x-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                        <p className="text-yellow-800 text-sm">
                          {flagTranslations[flag] || flag}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Improvements */}
              {/* Mejoras prioritarias - usar improvements de USQI o fallback a coachFeedback */}
              {/* Solo mostrar si USQI < 100 */}
              {(usqiReport?.metrics?.USQI ?? 0) < 1.0 && ((usqiReport?.feedback.improvements && usqiReport.feedback.improvements.length > 0) || coachFeedback) && (
                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Mejoras prioritarias</h4>
                  <div className="space-y-2">
                    {/* Si hay improvements de OpenAI, usarlas */}
                    {usqiReport?.feedback.improvements && usqiReport.feedback.improvements.length > 0 ? (
                      usqiReport.feedback.improvements.map((improvement, index) => (
                        <div key={index} className="flex items-start space-x-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                          <div className="text-green-800 text-sm">
                            {typeof improvement === 'string' ? (
                              <p>{improvement}</p>
                            ) : (
                              <div>
                                <p><strong>Qué:</strong> {improvement["Qué mejorar"] || improvement["qué_mejorar"] || 'No especificado'}</p>
                                <p><strong>Por qué:</strong> {improvement["Por qué"] || improvement["por_qué"] || 'No especificado'}</p>
                                <p><strong>Cómo:</strong> {improvement["Cómo medir"] || improvement["cómo_medir"] || 'No especificado'}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      /* Fallback: usar coachFeedback cuando improvements está vacío */
                      coachFeedback && (
                        <div className="flex items-start space-x-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                          <div className="text-green-800 text-sm">
                            <p><strong>Qué:</strong> {coachFeedback.message}</p>
                            <p><strong>Por qué:</strong> {coachFeedback.rationale_short}</p>
                            <p><strong>Enfoque:</strong> {coachFeedback.focus_factor === 'DEQM' ? 'Mejorar claridad y estructura' : 'Mejorar criterios y testabilidad'}</p>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* BDD Coach Section */}
              {/* Solo mostrar si USQI < 100 */}
              {(usqiReport?.metrics?.USQI ?? 0) < 1.0 && usqiReport?.feedback.bdd_coach_es && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-semibold text-blue-900 mb-4">Guía BDD para Criterios de Aceptación</h4>
                  
                  {/* Checklist */}
                  {usqiReport.feedback.bdd_coach_es.checklist.length > 0 && (
                    <div className="mb-4">
                      <h5 className="font-medium text-blue-800 mb-2">Lista de verificación</h5>
                      <div className="space-y-1">
                        {usqiReport.feedback.bdd_coach_es.checklist.map((item, index) => (
                          <div key={index} className="text-sm text-blue-700">
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Socratic Questions */}
                  {usqiReport.feedback.bdd_coach_es.socratic_questions.length > 0 && (
                    <div className="mb-4">
                      <h5 className="font-medium text-blue-800 mb-2">Preguntas para reflexionar</h5>
                      <div className="space-y-1">
                        {usqiReport.feedback.bdd_coach_es.socratic_questions.map((question, index) => (
                          <div key={index} className="text-sm text-blue-700 italic">
                            • {question}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Value Range Examples */}
                  {usqiReport.feedback.bdd_coach_es.value_ranges_examples && usqiReport.feedback.bdd_coach_es.value_ranges_examples.length > 0 && (
                    <div>
                      <h5 className="font-medium text-blue-800 mb-2">Ejemplos de rangos medibles</h5>
                      <div className="space-y-1">
                        {usqiReport.feedback.bdd_coach_es.value_ranges_examples.map((example, index) => (
                          <div key={index} className="text-sm text-blue-700 bg-blue-100 p-1 rounded">
                            {example}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-between items-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDetails(!showDetails)}
                  data-testid="button-toggle-details"
                >
                  {showDetails ? "Ocultar detalles" : "Ver detalles técnicos"}
                </Button>
                
                <Button
                  onClick={() => {
                    // Update score in history panel if callback provided
                    if (onUpdateScore && usqiReport) {
                      onUpdateScore(usqiReport.metrics.USQI);
                    }
                    onClose();
                  }}
                  className="bg-primary hover:bg-blue-800 text-white"
                  data-testid="button-continue-editing"
                >
                  Continuar editando
                </Button>
              </div>

              {/* Technical Details */}
              {showDetails && usqiReport && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <h5 className="text-sm font-medium text-gray-900 mb-2">Detalles técnicos:</h5>
                  <pre className="text-xs text-gray-600 overflow-x-auto">
                    {JSON.stringify(usqiReport, null, 2)}
                  </pre>
                </div>
              )}

              {/* DEBUG INFO - Collapsible */}
              <div className="mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDebug(!showDebug)}
                  className="text-red-700 border-red-300 hover:bg-red-50"
                  data-testid="button-toggle-debug"
                >
                  {showDebug ? "Ocultar DEBUG" : "🔧 Ver DEBUG - Respuesta API OpenAI"}
                </Button>
              </div>

              {showDebug && (
                <div className="mt-2 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <h5 className="text-sm font-medium text-red-900 mb-2">🔧 DEBUG - Respuesta API OpenAI:</h5>
                  <div className="text-xs text-red-800 space-y-2">
                  <div>
                    <strong>debugInfo disponible:</strong>
                    <pre className="text-xs bg-red-100 p-2 rounded mt-1 overflow-x-auto">
                      {debugInfo ? "SÍ" : "NO"}
                    </pre>
                  </div>
                  {debugInfo && (
                    <>
                      <div>
                        <strong>Error:</strong>
                        <pre className="text-xs bg-red-100 p-2 rounded mt-1 overflow-x-auto">
                          {debugInfo.error}
                        </pre>
                      </div>
                      <div>
                        <strong>Respuesta completa:</strong>
                        <pre className="text-xs bg-red-100 p-2 rounded mt-1 overflow-x-auto max-h-40 overflow-y-auto">
                          {debugInfo.fullError}
                        </pre>
                      </div>
                      <div>
                        <strong>Timestamp:</strong> {debugInfo.timestamp}
                      </div>
                    </>
                  )}
                  <div>
                    <strong>🚀 INPUT enviado a OpenAI:</strong>
                    <pre className="text-xs bg-blue-100 p-2 rounded mt-1 overflow-x-auto max-h-40 overflow-y-auto">
                      {debugInfo?.inputSentToOpenAI ? JSON.stringify(debugInfo.inputSentToOpenAI, null, 2) : "No disponible"}
                    </pre>
                  </div>
                  <div>
                    <strong>usqiReport completo:</strong>
                    <pre className="text-xs bg-red-100 p-2 rounded mt-1 overflow-x-auto max-h-40 overflow-y-auto">
                      {JSON.stringify(usqiReport, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <strong>coachFeedback completo:</strong>
                    <pre className="text-xs bg-red-100 p-2 rounded mt-1 overflow-x-auto max-h-40 overflow-y-auto">
                      {JSON.stringify(coachFeedback, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default FeedbackModal;