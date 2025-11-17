import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface AIFeedbackProps {
  feedback: any;
  qualityScore: number;
  qualityBreakdown: any;
  onApplySuggestions: () => void;
  onEditStory: () => void;
  onNextStory: () => void;
}

export default function AIFeedback({ 
  feedback, 
  qualityScore, 
  qualityBreakdown,
  onApplySuggestions,
  onEditStory,
  onNextStory 
}: AIFeedbackProps) {
  if (!feedback || !qualityScore) return null;

  const getScoreColor = (score: number) => {
    if (score >= 80) return "bg-accent text-white";
    if (score >= 70) return "bg-amber-500 text-white";
    return "bg-gray-400 text-white";
  };

  const getScoreTextColor = (score: number) => {
    if (score >= 80) return "text-accent";
    if (score >= 70) return "text-amber-500";
    return "text-gray-600";
  };

  return (
    <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200">
      <CardContent className="p-6">
        <div className="flex items-start space-x-4">
          <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
            <i className="fas fa-robot text-white"></i>
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-lg font-semibold text-gray-900">Feedback de IA</h4>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-500">Calidad:</span>
                <Badge 
                  className={getScoreColor(qualityScore)}
                  data-testid="badge-quality-score"
                >
                  {Math.round(qualityScore)}/100
                </Badge>
              </div>
            </div>

            <div className="space-y-4">
              {/* Positive Feedback */}
              {feedback.positiveAspects && feedback.positiveAspects.length > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-start space-x-2">
                    <i className="fas fa-check-circle text-green-600 mt-0.5"></i>
                    <div>
                      <div className="font-medium text-green-800">Aspectos positivos</div>
                      <div className="text-green-700 text-sm mt-1">
                        {feedback.positiveAspects.map((aspect: string, index: number) => (
                          <div key={index}>• {aspect}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Improvement Suggestions */}
              {feedback.improvementSuggestions && feedback.improvementSuggestions.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-start space-x-2">
                    <i className="fas fa-lightbulb text-amber-600 mt-0.5"></i>
                    <div>
                      <div className="font-medium text-amber-800">Sugerencias de mejora</div>
                      <div className="text-amber-700 text-sm mt-1">
                        {feedback.improvementSuggestions.map((suggestion: string, index: number) => (
                          <div key={index}>• {suggestion}</div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Quality Breakdown */}
              {qualityBreakdown && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  {Object.entries(qualityBreakdown).map(([key, value]) => (
                    <div key={key} className="text-center">
                      <div className="text-gray-600 capitalize">
                        {key === "clarity" && "Claridad"}
                        {key === "value" && "Valor"}
                        {key === "testability" && "Testabilidad"}
                        {key === "completeness" && "Completitud"}
                        {key === "independence" && "Independencia"}
                        {key === "negotiable" && "Negociable"}
                        {key === "estimable" && "Estimable"}
                        {key === "small" && "Pequeña"}
                        {!["clarity", "value", "testability", "completeness", "independence", "negotiable", "estimable", "small"].includes(key) && key}
                      </div>
                      <div className={`font-bold ${getScoreTextColor(Number(value))}`}>
                        {Math.round(Number(value))}/100
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex space-x-3 mt-4">
              <Button
                onClick={onApplySuggestions}
                className="bg-accent hover:bg-green-600 text-white text-sm"
                data-testid="button-apply-suggestions"
              >
                <i className="fas fa-check mr-2"></i> Aplicar sugerencias
              </Button>
              <Button
                onClick={onEditStory}
                className="bg-primary hover:bg-blue-800 text-white text-sm"
                data-testid="button-edit-story"
              >
                <i className="fas fa-edit mr-2"></i> Editar historia
              </Button>
              <Button
                onClick={onNextStory}
                variant="ghost"
                className="text-gray-600 hover:text-gray-800 text-sm"
                data-testid="button-next-story"
              >
                Siguiente historia <i className="fas fa-arrow-right ml-2"></i>
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
