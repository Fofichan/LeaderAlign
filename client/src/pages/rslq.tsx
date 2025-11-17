import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { RSLQ_ITEMS } from "@/data/rslq-items";

interface RSLQProps {
  params: { sessionId: string };
}

export default function RSLQ({ params }: RSLQProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, number>>({});
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const currentItem = RSLQ_ITEMS[currentIndex];
  const totalItems = RSLQ_ITEMS.length;
  const progress = ((currentIndex + 1) / totalItems) * 100;

  // Load existing responses
  const { data: existingResponses } = useQuery({
    queryKey: ["/api/sessions", params.sessionId, "rslq"],
    staleTime: 0,
  });

  useEffect(() => {
    if (existingResponses) {
      const responseMap: Record<string, number> = {};
      (existingResponses as any[]).forEach((response: any) => {
        responseMap[response.itemId] = response.value;
      });
      setResponses(responseMap);
      
      // Set current index to first unanswered question
      const firstUnanswered = RSLQ_ITEMS.findIndex(item => !responseMap[item.id]);
      if (firstUnanswered !== -1) {
        setCurrentIndex(firstUnanswered);
      }
    }
  }, [existingResponses]);

  const saveResponseMutation = useMutation({
    mutationFn: async ({ itemId, value }: { itemId: string; value: number }) => {
      const item = RSLQ_ITEMS.find(i => i.id === itemId);
      if (!item) throw new Error("Item not found");

      const response = await apiRequest("POST", `/api/sessions/${params.sessionId}/rslq`, {
        itemId,
        value,
        dimension: item.dimension,
        subscale: item.subscale,
        isInverted: item.isInverted,
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      setResponses(prev => ({ ...prev, [variables.itemId]: variables.value }));
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", params.sessionId, "rslq"] });
      
      toast({
        title: "Respuesta guardada",
        description: "Tu respuesta ha sido guardada automáticamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo guardar la respuesta. Por favor intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const calculateScoresMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/sessions/${params.sessionId}/rslq/calculate`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "¡RSLQ completado!",
        description: "Continuando con la actividad de historias de usuario.",
      });
      setLocation(`/activity/${params.sessionId}`);
    },
  });

  const handleResponse = (value: number) => {
    saveResponseMutation.mutate({ itemId: currentItem.id, value });
  };

  const nextQuestion = () => {
    if (currentIndex < totalItems - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      // All questions completed, calculate scores and proceed
      calculateScoresMutation.mutate();
    }
  };

  const previousQuestion = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const getDimensionProgress = () => {
    const behavioral = RSLQ_ITEMS.filter(item => item.dimension === "behavioral");
    const natural = RSLQ_ITEMS.filter(item => item.dimension === "natural");
    const constructive = RSLQ_ITEMS.filter(item => item.dimension === "constructive");

    const behavioralCompleted = behavioral.filter(item => responses[item.id]).length;
    const naturalCompleted = natural.filter(item => responses[item.id]).length;
    const constructiveCompleted = constructive.filter(item => responses[item.id]).length;

    return {
      behavioral: { completed: behavioralCompleted, total: behavioral.length },
      natural: { completed: naturalCompleted, total: natural.length },
      constructive: { completed: constructiveCompleted, total: constructive.length },
    };
  };

  const dimensionProgress = getDimensionProgress();
  const currentResponse = responses[currentItem?.id];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="max-w-4xl mx-auto">
        {/* Progress Header */}
        <Card className="shadow-lg mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Cuestionario de Auto-liderazgo (RSLQ)</h2>
                <p className="text-gray-600">
                  Pregunta <span data-testid="text-current-question">{currentIndex + 1}</span> de{" "}
                  <span data-testid="text-total-questions">{totalItems}</span>
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500 mb-1">Progreso</div>
                <div className="w-32">
                  <Progress value={progress} className="h-2" />
                </div>
              </div>
            </div>

            {/* Current Dimension Indicator */}
            <div className="flex items-center space-x-4 text-sm">
              <Badge className="bg-primary text-white">
                Dimensión {currentItem?.dimension === "behavioral" ? "1" : currentItem?.dimension === "natural" ? "2" : "3"}:
                {currentItem?.dimension === "behavioral" && " Estrategias conductuales"}
                {currentItem?.dimension === "natural" && " Estrategias de recompensas naturales"}
                {currentItem?.dimension === "constructive" && " Pensamiento constructivo"}
              </Badge>
              <span className="text-gray-500 capitalize">{currentItem?.subscale.replace(/_/g, " ")}</span>
            </div>
          </CardContent>
        </Card>

        {/* Question Card */}
        <Card className="shadow-lg mb-6">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="text-lg font-medium text-gray-900 mb-6" data-testid="text-question">
                "{currentItem?.text}"
              </div>

              <div className="text-sm text-gray-600 mb-6">
                Marca el número que mejor describa qué tan cierta es esta afirmación para ti:
              </div>

              {/* Likert Scale */}
              <div className="flex justify-center space-x-4 mb-6">
                <div className="flex space-x-2">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="flex flex-col items-center cursor-pointer group">
                      <input
                        type="radio"
                        name={`rslq-${currentIndex}`}
                        value={value}
                        checked={currentResponse === value}
                        onChange={() => handleResponse(value)}
                        className="sr-only"
                        data-testid={`radio-${value}`}
                      />
                      <div
                        className={`w-12 h-12 border-2 rounded-full flex items-center justify-center transition-all ${
                          currentResponse === value
                            ? "border-primary bg-primary text-white"
                            : "border-gray-300 group-hover:border-primary group-hover:bg-primary group-hover:text-white"
                        }`}
                      >
                        <span className="font-medium">{value}</span>
                      </div>
                      <span className="text-xs text-gray-500 mt-2 text-center">
                        {value === 1 && "Nada cierto"}
                        {value === 2 && "Poco cierto"}
                        {value === 3 && "Medianamente cierto"}
                        {value === 4 && "Bastante cierto"}
                        {value === 5 && "Totalmente cierto"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Navigation Controls */}
        <div className="flex justify-between items-center mb-8">
          <Button
            variant="outline"
            onClick={previousQuestion}
            disabled={currentIndex === 0}
            data-testid="button-previous"
          >
            <i className="fas fa-arrow-left mr-2"></i> Anterior
          </Button>

          <div className="text-sm text-gray-500">
            <i className="fas fa-save mr-1"></i> Guardado automático activado
          </div>

          <Button
            onClick={nextQuestion}
            disabled={!currentResponse || saveResponseMutation.isPending}
            data-testid="button-next"
          >
            {currentIndex === totalItems - 1 ? "Finalizar" : "Siguiente"}{" "}
            <i className="fas fa-arrow-right ml-2"></i>
          </Button>
        </div>

        {/* Dimension Progress Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className={`border-l-4 ${dimensionProgress.behavioral.completed === dimensionProgress.behavioral.total ? 'border-accent' : 'border-primary'}`}>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">Dimensión 1</div>
              <div className="font-semibold text-gray-900">Estrategias conductuales</div>
              <div className={`text-sm ${dimensionProgress.behavioral.completed === dimensionProgress.behavioral.total ? 'text-accent' : 'text-primary'}`}>
                {dimensionProgress.behavioral.completed}/{dimensionProgress.behavioral.total} completadas
                {dimensionProgress.behavioral.completed === dimensionProgress.behavioral.total && " ✓"}
              </div>
            </CardContent>
          </Card>

          <Card className={`border-l-4 ${dimensionProgress.natural.completed === dimensionProgress.natural.total ? 'border-accent' : currentItem?.dimension === 'natural' ? 'border-primary' : 'border-gray-300'}`}>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">Dimensión 2</div>
              <div className="font-semibold text-gray-900">Recompensas naturales</div>
              <div className={`text-sm ${
                dimensionProgress.natural.completed === dimensionProgress.natural.total ? 'text-accent' : 
                currentItem?.dimension === 'natural' ? 'text-primary' : 'text-gray-500'
              }`}>
                {dimensionProgress.natural.completed}/{dimensionProgress.natural.total} completadas
                {dimensionProgress.natural.completed === dimensionProgress.natural.total && " ✓"}
              </div>
            </CardContent>
          </Card>

          <Card className={`border-l-4 ${dimensionProgress.constructive.completed === dimensionProgress.constructive.total ? 'border-accent' : currentItem?.dimension === 'constructive' ? 'border-primary' : 'border-gray-300'}`}>
            <CardContent className="p-4">
              <div className="text-sm text-gray-600">Dimensión 3</div>
              <div className="font-semibold text-gray-900">Pensamiento constructivo</div>
              <div className={`text-sm ${
                dimensionProgress.constructive.completed === dimensionProgress.constructive.total ? 'text-accent' : 
                currentItem?.dimension === 'constructive' ? 'text-primary' : 'text-gray-500'
              }`}>
                {dimensionProgress.constructive.completed}/{dimensionProgress.constructive.total} completadas
                {dimensionProgress.constructive.completed === dimensionProgress.constructive.total && " ✓"}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
