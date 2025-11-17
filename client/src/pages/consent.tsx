import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface ConsentProps {
  params: { sessionId: string };
}

export default function Consent({ params }: ConsentProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const { data: consentVersion } = useQuery({
    queryKey: ["/api/consent/active"],
  });

  const consentMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("PATCH", `/api/sessions/${params.sessionId}/consent`, {
        version: (consentVersion as any)?.version || "2.1",
        accepted: true,
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Consentimiento aceptado",
        description: "Puedes continuar con el cuestionario RSLQ.",
      });
      setLocation(`/rslq/${params.sessionId}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo procesar tu respuesta. Por favor intenta de nuevo.",
        variant: "destructive",
      });
    },
  });

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 10) {
      setScrolledToEnd(true);
    }
  };

  const handleConsent = () => {
    consentMutation.mutate();
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="max-w-4xl mx-auto">
        <Card className="shadow-lg">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-shield-alt text-white text-2xl"></i>
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Consentimiento Informado</h2>
              <p className="text-gray-600">
                Por favor, lee cuidadosamente la siguiente información antes de continuar
              </p>
            </div>

            <div
              className="bg-gray-50 rounded-lg p-6 mb-6 max-h-96 overflow-y-auto"
              onScroll={handleScroll}
              data-testid="consent-content"
            >
              <div className="prose prose-gray max-w-none">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Título del estudio:</h3>
                <p className="text-gray-700 mb-4">
                  Estudio de la influencia de las habilidades de autoliderazgo en la calidad de historias de usuario
                </p>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Investigador responsable:</h3>
                <p className="text-gray-700 mb-4">
                  Christian Bastías, estudiante del programa de Magíster en Ciencias de la Ingeniería.
                </p>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Propósito de la investigación</h3>
                <p className="text-gray-700 mb-4">
                  El objetivo de este estudio es analizar la relación entre las habilidades de autoliderazgo y la calidad de las historias de usuario generadas en un entorno experimental asistido por un agente de inteligencia artificial. La información recopilada permitirá aportar evidencia científica en el área de la educación en ingeniería de software.
                </p>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Procedimiento</h3>
                <p className="text-gray-700 mb-2">Su participación consiste en:</p>
                <ul className="text-gray-700 mb-4 space-y-2">
                  <li>Completar el Cuestionario Revisado de Autoliderazgo (RSLQ).</li>
                  <li>Realizar una actividad práctica de creación de historias de usuario en una aplicación web, con retroalimentación entregada por un agente de inteligencia artificial.</li>
                  <li>Permitir el registro de sus interacciones dentro de la plataforma y de los artefactos generados durante la actividad.</li>
                </ul>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Riesgos y beneficios</h3>
                <p className="text-gray-700 mb-2">
                  <strong>Riesgos:</strong> No se prevén riesgos físicos ni psicológicos derivados de la participación.
                </p>
                <p className="text-gray-700 mb-4">
                  <strong>Beneficios:</strong> Podrá reflexionar sobre sus propias habilidades de autoliderazgo y recibir retroalimentación útil para su formación académica y profesional.
                </p>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Confidencialidad y tratamiento de datos</h3>
                <p className="text-gray-700 mb-4">
                  Los datos recolectados serán tratados de manera confidencial y se anonimizarán antes de su análisis. La información será utilizada exclusivamente con fines de investigación académica y en ningún caso se divulgarán resultados individuales que permitan identificarle.
                </p>
                <p className="text-gray-700 mb-4">
                  <strong>Procesamiento con OpenAI:</strong> Las historias de usuario que genere durante la actividad serán procesadas por el servicio de inteligencia artificial de OpenAI (GPT-4o) para proporcionar retroalimentación automática sobre la calidad de las historias. Esta información se comparte de manera anónima y no incluye datos personales que permitan identificarle. OpenAI procesa los datos únicamente para generar la retroalimentación y no los utiliza para entrenar sus modelos.
                </p>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Voluntariedad</h3>
                <p className="text-gray-700 mb-4">
                  Su participación es completamente voluntaria. Puede retirarse del estudio en cualquier momento, sin necesidad de entregar explicaciones y sin que esto tenga consecuencia alguna en su desempeño académico.
                </p>

                <h3 className="text-lg font-semibold text-gray-900 mb-4">Declaración de consentimiento</h3>
                <p className="text-gray-700">
                  He leído y comprendido la información anterior. De forma voluntaria acepto participar en este estudio y autorizo el uso de mis datos para los fines descritos.
                </p>
              </div>
            </div>

            <div className="mb-6 flex items-center justify-center gap-3">
              <Checkbox
                id="consent-checkbox"
                checked={consentChecked}
                onCheckedChange={(checked) => setConsentChecked(checked === true)}
                data-testid="checkbox-consent"
              />
              <label
                htmlFor="consent-checkbox"
                className="text-sm font-medium text-gray-700 cursor-pointer"
              >
                He leído y acepto los términos del consentimiento informado
              </label>
            </div>

            <div className="flex justify-center">
              <Button
                className="w-full max-w-md bg-accent hover:bg-green-600"
                onClick={handleConsent}
                disabled={!consentChecked || consentMutation.isPending}
                data-testid="button-accept-consent"
              >
                <i className="fas fa-check mr-2"></i> Acepto y continúo
              </Button>
            </div>

            {!consentChecked && (
              <p className="text-sm text-gray-500 text-center mt-4">
                Debes leer el documento y marcar el checkbox para continuar
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
