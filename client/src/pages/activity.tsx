import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Timer from "@/components/timer";
import StoryForm from "@/components/story-form";
import StoryHistory from "@/components/story-history";
import AIFeedback from "@/components/ai-feedback";
import FeedbackModal from "@/components/feedback-modal";
import { ECOMOVIL_CASE } from "../data/ecomovil-case";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ActivityProps {
  params: { sessionId: string };
}

export default function Activity({ params }: ActivityProps) {
  const [, setLocation] = useLocation();
  const [isActivityStarted, setIsActivityStarted] = useState(false);
  const [manualStartTime, setManualStartTime] = useState<string | null>(null);
  const [currentStoryId, setCurrentStoryId] = useState<string | null>(null);
  const [showCaseExpanded, setShowCaseExpanded] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [shouldResetFormOnModalClose, setShouldResetFormOnModalClose] = useState(false);
  const [canFinishEarly, setCanFinishEarly] = useState(false);
  const [showNavigationWarning, setShowNavigationWarning] = useState(false);
  const [allowNavigation, setAllowNavigation] = useState(false);
  const guardInitialized = useRef(false);
  const hasRealBackEntry = useRef(false);
  const [feedbackData, setFeedbackData] = useState<{
    storyText: string;
    usqiReport: any;
    coachFeedback: any;
    isLoading: boolean;
    debugInfo?: any;
  }>({
    storyText: "",
    usqiReport: null,
    coachFeedback: null,
    isLoading: false,
    debugInfo: null,
  });
  
  const { toast } = useToast();

  // Load session data
  const { data: session } = useQuery({
    queryKey: ["/api/sessions", params.sessionId],
  });

  // Load user stories
  const { data: stories, refetch: refetchStories } = useQuery({
    queryKey: ["/api/sessions", params.sessionId, "stories"],
    staleTime: 0,
  });

  const startActivityMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("PATCH", `/api/sessions/${params.sessionId}/activity`, {
        action: "start",
      });
      return response.json();
    },
    onSuccess: (data) => {
      setIsActivityStarted(true);
      // Set the manual start time immediately from the response
      if (data.activityStartTime) {
        setManualStartTime(data.activityStartTime);
      } else {
        // Fallback to current time if not in response
        setManualStartTime(new Date().toISOString());
      }
      
      // Invalidate and refetch session data immediately to get updated activityStartTime
      queryClient.invalidateQueries({ 
        queryKey: ["/api/sessions", params.sessionId] 
      });
      toast({
        title: "Actividad iniciada",
        description: "Tienes 30 minutos para crear historias de usuario.",
      });
    },
  });

  const endActivityMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("PATCH", `/api/sessions/${params.sessionId}/activity`, {
        action: "end",
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Actividad completada",
        description: "Redirigiendo a las estadísticas...",
      });
      setLocation(`/statistics/${params.sessionId}`);
    },
  });

  useEffect(() => {
    if ((session as any)?.activityStartTime) {
      setIsActivityStarted(true);
    }
  }, [session]);

  // Detect when user tries to navigate back during activity
  useEffect(() => {
    if (!isActivityStarted || allowNavigation) {
      guardInitialized.current = false;
      return;
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };

    const handlePopState = (e: PopStateEvent) => {
      // Show warning dialog - do NOT push more entries
      setShowNavigationWarning(true);
      // Re-push to prevent the back navigation that just happened (use full href)
      window.history.pushState(null, '', window.location.href);
    };

    // Add ONE synthetic history entry when guard activates
    if (!guardInitialized.current) {
      // Check if there's a real back entry before pushing synthetic one
      hasRealBackEntry.current = window.history.length > 1;
      window.history.pushState(null, '', window.location.href);
      guardInitialized.current = true;
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isActivityStarted, allowNavigation]);

  const handleTimeUp = () => {
    endActivityMutation.mutate();
  };

  const handleConfirmNavigation = () => {
    setShowNavigationWarning(false);
    // Set flag to allow the next navigation
    setAllowNavigation(true);
    // Use setTimeout to ensure state updates before navigation
    setTimeout(() => {
      if (hasRealBackEntry.current) {
        // There's a real previous page - go back 2 steps
        window.history.go(-2);
      } else {
        // No real back entry - navigate to a safe default (RSLQ page)
        setLocation(`/rslq/${params.sessionId}`);
      }
    }, 0);
  };

  const handleCancelNavigation = () => {
    setShowNavigationWarning(false);
  };

  const handleScoreUpdate = (usqiScore: number) => {
    // Force refetch stories to show updated score in history
    queryClient.invalidateQueries({ 
      queryKey: ["/api/sessions", params.sessionId, "stories"]
    });
  };

  const handleNewStory = () => {
    setCurrentStoryId(null);
  };

  const handleEditStory = async (storyId: string) => {
    setCurrentStoryId(storyId);
    
    // Cancel auto-reset if user clicks on history while modal is open
    setShouldResetFormOnModalClose(false);
    
    // Find the story data from the stories list
    const story = (stories as any[])?.find(s => s.id === storyId);
    console.log("🔍 Historia seleccionada:", story);
    
    if (story) {
      // Show existing USQI feedback from database without calling OpenAI again
      await showExistingFeedback(storyId, story);
    } else {
      console.error("❌ No se encontró la historia con ID:", storyId);
    }
  };

  const handleStoryCreated = async (story: any) => {
    // Handle duplicate case - show feedback modal with USQI=0 without creating story
    if (story.isDuplicate) {
      const storyText = story.storyText || `Como ${story.data.como} quiero ${story.data.quiero} para ${story.data.para}`;
      setFeedbackData({
        storyText,
        usqiReport: story.usqiReport,
        coachFeedback: null,
        isLoading: false,
        debugInfo: null,
      });
      setShowFeedbackModal(true);
      setShouldResetFormOnModalClose(false); // Don't reset on duplicate - let user modify
      return; // Don't refetch or reset - let user modify the form
    }
    
    // Normal story creation flow
    const createdStoryId = story.story.id;
    refetchStories();
    
    // Show USQI feedback for the new story
    await handleUSQIFeedback(createdStoryId, story.data);
    
    // Mark that we should reset form when modal closes (only if user doesn't click on history)
    setShouldResetFormOnModalClose(true);
  };

  const handleStoryUpdated = async (storyId: string, storyData: any) => {
    refetchStories();
    
    // Show USQI feedback for the updated story
    await handleUSQIFeedback(storyId, storyData);
  };

  const showExistingFeedback = async (storyId: string, story: any) => {
    const storyText = `Como ${story.como} quiero ${story.quiero} para ${story.para}`;
    
    // Get latest version from database to show existing USQI data
    try {
      const versionsResponse = await apiRequest("GET", `/api/stories/${storyId}/versions`);
      const versions = await versionsResponse.json();
      
      if (versions && versions.length > 0) {
        const latestVersion = versions[versions.length - 1];
        
        // Show existing USQI data from database without calling OpenAI
        setFeedbackData({
          storyText,
          usqiReport: latestVersion.usqiReport || null,
          coachFeedback: latestVersion.coachFeedback || null,
          isLoading: false,
          debugInfo: null,
        });
        setShowFeedbackModal(true);
      }
    } catch (error) {
      console.error("Error loading existing feedback:", error);
    }
  };

  const handleUSQIFeedback = async (storyId: string, storyData: any) => {
    const storyText = `Como ${storyData.como} quiero ${storyData.quiero} para ${storyData.para}`;
    
    // Set modal to loading state
    setFeedbackData({
      storyText,
      usqiReport: null,
      coachFeedback: null,
      isLoading: true,
      debugInfo: null,
    });
    setShowFeedbackModal(true);

    try {
      // Get the latest version to extract current BDD criteria
      let criteriosBDD = [];
      
      try {
        const versionsResponse = await apiRequest("GET", `/api/stories/${storyId}/versions`);
        const versions = await versionsResponse.json();
        
        if (versions && versions.length > 0) {
          const latestVersion = versions[versions.length - 1];
          
          // Try to parse stored criteria back to BDD format
          if (latestVersion.criteriosAceptacion && typeof latestVersion.criteriosAceptacion === 'string') {
            // Parse stored text back to BDD format
            const lines = latestVersion.criteriosAceptacion.split('\n').filter((l: string) => l.trim());
            if (lines.length >= 3) {
              // Group lines into Given/When/Then sets
              for (let i = 0; i < lines.length; i += 3) {
                if (i + 2 < lines.length) {
                  criteriosBDD.push({
                    given: lines[i].trim(),
                    when: lines[i + 1].trim(), 
                    then: lines[i + 2].trim()
                  });
                }
              }
            }
          }
        }
      } catch (versionError) {
        console.log('Could not get latest version, using storyData criteria');
      }
      
      // Fallback: Use storyData criterios if available as array
      if (criteriosBDD.length === 0 && Array.isArray(storyData.criteriosAceptacion)) {
        criteriosBDD = storyData.criteriosAceptacion;
      }
      
      // Final fallback: Create basic criteria from story data
      if (criteriosBDD.length === 0) {
        criteriosBDD = [{
          given: "soy un usuario del sistema",
          when: "utilizo esta funcionalidad",
          then: "obtengo el resultado deseado"
        }];
      }

      // Call USQI feedback API with BDD criteria
      const response = await apiRequest("POST", `/api/stories/${storyId}/usqi-feedback`, {
        como: storyData.como,
        quiero: storyData.quiero,
        para: storyData.para,
        criteriosAceptacion: criteriosBDD, // Send as BDD array
        revisions: 0, // Could track this from form
      });
      
      const result = await response.json();
      
      // Update modal with results
      setFeedbackData({
        storyText: result.storyText,
        usqiReport: result.usqiReport,
        coachFeedback: result.coachFeedback,
        isLoading: false,
        debugInfo: result.debugInfo || null,
      });

      // Invalidate stories cache to refresh the history panel with updated USQI scores
      queryClient.invalidateQueries({ 
        queryKey: ["/api/sessions", params.sessionId, "stories"]
      });
    } catch (error) {
      console.error("Error getting USQI feedback:", error);
      
      // Try to get error details from response
      let errorMessage = "No se pudo obtener el feedback de IA. Inténtalo de nuevo.";
      try {
        if (error instanceof Response) {
          const errorData = await error.json();
          errorMessage = errorData.message || errorMessage;
          console.error("USQI API Error Details:", errorData);
        }
      } catch (parseError) {
        console.error("Could not parse error response:", parseError);
      }
      
      setFeedbackData(prev => ({
        ...prev,
        isLoading: false,
      }));
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  if (!isActivityStarted && !(session as any)?.activityStartTime) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-4xl mx-auto text-center">
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <div className="w-16 h-16 bg-accent rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-play text-white text-2xl"></i>
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Actividad: Creación de Historias de Usuario
              </h2>
              <p className="text-gray-600 mb-6">
                Estás a punto de comenzar la actividad principal. Tendrás 30 minutos para crear historias de usuario 
                basadas en el caso Ecomóvil. Recibirás feedback inmediato de IA para mejorar tus historias.
              </p>
              
              {/* Objectives Section */}
              <div className="text-left mb-6 space-y-4">
                {/* Step 1: Preparation */}
                <div className="bg-blue-50 p-5 rounded-lg border-l-4 border-blue-500">
                  <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
                    <i className="fas fa-book-open text-blue-600 mr-2"></i>
                    Paso 1: Preparación
                  </h3>
                  <p className="text-gray-700">
                    <i className="fas fa-check-circle text-blue-500 mr-2"></i>
                    Lee comprehensivamente el caso de negocio
                  </p>
                </div>

                {/* Steps 2-6: Improvement Cycle */}
                <div className="bg-green-50 p-5 rounded-lg border-l-4 border-green-500">
                  <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center">
                    <i className="fas fa-sync-alt text-green-600 mr-2"></i>
                    Pasos 2-6: Ciclo de Mejora Continua
                  </h3>
                  <div className="space-y-3 text-gray-700">
                    <p>
                      <i className="fas fa-pencil-alt text-green-500 mr-2"></i>
                      <strong>2.</strong> Crea historias de usuario (puedes plantear supuestos e inferir aspectos del caso)
                    </p>
                    <p>
                      <i className="fas fa-paper-plane text-green-500 mr-2"></i>
                      <strong>3.</strong> Ingresa la historia de usuario en el formulario
                    </p>
                    <p>
                      <i className="fas fa-robot text-green-500 mr-2"></i>
                      <strong>4.</strong> Recibirás <strong className="text-green-700">feedback</strong> de IA inmmediatamente.
                    </p>
                    <p>
                      <i className="fas fa-magic text-green-500 mr-2"></i>
                      <strong>5.</strong> Aplica las <strong className="text-green-700">mejoras</strong> sugeridas.
                    </p>
                    <div className="ml-8 mt-2 space-y-2 text-sm">
                      <p className="flex items-start">
                        <span className="font-medium mr-2">a.</span>
                        <span>Si tu puntaje es 80 o menos, puedes <strong className="text-green-700">actualizar</strong> la historia de usuario usando el feedback que recibes para aumentar tu puntaje y la calidad de la historia..</span>
                      </p>
                      <p className="flex items-start">
                        <span className="font-medium mr-2">b.</span>
                        <span>Si tu puntaje es superior a 81, has creado una historia de usuario de alta calidad!</span>
                      </p>
                    </div>
                    <p>
                      <i className="fas fa-redo text-green-500 mr-2"></i>
                      <strong>6.</strong> <strong className="text-green-700">Repite</strong> desde el paso 2 en adelante hasta que se acabe el tiempo.
                    </p>
                  </div>
                </div>

                {/* Key Message Callout */}
                <div className="bg-yellow-50 p-5 rounded-lg border-l-4 border-yellow-500">
                  <div className="flex items-start">
                    <i className="fas fa-lightbulb text-yellow-600 text-xl mr-3 mt-1"></i>
                    <div>
                      <p className="font-bold text-gray-900 mb-2">💡 Recuerda:</p>
                      <p className="text-gray-700">
                        El objetivo NO es crear muchas historias, sino <strong className="text-yellow-800">mejorar continuamente</strong> usando el <strong className="text-yellow-800">feedback de IA</strong>. 
                        Una historia bien <strong className="text-yellow-800">iterada</strong> vale más que varias sin mejorar.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              
              <Button
                onClick={() => startActivityMutation.mutate()}
                disabled={startActivityMutation.isPending}
                className="bg-primary hover:bg-blue-800 text-white font-medium py-3 px-8"
                data-testid="button-start-activity"
              >
                {startActivityMutation.isPending ? "Iniciando..." : "Comenzar Actividad"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Case Study Sidebar */}
        <div className="lg:col-span-1">
          <Card className="shadow-lg sticky top-8">
            <CardContent className="p-6">
              <div className="text-center mb-6">
                <div className="w-12 h-12 bg-accent rounded-full flex items-center justify-center mx-auto mb-3">
                  <i className="fas fa-leaf text-white"></i>
                </div>
                <h3 className="text-lg font-bold text-gray-900">Caso Ecomóvil</h3>
                <p className="text-sm text-gray-600">Plataforma de movilidad sostenible</p>
              </div>

              <div className="space-y-4 text-sm text-gray-700">
                <p>
                  <strong>Contexto:</strong> Una municipalidad quiere desarrollar una plataforma única que integre 
                  información de bicicletas públicas, monopatines eléctricos y transporte público.
                </p>
                
                <p>
                  <strong>Problema:</strong> Los ciudadanos deben consultar varias aplicaciones separadas para 
                  planificar viajes multimodales.
                </p>
                
                <p>
                  <strong>Solución:</strong> Aplicación integrada con mapa en tiempo real, planificación de rutas 
                  y sistema de puntos.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full mt-6"
                onClick={() => setShowCaseExpanded(true)}
                data-testid="button-expand-case"
              >
                <i className="fas fa-expand-alt mr-2"></i> Ver caso completo
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Main Activity Area */}
        <div className="lg:col-span-3">
          {/* Timer and Header */}
          <Card className="shadow-lg mb-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Creación de Historias de Usuario</h2>
                  <p className="text-gray-600">Crea historias de usuario para el caso Ecomóvil</p>
                </div>
                
                <div className="flex items-center space-x-4">
                  {!(session as any)?.activityStartTime && (
                    <Button
                      onClick={() => startActivityMutation.mutate()}
                      disabled={startActivityMutation.isPending}
                      className="bg-accent hover:bg-green-600 text-white font-medium py-2 px-4"
                      data-testid="button-start-timer"
                    >
                      {startActivityMutation.isPending ? "Iniciando..." : "Iniciar Actividad"}
                    </Button>
                  )}
                  
                  {canFinishEarly && (session as any)?.activityStartTime && (
                    <Button
                      onClick={() => endActivityMutation.mutate()}
                      disabled={endActivityMutation.isPending}
                      variant="outline"
                      className="border-primary text-primary hover:bg-primary hover:text-white font-medium py-2 px-4"
                      data-testid="button-finish-early"
                    >
                      {endActivityMutation.isPending ? "Finalizando..." : "Finalizar Actividad"}
                    </Button>
                  )}
                  
                  <Timer
                    sessionId={params.sessionId}
                    onTimeUp={handleTimeUp}
                    startTime={manualStartTime || (session as any)?.activityStartTime}
                    onCanFinishEarly={setCanFinishEarly}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Story Creation Form */}
          <StoryForm
            sessionId={params.sessionId}
            storyId={currentStoryId}
            onStoryCreated={handleStoryCreated}
            onStoryUpdated={handleStoryUpdated}
            onNewStory={handleNewStory}
            isActivityStarted={isActivityStarted}
            onEndActivity={() => endActivityMutation.mutate()}
          />

          {/* Story History */}
          <StoryHistory
            stories={(stories as any[]) || []}
            onEditStory={handleEditStory}
            onNewStory={handleNewStory}
            currentStoryId={currentStoryId}
          />
        </div>
      </div>

      {/* Case Study Expanded Modal */}
      {showCaseExpanded && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <CardContent className="p-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold text-gray-900">Caso Completo: Ecomóvil</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCaseExpanded(false)}
                  data-testid="button-close-case"
                  className="hover:bg-gray-100 p-2 rounded-full h-8 w-8"
                >
                  <X size={16} className="text-gray-600" />
                </Button>
              </div>
              <div className="prose prose-gray max-w-none">
                <div dangerouslySetInnerHTML={{ __html: ECOMOVIL_CASE.fullContent }} />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* USQI Feedback Modal */}
      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => {
          setShowFeedbackModal(false);
          // Reset form if this was a story creation (not an edit/duplicate)
          if (shouldResetFormOnModalClose) {
            setCurrentStoryId(null);
            setShouldResetFormOnModalClose(false);
          }
        }}
        storyText={feedbackData.storyText}
        usqiReport={feedbackData.usqiReport}
        coachFeedback={feedbackData.coachFeedback}
        isLoading={feedbackData.isLoading}
        debugInfo={feedbackData.debugInfo}
        onUpdateScore={handleScoreUpdate}
      />

      {/* Navigation Warning Dialog */}
      <AlertDialog open={showNavigationWarning} onOpenChange={setShowNavigationWarning}>
        <AlertDialogContent data-testid="dialog-navigation-warning">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Deseas retroceder?</AlertDialogTitle>
            <AlertDialogDescription>
              Si retrocedes ahora, perderás el progreso de las historias de usuario que estás creando. 
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelNavigation} data-testid="button-cancel-navigation">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmNavigation} data-testid="button-confirm-navigation" className="bg-red-600 hover:bg-red-700">
              Confirmar y retroceder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
