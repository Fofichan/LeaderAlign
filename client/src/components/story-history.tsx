import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle } from "lucide-react";

interface StoryHistoryProps {
  stories: any[];
  onEditStory: (storyId: string) => void;
  onNewStory: () => void;
  currentStoryId?: string | null;
}

export default function StoryHistory({ stories, onEditStory, onNewStory, currentStoryId }: StoryHistoryProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return "bg-green-100 text-green-800";
    if (score >= 60) return "bg-yellow-100 text-yellow-800";
    return "bg-red-100 text-red-800";
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return "Excelente";
    if (score >= 60) return "Bueno";
    return "Necesita mejora";
  };

  const flagTranslations: Record<string, string> = {
    "vaguedad": "Términos vagos detectados",
    "sin_BDD": "Criterios BDD incompletos",
    "sin_rol": "Rol genérico detectado",
    "sin_valor": "Beneficio no claro",
    "no_divisible": "Múltiples objetivos",
    "tamaño_excesivo": "Historia muy compleja",
    "ambiguedad": "Términos ambiguos detectados"
  };

  return (
    <Card className="shadow-lg">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">Historias Creadas</h3>
          <Badge variant="secondary" data-testid="badge-total-stories">
            {stories.length} historia{stories.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        <div className="space-y-4">
          {stories.map((story) => {
            const versions = story.versions || [];
            const latestVersion = story.latestVersion || versions[versions.length - 1];
            const isCurrentStory = story.id === currentStoryId;
            const usqiScore = latestVersion?.usqiScore ? Math.round(latestVersion.usqiScore * 100) : null;
            const usqiReport = latestVersion?.usqiReport;
            const flags = usqiReport?.flags || [];
            const improvements = usqiReport?.feedback?.improvements || [];



            return (
              <div
                key={story.id}
                className={`border rounded-lg p-4 transition-colors cursor-pointer ${
                  isCurrentStory
                    ? "border-2 border-primary bg-blue-50"
                    : "border-gray-200 hover:bg-gray-50"
                }`}
                onClick={() => onEditStory(story.id)}
                data-testid={`story-card-${story.storyNumber}`}
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                  <span className={`font-medium ${isCurrentStory ? 'text-primary' : 'text-gray-900'}`}>
                    Historia #{story.storyNumber}
                    {isCurrentStory && " (Actual)"}
                  </span>
                  {usqiScore && (
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${getScoreColor(usqiScore)}`}>
                      USQI: {usqiScore}/100
                    </div>
                  )}
                </div>
                
                {/* Story preview */}
                <div className="text-sm text-gray-600 mb-3 truncate">
                  Como {story.como.substring(0, 40)}...
                </div>

                {/* USQI Information */}
                {usqiScore ? (
                  <div className="space-y-2">
                    {/* Quality Status */}
                    <div className="text-xs text-gray-500">
                      Calidad: {getScoreLabel(usqiScore)}
                    </div>

                    {/* Flags/Issues */}
                    {flags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {flags.slice(0, 2).map((flag: string, index: number) => (
                          <div key={index} className="flex items-center bg-yellow-100 text-yellow-700 px-2 py-1 rounded text-xs">
                            <AlertCircle className="w-3 h-3 mr-1" />
                            {flagTranslations[flag] || flag}
                          </div>
                        ))}
                        {flags.length > 2 && (
                          <div className="text-xs text-gray-500 px-2 py-1">
                            +{flags.length - 2} más
                          </div>
                        )}
                      </div>
                    )}

                    {/* Improvements */}
                    {improvements.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-gray-700">Mejoras prioritarias:</div>
                        {improvements.slice(0, 2).map((improvement: any, index: number) => (
                          <div key={index} className="flex items-start bg-green-50 text-green-700 px-2 py-1 rounded text-xs">
                            <CheckCircle className="w-3 h-3 mr-1 mt-0.5 flex-shrink-0" />
                            <span className="truncate">{typeof improvement === 'string' ? improvement : improvement['Qué mejorar'] || 'Mejora disponible'}</span>
                          </div>
                        ))}
                        {improvements.length > 2 && (
                          <div className="text-xs text-gray-500 px-2">
                            +{improvements.length - 2} mejoras más
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-gray-400 italic">
                    Presiona para obtener evaluación USQI
                  </div>
                )}
              </div>
            );
          })}

          {stories.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <i className="fas fa-plus-circle text-4xl mb-4"></i>
              <p>No has creado historias aún</p>
              <p className="text-sm">Haz clic en "Nueva Historia" para comenzar</p>
            </div>
          )}
        </div>

        <Button
          onClick={onNewStory}
          className="w-full mt-4 bg-gray-100 hover:bg-gray-200 text-gray-700"
          data-testid="button-new-story"
        >
          <i className="fas fa-plus mr-2"></i> Nueva Historia
        </Button>
      </CardContent>
    </Card>
  );
}